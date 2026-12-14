# Academic Writing Toolkit — citation audit report

**Run date:** 2026-12-13  
**Inputs:** Undermind English manuscript v0.1.1, Spanish manuscript v0.1.0, and a reading-note set assembled from the English manuscript's reference section.  
**Style requested from the tool:** Harvard author-date.  
**Scope:** automated citation/source matching and a limited style scan; not a full peer review, DOI validation, legal review, or final editorial compliance check.

## Results

| Manuscript | Tool result | Interpretation |
|---|---:|---|
| English v0.1.1 | 14 reported issues | Requires manual triage; the notes parser rejected at least one valid-looking source line and failed to match several references. |
| Spanish v0.1.0 | 14 reported issues | Same structural result; the citation formats and bibliography need a manual cross-check. |

Reported categories included:

- a malformed reading-note source line;
- apparent unmatched citations for Patlan (2025), W3C (2025), Nair (2023), W3C (2022), IETF (2020), NIST (2023), UNESCO (2021), the EU (2024), and Mexico (2025);
- an apparently unused source;
- Harvard comma-format warnings for author-date citations.

## Important limitation

The tool's source matcher did not reliably reconcile the source-line format with the manuscript's bibliography, so the “phantom” and “unused” labels are **not confirmed bibliography defects**. They are review flags. The output does not prove that a citation is fabricated or absent from the complete reference list. The report should be re-run against a normalized reading-notes file whose source lines follow the tool's exact schema, then each flagged item should be checked against the manuscript and authoritative source.

The comma-format warnings also should not be applied blindly: the intended journal's current reference style and instructions must determine the final style, not a generic tool setting.

## Required follow-up

1. Build a normalized source ledger with one exact `**Source**:` line per reference, using the Academic Writing Toolkit's expected pattern.
2. Compare every in-text citation with the manuscript's actual References/Referencias section.
3. Verify DOI, title, author list, year, venue, and source type (peer-reviewed article, preprint, standard, law, first-party project source).
4. Resolve author-date variants for W3C, IETF, NIST, UNESCO, EU, and Mexican law.
5. Re-run the audit, record the tool output and review disposition, and avoid auto-editing either manuscript before manual confirmation.

## Evidence boundary

This report records the tool's observed output and its limitations. It does not state that the manuscripts are publication-ready or that the references have been independently verified.
