export interface GitHubProfilePayload {
  login: string; name?: string | null; bio?: string | null; blog?: string | null;
  location?: string | null; email?: string | null; html_url?: string;
  created_at?: string; followers?: number; following?: number;
  public_repos?: number; public_gists?: number;
}
export interface GitHubRepositoryPayload {
  name: string; owner?: { login?: string }; fork?: boolean; archived?: boolean;
  description?: string | null; language?: string | null; topics?: string[];
  license?: { spdx_id?: string | null } | null; has_wiki?: boolean;
  stargazers_count?: number; forks_count?: number; open_issues_count?: number;
  pushed_at?: string | null; html_url?: string;
}
export interface ProfileAuditCheck {
  id: string; label: string; passed: boolean; weight: number; advice: string;
}
export interface ProfileAuditResult {
  schemaVersion: '1.0.0'; generatedAt: string; source: string; evidenceBoundary: string;
  profile: { login: string; name: string | null; bio: string | null; htmlUrl: string;
    createdAt: string | null; accountAgeDays: number | null; followers: number;
    following: number; publicRepositoriesReported: number; publicGistsReported: number };
  metrics: { repositoriesAnalyzed: number; ownedNonForkNonArchivedRepositories: number;
    starsAcrossAnalyzedRepositories: number; forksAcrossAnalyzedRepositories: number;
    openIssuesReportedAcrossAnalyzedRepositories: number; languages: string[]; topics: string[];
    lastPushAt: string | null; daysSinceLastPush: number | null };
  score: { value: number; scale: 100; passedChecks: number; totalChecks: number; checks: ProfileAuditCheck[] };
  recommendations: Array<{ id: string; label: string; advice: string; impact: number }>;
}
const DAY_MS = 86_400_000;
const MAX_REPOSITORIES = 300;
const validLogin = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;
const finiteNonNegative = (value: unknown): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
const parsedDate = (value: unknown): number | null => {
  if (typeof value !== 'string') return null;
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : null;
};
export function validateProfileInput(profile: unknown, repositories: unknown = [], now = new Date()): true {
  if (!profile || typeof profile !== 'object' || Array.isArray(profile)) throw new TypeError('profile debe ser un objeto de usuario de GitHub');
  if (typeof (profile as GitHubProfilePayload).login !== 'string' || !validLogin.test((profile as GitHubProfilePayload).login)) throw new TypeError('login de GitHub inválido');
  if (!Array.isArray(repositories)) throw new TypeError('repositories debe ser un arreglo');
  if (repositories.length > MAX_REPOSITORIES) throw new RangeError(`repositories supera el límite de ${MAX_REPOSITORIES}`);
  if (!(now instanceof Date) || !Number.isFinite(now.getTime())) throw new TypeError('now debe ser una fecha válida');
  return true;
}
export function analyzeGitHubProfile(profile: GitHubProfilePayload, repositories: GitHubRepositoryPayload[] = [], now = new Date()): ProfileAuditResult {
  validateProfileInput(profile, repositories, now);
  const repos = repositories.filter((repo): repo is GitHubRepositoryPayload => Boolean(repo && typeof repo === 'object'));
  const owned = repos.filter(repo => repo.fork !== true && repo.archived !== true);
  const stars = repos.reduce((sum, repo) => sum + finiteNonNegative(repo.stargazers_count), 0);
  const forks = repos.reduce((sum, repo) => sum + finiteNonNegative(repo.forks_count), 0);
  const issues = repos.reduce((sum, repo) => sum + finiteNonNegative(repo.open_issues_count), 0);
  const languages = [...new Set(owned.map(repo => repo.language).filter((v): v is string => typeof v === 'string' && Boolean(v.trim())))];
  const topics = [...new Set(owned.flatMap(repo => Array.isArray(repo.topics) ? repo.topics : []).filter((v): v is string => typeof v === 'string'))];
  const createdAt = parsedDate(profile.created_at);
  const pushDates = owned.map(repo => parsedDate(repo.pushed_at)).filter((v): v is number => v !== null);
  const latestPush = pushDates.length ? Math.max(...pushDates) : null;
  const ageDays = createdAt === null ? null : Math.max(0, Math.floor((now.getTime() - createdAt) / DAY_MS));
  const inactiveDays = latestPush === null ? null : Math.max(0, Math.floor((now.getTime() - latestPush) / DAY_MS));
  const checks: ProfileAuditCheck[] = [
    { id: 'profile-bio', label: 'Biografía pública', passed: typeof profile.bio === 'string' && profile.bio.trim().length >= 20, weight: 10, advice: 'Añade una biografía concreta de 1–3 frases con especialidad y objetivo.' },
    { id: 'profile-url', label: 'Sitio o portafolio', passed: typeof profile.blog === 'string' && /^https?:\/\//i.test(profile.blog), weight: 8, advice: 'Vincula un portafolio, documentación o sitio propio verificable.' },
    { id: 'profile-location', label: 'Ubicación declarada', passed: typeof profile.location === 'string' && profile.location.trim().length > 0, weight: 3, advice: 'Añade ubicación solo si deseas hacerla pública.' },
    { id: 'profile-readme', label: 'README de perfil', passed: repos.some(repo => repo.name === profile.login && repo.owner?.login?.toLowerCase() === profile.login.toLowerCase()), weight: 12, advice: 'Crea un repositorio público cuyo nombre coincida exactamente con tu usuario y úsalo como README de perfil.' },
    { id: 'repository-description', label: 'Descripciones de repositorios', passed: owned.length > 0 && owned.filter(repo => typeof repo.description === 'string' && repo.description.trim().length >= 20).length / owned.length >= 0.7, weight: 12, advice: 'Escribe descripciones claras para al menos el 70 % de tus repositorios propios activos.' },
    { id: 'repository-topics', label: 'Topics para descubrimiento', passed: owned.length > 0 && owned.filter(repo => Array.isArray(repo.topics) && repo.topics.length > 0).length / owned.length >= 0.5, weight: 8, advice: 'Añade topics relevantes a al menos la mitad de tus repositorios propios activos.' },
    { id: 'repository-license', label: 'Licencias declaradas', passed: owned.length > 0 && owned.filter(repo => repo.license?.spdx_id && repo.license.spdx_id !== 'NOASSERTION').length / owned.length >= 0.5, weight: 8, advice: 'Declara una licencia compatible con tus objetivos en los repositorios que corresponda.' },
    { id: 'repository-documentation', label: 'Documentación mínima', passed: owned.length > 0 && owned.filter(repo => repo.has_wiki || (typeof repo.description === 'string' && repo.description.trim().length >= 40)).length / owned.length >= 0.7, weight: 8, advice: 'Mejora README, instalación, uso, configuración y límites de cada proyecto.' },
    { id: 'maintenance', label: 'Mantenimiento reciente', passed: inactiveDays !== null && inactiveDays <= 180, weight: 10, advice: 'Registra actividad de mantenimiento o indica explícitamente si el proyecto está archivado.' },
    { id: 'portfolio', label: 'Proyectos con señales de adopción', passed: owned.some(repo => finiteNonNegative(repo.stargazers_count) > 0 || finiteNonNegative(repo.forks_count) > 0), weight: 5, advice: 'Incluye demostraciones reproducibles, releases y guías de contribución; las estrellas no son una medida de calidad.' },
    { id: 'pinned-projects', label: 'Proyectos destacados', passed: owned.length >= 3, weight: 6, advice: 'Mantén al menos tres proyectos públicos representativos con documentación clara.' },
    { id: 'public-contact', label: 'Canal de contacto', passed: typeof profile.email === 'string' && profile.email.includes('@'), weight: 2, advice: 'Si es adecuado, publica un canal profesional de contacto; no es obligatorio.' },
    { id: 'activity', label: 'Actividad pública', passed: finiteNonNegative(profile.public_repos) > 0 && inactiveDays !== null && inactiveDays <= 365, weight: 8, advice: 'Publica avances verificables o registra el estado real de los proyectos sin inflar métricas.' },
  ];
  const totalWeight = checks.reduce((sum, item) => sum + item.weight, 0);
  const earnedWeight = checks.reduce((sum, item) => sum + (item.passed ? item.weight : 0), 0);
  return {
    schemaVersion: '1.0.0', generatedAt: now.toISOString(), source: 'GitHub public REST API',
    evidenceBoundary: 'La puntuación mide señales públicas observables; no acredita calidad del código, seguridad, autoría, impacto ni actividad privada.',
    profile: { login: profile.login, name: typeof profile.name === 'string' ? profile.name : null,
      bio: typeof profile.bio === 'string' ? profile.bio : null, htmlUrl: `https://github.com/${profile.login}`,
      createdAt: createdAt === null ? null : new Date(createdAt).toISOString(), accountAgeDays: ageDays,
      followers: finiteNonNegative(profile.followers), following: finiteNonNegative(profile.following),
      publicRepositoriesReported: finiteNonNegative(profile.public_repos), publicGistsReported: finiteNonNegative(profile.public_gists) },
    metrics: { repositoriesAnalyzed: repos.length, ownedNonForkNonArchivedRepositories: owned.length,
      starsAcrossAnalyzedRepositories: stars, forksAcrossAnalyzedRepositories: forks,
      openIssuesReportedAcrossAnalyzedRepositories: issues, languages, topics,
      lastPushAt: latestPush === null ? null : new Date(latestPush).toISOString(), daysSinceLastPush: inactiveDays },
    score: { value: Math.round(earnedWeight / totalWeight * 100), scale: 100,
      passedChecks: checks.filter(item => item.passed).length, totalChecks: checks.length, checks },
    recommendations: checks.filter(item => !item.passed).sort((a,b) => b.weight-a.weight)
      .map(({ id, label, advice, weight }) => ({ id, label, advice, impact: weight })),
  };
}
