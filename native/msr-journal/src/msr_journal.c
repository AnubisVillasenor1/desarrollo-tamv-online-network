#include "msr_journal.h"
#include <string.h>

static void p16(uint8_t *b, uint16_t v) { b[0] = (uint8_t)v; b[1] = (uint8_t)(v >> 8); }
static void p32(uint8_t *b, uint32_t v) { for (int i = 0; i < 4; i++) b[i] = (uint8_t)(v >> (8 * i)); }
static void p64(uint8_t *b, uint64_t v) { for (int i = 0; i < 8; i++) b[i] = (uint8_t)(v >> (8 * i)); }
static uint16_t g16(const uint8_t *b) { return (uint16_t)(b[0] | (b[1] << 8)); }
static uint32_t g32(const uint8_t *b) { uint32_t v = 0; for (int i = 3; i >= 0; i--) v = (v << 8) | b[i]; return v; }
static uint64_t g64(const uint8_t *b) { uint64_t v = 0; for (int i = 7; i >= 0; i--) v = (v << 8) | b[i]; return v; }

static uint32_t crc32_ieee_local(const uint8_t *d, size_t n)
{
    uint32_t c = 0xFFFFFFFFu;
    for (size_t i = 0; i < n; i++) {
        c ^= d[i];
        for (int k = 0; k < 8; k++)
            c = (c >> 1) ^ (0xEDB88320u & (uint32_t)-(int32_t)(c & 1u));
    }
    return ~c;
}

/* Registro fijo LE 156 B: ver cabecera. CRC32 sobre bytes 0..151. */
typedef struct {
    uint16_t sig_alg; uint8_t federation, lane; uint16_t slot; uint8_t kind;
    uint64_t epoch, seq, hlc_p; uint32_t hlc_l;
    uint8_t parent[32], child[32], prev[32]; uint64_t height;
} rec_t;

static void encode(const rec_t *r, uint8_t out[MSR_J_REC_SIZE])
{
    memset(out, 0, MSR_J_REC_SIZE);
    p32(out + 0, MSR_J_MAGIC); p16(out + 4, MSR_J_VERSION); p16(out + 6, r->sig_alg);
    out[8] = r->federation; out[9] = r->lane; p16(out + 10, r->slot); out[12] = r->kind;
    p64(out + 16, r->epoch); p64(out + 24, r->seq); p64(out + 32, r->hlc_p); p32(out + 40, r->hlc_l);
    memcpy(out + 48, r->parent, 32); memcpy(out + 80, r->child, 32); memcpy(out + 112, r->prev, 32);
    p64(out + 144, r->height);
    p32(out + 152, crc32_ieee_local(out, 152));
}

static int all_zero(const uint8_t *b, size_t n)
{
    uint8_t acc = 0;
    for (size_t i = 0; i < n; i++) acc |= b[i];
    return acc == 0;
}

static int decode(const uint8_t in[MSR_J_REC_SIZE], rec_t *r)
{
    if (g32(in + 0) != MSR_J_MAGIC || g16(in + 4) != MSR_J_VERSION) return -1;
    if (g32(in + 152) != crc32_ieee_local(in, 152)) return -1;
    if (in[13] || in[14] || in[15] || g32(in + 44)) return -1; /* reservados */
    r->sig_alg = g16(in + 6); r->federation = in[8]; r->lane = in[9];
    r->slot = g16(in + 10); r->kind = in[12];
    r->epoch = g64(in + 16); r->seq = g64(in + 24);
    r->hlc_p = g64(in + 32); r->hlc_l = g32(in + 40);
    memcpy(r->parent, in + 48, 32); memcpy(r->child, in + 80, 32);
    memcpy(r->prev, in + 112, 32); r->height = g64(in + 144);
    return 0;
}

static int valid_federation(uint8_t fed) { return fed >= 1 && fed <= 7; }
static int valid_lane(uint8_t lane)
{
    return lane == MSR_J_LANE_STRONG_K1 || lane == MSR_J_LANE_EVENTUAL_KN;
}
static int valid_alg(const msr_j_t *j, uint16_t alg)
{
    return alg >= MSR_SIG_ED25519 && alg <= MSR_SIG_MLDSA44
        && (j->allowed_algs & (1u << alg)) != 0;
}

static int find_spent(const msr_j_t *j, uint8_t fed, uint8_t lane, uint16_t slot,
                      uint64_t ep, const uint8_t parent[32], size_t *index_out)
{
    for (size_t i = 0; i < j->spent_len; i++) {
        const msr_j_spent_t *s = &j->spent[i];
        if (s->federation == fed && s->lane == lane && s->slot == slot
            && s->epoch == ep && memcmp(s->parent, parent, 32) == 0) {
            if (index_out) *index_out = i;
            return 1;
        }
    }
    return 0;
}

