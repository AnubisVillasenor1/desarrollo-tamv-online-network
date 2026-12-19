"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { Locale } from "@/lib/i18n"
import {
  buildKnowledgeGraph3DLayout,
  clampGraph3DZoom,
  cycleGraph3DNodeId,
  pickGraph3DNode,
  projectGraph3DPoint,
  type Graph3DCamera,
  type Graph3DNode,
  type Graph3DScreenNode,
  type KnowledgeGraphNode,
  type KnowledgeGraphRelation,
} from "@/lib/knowledge/graph-3d"

const INITIAL_CAMERA: Graph3DCamera = { rx: -0.28, ry: 0.52, zoom: 1 }
type CameraState = Graph3DCamera & { targetRx: number; targetRy: number; targetZoom: number }
const TYPE_LABELS: Record<string, { es: string; en: string }> = {
  "tamv:Claim": { es: "Afirmaciones", en: "Claims" },
  "tamv:BibliographicRecord": { es: "Bibliografía", en: "Bibliography" },
  "tamv:RepositoryRecord": { es: "Repositorios", en: "Repositories" },
  "tamv:ExternalDiscoveryRecord": { es: "Fuentes descubiertas", en: "Discovered sources" },
  "tamv:HcuModel": { es: "Modelos HCU", en: "HCU models" },
  "tamv:HcuAtom": { es: "Átomos HCU", en: "HCU atoms" },
  "tamv:InternalSource": { es: "Fuentes internas", en: "Internal sources" },
  "tamv:ExternalReference": { es: "Referencias externas", en: "External references" },
}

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
function typeLabel(type: string, english: boolean) {
  return TYPE_LABELS[type]?.[english ? "en" : "es"] ?? type.replace("tamv:", "").replace(/([a-z])([A-Z])/g, "$1 $2")
}
function isHypothesisEdge(predicate: string) {
  return predicate.endsWith("hasSourceAtom") || predicate.endsWith("hasTargetAtom")
}

type ScreenNode = Graph3DScreenNode & { node: Graph3DNode; perspective: number }

