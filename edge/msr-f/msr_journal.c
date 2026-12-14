#include "msr_journal.h"
#include <string.h>

static void p16(uint8_t *b, uint16_t v){ b[0]=(uint8_t)v; b[1]=(uint8_t)(v>>8); }
static void p32(uint8_t *b, uint32_t v){ for(int i=0;i<4;i++) b[i]=(uint8_t)(v>>(8*i)); }
static void p64(uint8_t *b, uint64_t v){ for(int i=0;i<8;i++) b[i]=(uint8_t)(v>>(8*i)); }
static uint16_t g16(const uint8_t *b){ return (uint16_t)(b[0] | (b[1]<<8)); }
static uint32_t g32(const uint8_t *b){ uint32_t v=0; for(int i=3;i>=0;i--) v=(v<<8)|b[i]; return v; }
static uint64_t g64(const uint8_t *b){ uint64_t v=0; for(int i=7;i>=0;i--) v=(v<<8)|b[i]; return v; }

/* CRC-32/IEEE (igual a crc32_ieee de Zephyr: init 0xFFFFFFFF, poly reflejado 0xEDB88320, xorout). */
static uint32_t crc32_ieee_local(const uint8_t *d, size_t n)
{
    uint32_t c = 0xFFFFFFFFu;
    for (size_t i = 0; i < n; i++) {
        c ^= d[i];
        for (int k = 0; k < 8; k++) c = (c >> 1) ^ (0xEDB88320u & (uint32_t)-(int32_t)(c & 1u));
    }
    return ~c;
}

/* Disposición fija (little-endian explícito), 156 bytes:
 *   0 magic u32 | 4 version u16 | 6 sig_alg u16 | 8 federation u8 | 9 lane u8 | 10 slot u16
 *  12 kind u8 | 13..15 reservado | 16 epoch u64 | 24 seq u64 | 32 hlc_p u64 | 40 hlc_l u32 | 44 reservado u32
 *  48 parent[32] | 80 child[32] | 112 prev_sha[32] | 144 height u64 | 152 crc32 u32 (sobre 0..151) */
typedef struct {
    uint16_t sig_alg; uint8_t federation, lane; uint16_t slot; uint8_t kind;
    uint64_t epoch, seq, hlc_p; uint32_t hlc_l;
    uint8_t parent[32], child[32], prev[32]; uint64_t height;
} rec_t;

static void encode(const rec_t *r, uint8_t out[MSR_J_REC_SIZE])
{
    memset(out, 0, MSR_J_REC_SIZE);
    p32(out+0, MSR_J_MAGIC); p16(out+4, MSR_J_VERSION); p16(out+6, r->sig_alg);
    out[8]=r->federation; out[9]=r->lane; p16(out+10, r->slot); out[12]=r->kind;
    p64(out+16, r->epoch); p64(out+24, r->seq); p64(out+32, r->hlc_p); p32(out+40, r->hlc_l);
    memcpy(out+48, r->parent, 32); memcpy(out+80, r->child, 32); memcpy(out+112, r->prev, 32);
    p64(out+144, r->height);
    p32(out+152, crc32_ieee_local(out, 152));
}

/* 0 = válido; -1 = CRC/magic/versión inválidos */
static int decode(const uint8_t in[MSR_J_REC_SIZE], rec_t *r)
{
    if (g32(in+0) != MSR_J_MAGIC || g16(in+4) != MSR_J_VERSION) return -1;
    if (g32(in+152) != crc32_ieee_local(in, 152)) return -1;
    r->sig_alg=g16(in+6); r->federation=in[8]; r->lane=in[9]; r->slot=g16(in+10); r->kind=in[12];
    r->epoch=g64(in+16); r->seq=g64(in+24); r->hlc_p=g64(in+32); r->hlc_l=g32(in+40);
    memcpy(r->parent,in+48,32); memcpy(r->child,in+80,32); memcpy(r->prev,in+112,32); r->height=g64(in+144);
    return 0;
}