static int add_spent(msr_j_t *j, const rec_t *r)
{
    size_t i = 0;
    if (find_spent(j, r->federation, r->lane, r->slot, r->epoch, r->parent, &i)) {
        /* En el diario, un duplicado (incluso idéntico) rompe la cadena lógica. */
        return MSR_J_E_CHAIN;
    }
    if (j->spent_len >= j->spent_cap) return MSR_J_E_FULL;
    msr_j_spent_t *s = &j->spent[j->spent_len++];
    s->federation = r->federation; s->lane = r->lane; s->slot = r->slot; s->epoch = r->epoch;
    memcpy(s->parent, r->parent, 32); memcpy(s->child, r->child, 32);
    return MSR_J_OK;
}

int msr_j_open(msr_j_t *j, msr_j_io_t io, msr_sha256_fn sha,
               msr_j_spent_t *table, size_t cap, uint32_t allowed)
{
    if (!j || !io.size || !io.read || !io.append || !io.sync || !io.truncate
        || !sha || (cap > 0 && !table) || allowed == 0) return MSR_J_E_ARG;
    memset(j, 0, sizeof(*j));
    j->io = io; j->sha256 = sha; j->spent = table; j->spent_cap = cap;
    j->allowed_algs = allowed;
    uint64_t size = 0;
    if (io.size(io.ctx, &size)) return MSR_J_E_IO;
    uint64_t n = size / MSR_J_REC_SIZE;
    uint8_t buf[MSR_J_REC_SIZE], prev_raw[MSR_J_REC_SIZE];
    memset(prev_raw, 0, sizeof(prev_raw));

    for (uint64_t i = 0; i < n; i++) {
        rec_t r;
        if (io.read(io.ctx, i * MSR_J_REC_SIZE, buf, MSR_J_REC_SIZE)) return MSR_J_E_IO;
        if (decode(buf, &r)) return MSR_J_E_CORRUPT; /* completo corrupto: no truncar */
        if (r.seq != i) return MSR_J_E_CHAIN;
        if (!valid_federation(r.federation)) return MSR_J_E_CORRUPT;
        if (i > 0) {
            uint8_t h[32];
            if (j->sha256(prev_raw, MSR_J_REC_SIZE, h)) return MSR_J_E_IO;
            if (memcmp(h, r.prev, 32)) return MSR_J_E_CHAIN;
        } else if (!all_zero(r.prev, 32)) return MSR_J_E_CHAIN;
        if (r.epoch < j->last_epoch) return MSR_J_E_EPOCH;
        j->last_epoch = r.epoch;
        if (r.kind == MSR_J_KIND_SPEND) {
            if (!valid_lane(r.lane) || !valid_alg(j, r.sig_alg)) return MSR_J_E_CORRUPT;
            if (r.lane == MSR_J_LANE_STRONG_K1 && r.slot != 0) return MSR_J_E_CORRUPT;
            if (memcmp(r.parent, r.child, 32) == 0) return MSR_J_E_CORRUPT;
            int rc = add_spent(j, &r);
            if (rc) return rc;
            if (r.epoch > j->local_epoch
                || (r.epoch == j->local_epoch && r.height > j->local_height)) {
                j->local_epoch = r.epoch; j->local_height = r.height;
            }
        } else if (r.kind == MSR_J_KIND_WATERMARK) {
            if (r.lane != 0 || r.slot != 0 || r.sig_alg != 0 || !all_zero(r.child, 32))
                return MSR_J_E_CORRUPT;
            if (r.epoch > j->wm_epoch
                || (r.epoch == j->wm_epoch && r.height > j->wm_height)) {
                j->wm_epoch = r.epoch; j->wm_height = r.height;
            }
        } else return MSR_J_E_CORRUPT;
        memcpy(prev_raw, buf, MSR_J_REC_SIZE);
    }
    j->next_seq = n;
    if (n > 0 && j->sha256(prev_raw, MSR_J_REC_SIZE, j->last_sha)) return MSR_J_E_IO;
    uint64_t keep = n * MSR_J_REC_SIZE;
    if (keep != size) { /* solo cola parcial por escritura interrumpida */
        if (io.truncate(io.ctx, keep) || io.sync(io.ctx)) return MSR_J_E_IO;
        j->truncated_bytes = size - keep;
    }
    return MSR_J_OK;
}

