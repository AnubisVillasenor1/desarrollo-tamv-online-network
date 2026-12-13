export type HcuSecurityLevel = "N0" | "N1" | "N2" | "N3" | "N4" | "N5" | "N6" | "N7"

export type HcuSecurityInput = {
  riskY: number
  isProvisional: boolean
  isQuarantined: boolean
  shockIntensity?: number
}

export const HCU_SECURITY_LEVELS: Record<HcuSecurityLevel, { labelEs: string; labelEn: string; color: string }> = {
  N0: { labelEs: "Saludable", labelEn: "Healthy", color: "#10B981" },
  N1: { labelEs: "Alerta", labelEn: "Alert", color: "#F59E0B" },
  N2: { labelEs: "Posible riesgo", labelEn: "Possible risk", color: "#EAB308" },
  N3: { labelEs: "En riesgo", labelEn: "At risk", color: "#EA580C" },
  N4: { labelEs: "Comprometido", labelEn: "Compromised", color: "#EF4444" },
  N5: { labelEs: "Cuarentena", labelEn: "Quarantined", color: "#A855F7" },
  N6: { labelEs: "Eliminación requerida", labelEn: "Removal required", color: "#991B1B" },
  N7: { labelEs: "Regenerado saludable", labelEn: "Regenerated healthy", color: "#14B8A6" },
}

export function getHcuSecurityLevel(input: HcuSecurityInput): HcuSecurityLevel {
  if (input.isQuarantined) return "N5"
  const projectedRisk = input.riskY + Math.max(0, -(input.shockIntensity ?? 0)) * 30
  if (projectedRisk >= 85) return "N4"
  if (projectedRisk >= 65) return "N3"
  if (projectedRisk >= 45) return "N2"
  if (input.isProvisional) return "N1"
  return "N0"
}

export function getHcuGateStatus(level: HcuSecurityLevel, english = false) {
  if (level === "N5") return english ? "No outbound signals" : "Sin emisión saliente"
  if (level === "N4" || level === "N6") return english ? "Blocked · fail-closed" : "Bloqueado · fail-closed"
  if (level === "N3") return english ? "Held · risk threshold" : "Retenido · umbral de riesgo"
  if (level === "N1" || level === "N2") return english ? "Conditioned · review" : "Condicionado · en revisión"
  return english ? "Enabled · declared" : "Habilitado · declarado"
}