static int find(const msr_j_t *j, uint8_t fed, uint8_t lane, uint16_t slot, uint64_t ep, const uint8_t parent[32])
{
    for (size_t i = 0; i < j->spent_len; i++) {
        const msr_j_spent_t *s = &j->spent[i];
        if (s->federation==fed && s->lane==lane && s->slot==slot && s->epoch==ep && memcmp(s->parent,parent,32)==0)
            return (int)i;
    }
    return -1;
}

static int add_spent(msr_j_t *j, const rec_t *r)
{
    int i = find(j, r->federation, r->lane, r->slot, r->epoch, r->parent);
    if (i >= 0) return memcmp(j->spent[i].child, r->child, 32) == 0 ? 0 : MSR_J_E_CHAIN; /* dos hijos en el diario */
    if (j->spent_len >= j->spent_cap) return MSR_J_E_FULL;
    msr_j_spent_t *s = &j->spent[j->spent_len++];
    s->federation=r->federation; s->lane=r->lane; s->slot=r->slot; s->epoch=r->epoch;
    memcpy(s->parent,r->parent,32); memcpy(s->child,r->child,32);
    return 0;
}

int msr_j_open(msr_j_t *j, msr_j_io_t io, msr_sha256_fn sha, msr_j_spent_t *table, size_t cap, uint32_t allowed)
{
    if (!j || !io.size || !io.read || !io.append || !io.sync || !io.truncate || !sha || !table) return MSR_J_E_ARG;
    memset(j, 0, sizeof(*j)); j->io=io; j->sha256=sha; j->spent=table; j->spent_cap=cap; j->allowed_algs=allowed;
    uint64_t size; if (io.size(io.ctx, &size)) return MSR_J_E_IO;
    uint64_t n = size / MSR_J_REC_SIZE, tail = size % MSR_J_REC_SIZE;
    uint8_t buf[MSR_J_REC_SIZE], prev_raw[MSR_J_REC_SIZE]; rec_t r; uint64_t good = 0;

    for (uint64_t i = 0; i < n; i++) {
        if (io.read(io.ctx, i * MSR_J_REC_SIZE, buf, MSR_J_REC_SIZE)) return MSR_J_E_IO;
        if (decode(buf, &r)) {
            if (i == n - 1 && tail == 0) { tail = MSR_J_REC_SIZE; break; }   /* último registro roto: escritura interrumpida */
            return MSR_J_E_CORRUPT;                                          /* roto en medio: no se repara en silencio */
        }
        if (r.seq != i) return MSR_J_E_CHAIN;
        if (i > 0) { uint8_t h[32]; j->sha256(prev_raw, MSR_J_REC_SIZE, h); if (memcmp(h, r.prev, 32)) return MSR_J_E_CHAIN; }
        else { for (int k=0;k<32;k++) if (r.prev[k]) return MSR_J_E_CHAIN; }
        if (r.epoch < j->last_epoch) return MSR_J_E_EPOCH;
        j->last_epoch = r.epoch;
        if (r.kind == MSR_J_KIND_SPEND) {
            int rc = add_spent(j, &r); if (rc) return rc;
            if (r.epoch > j->local_epoch || (r.epoch == j->local_epoch && r.height > j->local_height)) { j->local_epoch = r.epoch; j->local_height = r.height; }
        } else if (r.kind == MSR_J_KIND_WATERMARK) {
            if (r.epoch > j->wm_epoch || (r.epoch == j->wm_epoch && r.height > j->wm_height)) { j->wm_epoch=r.epoch; j->wm_height=r.height; }
        } else return MSR_J_E_CORRUPT;
        memcpy(prev_raw, buf, MSR_J_REC_SIZE); good = i + 1;
    }
    j->next_seq = good;
    if (good) j->sha256(prev_raw, MSR_J_REC_SIZE, j->last_sha);
    uint64_t keep = good * MSR_J_REC_SIZE;
    if (keep != size) {                       /* descartar cola parcial (solo al final del diario) */
        if (io.truncate(io.ctx, keep) || io.sync(io.ctx)) return MSR_J_E_IO;
        j->truncated_bytes = size - keep;
    }
    return MSR_J_OK;
}

