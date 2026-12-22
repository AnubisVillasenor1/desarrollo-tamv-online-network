import { heatByNode, unitHash, type HcuAnchoredEvent } from "@/lib/hcu/activity"

/**
 * Dibujo de la capa de Pulso sobre el canvas 2D del campo HCU.
 *
 * Todo lo que se pinta deriva de eventos registrados y de la posición del cursor
 * de la línea de tiempo: halos de calor (actividad reciente), anillos y cometas
 * cuando el cursor pasa por un evento, marcadores orbitales por evento y la
 * baliza del proyecto con sus enlaces. Es presentación, no una medición.
 */

export type PulseNode = { sx: number; sy: number; screenRadius: number; color: string; perspective: number }

export type PulseLayerData = {
  enabled: boolean
  events: HcuAnchoredEvent[]
  cursorMs: number
  windowMs: number
  /** "" = sin proyecto seleccionado. */
  projectId: string
  /** Ids de nodo anclados a mano al proyecto. */
  manualAnchors: string[]
  mode: "tamv" | "project"
  /** Nombre visible de la baliza (proyecto elegido o «Mi trabajo»). */
  projectLabel?: string
}

export const PULSE_COLORS = { tamv: "#5ff3e0", project: "#ffb54d" } as const

function rgba(hex: string, alpha: number) {
  const value = hex.replace("#", "")
  const number = Number.parseInt(value.length === 3 ? value.split("").map((part) => part + part).join("") : value, 16)
  if (!Number.isFinite(number)) return `rgba(95,243,224,${alpha})`
  return `rgba(${(number >> 16) & 255},${(number >> 8) & 255},${number & 255},${alpha})`
}

function nodeFor(nodes: Map<string, PulseNode>, event: HcuAnchoredEvent): PulseNode | undefined {
  return (event.atomId ? nodes.get(event.atomId) : undefined) ?? (event.domainId ? nodes.get(event.domainId) : undefined)
}

function visibleInMode(event: HcuAnchoredEvent, data: PulseLayerData) {
  if (data.mode === "tamv") return event.source === "tamv"
  if (event.source === "project" && data.projectId && event.projectId && event.projectId !== data.projectId) return false
  return true
}

function dimmed(event: HcuAnchoredEvent, data: PulseLayerData) {
  return data.mode === "project" && event.source === "tamv"
}

function drawDiamond(ctx: CanvasRenderingContext2D, x: number, y: number, size: number) {
  ctx.beginPath()
  ctx.moveTo(x, y - size)
  ctx.lineTo(x + size, y)
  ctx.lineTo(x, y + size)
  ctx.lineTo(x - size, y)
  ctx.closePath()
}

