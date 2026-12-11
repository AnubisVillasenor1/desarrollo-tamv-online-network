/**
 * Superficie de cálculo del muro social: capacidades, cotización de superlike y
 * vista previa del feed.
 *
 * state: draft | engine-generated. Todo es cálculo determinista en memoria: no
 * persiste posts, no cobra, no emite tokens y no mueve fondos. La moderación y
 * la autenticación de autores pertenecen a una capa aparte.
 */
import type { Application, Request, RequestHandler, Response } from 'express';
import type { FixedWindowRateLimiter } from '../security/rate-limit';
import {
  CURATION_STATUSES,
  FEED_MAX_INPUT_POSTS,
  VISIBILITY_MODES,
  SOCIAL_WALL_DISCLOSURE,
  SOCIAL_WALL_VERSION,
  quoteSuperlike,
  rankFeed,
  socialWallSummary,
  type CurationStatus,
  type SocialPost,
  type ViewerContext,
  type VisibilityMode,
} from '../commerce/social-wall';

export const SOCIAL_WALL_ROUTES_VERSION = '1.0.0' as const;
export const SOCIAL_WALL_PUBLIC_SURFACE = 'read-only-social-wall-calculations' as const;

export interface SocialWallRouteDeps {
  readonly app: Application;
  readonly enforceRateLimit: (
    req: Request,
    res: Response,
    limiter: FixedWindowRateLimiter,
    bucket: string
  ) => boolean;
  readonly rateLimiter: FixedWindowRateLimiter;
  readonly publicSurface: typeof SOCIAL_WALL_PUBLIC_SURFACE;
}

class InputError extends Error {}

const MAX_VIEWER_IDS = 500;

function asRecord(value: unknown): Record<string, unknown> | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null;
  return value as Record<string, unknown>;
}

function record(value: unknown, name: string): Record<string, unknown> {
  const out = asRecord(value);
  if (!out) throw new InputError(`${name} debe ser un objeto.`);
  return out;
}

function text(source: Record<string, unknown>, key: string, name: string): string {
  const value = source[key];
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new InputError(`${name} debe ser texto no vacío.`);
  }
  return value;
}

function flag(source: Record<string, unknown>, key: string, name: string): boolean {
  const value = source[key];
  if (typeof value !== 'boolean') throw new InputError(`${name} debe ser booleano.`);
  return value;
}

function finite(source: Record<string, unknown>, key: string, name: string): number {
  const value = source[key];
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new InputError(`${name} debe ser un número finito.`);
  }
  return value;
}

function count(source: Record<string, unknown>, key: string, name: string): number {
  const value = finite(source, key, name);
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new InputError(`${name} debe ser un entero ≥ 0.`);
  }
  return value;
}

function optionalCount(
  source: Record<string, unknown>,
  key: string,
  name: string
): number | undefined {
  return source[key] === undefined ? undefined : count(source, key, name);
}

function stringList(value: unknown, name: string): readonly string[] {
  if (value === undefined) return Object.freeze([]);
  if (!Array.isArray(value) || value.length > MAX_VIEWER_IDS) {
    throw new InputError(`${name} debe ser un arreglo de hasta ${MAX_VIEWER_IDS} textos.`);
  }
  return Object.freeze(
    value.map((entry) => {
      if (typeof entry !== 'string' || entry.trim().length === 0) {
        throw new InputError(`${name} contiene un valor inválido.`);
      }
      return entry;
    })
  );
}

function parsePost(value: unknown, index: number): SocialPost {
  const source = record(value, `posts[${index}]`);
  const visibility = text(source, 'visibility', `posts[${index}].visibility`);
  if (!VISIBILITY_MODES.includes(visibility as VisibilityMode)) {
    throw new InputError(`posts[${index}].visibility inválida.`);
  }
  const engagement = record(source.engagement, `posts[${index}].engagement`);
  let governance: SocialPost['governance'];
  if (source.governance !== undefined) {
    const raw = record(source.governance, `posts[${index}].governance`);
    const weight = finite(raw, 'weight', `posts[${index}].governance.weight`);
    const curation = text(raw, 'curationStatus', `posts[${index}].governance.curationStatus`);
    if (!CURATION_STATUSES.includes(curation as CurationStatus)) {
      throw new InputError(`posts[${index}].governance.curationStatus inválido.`);
    }
    governance = Object.freeze({
      weight,
      curationStatus: curation as CurationStatus,
    });
  }
  const unlockPriceMinor = optionalCount(
    source,
    'unlockPriceMinor',
    `posts[${index}].unlockPriceMinor`
  );
  return Object.freeze({
    id: text(source, 'id', `posts[${index}].id`),
    authorId: text(source, 'authorId', `posts[${index}].authorId`),
    createdAt: text(source, 'createdAt', `posts[${index}].createdAt`),
    visibility: visibility as VisibilityMode,
    ...(unlockPriceMinor === undefined ? {} : { unlockPriceMinor }),
    isCensoredForPublic: flag(
      source,
      'isCensoredForPublic',
      `posts[${index}].isCensoredForPublic`
    ),
    ethicalScore: finite(source, 'ethicalScore', `posts[${index}].ethicalScore`),
    riskScore: finite(source, 'riskScore', `posts[${index}].riskScore`),
    engagement: Object.freeze({
      tachidos: count(engagement, 'tachidos', `posts[${index}].engagement.tachidos`),
      tadehuevs: count(engagement, 'tadehuevs', `posts[${index}].engagement.tadehuevs`),
      comments: count(engagement, 'comments', `posts[${index}].engagement.comments`),
      shares: count(engagement, 'shares', `posts[${index}].engagement.shares`),
      creatorRevenueMinor: count(
        engagement,
        'creatorRevenueMinor',
        `posts[${index}].engagement.creatorRevenueMinor`
      ),
      platformRevenueMinor: count(
        engagement,
        'platformRevenueMinor',
        `posts[${index}].engagement.platformRevenueMinor`
      ),
      badgesRevenueMinor: count(
        engagement,
        'badgesRevenueMinor',
        `posts[${index}].engagement.badgesRevenueMinor`
      ),
    }),
    ...(governance ? { governance } : {}),
  });
}

