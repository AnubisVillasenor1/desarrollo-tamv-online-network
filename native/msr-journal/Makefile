CC ?= cc
CFLAGS ?= -std=c11 -Wall -Wextra -Werror -O2
CPPFLAGS += -Iinclude

.PHONY: test test-sanitize clean

test: build/test_journal
	./build/test_journal

build/test_journal: src/msr_journal.c tests/test_journal.c include/msr_journal.h
	mkdir -p build
	$(CC) $(CPPFLAGS) $(CFLAGS) src/msr_journal.c tests/test_journal.c -o $@

test-sanitize: build/test_journal_sanitize
	./build/test_journal_sanitize

build/test_journal_sanitize: src/msr_journal.c tests/test_journal.c include/msr_journal.h
	mkdir -p build
	$(CC) $(CPPFLAGS) $(CFLAGS) -g -fsanitize=address,undefined \
		src/msr_journal.c tests/test_journal.c -o $@

clean:
	rm -rf build