function drawHexagon(ctx: CanvasRenderingContext2D, x: number, y: number, radius: number, rotation: number) {
  ctx.beginPath()
  for (let side = 0; side < 6; side += 1) {
    const angle = rotation + (side / 6) * Math.PI * 2
    const px = x + Math.cos(angle) * radius
    const py = y + Math.sin(angle) * radius
    if (side === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
}

export function drawPulseLayer(
  ctx: CanvasRenderingContext2D,
  nodes: Map<string, PulseNode>,
  data: PulseLayerData,
  frame: { tick: number; playing: boolean; width: number; height: number },
) {
  if (!data.enabled || data.events.length === 0) return
  const { tick, playing, width, height } = frame
  const motion = playing ? tick : 0
  const inScope = data.events.filter((event) => event.anchor !== "none" && visibleInMode(event, data))
  const heat = heatByNode(inScope.filter((event) => !dimmed(event, data)), data.cursorMs, { windowMs: data.windowMs })
  const faintHeat = heatByNode(inScope.filter((event) => dimmed(event, data)), data.cursorMs, { windowMs: data.windowMs })

  ctx.save()
  ctx.globalCompositeOperation = "lighter"

  // 1) Halos de calor: actividad registrada reciente, con decaimiento.
  const drawHeat = (map: typeof heat, strength: number) => {
    map.forEach((entry, key) => {
      const node = nodes.get(key)
      if (!node) return
      const projectShare = entry.heat > 0 ? entry.projectHeat / entry.heat : 0
      const color = projectShare > 0.5 ? PULSE_COLORS.project : PULSE_COLORS.tamv
      const reach = node.screenRadius * (2.8 + Math.min(4.5, entry.heat * 1.6)) * (1 + 0.04 * Math.sin(motion * 0.05 + node.sx))
      const gradient = ctx.createRadialGradient(node.sx, node.sy, node.screenRadius * 0.4, node.sx, node.sy, reach)
      gradient.addColorStop(0, rgba(color, Math.min(0.6, (0.16 + entry.heat * 0.14) * strength)))
      gradient.addColorStop(0.55, rgba(color, Math.min(0.2, (0.05 + entry.heat * 0.05) * strength)))
      gradient.addColorStop(1, rgba(color, 0))
      ctx.fillStyle = gradient
      ctx.beginPath()
      ctx.arc(node.sx, node.sy, reach, 0, Math.PI * 2)
      ctx.fill()
    })
  }
  drawHeat(faintHeat, 0.45)
  drawHeat(heat, 1)

  // 2) Anillos y cometas: se disparan cuando el cursor acaba de pasar por el evento.
  const pulseSpan = Math.max(36 * 3_600_000, data.windowMs * 0.07)
  for (const event of inScope) {
    const age = data.cursorMs - event.timeMs
    if (age < 0 || age > pulseSpan) continue
    const node = nodeFor(nodes, event)
    if (!node) continue
    const progress = age / pulseSpan
    const color = event.source === "project" ? PULSE_COLORS.project : PULSE_COLORS.tamv
    const strength = dimmed(event, data) ? 0.4 : 1
    const ringRadius = node.screenRadius * 1.5 + progress * node.screenRadius * 7.5
    ctx.strokeStyle = rgba(color, (1 - progress) * 0.7 * strength)
    ctx.lineWidth = 0.6 + (1 - progress) * 1.8
    ctx.beginPath()
    ctx.arc(node.sx, node.sy, ringRadius, 0, Math.PI * 2)
    ctx.stroke()

    const cometSpan = 0.45
    if (progress < cometSpan) {
      const t = progress / cometSpan
      const angle = unitHash(event.id) * Math.PI * 2
      const distance = (1 - t) * Math.min(220, Math.max(width, height) * 0.24)
      const hx = node.sx + Math.cos(angle) * distance
      const hy = node.sy + Math.sin(angle) * distance * 0.62
      const tx = node.sx + Math.cos(angle) * (distance + 54)
      const ty = node.sy + Math.sin(angle) * (distance + 54) * 0.62
      const trail = ctx.createLinearGradient(hx, hy, tx, ty)
      trail.addColorStop(0, rgba(color, 0.85 * strength))
      trail.addColorStop(1, rgba(color, 0))
      ctx.strokeStyle = trail
      ctx.lineWidth = 1.6
      ctx.lineCap = "round"
      ctx.beginPath()
      ctx.moveTo(hx, hy)
      ctx.lineTo(tx, ty)
      ctx.stroke()
      ctx.fillStyle = rgba("#ffffff", 0.9 * strength)
      ctx.beginPath()
      ctx.arc(hx, hy, 1.9, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  // 3) Marcadores orbitales: un rombo por evento reciente (máx. 5 por nodo).
  const perNode = new Map<string, HcuAnchoredEvent[]>()
  for (const event of inScope) {
    if (event.timeMs > data.cursorMs || event.timeMs < data.cursorMs - data.windowMs) continue
    const key = event.atomId || event.domainId
    const list = perNode.get(key) ?? []
    list.push(event)
    perNode.set(key, list)
  }
  perNode.forEach((list, key) => {
    const node = nodes.get(key)
    if (!node) return
    list.sort((left, right) => right.timeMs - left.timeMs)
    list.slice(0, 5).forEach((event, index) => {
      const color = event.source === "project" ? PULSE_COLORS.project : PULSE_COLORS.tamv
      const angle = unitHash(event.id) * Math.PI * 2 + motion * 0.012 * (index % 2 === 0 ? 1 : -1)
      const orbit = node.screenRadius * 2.1 + index * 3.6
      const x = node.sx + Math.cos(angle) * orbit
      const y = node.sy + Math.sin(angle) * orbit * 0.62
      const size = Math.max(1.8, 2.7 * node.perspective)
      ctx.fillStyle = rgba(color, dimmed(event, data) ? 0.4 : 0.92)
      drawDiamond(ctx, x, y, size)
      ctx.fill()
      if (event.source === "project") {
        ctx.strokeStyle = rgba("#ffffff", 0.55)
        ctx.lineWidth = 0.6
        drawDiamond(ctx, x, y, size + 1.2)
        ctx.stroke()
      }
    })
  })

  // 4) Baliza del proyecto y enlaces a sus nodos anclados.
  if (data.mode === "project") {
    const anchors = new Set<string>(data.manualAnchors.filter((id) => nodes.has(id)))
    for (const event of inScope) {
      if (event.source !== "project" || event.timeMs > data.cursorMs) continue
      if (data.projectId && event.projectId !== data.projectId) continue
      const key = event.atomId || event.domainId
      if (key && nodes.has(key)) anchors.add(key)
    }
    const points = [...anchors].map((id) => nodes.get(id)).filter((node): node is PulseNode => Boolean(node))
    if (points.length > 0) {
      const cx = points.reduce((sum, node) => sum + node.sx, 0) / points.length
      const cy = points.reduce((sum, node) => sum + node.sy, 0) / points.length
      const bx = Math.min(width - 40, Math.max(40, cx))
      const by = Math.min(height - 70, Math.max(46, cy - 78))
      points.forEach((node, index) => {
        const bend = (index % 2 === 0 ? 1 : -1) * 26
        const mx = (bx + node.sx) / 2 + bend
        const my = (by + node.sy) / 2 - Math.abs(bend)
        ctx.save()
        ctx.setLineDash([5, 7])
        ctx.lineDashOffset = -motion * 0.35
        ctx.strokeStyle = rgba(PULSE_COLORS.project, 0.5)
        ctx.lineWidth = 1.1
        ctx.beginPath()
        ctx.moveTo(bx, by)
        ctx.quadraticCurveTo(mx, my, node.sx, node.sy)
        ctx.stroke()
        ctx.restore()
        ctx.strokeStyle = rgba(PULSE_COLORS.project, 0.55)
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.arc(node.sx, node.sy, node.screenRadius * 1.9 + 2, 0, Math.PI * 2)
        ctx.stroke()
      })
      const glow = ctx.createRadialGradient(bx, by, 0, bx, by, 42)
      glow.addColorStop(0, rgba(PULSE_COLORS.project, 0.5))
      glow.addColorStop(1, rgba(PULSE_COLORS.project, 0))
      ctx.fillStyle = glow
      ctx.beginPath()
      ctx.arc(bx, by, 42, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = rgba(PULSE_COLORS.project, 0.95)
      ctx.lineWidth = 1.6
      drawHexagon(ctx, bx, by, 13, motion * 0.01)
      ctx.stroke()
      ctx.strokeStyle = rgba("#ffffff", 0.7)
      ctx.lineWidth = 0.8
      drawHexagon(ctx, bx, by, 7, -motion * 0.016)
      ctx.stroke()

      // Etiqueta de la baliza: texto normal (sin "lighter") para que sea legible.
      ctx.globalCompositeOperation = "source-over"
      const label = (data.projectLabel || "MI TRABAJO").slice(0, 34)
      ctx.font = '600 11px "IBM Plex Mono", ui-monospace, monospace'
      ctx.textAlign = "center"
      ctx.textBaseline = "middle"
      const textWidth = ctx.measureText(label).width
      const pillW = textWidth + 22
      const pillX = Math.min(width - pillW / 2 - 8, Math.max(pillW / 2 + 8, bx))
      const pillY = by - 28
      ctx.fillStyle = "rgba(6, 14, 24, 0.82)"
      ctx.strokeStyle = rgba(PULSE_COLORS.project, 0.7)
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.roundRect(pillX - pillW / 2, pillY - 11, pillW, 22, 11)
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = "#ffe2b3"
      ctx.fillText(label, pillX, pillY + 0.5)
    }
  }

  ctx.restore()
}