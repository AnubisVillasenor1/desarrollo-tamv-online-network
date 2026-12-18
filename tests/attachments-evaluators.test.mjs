import assert from "node:assert/strict";
import test from "node:test";

import {
  evaluateOnSpendRisk, secp256k1AnchorReport,
} from "../lib/architecture/on-spend-risk.ts";
import { evaluateProgramGenManifest } from "../lib/environments/programgen.ts";
import { evaluateFormalGate, evaluateFractureRegime } from "../lib/proofs/formal-gate.ts";
import {
  evaluateDikwChain, evaluateFrontierSentinel, evaluateModelLaddering,
  evaluateSteepReward, recordTimeUp, validateSpatialManifest,
} from "../lib/governance/operations-gates.ts";
import { auditHcuGraph } from "../lib/hcu/audit.ts";

const DIGEST = "a".repeat(64);

test("on-spend: anclas secp256k1 coherentes y veredictos por exposición", () => {
  for (const anchor of secp256k1AnchorReport()) {
    assert.equal(anchor.coherent, true, anchor.id);
    assert.equal(anchor.wpa_count, 13);
  }
  const single = evaluateOnSpendRisk({
    curveBits: 256, windowBits: 20, fleetSize: 1, networking: "single",
    wpaSeconds: 21, exposureWindowSeconds: 600, keyExposure: "exposed",
  });
  assert.equal(single.postKeyLatencySeconds, 273);
  assert.equal(single.verdict, "within_window");
  const tight = evaluateOnSpendRisk({
    curveBits: 256, windowBits: 20, fleetSize: 1, networking: "single",
    wpaSeconds: 21, exposureWindowSeconds: 60, keyExposure: "exposed",
  });
  assert.equal(tight.verdict, "outside_window");
  assert.ok(tight.marginSeconds < 0);
  assert.throws(() => evaluateOnSpendRisk({
    curveBits: Number.NaN, windowBits: 20, fleetSize: 1, networking: "single",
    wpaSeconds: 21, exposureWindowSeconds: 60, keyExposure: "exposed",
  }), /finito/);
});

function manifest(overrides = {}) {
  return {
    mode: "forward",
    workspace: { files: [{ path: "src/index.ts", bytes: 100 }], has_tests: true },
    context: { spec_ref: "spec:1", reference_visible: false },
    verification: {
      tests: [{ id: "t1", runs: [true, true] }, { id: "t2", runs: [false, false] }],
      empty_solution_pass_rate: 0.1,
    },
    oracle: { query_only: true, reference_copied: false },
    ...overrides,
  };
}

test("programgen: forward aceptado, vacío >=90% rechazado, inestable reparable", () => {
  assert.equal(evaluateProgramGenManifest(manifest()).verdict, "accepted");
  const weak = manifest();
  weak.verification = { ...weak.verification, empty_solution_pass_rate: 0.95 };
  assert.equal(evaluateProgramGenManifest(weak).verdict, "reject");
  const unstable = manifest();
  unstable.verification = {
    tests: [{ id: "t1", runs: [true, false] }],
    empty_solution_pass_rate: 0.1,
  };
  assert.equal(evaluateProgramGenManifest(unstable).verdict, "repair");
  const copied = manifest({ oracle: { query_only: true, reference_copied: true } });
  assert.equal(evaluateProgramGenManifest(copied).verdict, "reject");
});

test("programgen: reverse exige 8 dummies rechazados y referencia oculta", () => {
  const reverse = manifest({ mode: "reverse" });
  reverse.verification = {
    tests: [{ id: "t1", runs: [true, true] }],
    dummy_programs: { count: 8, accepted: 0 },
  };
  assert.equal(evaluateProgramGenManifest(reverse).verdict, "accepted");
  const dummyAccepted = structuredClone(reverse);
  dummyAccepted.verification.dummy_programs.accepted = 1;
  assert.equal(evaluateProgramGenManifest(dummyAccepted).verdict, "reject");
  const visible = structuredClone(reverse);
  visible.context.reference_visible = true;
  assert.equal(evaluateProgramGenManifest(visible).verdict, "reject");
  const repairOutside = manifest({
    repair: { failed_parts: ["a"], repaired_parts: ["a", "b"] },
  });
  assert.equal(evaluateProgramGenManifest(repairOutside).verdict, "reject");
});

