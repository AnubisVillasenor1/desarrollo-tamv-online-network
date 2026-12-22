"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { Locale } from "@/lib/i18n"
import { drawPulseLayer, type PulseLayerData, type PulseNode } from "@/components/hcu/hcu-pulse-draw"
import { getHcuSecurityLevel, HCU_SECURITY_LEVELS } from "@/lib/hcu/security-state"
import { clampHcuZoom, cycleVisibleAtomId, motionAfterPreferenceChange, pinchZoomTarget } from "@/lib/hcu/map-navigation"
import { pointOnRoute, ringPoint, routeForDomain, satellitePosition, SHELL_RINGS, SHELL_SATELLITES, type ShellRingId, type ShellSatellite } from "@/lib/hcu/user-shell"

type Domain = {
  id: string
  nameEs: string
  nameEn: string
  descriptionEs: string
  descriptionEn: string
  sortOrder: number
}
type Atom = {
  id: string
  domainId: string
  nameEs: string
  nameEn: string
  descriptionEs: string
  descriptionEn: string
  influenceX: number
  riskY: number
  evidenceZ: number
  isProvisional: boolean
  isQuarantined: boolean
}
type Edge = {
  id: string
  sourceAtomIds: string[]
  targetAtomIds: string[]
  weight: number
  sign: number
  delayYears: number
  tqafLevel: string | null
  evidenceStatus: string
  sourceTitle: string | null
  sourceUrl: string | null
}
type Graph = { domains: Domain[]; atoms: Atom[]; edges: Edge[] }
export type Hcu3DSelection = { kind: "atom" | "domain" | "edge"; id: string } | null
type WorldNode = {
  id: string
  kind: "domain" | "atom"
  domainId: string
  x: number
  y: number
  z: number
  radius: number
  color: string
  phase: number
  angle: number
  orbit: number
  wobble: number
  domain?: Domain
  atom?: Atom
  sx: number
  sy: number
  sz: number
  screenRadius: number
  perspective: number
}
type ScreenEdge = { edge: Edge; points: Array<{ x: number; y: number }> }
type CameraState = { rx: number; ry: number; targetRx: number; targetRy: number; zoom: number; targetZoom: number }

const COLORS = ["#6fe0d3", "#86baff", "#edca79", "#e68eac", "#b5a0f0", "#8bd1a6", "#f0b18d"]
const HIGH_RISK = 65
const INITIAL_CAMERA: CameraState = { rx: -0.31, ry: 0.48, targetRx: -0.31, targetRy: 0.48, zoom: 1, targetZoom: 1 }

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value))
}
function rgba(color: string, alpha: number) {
  const value = color.replace("#", "")
  const full = value.length === 3 ? value.split("").map((part) => part + part).join("") : value
  const number = Number.parseInt(full, 16)
  if (!Number.isFinite(number)) return "rgba(111,224,211," + alpha + ")"
  return "rgba(" + ((number >> 16) & 255) + "," + ((number >> 8) & 255) + "," + (number & 255) + "," + alpha + ")"
}
function buildWorldLayout(graph: Graph) {
  const domains: WorldNode[] = []
  const atoms: WorldNode[] = []
  const byId = new Map<string, WorldNode>()
  const domainCount = Math.max(graph.domains.length, 1)
  graph.domains.forEach((domain, index) => {
    const phi = Math.acos(-1 + (2 * index + 1) / domainCount)
    const theta = Math.sqrt(domainCount * Math.PI) * phi
    const radius = 246
    const node: WorldNode = {
      id: domain.id,
      kind: "domain",
      domainId: domain.id,
      x: radius * Math.sin(phi) * Math.cos(theta),
      y: radius * Math.cos(phi) * 0.78,
      z: radius * Math.sin(phi) * Math.sin(theta),
      radius: 15,
      color: COLORS[index % COLORS.length],
      phase: index * 1.71,
      angle: 0,
      orbit: 0,
      wobble: 0,
      domain,
      sx: 0,
      sy: 0,
      sz: 0,
      screenRadius: 0,
      perspective: 1,
    }
    domains.push(node)
    byId.set(domain.id, node)
  })
  const domainIndexById = new Map(graph.domains.map((domain, index) => [domain.id, index]))
  const atomCountByDomain = new Map<string, number>()
  for (const atom of graph.atoms) atomCountByDomain.set(atom.domainId, (atomCountByDomain.get(atom.domainId) ?? 0) + 1)
  const localIndexByDomain = new Map<string, number>()
  const sortedAtoms = [...graph.atoms].sort((a, b) => {
    const da = domainIndexById.get(a.domainId) ?? -1
    const db = domainIndexById.get(b.domainId) ?? -1
    return da - db || a.nameEs.localeCompare(b.nameEs)
  })
  sortedAtoms.forEach((atom, index) => {
    const domainNode = byId.get(atom.domainId)
    if (!domainNode) return
    const localIndex = localIndexByDomain.get(atom.domainId) ?? 0
    localIndexByDomain.set(atom.domainId, localIndex + 1)
    const atomDomainIndex = domainIndexById.get(atom.domainId) ?? 0
    const angle = (localIndex / Math.max(1, atomCountByDomain.get(atom.domainId) ?? 1)) * Math.PI * 2 + atomDomainIndex * 0.24
    const orbit = 43 + (localIndex % 5) * 10
    const node: WorldNode = {
      id: atom.id,
      kind: "atom",
      domainId: atom.domainId,
      x: domainNode.x + Math.cos(angle) * orbit,
      y: domainNode.y + Math.sin(angle * 1.03) * orbit * 0.58,
      z: domainNode.z + Math.sin(angle) * orbit,
      radius: 5.5 + clamp(atom.riskY, 0, 100) * 0.035 + clamp(atom.evidenceZ, 0, 100) * 0.025,
      color: domainNode.color,
      phase: (index * 0.83) % (Math.PI * 2),
      angle,
      orbit,
      wobble: 0.62 + (localIndex % 4) * 0.19,
      atom,
      sx: 0,
      sy: 0,
      sz: 0,
      screenRadius: 0,
      perspective: 1,
    }
    atoms.push(node)
    byId.set(atom.id, node)
  })
  return {
    domains,
    atoms,
    byId,
    domainById: new Map(graph.domains.map((domain) => [domain.id, domain])),
    atomById: new Map(graph.atoms.map((atom) => [atom.id, atom])),
  }
}
function localized(es: string, en: string, locale: Locale) {
  return locale === "en" ? en : es
}
function relationshipIsHypothesis(edge: Edge) {
  return edge.evidenceStatus.toLowerCase().includes("hypoth")
}
function meanPosition(ids: string[], byId: Map<string, WorldNode>) {
  const points = ids.map((id) => byId.get(id)).filter((node): node is WorldNode => Boolean(node))
  if (!points.length) return null
  return {
    x: points.reduce((sum, node) => sum + node.x, 0) / points.length,
    y: points.reduce((sum, node) => sum + node.y, 0) / points.length,
    z: points.reduce((sum, node) => sum + node.z, 0) / points.length,
  }
}

