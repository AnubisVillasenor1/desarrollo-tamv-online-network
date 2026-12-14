/**
 * Geometría pura del "escudo del usuario" del mapa HCU 3D.
 *
 * Modelo conceptual (no telemetría en vivo): el usuario está en el origen; a su
 * alrededor giran dos anillos de filtros. Toda información de una federación viaja
 *   federación → anillo de GOBERNANZA → anillo de ISABELLA → usuario.
 * Este archivo no importa nada del navegador para poder probarse en Node.
 */
export type ShellRingId = "governance" | "isabella"
export type Vec3 = { x: number; y: number; z: number }

export type ShellSatellite = {
  id: string
  ring: ShellRingId
  index: number
  es: string
  en: string
  descEs: string
  descEn: string
}

export type ShellRing = {
  id: ShellRingId
  radius: number
  /** Inclinación del plano del anillo (rad). */
  tilt: number
  /** Giro adicional del plano sobre el eje vertical (rad). */
  yaw: number
  /** Radianes por fotograma; signo = sentido de giro. */
  speed: number
  color: string
  es: string
  en: string
}

export const SHELL_RINGS: Record<ShellRingId, ShellRing> = {
  governance: { id: "governance", radius: 170, tilt: 1.0, yaw: -0.6, speed: -0.0042, color: "#edca79", es: "GOBERNANZA", en: "GOVERNANCE" },
  isabella: { id: "isabella", radius: 106, tilt: -0.9, yaw: 1.0, speed: 0.0068, color: "#8ee8ff", es: "ISABELLA · FILTRO", en: "ISABELLA · FILTER" },
}

export const SHELL_SATELLITES: readonly ShellSatellite[] = [
  { id: "gov-policy", ring: "governance", index: 0, es: "Políticas", en: "Policies", descEs: "Reglas versionadas que definen qué puede entrar al espacio del usuario.", descEn: "Versioned rules that decide what may enter the user's space." },
  { id: "gov-consent", ring: "governance", index: 1, es: "Consentimientos", en: "Consents", descEs: "Registro de lo que el usuario aceptó o rechazó.", descEn: "Record of what the user accepted or refused." },
  { id: "gov-audit", ring: "governance", index: 2, es: "Auditoría", en: "Audit", descEs: "Bitácora que deja constancia de cada paso del flujo.", descEn: "Log that records each step of the flow." },
  { id: "gov-quarantine", ring: "governance", index: 3, es: "Cuarentena", en: "Quarantine", descEs: "Retiene lo provisional, riesgoso o sin evidencia suficiente.", descEn: "Holds what is provisional, risky or insufficiently evidenced." },
  { id: "isa-filter", ring: "isabella", index: 0, es: "Filtro de seguridad", en: "Safety filter", descEs: "Isabella revisa el contenido antes de mostrarlo.", descEn: "Isabella screens content before it is shown." },
  { id: "isa-provenance", ring: "isabella", index: 1, es: "Procedencia", en: "Provenance", descEs: "Isabella contrasta lo recibido con sus fuentes declaradas.", descEn: "Isabella checks what arrives against its declared sources." },
  { id: "isa-delivery", ring: "isabella", index: 2, es: "Entrega al usuario", en: "Delivery to user", descEs: "Isabella resume y entrega lo ya filtrado, indicando sus límites.", descEn: "Isabella summarizes and delivers what passed, stating its limits." },
]

export function ringSatellites(ring: ShellRingId): ShellSatellite[] {
  return SHELL_SATELLITES.filter((satellite) => satellite.ring === ring)
}

/** Posición mundial de un satélite en su anillo inclinado. El usuario está en (0,0,0). */
export function satellitePosition(satellite: ShellSatellite, tick: number): Vec3 {
  const ring = SHELL_RINGS[satellite.ring]
  const count = ringSatellites(satellite.ring).length
  const angle = (satellite.index / count) * Math.PI * 2 + tick * ring.speed
  return ringPoint(ring, angle)
}

export function ringPoint(ring: ShellRing, angle: number): Vec3 {
  const px = Math.cos(angle) * ring.radius
  const pz = Math.sin(angle) * ring.radius
  // inclinación alrededor de X
  const y1 = -pz * Math.sin(ring.tilt)
  const z1 = pz * Math.cos(ring.tilt)
  // giro alrededor de Y
  return { x: px * Math.cos(ring.yaw) - z1 * Math.sin(ring.yaw), y: y1, z: z1 * Math.cos(ring.yaw) + px * Math.sin(ring.yaw) }
}

export function distance3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
}

export function nearestSatellite(from: Vec3, ring: ShellRingId, tick: number): ShellSatellite {
  let best = ringSatellites(ring)[0]
  let bestDistance = Number.POSITIVE_INFINITY
  for (const satellite of ringSatellites(ring)) {
    const d = distance3(from, satellitePosition(satellite, tick))
    if (d < bestDistance) { best = satellite; bestDistance = d }
  }
  return best
}

export type FlowHop = { from: Vec3; to: Vec3; stage: "federation-governance" | "governance-isabella" | "isabella-user" }

/** Ruta completa federación → gobernanza → Isabella → usuario. */
export function routeForDomain(domain: Vec3, tick: number): { governance: ShellSatellite; isabella: ShellSatellite; hops: FlowHop[] } {
  const governance = nearestSatellite(domain, "governance", tick)
  const governancePos = satellitePosition(governance, tick)
  const isabella = nearestSatellite(governancePos, "isabella", tick)
  const isabellaPos = satellitePosition(isabella, tick)
  return {
    governance,
    isabella,
    hops: [
      { from: domain, to: governancePos, stage: "federation-governance" },
      { from: governancePos, to: isabellaPos, stage: "governance-isabella" },
      { from: isabellaPos, to: { x: 0, y: 0, z: 0 }, stage: "isabella-user" },
    ],
  }
}

/** Punto a lo largo de la ruta; u en [0,1], tramos de igual duración. */
export function pointOnRoute(hops: FlowHop[], u: number): { point: Vec3; hop: number; local: number } {
  const clamped = Math.min(0.999999, Math.max(0, u))
  const scaled = clamped * hops.length
  const hop = Math.floor(scaled)
  const local = scaled - hop
  const { from, to } = hops[hop]
  return { hop, local, point: { x: from.x + (to.x - from.x) * local, y: from.y + (to.y - from.y) * local, z: from.z + (to.z - from.z) * local } }
}
