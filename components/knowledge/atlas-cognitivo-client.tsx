"use client"

import { useCallback, useEffect, useMemo, useRef, useState, type PointerEvent } from "react"
import Link from "next/link"
import type { Locale } from "@/lib/i18n"

type Domain = { id: number; name: string; color: string; description: string }
type Atom = { id: string; name: string; domain: number; impact: number; risk: number; evidence: number; note: string }
type Edge = { id: string; label: string; source: string[]; target: string[]; weight: number; lag: number; polarity?: 1 | -1 }
type Point = { x: number; y: number; z: number; sx: number; sy: number; radius: number; activation: number }

const domains: Domain[] = [
  { id: 0, name: "IA y Cognición", color: "#2766D8", description: "Agentes, memoria y razonamiento verificable." },
  { id: 1, name: "Economía Soberana", color: "#B88A37", description: "Valor, trabajo y activos cognitivos." },
  { id: 2, name: "Gobernanza", color: "#52728D", description: "Integridad, legitimidad y rendición de cuentas." },
  { id: 3, name: "Clima y Biosfera", color: "#4E8B73", description: "Resiliencia planetaria y transición material." },
  { id: 4, name: "Salud y Vida", color: "#A56A91", description: "Prevención, salud global y biotecnología." },
  { id: 5, name: "Seguridad", color: "#68758B", description: "Ciberseguridad y soberanía digital." },
]
const atoms: Atom[] = [
  { id:"ia", name:"IA generativa", domain:0, impact:94, risk:72, evidence:98, note:"Transforma la producción de conocimiento; requiere trazabilidad, evaluación y límites de uso." },
  { id:"ag", name:"Agentes autónomos", domain:0, impact:88, risk:86, evidence:95, note:"Distribuyen capacidad de ejecución entre personas, organizaciones y sistemas." },
  { id:"mem", name:"Memoria ejecutiva", domain:0, impact:86, risk:68, evidence:93, note:"Permite continuidad contextual; exige procedencia, retención controlada y corrección." },
  { id:"rns", name:"Razonamiento neuro-simbólico", domain:0, impact:91, risk:74, evidence:96, note:"Combina modelos estadísticos, reglas y grafos para hacer más examinables las inferencias." },
  { id:"edu", name:"Educación", domain:0, impact:88, risk:62, evidence:84, note:"Personalización y evaluación requieren medir aprendizaje real, no solo actividad." },
  { id:"mia", name:"Mercados de IA", domain:1, impact:87, risk:79, evidence:92, note:"Skills, agentes y datos pueden ser activos licenciables; el valor necesita reglas transparentes." },
  { id:"edig", name:"Economía digital", domain:1, impact:91, risk:74, evidence:94, note:"Reorganiza producción y distribución mediante plataformas e infraestructura digital." },
  { id:"fsos", name:"Finanzas sostenibles", domain:1, impact:83, risk:68, evidence:90, note:"Conecta inversión con riesgo climático e impacto; requiere métricas verificables." },
  { id:"isa", name:"Créditos ISA", domain:1, impact:78, risk:62, evidence:88, note:"Los créditos cognitivos se proponen como mecanismo de microtransacción y acceso progresivo; requieren especificación económica y auditoría." },
  { id:"trab", name:"Trabajo", domain:1, impact:90, risk:74, evidence:82, note:"La automatización cambia tareas y habilidades; sus efectos distributivos no son automáticos." },
  { id:"ggl", name:"Gobernanza global", domain:2, impact:89, risk:84, evidence:95, note:"Coordina instituciones frente a riesgos transnacionales con legitimidad y supervisión." },
  { id:"icie", name:"Integridad científica", domain:2, impact:95, risk:72, evidence:98, note:"Reproducibilidad, transparencia y revisión independiente sostienen la confianza científica." },
  { id:"ddig", name:"Democracia digital", domain:2, impact:81, risk:76, evidence:91, note:"La participación digital enfrenta desinformación, concentración de poder y problemas de representación." },
  { id:"vet", name:"VETRA Governance", domain:2, impact:97, risk:64, evidence:99, note:"Propuesta de integración de evidencia, seguridad, ética y gobernanza; requiere validación independiente." },
  { id:"cc", name:"Cambio climático", domain:3, impact:97, risk:95, evidence:99, note:"Fuerza sistémica que reconfigura economía, salud, migración y seguridad." },
  { id:"ten", name:"Transición energética", domain:3, impact:92, risk:86, evidence:96, note:"Transición hacia sistemas energéticos bajos en carbono con restricciones materiales y sociales." },
  { id:"bio", name:"Biodiversidad", domain:3, impact:88, risk:81, evidence:94, note:"Sostiene estabilidad ecológica, alimentaria y climática." },
  { id:"ecir", name:"Economía circular", domain:3, impact:84, risk:66, evidence:92, note:"Reduce residuos y presión material; los resultados dependen de sistemas productivos y recuperación efectiva." },
  { id:"sg", name:"Salud global", domain:4, impact:90, risk:83, evidence:95, note:"Depende de equidad, prevención, vigilancia y cooperación científica." },
  { id:"sm", name:"Salud mental", domain:4, impact:85, risk:71, evidence:92, note:"Determinante de bienestar y resiliencia; evita inferencias clínicas a partir de este modelo sistémico." },
  { id:"bte", name:"Biotecnología", domain:4, impact:89, risk:77, evidence:94, note:"Transforma medicina y bioeconomía; demanda evaluación ética y de bioseguridad." },
  { id:"mp", name:"Medicina preventiva", domain:4, impact:86, risk:69, evidence:93, note:"Prioriza detección temprana y prevención; el resultado depende del acceso y la calidad." },
  { id:"cib", name:"Ciberseguridad", domain:5, impact:96, risk:91, evidence:98, note:"Protege identidad, infraestructura, datos y confianza digital." },
  { id:"cdel", name:"Ciberdelito", domain:5, impact:93, risk:94, evidence:90, note:"Amenaza transnacional adaptable; el nodo representa riesgo, no una predicción cuantificada." },
  { id:"ghib", name:"Guerra híbrida", domain:5, impact:90, risk:88, evidence:89, note:"Combina presión informativa, digital, económica y geopolítica." },
  { id:"sdig", name:"Soberanía digital", domain:5, impact:92, risk:79, evidence:96, note:"Define control sobre datos, identidad, infraestructura y decisiones algorítmicas." },
]
const edges: Edge[] = [
  {id:"h1",label:"Transformación cognitivo-económica",source:["ia","ag","mia"],target:["ggl","edig","cib"],weight:.35,lag:2},
  {id:"h2",label:"Resiliencia planetaria",source:["cc","ten"],target:["sg","edig","bio"],weight:.3,lag:3},
  {id:"h3",label:"Estabilidad digital",source:["cib","cdel","ghib"],target:["ddig","sdig","ggl"],weight:.3,lag:2},
  {id:"h4",label:"Confianza verificable",source:["icie","vet"],target:["ia","sg","mia"],weight:.3,lag:2},
  {id:"h5",label:"Cognición humana aumentada",source:["sm","mem","bte"],target:["edu","trab","sg"],weight:.3,lag:3},
  {id:"h6",label:"IA transversal",source:["ia"],target:["edu","edig","trab","cib","ggl","sg","bio"],weight:.3,lag:2},
  {id:"h7",label:"Mitigación climática · hipótesis",source:["ten","ecir","fsos"],target:["cc"],weight:.35,lag:5,polarity:-1},
  {id:"h8",label:"Contención del ciberdelito · hipótesis",source:["cib","vet"],target:["cdel"],weight:.35,lag:1,polarity:-1},
]
const atomMap = new Map(atoms.map((atom) => [atom.id, atom]))
const atomIndex = new Map(atoms.map((atom, index) => [atom.id, index + domains.length]))
const initialYear = 2032
type Shock = { node: string; year: number; mag: number }
const scenarioParameters = {
  A: { name: "Expansión controlada", gain: .8, decay: .6, amp: .2 },
  B: { name: "Transformación estructural", gain: 1, decay: .72, amp: .5 },
  C: { name: "Mutación sistémica", gain: 1.3, decay: .85, amp: 1 },
}
function createSeededRandom(seed: number) {
  let state = seed >>> 0 || 0x9e3779b9
  return () => {
    state ^= state << 13
    state ^= state >>> 17
    state ^= state << 5
    return (state >>> 0) / 0x1_0000_0000
  }
}

