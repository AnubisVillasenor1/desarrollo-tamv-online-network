import assert from "node:assert/strict";
import test from "node:test";

import { parseBibTeX } from "../scripts/build-research-catalog.mjs";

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
