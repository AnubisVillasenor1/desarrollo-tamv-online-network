export interface GitHubProfile {
  login: 'OsoPanda1' | 'AnubisVillasenor1' | string;
  name: string;
  company: string;
  blog: string;
  location: string;
  bio: string;
  avatarUrl: string;
  htmlUrl: string;
  publicRepos: number;
  publicGists: number;
  followers: number;
  following: number;
  createdAt: string;
  updatedAt: string;
}

export interface RepoRecord {
  id: number;
  owner: 'OsoPanda1' | 'AnubisVillasenor1';
  name: string;
  fullName: string;
  url: string;
  description: string;
  language: string;
  stars: number;
  forks: number;
  fork: boolean;
  sizeKb: number;
  createdAt: string;
  updatedAt: string;
  pushedAt: string;
  topics: string[];
  defaultBranch: string;
  license: string | null;
  epoch: string;
}

export interface EcosystemProject {
  slug: string;
  titulo: string;
  subtitulo: string;
  descripcion: string;
  limites: string;
  madurez: 'core' | 'active' | 'alpha';
  categoria: 'architecture' | 'ai' | 'academia' | 'territory';
  urlFuente: string | null;
  verificacion: string;
}

export interface ResearchTopic {
  slug: string;
  titulo: string;
  area: string;
  pregunta: string;
  formato: string;
  colaboradores: string;
  modos: string[];
  estado: string;
}

export interface FounderInfo {
  nombre: string;
  rol: string;
  afiliacion: string;
  orcid: string;
  isni: string;
  lineas: string[];
  verificacion: string;
}

export interface FederationIsabella {
  id: string;
  nombre: string;
  responsabilidad: string;
  enRepo: string;
}

export interface FederationTrki {
  id: string;
  nombre: string;
  foco: string;
}

export interface TrkiSubsystem {
  id: string;
  nombre: string;
  federacion: string;
  plano: string;
  responsabilidad: string;
  estado: 'partial' | 'specified' | string;
  mapeo: string;
}

export interface FunctionRecord {
  area: string;
  funcion: string;
  estado: string;
  evidencia: string;
}

export interface BridgeRepo {
  name: string;
  origin: 'OsoPanda1' | 'AnubisVillasenor1';
  target: 'OsoPanda1' | 'AnubisVillasenor1';
  role: string;
  sizeMb: number;
}

export interface DeliveryMeta {
  titulo: string;
  entrega: string;
  fecha: string;
  corte: string;
  regla: string;
  dictamen: string;
  avisoSeguridad: string;
  nota: string;
}

export interface TamvDataset {
  snapshotDate: string;
  sourceRepo: string;
  profiles: {
    OsoPanda1: GitHubProfile;
    AnubisVillasenor1: GitHubProfile;
  };
  repos: RepoRecord[];
  ecosistema: {
    meta: {
      titulo: string;
      fuente: string;
      fuenteUrl: string;
      corte: string;
      nota: string;
      total: number;
      madurez: { core: number; active: number; alpha: number };
    };
    proyectos: EcosystemProject[];
    topicos: ResearchTopic[];
    fundador: FounderInfo;
  };
  federaciones: {
    meta: {
      fuente: string;
      fuenteUrl: string;
      corte: string;
      estadoTrki: { partial: number; specified: number };
    };
    lecturas: {
      isabella: FederationIsabella[];
      trki: FederationTrki[];
    };
    relaciones: string[];
    subsistemas: TrkiSubsystem[];
    cadena: string[];
    principio: string;
    objetivoNoImplementado: string[];
  };
  funciones: {
    meta: {
      titulo: string;
      fuente: string;
      fuenteUrl: string;
      corte: string;
      total: number;
      nota: string;
      conteo: Record<string, number>;
    };
    funciones: FunctionRecord[];
  };
  entregasMeta?: DeliveryMeta;
  bridges: BridgeRepo[];
}

export type NavSection = 'panorama' | 'perfiles' | 'constelacion' | 'federaciones' | 'laboratorio';
