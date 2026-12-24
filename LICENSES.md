# TAMV Online Network — License scope

**Policy in this branch:** Apache License 2.0 for original software; Creative Commons Attribution 4.0 International for authored narrative documentation; ODbL 1.0 reserved for individually identified and cleared datasets; and a separate TAMV private license draft for named private assets only. The latter two do not automatically license any repository asset.

These instruments have different scopes. Do not interpret this file as proof that every file in the repository is owned by the maintainer or cleared for redistribution.

## Commercial boundary

Open licenses are not a revenue restriction. Apache-2.0 and CC BY 4.0 already allow commercial reuse, so TAMV cannot charge a royalty for reusing software or documentation published under them, and must not promise one.

Monetization is therefore separated from those licenses:

- **Open assets:** no payment is owed for reuse. Revenue comes from services, hosting, support, memberships or private assets, never from restricting the open license.
- **Marketplace:** a creator may sell an original work that was **not** already published under CC BY, ODbL or an equivalent open license. TAMV may process the sale and apply the 75 % net creator share described in [the monetization model](docs/legal/MONETIZATION-MODEL.md).
- **Private modules and services:** charged under a signed commercial license or service contract, only for rights the licensor actually holds.

The executable policy is `lib/licensing/monetization.ts`. It rejects selling public assets and rejects a marketplace creator share below 75 % of net. It does not process payments, verify tax identity or prove that any payout occurred.

## Scope matrix

| Material | Default scope | Notes |
|---|---|---|
| Original application and interface code, components, libraries, scripts, tests, migrations, styles and build configuration | Apache-2.0 — see [LICENSE](LICENSE) | Only to the extent the relevant rights holder can grant those rights. File-specific notices take precedence. |
| Original narrative documentation in `docs/**`, plus project-authored Markdown explaining how to use, contribute to, or govern TAMV | CC BY 4.0 — see [LICENSE-DOCS](LICENSE-DOCS) | Attribution is required. Do not apply this scope to executable code samples, schemas, datasets, photographs, audio, video or models merely because they are embedded in a document. |
| Third-party code, fonts, icons, images, datasets, research papers, model weights, cultural materials, API specifications and provider assets | Their own license, terms or access conditions | The repository's license files do not relicense material owned by others. Inspect source notices and preserve required attribution. |
| Named and rights-cleared public databases | ODbL-1.0 only when the dataset manifest explicitly applies it | Does not license software, trademarks or all individual content; does not authorize personal-data disclosure. See [ODbL scope](LICENSES/ODbL-1.0.md). |
| `services/isabella/` (Isabella Villaseñor AI runtime) | **Proprietary — all rights reserved**; see [`services/isabella/LICENSE`](services/isabella/LICENSE) | Not open-source and not covered by the Apache-2.0 or CC BY 4.0 scopes above. Public visibility of the directory grants no use, copying or redistribution rights; any use requires the rights holder's prior written agreement. |
| TOIP 0.3 implementation (`lib/toip/**`, `app/api/v1/toip/**`, `tests/toip-v03.test.mjs`) and its specific architecture documentation (`docs/architecture/toip/**`) | **Rights reserved; written license required** — see [TOIP notice](LICENSES/TOIP-PROPRIETARY.txt) | Explicit file/directory scope exception only to the extent the rights holder owns the material. Does not override rights already granted, third-party licenses or contributions with incompatible terms. Requires legal title review. |
| Named private modules and specifications | Separate TAMV private agreement only for assets listed in a signed annex | Draft only; not approved for signature. Does not override Apache-2.0 rights already granted. See [private license draft](LICENSES/TAMV-PRIVATE-LICENSE-DRAFT.md). |
| Community-sensitive, personal, confidential, restricted or culturally governed data | No blanket permission granted by this notice | Technical accessibility and an open-data license do not replace consent, a lawful basis, community-defined rules or access controls. |
| Files with explicit per-file or directory license notices | The explicit notice | Record source, version and license when adding or replacing the material. |

## Attribution and source of authority

TAMV Online Network is an independent initiative originating in Mineral del Monte, Hidalgo, Mexico. Project materials identify Edwin Oswaldo Castillo Trejo, also known as Anubis Villaseñor, as founder and principal architect. A public author statement alone does not prove exclusive ownership of every contribution or third-party asset.

This policy applies only to works for which the relevant rights holder has authority to grant the stated license. Maintainers must retain third-party notices, inspect historical contributions before redistribution, and resolve disputed or unclear ownership before claiming that an item is cleared.

## Contributions

By intentionally submitting an original code contribution for inclusion, a contributor offers it under Apache-2.0 unless they clearly state otherwise before acceptance. Original narrative documentation submitted for inclusion is offered under CC BY 4.0 unless the contributor clearly states otherwise before acceptance. Contributors must have the rights needed to make that offer and must disclose third-party material.

TAMV does not require a contributor to publish personal data, confidential information, private community knowledge, credentials or undisclosed vulnerabilities.

## Limits

- A license grants copyright permissions; it does not certify security, accuracy, deployment, scientific review, accreditation or legal compliance.
- A citation, DOI, ORCID or hash is not itself a license.
- A hash identifies bytes; it does not prove that a statement is true or that the signer owns a key.
- The repository's public availability does not remove third-party rights, privacy restrictions or community protocols.
- Membership fees do not buy ownership of project code, institutional status, employment, project acceptance or guaranteed funding.

The scope separation above must remain aligned with file-level notices and be reviewed when the repository incorporates new materials or accepts contributions from additional rights holders.


## Expanded asset-level policy

The directory [LICENSES/](LICENSES/README.md) documents the layered model, canonical license identifiers, exclusions, trademark/affiliation boundaries and implementation plan. The ODbL identifier is a reserved standard instrument, not a declaration that every existing dataset is already licensed under ODbL. A dataset becomes eligible only after a rights and privacy review, named manifest, provenance record and explicit release notice. The private license remains a draft until reviewed, completed with real parties/assets, and signed.


## TAMV PAT — Puente de Anclas

TAMV PAT sigue esta misma separación de derechos. El código original de PAT queda dentro del alcance de Apache-2.0 cuando el archivo no indique otra cosa; la documentación narrativa original queda bajo CC BY 4.0 cuando corresponda.

Los modelos, codificadores, pesos, datasets, embeddings derivados, textos de terceros y otros artefactos externos no quedan relicenciados por PAT. El registro de un hash o una licencia declarada en pat_anchor, pat_corpus, pat_text_encoder o pat_corpus_text es una condición de procedencia, no una garantía de derechos de explotación.

Cada bundle que se importe mediante scripts/pat-import.mjs debe contener referencia de derechos por documento (rightsRef) y licencia de corpus. La ausencia de derechos o una discrepancia de hash bloquea la importación.

La atribución metodológica de PAT se conserva en NOTICE.md y no cambia la titularidad de las ideas científicas citadas.