function parseViewer(value: unknown): ViewerContext {
  if (value === undefined) {
    return Object.freeze({
      viewerId: null,
      subscriptions: Object.freeze([]),
      paidUnlocks: Object.freeze([]),
    });
  }
  const source = record(value, 'viewer');
  const viewerId = source.viewerId;
  if (viewerId !== null && typeof viewerId !== 'string') {
    throw new InputError('viewer.viewerId debe ser texto o null.');
  }
  const isModerator = source.isModerator;
  if (isModerator !== undefined && typeof isModerator !== 'boolean') {
    throw new InputError('viewer.isModerator debe ser booleano.');
  }
  return Object.freeze({
    viewerId: viewerId ?? null,
    subscriptions: stringList(source.subscriptions, 'viewer.subscriptions'),
    paidUnlocks: stringList(source.paidUnlocks, 'viewer.paidUnlocks'),
    ...(isModerator === undefined ? {} : { isModerator }),
  });
}

export function registerSocialWallRoutes(deps: SocialWallRouteDeps): void {
  const { app, enforceRateLimit, rateLimiter } = deps;

  const capabilities: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    if (!enforceRateLimit(req, res, rateLimiter, 'social-wall')) return;
    res.json({ success: true, ...socialWallSummary() });
  };

  const superlikeQuote: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!enforceRateLimit(req, res, rateLimiter, 'social-wall-quote')) return;
    try {
      const body = asRecord(req.body) ?? {};
      const priceMinor =
        body.priceMinor === undefined
          ? undefined
          : count(body, 'priceMinor', 'priceMinor');
      const platformFeeBps =
        body.platformFeeBps === undefined
          ? undefined
          : count(body, 'platformFeeBps', 'platformFeeBps');
      const quote = quoteSuperlike(priceMinor, platformFeeBps);
      res.json({ success: true, version: SOCIAL_WALL_ROUTES_VERSION, quote });
    } catch (error) {
      if (error instanceof InputError) {
        res.status(400).json({ success: false, error: 'SOCIAL_WALL_QUOTE_INVALID' });
        return;
      }
      res.status(400).json({ success: false, error: 'SOCIAL_WALL_QUOTE_OUT_OF_RANGE' });
    }
  };

  const feedPreview: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!enforceRateLimit(req, res, rateLimiter, 'social-wall-feed')) return;
    try {
      const body = record(req.body, 'body');
      const posts = body.posts;
      if (!Array.isArray(posts) || posts.length > FEED_MAX_INPUT_POSTS) {
        throw new InputError(`posts debe ser un arreglo de hasta ${FEED_MAX_INPUT_POSTS}.`);
      }
      const limit =
        body.limit === undefined ? undefined : count(body, 'limit', 'limit');
      const viewer = parseViewer(body.viewer);
      const parsed = Object.freeze(posts.map((post, index) => parsePost(post, index)));
      const feed = rankFeed(parsed, viewer, limit);
      res.json({
        success: true,
        version: SOCIAL_WALL_ROUTES_VERSION,
        disclosure: SOCIAL_WALL_DISCLOSURE,
        count: feed.length,
        feed,
        fundsMoved: false,
      });
    } catch {
      res.status(400).json({ success: false, error: 'SOCIAL_WALL_INPUT_INVALID' });
    }
  };

  app.get('/api/v1/social-wall/capabilities', capabilities);
  app.post('/api/v1/social-wall/superlike-quote', superlikeQuote);
  app.post('/api/v1/social-wall/feed-preview', feedPreview);
}
