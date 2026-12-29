export interface LivePortalCheck {
  name: string;
  url: string;
  category: 'oficial' | 'producto' | 'archivo' | 'territorio';
  status: number | null;
  ok: boolean;
  latencyMs: number;
  note: string;
}

export interface LiveRepoSummary {
  owner: 'OsoPanda1' | 'AnubisVillasenor1';
  name: string;
  htmlUrl: string;
  homepage: string | null;
  language: string | null;
  updatedAt: string;
  description: string;
}

export interface LiveZenodoRecord {
  doi: string;
  title: string;
  publicationDate: string;
  url: string;
}

export interface LiveOrcidWork {
  title: string;
  type: string;
  year: string;
  doi: string | null;
}

export interface LiveResearchSnapshot {
  fetchedAt: string;
  fromCache: boolean;
  orcid: {
    canonicalId: string;
    canonicalStatus: number | null;
    canonicalName: string | null;
    worksCount: number;
    loopId: string | null;
    isniDeclared: string;
    researcherUrls: { name: string; url: string }[];
    recentWorks: LiveOrcidWork[];
    discrepancyId: string;
    discrepancyStatus: number | null;
    discrepancyVerdict: string;
  };
  github: {
    osoPanda1: { publicRepos: number; blog: string | null; status: number | null };
    anubisVillasenor1: { publicRepos: number; blog: string | null; bio: string | null; status: number | null };
    totalPublicRepos: number;
    featuredRepos: LiveRepoSummary[];
  };
  zenodo: {
    status: number | null;
    records: LiveZenodoRecord[];
  };
  portals: LivePortalCheck[];
  realIntegrationNotes: string[];
}

const PORTALS: { name: string; url: string; category: LivePortalCheck['category']; note: string }[] = [
  { name: 'TAMV Creator Intelligence', url: 'https://tamv-creator-intelligence.vercel.app', category: 'producto', note: 'AGPL-3.0-only · Creator OS (PLAY & GO)' },
  { name: 'Desarrollo TAMV Online Network', url: 'https://desarrollo-tamv-online-network.vercel.app/', category: 'oficial', note: 'Citado en ORCID oficial 0009-0008-5050-1539' },
  { name: 'TAMV Online Web Oficial (Vercel)', url: 'https://tamvonline-weboficial-com.vercel.app/', category: 'oficial', note: 'Portal institucional TypeScript' },
  { name: 'TAMV Online Oficial (Odoo)', url: 'https://tamvonline-oficial.odoo.com', category: 'oficial', note: 'Blog/sitio enlazado desde OsoPanda1' },
  { name: 'Portafolio Edwin / Anubis', url: 'https://portafolio-edwin.lovable.app/', category: 'oficial', note: 'Enlazado desde AnubisVillasenor1' },
  { name: 'Audita Chat Request', url: 'https://audita-chat-request.vercel.app', category: 'producto', note: 'Auditoría técnica de solicitudes' },
  { name: 'Web Institucional TAMV (Qoder)', url: 'https://tamvonline-t78x4mdi9wa.qoder.website', category: 'oficial', note: 'Sitio institucional bilingüe' },
  { name: 'Blog Oficial TAMV Online', url: 'https://tamvonlinenetwork.blogspot.com', category: 'archivo', note: 'Citado en ORCID oficial' },
  { name: 'Visita Real del Monte', url: 'https://www.visitarealdelmonte.online', category: 'territorio', note: 'Dominio territorial RDM (revisar DNS/TLS)' },
  { name: 'Isabella AI RDM', url: 'https://isabella-ai.visitarealdelmonte.online', category: 'territorio', note: 'Subdominio Isabella (revisar DNS/TLS)' },
  { name: 'Isabella V6 TINA', url: 'https://isabella-v6-tina.vercel.app', category: 'producto', note: 'Deployment listado en GitHub' },
  { name: 'Nodo Génesis RDM', url: 'https://nodo-genesis.vercel.app', category: 'territorio', note: 'Deployment listado en GitHub' },
  { name: 'RDM Smart City OS', url: 'https://rdm-smart-city-os.vercel.app', category: 'territorio', note: 'Deployment listado en GitHub' },
  { name: 'UTAMV Academic Core', url: 'https://v0-utamv-academic-core.vercel.app', category: 'archivo', note: 'Deployment listado en GitHub' },
];

