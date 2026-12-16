#ifndef MSR_EDGE_LOG_H
#define MSR_EDGE_LOG_H

#include <stdbool.h>
#include <stddef.h>
#include <stdint.h>

#define MSR_RECORD_SIZE 156u
#define MSR_RECORD_DATA_SIZE 152u
#define MSR_HASH_SIZE 32u
#define MSR_N5_LOCK_STATE 0xFFu

typedef enum {
    RECORD_TYPE_SPEND = 0x01,
    RECORD_TYPE_WATERMARK = 0x02
} msr_record_type_t;

/*
 * Wire format is serialized field-by-field; this structure is NOT written
 * directly to disk. All integer fields are explicitly little-endian.
 *
 * Offset/size:
 *   magic[4]         0..3   "MSR1"
 *   type             4
 *   epoch_le[8]      5..12
 *   slot_le[8]       13..20
 *   parent_hash[32]  21..52
 *   child_hash[32]   53..84
 *   prev_sha256[32]  85..116
 *   hlc_logical_le[4]117..120
 *   hlc_physical_le[8]121..128
 *   reserved[23]     129..151
 *   crc32_le[4]      152..155 (CRC-32/IEEE of bytes 0..151)
 */
typedef struct {
    uint8_t magic[4];
    uint8_t record_type;
    uint64_t epoch;
    uint64_t slot;
    uint8_t parent_hash[MSR_HASH_SIZE];
    uint8_t child_hash[MSR_HASH_SIZE];
    uint8_t prev_record_sha[MSR_HASH_SIZE];
    uint32_t hlc_logical;
    uint64_t hlc_physical;
    uint8_t reserved[23];
    uint32_t crc32;
} msr_edge_record_t;

typedef struct {
    int fd;
    uint64_t current_epoch;
    uint64_t current_slot;
    uint8_t last_record_sha[MSR_HASH_SIZE];
    bool is_locked_n5;
} msr_edge_journal_t;

/* Returns 0 on success; nonzero on I/O, integrity, or fail-closed errors. */
int msr_edge_journal_init(msr_edge_journal_t *journal, const char *path);
int msr_edge_journal_append(msr_edge_journal_t *journal, msr_record_type_t type,
                            uint64_t epoch, uint64_t slot,
                            const uint8_t parent_hash[MSR_HASH_SIZE],
                            const uint8_t child_hash[MSR_HASH_SIZE],
                            uint32_t hlc_logical, uint64_t hlc_physical);
void msr_edge_journal_close(msr_edge_journal_t *journal);

#endif
