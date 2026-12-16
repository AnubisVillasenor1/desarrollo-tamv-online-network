import { afterAll, describe, expect, it } from "vitest"
import { defaultTamvMesh } from "../../src/federation/tamv/tamv-federated-runtime"

afterAll(() => defaultTamvMesh.shutdown())

describe("experimental TAMV federated mesh boundary", () => {
  it("reports simulation status instead of fabricated healthy operation", () => {
    const health = defaultTamvMesh.getMeshHealth()
    const telemetry = defaultTamvMesh.getMeshTelemetry()

    expect(health).toMatchObject({ mode: "simulation", operational: false, overall: "degraded" })
    expect(Object.values(health.federations).every((federation) => federation.status === "degraded" && federation.activeNodes === 0)).toBe(true)
    expect(telemetry.length).toBeGreaterThan(0)
    expect(telemetry.every((snapshot) => snapshot.mode === "simulation" && snapshot.observed === false)).toBe(true)
  })

  it("fails closed for cross-federation operations without an operational transport", async () => {
    const request = {
      id: "simulation-request",
      sourceFederation: "identity" as const,
      targetFederation: "cognition" as const,
      operation: "research.read",
      payload: {},
      routing: { priority: "normal" as const, timeoutMs: 1000, retry: false },
      timestamp: 0,
    }

    await expect(defaultTamvMesh.executeCrossFederation(
      request.sourceFederation,
      request.targetFederation,
      request.operation,
      request.payload,
      request.routing,
    )).rejects.toThrow("FEDERATION_RUNTIME_SIMULATION_ONLY")
    await expect(defaultTamvMesh.registry.routeCrossFederation(request)).rejects.toThrow("FEDERATION_RUNTIME_SIMULATION_ONLY")
  })
})
