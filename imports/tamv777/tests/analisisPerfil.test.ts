import test from 'node:test';
import assert from 'node:assert/strict';
import { analyzeGitHubProfile, validateProfileInput } from '../src/lib/analisisPerfil';

const now = new Date('2026-12-26T12:00:00.000Z');
const profile = {
  login: 'octocat', name: 'Octo Cat', bio: 'Builds tools for developers and open source communities.',
  blog: 'https://example.com', location: 'Earth', created_at: '2011-01-25T18:44:36Z',
  followers: 100, following: 20, public_repos: 2, public_gists: 1, email: null,
};
const repos = [
  { name: 'octocat', owner: { login: 'octocat' }, description: 'Profile README project with detailed documentation', language: 'TypeScript', topics: ['github', 'profile'], license: { spdx_id: 'MIT' }, has_wiki: true, fork: false, archived: false, stargazers_count: 10, forks_count: 2, open_issues_count: 1, pushed_at: '2026-12-20T00:00:00Z' },
  { name: 'project', owner: { login: 'octocat' }, description: 'A useful open source project with documentation', language: 'JavaScript', topics: ['open-source'], license: { spdx_id: 'Apache-2.0' }, has_wiki: true, fork: false, archived: false, stargazers_count: 4, forks_count: 1, open_issues_count: 0, pushed_at: '2026-12-21T00:00:00Z' },
  { name: 'forked', owner: { login: 'someone' }, description: 'Forked repository', fork: true, archived: false, stargazers_count: 1000, forks_count: 50, open_issues_count: 0, pushed_at: '2026-12-20T00:00:00Z' },
];

test('calculates reproducible metrics and a score bounded to 0–100', () => {
  const result = analyzeGitHubProfile(profile, repos, now);
  assert.equal(result.profile.login, 'octocat');
  assert.equal(result.metrics.repositoriesAnalyzed, 3);
  assert.equal(result.metrics.ownedNonForkNonArchivedRepositories, 2);
  assert.equal(result.metrics.starsAcrossAnalyzedRepositories, 1014);
  assert.ok(result.score.value >= 0 && result.score.value <= 100);
  assert.equal(result.score.totalChecks, 13);
  assert.ok(result.recommendations.every(item => item.advice && item.id));
});

test('excludes forked and archived repositories from owned-project count', () => {
  const result = analyzeGitHubProfile(profile, [
    { name: 'fork', fork: true, archived: false },
    { name: 'archive', fork: false, archived: true },
  ], now);
  assert.equal(result.metrics.ownedNonForkNonArchivedRepositories, 0);
});

test('handles missing metadata without inventing activity', () => {
  const result = analyzeGitHubProfile({ login: 'octocat' }, [], now);
  assert.equal(result.profile.createdAt, null);
  assert.equal(result.metrics.daysSinceLastPush, null);
  assert.deepEqual(result.metrics.languages, []);
  assert.equal(result.profile.followers, 0);
});

test('rejects malformed usernames, arrays and excessive input', () => {
  assert.throws(() => validateProfileInput({ login: 'bad username' }, [], now), /login/);
  assert.throws(() => validateProfileInput([], [], now), /profile/);
  assert.throws(() => validateProfileInput({ login: 'octocat' }, {}, now), /arreglo/);
  assert.throws(() => validateProfileInput({ login: 'octocat' }, Array(301).fill({}), now), /límite/);
});

test('invalid dates do not count as real activity', () => {
  const result = analyzeGitHubProfile({ login: 'octocat', created_at: 'not-a-date' }, [
    { name: 'x', pushed_at: 'invalid', fork: false, archived: false },
  ], now);
  assert.equal(result.profile.accountAgeDays, null);
  assert.equal(result.metrics.daysSinceLastPush, null);
});