static int commit(msr_j_t *j, rec_t *r)
{
    uint8_t raw[MSR_J_REC_SIZE];
    if (j->failed) return MSR_J_E_IO;     /* tras un fallo el archivo puede tener cola parcial o un registro no confirmado */
    r->seq = j->next_seq; memcpy(r->prev, j->last_sha, 32);
    encode(r, raw);
    if (j->io.append(j->io.ctx, raw, MSR_J_REC_SIZE)) { j->failed = 1; return MSR_J_E_IO; }
    if (j->io.sync(j->io.ctx)) { j->failed = 1; return MSR_J_E_IO; }  /* durable ANTES de devolver éxito */
    j->sha256(raw, MSR_J_REC_SIZE, j->last_sha); j->next_seq++; j->last_epoch = r->epoch;
    return MSR_J_OK;
}

int msr_j_reserve(msr_j_t *j, uint8_t fed, uint8_t lane, uint16_t slot, uint16_t k_max, uint64_t epoch, uint64_t height,
                  const uint8_t parent[32], const uint8_t child[32], uint64_t hp, uint32_t hl, uint16_t alg)
{
    if (!j || !parent || !child || k_max == 0 || slot >= k_max || fed == 0) return MSR_J_E_ARG;
    if (alg > 31 || !(j->allowed_algs & (1u << alg))) return MSR_J_E_ALG;
    if (epoch < j->last_epoch) return MSR_J_E_EPOCH;
    int i = find(j, fed, lane, slot, epoch, parent);
    if (i >= 0) return memcmp(j->spent[i].child, child, 32) == 0 ? MSR_J_OK_REPLAY : MSR_J_E_SPENT;
    if (j->spent_len >= j->spent_cap) return MSR_J_E_FULL;
    rec_t r; memset(&r, 0, sizeof r);
    r.kind=MSR_J_KIND_SPEND; r.federation=fed; r.lane=lane; r.slot=slot; r.epoch=epoch; r.height=height;
    r.hlc_p=hp; r.hlc_l=hl; r.sig_alg=alg; memcpy(r.parent,parent,32); memcpy(r.child,child,32);
    int rc = commit(j, &r); if (rc) return rc;
    rc = add_spent(j, &r); if (rc) return rc;
    if (epoch > j->local_epoch || (epoch == j->local_epoch && height > j->local_height)) { j->local_epoch = epoch; j->local_height = height; }
    return MSR_J_OK;
}

int msr_j_watermark(msr_j_t *j, uint8_t fed, uint64_t epoch, uint64_t height, const uint8_t head[32], uint64_t hp, uint32_t hl)
{
    if (!j || !head || fed == 0) return MSR_J_E_ARG;
    if (epoch < j->last_epoch) return MSR_J_E_EPOCH;
    rec_t r; memset(&r, 0, sizeof r);
    r.kind=MSR_J_KIND_WATERMARK; r.federation=fed; r.epoch=epoch; r.height=height; r.hlc_p=hp; r.hlc_l=hl;
    memcpy(r.parent, head, 32);
    int rc = commit(j, &r); if (rc) return rc;
    if (epoch > j->wm_epoch || (epoch == j->wm_epoch && height > j->wm_height)) { j->wm_epoch=epoch; j->wm_height=height; }
    return MSR_J_OK;
}

int msr_j_check_rollback(const msr_j_t *j, uint64_t pe, uint64_t ph)
{
    if (!j) return MSR_J_E_ARG;
    uint64_t me = j->wm_epoch, mh = j->wm_height;                 /* máximo lexicográfico (época, altura) */
    if (pe > me || (pe == me && ph > mh)) { me = pe; mh = ph; }
    if (j->local_epoch < me || (j->local_epoch == me && j->local_height < mh)) return MSR_J_E_ROLLBACK;
    return MSR_J_OK;
}

int msr_j_is_spent(const msr_j_t *j, uint8_t fed, uint8_t lane, uint16_t slot, uint64_t ep, const uint8_t parent[32], const uint8_t **child)
{
    int i = find(j, fed, lane, slot, ep, parent);
    if (i < 0) return 0;
    if (child) *child = j->spent[i].child;
    return 1;
}
