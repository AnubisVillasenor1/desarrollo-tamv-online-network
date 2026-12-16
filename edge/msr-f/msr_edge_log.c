#define _POSIX_C_SOURCE 200809L
#include "msr_edge_log.h"

#include <errno.h>
#include <fcntl.h>
#include <openssl/sha.h>
#include <string.h>
#include <sys/file.h>
#include <sys/stat.h>
#include <unistd.h>

static void put_le32(uint8_t *out, uint32_t value) {
    for (unsigned i = 0; i < 4; ++i) out[i] = (uint8_t)(value >> (8u * i));
}
static void put_le64(uint8_t *out, uint64_t value) {
    for (unsigned i = 0; i < 8; ++i) out[i] = (uint8_t)(value >> (8u * i));
}
static uint32_t get_le32(const uint8_t *in) {
    uint32_t value = 0;
    for (unsigned i = 0; i < 4; ++i) value |= (uint32_t)in[i] << (8u * i);
    return value;
}
static uint64_t get_le64(const uint8_t *in) {
    uint64_t value = 0;
    for (unsigned i = 0; i < 8; ++i) value |= (uint64_t)in[i] << (8u * i);
    return value;
}
static uint32_t crc32_ieee(const uint8_t *data, size_t length) {
    uint32_t crc = UINT32_C(0xffffffff);
    for (size_t i = 0; i < length; ++i) {
        crc ^= data[i];
        for (unsigned bit = 0; bit < 8; ++bit)
            crc = (crc >> 1) ^ (UINT32_C(0xedb88320) & (uint32_t)-(int32_t)(crc & 1u));
    }
    return ~crc;
}
static int read_full_at(int fd, uint8_t *buf, size_t len, off_t offset) {
    size_t done = 0;
    while (done < len) {
        ssize_t n = pread(fd, buf + done, len - done, offset + (off_t)done);
        if (n == 0) return (int)done;
        if (n < 0) { if (errno == EINTR) continue; return -1; }
        done += (size_t)n;
    }
    return (int)done;
}
static int write_full(int fd, const uint8_t *buf, size_t len) {
    size_t done = 0;
    while (done < len) {
        ssize_t n = write(fd, buf + done, len - done);
        if (n < 0) { if (errno == EINTR) continue; return -1; }
        if (n == 0) return -1;
        done += (size_t)n;
    }
    return 0;
}
static void encode_record(uint8_t out[MSR_RECORD_SIZE], msr_record_type_t type,
                          uint64_t epoch, uint64_t slot,
                          const uint8_t parent[MSR_HASH_SIZE],
                          const uint8_t child[MSR_HASH_SIZE],
                          const uint8_t prev[MSR_HASH_SIZE],
                          uint32_t logical, uint64_t physical) {
    memset(out, 0, MSR_RECORD_SIZE);
    memcpy(out, "MSR1", 4);
    out[4] = (uint8_t)type;
    put_le64(out + 5, epoch);
    put_le64(out + 13, slot);
    memcpy(out + 21, parent, MSR_HASH_SIZE);
    memcpy(out + 53, child, MSR_HASH_SIZE);
    memcpy(out + 85, prev, MSR_HASH_SIZE);
    put_le32(out + 117, logical);
    put_le64(out + 121, physical);
    /* bytes 129..151 are reserved and remain zero */
    put_le32(out + 152, crc32_ieee(out, MSR_RECORD_DATA_SIZE));
}
static int valid_record(const uint8_t rec[MSR_RECORD_SIZE], const uint8_t expected_prev[MSR_HASH_SIZE],
                        bool first) {
    if (memcmp(rec, "MSR1", 4) != 0) return 0;
    if (rec[4] != RECORD_TYPE_SPEND && rec[4] != RECORD_TYPE_WATERMARK) return 0;
    if (get_le32(rec + 152) != crc32_ieee(rec, MSR_RECORD_DATA_SIZE)) return 0;
    for (size_t i = 129; i < 152; ++i) if (rec[i] != 0) return 0;
    if (first) {
        uint8_t zero[MSR_HASH_SIZE] = {0};
        if (memcmp(rec + 85, zero, MSR_HASH_SIZE) != 0) return 0;
    } else if (memcmp(rec + 85, expected_prev, MSR_HASH_SIZE) != 0) return 0;
    return 1;
}

