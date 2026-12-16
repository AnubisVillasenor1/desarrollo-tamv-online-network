CC ?= cc
CFLAGS ?= -std=c11 -O2 -Wall -Wextra -Werror
SANITIZE ?= -fsanitize=address,undefined -fno-omit-frame-pointer -g
LDLIBS_EDGE ?= -lcrypto
BUILD := build
JOURNAL_TARGET := $(BUILD)/test_journal
EDGE_TARGET := $(BUILD)/test_edge_log

.PHONY: test asan clean

test: $(JOURNAL_TARGET) $(EDGE_TARGET)
	./$(JOURNAL_TARGET)
	./$(EDGE_TARGET)

$(JOURNAL_TARGET): msr_journal.c test/test_journal.c msr_journal.h
	mkdir -p $(BUILD)
	$(CC) $(CFLAGS) -o $@ msr_journal.c test/test_journal.c

$(EDGE_TARGET): msr_edge_log.c test/test_edge_log.c msr_edge_log.h
	mkdir -p $(BUILD)
	$(CC) $(CFLAGS) -o $@ msr_edge_log.c test/test_edge_log.c $(LDLIBS_EDGE)

asan: msr_journal.c test/test_journal.c msr_journal.h msr_edge_log.c test/test_edge_log.c msr_edge_log.h
	mkdir -p $(BUILD)
	$(CC) $(CFLAGS) $(SANITIZE) -o $(BUILD)/test_journal_asan msr_journal.c test/test_journal.c
	$(CC) $(CFLAGS) $(SANITIZE) -o $(BUILD)/test_edge_log_asan msr_edge_log.c test/test_edge_log.c $(LDLIBS_EDGE)
	./$(BUILD)/test_journal_asan
	./$(BUILD)/test_edge_log_asan

clean:
	rm -rf $(BUILD)
