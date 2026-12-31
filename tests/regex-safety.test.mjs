import test from "node:test";
import assert from "node:assert/strict";

import {
  CODEQL_EXIT_CODES,
  assertBoundedInput,
  describeCodeQlExitCode,
  isPotentiallyUnsafeRegex,
  safeRegexTest,
  safeTrim,
} from "../lib/security/regex-safety.ts";

test("safeTrim removes leading/trailing whitespace without regex backtracking pattern", () => {
  assert.equal(safeTrim("  hola  "), "hola");
  assert.equal(safeTrim("\n\t hola mundo \t\n"), "hola mundo");
  assert.equal(safeTrim("   "), "");
});

test("assertBoundedInput enforces max length", () => {
  assert.equal(assertBoundedInput("abc", 3), "abc");
  assert.throws(() => assertBoundedInput("abcd", 3, "name"), /name exceeds max length/);
});

test("detects potentially unsafe regex patterns", () => {
  assert.equal(isPotentiallyUnsafeRegex("^(a+)+$").unsafe, true);
  assert.equal(isPotentiallyUnsafeRegex("^\\s+|\\s+$").unsafe, true);
  assert.equal(isPotentiallyUnsafeRegex("^[a-z0-9_-]{1,32}$").unsafe, false);
});

test("safeRegexTest blocks unsafe patterns and oversized input", () => {
  assert.equal(safeRegexTest("^[a-z]+$", "u", "hola", 100), true);
  assert.throws(() => safeRegexTest("^(a+)+$", "u", "aaaaaaaa", 100), /Potentially unsafe regex blocked/);
  assert.throws(() => safeRegexTest("^[a-z]+$", "u", "toolong", 3), /exceeds max length/);
});

test("maps CodeQL exit codes", () => {
  assert.equal(CODEQL_EXIT_CODES.SUCCESS, 0);
  assert.match(describeCodeQlExitCode(33), /timed out/i);
  assert.match(describeCodeQlExitCode(999), /Unknown/);
});