int msr_edge_journal_init(msr_edge_journal_t *journal, const char *path) {
    if (!journal || !path) return -1;
    memset(journal, 0, sizeof(*journal));
    journal->fd = -1;
    int fd = open(path, O_RDWR | O_CREAT | O_APPEND, S_IRUSR | S_IWUSR);
    if (fd < 0) return -1;
    journal->fd = fd;
    /* One process owns the journal for its lifetime; reject concurrent writers. */
    if (flock(fd, LOCK_EX | LOCK_NB) < 0) { close(fd); journal->fd = -1; return -8; }

    struct stat st;
    if (fstat(fd, &st) < 0 || st.st_size < 0) { journal->is_locked_n5 = true; return -2; }
    off_t full_bytes = st.st_size - (st.st_size % (off_t)MSR_RECORD_SIZE);
    /* Only a torn final record may be truncated; every complete record is verified. */
    if (full_bytes != st.st_size) {
        if (ftruncate(fd, full_bytes) < 0 || fsync(fd) < 0) {
            journal->is_locked_n5 = true; return -3;
        }
    }

    uint8_t rec[MSR_RECORD_SIZE];
    uint8_t expected_prev[MSR_HASH_SIZE] = {0};
    uint64_t last_epoch = 0, last_slot = 0;
    off_t offset = 0;
    bool first = true;
    while (offset < full_bytes) {
        int n = read_full_at(fd, rec, sizeof(rec), offset);
        if (n != (int)sizeof(rec) || !valid_record(rec, expected_prev, first)) {
            journal->is_locked_n5 = true; return -4;
        }
        uint64_t epoch = get_le64(rec + 5), slot = get_le64(rec + 13);
        if (!first && (epoch < last_epoch || (epoch == last_epoch && slot < last_slot))) {
            journal->is_locked_n5 = true; return -5;
        }
        if (SHA256(rec, sizeof(rec), expected_prev) == NULL) {
            journal->is_locked_n5 = true; return -6;
        }
        last_epoch = epoch; last_slot = slot; first = false;
        offset += (off_t)MSR_RECORD_SIZE;
    }
    journal->current_epoch = last_epoch;
    journal->current_slot = last_slot;
    memcpy(journal->last_record_sha, expected_prev, MSR_HASH_SIZE);
    if (lseek(fd, 0, SEEK_END) < 0) { journal->is_locked_n5 = true; return -7; }
    return 0;
}

int msr_edge_journal_append(msr_edge_journal_t *journal, msr_record_type_t type,
                            uint64_t epoch, uint64_t slot,
                            const uint8_t parent_hash[MSR_HASH_SIZE],
                            const uint8_t child_hash[MSR_HASH_SIZE],
                            uint32_t hlc_logical, uint64_t hlc_physical) {
    if (!journal || journal->fd < 0 || !parent_hash || !child_hash) return -1;
    if (journal->is_locked_n5) return -100;
    if (type != RECORD_TYPE_SPEND && type != RECORD_TYPE_WATERMARK) return -2;
    if (epoch < journal->current_epoch ||
        (epoch == journal->current_epoch && slot < journal->current_slot)) {
        journal->is_locked_n5 = true; return -101;
    }
    uint8_t rec[MSR_RECORD_SIZE], digest[MSR_HASH_SIZE];
    encode_record(rec, type, epoch, slot, parent_hash, child_hash,
                  journal->last_record_sha, hlc_logical, hlc_physical);
    if (write_full(journal->fd, rec, sizeof(rec)) < 0) {
        journal->is_locked_n5 = true; return -3;
    }
    /* Durability barrier must succeed before caller is permitted to sign/transmit. */
    if (fsync(journal->fd) < 0) { journal->is_locked_n5 = true; return -4; }
    if (SHA256(rec, sizeof(rec), digest) == NULL) { journal->is_locked_n5 = true; return -5; }
    memcpy(journal->last_record_sha, digest, MSR_HASH_SIZE);
    journal->current_epoch = epoch;
    journal->current_slot = slot;
    return 0;
}

void msr_edge_journal_close(msr_edge_journal_t *journal) {
    if (!journal) return;
    if (journal->fd >= 0) close(journal->fd);
    journal->fd = -1;
}
