/**
 * Nucleo HCU exploratorio (compute-only, sin DB, sin efectos externos).
 * Modelo pequeno y determinista para simulacion local; NO es evidencia empirica
 * ni calibracion real. Portado como modulo verificable para el proyecto.
 */

export const Y0 = 2026;
export const T = 15; // 2026..2040

export const SC = {
  A: { name: "A conservador", gain: 0.6, decay: 0.7, amp: 0.45 },
  B: { name: "B base", gain: 1.0, decay: 0.6, amp: 0.3 },
  C: { name: "C acelerado", gain: 1.35, decay: 0.5, amp: 0.2 },
};

const DOMAINS = [
  { id: "D0", name: "Nucleo" },
  { id: "D1", name: "Gobernanza" },
  { id: "D2", name: "Identidad" },
  { id: "D3", name: "Economia" },
  { id: "D4", name: "Conocimiento" },
  { id: "D5", name: "Infraestructura" },
  { id: "D6", name: "Civil" },
];

function atom(id, name, dom, impact, risk, ev, note = "", prov = true) {
  return { id, name, dom, impact, risk, ev, note, prov, custom: false, tri: "human:declared", role: "HYPOTHESIS" };
}

export function seedState() {
  const atoms = [
    atom("A01", "Identidad soberana", 2, 0.72, 0.25, 0.55, "identidad verificable"),
    atom("A02", "Politica de acceso", 1, 0.68, 0.3, 0.6, "control de acceso"),
    atom("A03", "Evidencia auditable", 4, 0.75, 0.2, 0.65, "trazabilidad"),
    atom("A04", "Custodia de datos", 5, 0.7, 0.35, 0.5, "infraestructura"),
    atom("A05", "Mercado de valor", 3, 0.66, 0.4, 0.45, "economia"),
    atom("A06", "Canal civil", 6, 0.6, 0.3, 0.45, "participacion"),
    atom("A07", "Riesgo sistemico", 0, -0.4, 0.7, 0.4, "riesgo global"),
    atom("A08", "Supervision humana", 1, 0.7, 0.2, 0.7, "gobernanza"),
  ];
  const hyp = [
    { id: "H01", label: "Identidad habilita acceso", S: ["A01"], T: [["A02", 1]], w: 0.7, lag: 1, off: false, origin: "seed", ref: "", lvl: "hipotesis" },
    { id: "H02", label: "Acceso habilita evidencia", S: ["A02"], T: [["A03", 1]], w: 0.65, lag: 1, off: false, origin: "seed", ref: "", lvl: "hipotesis" },
    { id: "H03", label: "Evidencia reduce riesgo", S: ["A03", "A08"], T: [["A07", -1]], w: 0.6, lag: 1, off: false, origin: "seed", ref: "", lvl: "hipotesis" },
    { id: "H04", label: "Infraestructura sostiene mercado", S: ["A04"], T: [["A05", 1]], w: 0.55, lag: 2, off: false, origin: "seed", ref: "", lvl: "hipotesis" },
    { id: "H05", label: "Riesgo degrada canal civil", S: ["A07"], T: [["A06", -1]], w: 0.5, lag: 1, off: false, origin: "seed", ref: "", lvl: "hipotesis" },
    { id: "H06", label: "Mercado financia infraestructura", S: ["A05"], T: [["A04", 1]], w: 0.45, lag: 2, off: false, origin: "seed", ref: "", lvl: "hipotesis" },
  ];
  return {
    v: 3,
    atoms,
    hyp,
    shocks: [],
    quar: [],
    domains: DOMAINS,
  };
}

export function build(s) {
  const nodes = s.atoms.map((a) => ({ ...a, deg: 0, cross: false }));
  const idx = Object.fromEntries(nodes.map((n, i) => [n.id, i]));
  const deg = new Array(nodes.length).fill(0);
  const cross = new Array(nodes.length).fill(false);
  const H = [];
  for (const h of s.hyp) {
    if (h.off) continue;
    const src = h.S.filter((id) => id in idx);
    const tgt = h.T.filter(([id]) => id in idx);
    if (!src.length || !tgt.length) continue;
    for (const sid of src) for (const [tid] of tgt) {
      deg[idx[sid]] += 1;
      deg[idx[tid]] += 1;
      if (nodes[idx[sid]].dom !== nodes[idx[tid]].dom) { cross[idx[sid]] = true; cross[idx[tid]] = true; }
    }
    H.push({ ...h, S: src, T: tgt });
  }
  for (let i = 0; i < nodes.length; i++) { nodes[i].deg = deg[i]; nodes[i].cross = cross[i]; }
  const domAtoms = DOMAINS.map(() => []);
  nodes.forEach((n) => { if (domAtoms[n.dom]) domAtoms[n.dom].push(n); });
  return { nodes, idx, H, deg, cross, domAtoms, invalid: [] };
}

function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

export function simulate(model, shocks, quar, scen, _pert) {
  const sc = SC[scen] || SC.B;
  const quarantined = new Set(quar || []);
  const shockMap = new Map();
  for (const s of shocks || []) {
    const key = `${s.node}:${s.year}`;
    shockMap.set(key, (shockMap.get(key) || 0) + Number(s.mag || 0));
  }
  const n = model.nodes.length;
  const state = new Float64Array(n);
  const a = new Float64Array(T);
  const tx = new Float64Array(T);
  const history = Array.from({ length: T }, () => new Float64Array(n));

  for (let t = 0; t < T; t++) {
    const year = Y0 + t;
    const next = new Float64Array(n);
    for (let i = 0; i < n; i++) next[i] = state[i] * sc.decay;
    for (const e of model.H) {
      if (t < e.lag) continue;
      const prev = history[t - e.lag];
      let sAvg = 0;
      for (const sid of e.S) sAvg += prev[model.idx[sid]] || 0;
      sAvg /= e.S.length;
      for (const [tid, sign] of e.T) {
        const i = model.idx[tid];
        if (i === undefined) continue;
        const node = model.nodes[i];
        if (quarantined.has(node.id)) continue;
        const riskAmp = 1 + (node.risk * sc.amp);
        next[i] += sAvg * e.w * sign * sc.gain * riskAmp;
      }
    }
    for (let i = 0; i < n; i++) {
      const node = model.nodes[i];
      if (quarantined.has(node.id)) { next[i] = 0; continue; }
      const shock = shockMap.get(`${node.id}:${year}`) || 0;
      next[i] = clamp(next[i] + shock, -2, 2);
      state[i] = next[i];
      history[t][i] = next[i];
      tx[t] += Math.abs(next[i]) * (0.5 + node.impact * 0.5);
      a[t] += next[i] * node.impact * (0.5 + node.ev * 0.5);
    }
    a[t] = a[t] / Math.max(1, n);
    tx[t] = tx[t] / Math.max(1, n);
  }
  return { a, tx };
}
