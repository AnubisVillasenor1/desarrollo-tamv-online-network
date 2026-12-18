#include "msr_journal.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

/* SHA-256 mínimo solo para pruebas en host (en Zephyr: PSA). */
static const uint32_t K[64] = {
  0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
  0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
  0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
  0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
  0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2};
#define ROR(x, n) (((x) >> (n)) | ((x) << (32 - (n))))
static int sha256(const uint8_t *d, size_t n, uint8_t out[32])
{
    if (!d || !out) return -1;
    uint32_t h[8] = {0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
                     0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19};
    size_t total = ((n + 9 + 63) / 64) * 64;
    uint8_t *m = calloc(total, 1);
    if (!m) return -1;
    memcpy(m, d, n); m[n] = 0x80;
    uint64_t bits = (uint64_t)n * 8;
    for (int i = 0; i < 8; i++) m[total - 1 - i] = (uint8_t)(bits >> (8 * i));
    for (size_t o = 0; o < total; o += 64) {
        uint32_t w[64];
        for (int i = 0; i < 16; i++)
            w[i] = (uint32_t)m[o+4*i] << 24 | (uint32_t)m[o+4*i+1] << 16
                 | (uint32_t)m[o+4*i+2] << 8 | m[o+4*i+3];
        for (int i = 16; i < 64; i++) {
            uint32_t s0 = ROR(w[i-15],7) ^ ROR(w[i-15],18) ^ (w[i-15] >> 3);
            uint32_t s1 = ROR(w[i-2],17) ^ ROR(w[i-2],19) ^ (w[i-2] >> 10);
            w[i] = w[i-16] + s0 + w[i-7] + s1;
        }
        uint32_t a=h[0],b=h[1],c=h[2],dd=h[3],e=h[4],f=h[5],g=h[6],hh=h[7];
        for (int i = 0; i < 64; i++) {
            uint32_t S1 = ROR(e,6) ^ ROR(e,11) ^ ROR(e,25);
            uint32_t ch = (e & f) ^ (~e & g);
            uint32_t t1 = hh + S1 + ch + K[i] + w[i];
            uint32_t S0 = ROR(a,2) ^ ROR(a,13) ^ ROR(a,22);
            uint32_t mj = (a & b) ^ (a & c) ^ (b & c);
            uint32_t t2 = S0 + mj;
            hh=g; g=f; f=e; e=dd+t1; dd=c; c=b; b=a; a=t1+t2;
        }
        h[0]+=a; h[1]+=b; h[2]+=c; h[3]+=dd; h[4]+=e; h[5]+=f; h[6]+=g; h[7]+=hh;
    }
    for (int i = 0; i < 8; i++) {
        out[4*i] = (uint8_t)(h[i] >> 24); out[4*i+1] = (uint8_t)(h[i] >> 16);
        out[4*i+2] = (uint8_t)(h[i] >> 8); out[4*i+3] = (uint8_t)h[i];
    }
    free(m);
    return 0;
}

typedef struct { uint8_t buf[1 << 16]; uint64_t len; int fail_sync; int torn_bytes; } mem_t;
static int m_size(void *c, uint64_t *o) { *o = ((mem_t *)c)->len; return 0; }
static int m_read(void *c, uint64_t off, void *b, size_t n)
{
    mem_t *m = c;
    if (off + n > m->len) return -1;
    memcpy(b, m->buf + off, n);
    return 0;
}
static int m_append(void *c, const void *b, size_t n)
{
    mem_t *m = c;
    size_t w = m->torn_bytes ? (size_t)m->torn_bytes : n;
    if (m->len + w > sizeof(m->buf)) return -1;
    memcpy(m->buf + m->len, b, w);
    m->len += w;
    return m->torn_bytes ? -1 : 0;
}
static int m_sync(void *c) { return ((mem_t *)c)->fail_sync ? -1 : 0; }
static int m_trunc(void *c, uint64_t l) { ((mem_t *)c)->len = l; return 0; }
static msr_j_io_t mem_io(mem_t *m)
{
    msr_j_io_t io = { m, m_size, m_read, m_append, m_sync, m_trunc };
    return io;
}

