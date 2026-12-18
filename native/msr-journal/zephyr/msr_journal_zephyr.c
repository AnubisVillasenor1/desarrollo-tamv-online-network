/* Enlace Zephyr (LittleFS + PSA). EXPERIMENTAL: no compilado ni probado en
 * placa en esta entrega; requiere SDK, board, prj.conf y /lfs montado.
 * Fail-closed: si PSA falla, el SHA devuelve error y el journal no firma. */
#include <errno.h>
#include <string.h>
#include <zephyr/kernel.h>
#include <zephyr/fs/fs.h>
#include <psa/crypto.h>
#include "msr_journal.h"

struct zfile { struct fs_file_t f; };

static int fits_off(uint64_t v) { return v <= (uint64_t)INT64_MAX; }

static int z_size(void *c, uint64_t *out)
{
    struct zfile *z = c;
    off_t cur = fs_tell(&z->f);
    if (cur < 0) return -1;
    if (fs_seek(&z->f, 0, FS_SEEK_END)) return -1;
    off_t end = fs_tell(&z->f);
    if (fs_seek(&z->f, cur, FS_SEEK_SET)) return -1;
    if (end < 0) return -1;
    *out = (uint64_t)end;
    return 0;
}
static int z_read(void *c, uint64_t off, void *b, size_t n)
{
    struct zfile *z = c;
    if (!fits_off(off)) return -1;
    if (fs_seek(&z->f, (off_t)off, FS_SEEK_SET)) return -1;
    return fs_read(&z->f, b, n) == (ssize_t)n ? 0 : -1;
}
static int z_append(void *c, const void *b, size_t n)
{
    struct zfile *z = c;
    if (fs_seek(&z->f, 0, FS_SEEK_END)) return -1;
    return fs_write(&z->f, b, n) == (ssize_t)n ? 0 : -1;
}
static int z_sync(void *c) { return fs_sync(&((struct zfile *)c)->f); }
static int z_trunc(void *c, uint64_t l)
{
    if (!fits_off(l)) return -1;
    return fs_truncate(&((struct zfile *)c)->f, (off_t)l);
}

static int z_sha256(const uint8_t *d, size_t n, uint8_t out[32])
{
    size_t olen = 0;
    psa_status_t status = psa_hash_compute(PSA_ALG_SHA_256, d, n, out, 32, &olen);
    if (status != PSA_SUCCESS || olen != 32) return -1;
    return 0;
}

static struct zfile g_file;
static msr_j_t g_j;
static msr_j_spent_t g_spent[256];
static int g_booted;

int msr_journal_boot(void)
{
    if (g_booted) return -EALREADY;
    if (psa_crypto_init() != PSA_SUCCESS) return -EIO;
    fs_file_t_init(&g_file.f);
    int rc = fs_open(&g_file.f, "/lfs/msr_journal.bin", FS_O_CREATE | FS_O_RDWR);
    if (rc < 0) return rc;
    msr_j_io_t io = { &g_file, z_size, z_read, z_append, z_sync, z_trunc };
    rc = msr_j_open(&g_j, io, z_sha256, g_spent, ARRAY_SIZE(g_spent),
                    1u << MSR_SIG_ED25519);
    if (rc < 0) {
        (void)fs_close(&g_file.f);
        return rc; /* cuarentena: no firmar hasta resincronizar */
    }
    g_booted = 1;
    return 0;
}

msr_j_t *msr_journal_instance(void)
{
    return g_booted ? &g_j : NULL;
}
