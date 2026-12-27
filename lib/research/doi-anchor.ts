import { createHash } from "node:crypto";

/**
 * DOI y anclaje externo — módulos reales verificables localmente.
 *
 * Emisión DOI real exige registro (Crossref/DataCite) y credenciales de
 * Edwin: aquí se construye y valida el paquete de metadatos listo para
 * depositar y un identificador local `tamv:pending-doi:<hash>` que
 * explícitamente NO es un DOI. El anclaje construye raíz Merkle y
 * pruebas de inclusión verificables offline; el sello de tiempo externo
 * (TSA/blockchain) queda gated hasta proveedor y credenciales.
 */
export interface DoiMetadataInput {
  title: string; creators: string[]; publisher: string; publicationYear: number;
  resourceType?: string; language?: string; url?: string;
}
export function validateDoiSyntax(doi: string): boolean {
  return /^10\.\d{4,9}\/[^\s]+$/.test(doi.trim());
}
export function buildDoiDepositPackage(input: DoiMetadataInput) {
  const errors: string[] = [];
  if (!input.title.trim()) errors.push("title requerido");
  if (!input.creators.length || input.creators.some((c) => !c.trim())) errors.push("creators no vacíos requeridos");
  if (!input.publisher.trim()) errors.push("publisher requerido");
  if (!Number.isInteger(input.publicationYear) || input.publicationYear < 1900 || input.publicationYear > 2100) errors.push("publicationYear inválido");
  if (input.url) { try { if (new URL(input.url).protocol !== "https:") errors.push("url debe ser https"); } catch { errors.push("url inválida"); } }
  const canonical = JSON.stringify({
    title: input.title.trim(), creators: input.creators.map((c) => c.trim()),
    publisher: input.publisher.trim(), publicationYear: input.publicationYear,
    resourceType: input.resourceType ?? "Text", language: input.language ?? "es", url: input.url ?? null,
  });
  const digest = createHash("sha256").update(canonical).digest("hex");
  return {
    valid: errors.length === 0, errors,
    localIdentifier: `tamv:pending-doi:${digest.slice(0, 32)}`,
    isDoi: false as const,
    blockedBy: ["registro Crossref/DataCite y credenciales de Edwin para acuñar el DOI real"],
    metadata: JSON.parse(canonical) as Record<string, unknown>, digest,
  };
}

function leafHash(value: string): string {
  return createHash("sha256").update(`leaf:${value}`).digest("hex");
}
function nodeHash(left: string, right: string): string {
  return createHash("sha256").update(`node:${left}:${right}`).digest("hex");
}
export interface MerkleProofStep { hash: string; side: "left" | "right" }
export function buildMerkleAnchor(values: string[]) {
  if (!values.length) throw new Error("anclaje requiere al menos un valor");
  let level = values.map(leafHash);
  const proofs: MerkleProofStep[][] = values.map(() => []);
  // Recompute per-leaf proofs by tracking positions level by level.
  let positions = values.map((_, i) => i);
  const proofByLeaf: MerkleProofStep[][] = values.map(() => []);
  while (level.length > 1) {
    const next: string[] = [];
    const nextPositions: number[] = [];
    for (let i = 0; i < level.length; i += 2) {
      const left = level[i]; const right = level[i + 1] ?? level[i];
      next.push(nodeHash(left, right));
    }
    positions.forEach((pos, leafIndex) => {
      const sibling = pos % 2 === 0 ? Math.min(pos + 1, level.length - 1) : pos - 1;
      proofByLeaf[leafIndex].push({ hash: level[sibling], side: pos % 2 === 0 ? "right" : "left" });
      nextPositions[leafIndex] = Math.floor(pos / 2);
    });
    positions = nextPositions; level = next;
  }
  void proofs;
  return {
    root: level[0], leafCount: values.length,
    proofs: values.map((value, i) => ({ value, leaf: leafHash(value), proof: proofByLeaf[i] })),
    externalTimestamp: { status: "gated" as const, blockedBy: ["proveedor TSA/anclaje externo y credenciales de Edwin"] },
  };
}
export function verifyMerkleProof(value: string, proof: MerkleProofStep[], root: string): boolean {
  let current = leafHash(value);
  for (const step of proof) current = step.side === "left" ? nodeHash(step.hash, current) : nodeHash(current, step.hash);
  return current === root;
}
