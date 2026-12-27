import type { TamvDataset } from './types.ts';

export interface AtlasDatasetSummary {
  corte: string;
  proyectos: number;
  topicos: number;
  repositorios: number;
  federaciones: number;
  subsistemas: number;
  funciones: number;
  puentes: number;
  madurez: Record<string, number>;
  categorias: Record<string, number>;
  lenguajes: { lenguaje: string; repos: number }[];
}

export function summarizeAtlasDataset(dataset: TamvDataset): AtlasDatasetSummary {
  const madurez: Record<string, number> = {};
  const categorias: Record<string, number> = {};
  for (const proyecto of dataset.ecosistema.proyectos) {
    madurez[proyecto.madurez] = (madurez[proyecto.madurez] ?? 0) + 1;
    categorias[proyecto.categoria] = (categorias[proyecto.categoria] ?? 0) + 1;
  }
  const porLenguaje = new Map<string, number>();
  for (const repo of dataset.repos) {
    porLenguaje.set(repo.language, (porLenguaje.get(repo.language) ?? 0) + 1);
  }
  const lenguajes = [...porLenguaje.entries()]
    .map(([lenguaje, repos]) => ({ lenguaje, repos }))
    .sort((a, b) => b.repos - a.repos || a.lenguaje.localeCompare(b.lenguaje));

  return {
    corte: dataset.snapshotDate,
    proyectos: dataset.ecosistema.proyectos.length,
    topicos: dataset.ecosistema.topicos.length,
    repositorios: dataset.repos.length,
    federaciones: dataset.federaciones.lecturas.isabella.length,
    subsistemas: dataset.federaciones.subsistemas.length,
    funciones: dataset.funciones.funciones.length,
    puentes: dataset.bridges.length,
    madurez,
    categorias,
    lenguajes,
  };
}

/** Comprobaciones estructurales del snapshot; no valida la veracidad de los datos de origen. */
export function validateAtlasDataset(dataset: TamvDataset): { ok: boolean; issues: string[] } {
  const issues: string[] = [];
  const slugs = new Set<string>();
  for (const p of dataset.ecosistema.proyectos) {
    if (!p.slug || slugs.has(p.slug)) issues.push(`Proyecto con slug vacío o duplicado: ${p.slug}`);
    slugs.add(p.slug);
    if (!p.titulo) issues.push(`Proyecto ${p.slug} sin título`);
  }
  const fullNames = new Set<string>();
  for (const r of dataset.repos) {
    if (!r.fullName || fullNames.has(r.fullName)) issues.push(`Repositorio vacío o duplicado: ${r.fullName}`);
    fullNames.add(r.fullName);
  }
  const federaciones = dataset.federaciones.lecturas.isabella.map((f) => f.id);
  for (let i = 1; i <= 7; i += 1) {
    if (!federaciones.includes(`F${i}`)) issues.push(`Falta la federación F${i}`);
  }
  for (const s of dataset.federaciones.subsistemas) {
    if (!federaciones.includes(s.federacion)) {
      issues.push(`Subsistema ${s.id} referencia federación desconocida ${s.federacion}`);
    }
  }
  return { ok: issues.length === 0, issues };
}