#define ALGS (1u << MSR_SIG_ED25519)
static msr_j_spent_t table[64];
static int failures;
static int checks;
#define CHECK(cond) do { \
    checks++; \
    if (!(cond)) { failures++; printf("FAIL %s:%d: %s\n", __FILE__, __LINE__, #cond); } \
} while (0)

static void fill(uint8_t out[32], int v) { memset(out, v, 32); }
static int open_j(msr_j_t *j, mem_t *m)
{
    return msr_j_open(j, mem_io(m), sha256, table, 64, ALGS);
}
static int reserve(msr_j_t *j, const uint8_t *p, const uint8_t *c, uint64_t h, uint64_t ep)
{
    return msr_j_reserve(j, 3, MSR_J_LANE_STRONG_K1, 0, 1, ep, h, p, c, 1000, 0, MSR_SIG_ED25519);
}

int main(void)
{
    uint8_t d[32];
    int rc = sha256((const uint8_t *)"abc", 3, d);
    CHECK(rc == 0 && d[0] == 0xba && d[1] == 0x78 && d[31] == 0xad);

    static mem_t m;
    msr_j_t j;
    uint8_t p1[32], p2[32], p3[32], c1[32], c2[32], c3[32], cx[32];
    fill(p1,1); fill(p2,2); fill(p3,3); fill(c1,11); fill(c2,12); fill(c3,13); fill(cx,99);

    rc = open_j(&j, &m); CHECK(rc == MSR_J_OK);
    rc = reserve(&j, p1, c1, 1, 5); CHECK(rc == MSR_J_OK);
    rc = reserve(&j, p2, c2, 2, 5); CHECK(rc == MSR_J_OK);
    rc = reserve(&j, p3, c3, 3, 5); CHECK(rc == MSR_J_OK);
    CHECK(m.len == 3u * MSR_J_REC_SIZE);
    rc = reserve(&j, p1, cx, 1, 5); CHECK(rc == MSR_J_E_SPENT);   /* fork */
    rc = reserve(&j, p1, c1, 1, 5); CHECK(rc == MSR_J_OK_REPLAY);
    CHECK(m.len == 3u * MSR_J_REC_SIZE);

    /* validación: alg 0, federación fuera de 1..7, lane inválida, NULL */
    rc = msr_j_reserve(&j, 3, 1, 0, 1, 5, 4, cx, c1, 1000, 0, 0);
    CHECK(rc == MSR_J_E_ALG);
    rc = msr_j_reserve(&j, 8, 1, 0, 1, 5, 4, cx, c1, 1000, 0, MSR_SIG_ED25519);
    CHECK(rc == MSR_J_E_ARG);
    rc = msr_j_reserve(&j, 3, 9, 0, 1, 5, 4, cx, c1, 1000, 0, MSR_SIG_ED25519);
    CHECK(rc == MSR_J_E_ARG);
    CHECK(msr_j_is_spent(NULL, 3, 1, 0, 5, p1, NULL) == 0);
    CHECK(msr_j_is_spent(&j, 3, 1, 0, 5, NULL, NULL) == 0);
    const uint8_t *child = NULL;
    CHECK(msr_j_is_spent(&j, 3, 1, 0, 5, p1, &child) == 1 && child != NULL
          && memcmp(child, c1, 32) == 0);

    rc = open_j(&j, &m); CHECK(rc == MSR_J_OK);                    /* reinicio */
    CHECK(j.next_seq == 3 && j.local_height == 3 && j.truncated_bytes == 0);
    rc = reserve(&j, p2, cx, 2, 5); CHECK(rc == MSR_J_E_SPENT);

    /* escritura interrumpida: cola parcial se descarta */
    uint8_t p4[32], c4[32]; fill(p4,4); fill(c4,14);
    m.torn_bytes = 50;
    rc = reserve(&j, p4, c4, 4, 5); CHECK(rc == MSR_J_E_IO);
    rc = reserve(&j, p4, c4, 4, 5); CHECK(rc == MSR_J_E_POISONED);
    m.torn_bytes = 0;
    rc = open_j(&j, &m); CHECK(rc == MSR_J_OK && j.truncated_bytes == 50 && j.next_seq == 3);
    rc = reserve(&j, p4, c4, 4, 5); CHECK(rc == MSR_J_OK);

    /* sync que falla: envenena; al reabrir el registro completo queda y
     * el reintento idéntico es replay, el fork sigue bloqueado */
    uint8_t p5[32], c5[32]; fill(p5,5); fill(c5,15);
    m.fail_sync = 1;
    rc = reserve(&j, p5, c5, 5, 5); CHECK(rc == MSR_J_E_IO);
    rc = reserve(&j, p5, c5, 5, 5); CHECK(rc == MSR_J_E_POISONED);
    m.fail_sync = 0;
    rc = open_j(&j, &m); CHECK(rc == MSR_J_OK);
    rc = reserve(&j, p5, c5, 5, 5); CHECK(rc == MSR_J_OK_REPLAY);
    rc = reserve(&j, p5, cx, 5, 5); CHECK(rc == MSR_J_E_SPENT);

    /* corrupción en medio y en el último registro completo: fallo cerrado */
    static mem_t k;
    memcpy(&k, &m, sizeof(k));
    k.buf[MSR_J_REC_SIZE + 60] ^= 0xFF;
    rc = open_j(&j, &k); CHECK(rc == MSR_J_E_CORRUPT);
    memcpy(&k, &m, sizeof(k));
    k.buf[k.len - 10] ^= 0xFF;
    rc = open_j(&j, &k); CHECK(rc == MSR_J_E_CORRUPT);

    /* watermark y anti-rollback */
    rc = open_j(&j, &m); CHECK(rc == MSR_J_OK && j.local_height == 5);
    uint8_t head[32]; fill(head, 77);
    rc = msr_j_watermark(&j, 3, 5, 5, head, 1000, 0); CHECK(rc == MSR_J_OK);
    CHECK(msr_j_check_rollback(&j, 5, 5) == MSR_J_OK);
    CHECK(msr_j_check_rollback(&j, 5, 9) == MSR_J_E_ROLLBACK);
    CHECK(msr_j_check_rollback(NULL, 5, 5) == MSR_J_E_ARG);

    printf("msr-journal: %d checks, %d failures\n", checks, failures);
    return failures == 0 ? 0 : 1;
}