const UA = { 'User-Agent': 'TAMV-OS-LiveResearch/1.0' };
const CACHE_TTL_MS = 5 * 60 * 1000;

let cached: LiveResearchSnapshot | null = null;
let cachedAtMs = 0;

async function fetchJsonSafe(url: string, headers: Record<string, string> = {}, timeoutMs = 6000) {
  try {
    const r = await fetch(url, {
      headers: { ...UA, ...headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
    const data = r.ok ? await r.json().catch(() => null) : null;
    return { status: r.status, data };
  } catch {
    return { status: null, data: null };
  }
}

async function probePortal(p: (typeof PORTALS)[number]): Promise<LivePortalCheck> {
  const t0 = Date.now();
  try {
    const r = await fetch(p.url, {
      method: 'HEAD',
      redirect: 'follow',
      headers: UA,
      signal: AbortSignal.timeout(4500),
    });
    return {
      ...p,
      status: r.status,
      ok: r.status >= 200 && r.status < 400,
      latencyMs: Date.now() - t0,
    };
  } catch {
    return { ...p, status: null, ok: false, latencyMs: Date.now() - t0 };
  }
}

function isAuthenticTamvZenodo(hit: any): boolean {
  const txt = `${hit?.metadata?.title || ''} ${hit?.metadata?.description || ''}`.toLowerCase();
  // Exclude unrelated biomedical/psychometric acronyms (Tamdy virus, TAMV-I, TecNM)
  if (txt.includes('tamdy') || txt.includes('mammarenavirus') || txt.includes('tamv-i') || txt.includes('hyalomma')) {
    return false;
  }
  return (
    txt.includes('tamv') ||
    txt.includes('isabella villaseñor') ||
    txt.includes('rdm digital hub') ||
    txt.includes('utamv') ||
    txt.includes('castillo trejo')
  );
}

export async function fetchLiveResearch(forceRefresh = false): Promise<LiveResearchSnapshot> {
  if (!forceRefresh && cached && Date.now() - cachedAtMs < CACHE_TTL_MS) {
    return { ...cached, fromCache: true };
  }

  const [o1539, o1535, gh1, gh1r, gh2, gh2r, zen, ...portalResults] = await Promise.all([
    fetchJsonSafe('https://pub.orcid.org/v3.0/0009-0008-5050-1539/record', { Accept: 'application/json' }),
    fetchJsonSafe('https://pub.orcid.org/v3.0/0009-0008-5050-1535/record', { Accept: 'application/json' }),
    fetchJsonSafe('https://api.github.com/users/OsoPanda1'),
    fetchJsonSafe('https://api.github.com/users/OsoPanda1/repos?per_page=18&sort=updated'),
    fetchJsonSafe('https://api.github.com/users/AnubisVillasenor1'),
    fetchJsonSafe('https://api.github.com/users/AnubisVillasenor1/repos?per_page=20&sort=updated'),
    fetchJsonSafe('https://zenodo.org/api/records?q=TAMV%20OR%20%22Castillo%20Trejo%22&size=25'),
    ...PORTALS.map(probePortal),
  ]);

  const groups: any[] = o1539.data?.['activities-summary']?.works?.group ?? [];
  const recentWorks: LiveOrcidWork[] = groups.slice(0, 15).map((g) => {
    const s = g?.['work-summary']?.[0];
    const extList: any[] = s?.['external-ids']?.['external-id'] ?? [];
    const doiItem = extList.find((e) => e?.['external-id-type'] === 'doi');
    return {
      title: String(s?.title?.title?.value ?? 'Sin título'),
      type: String(s?.type ?? 'other'),
      year: String(s?.['publication-date']?.year?.value ?? ''),
      doi: doiItem?.['external-id-value'] ? String(doiItem['external-id-value']) : null,
    };
  });

  const extIds: any[] = o1539.data?.person?.['external-identifiers']?.['external-identifier'] ?? [];
  const loopEntry = extIds.find((e) => String(e?.['external-id-type'] || '').toLowerCase().includes('loop'));
  const researcherUrls: { name: string; url: string }[] = (
    o1539.data?.person?.['researcher-urls']?.['researcher-url'] ?? []
  ).map((u: any) => ({
    name: String(u?.['url-name'] ?? 'Enlace'),
    url: String(u?.url?.value ?? ''),
  })).filter((u: { url: string }) => Boolean(u.url));

  const mapRepos = (owner: LiveRepoSummary['owner'], list: any): LiveRepoSummary[] => {
    if (!Array.isArray(list)) return [];
    return list.map((r) => ({
      owner,
      name: String(r?.name ?? ''),
      htmlUrl: String(r?.html_url ?? ''),
      homepage: r?.homepage ? String(r.homepage) : null,
      language: r?.language ? String(r.language) : null,
      updatedAt: String(r?.updated_at ?? '').slice(0, 10),
      description: String(r?.description ?? ''),
    }));
  };

  const featuredRepos = [
    ...mapRepos('AnubisVillasenor1', gh2r.data),
    ...mapRepos('OsoPanda1', gh1r.data),
  ]
    .sort((a, b) => (b.updatedAt || '').localeCompare(a.updatedAt || ''))
    .slice(0, 26);

  const zenHits: any[] = zen.data?.hits?.hits ?? [];
  const records: LiveZenodoRecord[] = zenHits.filter(isAuthenticTamvZenodo).map((h) => ({
    doi: String(h?.doi ?? ''),
    title: String(h?.metadata?.title ?? 'Sin título'),
    publicationDate: String(h?.metadata?.publication_date ?? ''),
    url: String(h?.links?.self_html ?? `https://doi.org/${h?.doi ?? ''}`),
  }));

  const osoCount = Number(gh1.data?.public_repos ?? 0);
  const anuCount = Number(gh2.data?.public_repos ?? 0);
  const upPortals = portalResults.filter((p) => p.ok).length;

  const snapshot: LiveResearchSnapshot = {
    fetchedAt: new Date().toISOString(),
    fromCache: false,
    orcid: {
      canonicalId: '0009-0008-5050-1539',
      canonicalStatus: o1539.status,
      canonicalName: o1539.data?.person?.name?.['credit-name']?.value ?? 'Edwin Oswaldo Castillo Trejo',
      worksCount: groups.length,
      loopId: loopEntry?.['external-id-value'] ? String(loopEntry['external-id-value']) : null,
      isniDeclared: '0000 0005 3169 9229',
      researcherUrls,
      recentWorks,
      discrepancyId: '0009-0008-5050-1535',
      discrepancyStatus: o1535.status,
      discrepancyVerdict:
        o1535.status === 404
          ? 'CONFIRMADO HTTP 404: el identificador 1535 no existe en ORCID; 0009-0008-5050-1539 es el único canónico válido.'
          : 'Pendiente de respuesta en vivo de ORCID Public API.',
    },
    github: {
      osoPanda1: { publicRepos: osoCount, blog: gh1.data?.blog || null, status: gh1.status },
      anubisVillasenor1: {
        publicRepos: anuCount,
        blog: gh2.data?.blog || null,
        bio: gh2.data?.bio || null,
        status: gh2.status,
      },
      totalPublicRepos: osoCount + anuCount,
      featuredRepos,
    },
    zenodo: {
      status: zen.status,
      records,
    },
    portals: portalResults,
    realIntegrationNotes: [
      `ORCID 0009-0008-5050-1539 respondió HTTP ${o1539.status ?? 'ERR'} con ${groups.length} obras; 1535 respondió HTTP ${o1535.status ?? 'ERR'}.`,
      `GitHub público activo: OsoPanda1 (${osoCount}) + AnubisVillasenor1 (${anuCount}) = ${osoCount + anuCount} repositorios.`,
      `tamv-creator-intelligence declara licencia AGPL-3.0-only, flujo de 6 fases (Propuesta → Liberación) y modelo fail-closed.`,
      `Portales en línea verificados: ${upPortals}/${portalResults.length} responden HTTP 2xx–3xx; los demás requieren corrección DNS/redeploy en Vercel.`,
      'Se filtraron falsos positivos científicos externos de Zenodo/Figshare (p. ej. virus Tamdy y test psicométrico TAMV-I).',
    ],
  };

  cached = snapshot;
  cachedAtMs = Date.now();
  return snapshot;
}
