import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { requireModeratorRequest } from "@/lib/auth-helpers";
import { pool } from "@/lib/db";
import { canonicalJson, sha256Hex } from "@/lib/msr/v2/canonical.ts";
import {
  buildMerkleProof,
  verifyReceiptInclusionProof,
  type CheckpointLeaf,
} from "@/lib/msr/v2/checkpoints";

import { enforceReadOnlyRateLimit } from "@/lib/rate-limit/read-only";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const revalidate = 0;

const NO_STORE = {
  "Cache-Control": "no-store, max-age=0",
  "X-Content-Type-Options": "nosniff",
};

function problem(status: number, code: string, detail: string) {
  return NextResponse.json(
    { type: "about:blank", title: code, status, detail, code },
    { status, headers: { ...NO_STORE, "Content-Type": "application/problem+json" } },
  );
}

const HEX_256 = /^[a-f0-9]{64}$/u;

function isCheckpointLeaf(value: unknown, expectedIndex: number): value is CheckpointLeaf {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const leaf = value as Record<string, unknown>;
  return (
    typeof leaf.receiptId === "string" &&
    leaf.receiptId.length > 0 &&
    leaf.receiptId.length <= 128 &&
    leaf.receiptId.trim() === leaf.receiptId &&
    leaf.index === expectedIndex &&
    typeof leaf.leafHash === "string" &&
    HEX_256.test(leaf.leafHash) &&
    typeof leaf.receiptDigest === "string" &&
    HEX_256.test(leaf.receiptDigest)
  );
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
): Promise<Response> {
  const limited = await enforceReadOnlyRateLimit(request, { scope: "v2-msr-checkpoints-id-proof-get", limit: 120, windowMs: 60_000 });
  if (limited) return limited;
  let session: Awaited<ReturnType<typeof auth.api.getSession>>;
  try {
    session = await auth.api.getSession({ headers: request.headers });
  } catch {
    return problem(503, "AUTH_UNAVAILABLE", "No fue posible comprobar la sesión.");
  }
  if (!session?.user) return problem(401, "AUTH_REQUIRED", "Inicia sesión para consultar pruebas MSR.");

  let moderator: Awaited<ReturnType<typeof requireModeratorRequest>>;
  try {
    moderator = await requireModeratorRequest(request.headers, session);
  } catch {
    return problem(503, "AUTHZ_UNAVAILABLE", "No fue posible comprobar el rol de moderación.");
  }
  if (!moderator) return problem(403, "MODERATOR_REQUIRED", "Se requiere rol de moderación.");

  const { id } = await context.params;
  const receiptId = new URL(request.url).searchParams.get("receiptId");
  if (!id || id.length > 96 || !receiptId || receiptId.length > 128) {
    return problem(400, "PROOF_QUERY_INVALID", "Se requieren un id de checkpoint y receiptId válidos.");
  }

  try {
    const result = await pool.query<{
      id: string;
      merkle_root: string;
      hash_algorithm: string;
      tree_version: string;
      leaf_count: number;
      leaves: unknown;
      status: string;
      stored_receipt: unknown | null;
    }>(
      "SELECT c.id, c.merkle_root, c.hash_algorithm, c.tree_version, c.leaf_count, c.leaves, c.status, " +
      "r.receipt AS stored_receipt " +
      "FROM public.msr_checkpoint_batches AS c " +
      "LEFT JOIN public.msr_receipts AS r " +
      "ON r.id = $3 AND r.tenant_id = c.tenant_id AND r.checkpoint_root = ('sha256:' || c.merkle_root) " +
      "WHERE c.id = $1 AND c.tenant_id = $2 " +
      "LIMIT 1",
      [id, "default", receiptId],
    );
    const batch = result.rows[0];
    if (!batch) return problem(404, "CHECKPOINT_NOT_FOUND", "No existe ese checkpoint.");

    const leafCount = Number(batch.leaf_count);
    if (
      batch.hash_algorithm !== "SHA-256" ||
      batch.tree_version !== "TAMV-MSR-MERKLE-V1" ||
      !HEX_256.test(batch.merkle_root) ||
      !Number.isInteger(leafCount) ||
      leafCount < 1 ||
      leafCount > 500 ||
      !Array.isArray(batch.leaves) ||
      batch.leaves.length !== leafCount ||
      !batch.leaves.every((leaf, index) => isCheckpointLeaf(leaf, index))
    ) {
      return problem(500, "CHECKPOINT_METADATA_CORRUPT", "Los metadatos del checkpoint no cumplen el contrato Merkle V1.");
    }

    const leaves = batch.leaves as CheckpointLeaf[];
    const seenReceiptIds = new Set<string>();
    for (const leaf of leaves) {
      if (seenReceiptIds.has(leaf.receiptId)) {
        return problem(500, "CHECKPOINT_METADATA_CORRUPT", "El checkpoint contiene identificadores de recibo duplicados.");
      }
      seenReceiptIds.add(leaf.receiptId);
    }

    const leaf = leaves.find((entry) => entry.receiptId === receiptId);
    if (!leaf) return problem(404, "RECEIPT_NOT_IN_CHECKPOINT", "El recibo no pertenece a ese checkpoint.");
    if (batch.stored_receipt === null || batch.stored_receipt === undefined) {
      return problem(500, "CHECKPOINT_RECEIPT_LINK_BROKEN", "El recibo almacenado no apunta al checkpoint que declara contenerlo.");
    }

    const storedReceiptDigest = sha256Hex(canonicalJson(batch.stored_receipt));
    if (storedReceiptDigest !== leaf.receiptDigest) {
      return problem(500, "CHECKPOINT_RECEIPT_DIGEST_MISMATCH", "El digest del recibo persistido no coincide con el digest incluido en el checkpoint.");
    }

    const proof = buildMerkleProof(leaves.map((entry) => entry.leafHash), leaf.index);
    if (!verifyReceiptInclusionProof({
      receiptId: leaf.receiptId,
      receiptDigest: leaf.receiptDigest,
      leafHash: leaf.leafHash,
      proof,
      leafIndex: leaf.index,
      leafCount,
      expectedRoot: batch.merkle_root,
    })) {
      return problem(500, "CHECKPOINT_PROOF_INVALID", "La prueba no coincide con la raíz y la posición declaradas.");
    }

    return NextResponse.json({
      success: true,
      checkpoint: {
        id: batch.id,
        root: batch.merkle_root,
        algorithm: batch.hash_algorithm,
        treeVersion: batch.tree_version,
        leafCount,
        status: batch.status,
      },
      inclusionProof: {
        receiptId: leaf.receiptId,
        receiptDigest: leaf.receiptDigest,
        leafHash: leaf.leafHash,
        leafIndex: leaf.index,
        siblings: proof,
        locallyVerified: true,
      },
      note: "Se verificó el digest del recibo persistido y su inclusión relativa a la raíz local. No se verifican aquí la firma del checkpoint, testigos independientes, anclaje on-chain ni la autorización de la operación.",
    }, { headers: NO_STORE });
  } catch {
    return problem(503, "CHECKPOINT_PROOF_UNAVAILABLE", "No fue posible recuperar y verificar la prueba.");
  }
}
