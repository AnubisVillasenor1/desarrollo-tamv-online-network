/* MSR-F v2 · Diario WAL del borde con marcas de agua. Núcleo portable.
 * Regla de oro: msr_j_reserve() debe devolver >= 0 ANTES de firmar o
 * transmitir un hijo. Formato en disco v1, registro fijo de 156 bytes LE.
 * Sin MAC ni firma: CRC32 + cadena SHA-256 detectan corrupción accidental,
 * NO manipulación deliberada con reescritura completa (ver README). */
#ifndef MSR_JOURNAL_H
#define MSR_JOURNAL_H
#include <stddef.h>
#include <stdint.h>

#define MSR_J_MAGIC     0x4A53544Du   /* bytes 'M','T','S','J' en disco (LE) */
#define MSR_J_VERSION   1u
#define MSR_J_REC_SIZE  156u

enum { MSR_J_KIND_SPEND = 1, MSR_J_KIND_WATERMARK = 2 };
enum { MSR_J_LANE_STRONG_K1 = 1, MSR_J_LANE_EVENTUAL_KN = 2 };
enum { MSR_SIG_ED25519 = 1, MSR_SIG_P256 = 2, MSR_SIG_MLDSA44 = 3 };

/* Códigos: >=0 éxito; <0 error (todos cierran en falla: NO firmar). */
enum {
    MSR_J_OK          = 0,
    MSR_J_OK_REPLAY   = 1,    /* mismo padre y mismo hijo: idempotente */
    MSR_J_E_SPENT     = -1,   /* padre ya gastado con OTRO hijo */
    MSR_J_E_IO        = -2,
    MSR_J_E_CORRUPT   = -3,
    MSR_J_E_CHAIN     = -4,
    MSR_J_E_ROLLBACK  = -5,
    MSR_J_E_FULL      = -6,
    MSR_J_E_ARG       = -7,
    MSR_J_E_EPOCH     = -8,
    MSR_J_E_ALG       = -9,
    MSR_J_E_POISONED  = -10   /* commit falló: reabrir antes de seguir */
};

typedef struct {
    void *ctx;
    int (*size)(void *ctx, uint64_t *out);
    int (*read)(void *ctx, uint64_t off, void *buf, size_t n);
    int (*append)(void *ctx, const void *buf, size_t n);
    int (*sync)(void *ctx);
    int (*truncate)(void *ctx, uint64_t len);
} msr_j_io_t;

/* Devuelve 0 en éxito, !=0 en error (fail-closed, nunca rellena ceros). */
typedef int (*msr_sha256_fn)(const uint8_t *data, size_t n, uint8_t out[32]);

typedef struct {
    uint8_t  federation, lane;
    uint16_t slot;
    uint64_t epoch;
    uint8_t  parent[32], child[32];
} msr_j_spent_t;

typedef struct {
    msr_j_io_t io;
    msr_sha256_fn sha256;
    msr_j_spent_t *spent; size_t spent_cap, spent_len;
    uint64_t next_seq;
    uint8_t  last_sha[32];
    uint64_t last_epoch;
    uint64_t local_epoch, local_height;
    uint64_t wm_epoch, wm_height;
    uint32_t allowed_algs;
    uint64_t truncated_bytes;
    int poisoned;
} msr_j_t;

/* Reproduce el diario y reconstruye padres gastados. Solo descarta una cola
 * parcial (<156 B); un registro completo corrupto es MSR_J_E_CORRUPT. */
int msr_j_open(msr_j_t *j, msr_j_io_t io, msr_sha256_fn sha,
               msr_j_spent_t *table, size_t cap, uint32_t allowed_algs);

/* Registra y hace durable el gasto de parent con child antes de firmar. */
int msr_j_reserve(msr_j_t *j, uint8_t federation, uint8_t lane, uint16_t slot,
                  uint16_t k_max, uint64_t epoch, uint64_t height,
                  const uint8_t parent[32], const uint8_t child[32],
                  uint64_t hlc_p, uint32_t hlc_l, uint16_t sig_alg);

/* Marca de agua YA verificada por el llamador (firmas de pares fuera). */
int msr_j_watermark(msr_j_t *j, uint8_t federation, uint64_t epoch,
                    uint64_t height, const uint8_t head_cert[32],
                    uint64_t hlc_p, uint32_t hlc_l);

int msr_j_check_rollback(const msr_j_t *j, uint64_t peer_epoch, uint64_t peer_height);

/* 1 si gastado, 0 si no o si los argumentos son inválidos. Seguro ante NULL. */
int msr_j_is_spent(const msr_j_t *j, uint8_t federation, uint8_t lane,
                   uint16_t slot, uint64_t epoch, const uint8_t parent[32],
                   const uint8_t **child_out);
#endif
