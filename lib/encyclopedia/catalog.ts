import { z } from "zod"
import { isValidOrcid, isValidIsni } from "../identifiers.ts"
import { isValidDoi } from "../standard/taxonomy.ts"
import { canonicalJson, sha256Hex } from "../msr/v2/canonical.ts"

const digest = z.string().regex(/^[a-f0-9]{64}$/)
const name = z.string().max(100).regex(/^(?!\.{1,2}$)[A-Za-z0-9_.-]+$/)
const repository = z.strictObject({
  name, commit: z.string().regex(/^[a-f0-9]{40}$/).nullable(),
  license: z.enum(["MIT", "Apache-2.0", "Unlicense", "CC0-1.0", "GPL-2.0", "GPL-3.0", "AGPL-3.0", "NOASSERTION", "UNDETECTED"]),
  files: z.int().nonnegative(), fork: z.boolean(),
}).refine(r => r.commit !== null || r.files === 0)

const source = z.strictObject({
  name, path: z.string().max(240).regex(/^(?:[\w-]+\/)+[\w-]+\.(?:ts|yaml)$/), sha256: digest,
})
const targets: Record<string, string> = {
  "Isabella-V6-TINA/src/cognition/epistemic-evaluator.ts": "lib/isabella/corpus-provenance.ts",
  "Isabella-V6-TINA/src/memory/provenance.ts": "lib/isabella/corpus-provenance.ts",
  "visitarealdelmonte/src/core/ai/isabella-guardian.ts": "lib/isabella/kernel-input.ts",
}
export const snapshotSchema = z.strictObject({
  revision: z.int().positive(), date: z.iso.date(), author: z.string().trim().min(1).max(160),
  orcid: z.string().max(64).refine(isValidOrcid), isni: z.string().max(24).refine(isValidIsni).optional(),
  doi: z.string().max(256).refine(isValidDoi).optional(),
  inputs: z.strictObject({ "repositories.csv": digest, "source-map.csv": digest }),
  repositories: z.array(repository).min(1).max(1000),
  references: z.array(source).max(500),
  adaptations: z.array(source.extend({ target: z.string() })).max(100),
}).refine(data => {
  const index = new Map(data.repositories.map(r => [r.name, r]))
  const paths = new Set<string>()
  return new Set(data.repositories.map(r => r.name.toLowerCase())).size === data.repositories.length &&
    [...data.adaptations, ...data.references].every(file => {
      const key = file.name + "/" + file.path
      const repo = index.get(file.name)
      if (!repo?.commit || paths.has(key)) return false
      paths.add(key)
      return !("target" in file) || (repo.license === "MIT" && !repo.fork && targets[key] === file.target)
    })
}, "Duplicate or unverified source association")

export function buildCatalog(input: unknown) {
  const data = snapshotSchema.parse(input)
  const { repositories, adaptations, references, ...metadata } = data
  const repos = repositories.map(r => ({
    ...r, tier: r.commit ? "E1" : "E0", status: ["UNVERIFIED"],
    url: "https://github.com/OsoPanda1/" + r.name + (r.commit ? "/tree/" + r.commit : ""),
    path: "", target: "", sha256: "",
  }))
  const files = [...adaptations, ...references].map(file => {
    const repo = repos.find(r => r.name === file.name)
    if (!repo?.commit) throw new Error("Missing source revision")
    const target = "target" in file && typeof file.target === "string" ? file.target : ""
    return { ...repo, ...file, target,
      status: target ? ["IMPLEMENTED", "INTEGRATED", "TESTED"] : [file.path.endsWith(".yaml") ? "DOCUMENTED_ONLY" : "UNVERIFIED"],
      url: "https://github.com/OsoPanda1/" + repo.name + "/blob/" + repo.commit + "/" + file.path,
    }
  })
  return { citation: { ...metadata, snapshotSha256: sha256Hex(canonicalJson(data)) }, records: [...files, ...repos] }
}
export type Catalog = ReturnType<typeof buildCatalog>
