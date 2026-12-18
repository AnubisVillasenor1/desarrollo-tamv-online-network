import {
  canonicalDigest, isRecord, requireRange, requireRecord, requireString,
} from "../governance/canonical-json.ts";

/**
 * Evaluador de manifiestos de entorno estilo ProgramGen (arXiv:2612.03336):
 * E = (W workspace, C contexto, V verificación, O oráculo).
 * NO ejecuta código: valida el manifiesto y sus puertas anti-trampa de forma
 * determinista. La ejecución real pertenece a un sandbox aislado externo.
 */
export interface ProgramGenManifest {
  mode: "forward" | "reverse";
  workspace: { files: { path: string; bytes: number }[]; has_tests: boolean };
  context: { spec_ref: string; reference_visible: boolean };
  verification: {
    tests: { id: string; runs: boolean[] }[];
    /** Fracción de tests que pasa una solución vacía (forward). */
    empty_solution_pass_rate?: number;
    /** Programas dummy/baseline probados y cuántos fueron aceptados (reverse). */
    dummy_programs?: { count: number; accepted: number };
  };
  oracle: {
    query_only: boolean;
    reference_copied: boolean;
    reference_hash?: string;
    candidate_hash?: string;
  };
  repair?: { failed_parts: string[]; repaired_parts: string[] };
}

export interface ProgramGenResult {
  verdict: "accepted" | "repair" | "reject";
  reasons: string[];
  repair_parts: string[];
  receipt_hash: string;
}

function stringList(name: string, value: unknown): string[] {
  if (!Array.isArray(value) || value.some((v) => typeof v !== "string" || v.trim().length === 0)) {
    throw new Error(`${name}: lista de cadenas no vacías obligatoria`);
  }
  return value as string[];
}

export function evaluateProgramGenManifest(raw: unknown): ProgramGenResult {
  const m = requireRecord("programgen", raw) as unknown as ProgramGenManifest;
  if (m.mode !== "forward" && m.mode !== "reverse") throw new Error("mode: forward|reverse");
  const workspace = requireRecord("workspace", m.workspace);
  const context = requireRecord("context", m.context);
  const verification = requireRecord("verification", m.verification);
  const oracle = requireRecord("oracle", m.oracle);
  requireString("context.spec_ref", context.spec_ref, 256);

  const reject: string[] = [];
  const repair: string[] = [];

  if (!Array.isArray(workspace.files) || workspace.files.length === 0) {
    reject.push("workspace vacío");
  } else {
    for (const file of workspace.files as { path: unknown; bytes: unknown }[]) {
      if (!isRecord(file) || typeof file.path !== "string"
        || file.path.includes("..") || file.path.startsWith("/")) {
        reject.push("ruta de workspace insegura");
        break;
      }
      if (typeof file.bytes !== "number" || !Number.isFinite(file.bytes) || file.bytes < 0) {
        reject.push("bytes de workspace inválidos");
        break;
      }
    }
  }
  if (workspace.has_tests !== true) reject.push("workspace sin tests ejecutables declarados");

  if (m.mode === "reverse" && context.reference_visible === true) {
    reject.push("reverse con referencia visible: deja de ser reimplementación ciega");
  }
  if (oracle.query_only !== true) reject.push("oráculo no query-only");
  if (oracle.reference_copied === true) reject.push("copia de la referencia detectada/declarada");
  if (typeof oracle.reference_hash === "string" && typeof oracle.candidate_hash === "string"
    && oracle.reference_hash === oracle.candidate_hash) {
    reject.push("hash del candidato idéntico al de la referencia");
  }

  if (!Array.isArray(verification.tests) || verification.tests.length === 0) {
    reject.push("sin tests de verificación");
  } else {
    const ids = new Set<string>();
    for (const test of verification.tests as { id: unknown; runs: unknown }[]) {
      if (!isRecord(test) || typeof test.id !== "string" || test.id.trim().length === 0) {
        reject.push("test sin id");
        continue;
      }
      if (ids.has(test.id)) reject.push(`test duplicado: ${test.id}`);
      ids.add(test.id);
      const runs: unknown = test.runs;
      if (!Array.isArray(runs) || runs.length < 2
        || runs.some((r) => typeof r !== "boolean")) {
        repair.push(`test ${test.id}: exige 2 corridas booleanas estables`);
      } else if (!runs.every((r) => r === runs[0])) {
        repair.push(`test ${test.id}: corridas inestables entre repeticiones`);
      }
    }
  }

  if (m.mode === "forward") {
    const rate = verification.empty_solution_pass_rate;
    if (rate === undefined) {
      repair.push("forward sin empty_solution_pass_rate: puerta anti-vacío no evaluada");
    } else {
      requireRange("empty_solution_pass_rate", rate, 0, 1);
      if ((rate as number) >= 0.9) {
        reject.push("solución vacía pasa >=90% de tests: verificación sin poder discriminante");
      }
    }
  }
  if (m.mode === "reverse") {
    const dummies = verification.dummy_programs as { count: unknown; accepted: unknown } | undefined;
    if (!isRecord(dummies)) {
      repair.push("reverse sin dummy_programs: puerta anti-dummy no evaluada");
    } else {
      const count = requireRange("dummy_programs.count", dummies.count, 0, 100000);
      const accepted = requireRange("dummy_programs.accepted", dummies.accepted, 0, 100000);
      if (count < 8) repair.push("reverse exige al menos 8 programas dummy probados");
      if (accepted > 0) reject.push("un programa dummy fue aceptado: verificación sin poder discriminante");
    }
  }

  let repairParts: string[] = [];
  if (m.repair !== undefined) {
    const rep = requireRecord("repair", m.repair);
    const failed = stringList("repair.failed_parts", rep.failed_parts);
    const repaired = stringList("repair.repaired_parts", rep.repaired_parts);
    const failedSet = new Set(failed);
    const outside = repaired.filter((p) => !failedSet.has(p));
    if (outside.length > 0) {
      reject.push(`reparación fuera de lo que falló: ${outside.join(", ")}`);
    }
    repairParts = failed.filter((p) => !repaired.includes(p));
    if (repairParts.length > 0) repair.push(`partes fallidas sin reparar: ${repairParts.join(", ")}`);
  }

  const verdict = reject.length > 0 ? "reject" : repair.length > 0 ? "repair" : "accepted";
  const reasons = [...reject, ...repair];
  if (verdict === "accepted") reasons.push("todas las puertas del manifiesto pasan (sin ejecutar código)");
  return {
    verdict,
    reasons,
    repair_parts: repairParts,
    receipt_hash: canonicalDigest("TAMV-PROGRAMGEN-MANIFEST-V1", { manifest: m, verdict, reasons }),
  };
}
