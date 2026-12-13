CC ?= cc
CFLAGS ?= -std=c11 -O2 -Wall -Wextra -Werror
SANITIZE ?= -fsanitize=address,undefined -fno-omit-frame-pointer -g
BUILD := build
TARGET := $(BUILD)/test_journal

.PHONY: test asan clean

test: $(TARGET)
	./$(TARGET)

$(TARGET): msr_journal.c test/test_journal.c msr_journal.h
	mkdir -p $(BUILD)
	$(CC) $(CFLAGS) -o $@ msr_journal.c test/test_journal.c

asan: msr_journal.c test/test_journal.c msr_journal.h
	mkdir -p $(BUILD)
	$(CC) $(CFLAGS) $(SANITIZE) -o $(BUILD)/test_journal_asan msr_journal.c test/test_journal.c
	./$(BUILD)/test_journal_asan

clean:
	rm -rf $(BUILD)
