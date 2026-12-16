#define _POSIX_C_SOURCE 200809L
#include "../msr_edge_log.h"

#include <errno.h>
#include <fcntl.h>
#include <openssl/sha.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/stat.h>
#include <unistd.h>

#define CHECK(condition) do { \
  if (!(condition)) { \
    fprintf(stderr, "FAIL %s:%d: %s (errno=%d)\\n", __FILE__, __LINE__, #condition, errno); \
    exit(1); \
  } \
} while (0)

static uint32_t read_le32(const uint8_t *p) {
  return (uint32_t)p[0] | ((uint32_t)p[1] << 8) | ((uint32_t)p[2] << 16) | ((uint32_t)p[3] << 24);
}

static uint64_t read_le64(const uint8_t *p) {
  uint64_t value = 0;
  for (unsigned i = 0; i < 8; ++i) value |= (uint64_t)p[i] << (8u * i);
  return value;
}

static uint32_t crc32_ieee_test(const uint8_t *data, size_t length) {
  uint32_t crc = UINT32_C(0xffffffff);
  for (size_t i = 0; i < length; ++i) {
    crc ^= data[i];
    for (unsigned bit = 0; bit < 8; ++bit) {
      crc = (crc >> 1) ^ (UINT32_C(0xedb88320) & (uint32_t)-(int32_t)(crc & 1u));
    }
  }
  return ~crc;
}

static void fill(uint8_t out[MSR_HASH_SIZE], uint8_t value) {
  memset(out, value, MSR_HASH_SIZE);
}

static off_t file_size(const char *path) {
  struct stat st;
  CHECK(stat(path, &st) == 0);
  return st.st_size;
}

int main(void) {
  char path[] = "/tmp/tamv-msrf-wal-XXXXXX";
  int seed = mkstemp(path);
  CHECK(seed >= 0);
  CHECK(close(seed) == 0);
  CHECK(unlink(path) == 0);

  msr_edge_journal_t journal;
  CHECK(msr_edge_journal_init(&journal, path) == 0);
  CHECK(journal.fd >= 0);
  CHECK(journal.is_locked_n5 == false);

  /* A second writer must fail to acquire the lifetime advisory lock. */
  msr_edge_journal_t competing;
  CHECK(msr_edge_journal_init(&competing, path) == -8);
  CHECK(competing.fd == -1);

  uint8_t parent1[MSR_HASH_SIZE], child1[MSR_HASH_SIZE];
  uint8_t parent2[MSR_HASH_SIZE], child2[MSR_HASH_SIZE];
  uint8_t parent3[MSR_HASH_SIZE], child3[MSR_HASH_SIZE];
  fill(parent1, 0x11); fill(child1, 0x21);
  fill(parent2, 0x12); fill(child2, 0x22);
  fill(parent3, 0x13); fill(child3, 0x23);

  CHECK(msr_edge_journal_append(&journal, RECORD_TYPE_SPEND, 1, 0, parent1, child1, 0, 1000) == 0);
  CHECK(file_size(path) == (off_t)MSR_RECORD_SIZE);

  uint8_t first[MSR_RECORD_SIZE], second[MSR_RECORD_SIZE], expected_prev[MSR_HASH_SIZE];
  int read_fd = open(path, O_RDONLY);
  CHECK(read_fd >= 0);
  CHECK(pread(read_fd, first, sizeof(first), 0) == (ssize_t)sizeof(first));
  CHECK(memcmp(first, "MSR1", 4) == 0);
  CHECK(first[4] == RECORD_TYPE_SPEND);
  CHECK(read_le64(first + 5) == 1);
  CHECK(read_le64(first + 13) == 0);
  CHECK(memcmp(first + 21, parent1, MSR_HASH_SIZE) == 0);
  CHECK(memcmp(first + 53, child1, MSR_HASH_SIZE) == 0);
  for (size_t i = 85; i < 117; ++i) CHECK(first[i] == 0);
  for (size_t i = 129; i < 152; ++i) CHECK(first[i] == 0);
  CHECK(read_le32(first + 152) == crc32_ieee_test(first, MSR_RECORD_DATA_SIZE));
  CHECK(SHA256(first, sizeof(first), expected_prev) != NULL);

  CHECK(msr_edge_journal_append(&journal, RECORD_TYPE_WATERMARK, 1, 1, parent2, child2, 3, 1001) == 0);
  CHECK(pread(read_fd, second, sizeof(second), (off_t)MSR_RECORD_SIZE) == (ssize_t)sizeof(second));
  CHECK(memcmp(second + 85, expected_prev, MSR_HASH_SIZE) == 0);
  CHECK(read_le32(second + 152) == crc32_ieee_test(second, MSR_RECORD_DATA_SIZE));
  CHECK(close(read_fd) == 0);
  CHECK(file_size(path) == (off_t)(2u * MSR_RECORD_SIZE));

  msr_edge_journal_close(&journal);
  CHECK(msr_edge_journal_init(&journal, path) == 0);
  CHECK(journal.current_epoch == 1 && journal.current_slot == 1);
  CHECK(msr_edge_journal_append(&journal, RECORD_TYPE_SPEND, 2, 0, parent3, child3, 4, 2000) == 0);
  CHECK(file_size(path) == (off_t)(3u * MSR_RECORD_SIZE));

  /* A torn final record is discarded on recovery; complete records remain intact. */
  int append_fd = open(path, O_WRONLY | O_APPEND);
  CHECK(append_fd >= 0);
  const uint8_t tail[] = {0xde, 0xad, 0xbe, 0xef, 0x01, 0x02, 0x03};
  CHECK(write(append_fd, tail, sizeof(tail)) == (ssize_t)sizeof(tail));
  CHECK(fsync(append_fd) == 0);
  CHECK(close(append_fd) == 0);
  msr_edge_journal_close(&journal);
  CHECK(msr_edge_journal_init(&journal, path) == 0);
  CHECK(file_size(path) == (off_t)(3u * MSR_RECORD_SIZE));
  CHECK(journal.current_epoch == 2 && journal.current_slot == 0);

  /* Slot/epoch regression is a hard N5 transition and must not append bytes. */
  off_t before_regression = file_size(path);
  CHECK(msr_edge_journal_append(&journal, RECORD_TYPE_SPEND, 1, 9, parent1, child1, 0, 900) == -101);
  CHECK(journal.is_locked_n5 == true);
  CHECK(msr_edge_journal_append(&journal, RECORD_TYPE_SPEND, 3, 0, parent1, child1, 0, 3000) == -100);
  CHECK(file_size(path) == before_regression);
  msr_edge_journal_close(&journal);

  /* Corruption in a complete record must be rejected and lock the journal. */
  int corrupt_fd = open(path, O_RDWR);
  CHECK(corrupt_fd >= 0);
  uint8_t byte = 0xff;
  CHECK(pwrite(corrupt_fd, &byte, 1, (off_t)MSR_RECORD_SIZE + 21) == 1);
  CHECK(fsync(corrupt_fd) == 0);
  CHECK(close(corrupt_fd) == 0);
  CHECK(msr_edge_journal_init(&journal, path) == -4);
  CHECK(journal.is_locked_n5 == true);
  CHECK(msr_edge_journal_append(&journal, RECORD_TYPE_SPEND, 3, 1, parent1, child1, 0, 3001) == -100);
  msr_edge_journal_close(&journal);

  CHECK(unlink(path) == 0);
  puts("edge WAL: CRC, SHA-256 chain, replay, truncation, lock and N5 tests passed");
  return 0;
}