export function Hcu3DCanvas({
  graph,
  visibleAtomIds,
  visibleEdgeIds,
  domainFilter,
  selection,
  locale = "es",
  onSelect,
  onNavigateRecord,
  pulse,
}: {
  graph: Graph
  visibleAtomIds: string[]
  visibleEdgeIds: string[]
  domainFilter: string
  selection: Hcu3DSelection
  locale?: Locale
  onSelect: (selection: Hcu3DSelection) => void
  onNavigateRecord: (selection: Exclude<Hcu3DSelection, null>) => void
  /** Capa opcional de eventos (Pulso). Sin ella el campo se comporta como antes. */
  pulse?: PulseLayerData
}) {
  const english = locale === "en"
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const shellRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const layout = useMemo(() => buildWorldLayout(graph), [graph])
  const layoutRef = useRef(layout)
  const propsRef = useRef({ graph, visibleAtomIds, visibleEdgeIds, domainFilter, selection, locale, onSelect, pulse })
  layoutRef.current = layout
  propsRef.current = { graph, visibleAtomIds, visibleEdgeIds, domainFilter, selection, locale, onSelect, pulse }

  const [playing, setPlaying] = useState(false)
  const [immersive, setImmersive] = useState(false)
  const [showLabels, setShowLabels] = useState(false)
  const [speechAvailable, setSpeechAvailable] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const [layers, setLayers] = useState({ orbits: true, flows: true, density: true, risk: false, evidence: true, shell: true, routes: true, pulse: true })
  const playingRef = useRef(false)
  const speechRef = useRef<SpeechSynthesisUtterance | null>(null)
  const layersRef = useRef(layers)
  const showLabelsRef = useRef(showLabels)
  const immersiveRef = useRef(immersive)
  const cameraRef = useRef<CameraState>({ ...INITIAL_CAMERA })
  const focusDomainRef = useRef("")
  const requestRenderRef = useRef<(() => void) | null>(null)
  const hoverIdRef = useRef<string | null>(null)
  const hoverShellRef = useRef<ShellSatellite | "user" | null>(null)
  playingRef.current = playing
  layersRef.current = layers
  showLabelsRef.current = showLabels
  immersiveRef.current = immersive

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    // Sin autoplay: la preferencia de movimiento reducido solo pausa; el
    // movimiento arranca únicamente con el control explícito del usuario.
    const syncMotionPreference = () => setMotion(motionAfterPreferenceChange(playingRef.current, preference.matches))
    preference.addEventListener("change", syncMotionPreference)
    return () => preference.removeEventListener("change", syncMotionPreference)
  }, [])

  useEffect(() => {
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== "function") return
    setSpeechAvailable(true)
    return () => window.speechSynthesis.cancel()
  }, [])

  useEffect(() => {
    const selected = selection
    const world = layoutRef.current
    if (!selected) {
      focusDomainRef.current = ""
      cameraRef.current.targetZoom = 1
      requestRenderRef.current?.()
      return
    }
    const selectedNode = world.byId.get(selected.id)
    const selectedEdge = selected.kind === "edge" ? graph.edges.find((edge) => edge.id === selected.id) : undefined
    const relatedAtom = selectedEdge
      ? world.byId.get(selectedEdge.sourceAtomIds[0]) ?? world.byId.get(selectedEdge.targetAtomIds[0])
      : undefined
    const target = selectedNode ?? relatedAtom
    focusDomainRef.current = selected.kind === "domain" ? selected.id : target?.domainId ?? ""
    if (target) {
      cameraRef.current.targetRy = -Math.atan2(target.x, target.z) + 0.34
      cameraRef.current.targetRx = clamp(-target.y / 370, -0.85, 0.85)
      cameraRef.current.targetZoom = selected.kind === "domain" ? 1.16 : 1.08
    }
    requestRenderRef.current?.()
  }, [selection?.kind, selection?.id, graph])

  useEffect(() => {
    requestRenderRef.current?.()
  }, [graph, visibleAtomIds, visibleEdgeIds, domainFilter, locale, pulse])

  useEffect(() => {
    const canvas = canvasRef.current
    const shell = shellRef.current
    const stage = stageRef.current
    if (!canvas || !shell || !stage) return
    const context = canvas.getContext("2d", { alpha: false, desynchronized: true })
    if (!context) return
    // Alias no anulable: las funciones anidadas conservan el tipo sin re-narrowing.
    const ctx: CanvasRenderingContext2D = context

    let width = 0
    let height = 0
    let dpr = 1
    let frameId: number | null = null
    let intersectionObserver: IntersectionObserver | null = null
    let pageVisible = document.visibilityState !== "hidden"
    let inViewport = true
    let tick = 0
    let disposed = false
    let drag: { x: number; y: number; distance: number; pointerId: number } | null = null
    const activePointers = new Map<number, { x: number; y: number }>()
    let pinch: { startDistance: number; startZoom: number } | null = null
    let screenNodes: WorldNode[] = []
    let screenEdges: ScreenEdge[] = []
    let screenSatellites: Array<{ satellite: ShellSatellite; x: number; y: number; r: number }> = []
    let stars: Array<{ x: number; y: number; radius: number; alpha: number; speed: number }> = []
    let ripples: Array<{ x: number; y: number; color: string; born: number }> = []
    let lastSelectionKey = ""
    const camera = cameraRef.current

    const resize = () => {
      const rect = stage.getBoundingClientRect()
      width = Math.max(1, rect.width)
      height = Math.max(1, rect.height)
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(height * dpr)
      canvas.style.width = width + "px"
      canvas.style.height = height + "px"
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(180, Math.max(45, Math.round((width * height) / 6200)))
      stars = Array.from({ length: count }, (_, index) => {
        const seed = index + 1
        const x = (Math.sin(seed * 127.1) * 43758.5453) % 1
        const y = (Math.sin(seed * 311.7) * 24634.6345) % 1
        return {
          x: Math.abs(x) * width,
          y: Math.abs(y) * height,
          radius: 0.25 + (seed % 5) * 0.16,
          alpha: 0.10 + (seed % 7) * 0.035,
          speed: 0.08 + (seed % 6) * 0.025,
        }
      })
    }

    function projectWorld(x: number, y: number, z: number, radius = 0) {
      const sceneScale = Math.max(0.48, Math.min(width / 1100, height / 670, 1.15))
      const wx = x * sceneScale
      const wy = y * sceneScale
      const wz = z * sceneScale
      const cy = Math.cos(camera.ry)
      const sy = Math.sin(camera.ry)
      const ca = Math.cos(camera.rx)
      const sa = Math.sin(camera.rx)
      const x1 = wx * cy - wz * sy
      const z1 = wz * cy + wx * sy
      const y2 = wy * ca - z1 * sa
      const z2 = z1 * ca + wy * sa
      const fov = 720
      const perspective = fov / (fov + z2)
      return {
        x: width / 2 + x1 * perspective * camera.zoom,
        y: height / 2 + y2 * perspective * camera.zoom,
        depth: z2,
        perspective,
        radius: Math.max(1.4, radius * sceneScale * perspective * camera.zoom),
      }
    }

    const requestRender = () => {
      if (disposed || frameId !== null || !pageVisible || !inViewport) return
      frameId = window.requestAnimationFrame(render)
    }
    requestRenderRef.current = requestRender

    const drawBackdrop = () => {
      ctx.fillStyle = "#030914"
      ctx.fillRect(0, 0, width, height)
      const glow = ctx.createRadialGradient(width * 0.51, height * 0.48, 4, width * 0.51, height * 0.48, Math.max(width, height) * 0.76)
      glow.addColorStop(0, "#112d42")
      glow.addColorStop(0.38, "#081b2a")
      glow.addColorStop(0.78, "#050d18")
      glow.addColorStop(1, "#02060d")
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, height)

      if (playingRef.current) {
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        const hues = ["105,221,209", "124,160,255", "242,155,179"]
        for (let index = 0; index < hues.length; index += 1) {
          const phase = tick * 0.0011 + index * 2.1
          const cx = width * (0.5 + Math.cos(phase) * 0.22)
          const cy = height * (0.45 + Math.sin(phase * 0.8) * 0.16)
          const reach = Math.max(width, height) * (0.22 + index * 0.04)
          const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, reach)
          haze.addColorStop(0, "rgba(" + hues[index] + ",0.055)")
          haze.addColorStop(1, "rgba(" + hues[index] + ",0)")
          ctx.fillStyle = haze
          ctx.fillRect(0, 0, width, height)
        }
        ctx.restore()
      }

      ctx.save()
      ctx.lineWidth = 0.65
      ctx.strokeStyle = "rgba(116,166,192,0.085)"
      for (let x = -width; x < width * 2; x += 44) {
        ctx.beginPath()
        ctx.moveTo(width / 2 + (x - width / 2) * 0.2, height * 0.17)
        ctx.lineTo(width / 2 + (x - width / 2) * 1.16, height * 0.93)
        ctx.stroke()
      }
      for (let i = 0; i < 9; i += 1) {
        const y = height * (0.22 + i * 0.085)
        ctx.beginPath()
        ctx.ellipse(width / 2, height * 0.47, width * (0.12 + i * 0.06), (y - height * 0.06) * 0.34, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      stars.forEach((star) => {
        if (playingRef.current) {
          star.y -= star.speed
          if (star.y < 0) star.y = height
        }
        const alpha = star.alpha * (playingRef.current ? 0.60 + 0.40 * Math.sin(tick * 0.018 + star.x * 0.013) : 1)
        ctx.fillStyle = "rgba(205,234,247," + alpha + ")"
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.restore()
    }

    function drawOrbit(domainNode: WorldNode, radius: number, alpha: number, dashed: boolean) {
      if (!ctx) return
      ctx.beginPath()
      const points = 76
      for (let step = 0; step <= points; step += 1) {
        const angle = (step / points) * Math.PI * 2
        const point = projectWorld(
          domainNode.x + Math.cos(angle) * radius,
          domainNode.y + Math.sin(angle * 1.04) * radius * 0.56,
          domainNode.z + Math.sin(angle) * radius,
        )
        if (step === 0) ctx.moveTo(point.x, point.y)
        else ctx.lineTo(point.x, point.y)
      }
      ctx.strokeStyle = rgba(domainNode.color, alpha)
      ctx.lineWidth = dashed ? 0.75 : 1.15
      ctx.setLineDash(dashed ? [2, 8] : [3, 6])
      ctx.stroke()
      ctx.setLineDash([])
    }

    const STAGE_COLOR = { "federation-governance": "", "governance-isabella": SHELL_RINGS.governance.color, "isabella-user": SHELL_RINGS.isabella.color } as const

    function drawShellRings(dim: boolean) {
      const locale = propsRef.current.locale
      ;(Object.keys(SHELL_RINGS) as ShellRingId[]).forEach((ringId) => {
        const ring = SHELL_RINGS[ringId]
        ctx.save()
        ctx.beginPath()
        for (let step = 0; step <= 120; step += 1) {
          const world = ringPoint(ring, (step / 120) * Math.PI * 2)
          const point = projectWorld(world.x, world.y, world.z)
          if (step === 0) ctx.moveTo(point.x, point.y)
          else ctx.lineTo(point.x, point.y)
        }
        ctx.strokeStyle = rgba(ring.color, dim ? 0.07 : 0.18)
        ctx.lineWidth = 12
        ctx.stroke()
        ctx.strokeStyle = rgba(ring.color, dim ? 0.3 : 0.9)
        ctx.lineWidth = 2
        ctx.setLineDash(ringId === "governance" ? [10, 6] : [])
        ctx.lineDashOffset = playingRef.current ? -tick * 0.5 * Math.sign(ring.speed) : 0
        ctx.stroke()
        ctx.setLineDash([])
        const titleAnchor = ringPoint(ring, -Math.PI / 2)
        const title = projectWorld(titleAnchor.x, titleAnchor.y, titleAnchor.z)
        ctx.font = '700 9px "IBM Plex Mono", ui-monospace, monospace'
        ctx.textAlign = "center"
        ctx.textBaseline = "bottom"
        ctx.lineWidth = 3
        ctx.strokeStyle = "rgba(3,11,20,.85)"
        const label = locale === "en" ? ring.en : ring.es
        ctx.strokeText(label, title.x, title.y - 7)
        ctx.fillStyle = rgba(ring.color, dim ? 0.55 : 1)
        ctx.fillText(label, title.x, title.y - 7)
        ctx.restore()
      })
    }

    function drawShellRoutes(focusDomain: string, filterDomain: string) {
      const currentLayout = layoutRef.current
      currentLayout.domains.forEach((node, domainIndex) => {
        if (filterDomain && node.id !== filterDomain) return
        const route = routeForDomain({ x: node.x, y: node.y, z: node.z }, tick)
        const emphasis = focusDomain ? (focusDomain === node.id ? 1 : 0.22) : 1
        const screenHops = route.hops.map((hop) => ({
          stage: hop.stage,
          a: projectWorld(hop.from.x, hop.from.y, hop.from.z),
          b: projectWorld(hop.to.x, hop.to.y, hop.to.z),
        }))
        screenHops.forEach((hop) => {
          const color = STAGE_COLOR[hop.stage] || node.color
          ctx.save()
          ctx.strokeStyle = rgba(color, 0.2 * emphasis + (focusDomain === node.id ? 0.25 : 0))
          ctx.lineWidth = hop.stage === "isabella-user" ? 1.8 : 1.1
          ctx.setLineDash(hop.stage === "federation-governance" ? [] : [5, 4])
          ctx.beginPath(); ctx.moveTo(hop.a.x, hop.a.y); ctx.lineTo(hop.b.x, hop.b.y); ctx.stroke()
          ctx.setLineDash([])
          const mx = hop.a.x + (hop.b.x - hop.a.x) * 0.58
          const my = hop.a.y + (hop.b.y - hop.a.y) * 0.58
          const angle = Math.atan2(hop.b.y - hop.a.y, hop.b.x - hop.a.x)
          ctx.fillStyle = rgba(color, 0.55 * emphasis)
          ctx.translate(mx, my); ctx.rotate(angle)
          ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-4, -3.4); ctx.lineTo(-4, 3.4); ctx.closePath(); ctx.fill()
          ctx.restore()
        })
        if (!playingRef.current) return
        const speed = immersiveRef.current ? 0.0042 : 0.0021
        for (let packet = 0; packet < 2; packet += 1) {
          const u = (tick * speed + domainIndex * 0.137 + packet * 0.5) % 1
          for (let trail = 5; trail >= 0; trail -= 1) {
            const { point, hop } = pointOnRoute(route.hops, Math.max(0, u - trail * 0.012))
            const screen = projectWorld(point.x, point.y, point.z)
            const color = STAGE_COLOR[route.hops[hop].stage] || node.color
            ctx.save()
            ctx.globalCompositeOperation = "lighter"
            ctx.fillStyle = rgba(color, (trail === 0 ? 0.95 : 0.5 * (1 - trail / 6)) * emphasis)
            ctx.beginPath(); ctx.arc(screen.x, screen.y, trail === 0 ? 3.2 : 2.4 - trail * 0.25, 0, Math.PI * 2); ctx.fill()
            if (trail === 0) {
              ctx.fillStyle = "rgba(244,255,255," + (0.9 * emphasis).toFixed(3) + ")"
              ctx.beginPath(); ctx.arc(screen.x, screen.y, 1.4, 0, Math.PI * 2); ctx.fill()
            }
            ctx.restore()
          }
        }
      })
    }

    function drawShellSatellites() {
      const locale = propsRef.current.locale
      screenSatellites = SHELL_SATELLITES.map((satellite) => {
        const world = satellitePosition(satellite, tick)
        const point = projectWorld(world.x, world.y, world.z, satellite.ring === "governance" ? 7 : 6)
        return { satellite, x: point.x, y: point.y, r: Math.max(4, point.radius) }
      })
      screenSatellites.forEach(({ satellite, x, y, r }) => {
        const color = SHELL_RINGS[satellite.ring].color
        const hovered = hoverShellRef.current !== "user" && hoverShellRef.current?.id === satellite.id
        const glow = ctx.createRadialGradient(x, y, 0, x, y, r * 3.4)
        glow.addColorStop(0, rgba(color, 0.75)); glow.addColorStop(1, rgba(color, 0))
        ctx.fillStyle = glow
        ctx.beginPath(); ctx.arc(x, y, r * 3.4, 0, Math.PI * 2); ctx.fill()
        ctx.fillStyle = "#0a1824"
        ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = color; ctx.lineWidth = hovered ? 2.4 : 1.5
        if (satellite.ring === "governance") {
          ctx.beginPath(); ctx.rect(x - r, y - r, r * 2, r * 2); ctx.stroke() // gobernanza: sello cuadrado
        } else {
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke()
          ctx.fillStyle = color; ctx.beginPath(); ctx.arc(x, y, r * 0.38, 0, Math.PI * 2); ctx.fill()
        }
        if (showLabelsRef.current || camera.zoom > 1.1 || hovered) {
          const text = locale === "en" ? satellite.en : satellite.es
          ctx.font = '600 9px "IBM Plex Sans", Inter, system-ui, sans-serif'
          ctx.textAlign = "left"; ctx.textBaseline = "middle"
          ctx.lineWidth = 3; ctx.strokeStyle = "rgba(3,11,20,.85)"
          ctx.strokeText(text, x + r + 6, y)
          ctx.fillStyle = color
          ctx.fillText(text, x + r + 6, y)
        }
      })
    }

    function drawUserAvatar(cx: number, cy: number, radius: number) {
      const locale = propsRef.current.locale
      const pulse = playingRef.current ? 0.5 + 0.5 * Math.sin(tick * 0.03) : 0.3
      const aura = ctx.createRadialGradient(cx, cy, radius * 0.4, cx, cy, radius * 3)
      aura.addColorStop(0, "rgba(120,235,255," + (0.30 + pulse * 0.12) + ")")
      aura.addColorStop(1, "rgba(120,235,255,0)")
      ctx.fillStyle = aura
      ctx.beginPath(); ctx.arc(cx, cy, radius * 3, 0, Math.PI * 2); ctx.fill()
      ctx.save()
      ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.clip()
      const body = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius)
      body.addColorStop(0, "#12384f"); body.addColorStop(1, "#061522")
      ctx.fillStyle = body
      ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2)
      const skin = ctx.createLinearGradient(cx, cy - radius, cx, cy + radius)
      skin.addColorStop(0, "#f2fdff"); skin.addColorStop(1, "#7fd6e6")
      ctx.fillStyle = skin
      ctx.beginPath(); ctx.arc(cx, cy - radius * 0.2, radius * 0.31, 0, Math.PI * 2); ctx.fill() // cabeza
      ctx.beginPath(); ctx.ellipse(cx, cy + radius * 0.82, radius * 0.7, radius * 0.56, 0, Math.PI, Math.PI * 2); ctx.fill() // hombros
      ctx.restore()
      ctx.strokeStyle = "#e9fcff"; ctx.lineWidth = 2
      ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2); ctx.stroke()
      ctx.strokeStyle = "rgba(111,224,211," + (0.45 + pulse * 0.3) + ")"
      ctx.lineWidth = 1.3
      ctx.setLineDash([8, 5]); ctx.lineDashOffset = playingRef.current ? -tick * 0.4 : 0
      ctx.beginPath(); ctx.arc(cx, cy, radius + 9, 0, Math.PI * 2); ctx.stroke()
      ctx.setLineDash([]); ctx.lineDashOffset = 0
      ctx.textAlign = "center"; ctx.textBaseline = "top"
      ctx.font = '700 11px "IBM Plex Sans", Inter, system-ui, sans-serif'
      ctx.lineWidth = 3.4; ctx.strokeStyle = "rgba(3,11,20,.9)"
      const name = locale === "en" ? "YOU · USER" : "TÚ · USUARIO"
      ctx.strokeText(name, cx, cy + radius + 13); ctx.fillStyle = "#eefbff"; ctx.fillText(name, cx, cy + radius + 13)
      ctx.font = '600 7.5px "IBM Plex Mono", ui-monospace, monospace'
      const sub = locale === "en" ? "RECEIVES ONLY FILTERED INFORMATION" : "RECIBE SOLO INFORMACIÓN FILTRADA"
      ctx.strokeText(sub, cx, cy + radius + 28); ctx.fillStyle = "rgba(164,222,232,.92)"; ctx.fillText(sub, cx, cy + radius + 28)
    }

    const drawScene = () => {
      const current = propsRef.current
      const currentGraph = current.graph
      const currentLayout = layoutRef.current
      const currentLayers = layersRef.current
      const currentSelection = current.selection
      const selectedFilterDomain = current.domainFilter
      const visibleAtoms = new Set(current.visibleAtomIds)
      const visibleEdges = new Set(current.visibleEdgeIds)
      const focusDomain = focusDomainRef.current
      const domainById = currentLayout.domainById
      const atomById = currentLayout.atomById

      currentLayout.atoms.forEach((node) => {
        const domainNode = currentLayout.byId.get(node.domainId)
        if (!domainNode) return
        if (playingRef.current) node.phase = (node.phase + 0.0085) % (Math.PI * 2)
        const orbitalSpeed = immersiveRef.current ? 0.0045 : 0.0015
        const angle = node.angle + tick * orbitalSpeed * node.wobble
        const regionScale = focusDomain ? (node.domainId === focusDomain ? 1.43 : 0.83) : 1
        const radius = node.orbit * regionScale + (playingRef.current ? Math.sin(node.phase * 0.78) * 4.5 : 0)
        node.x = domainNode.x + Math.cos(angle) * radius
        node.y = domainNode.y + Math.sin(angle * 1.03) * radius * 0.58
        node.z = domainNode.z + Math.sin(angle) * radius
      })
      currentLayout.domains.forEach((node) => {
        if (playingRef.current) node.phase = (node.phase + 0.0035) % (Math.PI * 2)
        const selectedDomain = currentSelection?.kind === "domain" && currentSelection.id === node.id
        node.radius = selectedDomain ? 17 + (playingRef.current ? Math.sin(tick * 0.035) * 1.4 : 0) : 14
      })

      screenNodes = []
      currentLayout.domains.concat(currentLayout.atoms).forEach((node) => {
        const point = projectWorld(node.x, node.y, node.z, node.radius)
        node.sx = point.x
        node.sy = point.y
        node.sz = point.depth
        node.perspective = point.perspective
        node.screenRadius = point.radius
        screenNodes.push(node)
      })

      drawBackdrop()

      if (currentLayers.density) {
        currentLayout.domains.forEach((node) => {
          const point = projectWorld(node.x, node.y, node.z, node.radius)
          const selected = focusDomain === node.id
          const gradRadius = (selected ? 165 : 128) * point.perspective * camera.zoom
          const gradient = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, Math.max(20, gradRadius))
          gradient.addColorStop(0, rgba(node.color, selected ? 0.30 : 0.20))
          gradient.addColorStop(0.45, rgba(node.color, selected ? 0.13 : 0.075))
          gradient.addColorStop(1, rgba(node.color, 0))
          ctx.fillStyle = gradient
          ctx.beginPath()
          ctx.arc(point.x, point.y, Math.max(20, gradRadius), 0, Math.PI * 2)
          ctx.fill()
        })
      }

      if (currentLayers.orbits) {
        currentLayout.domains.forEach((domainNode) => {
          const atomsInDomain = currentLayout.atoms.filter((atom) => atom.domainId === domainNode.id)
          const averageOrbit = atomsInDomain.length ? atomsInDomain.reduce((sum, atom) => sum + atom.orbit, 0) / atomsInDomain.length : 46
          const focusScale = focusDomain ? (focusDomain === domainNode.id ? 1.43 : 0.83) : 1
          const fade = currentGraph.domains.length && !domainById.has(domainNode.id) ? 0.02 : 1
          const focused = focusDomain === domainNode.id
          drawOrbit(domainNode, (averageOrbit + (focused ? Math.sin(tick * 0.02) * 2.2 : 0)) * focusScale, (focused ? 0.44 : 0.17) * fade, false)
          drawOrbit(domainNode, (averageOrbit + 17) * focusScale, (focused ? 0.20 : 0.075) * fade, true)
        })
      }

      const shellDim = Boolean(focusDomain)
      if (currentLayers.shell) drawShellRings(shellDim)
      if (currentLayers.shell && currentLayers.routes) drawShellRoutes(focusDomain, selectedFilterDomain)

      screenEdges = []
      if (currentLayers.flows) {
        currentGraph.edges.forEach((edge, index) => {
          const startWorld = meanPosition(edge.sourceAtomIds, currentLayout.byId)
          const endWorld = meanPosition(edge.targetAtomIds, currentLayout.byId)
          if (!startWorld || !endWorld) return
          const start = projectWorld(startWorld.x, startWorld.y, startWorld.z)
          const end = projectWorld(endWorld.x, endWorld.y, endWorld.z)
          const dx = end.x - start.x
          const dy = end.y - start.y
          const length = Math.max(1, Math.hypot(dx, dy))
          const bend = (index % 2 === 0 ? 1 : -1) * (18 + (index % 4) * 8)
          const control = { x: (start.x + end.x) / 2 - (dy / length) * bend, y: (start.y + end.y) / 2 + (dx / length) * bend }
          const selected = currentSelection?.kind === "edge" && currentSelection.id === edge.id
          const isVisible = visibleEdges.has(edge.id)
          const related = currentSelection?.kind === "atom" && [...edge.sourceAtomIds, ...edge.targetAtomIds].includes(currentSelection.id)
          const sourceDomains = new Set([...edge.sourceAtomIds, ...edge.targetAtomIds].map((atomId) => atomById.get(atomId)?.domainId).filter(Boolean))
          const crossDomain = sourceDomains.size > 1
          const domainFiltered = Boolean(selectedFilterDomain) && !sourceDomains.has(selectedFilterDomain)
          const alpha = selected ? 0.94 : related ? 0.72 : !isVisible || domainFiltered ? 0.035 : isVisible ? (focusDomain ? (sourceDomains.has(focusDomain) ? 0.34 : 0.045) : crossDomain ? 0.28 : 0.17) : 0.045
          const color = edge.sign < 0 ? "#f29bb3" : "#69ddd1"
          ctx.save()
          ctx.strokeStyle = rgba(color, alpha)
          ctx.lineWidth = selected ? 2.8 : Math.min(2.4, 0.7 + Math.abs(edge.weight) * 1.2)
          ctx.setLineDash(relationshipIsHypothesis(edge) ? [4, 5] : [])
          ctx.beginPath()
          ctx.moveTo(start.x, start.y)
          ctx.quadraticCurveTo(control.x, control.y, end.x, end.y)
          ctx.stroke()
          ctx.setLineDash([])
          if (playingRef.current && isVisible) {
            const energy = Math.min(1, alpha * 1.6)
            const carriers = edge.sign < 0 ? 2 : 3
            const pointAt = (t: number) => ({
              x: (1 - t) * (1 - t) * start.x + 2 * (1 - t) * t * control.x + t * t * end.x,
              y: (1 - t) * (1 - t) * start.y + 2 * (1 - t) * t * control.y + t * t * end.y,
            })
            ctx.globalCompositeOperation = "lighter"
            for (let carrier = 0; carrier < carriers; carrier += 1) {
              const head = (tick * (immersiveRef.current ? 0.006 : 0.0028) + index * 0.173 + carrier / carriers) % 1
              for (let trail = 0; trail < 6; trail += 1) {
                const t = head - trail * 0.018
                if (t < 0) break
                const point = pointAt(t)
                ctx.fillStyle = rgba(color, energy * 0.42 * (1 - trail / 6))
                ctx.beginPath(); ctx.arc(point.x, point.y, 2.6 - trail * 0.25, 0, Math.PI * 2); ctx.fill()
              }
              const front = pointAt(head)
              ctx.fillStyle = rgba(color, energy * 0.3)
              ctx.beginPath(); ctx.arc(front.x, front.y, 6.5, 0, Math.PI * 2); ctx.fill()
              ctx.fillStyle = "rgba(241,252,255," + (energy * 0.9).toFixed(3) + ")"
              ctx.beginPath(); ctx.arc(front.x, front.y, 2.1, 0, Math.PI * 2); ctx.fill()
            }
          }
          ctx.restore()
          const samples: Array<{ x: number; y: number }> = []
          for (let step = 0; step <= 18; step += 1) {
            const u = step / 18
            samples.push({
              x: (1 - u) * (1 - u) * start.x + 2 * (1 - u) * u * control.x + u * u * end.x,
              y: (1 - u) * (1 - u) * start.y + 2 * (1 - u) * u * control.y + u * u * end.y,
            })
          }
          if (isVisible) screenEdges.push({ edge, points: samples })
        })
      }

      const coreX = width / 2
      const coreY = height / 2
      const coreRadius = 44 * Math.max(0.75, Math.min(width / 1000, height / 600)) * camera.zoom
      const membraneRadius = coreRadius + 12
      const focusedAtom = currentSelection?.kind === "atom" ? atomById.get(currentSelection.id) : undefined
      const focusedNode = focusedAtom ? screenNodes.find((node) => node.id === focusedAtom.id) : undefined
      if (focusedAtom && focusedNode) {
        const state = getHcuSecurityLevel(focusedAtom)
        const stateColor = HCU_SECURITY_LEVELS[state].color
        const held = focusedAtom.isProvisional || focusedAtom.isQuarantined || focusedAtom.riskY >= HIGH_RISK
        const dx = coreX - focusedNode.sx
        const dy = coreY - focusedNode.sy
        const distance = Math.max(1, Math.hypot(dx, dy))
        const boundary = { x: coreX - dx / distance * membraneRadius, y: coreY - dy / distance * membraneRadius }
        const tangent = { x: -dy / distance, y: dx / distance }
        const bend = held ? 22 : 0
        const control = { x: (focusedNode.sx + boundary.x) / 2 + tangent.x * bend, y: (focusedNode.sy + boundary.y) / 2 + tangent.y * bend }
        ctx.save()
        ctx.strokeStyle = rgba(stateColor, 0.62)
        ctx.lineWidth = held ? 1.5 : 1
        ctx.setLineDash(held ? [5, 5] : [2, 8])
        ctx.beginPath(); ctx.moveTo(focusedNode.sx, focusedNode.sy); ctx.quadraticCurveTo(control.x, control.y, boundary.x, boundary.y); ctx.stroke()
        ctx.setLineDash([])
        if (playingRef.current) {
          const progress = (tick * (immersiveRef.current ? 0.009 : 0.004) + focusedNode.phase) % 1
          const u = held ? Math.min(progress, 0.84) : progress
          const px = (1 - u) * (1 - u) * focusedNode.sx + 2 * (1 - u) * u * control.x + u * u * boundary.x
          const py = (1 - u) * (1 - u) * focusedNode.sy + 2 * (1 - u) * u * control.y + u * u * boundary.y
          ctx.globalCompositeOperation = "lighter"
          for (let trail = 4; trail >= 0; trail -= 1) {
            const trailU = Math.max(0, u - trail * 0.025)
            const tx = (1 - trailU) * (1 - trailU) * focusedNode.sx + 2 * (1 - trailU) * trailU * control.x + trailU * trailU * boundary.x
            const ty = (1 - trailU) * (1 - trailU) * focusedNode.sy + 2 * (1 - trailU) * trailU * control.y + trailU * trailU * boundary.y
            ctx.fillStyle = rgba(stateColor, 0.68 * (1 - trail / 5))
            ctx.beginPath(); ctx.arc(tx, ty, 3.2 - trail * 0.35, 0, Math.PI * 2); ctx.fill()
          }
          ctx.fillStyle = "rgba(244,255,255,.94)"
          ctx.beginPath(); ctx.arc(px, py, 2.2, 0, Math.PI * 2); ctx.fill()
        }
        ctx.restore()
      }

      const selectionKey = currentSelection ? currentSelection.kind + ":" + currentSelection.id : ""
      if (selectionKey !== lastSelectionKey) {
        lastSelectionKey = selectionKey
        const target = currentSelection && currentSelection.kind !== "edge"
          ? screenNodes.find((node) => node.id === currentSelection.id)
          : undefined
        if (target && playingRef.current) ripples.push({ x: target.sx, y: target.sy, color: target.color, born: tick })
      }

      currentLayout.domains.concat(currentLayout.atoms).sort((a, b) => b.sz - a.sz).forEach((node) => {
        const isSelected = currentSelection?.id === node.id && currentSelection.kind !== "edge"
        const isHovered = hoverIdRef.current === node.id
        const filterVisible = node.kind === "domain"
          ? (!selectedFilterDomain || node.id === selectedFilterDomain)
          : visibleAtoms.has(node.id)
        const baseAlpha = filterVisible || isSelected ? 1 : 0.14
        const fog = node.kind === "atom" ? Math.max(0.42, Math.min(1, 0.55 + 0.45 * node.perspective)) : 1
        const alpha = baseAlpha * fog
        const radius = node.screenRadius
        const color = node.kind === "domain" ? node.color : HCU_SECURITY_LEVELS[getHcuSecurityLevel(node.atom!)].color
        ctx.save()
        ctx.globalAlpha = alpha
        const glowRadius = radius * (isSelected ? 5.6 : isHovered ? 4.8 : 3.9)
        const glow = ctx.createRadialGradient(node.sx, node.sy, 0, node.sx, node.sy, glowRadius)
        glow.addColorStop(0, rgba(color, isSelected ? 0.84 : 0.48))
        glow.addColorStop(0.26, rgba(color, isSelected ? 0.34 : 0.20))
        glow.addColorStop(1, rgba(color, 0))
        ctx.fillStyle = glow
        ctx.beginPath(); ctx.arc(node.sx, node.sy, glowRadius, 0, Math.PI * 2); ctx.fill()

        if (node.atom && currentLayers.evidence) {
          ctx.strokeStyle = node.atom.isProvisional ? "#edc87b" : "#77dfbd"
          ctx.lineWidth = 1
          ctx.setLineDash(node.atom.isProvisional ? [2, 4] : [])
          ctx.beginPath(); ctx.arc(node.sx, node.sy, radius + 5, 0, Math.PI * 2); ctx.stroke()
          ctx.setLineDash([])
        }
        if (node.atom && currentLayers.risk && node.atom.riskY >= HIGH_RISK) {
          const pulse = playingRef.current ? 1.5 + 2 * (0.5 + 0.5 * Math.sin(tick * 0.045 + node.phase)) : 2
          ctx.strokeStyle = "rgba(255,145,176,.92)"
          ctx.lineWidth = 1.25
          ctx.beginPath(); ctx.arc(node.sx, node.sy, radius + 8 + pulse, 0, Math.PI * 2); ctx.stroke()
        }
        if (node.atom?.isQuarantined) {
          ctx.strokeStyle = "#f1d17f"
          ctx.lineWidth = 1.3
          ctx.setLineDash([2, 3])
          ctx.beginPath(); ctx.arc(node.sx, node.sy, radius + 3, 0, Math.PI * 2); ctx.stroke()
          ctx.setLineDash([])
        }

        const core = ctx.createRadialGradient(node.sx - radius * 0.34, node.sy - radius * 0.4, 0, node.sx, node.sy, radius)
        core.addColorStop(0, "#f6ffff")
        core.addColorStop(0.28, color)
        core.addColorStop(1, "#081825")
        ctx.fillStyle = core
        ctx.beginPath(); ctx.arc(node.sx, node.sy, radius, 0, Math.PI * 2); ctx.fill()
        ctx.strokeStyle = isSelected ? "#f8ffff" : rgba(color, isHovered ? 0.98 : 0.65)
        ctx.lineWidth = isSelected ? 2 : 1
        ctx.beginPath(); ctx.arc(node.sx, node.sy, radius, 0, Math.PI * 2); ctx.stroke()

        if (isSelected || isHovered) {
          const pulse = playingRef.current ? 0.5 + 0.5 * Math.sin(tick * 0.043 + node.phase) : 0.38
          ctx.strokeStyle = isSelected ? "rgba(239,251,255,.9)" : rgba(color, 0.85)
          ctx.lineWidth = isSelected ? 1.45 : 1
          ctx.setLineDash(isSelected ? [] : [2, 4])
          ctx.beginPath(); ctx.arc(node.sx, node.sy, radius + 11 + pulse * 7, 0, Math.PI * 2); ctx.stroke()
          if (isSelected) {
            ctx.strokeStyle = rgba(color, 0.56)
            ctx.setLineDash([2, 6])
            ctx.beginPath(); ctx.arc(node.sx, node.sy, radius + 21 + pulse * 8, 0, Math.PI * 2); ctx.stroke()
          }
          ctx.setLineDash([])
        }

        const showText = node.kind === "domain" && Boolean(focusDomain) && focusDomain === node.id || showLabelsRef.current || isSelected || isHovered || camera.zoom > 1.28 && node.kind === "atom"
        if (showText) {
          const text = node.kind === "domain"
            ? localized(node.domain?.nameEs ?? node.id, node.domain?.nameEn ?? node.id, current.locale)
            : localized(node.atom?.nameEs ?? node.id, node.atom?.nameEn ?? node.id, current.locale)
          const label = text.length > 28 ? text.slice(0, 27) + "…" : text
          ctx.font = (node.kind === "domain" ? "600 11px" : "600 10px") + ' "IBM Plex Sans", Inter, system-ui, sans-serif'
          ctx.textAlign = "left"
          ctx.textBaseline = "middle"
          const tx = node.sx + radius + 9
          const ty = node.sy - 1
          ctx.lineWidth = 3.2
          ctx.strokeStyle = "rgba(3,11,20,.82)"
          ctx.strokeText(label, tx, ty)
          ctx.fillStyle = isSelected ? "#f4ffff" : node.kind === "domain" ? "#e4f3ff" : "#afc7d8"
          ctx.fillText(label, tx, ty)
          if (node.atom && (isSelected || showLabelsRef.current)) {
            ctx.font = '500 8px "IBM Plex Mono", ui-monospace, monospace'
            ctx.fillStyle = node.atom.riskY >= HIGH_RISK ? "#ffb0c2" : "#82c6db"
            ctx.fillText("X " + node.atom.influenceX + " · Y " + node.atom.riskY + " · Z " + node.atom.evidenceZ, tx, ty + 14)
          }
        }
        ctx.restore()
      })

      if (!playingRef.current) ripples = []
      ripples = ripples.filter((ripple) => tick - ripple.born < 72)
      ripples.forEach((ripple) => {
        const age = (tick - ripple.born) / 72
        ctx.save()
        ctx.globalCompositeOperation = "lighter"
        ctx.strokeStyle = rgba(ripple.color, 0.5 * (1 - age))
        ctx.lineWidth = 0.4 + 1.6 * (1 - age)
        ctx.beginPath(); ctx.arc(ripple.x, ripple.y, 14 + age * 150, 0, Math.PI * 2); ctx.stroke()
        ctx.restore()
      })

      const pulseLayer = current.pulse
      if (pulseLayer && currentLayers.pulse) {
        const pulseNodes = new Map<string, PulseNode>()
        screenNodes.forEach((node) => pulseNodes.set(node.id, { sx: node.sx, sy: node.sy, screenRadius: node.screenRadius, color: node.color, perspective: node.perspective }))
        drawPulseLayer(ctx, pulseNodes, pulseLayer, { tick, playing: playingRef.current, width, height })
      }

      // Bloom: re-composite the frame blurred and additively so lit nodes and
      // energy streams bleed light. Only while playing, and only where ctx.filter
      // exists (Safari before 18 lacks it and simply skips the pass).
      if (playingRef.current && "filter" in ctx) {
        ctx.save()
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.globalCompositeOperation = "lighter"
        ctx.globalAlpha = 0.28
        ctx.filter = "blur(6px)"
        ctx.drawImage(canvas, 0, 0, canvas.width, canvas.height)
        ctx.restore()
      }

      if (currentLayers.shell) drawShellSatellites()
      else screenSatellites = []
      drawUserAvatar(coreX, coreY, coreRadius * 0.8)

      const selected = currentSelection
      const activeLabel = selected
        ? selected.kind === "edge"
          ? localized("Relación seleccionada", "Selected relationship", current.locale)
          : selected.kind === "domain"
            ? localized(domainById.get(selected.id)?.nameEs ?? selected.id, domainById.get(selected.id)?.nameEn ?? selected.id, current.locale)
            : localized(atomById.get(selected.id)?.nameEs ?? selected.id, atomById.get(selected.id)?.nameEn ?? selected.id, current.locale)
        : localized("Sin selección", "No selection", current.locale)
      const status = shell.querySelector<HTMLElement>("[data-hcu-3d-selection]")
      const hoverShell = hoverShellRef.current
      const shellText = hoverShell === "user"
        ? localized("Tú: el usuario recibe la información solo después de pasar por Gobernanza e Isabella.", "You: the user receives information only after it passes Governance and Isabella.", current.locale)
        : hoverShell
          ? localized(hoverShell.es + " · " + (hoverShell.ring === "governance" ? "Gobernanza" : "Isabella") + ": " + hoverShell.descEs, hoverShell.en + " · " + (hoverShell.ring === "governance" ? "Governance" : "Isabella") + ": " + hoverShell.descEn, current.locale)
          : ""
      if (status) status.textContent = shellText || activeLabel
    }

    function render() {
      frameId = null
      if (disposed || !pageVisible || !inViewport) return
      const previous = { rx: camera.rx, ry: camera.ry, zoom: camera.zoom }
      camera.rx += (camera.targetRx - camera.rx) * 0.15
      camera.ry += (camera.targetRy - camera.ry) * 0.15
      camera.zoom += (camera.targetZoom - camera.zoom) * 0.15
      if (playingRef.current) tick += 1
      drawScene()
      const settling = Math.abs(camera.rx - camera.targetRx) > 0.001 ||
        Math.abs(camera.ry - camera.targetRy) > 0.001 ||
        Math.abs(camera.zoom - camera.targetZoom) > 0.001 ||
        Math.abs(previous.rx - camera.rx) > 0.0004 ||
        Math.abs(previous.ry - camera.ry) > 0.0004 ||
        Math.abs(previous.zoom - camera.zoom) > 0.0004
      if (playingRef.current || settling) requestRender()
    }

    const pointFromEvent = (event: PointerEvent) => {
      const rect = canvas.getBoundingClientRect()
      return { x: event.clientX - rect.left, y: event.clientY - rect.top }
    }
    const distanceToSegment = (point: { x: number; y: number }, a: { x: number; y: number }, b: { x: number; y: number }) => {
      const dx = b.x - a.x
      const dy = b.y - a.y
      const denom = dx * dx + dy * dy || 1
      const t = clamp(((point.x - a.x) * dx + (point.y - a.y) * dy) / denom, 0, 1)
      return Math.hypot(point.x - (a.x + t * dx), point.y - (a.y + t * dy))
    }
    const pick = (point: { x: number; y: number }): Hcu3DSelection => {
      let closest: WorldNode | null = null
      let closestDistance = Number.POSITIVE_INFINITY
      const current = propsRef.current
      const visibleAtoms = new Set(current.visibleAtomIds)
      for (const node of screenNodes) {
        if (node.kind === "atom" && !visibleAtoms.has(node.id)) continue
        if (node.kind === "domain" && current.domainFilter && node.id !== current.domainFilter) continue
        const distance = Math.hypot(node.sx - point.x, node.sy - point.y)
        const threshold = Math.max(12, node.screenRadius + 7)
        if (distance <= threshold && distance < closestDistance) {
          closest = node
          closestDistance = distance
        }
      }
      if (closest) return { kind: closest.kind, id: closest.id === closest.domainId && closest.kind === "domain" ? closest.domainId : closest.id } as Hcu3DSelection
      let closestEdge: Edge | null = null
      let edgeDistance = Number.POSITIVE_INFINITY
      for (const screenEdge of screenEdges) {
        for (let index = 1; index < screenEdge.points.length; index += 1) {
          const distance = distanceToSegment(point, screenEdge.points[index - 1], screenEdge.points[index])
          if (distance < 10 && distance < edgeDistance) {
            closestEdge = screenEdge.edge
            edgeDistance = distance
          }
        }
      }
      return closestEdge ? { kind: "edge", id: closestEdge.id } : null
    }

    const onPointerDown = (event: PointerEvent) => {
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      canvas.setPointerCapture?.(event.pointerId)
      if (activePointers.size === 2) {
        // Segundo dedo: pasa de órbita a pinch-zoom y cancela la selección por toque.
        const [first, second] = [...activePointers.values()]
        pinch = { startDistance: Math.hypot(first.x - second.x, first.y - second.y), startZoom: camera.targetZoom }
        drag = null
      } else if (activePointers.size === 1) {
        drag = { x: event.clientX, y: event.clientY, distance: 0, pointerId: event.pointerId }
      }
      shell.classList.add("is-hcu-3d-dragging")
    }
    const onPointerMove = (event: PointerEvent) => {
      if (activePointers.has(event.pointerId)) activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pinch && activePointers.size >= 2) {
        const [first, second] = [...activePointers.values()]
        camera.targetZoom = pinchZoomTarget(pinch.startZoom, pinch.startDistance, Math.hypot(first.x - second.x, first.y - second.y))
        requestRender()
        return
      }
      if (drag && drag.pointerId === event.pointerId) {
        const dx = event.clientX - drag.x
        const dy = event.clientY - drag.y
        camera.targetRy += dx * 0.005
        camera.targetRx = clamp(camera.targetRx + dy * 0.005, -1.25, 1.25)
        drag.distance += Math.abs(dx) + Math.abs(dy)
        drag.x = event.clientX
        drag.y = event.clientY
        requestRender()
        return
      }
      const point = pointFromEvent(event)
      const satHit = screenSatellites.find((item) => Math.hypot(item.x - point.x, item.y - point.y) <= Math.max(12, item.r + 6))
      const userHit = Math.hypot(point.x - width / 2, point.y - height / 2) <= 36 * Math.max(0.75, Math.min(width / 1000, height / 600)) * camera.zoom * 0.8 + 6
      const nextShell: ShellSatellite | "user" | null = satHit ? satHit.satellite : userHit ? "user" : null
      if (hoverShellRef.current !== nextShell) {
        hoverShellRef.current = nextShell
        requestRender()
      }
      const selection = nextShell ? null : pick(point)
      const hoverId = selection?.id ?? null
      if (hoverIdRef.current !== hoverId) {
        hoverIdRef.current = hoverId
        requestRender()
      }
      // El cursor se decide una sola vez: antes, el segundo bloque pisaba el
      // cursor "help" de los satélites con "grab" en el mismo movimiento.
      const nextCursor = nextShell ? "help" : hoverId ? "pointer" : "grab"
      if (canvas.style.cursor !== nextCursor) canvas.style.cursor = nextCursor
    }
    const onPointerLeave = () => {
      if (drag || pinch) return
      if (hoverIdRef.current !== null || hoverShellRef.current !== null) {
        hoverIdRef.current = null
        hoverShellRef.current = null
        canvas.style.cursor = "grab"
        requestRender()
      }
    }
    const onPointerUp = (event: PointerEvent) => {
      activePointers.delete(event.pointerId)
      if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
      if (pinch) {
        if (activePointers.size < 2) pinch = null
        drag = null
        if (!activePointers.size) shell.classList.remove("is-hcu-3d-dragging")
        requestRender()
        return
      }
      shell.classList.remove("is-hcu-3d-dragging")
      if (!drag || drag.pointerId !== event.pointerId) return
      const wasDragged = drag.distance > 7
      drag = null
      if (!wasDragged) propsRef.current.onSelect(pick(pointFromEvent(event)))
      requestRender()
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      camera.targetZoom = clampHcuZoom(camera.targetZoom * (event.deltaY < 0 ? 1.09 : 0.92))
      requestRender()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") { camera.targetRy -= 0.12; event.preventDefault() }
      else if (event.key === "ArrowRight") { camera.targetRy += 0.12; event.preventDefault() }
      else if (event.key === "ArrowUp") { camera.targetRx = clamp(camera.targetRx - 0.10, -1.25, 1.25); event.preventDefault() }
      else if (event.key === "ArrowDown") { camera.targetRx = clamp(camera.targetRx + 0.10, -1.25, 1.25); event.preventDefault() }
      else if (event.key === "+" || event.key === "=") { camera.targetZoom = clampHcuZoom(camera.targetZoom * 1.12); event.preventDefault() }
      else if (event.key === "-" || event.key === "_") { camera.targetZoom = clampHcuZoom(camera.targetZoom * 0.89); event.preventDefault() }
      else if (event.key === "PageDown" || event.key === "PageUp") {
        const current = propsRef.current
        const nextId = cycleVisibleAtomId(current.visibleAtomIds, current.selection?.kind === "atom" ? current.selection.id : null, event.key === "PageDown" ? 1 : -1)
        if (nextId) current.onSelect({ kind: "atom", id: nextId })
        event.preventDefault()
      }
      else if (event.key === "Escape") { propsRef.current.onSelect(null); event.preventDefault() }
      requestRender()
    }
    const onVisibilityChange = () => {
      pageVisible = document.visibilityState !== "hidden"
      if (pageVisible) requestRender()
    }
    const onWindowResize = () => {
      resize()
      requestRender()
    }
    const resizeObserver = "ResizeObserver" in window ? new ResizeObserver(() => { resize(); requestRender() }) : null
    resizeObserver?.observe(stage)
    window.addEventListener("resize", onWindowResize)
    document.addEventListener("visibilitychange", onVisibilityChange)
    if ("IntersectionObserver" in window) {
      intersectionObserver = new IntersectionObserver((entries) => {
        inViewport = Boolean(entries[0]?.isIntersecting)
        if (inViewport) requestRender()
      }, { threshold: 0.02 })
      intersectionObserver.observe(stage)
      shell.dataset.hcuObserver = "attached"
    }
    canvas.addEventListener("pointerdown", onPointerDown)
    canvas.addEventListener("pointermove", onPointerMove)
    canvas.addEventListener("pointerup", onPointerUp)
    canvas.addEventListener("pointercancel", onPointerUp)
    canvas.addEventListener("pointerleave", onPointerLeave)
    canvas.addEventListener("wheel", onWheel, { passive: false })
    canvas.addEventListener("keydown", onKeyDown)

    resize()
    // Un solo fotograma estático inicial; sin autoplay de movimiento.
    requestRender()

    return () => {
      disposed = true
      if (frameId !== null) window.cancelAnimationFrame(frameId)
      resizeObserver?.disconnect()
      intersectionObserver?.disconnect()
      window.removeEventListener("resize", onWindowResize)
      document.removeEventListener("visibilitychange", onVisibilityChange)
      canvas.removeEventListener("pointerdown", onPointerDown)
      canvas.removeEventListener("pointermove", onPointerMove)
      canvas.removeEventListener("pointerup", onPointerUp)
      canvas.removeEventListener("pointercancel", onPointerUp)
      canvas.removeEventListener("pointerleave", onPointerLeave)
      canvas.removeEventListener("wheel", onWheel)
      canvas.removeEventListener("keydown", onKeyDown)
      requestRenderRef.current = null
      delete shell.dataset.hcuObserver
    }
  }, [])

  useEffect(() => {
    const syncFullscreenState = () => setImmersive(Boolean(shellRef.current && document.fullscreenElement === shellRef.current))
    document.addEventListener("fullscreenchange", syncFullscreenState)
    return () => document.removeEventListener("fullscreenchange", syncFullscreenState)
  }, [])

  async function toggleImmersive() {
    const shell = shellRef.current
    if (immersive) {
      if (document.fullscreenElement === shell && document.exitFullscreen) {
        try { await document.exitFullscreen() } catch { setImmersive(false) }
      } else {
        setImmersive(false)
      }
      return
    }
    if (shell?.requestFullscreen) {
      try {
        await shell.requestFullscreen()
        setImmersive(true)
        return
      } catch {
        // Fullscreen can be denied by browser policy; retain the expanded in-page fallback.
      }
    }
    setImmersive(true)
  }

  function toggleLayer(name: keyof typeof layers) {
    setLayers((current) => ({ ...current, [name]: !current[name] }))
    requestAnimationFrame(() => requestRenderRef.current?.())
  }
  function setMotion(next: boolean) {
    playingRef.current = next
    setPlaying(next)
    requestRenderRef.current?.()
  }
  function toggleNarration() {
    if (!speechAvailable) return
    if (speaking) {
      window.speechSynthesis.cancel()
      speechRef.current = null
      setSpeaking(false)
      return
    }

    const current = propsRef.current
    const selected = current.selection
    let narration = current.locale === "en"
      ? `H C U knowledge field. ${current.graph.domains.length} domains, ${current.graph.atoms.length} atoms, and ${current.graph.edges.length} declared relationships.`
      : `Campo de conocimiento H C U. ${current.graph.domains.length} dominios, ${current.graph.atoms.length} átomos y ${current.graph.edges.length} relaciones declaradas.`

    if (selected?.kind === "domain") {
      const domain = current.graph.domains.find((item) => item.id === selected.id)
      if (domain) narration = `${localized(domain.nameEs, domain.nameEn, current.locale)}. ${localized(domain.descriptionEs, domain.descriptionEn, current.locale)}`
    } else if (selected?.kind === "atom") {
      const atom = current.graph.atoms.find((item) => item.id === selected.id)
      if (atom) narration = `${localized(atom.nameEs, atom.nameEn, current.locale)}. ${localized(atom.descriptionEs, atom.descriptionEn, current.locale)}${atom.isProvisional ? (current.locale === "en" ? " Provisional record." : " Registro provisional.") : ""}${atom.isQuarantined ? (current.locale === "en" ? " Quarantined." : " En cuarentena.") : ""}`
    } else if (selected?.kind === "edge") {
      const edge = current.graph.edges.find((item) => item.id === selected.id)
      if (edge) narration = `${edge.sourceTitle ?? (current.locale === "en" ? "Declared relationship" : "Relación declarada")}. ${edge.evidenceStatus}. ${edge.sourceUrl ? (current.locale === "en" ? "Source link declared." : "Incluye una fuente declarada.") : (current.locale === "en" ? "No source URL declared." : "Sin URL de fuente declarada.")}`
    }

    const utterance = new SpeechSynthesisUtterance(narration)
    utterance.lang = current.locale === "en" ? "en-US" : "es-MX"
    utterance.onend = () => setSpeaking(false)
    utterance.onerror = () => setSpeaking(false)
    speechRef.current = utterance
    setSpeaking(true)
    window.speechSynthesis.speak(utterance)
  }
  function zoomBy(factor: number) {
    const camera = cameraRef.current
    camera.targetZoom = clampHcuZoom(camera.targetZoom * factor)
    requestRenderRef.current?.()
  }
  function resetCamera() {
    Object.assign(cameraRef.current, INITIAL_CAMERA)
    focusDomainRef.current = ""
    propsRef.current.onSelect(null)
    requestRenderRef.current?.()
  }
  const atomById = useMemo(() => new Map(graph.atoms.map((atom) => [atom.id, atom])), [graph.atoms])
  const sourceCoverage = graph.edges.length
    ? Math.round((graph.edges.filter((edge) => Boolean(edge.sourceUrl && /^https?:\/\//i.test(edge.sourceUrl))).length / graph.edges.length) * 100)
    : null

  return <div className={"hcu-3d-shell" + (immersive ? " is-immersive" : "")} ref={shellRef}>
    <header className="hcu-3d-header">
      <div>
        <p className="hcu-3d-eyebrow">TAMV / HCU · {english ? "SPATIAL OBSERVATORY" : "OBSERVATORIO ESPACIAL"}</p>
        <h3>{english ? "Living knowledge field" : "Campo vivo de conocimiento"}</h3>
        <p>{english ? "Perspective-projected orbit system · live graph snapshot" : "Sistema orbital con proyección en perspectiva · instantánea del grafo"}</p>
      </div>
      <div className="hcu-3d-readout">
        <span className={"hcu-3d-status-dot" + (playing ? " is-running" : "")} />
        <div><b>{playing ? (english ? "FIELD IN MOTION" : "CAMPO EN MOVIMIENTO") : (english ? "FIELD PAUSED" : "CAMPO EN PAUSA")}</b><small>{english ? "Presentation dynamics · non-causal" : "Dinámica de presentación · no causal"}</small></div>
      </div>
    </header>

    <div className="hcu-3d-stage" ref={stageRef}>
      <canvas
        ref={canvasRef}
        className="hcu-3d-canvas"
        role="img"
        tabIndex={0}
        aria-label={english
          ? "Interactive 3D HCU knowledge field. Drag to orbit, use the wheel or a two-finger pinch to zoom, arrows to rotate, Page Up and Page Down to cycle visible nodes, and select a domain, atom or relationship to inspect it. The record index below offers the same records without the canvas."
          : "Campo de conocimiento HCU tridimensional e interactivo. Arrastra para orbitar, usa la rueda o el pellizco de dos dedos para acercar, las flechas para rotar, Re Pág y Av Pág para recorrer los nodos visibles, y selecciona un dominio, átomo o relación para inspeccionarlo. El índice de registros siguiente ofrece los mismos registros sin usar el lienzo."}
      />
      <div className="hcu-3d-corner hcu-3d-corner--tl" aria-hidden="true">
        <span>{english ? "ORBITAL FIELD" : "CAMPO ORBITAL"}</span>
        <strong>{String(graph.domains.length).padStart(2, "0")} <i>{english ? "DOMAINS" : "DOMINIOS"}</i></strong>
        <strong>{String(graph.atoms.length).padStart(2, "0")} <i>{english ? "ATOMS" : "ÁTOMOS"}</i></strong>
        <strong>{String(graph.edges.length).padStart(2, "0")} <i>{english ? "HYPEREDGES" : "HIPERARISTAS"}</i></strong>
      </div>
      <div className="hcu-3d-corner hcu-3d-corner--tr">
        <span>{english ? "DECLARED SOURCE URL" : "URL DE FUENTE DECLARADA"}</span>
        <strong>{sourceCoverage === null ? "—" : sourceCoverage + "%"}</strong>
        <small>{english ? "of relationships · provenance pointer, not validation" : "de relaciones · referencia de procedencia, no validación"}</small>
      </div>
      <div className="hcu-3d-selection-chip" data-hcu-3d-selection aria-live="polite">
        {selection ? (english ? "Selection active" : "Selección activa") : (english ? "Select a node to inspect its record" : "Selecciona un nodo para abrir su registro")}
      </div>
      <div className="hcu-3d-legend">
        <span><i className="is-domain" />{english ? "Domain" : "Dominio"}</span>
        <span><i className="is-high-risk" />{english ? "Declared risk ≥ 65" : "Riesgo declarado ≥ 65"}</span>
        <span><i className="is-quarantined" />{english ? "Quarantined" : "En cuarentena"}</span>
        <span><i className="is-flow" />{english ? "Positive sign" : "Signo positivo"}</span>
        <span><i className="is-negative" />{english ? "Negative / hypothesis" : "Negativo / hipótesis"}</span>
        <span><i className="is-governance" />{english ? "Governance ring" : "Anillo de gobernanza"}</span>
        <span><i className="is-isabella" />{english ? "Isabella ring" : "Anillo de Isabella"}</span>
      </div>
      <ol className="hcu-3d-flowkey" aria-label={english ? "How information reaches the user" : "Cómo llega la información al usuario"}>
        <li><b>1</b> {english ? "A federation emits information" : "Una federación emite información"}</li>
        <li><b>2</b> {english ? "Governance applies policies, consents, audit and quarantine" : "Gobernanza aplica políticas, consentimientos, auditoría y cuarentena"}</li>
        <li><b>3</b> {english ? "Isabella filters, checks provenance and summarizes" : "Isabella filtra, contrasta procedencia y resume"}</li>
        <li><b>4</b> {english ? "The user receives only what passed" : "El usuario recibe solo lo que pasó"}</li>
        <li className="hcu-3d-flowkey-note">{english ? "Conceptual model of the flow, not live traffic." : "Modelo conceptual del flujo, no tráfico en vivo."}</li>
      </ol>
      <p className="hcu-3d-instructions">{english ? "Drag · orbit 3D | Wheel / pinch / + − · zoom | Arrow keys · rotate | PgUp/PgDn · cycle nodes | Select · inspect" : "Arrastra · orbita 3D | Rueda / pellizco / + − · zoom | Flechas · rota | Re/Av Pág · recorre nodos | Selecciona · inspecciona"}</p>
    </div>

    <div className="hcu-3d-control-deck">
      <div className="hcu-3d-layer-controls" role="group" aria-label={english ? "3D field layers" : "Capas del campo 3D"}>
        <button type="button" className={layers.orbits ? "is-active" : ""} aria-pressed={layers.orbits} onClick={() => toggleLayer("orbits")}>{english ? "Orbit rails" : "Órbitas"}</button>
        <button type="button" className={layers.flows ? "is-active" : ""} aria-pressed={layers.flows} onClick={() => toggleLayer("flows")}>{english ? "Flows" : "Flujos"}</button>
        <button type="button" className={layers.density ? "is-active" : ""} aria-pressed={layers.density} onClick={() => toggleLayer("density")}>{english ? "Density" : "Densidad"}</button>
        <button type="button" className={layers.risk ? "is-active" : ""} aria-pressed={layers.risk} onClick={() => toggleLayer("risk")}>{english ? "Risk halo" : "Halo de riesgo"}</button>
        <button type="button" className={layers.evidence ? "is-active" : ""} aria-pressed={layers.evidence} onClick={() => toggleLayer("evidence")}>{english ? "Evidence state" : "Estado de evidencia"}</button>
        <button type="button" className={layers.shell ? "is-active" : ""} aria-pressed={layers.shell} onClick={() => toggleLayer("shell")}>{english ? "Governance + Isabella rings" : "Anillos Gobernanza + Isabella"}</button>
        {pulse && <button type="button" className={layers.pulse ? "is-active" : ""} aria-pressed={layers.pulse} onClick={() => toggleLayer("pulse")}>{english ? "TAMV pulse" : "Pulso TAMV"}</button>}
        <button type="button" className={layers.routes ? "is-active" : ""} aria-pressed={layers.routes} onClick={() => toggleLayer("routes")}>{english ? "Data routes to user" : "Rutas de datos al usuario"}</button>
      </div>
      <div className="hcu-3d-camera-controls" role="group" aria-label={english ? "Camera controls" : "Controles de cámara"}>
        <button type="button" aria-pressed={playing} onClick={() => setMotion(!playing)}>{playing ? (english ? "Pause field" : "Pausar campo") : (english ? "Start motion" : "Iniciar movimiento")}</button>
        <button type="button" aria-pressed={speaking} disabled={!speechAvailable} onClick={toggleNarration} title={!speechAvailable ? (english ? "Speech synthesis is not available in this browser" : "Este navegador no ofrece síntesis de voz") : undefined}>{speaking ? (english ? "Stop narration" : "Detener narración") : (english ? "Listen to description" : "Escuchar descripción")}</button>
        <button type="button" aria-pressed={showLabels} onClick={() => { setShowLabels((value) => !value); requestRenderRef.current?.() }}>{showLabels ? (english ? "Hide labels" : "Ocultar etiquetas") : (english ? "Show labels" : "Mostrar etiquetas")}</button>
        <button type="button" onClick={() => zoomBy(0.88)} aria-label={english ? "Zoom out" : "Alejar"}>−</button>
        <button type="button" onClick={() => zoomBy(1.14)} aria-label={english ? "Zoom in" : "Acercar"}>＋</button>
        <button type="button" onClick={resetCamera}>{english ? "Reset camera" : "Centrar campo"}</button>
        <button type="button" className={immersive ? "is-active" : ""} aria-pressed={immersive} onClick={toggleImmersive}>{immersive ? (english ? "Exit immersive" : "Salir de inmersión") : (english ? "Immersive view" : "Vista inmersiva")}</button>
      </div>
    </div>
    <details className="hcu-3d-record-index">
      <summary>{english ? `Browse records without the canvas · ${graph.domains.length} domains · ${graph.atoms.length} atoms · ${graph.edges.length} relationships` : `Explorar registros sin usar el lienzo · ${graph.domains.length} dominios · ${graph.atoms.length} átomos · ${graph.edges.length} relaciones`}</summary>
      <div className="hcu-3d-record-index-content">
        <p>{english ? "Choose a record to focus it in the 3D field. This index exposes the same records to keyboard and assistive-technology users." : "Elige un registro para enfocarlo en el campo 3D. Este índice ofrece los mismos registros a quienes navegan con teclado o tecnologías de asistencia."}</p>
        <div className="hcu-3d-record-groups">
          {graph.domains.map((domain) => {
            const domainName = localized(domain.nameEs, domain.nameEn, locale)
            const domainAtoms = graph.atoms.filter((atom) => atom.domainId === domain.id)
            return <section className="hcu-3d-record-group" key={domain.id} aria-labelledby={`hcu-record-domain-${domain.id}`}>
              <h4 id={`hcu-record-domain-${domain.id}`}>{domainName}</h4>
              <ul>
                <li><button type="button" aria-pressed={selection?.kind === "domain" && selection.id === domain.id} onClick={() => onNavigateRecord({ kind: "domain", id: domain.id })}>{english ? "Focus domain" : "Enfocar dominio"}: {domainName}</button></li>
                {domainAtoms.map((atom) => <li key={atom.id}><button type="button" aria-pressed={selection?.kind === "atom" && selection.id === atom.id} onClick={() => onNavigateRecord({ kind: "atom", id: atom.id })}>{localized(atom.nameEs, atom.nameEn, locale)}{atom.isQuarantined ? ` · ${english ? "quarantined" : "en cuarentena"}` : atom.isProvisional ? ` · ${english ? "provisional" : "provisional"}` : ""}</button></li>)}
              </ul>
            </section>
          })}
        </div>
        {graph.edges.length > 0 && <section className="hcu-3d-record-group hcu-3d-relation-index" aria-labelledby="hcu-record-relations-title">
          <h4 id="hcu-record-relations-title">{english ? "Declared relationships" : "Relaciones declaradas"}</h4>
          <ul>{graph.edges.map((edge) => {
            const source = edge.sourceAtomIds.map((id) => {
              const atom = atomById.get(id)
              return atom ? localized(atom.nameEs, atom.nameEn, locale) : id
            }).join(" + ")
            const target = edge.targetAtomIds.map((id) => {
              const atom = atomById.get(id)
              return atom ? localized(atom.nameEs, atom.nameEn, locale) : id
            }).join(" + ")
            return <li key={edge.id}><button type="button" aria-pressed={selection?.kind === "edge" && selection.id === edge.id} onClick={() => onNavigateRecord({ kind: "edge", id: edge.id })}>{source} {edge.sign > 0 ? "→" : "⊣"} {target} · {edge.evidenceStatus.toLowerCase().includes("hypoth") ? english ? "Hypothesis" : "Hipótesis" : edge.evidenceStatus}</button></li>
          })}</ul>
        </section>}
      </div>
    </details>
    <p className="hcu-3d-caveat">{english ? "Geometry, node size and animation are presentation encodings of declared records. They do not indicate physical distance, causal strength, independent verification or predicted outcomes." : "La geometría, el tamaño de los nodos y la animación son codificaciones visuales de registros declarados. No expresan distancia física, fuerza causal, verificación independiente ni resultados previstos."}</p>
  </div>
}
