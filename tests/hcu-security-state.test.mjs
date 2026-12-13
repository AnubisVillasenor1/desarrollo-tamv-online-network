import test from "node:test"
import assert from "node:assert/strict"
import { getHcuGateStatus, getHcuSecurityLevel } from "../lib/hcu/security-state.ts"

const healthyDeclaredAtom = { riskY: 20, isProvisional: false, isQuarantined: false }

test("HCU security levels keep provisional inputs out of N0", () => {
  assert.equal(getHcuSecurityLevel({ ...healthyDeclaredAtom, isProvisional: true }), "N1")
  assert.equal(getHcuSecurityLevel(healthyDeclaredAtom), "N0")
})

test("HCU risk thresholds incorporate adverse shock exposure", () => {
  assert.equal(getHcuSecurityLevel({ ...healthyDeclaredAtom, riskY: 65 }), "N3")
  assert.equal(getHcuSecurityLevel({ ...healthyDeclaredAtom, riskY: 60, shockIntensity: -1 }), "N4")
})

test("quarantine takes precedence and suppresses outbound transmission", () => {
  const level = getHcuSecurityLevel({ ...healthyDeclaredAtom, riskY: 99, isQuarantined: true })
  assert.equal(level, "N5")
  assert.equal(getHcuGateStatus(level), "Sin emisión saliente")
})

test("high-risk and provisional gate states fail closed", () => {
  assert.match(getHcuGateStatus("N3"), /Retenido/)
  assert.match(getHcuGateStatus("N1"), /Condicionado/)
  assert.match(getHcuGateStatus("N4"), /Bloqueado/)
})