export function KnowledgeGraph3D({
  nodes,
  relations,
  selectedId,
  onSelect,
  locale = "es",
  compact = false,
  height,
}: {
  nodes: KnowledgeGraphNode[]
  relations: KnowledgeGraphRelation[]
  selectedId: string
  onSelect: (id: string) => void
  locale?: Locale
  compact?: boolean
  height?: number
}) {
  const english = locale === "en"
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const layout = useMemo(() => buildKnowledgeGraph3DLayout(nodes, relations), [nodes, relations])
  const layoutRef = useRef(layout)
  const propsRef = useRef({ selectedId, onSelect, locale })
  layoutRef.current = layout
  propsRef.current = { selectedId, onSelect, locale }

  const [playing, setPlaying] = useState(false)
  const [showLabels, setShowLabels] = useState(false)
  const playingRef = useRef(false)
  const labelsRef = useRef(false)
  const cameraRef = useRef<CameraState>({ ...INITIAL_CAMERA, targetRx: INITIAL_CAMERA.rx, targetRy: INITIAL_CAMERA.ry, targetZoom: INITIAL_CAMERA.zoom })
  const requestRenderRef = useRef<(() => void) | null>(null)
  const hoverIdRef = useRef<string | null>(null)
  playingRef.current = playing
  labelsRef.current = showLabels

  useEffect(() => {
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)")
    const sync = () => {
      if (preference.matches && playingRef.current) {
        playingRef.current = false
        setPlaying(false)
        requestRenderRef.current?.()
      }
    }
    preference.addEventListener("change", sync)
    return () => preference.removeEventListener("change", sync)
  }, [])

  useEffect(() => {
    const world = layoutRef.current
    const camera = cameraRef.current
    if (!selectedId) {
      camera.targetZoom = 1
      requestRenderRef.current?.()
      return
    }
    const node = world.nodes.find((item) => item.id === selectedId)
    if (node) {
      camera.targetRy = -Math.atan2(node.x, node.z) + 0.34
      camera.targetRx = clamp(-node.y / 380, -0.85, 0.85)
      camera.targetZoom = 1.12
    }
    requestRenderRef.current?.()
  }, [selectedId, layout])

  useEffect(() => {
    requestRenderRef.current?.()
  }, [layout, locale])

  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const context = canvas.getContext("2d", { alpha: false, desynchronized: true })
    if (!context) return
    const ctx: CanvasRenderingContext2D = context

    let width = 0
    let heightPx = 0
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
    let screenNodes: ScreenNode[] = []
    let stars: Array<{ x: number; y: number; radius: number; alpha: number; speed: number }> = []
    const camera = cameraRef.current

    const resize = () => {
      const rect = stage.getBoundingClientRect()
      width = Math.max(1, rect.width)
      heightPx = Math.max(1, rect.height)
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.round(width * dpr)
      canvas.height = Math.round(heightPx * dpr)
      canvas.style.width = width + "px"
      canvas.style.height = heightPx + "px"
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const count = Math.min(150, Math.max(36, Math.round((width * heightPx) / 7000)))
      stars = Array.from({ length: count }, (_, index) => {
        const seed = index + 1
        const x = (Math.sin(seed * 127.1) * 43758.5453) % 1
        const y = (Math.sin(seed * 311.7) * 24634.6345) % 1
        return {
          x: Math.abs(x) * width,
          y: Math.abs(y) * heightPx,
          radius: 0.25 + (seed % 5) * 0.15,
          alpha: 0.1 + (seed % 7) * 0.03,
          speed: 0.07 + (seed % 6) * 0.02,
        }
      })
    }

    const project = (x: number, y: number, z: number, radius = 0) =>
      projectGraph3DPoint(x, y, z, camera, { width, height: heightPx }, radius)

    const requestRender = () => {
      if (disposed || frameId !== null || !pageVisible || !inViewport) return
      frameId = window.requestAnimationFrame(render)
    }
    requestRenderRef.current = requestRender

    const drawBackdrop = () => {
      ctx.fillStyle = "#030914"
      ctx.fillRect(0, 0, width, heightPx)
      const glow = ctx.createRadialGradient(width * 0.5, heightPx * 0.48, 4, width * 0.5, heightPx * 0.48, Math.max(width, heightPx) * 0.78)
      glow.addColorStop(0, "#102a40")
      glow.addColorStop(0.4, "#081a2a")
      glow.addColorStop(0.8, "#050d18")
      glow.addColorStop(1, "#02060d")
      ctx.fillStyle = glow
      ctx.fillRect(0, 0, width, heightPx)
      ctx.save()
      ctx.lineWidth = 0.6
      ctx.strokeStyle = "rgba(116,166,192,0.07)"
      for (let x = -width; x < width * 2; x += 46) {
        ctx.beginPath()
        ctx.moveTo(width / 2 + (x - width / 2) * 0.2, heightPx * 0.16)
        ctx.lineTo(width / 2 + (x - width / 2) * 1.16, heightPx * 0.94)
        ctx.stroke()
      }
      for (let i = 0; i < 8; i += 1) {
        const y = heightPx * (0.22 + i * 0.09)
        ctx.beginPath()
        ctx.ellipse(width / 2, heightPx * 0.47, width * (0.12 + i * 0.06), (y - heightPx * 0.06) * 0.34, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
      stars.forEach((star) => {
        if (playingRef.current) {
          star.y -= star.speed
          if (star.y < 0) star.y = heightPx
        }
        const alpha = star.alpha * (playingRef.current ? 0.6 + 0.4 * Math.sin(tick * 0.018 + star.x * 0.013) : 1)
        ctx.fillStyle = "rgba(205,234,247," + alpha + ")"
        ctx.beginPath()
        ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2)
        ctx.fill()
      })
      ctx.restore()
    }

    const drawScene = () => {
      const current = propsRef.current
      const world = layoutRef.current
      const selected = current.selectedId
      const hovered = hoverIdRef.current
      const positions = new Map<string, { x: number; y: number; z: number }>()
      world.nodes.forEach((node) => {
        const center = world.clusters[node.clusterIndex]?.center ?? { x: 0, y: 0, z: 0 }
        if (playingRef.current) {
          const angle = node.angle + tick * 0.0016 * node.wobble
          positions.set(node.id, {
            x: center.x + Math.cos(angle) * node.orbit,
            y: center.y + Math.sin(angle * 1.3) * node.orbit * 0.55,
            z: center.z + Math.sin(angle) * node.orbit,
          })
        } else {
          positions.set(node.id, { x: node.x, y: node.y, z: node.z })
        }
      })

      screenNodes = world.nodes.map((node) => {
        const position = positions.get(node.id) ?? { x: node.x, y: node.y, z: node.z }
        const point = project(position.x, position.y, position.z, node.radius)
        return { id: node.id, node, sx: point.x, sy: point.y, depth: point.depth, perspective: point.perspective, screenRadius: point.radius }
      })
      const screenById = new Map(screenNodes.map((item) => [item.id, item]))

      drawBackdrop()

      world.clusters.forEach((cluster) => {
        const point = project(cluster.center.x, cluster.center.y, cluster.center.z)
        const reach = Math.max(24, 118 * point.perspective * camera.zoom)
        const halo = ctx.createRadialGradient(point.x, point.y, 0, point.x, point.y, reach)
        halo.addColorStop(0, rgba(cluster.color, 0.16))
        halo.addColorStop(0.5, rgba(cluster.color, 0.06))
        halo.addColorStop(1, rgba(cluster.color, 0))
        ctx.fillStyle = halo
        ctx.beginPath()
        ctx.arc(point.x, point.y, reach, 0, Math.PI * 2)
        ctx.fill()
      })

      world.edges.forEach((edge, index) => {
        const source = screenById.get(edge.source)
        const target = screenById.get(edge.target)
        if (!source || !target) return
        const dx = target.sx - source.sx
        const dy = target.sy - source.sy
        const length = Math.max(1, Math.hypot(dx, dy))
        const bend = (index % 2 === 0 ? 1 : -1) * (14 + (index % 4) * 7)
        const control = { x: (source.sx + target.sx) / 2 - (dy / length) * bend, y: (source.sy + target.sy) / 2 + (dx / length) * bend }
        const active = selected === edge.source || selected === edge.target
        const hot = hovered === edge.source || hovered === edge.target
        const alpha = active ? 0.82 : hot ? 0.58 : 0.15
        const color = source.node.color
        ctx.save()
        ctx.strokeStyle = rgba(color, alpha)
        ctx.lineWidth = active ? 1.9 : 0.85
        ctx.setLineDash(isHypothesisEdge(edge.predicate) ? [4, 5] : [])
        ctx.beginPath()
        ctx.moveTo(source.sx, source.sy)
        ctx.quadraticCurveTo(control.x, control.y, target.sx, target.sy)
        ctx.stroke()
        ctx.setLineDash([])
        if (playingRef.current && (active || hot || index % 3 === 0)) {
          const head = (tick * 0.0032 + index * 0.173) % 1
          ctx.globalCompositeOperation = "lighter"
          for (let trail = 0; trail < 5; trail += 1) {
            const t = head - trail * 0.02
            if (t < 0) break
            const px = (1 - t) * (1 - t) * source.sx + 2 * (1 - t) * t * control.x + t * t * target.sx
            const py = (1 - t) * (1 - t) * source.sy + 2 * (1 - t) * t * control.y + t * t * target.sy
            ctx.fillStyle = rgba(color, (active ? 0.7 : 0.4) * (1 - trail / 5))
            ctx.beginPath()
            ctx.arc(px, py, 2.2 - trail * 0.3, 0, Math.PI * 2)
            ctx.fill()
          }
        }
        ctx.restore()
      })

      const ordered = [...screenNodes].sort((a, b) => b.depth - a.depth)
      ordered.forEach((item) => {
        const node = item.node
        const isSelected = selected === node.id
        const isHovered = hovered === node.id
        const fog = Math.max(0.45, Math.min(1, 0.58 + 0.42 * item.perspective))
        const radius = item.screenRadius
        ctx.save()
        ctx.globalAlpha = fog
        const glowRadius = radius * (isSelected ? 5.4 : isHovered ? 4.6 : 3.6)
        const glow = ctx.createRadialGradient(item.sx, item.sy, 0, item.sx, item.sy, glowRadius)
        glow.addColorStop(0, rgba(node.color, isSelected ? 0.82 : 0.46))
        glow.addColorStop(0.28, rgba(node.color, isSelected ? 0.32 : 0.18))
        glow.addColorStop(1, rgba(node.color, 0))
        ctx.fillStyle = glow
        ctx.beginPath()
        ctx.arc(item.sx, item.sy, glowRadius, 0, Math.PI * 2)
        ctx.fill()

        const core = ctx.createRadialGradient(item.sx - radius * 0.34, item.sy - radius * 0.4, 0, item.sx, item.sy, radius)
        core.addColorStop(0, "#f6ffff")
        core.addColorStop(0.3, node.color)
        core.addColorStop(1, "#081825")
        ctx.fillStyle = core
        ctx.beginPath()
        ctx.arc(item.sx, item.sy, radius, 0, Math.PI * 2)
        ctx.fill()
        ctx.strokeStyle = isSelected ? "#f8ffff" : rgba(node.color, isHovered ? 0.98 : 0.62)
        ctx.lineWidth = isSelected ? 2 : 1
        ctx.beginPath()
        ctx.arc(item.sx, item.sy, radius, 0, Math.PI * 2)
        ctx.stroke()

        if (isSelected || isHovered) {
          const pulse = playingRef.current ? 0.5 + 0.5 * Math.sin(tick * 0.043 + node.phase) : 0.38
          ctx.strokeStyle = isSelected ? "rgba(239,251,255,.9)" : rgba(node.color, 0.85)
          ctx.lineWidth = isSelected ? 1.4 : 1
          ctx.setLineDash(isSelected ? [] : [2, 4])
          ctx.beginPath()
          ctx.arc(item.sx, item.sy, radius + 9 + pulse * 6, 0, Math.PI * 2)
          ctx.stroke()
          ctx.setLineDash([])
        }

        const showText = isSelected || isHovered || labelsRef.current || (camera.zoom > 1.3 && node.degree >= 4)
        if (showText) {
          const text = node.label.length > 30 ? node.label.slice(0, 29) + "…" : node.label
          ctx.font = '600 10px "IBM Plex Sans", Inter, system-ui, sans-serif'
          ctx.textAlign = "left"
          ctx.textBaseline = "middle"
          const tx = item.sx + radius + 8
          const ty = item.sy - 1
          ctx.lineWidth = 3.2
          ctx.strokeStyle = "rgba(3,11,20,.84)"
          ctx.strokeText(text, tx, ty)
          ctx.fillStyle = isSelected ? "#f4ffff" : "#b9d2e2"
          ctx.fillText(text, tx, ty)
        }
        ctx.restore()
      })

      world.clusters.forEach((cluster) => {
        const point = project(cluster.center.x, cluster.center.y, cluster.center.z)
        const label = typeLabel(cluster.type, current.locale === "en").toUpperCase()
        ctx.save()
        ctx.font = '700 9px "IBM Plex Mono", ui-monospace, monospace'
        ctx.textAlign = "center"
        ctx.textBaseline = "bottom"
        ctx.lineWidth = 3
        ctx.strokeStyle = "rgba(3,11,20,.85)"
        ctx.strokeText(label, point.x, point.y - 10)
        ctx.fillStyle = rgba(cluster.color, 0.92)
        ctx.fillText(label, point.x, point.y - 10)
        ctx.restore()
      })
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
    const onPointerDown = (event: PointerEvent) => {
      activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      canvas.setPointerCapture?.(event.pointerId)
      if (activePointers.size === 2) {
        const [first, second] = [...activePointers.values()]
        pinch = { startDistance: Math.hypot(first.x - second.x, first.y - second.y), startZoom: camera.targetZoom }
        drag = null
      } else if (activePointers.size === 1) {
        drag = { x: event.clientX, y: event.clientY, distance: 0, pointerId: event.pointerId }
      }
      stage.classList.add("is-knowledge-3d-dragging")
    }
    const onPointerMove = (event: PointerEvent) => {
      if (activePointers.has(event.pointerId)) activePointers.set(event.pointerId, { x: event.clientX, y: event.clientY })
      if (pinch && activePointers.size >= 2) {
        const [first, second] = [...activePointers.values()]
        camera.targetZoom = clampGraph3DZoom(pinch.startZoom * (Math.hypot(first.x - second.x, first.y - second.y) / Math.max(1, pinch.startDistance)))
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
      const hoverId = pickGraph3DNode(screenNodes, pointFromEvent(event))
      if (hoverIdRef.current !== hoverId) {
        hoverIdRef.current = hoverId
        canvas.style.cursor = hoverId ? "pointer" : "grab"
        requestRender()
      }
    }
    const onPointerUp = (event: PointerEvent) => {
      activePointers.delete(event.pointerId)
      if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId)
      if (pinch) {
        if (activePointers.size < 2) pinch = null
        drag = null
        if (!activePointers.size) stage.classList.remove("is-knowledge-3d-dragging")
        requestRender()
        return
      }
      stage.classList.remove("is-knowledge-3d-dragging")
      if (!drag || drag.pointerId !== event.pointerId) return
      const wasDragged = drag.distance > 7
      drag = null
      if (!wasDragged) {
        const picked = pickGraph3DNode(screenNodes, pointFromEvent(event))
        if (picked) propsRef.current.onSelect(picked)
      }
      requestRender()
    }
    const onPointerLeave = () => {
      if (drag || pinch) return
      if (hoverIdRef.current !== null) {
        hoverIdRef.current = null
        canvas.style.cursor = "grab"
        requestRender()
      }
    }
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      camera.targetZoom = clampGraph3DZoom(camera.targetZoom * (event.deltaY < 0 ? 1.09 : 0.92))
      requestRender()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "ArrowLeft") { camera.targetRy -= 0.12; event.preventDefault() }
      else if (event.key === "ArrowRight") { camera.targetRy += 0.12; event.preventDefault() }
      else if (event.key === "ArrowUp") { camera.targetRx = clamp(camera.targetRx - 0.1, -1.25, 1.25); event.preventDefault() }
      else if (event.key === "ArrowDown") { camera.targetRx = clamp(camera.targetRx + 0.1, -1.25, 1.25); event.preventDefault() }
      else if (event.key === "+" || event.key === "=") { camera.targetZoom = clampGraph3DZoom(camera.targetZoom * 1.12); event.preventDefault() }
      else if (event.key === "-" || event.key === "_") { camera.targetZoom = clampGraph3DZoom(camera.targetZoom * 0.89); event.preventDefault() }
      else if (event.key === "PageDown" || event.key === "PageUp") {
        const ids = layoutRef.current.nodes.map((node) => node.id)
        const nextId = cycleGraph3DNodeId(ids, propsRef.current.selectedId || null, event.key === "PageDown" ? 1 : -1)
        if (nextId) propsRef.current.onSelect(nextId)
        event.preventDefault()
      }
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
    }
    canvas.addEventListener("pointerdown", onPointerDown)
    canvas.addEventListener("pointermove", onPointerMove)
    canvas.addEventListener("pointerup", onPointerUp)
    canvas.addEventListener("pointercancel", onPointerUp)
    canvas.addEventListener("pointerleave", onPointerLeave)
    canvas.addEventListener("wheel", onWheel, { passive: false })
    canvas.addEventListener("keydown", onKeyDown)

    resize()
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
    }
  }, [])

  function setMotion(next: boolean) {
    playingRef.current = next
    setPlaying(next)
    requestRenderRef.current?.()
  }
  function zoomBy(factor: number) {
    const camera = cameraRef.current
    camera.targetZoom = clampGraph3DZoom(camera.targetZoom * factor)
    requestRenderRef.current?.()
  }
  function resetCamera() {
    const camera = cameraRef.current
    camera.rx = INITIAL_CAMERA.rx
    camera.ry = INITIAL_CAMERA.ry
    camera.zoom = INITIAL_CAMERA.zoom
    camera.targetRx = INITIAL_CAMERA.rx
    camera.targetRy = INITIAL_CAMERA.ry
    camera.targetZoom = INITIAL_CAMERA.zoom
    requestRenderRef.current?.()
  }

  const selectedNode = selectedId ? layout.nodes.find((node) => node.id === selectedId) : undefined
  const totalRelations = layout.edges.length

  return <div className={"knowledge-3d" + (compact ? " knowledge-3d--compact" : "")}>
    <div className="knowledge-3d-stage" ref={stageRef} style={height ? { height } : undefined}>
      <canvas
        ref={canvasRef}
        className="knowledge-3d-canvas"
        role="img"
        tabIndex={0}
        aria-label={english
          ? "Interactive 3D constellation of the public knowledge graph. Drag to orbit, use the wheel or a two-finger pinch to zoom, arrow keys to rotate, Page Up and Page Down to cycle records, and select a node to inspect it. The record list offers the same records without the canvas."
          : "Constelación tridimensional interactiva del grafo público de conocimiento. Arrastra para orbitar, usa la rueda o el pellizco de dos dedos para acercar, las flechas para rotar, Re Pág y Av Pág para recorrer registros, y selecciona un nodo para inspeccionarlo. La lista de registros ofrece los mismos registros sin usar el lienzo."}
      />
      <div className="knowledge-3d-corner knowledge-3d-corner--tl" aria-hidden="true">
        <span>{english ? "KNOWLEDGE CONSTELLATION" : "CONSTELACIÓN DE CONOCIMIENTO"}</span>
        <strong>{String(layout.nodes.length).padStart(2, "0")} <i>{english ? "NODES" : "NODOS"}</i></strong>
        <strong>{String(totalRelations).padStart(2, "0")} <i>{english ? "RELATIONS" : "RELACIONES"}</i></strong>
      </div>
      <div className="knowledge-3d-corner knowledge-3d-corner--tr" aria-hidden="true">
        <span>{english ? "CLUSTERS" : "CAPAS"}</span>
        <strong>{String(layout.clusters.length).padStart(2, "0")}</strong>
        <small>{english ? "grouped by record type" : "agrupadas por tipo de registro"}</small>
      </div>
      <p className="knowledge-3d-live" aria-live="polite">
        {selectedNode
          ? (english ? "Selected: " : "Seleccionado: ") + selectedNode.label
          : (english ? "Select a node to inspect its record" : "Selecciona un nodo para abrir su registro")}
      </p>
      <div className="knowledge-3d-legend" aria-label={english ? "Record type legend" : "Leyenda de tipos de registro"}>
        {layout.clusters.map((cluster) => <span key={cluster.type}>
          <i style={{ background: cluster.color }} />
          {typeLabel(cluster.type, english)} <b>{cluster.count}</b>
        </span>)}
      </div>
    </div>
    <div className="knowledge-3d-controls" role="group" aria-label={english ? "3D constellation controls" : "Controles de la constelación 3D"}>
      <button type="button" aria-pressed={playing} onClick={() => setMotion(!playing)}>
        {playing ? (english ? "Pause motion" : "Pausar movimiento") : (english ? "Start motion" : "Iniciar movimiento")}
      </button>
      <button type="button" aria-pressed={showLabels} onClick={() => { setShowLabels((value) => !value); requestRenderRef.current?.() }}>
        {showLabels ? (english ? "Hide labels" : "Ocultar etiquetas") : (english ? "Show labels" : "Mostrar etiquetas")}
      </button>
      <button type="button" onClick={() => zoomBy(0.88)} aria-label={english ? "Zoom out" : "Alejar"}>−</button>
      <button type="button" onClick={() => zoomBy(1.14)} aria-label={english ? "Zoom in" : "Acercar"}>＋</button>
      <button type="button" onClick={resetCamera}>{english ? "Reset camera" : "Centrar campo"}</button>
    </div>
    {layout.truncated > 0 && <p className="knowledge-3d-note">
      {english
        ? `The constellation shows ${layout.nodes.length} of ${layout.nodes.length + layout.truncated} matching records. Refine the search or type filter to see the rest.`
        : `La constelación muestra ${layout.nodes.length} de ${layout.nodes.length + layout.truncated} registros coincidentes. Refina la búsqueda o el filtro de tipo para ver el resto.`}
    </p>}
    <p className="knowledge-3d-caveat">
      {english
        ? "Geometry, node size and motion are visual encodings of declared records. They do not indicate physical distance, causal strength, independent verification or predicted outcomes."
        : "La geometría, el tamaño de los nodos y el movimiento son codificaciones visuales de registros declarados. No expresan distancia física, fuerza causal, verificación independiente ni resultados previstos."}
    </p>
  </div>
}
