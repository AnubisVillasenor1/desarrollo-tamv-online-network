import test from "node:test";
import assert from "node:assert/strict";
import { buildConsentPreview } from "../lib/governance/consent-simulator.ts";

const valid = {
  actionId: "profile.export",
  actionLabel: "Exportar mis datos",
  purpose: "Permitir al usuario descargar una copia de sus datos.",
  dataCategories: ["perfil", "publicaciones propias"],
  recipients: ["el usuario autenticado"],
  permissions: ["leer y generar archivo de exportación"],
  retention: "El archivo se genera para descarga y no se almacena en el servidor.",
  revocation: "Cancelar antes de iniciar la generación; eliminar el archivo descargado desde el dispositivo.",
  impact: "moderate",
  reversible: true,
  humanApprovalRequired: false
};

test("creates stable consent preview and policy digest", () => {
  const a = buildConsentPreview(valid);
  const b = buildConsentPreview(valid);
  assert.equal(a.ready, true);
  assert.equal(a.policyDigest, b.policyDigest);
  assert.match(a.policyDigest, /^[a-f0-9]{64}$/);
  assert.match(a.explanation.purpose, /descargar/);
});

test("blocks unspecified recipient or retention", () => {
  const preview = buildConsentPreview({ ...valid, recipients: ["unknown recipient"], retention: "TBD" });
  assert.equal(preview.ready, false);
  assert.deepEqual(preview.blockers, ["recipient_not_specific", "retention_not_specific"]);
});

test("requires human approval for high-impact and irreversible actions", () => {
  const high = buildConsentPreview({ ...valid, impact: "critical" });
  assert.ok(high.blockers.includes("high_impact_requires_human_approval"));
  const irreversible = buildConsentPreview({ ...valid, reversible: false });
  assert.ok(irreversible.blockers.includes("irreversible_action_requires_human_approval"));
});

test("rejects unknown fields and missing disclosure dimensions", () => {
  assert.throws(() => buildConsentPreview({ ...valid, hidden: true }), /unknown/);
  assert.throws(() => buildConsentPreview({ ...valid, recipients: [] }), /required/);
});

test("does not treat preview readiness as execution authorization", () => {
  const preview = buildConsentPreview(valid);
  assert.match(preview.disclaimer, /no sustituye la política de autorización|no es una concesión de autoridad/i);
});


test("blocks vague retention and non-revocable disclosure", () => {
  const preview = buildConsentPreview({ ...valid, retention: "unknown", revocation: "cannot revoke" });
  assert.equal(preview.ready, false);
  assert.deepEqual(preview.blockers, ["retention_not_specific", "revocation_not_sufficiently_defined"]);
});
