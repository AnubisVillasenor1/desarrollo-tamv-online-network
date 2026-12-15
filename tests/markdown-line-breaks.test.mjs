import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const documents = [
  "docs/research/README.md",
  "docs/integrations/auth0-agent-skills.md",
];

for (const document of documents) {
  test(document + " has no literal escaped newline table separator", async () => {
    const source = await readFile(new URL("../" + document, import.meta.url), "utf8");
    assert.equal(source.includes("\\n|"), false, "Use actual newlines between Markdown table rows.");
  });
}