function percentile(values: number[], quantile: number) {
  if (!values.length) return 0
  const sorted = values.slice().sort((a, b) => a - b)
  return sorted[Math.floor((sorted.length - 1) * quantile)]
}

function seedFromText(value: string) {
  let hash = 2166136261
  for (let index = 0; index < value.length; index++) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return hash >>> 0
}

function simulateModel(scenario: "A" | "B" | "C", shocks: Shock[], quarantined: string[], uncertaintySeed?: number) {
  const params = scenarioParameters[scenario]
  const random = uncertaintySeed === undefined ? null : createSeededRandom(uncertaintySeed)
  const count = domains.length + atoms.length
  const frames: Float64Array[] = []
  const qf = Array.from({ length: count }, (_, index) => {
    if (index < domains.length) return 1
    return quarantined.includes(atoms[index - domains.length].id) ? 0 : 1
  })
  for (let t = 0; t <= 24; t++) {
    const current = new Float64Array(count)
    const previous = t ? frames[t - 1] : null
    const decay = params.decay * (random ? .95 + random() * .1 : 1)
    const gain = params.gain * (random ? .9 + random() * .2 : 1)
    if (previous) for (let i = 0; i < count; i++) current[i] = previous[i] * decay
    if (t > 0) {
      for (const edge of edges) {
        const sourceFrame = frames[t - edge.lag]
        if (edge.lag > t || !sourceFrame) continue
        const source = edge.source.reduce((sum, id) => sum + sourceFrame[atomIndex.get(id) ?? -1] * qf[atomIndex.get(id) ?? -1], 0) / Math.sqrt(edge.source.length)
        if (!Number.isFinite(source) || source === 0) continue
        for (const targetId of edge.target) {
          const target = atomIndex.get(targetId)
          if (target === undefined) continue
          const atom = atoms[target - domains.length]
          const edgeWeight = edge.weight * (random ? .8 + random() * .4 : 1)
          current[target] += (edge.polarity ?? 1) * edgeWeight * gain * source * (1 + params.amp * (atom.risk / 100 - .5))
        }
      }
      for (const domain of domains) {
        const members = atoms.map((atom, index) => atom.domain === domain.id ? index + domains.length : -1).filter((index) => index >= domains.length)
        if (members.length) {
          const mean = members.reduce((sum, index) => sum + previous[index] * qf[index], 0) / members.length
          current[domain.id] += .25 * gain * mean
        }
        const domainActivation = previous[domain.id] * qf[domain.id]
        if (domainActivation !== 0) {
          for (const index of members) current[index] += .1 * gain * domainActivation
        }
      }
    }
    for (const shock of shocks) {
      if (shock.year - 2026 !== t) continue
      const index = atomIndex.get(shock.node)
      if (index !== undefined) current[index] += shock.mag
    }
    for (let i = 0; i < count; i++) current[i] = Math.max(-1, Math.min(1, current[i]))
    frames.push(current)
  }
  return frames
}