static int commit(msr_j_t *j, rec_t *r)
{
    uint8_t raw[MSR_J_REC_SIZE];
    r->seq = j->next_seq;
    memcpy(r->prev, j->last_sha, 32);
    encode(r, raw);
    if (j->io.append(j->io.ctx, raw, MSR_J_REC_SIZE)) { j->poisoned = 1; return MSR_J_E_IO; }
    if (j->io.sync(j->io.ctx)) { j->poisoned = 1; return MSR_J_E_IO; }
    uint8_t h[32];
    if (j->sha256(raw, MSR_J_REC_SIZE, h)) { j->poisoned = 1; return MSR_J_E_IO; }
    memcpy(j->last_sha, h, 32);
    j->next_seq++;
    j->last_epoch = r->epoch;
    return MSR_J_OK;
}

int msr_j_reserve(msr_j_t *j, uint8_t fed, uint8_t lane, uint16_t slot, uint16_t k_max,
                  uint64_t epoch, uint64_t height, const uint8_t parent[32],
                  const uint8_t child[32], uint64_t hp, uint32_t hl, uint16_t alg)
{
    if (!j || !parent || !child || !valid_federation(fed) || !valid_lane(lane)
        || k_max == 0 || slot >= k_max || memcmp(parent, child, 32) == 0)
        return MSR_J_E_ARG;
    if (lane == MSR_J_LANE_STRONG_K1 && (k_max != 1 || slot != 0)) return MSR_J_E_ARG;
    if (j->poisoned) return MSR_J_E_POISONED;
    if (!valid_alg(j, alg)) return MSR_J_E_ALG;
    size_t i = 0;
    if (find_spent(j, fed, lane, slot, epoch, parent, &i)) {
        return memcmp(j->spent[i].child, child, 32) == 0 ? MSR_J_OK_REPLAY : MSR_J_E_SPENT;
    }
    if (epoch < j->last_epoch) return MSR_J_E_EPOCH;
    if (j->spent_len >= j->spent_cap) return MSR_J_E_FULL;
    rec_t r;
    memset(&r, 0, sizeof(r));
    r.kind = MSR_J_KIND_SPEND; r.federation = fed; r.lane = lane; r.slot = slot;
    r.epoch = epoch; r.height = height; r.hlc_p = hp; r.hlc_l = hl; r.sig_alg = alg;
    memcpy(r.parent, parent, 32); memcpy(r.child, child, 32);
    int rc = commit(j, &r);
    if (rc) return rc;
    rc = add_spent(j, &r);
    if (rc) { j->poisoned = 1; return rc; }
    if (epoch > j->local_epoch || (epoch == j->local_epoch && height > j->local_height)) {
        j->local_epoch = epoch; j->local_height = height;
    }
    return MSR_J_OK;
}

int msr_j_watermark(msr_j_t *j, uint8_t fed, uint64_t epoch, uint64_t height,
                    const uint8_t head[32], uint64_t hp, uint32_t hl)
{
    if (!j || !head || !valid_federation(fed) || all_zero(head, 32)) return MSR_J_E_ARG;
    if (j->poisoned) return MSR_J_E_POISONED;
    if (epoch < j->last_epoch) return MSR_J_E_EPOCH;
    rec_t r;
    memset(&r, 0, sizeof(r));
    r.kind = MSR_J_KIND_WATERMARK; r.federation = fed; r.epoch = epoch;
    r.height = height; r.hlc_p = hp; r.hlc_l = hl;
    memcpy(r.parent, head, 32);
    int rc = commit(j, &r);
    if (rc) return rc;
    if (epoch > j->wm_epoch || (epoch == j->wm_epoch && height > j->wm_height)) {
        j->wm_epoch = epoch; j->wm_height = height;
    }
    return MSR_J_OK;
}

int msr_j_check_rollback(const msr_j_t *j, uint64_t pe, uint64_t ph)
{
    if (!j) return MSR_J_E_ARG;
    uint64_t me = j->wm_epoch, mh = j->wm_height;
    if (pe > me || (pe == me && ph > mh)) { me = pe; mh = ph; }
    if (j->local_epoch < me || (j->local_epoch == me && j->local_height < mh))
        return MSR_J_E_ROLLBACK;
    return MSR_J_OK;
}

int msr_j_is_spent(const msr_j_t *j, uint8_t fed, uint8_t lane, uint16_t slot,
                   uint64_t ep, const uint8_t parent[32], const uint8_t **child)
{
    if (child) *child = NULL;
    if (!j || !parent || !j->spent || !valid_federation(fed) || !valid_lane(lane))
        return 0;
    size_t i = 0;
    if (!find_spent(j, fed, lane, slot, ep, parent, &i)) return 0;
    if (child) *child = j->spent[i].child;
    return 1;
}
