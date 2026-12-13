# HCU unified 3D observatory — implementation note

**Status:** implemented in branch; awaiting CI and browser validation.  
**Route:** `/hcu`  
**Primary components:** `app/hcu/page.tsx`, `components/hcu/hcu-experience.tsx`, `components/hcu/hcu-graph.tsx`, `components/hcu/hcu-3d-canvas.tsx`.

## Problem found

The active HCU page rendered several parallel representations: the public graph explorer, a separate seven-federation card/model view, and a second federation-flow diagram. This split the user journey and made the page read as competing maps, even though the profiles did not share the same provenance or semantic scope.

## Unified view

The active explorer now combines the PostgreSQL public graph and the `federations-v1` simulation profile into one graph passed to the existing perspective-projected 3D canvas. The separate federation-card and flow-diagram sections are removed from this page. The 2D schematic toggle is removed; the grouped record view remains available as a text-oriented alternative.

### Source-preserving merge rules

- Public graph IDs are namespaced with `public:`; federation profile IDs use `federation:`.
- Edge endpoints are remapped with the same namespace as their originating atoms, preventing collisions and preserving internal referential integrity.
- Domain descriptions and atom descriptions identify their source. Federation atoms remain provisional, and their relationships are labeled as synthetic hypotheses.
- The two domain lists are shown in the same 3D field but are **not** collapsed into a guessed one-to-one correspondence. The historical six-domain model is not assumed to equal the seven-federation profile.
- Clicking a public atom sends its original ID to the public-graph simulator profile; clicking a federation atom sends its original ID to the federation simulator profile.
- When the database-backed public graph is unavailable, the fallback federation profile is included only once. The page does not duplicate it by treating the same fallback data as both the public and federation source.
- Descriptive means for X/Y/Z are calculated separately within each namespaced profile; the interface does not average public-graph values together with synthetic federation values as if they shared a calibration.
- No database rows are changed by the visualization merge. No migration is required.

## What this does not claim

- The 3D scene uses Canvas 2D with perspective projection, not a WebGL renderer or geographic coordinate system.
- The federation profile contains synthetic assumptions; it does not prove that integrations between federations exist.
- A source URL is provenance metadata, not independent verification.
- The institutional site corpus at `WEBINSTITUCIONAL-TAMVONLINE/web/assets/mapa/graph.js` remains its own documentary dataset. This change unifies the competing visualizations on the active Next.js `/hcu` page; it does not silently synchronize or overwrite that separate corpus.

## Validation and release gates

1. Run `pnpm test`, `pnpm typecheck`, and `pnpm build` on this exact branch head.
2. Check the combined counts against both source snapshots and verify that namespaced IDs and every edge endpoint resolve.
3. Verify selecting public and federation atoms routes the original ID to the correct simulator profile.
4. Test the database-unavailable fallback to confirm the seven-federation profile appears once.
5. Browser-smoke-test desktop, tablet, mobile, keyboard navigation, reduced motion, search/filter interactions, and camera controls.
6. Review the source namespace labels and synthetic-hypothesis caveats before merging.

Until those checks pass, this is a code implementation candidate, not a production-validated release.