test("formal-gate: formally_checked exige recibo completo", () => {
  const ok = evaluateFormalGate({
    claim: "grieta supersónica", claimed_level: "formally_checked",
    theorem_name: "supersonic_exists", source_ref: "Fracture/Main.lean:42",
    toolchain: "leanprover/lean4:v4.x", checker_exit_code: 0, sorry_count: 0,
    axioms: ["propext", "Classical.choice", "Quot.sound"],
  });
  assert.equal(ok.level, "formally_checked");
  assert.equal(ok.accepted, true);
  const withSorry = evaluateFormalGate({
    claim: "x", claimed_level: "formally_checked", theorem_name: "t",
    source_ref: "A.lean:1", toolchain: "lean4", checker_exit_code: 0,
    sorry_count: 1, axioms: [],
  });
  assert.equal(withSorry.accepted, false);
  assert.notEqual(withSorry.level, "formally_checked");
  const extraAxiom = evaluateFormalGate({
    claim: "x", claimed_level: "formally_checked", theorem_name: "t",
    source_ref: "A.lean:1", toolchain: "lean4", checker_exit_code: 0,
    sorry_count: 0, axioms: ["mi_axioma"],
  });
  assert.equal(extraAxiom.accepted, false);
});

test("fractura bilineal: k1<k0 régimen supersónico, velocidades sqrt(k/m)", () => {
  const regime = evaluateFractureRegime({ k0: 4, k1: 1, mass: 1 });
  assert.equal(regime.supersonic_regime, true);
  assert.equal(regime.sound_speed_tip, 2);
  assert.equal(regime.sound_speed_stretched, 1);
  assert.equal(evaluateFractureRegime({ k0: 1, k1: 4, mass: 1 }).supersonic_regime, false);
  assert.throws(() => evaluateFractureRegime({ k0: Number.POSITIVE_INFINITY, k1: 1, mass: 1 }), /finito|rango/);
});

test("laddering: mismo dataset/escala, delta>epsilon, NaN rechazado", () => {
  const base = { model_ref: "m1", dataset_digest: DIGEST, scale: "acc", score: 0.5, cost: 10 };
  const cand = { model_ref: "m2", dataset_digest: DIGEST, scale: "acc", score: 0.6, cost: 10 };
  const result = evaluateModelLaddering({ baseline: base, candidate: cand, epsilon: 0.01 });
  assert.equal(result.promotable, true);
  assert.ok(Math.abs(result.efficiency_ratio - 1.2) < 1e-9);
  const otherDataset = evaluateModelLaddering({
    baseline: base, candidate: { ...cand, dataset_digest: "b".repeat(64) }, epsilon: 0.01,
  });
  assert.equal(otherDataset.promotable, false);
  assert.throws(() => evaluateModelLaddering({
    baseline: base, candidate: { ...cand, score: Number.NaN }, epsilon: 0.01,
  }), /finito/);
});

