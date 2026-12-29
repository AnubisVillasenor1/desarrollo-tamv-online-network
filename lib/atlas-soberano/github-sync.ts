// Sincronización de metadatos públicos de GitHub para el Atlas Soberano.
// Unificado el 2026-12-27 desde tamv777-main (src/lib/githubSync.ts).
// Sólo servidor: consulta la API pública sin token; el snapshot versionado en
// data/ecosystem/atlas-soberano-2026-12-27.json es la fuente estable.

import type { GitHubProfile, RepoRecord } from './types.ts';

interface RawGitHubUser {
  login: string;
  name: string | null;
  company: string | null;
  blog: string | null;
  location: string | null;
  bio: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  public_gists: number;
  followers: number;
  following: number;
  created_at: string;
  updated_at: string;
}

interface RawGitHubRepo {
  id: number;
  name: string;
  full_name: string;
  html_url: string;
  description: string | null;
  language: string | null;
  stargazers_count: number;
  forks_count: number;
  fork: boolean;
  size: number;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  topics?: string[];
  default_branch: string;
  license?: { spdx_id?: string } | null;
}

function mapProfile(u: RawGitHubUser): GitHubProfile {
  return {
    login: u.login,
    name: u.name || u.login,
    company: u.company || '',
    blog: u.blog || '',
    location: u.location || '',
    bio: u.bio || '',
    avatarUrl: u.avatar_url,
    htmlUrl: u.html_url,
    publicRepos: u.public_repos,
    publicGists: u.public_gists,
    followers: u.followers,
    following: u.following,
    createdAt: u.created_at,
    updatedAt: u.updated_at,
  };
}

function mapRepo(r: RawGitHubRepo, owner: 'OsoPanda1' | 'AnubisVillasenor1'): RepoRecord {
  return {
    id: r.id,
    owner,
    name: r.name,
    fullName: r.full_name,
    url: r.html_url,
    description: r.description || '',
    language: r.language || 'Sin lenguaje',
    stars: r.stargazers_count || 0,
    forks: r.forks_count || 0,
    fork: !!r.fork,
    sizeKb: r.size || 0,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    pushedAt: r.pushed_at,
    topics: r.topics || [],
    defaultBranch: r.default_branch || 'main',
    license: r.license?.spdx_id || null,
    epoch: r.created_at.slice(0, 4) <= '2024' ? 'Telegram / TON (2022–2024)' : 'TAMV Soberano (2025–2026)',
  };
}

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, {
    headers: { Accept: 'application/vnd.github+json' },
  });
  if (!res.ok) {
    throw new Error(`GitHub API ${res.status}: ${res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export interface LiveSyncResult {
  syncedAt: string;
  profiles: {
    OsoPanda1: GitHubProfile;
    AnubisVillasenor1: GitHubProfile;
  };
  repos: RepoRecord[];
}

export async function syncLiveGitHub(): Promise<LiveSyncResult> {
  const [osoUser, anubisUser, osoPage1, osoPage2, anubisRepos] = await Promise.all([
    fetchJson<RawGitHubUser>('https://api.github.com/users/OsoPanda1'),
    fetchJson<RawGitHubUser>('https://api.github.com/users/AnubisVillasenor1'),
    fetchJson<RawGitHubRepo[]>('https://api.github.com/users/OsoPanda1/repos?per_page=100&page=1&sort=updated'),
    fetchJson<RawGitHubRepo[]>('https://api.github.com/users/OsoPanda1/repos?per_page=100&page=2&sort=updated'),
    fetchJson<RawGitHubRepo[]>('https://api.github.com/users/AnubisVillasenor1/repos?per_page=100&sort=updated'),
  ]);

  const combined = [
    ...anubisRepos.map((r) => mapRepo(r, 'AnubisVillasenor1')),
    ...[...osoPage1, ...osoPage2].map((r) => mapRepo(r, 'OsoPanda1')),
  ].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  return {
    syncedAt: new Date().toISOString(),
    profiles: {
      OsoPanda1: mapProfile(osoUser),
      AnubisVillasenor1: mapProfile(anubisUser),
    },
    repos: combined,
  };
}
