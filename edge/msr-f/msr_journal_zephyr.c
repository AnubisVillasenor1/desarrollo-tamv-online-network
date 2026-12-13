/* Enlace a Zephyr (LittleFS). NO compilado ni probado aquí: requiere SDK y placa.
 * SHA-256 por PSA (psa_hash_compute). Firma: ver msr_ed25519_sign() (biblioteca elegida; Mbed TLS integrado no la implementa). */
#include <zephyr/kernel.h>
#include <zephyr/fs/fs.h>
#include <psa/crypto.h>
#include "msr_journal.h"

struct zfile { struct fs_file_t f; };

static int z_size(void *c, uint64_t *out)
{
    struct zfile *z = c; off_t cur = fs_tell(&z->f);
    if (fs_seek(&z->f, 0, FS_SEEK_END)) return -1;
    off_t end = fs_tell(&z->f); (void)fs_seek(&z->f, cur, FS_SEEK_SET);
    if (end < 0) return -1; *out = (uint64_t)end; return 0;
}
static int z_read(void *c, uint64_t off, void *b, size_t n)
{
    struct zfile *z = c;
    if (fs_seek(&z->f, (off_t)off, FS_SEEK_SET)) return -1;
    return fs_read(&z->f, b, n) == (ssize_t)n ? 0 : -1;
}
static int z_append(void *c, const void *b, size_t n)
{
    struct zfile *z = c;
    if (fs_seek(&z->f, 0, FS_SEEK_END)) return -1;
    return fs_write(&z->f, b, n) == (ssize_t)n ? 0 : -1;
}
static int z_sync(void *c)  { return fs_sync(&((struct zfile *)c)->f); }
static int z_trunc(void *c, uint64_t l) { return fs_truncate(&((struct zfile *)c)->f, (off_t)l); }

static void z_sha256(const uint8_t *d, size_t n, uint8_t out[32])
{
    size_t olen = 0;
    if (psa_hash_compute(PSA_ALG_SHA_256, d, n, out, 32, &olen) != PSA_SUCCESS) memset(out, 0, 32);
}

static struct zfile g_file;
static msr_j_t g_j;
static msr_j_spent_t g_spent[256];

int msr_journal_boot(void)
{
    fs_file_t_init(&g_file.f);
    int rc = fs_open(&g_file.f, "/lfs/msr_journal.bin", FS_O_CREATE | FS_O_RDWR);
    if (rc < 0) return rc;
    msr_j_io_t io = { &g_file, z_size, z_read, z_append, z_sync, z_trunc };
    rc = msr_j_open(&g_j, io, z_sha256, g_spent, ARRAY_SIZE(g_spent), 1u << MSR_SIG_ED25519);
    /* Cualquier valor < 0 => N5 (cuarentena): no firmar hasta resincronizar con la federación. */
    return rc;
}
