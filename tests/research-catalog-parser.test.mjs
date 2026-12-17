import assert from "node:assert/strict";
import test from "node:test";

import { parseBibTeX, summarizeBibTeXStructure, validateExpectedStructure } from "../scripts/build-research-catalog.mjs";

test("BibTeX parser preserves nested braces and commas inside values", () => {
  const source = String.raw`@article{Example25,
    author = {Doe, Jane and Smith, John},
    title = {A {Nested} Title: Methods, Limits, and Evidence},
    journal = {Journal of Tests},
    year = {2025},
    doi = {10.1234/example.25}
  }`;
  const [entry] = parseBibTeX(source, "test");
  assert.equal(entry.key, "Example25");
  assert.equal(entry.type, "article");
  assert.equal(entry.fields.author, "Doe, Jane and Smith, John");
  assert.equal(entry.fields.title, "A {Nested} Title: Methods, Limits, and Evidence");
  assert.equal(entry.fields.year, "2025");
  assert.equal(entry.fields.doi, "10.1234/example.25");
});

test("BibTeX parser supports quoted values, URL fields and multiple records", () => {
  const source = String.raw`@misc{One,
    title = "Quoted title: with comma, and punctuation",
    url = {https://example.org/item}
  }
  @inproceedings{Two,
    title = {Second {Work}},
    booktitle = {Proceedings}
  }`;
  const entries = parseBibTeX(source, "test");
  assert.equal(entries.length, 2);
  assert.equal(entries[0].fields.title, "Quoted title: with comma, and punctuation");
  assert.equal(entries[0].fields.url, "https://example.org/item");
  assert.equal(entries[1].fields.title, "Second {Work}");
  assert.equal(entries[1].fields.booktitle, "Proceedings");
});

test("BibTeX parser does not treat parentheses inside braced values as entry terminators", () => {
  const source = String.raw`@misc(Parenthesized25,
    title = {A title (with nested parentheses)},
    note = {Outer {inner (parentheses)} value},
    year = 2025
  )`;
  const [entry] = parseBibTeX(source, "test");
  assert.equal(entry.key, "Parenthesized25");
  assert.equal(entry.fields.title, "A title (with nested parentheses)");
  assert.equal(entry.fields.note, "Outer {inner (parentheses)} value");
  assert.equal(entry.fields.year, "2025");
});

test("BibTeX parser rejects an unclosed entry", () => {
  assert.throws(() => parseBibTeX("@article{Broken, title = {never closed", "test"), /Unclosed BibTeX entry Broken/);
});

test("bibliography structure validator detects DOI and title conflicts", () => {
  const source = String.raw`@article{A,
    title = {Same Title},
    doi = {https://doi.org/10.1000/EXAMPLE},
    year = {2024}
  }
  @article{B,
    title = {Same-title!},
    doi = {10.1000/example}
  }`;
  const actual = summarizeBibTeXStructure(parseBibTeX(source, "test"));
  assert.equal(actual.duplicate_keys, 0);
  assert.equal(actual.doi_records, 2);
  assert.equal(actual.url_only_records, 0);
  assert.equal(actual.without_doi_or_url, 0);
  assert.equal(actual.duplicate_dois, 1);
  assert.deepEqual(actual.missing_year_keys, ["B"]);
  assert.deepEqual(actual.duplicate_title_key_groups, [["A", "B"]]);
  assert.throws(() => validateExpectedStructure(actual, {
    duplicate_keys: 0, doi_records: 2, url_only_records: 0, without_doi_or_url: 0,
    duplicate_dois: 0, missing_year_keys: ["B"], duplicate_title_key_groups: [["A", "B"]]
  }), /duplicate_dois/);
});