export function AtlasCognitivoClient({ locale }: { locale: Locale }) {
  const english = locale === "en"
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef({ active: false, x: 0, y: 0, yaw: .55, pitch: .42, zoom: 1, moved: false })
  const [year, setYear] = useState(initialYear)
  const [scenario, setScenario] = useState<"A"|"B"|"C">("B")
  const [selected, setSelected] = useState("ia")
  const [query, setQuery] = useState("")
  const [domainFilter, setDomainFilter] = useState<number | null>(null)
  const [playing, setPlaying] = useState(true)
  const [showEdges, setShowEdges] = useState(true)
  const [showLabels, setShowLabels] = useState(true)
  const [view, setView] = useState<"cosmos"|"plane"|"profile">("cosmos")
  const [quarantined, setQuarantined] = useState<string[]>([])
  const [shocks, setShocks] = useState<Shock[]>([{ node: "ia", year: 2026, mag: 1 }])

  const filteredAtoms = useMemo(() => atoms.filter((atom) =>
    (domainFilter === null || atom.domain === domainFilter) &&
    (!query.trim() || (atom.name + " " + atom.id + " " + domains[atom.domain].name).toLowerCase().includes(query.trim().toLowerCase()))
  ), [domainFilter, query])

  const simulation = useMemo(() => simulateModel(scenario, shocks, quarantined), [scenario, shocks, quarantined])
  const uncertainty = useMemo(() => {
    const targetIndex = atomIndex.get(selected)
    if (targetIndex === undefined) return { p10: 0, p50: 0, p90: 0, runs: 128 }
    const seed = seedFromText(JSON.stringify({ scenario, year, selected, shocks, quarantined }))
    const samples = Array.from({ length: 128 }, (_, run) => {
      const sample = simulateModel(scenario, shocks, quarantined, seed + run + 1)
      return quarantined.includes(selected) ? 0 : sample[year - 2026]?.[targetIndex] ?? 0
    })
    return { p10: percentile(samples, .1), p50: percentile(samples, .5), p90: percentile(samples, .9), runs: samples.length }
  }, [scenario, year, selected, shocks, quarantined])

  const activation = useCallback((atom: Atom, atYear = year) => {
    const index = atomIndex.get(atom.id)
    if (index === undefined) return 0
    return simulation[Math.max(0, Math.min(24, atYear - 2026))]?.[index] ?? 0
  }, [simulation, year])

  const metrics = useMemo(() => {
    const values = atoms.map((atom) => quarantined.includes(atom.id) ? 0 : activation(atom))
    const positiveWeight = values.reduce((sum, value, index) => sum + (value > .02 ? atoms[index].impact : 0), 0)
    const negativeWeight = values.reduce((sum, value, index) => sum + (value < -.02 ? atoms[index].impact : 0), 0)
    const liveImpact = atoms.reduce((sum, atom) => sum + (quarantined.includes(atom.id) ? 0 : atom.impact), 0)
    const tension = liveImpact ? values.reduce((sum, value, index) => sum + Math.abs(value) * atoms[index].impact, 0) / liveImpact : 0
    return { count: atoms.length, edges: edges.length, active: values.filter((value) => Math.abs(value) > .02).length, opposite: values.filter((value) => value < -.02).length, coherent: positiveWeight + negativeWeight ? positiveWeight / (positiveWeight + negativeWeight) : 0, tension, quarantine: quarantined.length }
  }, [activation, quarantined])

  const draw = useCallback(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    const rect = stage.getBoundingClientRect()
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    canvas.width = Math.max(1, Math.floor(rect.width * dpr))
    canvas.height = Math.max(1, Math.floor(rect.height * dpr))
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const w = rect.width, h = rect.height
    ctx.clearRect(0, 0, w, h)
    const bg = ctx.createLinearGradient(0, 0, w, h)
    bg.addColorStop(0, "#fbfcff"); bg.addColorStop(.52, "#f3f6fb"); bg.addColorStop(1, "#fffdf7")
    ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h)
    const drag = dragRef.current
    const cx = w * (w < 760 ? .5 : .47), cy = h * .52
    const radius = Math.min(w * .36, h * .42, 310) * drag.zoom
    const project = (x:number,y:number,z:number) => {
      const yaw = drag.yaw, pitch = drag.pitch
      const x1 = x*Math.cos(yaw)-z*Math.sin(yaw)
      const z1 = x*Math.sin(yaw)+z*Math.cos(yaw)
      const y1 = y*Math.cos(pitch)-z1*Math.sin(pitch)
      const z2 = y*Math.sin(pitch)+z1*Math.cos(pitch)
      const perspective = 720 / (720 + z2)
      return { x: cx+x1*radius/100*perspective, y: cy+y1*radius/100*perspective, z:z2, scale:perspective }
    }
    const points = new Map<string, Point>()
    atoms.forEach((atom, index) => {
      const theta = index * 2.399963229728653
      const ring = 25 + (atom.domain + 1) * 7 + (index % 4) * 4
      const x = Math.cos(theta) * ring
      const z = Math.sin(theta) * ring
      const y = (atom.evidence - 65) * .8 + (atom.impact - 85) * .25
      const p = project(x, view === "plane" ? y*.12 : view === "profile" ? (atom.domain-2.5)*13 : y, z)
      const act = activation(atom)
      points.set(atom.id, { ...p, sx:p.x, sy:p.y, radius:Math.max(4, (4.5+atom.impact/30)*p.scale), activation:act })
    })
    // Domain orbits: fine platinum rings and restrained gold reference arcs.
    for (let ring=1; ring<=6; ring++) {
      ctx.beginPath()
      ctx.ellipse(cx, cy, radius*(.18+ring*.105), radius*(.12+ring*.073), drag.yaw*.13, 0, Math.PI*2)
      ctx.strokeStyle = ring === 3 ? "rgba(184,138,55,.30)" : "rgba(75,101,133,.13)"
      ctx.lineWidth = 1
      ctx.stroke()
    }
    if (showEdges) edges.forEach((edge) => {
      const from = edge.source.map((id) => points.get(id)).filter((p): p is Point => !!p)
      const to = edge.target.map((id) => points.get(id)).filter((p): p is Point => !!p)
      if (!from.length || !to.length) return
      const x1 = from.reduce((sum,p)=>sum+p.x,0)/from.length, y1=from.reduce((sum,p)=>sum+p.y,0)/from.length
      const x2 = to.reduce((sum,p)=>sum+p.x,0)/to.length, y2=to.reduce((sum,p)=>sum+p.y,0)/to.length
      ctx.beginPath();ctx.moveTo(x1,y1);ctx.bezierCurveTo(x1+(x2-x1)*.35,y1-26,x2-(x2-x1)*.35,y2-26,x2,y2)
      ctx.strokeStyle = edge.id === "h7" || edge.id === "h8" ? "rgba(184,138,55,.64)" : "rgba(39,102,216,.27)"
      ctx.lineWidth = edge.weight * 4
      ctx.stroke()
    })
    const visible = filteredAtoms.map((atom) => atom.id)
    atoms.slice().sort((a,b)=>(points.get(a.id)?.z ?? 0)-(points.get(b.id)?.z ?? 0)).forEach((atom) => {
      const p=points.get(atom.id);if(!p)return
      const domain=domains[atom.domain],act=p.activation
      const selectedNode=selected===atom.id
      const muted=!visible.includes(atom.id)
      ctx.save();ctx.globalAlpha=muted?.13:quarantined.includes(atom.id)?.42:1
      if(selectedNode){ctx.beginPath();ctx.arc(p.x,p.y,p.radius+9,0,Math.PI*2);ctx.strokeStyle="rgba(184,138,55,.85)";ctx.lineWidth=1.5;ctx.stroke()}
      ctx.beginPath();ctx.arc(p.x,p.y,p.radius,0,Math.PI*2)
      ctx.fillStyle=act<-.02?"#b64037":domain.color;ctx.fill()
      ctx.strokeStyle="#fff";ctx.lineWidth=1.5;ctx.stroke()
      ctx.beginPath();ctx.arc(p.x-p.radius*.25,p.y-p.radius*.3,p.radius*.25,0,Math.PI*2);ctx.fillStyle="rgba(255,255,255,.72)";ctx.fill()
      if(showLabels && (!muted || selectedNode)){ctx.font=selectedNode?"600 12px Arial":"10px Arial";ctx.fillStyle="#23364e";ctx.textAlign="center";ctx.fillText(atom.name,p.x,p.y+p.radius+14)}
      ctx.restore()
    })
    return points
  }, [activation, filteredAtoms, quarantined, selected, showEdges, showLabels, view, year])

  useEffect(() => {
    let frame = 0
    let raf = 0
    const tick = () => {
      if (playing) {
        dragRef.current.yaw += .0018
        frame++
      }
      draw()
      raf = window.requestAnimationFrame(tick)
    }
    raf = window.requestAnimationFrame(tick)
    const observer = new ResizeObserver(() => draw())
    if (stageRef.current) observer.observe(stageRef.current)
    return () => { window.cancelAnimationFrame(raf); observer.disconnect(); void frame }
  }, [draw, playing])

  const chooseAt = (x:number,y:number) => {
    const canvas=canvasRef.current
    const stage=stageRef.current
    if(!canvas||!stage)return
    const rect=canvas.getBoundingClientRect()
    const ctx=canvas.getContext("2d")
    if(!ctx)return
    // Hit-testing uses the same deterministic projection as a compact screen-space fallback.
    const w=rect.width,h=rect.height,cx=w*(w<760?.5:.47),cy=h*.52
    const drag=dragRef.current,rad=Math.min(w*.36,h*.42,310)*drag.zoom
    let best: {id:string;distance:number}|null=null
    atoms.forEach((atom,index)=>{
      const theta=index*2.399963229728653,ring=25+(atom.domain+1)*7+(index%4)*4
      const px=Math.cos(theta)*ring,pz=Math.sin(theta)*ring,py=(atom.evidence-65)*.8+(atom.impact-85)*.25
      const x1=px*Math.cos(drag.yaw)-pz*Math.sin(drag.yaw),z1=px*Math.sin(drag.yaw)+pz*Math.cos(drag.yaw)
      const y1=(view==="plane"?py*.12:view==="profile"?(atom.domain-2.5)*13:py)*Math.cos(drag.pitch)-z1*Math.sin(drag.pitch)
      const z2=(view==="plane"?py*.12:view==="profile"?(atom.domain-2.5)*13:py)*Math.sin(drag.pitch)+z1*Math.cos(drag.pitch)
      const perspective=720/(720+z2),sx=cx+x1*rad/100*perspective,sy=cy+y1*rad/100*perspective
      const distance=Math.hypot(x-sx,y-sy)
      if(distance<24&&(!best||distance<best.distance))best={id:atom.id,distance}
    })
    if(best)setSelected(best.id)
  }

  const onPointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    dragRef.current.active=true;dragRef.current.x=event.clientX;dragRef.current.y=event.clientY;dragRef.current.moved=false
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const onPointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag=dragRef.current
    if(!drag.active)return
    const dx=event.clientX-drag.x,dy=event.clientY-drag.y
    if(Math.abs(dx)+Math.abs(dy)>2)drag.moved=true
    drag.yaw+=dx*.006;drag.pitch=Math.max(-1.3,Math.min(1.3,drag.pitch+dy*.006));drag.x=event.clientX;drag.y=event.clientY
  }
  const onPointerUp = (event: PointerEvent<HTMLCanvasElement>) => {
    const drag=dragRef.current
    if(!drag.moved)chooseAt(event.clientX-event.currentTarget.getBoundingClientRect().left,event.clientY-event.currentTarget.getBoundingClientRect().top)
    drag.active=false
  }
  const selectedAtom=atomMap.get(selected) ?? atoms[0]
  const selectedDomain=domains[selectedAtom.domain]
  const selectedActivation=activation(selectedAtom)
  const toggleQuarantine=() => setQuarantined((current)=>current.includes(selectedAtom.id)?current.filter((id)=>id!==selectedAtom.id):[...current,selectedAtom.id])
  const injectShock=(value:number) => setShocks((current)=>[...current,{node:selectedAtom.id,year,mag:value}].slice(-64))

  return <div className="cognitive-atlas">
    <div className="ca-top">
      <div className="ca-brand">
        <Link href={`/atlas?lang=${locale}`} className="ca-back">← {english?"Visual atlas":"Atlas visual"}</Link>
        <p className="ca-eyebrow">TAMV ONLINE NETWORK · HCU / 2026—2050</p>
        <h1>{english?"Cognitive Atlas":"Atlas Cognitivo"} <span>{english?"of the living system":"del sistema vivo"}</span></h1>
        <p className="ca-lead">{english?"A directed hypergraph for exploring interdependence, scenario assumptions and the provenance limits of a cognitive system.":"Un hipergrafo dirigido para explorar interdependencias, hipótesis de escenarios y los límites de procedencia de un sistema cognitivo."}</p>
      </div>
      <div className="ca-search">
        <label htmlFor="ca-search">{english?"Find a node":"Buscar átomo"}</label>
        <input id="ca-search" type="search" value={query} onChange={(e)=>setQuery(e.target.value)} placeholder={english?"Search nodes or domains…":"Buscar átomos o dominios…"} />
        <button type="button" onClick={()=>{const found=filteredAtoms[0];if(found)setSelected(found.id)}}>{english?"Locate":"Localizar"}</button>
      </div>
    </div>
    <div className="ca-domains" aria-label={english?"Filter by domain":"Filtrar por dominio"}>
      <button className={domainFilter===null?"active":""} onClick={()=>setDomainFilter(null)}>{english?"All domains":"Todos los dominios"}</button>
      {domains.map((domain)=><button key={domain.id} className={domainFilter===domain.id?"active":""} onClick={()=>setDomainFilter(domainFilter===domain.id?null:domain.id)}><i style={{background:domain.color}}/>{domain.name}</button>)}
    </div>
    <section className="ca-workspace">
      <div className="ca-scene">
        <div className="ca-scene-head"><span><i className="ca-live-dot"/> {english?"INTERACTIVE HYPERGRAPH":"HIPERGRAFO INTERACTIVO"}</span><span>{filteredAtoms.length} / {atoms.length} {english?"nodes":"átomos"}</span></div>
        <div className="ca-stage" ref={stageRef}>
          <canvas ref={canvasRef} aria-label={english?"Interactive 3D cognitive hypergraph. Drag to rotate and select nodes.":"Hipergrafo cognitivo 3D interactivo. Arrastra para girar y selecciona nodos."} role="img" onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={()=>{dragRef.current.active=false}} onWheel={(e)=>{e.preventDefault();dragRef.current.zoom=Math.max(.55,Math.min(1.8,dragRef.current.zoom*Math.exp(-e.deltaY*.001)));}} />
          <div className="ca-hud"><div><strong>{Math.round(metrics.coherent*100)}%</strong><small>{english?"coherent sign":"sentido coherente"}</small></div><div><strong>{metrics.opposite}</strong><small>{english?"opposite":"opuestos"}</small></div><div><strong>{Math.round(metrics.tension*100)}%</strong><small>{english?"system tension":"tensión sistémica"}</small></div><div><strong>{metrics.quarantine}</strong><small>{english?"quarantined":"en cuarentena"}</small></div></div>
          <div className="ca-scene-tools">
            <button onClick={()=>setPlaying(!playing)}>{playing?"Ⅱ "+(english?"Pause":"Pausar"):"▶ "+(english?"Play":"Reproducir")}</button>
            <button onClick={()=>setShowEdges(!showEdges)} aria-pressed={showEdges}>{english?"Relations":"Relaciones"} {showEdges?"✓":"—"}</button>
            <button onClick={()=>setShowLabels(!showLabels)} aria-pressed={showLabels}>{english?"Labels":"Etiquetas"} {showLabels?"✓":"—"}</button>
            <button onClick={()=>{dragRef.current.yaw=.55;dragRef.current.pitch=view==="profile"?.04:.42;dragRef.current.zoom=1;setView("cosmos")}}>{english?"Reset view":"Restablecer vista"}</button>
          </div>
        </div>
        <div className="ca-scene-foot"><span>{english?"Drag to rotate · wheel to zoom · click a node":"Arrastra para girar · rueda para acercar · pulsa un átomo"}</span><div className="ca-views">{(["cosmos","plane","profile"] as const).map((v)=><button key={v} className={view===v?"active":""} onClick={()=>{setView(v);dragRef.current.pitch=v==="plane"?1.45:v==="profile"?.04:.42}}>{v==="cosmos"?(english?"Cosmos":"Cosmos"):v==="plane"?(english?"Plane":"Plano"):(english?"Profile":"Perfil")}</button>)}</div></div>
      </div>
      <aside className="ca-detail">
        <div className="ca-detail-top"><span className="ca-domain-tag"><i style={{background:selectedDomain.color}}/>{selectedDomain.name}</span><span className="ca-id">{selectedAtom.id.toUpperCase()}</span></div>
        <h2>{selectedAtom.name}</h2><p className="ca-note">{selectedAtom.note}</p>
        <div className={"ca-activation "+(selectedActivation<-.02?"negative":quarantined.includes(selectedAtom.id)?"stopped":"positive")}><span>{selectedActivation>0?"+":""}{selectedActivation.toFixed(3)}</span><div><strong>{quarantined.includes(selectedAtom.id)?(english?"Quarantined":"En cuarentena"):selectedActivation<-.02?(english?"Opposite effect":"Efecto opuesto"):(english?"Same-direction / neutral":"Mismo sentido / neutro")}</strong><small>{english?"Scenario activation · illustrative model":"Activación de escenario · modelo ilustrativo"}</small></div></div>
        <div className="ca-metrics">{[["Impact",selectedAtom.impact],["Risk",selectedAtom.risk],["Evidence",selectedAtom.evidence]].map(([label,value])=><div key={String(label)}><span>{english?(label==="Impact"?"Impact":label==="Risk"?"Risk":"Declared evidence"):(label==="Impact"?"Impacto":label==="Risk"?"Riesgo":"Evidencia declarada")}</span><strong>{value}<small>/100</small></strong><i><b style={{width:`${value}%`}}/></i></div>)}</div>
        <div className="ca-history">
          <div className="ca-history-head"><span>{english?"ACTIVATION 2026—2050":"ACTIVACIÓN 2026—2050"}</span><small>{english?"exploratory uncertainty · 128 runs":"incertidumbre exploratoria · 128 réplicas"}</small></div>
          <svg viewBox="0 0 320 92" role="img" aria-label={english?"Selected node activation over the scenario horizon":"Activación del átomo seleccionado a lo largo del escenario"}>
            <line x1="8" y1="45" x2="312" y2="45" stroke="#d4dce5" strokeDasharray="3 4"/>
            <line x1={8+(year-2026)/24*304} y1="7" x2={8+(year-2026)/24*304} y2="78" stroke="#b88a37" strokeDasharray="3 3"/>
            <polyline points={simulation.map((frame,index)=>`${8+index/24*304},${45-frame[atomIndex.get(selectedAtom.id) ?? 0]*34}`).join(" ")} fill="none" stroke={selectedDomain.color} strokeWidth="2.2" strokeLinejoin="round" strokeLinecap="round"/>
            <circle cx={8+(year-2026)/24*304} cy={45-(simulation[year-2026]?.[atomIndex.get(selectedAtom.id) ?? 0] ?? 0)*34} r="4" fill="#b88a37" stroke="#fff" strokeWidth="1.5"/>
            <text x="8" y="88" fill="#7a8796" fontSize="9">2026</text><text x="312" y="88" textAnchor="end" fill="#7a8796" fontSize="9">2050</text>
          </svg>
          <div className="ca-uncertainty" aria-label={english?"Monte Carlo exploratory percentiles":"Percentiles exploratorios Monte Carlo"}>
            <div><span>P10</span><strong>{uncertainty.p10.toFixed(3)}</strong></div>
            <div><span>P50</span><strong>{uncertainty.p50.toFixed(3)}</strong></div>
            <div><span>P90</span><strong>{uncertainty.p90.toFixed(3)}</strong></div>
            <p>{english?"128 deterministic-seed simulations; edge weights vary ±20% and gain/decay ±10%. These are model-sensitivity bands, not empirical confidence intervals.":"128 simulaciones con semilla determinista; los pesos de arista varían ±20% y ganancia/decadencia ±10%. Son bandas de sensibilidad del modelo, no intervalos de confianza empíricos."}</p>
          </div>
        </div>
        <div className="ca-section-title">{english?"Incident relations":"Relaciones incidentes"} <span>{edges.filter((edge)=>edge.source.includes(selectedAtom.id)||edge.target.includes(selectedAtom.id)).length}</span></div>
        <ul className="ca-relations">{edges.filter((edge)=>edge.source.includes(selectedAtom.id)||edge.target.includes(selectedAtom.id)).map((edge)=><li key={edge.id}><span><i style={{background:edge.id==="h7"||edge.id==="h8"?"#B88A37":"#2766D8"}}/>{edge.label}</span><small>w {edge.weight.toFixed(2)} · λ {edge.lag}</small></li>)}</ul>
        <div className="ca-actions"><button onClick={()=>injectShock(1)}>{english?"Inject positive impulse":"+ Impulso"}</button><button className="danger" onClick={()=>injectShock(-1)}>{english?"Inject negative impulse":"− Error"}</button><button className="wide" onClick={toggleQuarantine}>{quarantined.includes(selectedAtom.id)?(english?"Release from quarantine":"Liberar de cuarentena"):(english?"Quarantine node":"Poner en cuarentena")}</button><button className="wide ghost" onClick={()=>{setShocks([]);setQuarantined([])}}>{english?"Clear impulses and quarantine":"Limpiar impulsos y cuarentenas"}</button></div>
        <p className="ca-caveat">{english?"Seed values, weights and delays are author-declared hypotheses, not validated forecasts. This browser-only prototype does not persist changes or certify evidence.":"Los valores semilla, pesos y rezagos son hipótesis declaradas por el autor, no pronósticos validados. Este prototipo local no persiste cambios ni certifica evidencia."}</p>
      </aside>
    </section>
    <section className="ca-bottom">
      <div className="ca-timeline"><label htmlFor="ca-year">{english?"Scenario year":"Año del escenario"} <strong>{year}</strong></label><input id="ca-year" type="range" min="2026" max="2050" value={year} onChange={(e)=>setYear(Number(e.target.value))}/><div><span>2026</span><span>2050</span></div></div>
      <div className="ca-scenarios"><span>{english?"SCENARIO":"ESCENARIO"}</span>{(["A","B","C"] as const).map((s)=><button key={s} className={scenario===s?"active":""} onClick={()=>setScenario(s)}><b>{s}</b><small>{s==="A"?(english?"Controlled expansion":"Expansión controlada"):s==="B"?(english?"Structural transformation":"Transformación estructural"):(english?"Systemic mutation":"Mutación sistémica")}</small></button>)}</div>
    </section>
    <footer className="ca-footer"><span>TAMV · HIPERGRAFO COGNITIVO / HCU</span><span>{english?"Reading aid, not an empirically validated forecast.":"Instrumento de exploración, no pronóstico validado empíricamente."}</span><Link href={`/atlas?lang=${locale}`}>{english?"Return to visual atlas":"Volver al Atlas visual"} ↗</Link></footer>
    <style jsx global>{`
      .cognitive-atlas{--ca-ink:#102c4a;--ca-muted:#5d6c7b;--ca-line:#d4dce5;--ca-blue:#2766d8;--ca-gold:#b88a37;max-width:1600px;margin:0 auto;padding:clamp(20px,4vw,54px) clamp(16px,3vw,42px) 28px;color:var(--ca-ink);font-family:var(--font-dm-sans),Arial,sans-serif}
      .ca-top{display:flex;align-items:end;justify-content:space-between;gap:30px;padding-bottom:28px;border-bottom:1px solid var(--ca-line)}
      .ca-brand{max-width:760px}.ca-back{display:inline-block;color:var(--ca-muted);font-size:12px;text-decoration:none;margin-bottom:20px}.ca-back:hover{color:var(--ca-blue)}
      .ca-eyebrow{font:600 10px/1.5 ui-monospace,monospace;letter-spacing:.18em;color:var(--ca-gold);margin:0 0 12px}
      .ca-brand h1{font-size:clamp(34px,5vw,66px);line-height:.98;letter-spacing:-.055em;font-weight:600;margin:0;color:#102c4a}.ca-brand h1 span{font-family:var(--font-instrument-serif),Georgia,serif;font-weight:400;font-style:italic;color:#2766d8}
      .ca-lead{max-width:650px;color:var(--ca-muted);font-size:15px;line-height:1.7;margin:18px 0 0}
      .ca-search{display:grid;grid-template-columns:minmax(150px,1fr) auto;gap:8px;min-width:min(340px,100%)}.ca-search label{grid-column:1/-1;font-size:10px;font-weight:700;letter-spacing:.13em;text-transform:uppercase;color:var(--ca-muted)}.ca-search input{min-width:0;border:1px solid var(--ca-line);border-radius:8px;background:#fff;padding:11px 13px;color:var(--ca-ink);outline-offset:3px}.ca-search button,.ca-domains button,.ca-scene-tools button,.ca-views button,.ca-actions button,.ca-scenarios button{border:1px solid var(--ca-line);border-radius:8px;background:#fff;color:var(--ca-ink);padding:9px 12px;font-size:12px;cursor:pointer;transition:background .16s,border-color .16s,transform .16s}.ca-search button{background:#102c4a;color:#fff;border-color:#102c4a}.ca-search button:hover{background:#2766d8}
      .ca-domains{display:flex;gap:7px;flex-wrap:wrap;padding:16px 0}.ca-domains button{display:inline-flex;align-items:center;gap:8px;background:#ffffffb8;font-size:11px}.ca-domains button i,.ca-domain-tag i{width:8px;height:8px;border-radius:50%;display:inline-block}.ca-domains button.active{border-color:#2766d8;background:#eaf1ff;color:#102c4a}
      .ca-workspace{display:grid;grid-template-columns:minmax(0,1.65fr) minmax(310px,.8fr);gap:16px;align-items:stretch}.ca-scene,.ca-detail{border:1px solid var(--ca-line);border-radius:15px;background:#fff;box-shadow:0 12px 40px rgba(16,44,74,.055);overflow:hidden}
      .ca-scene-head{height:44px;display:flex;align-items:center;justify-content:space-between;padding:0 15px;border-bottom:1px solid #e6ebf1;font:600 9px ui-monospace,monospace;letter-spacing:.12em;color:var(--ca-muted)}.ca-scene-head>span:first-child{display:flex;align-items:center;gap:8px}.ca-live-dot{width:6px;height:6px;background:#4e8b73;border-radius:50%;box-shadow:0 0 0 4px #4e8b7318}
      .ca-stage{height:clamp(460px,54vw,690px);position:relative;background:#f7f9fc}.ca-stage canvas{display:block;width:100%;height:100%;touch-action:none;cursor:grab}.ca-stage canvas:active{cursor:grabbing}
      .ca-hud{position:absolute;top:14px;left:14px;display:grid;grid-template-columns:repeat(2,minmax(80px,1fr));gap:6px;pointer-events:none}.ca-hud>div{background:#ffffffd9;backdrop-filter:blur(8px);border:1px solid #d9e1e9;border-radius:7px;padding:8px 10px;min-width:92px}.ca-hud strong{display:block;font:600 17px ui-monospace,monospace;color:#102c4a}.ca-hud small{display:block;color:#66778a;font-size:9px;margin-top:2px}
      .ca-scene-tools{position:absolute;bottom:12px;left:12px;right:12px;display:flex;gap:6px;flex-wrap:wrap}.ca-scene-tools button{background:#fffffff0;backdrop-filter:blur(8px);font-size:10px;padding:7px 9px}.ca-scene-tools button[aria-pressed=true]{border-color:#2766d8;background:#eaf1ff}
      .ca-scene-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 14px;border-top:1px solid #e6ebf1;color:var(--ca-muted);font-size:10px}.ca-views{display:flex;gap:4px}.ca-views button{padding:5px 8px;font-size:10px}.ca-views button.active{background:#102c4a;color:#fff;border-color:#102c4a}
      .ca-detail{padding:22px;display:flex;flex-direction:column;gap:15px}.ca-detail-top{display:flex;align-items:center;justify-content:space-between;gap:8px}.ca-domain-tag{display:inline-flex;align-items:center;gap:7px;font-size:10px;color:var(--ca-muted)}.ca-id{font:10px ui-monospace,monospace;color:#7a8796;letter-spacing:.12em}.ca-detail h2{font-size:clamp(25px,2.6vw,34px);line-height:1.05;letter-spacing:-.04em;margin:0}.ca-note{color:var(--ca-muted);font-size:13px;line-height:1.7;margin:0}
      .ca-activation{display:flex;align-items:center;gap:12px;border:1px solid #dce6e2;border-radius:9px;padding:12px;background:#f5fbf8}.ca-activation>span{font:600 22px ui-monospace,monospace;color:#28745b}.ca-activation strong,.ca-activation small{display:block}.ca-activation strong{font-size:11px}.ca-activation small{font-size:9px;color:var(--ca-muted);margin-top:3px}.ca-activation.negative{background:#fff6f4;border-color:#f0d5d0}.ca-activation.negative>span{color:#b64037}.ca-activation.stopped{background:#f1f3f6;border-color:#d4dce5}.ca-activation.stopped>span{color:#69788b}
      .ca-metrics{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}.ca-metrics>div{border:1px solid #e1e6ec;border-radius:8px;padding:9px 8px}.ca-metrics span{display:block;min-height:26px;color:var(--ca-muted);font-size:9px}.ca-metrics strong{font:600 17px ui-monospace,monospace;display:block;margin:5px 0}.ca-metrics strong small{font-size:9px;color:#8995a4}.ca-metrics i{display:block;height:3px;background:#e8edf2;border-radius:3px;overflow:hidden}.ca-metrics i b{display:block;height:100%;background:#2766d8}.ca-section-title{display:flex;justify-content:space-between;align-items:center;font-size:10px;font-weight:700;text-transform:uppercase;letter-spacing:.1em;color:var(--ca-muted);padding-bottom:8px;border-bottom:1px solid #e5eaf0}.ca-section-title span{font:11px ui-monospace,monospace}
      .ca-history{border:1px solid #e1e6ec;border-radius:9px;padding:10px 11px;background:linear-gradient(135deg,#fbfcff,#fffdf7)}.ca-history-head{display:flex;justify-content:space-between;align-items:start;gap:8px;margin-bottom:4px}.ca-history-head span{font:600 9px ui-monospace,monospace;letter-spacing:.08em;color:#526579}.ca-history-head small{font-size:8px;color:#8995a4;text-align:right}.ca-history svg{display:block;width:100%;height:auto;overflow:visible}.ca-uncertainty{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;margin-top:8px}.ca-uncertainty>div{border:1px solid #e1e6ec;border-radius:6px;padding:6px 7px}.ca-uncertainty span,.ca-uncertainty strong{display:block}.ca-uncertainty span{font:9px ui-monospace,monospace;color:#7a8796}.ca-uncertainty strong{font:600 13px ui-monospace,monospace;color:#102c4a;margin-top:3px}.ca-uncertainty p{grid-column:1/-1;font-size:8px;line-height:1.5;color:#7a8796;margin:2px 0 0}
      .ca-relations{list-style:none;margin:0;padding:0;display:grid;gap:8px}.ca-relations li{display:flex;justify-content:space-between;align-items:start;gap:8px;font-size:10px}.ca-relations li span{display:flex;gap:7px;align-items:start}.ca-relations li i{width:6px;height:6px;border-radius:50%;margin-top:4px;flex:none}.ca-relations li small{font:9px ui-monospace,monospace;color:#7a8796;white-space:nowrap}
      .ca-actions{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin-top:auto}.ca-actions button{font-size:10px}.ca-actions button:first-child{background:#edf3ff;border-color:#cadbfb;color:#174ba5}.ca-actions button.danger{background:#fff4f1;border-color:#f0d1ca;color:#a43b33}.ca-actions button.wide{grid-column:1/-1}.ca-actions button.ghost{background:#f8f9fb}.ca-caveat{font-size:10px;line-height:1.6;color:#7a8796;border-top:1px solid #e6ebf1;padding-top:12px;margin:0}
      .ca-bottom{display:grid;grid-template-columns:minmax(250px,.8fr) minmax(0,1.2fr);gap:16px;margin-top:16px}.ca-timeline,.ca-scenarios{border:1px solid var(--ca-line);border-radius:12px;background:#fff;padding:18px}.ca-timeline label{display:flex;justify-content:space-between;font-size:12px;font-weight:600}.ca-timeline label strong{font:600 18px ui-monospace,monospace;color:#2766d8}.ca-timeline input{width:100%;margin:18px 0 5px;accent-color:#2766d8}.ca-timeline>div{display:flex;justify-content:space-between;font:10px ui-monospace,monospace;color:var(--ca-muted)}
      .ca-scenarios>span{display:block;font:600 9px ui-monospace,monospace;letter-spacing:.15em;color:var(--ca-muted);margin-bottom:10px}.ca-scenarios>div{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:7px}.ca-scenarios button{display:flex;flex-direction:column;align-items:start;gap:5px;text-align:left;padding:11px}.ca-scenarios button.active{background:#edf3ff;border-color:#2766d8;box-shadow:inset 0 0 0 1px #2766d8}.ca-scenarios button b{font:600 15px ui-monospace,monospace}.ca-scenarios button small{font-size:10px;line-height:1.4;color:var(--ca-muted)}
      .ca-footer{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-top:22px;padding-top:15px;border-top:1px solid var(--ca-line);font:9px ui-monospace,monospace;letter-spacing:.07em;color:#788697}.ca-footer a{color:#2766d8;text-decoration:none}
      @media(max-width:1050px){.ca-top{align-items:start;flex-direction:column}.ca-search{width:100%;max-width:520px}.ca-workspace{grid-template-columns:minmax(0,1fr)}.ca-detail{display:grid;grid-template-columns:1fr 1fr;align-items:start}.ca-detail-top,.ca-detail h2,.ca-note,.ca-activation,.ca-metrics,.ca-section-title,.ca-relations,.ca-actions,.ca-caveat{grid-column:1/-1}.ca-relations{grid-template-columns:repeat(2,minmax(0,1fr))}.ca-stage{height:560px}}
      @media(max-width:620px){.cognitive-atlas{padding:20px 12px}.ca-brand h1{font-size:37px}.ca-domains{flex-wrap:nowrap;overflow:auto;padding:12px 0}.ca-domains button{white-space:nowrap;flex:none}.ca-stage{height:500px}.ca-hud{top:8px;left:8px;gap:4px}.ca-hud>div{min-width:76px;padding:6px 7px}.ca-hud strong{font-size:14px}.ca-hud small{font-size:8px}.ca-scene-tools{left:8px;right:8px;bottom:8px;gap:4px}.ca-scene-tools button{font-size:9px;padding:6px 7px}.ca-scene-foot{align-items:start;flex-direction:column}.ca-detail{display:flex;padding:16px}.ca-relations{grid-template-columns:1fr}.ca-bottom{grid-template-columns:1fr}.ca-scenarios>div{grid-template-columns:1fr}.ca-scenarios button{flex-direction:row;align-items:center}.ca-scenarios button small{margin-left:auto;text-align:right;max-width:70%}}
      @media(prefers-reduced-motion:reduce){.ca-search button,.ca-domains button{transition:none}}
    `}</style>
  </div>
}