test("steep, sentinel, dikw, time-up y spatial", () => {
  const steep = evaluateSteepReward({
    rewards: [1, 3], lengths: [0, 10], length_penalty: 0.1, clamp: 5,
  });
  assert.equal(steep.mean_reward, 2);
  assert.deepEqual(steep.adjusted_rewards, [-1, 0]);

  const sentinel = evaluateFrontierSentinel({
    federation: "F3",
    metrics: { error_rate: 0.2 },
    thresholds: { error_rate: { max: 0.1 } },
    mitigation: { action: "cuarentena" },
  });
  assert.equal(sentinel.status, "breach_unmitigated");
  const mitigated = evaluateFrontierSentinel({
    federation: "F3",
    metrics: { error_rate: 0.2 },
    thresholds: { error_rate: { max: 0.1 } },
    mitigation: { action: "cuarentena", evidence_ref: "sha256:x" },
  });
  assert.equal(mitigated.status, "breach_with_evidenced_mitigation");

  const dikw = evaluateDikwChain({
    data_digest: "a".repeat(64), information_digest: "b".repeat(64),
    knowledge_digest: "c".repeat(64), wisdom_digest: "d".repeat(64),
    federation: "F1", level: "L3", maturity: "P4", total_units: 100,
  });
  assert.equal(dikw.valid, true);
  assert.deepEqual(dikw.split_75_25, { primary: 75, reserve: 25 });
  assert.throws(() => evaluateDikwChain({
    data_digest: "a".repeat(64), information_digest: "b".repeat(64),
    knowledge_digest: "c".repeat(64), wisdom_digest: "d".repeat(64),
    federation: "F8", level: "L3", maturity: "P4", total_units: 100,
  }), /F1\.\.F7/);

  let notified = null;
  const record = recordTimeUp({
    reason: "ALLOW=0", federation: "F2", trace_hash: "sha256:t",
    recorded_at: "2026-12-13T00:00:00.000Z",
  }, (r) => { notified = r; });
  assert.equal(record.notified, true);
  assert.equal(notified.protocol, "TIME_UP_FAIL_CLOSED");
  const silent = recordTimeUp({
    reason: "ALLOW=0", federation: "F2", trace_hash: "sha256:t",
    recorded_at: "2026-12-13T00:00:00.000Z",
  });
  assert.equal(silent.notified, false);

  assert.equal(validateSpatialManifest({
    frames: 10, point_cloud_shape: [1000, 3], depth_shape: [480, 640],
    metric_scale: true, contains_pii: false, source_ref: "capture:1",
  }).verdict, "reject");
  assert.equal(validateSpatialManifest({
    frames: 10, point_cloud_shape: [1000, 3], depth_shape: [480, 640],
    metric_scale: true, calibration_ref: "cal:1", contains_pii: true,
    source_ref: "capture:1",
  }).verdict, "escalate");
});

test("hcu audit A1-A7: grafo sano pasa, huérfano y referencia rota fallan", () => {
  const graph = {
    atoms: [
      { id: "a", label: "A", evidence: 0.9, impact: 0.5, risk: 0.2, provenance_ref: "src:1" },
      { id: "b", label: "B", evidence: 0.8, impact: 0.6, risk: 0.3, provenance_ref: "src:2" },
    ],
    hyperedges: [
      { id: "e1", sources: ["a"], targets: ["b"], sign: 1, weight: 0.5, provenance_ref: "src:3" },
    ],
    scenarios: [{ id: "s1", series: [1, 2, 3] }],
  };
  const ok = auditHcuGraph(graph, (s) => [...s.series]);
  assert.equal(ok.ok, true, JSON.stringify(ok.checks));
  assert.match(ok.seal, /^sha256:[0-9a-f]{64}$/);
  const orphan = structuredClone(graph);
  orphan.atoms.push({
    id: "c", label: "C", evidence: 0.1, impact: 0.1, risk: 0.1, provenance_ref: "src:4",
  });
  const orphanResult = auditHcuGraph(orphan);
  assert.equal(orphanResult.ok, false);
  assert.deepEqual(orphanResult.orphans, ["c"]);
  const broken = structuredClone(graph);
  broken.hyperedges[0].targets = ["zzz"];
  assert.equal(auditHcuGraph(broken).checks[0].ok, false);
  const irreproducible = auditHcuGraph(graph, () => [9, 9, 9]);
  assert.equal(irreproducible.checks.find((c) => c.id.startsWith("A6")).ok, false);
});
