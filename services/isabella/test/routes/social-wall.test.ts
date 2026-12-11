import { describe, expect, it } from 'vitest';
import type { Application, Request, Response } from 'express';
import type { FixedWindowRateLimiter } from '../../src/security/rate-limit';
import {
  SOCIAL_WALL_PUBLIC_SURFACE,
  SOCIAL_WALL_ROUTES_VERSION,
  registerSocialWallRoutes,
} from '../../src/routes/social-wall';

type Handler = (req: Request, res: Response) => void;

interface Recorded {
  status?: number;
  body?: Record<string, unknown>;
  headers?: Record<string, string>;
}

function harness(allow = true) {
  const handlers = new Map<string, Handler>();
  const wrap =
    (method: string) =>
    (path: string, handler: Handler): void => {
      handlers.set(`${method} ${path}`, handler);
    };
  const app = { get: wrap('GET'), post: wrap('POST') } as unknown as Application;
  registerSocialWallRoutes({
    app,
    enforceRateLimit: () => allow,
    rateLimiter: {} as FixedWindowRateLimiter,
    publicSurface: SOCIAL_WALL_PUBLIC_SURFACE,
  });
  return { handlers };
}

function response(record: Recorded) {
  return {
    setHeader(name: string, value: string) {
      record.headers = { ...(record.headers ?? {}), [name]: value };
      return this;
    },
    status(code: number) {
      record.status = code;
      return this;
    },
    json(body: Record<string, unknown>) {
      record.body = body;
      return this;
    },
  } as unknown as Response;
}

function call(handlers: Map<string, Handler>, key: string, body?: unknown) {
  const handler = handlers.get(key);
  if (!handler) throw new Error(`handler not registered: ${key}`);
  const record: Recorded = {};
  handler({ body } as unknown as Request, response(record));
  return record;
}

function post(id: string, tachidos: number, visibility = 'PUBLIC_FREE') {
  return {
    id,
    authorId: 'author-1',
    createdAt: '2026-12-11T00:00:00.000Z',
    visibility,
    isCensoredForPublic: false,
    ethicalScore: 0,
    riskScore: 0,
    engagement: {
      tachidos,
      tadehuevs: 0,
      comments: 0,
      shares: 0,
      creatorRevenueMinor: 0,
      platformRevenueMinor: 0,
      badgesRevenueMinor: 0,
    },
  };
}

describe('social wall routes', () => {
  it('registers the calculation surface', () => {
    const { handlers } = harness();
    expect([...handlers.keys()].sort()).toEqual([
      'GET /api/v1/social-wall/capabilities',
      'POST /api/v1/social-wall/feed-preview',
      'POST /api/v1/social-wall/superlike-quote',
    ]);
  });

  it('publishes capabilities without funds movement', () => {
    const { handlers } = harness();
    const record = call(handlers, 'GET /api/v1/social-wall/capabilities');
    expect(record.status).toBeUndefined();
    expect(record.body).toMatchObject({
      success: true,
      version: 'social-wall-v1.0.0',
      fundsMoved: false,
    });
    expect(record.headers?.['Cache-Control']).toBe('public, max-age=60');
  });

  it('quotes a superlike exactly and fails closed on bad input', () => {
    const { handlers } = harness();
    const ok = call(handlers, 'POST /api/v1/social-wall/superlike-quote', {
      priceMinor: 1_000,
      platformFeeBps: 2_500,
    });
    const quote = ok.body?.quote as Record<string, unknown>;
    expect(quote.priceMinor).toBe(1_000);
    expect(quote.platformFeeMinor).toBe(250);
    expect(quote.creatorMinor).toBe(750);
    expect(quote.fundsMoved).toBe(false);
    expect(ok.body).toMatchObject({ success: true, version: SOCIAL_WALL_ROUTES_VERSION });

    const badType = call(handlers, 'POST /api/v1/social-wall/superlike-quote', {
      priceMinor: '500',
    });
    expect(badType.status).toBe(400);
    expect(badType.body?.error).toBe('SOCIAL_WALL_QUOTE_INVALID');

    const outOfRange = call(handlers, 'POST /api/v1/social-wall/superlike-quote', {
      platformFeeBps: 9_000,
    });
    expect(outOfRange.status).toBe(400);
    expect(outOfRange.body?.error).toBe('SOCIAL_WALL_QUOTE_OUT_OF_RANGE');
  });

  it('previews a sorted feed with resolved visibility', () => {
    const { handlers } = harness();
    const record = call(handlers, 'POST /api/v1/social-wall/feed-preview', {
      posts: [
        post('low', 1),
        post('high', 10, 'LOCKED_PREVIEW'),
      ],
      viewer: { viewerId: 'viewer-1', paidUnlocks: ['high'] },
    });
    expect(record.status).toBeUndefined();
    expect(record.body).toMatchObject({
      success: true,
      count: 2,
      fundsMoved: false,
    });
    const feed = record.body?.feed as Array<{
      post: { id: string };
      visibility: { canViewFull: boolean };
    }>;
    expect(feed.map((entry) => entry.post.id)).toEqual(['high', 'low']);
    expect(feed[0]?.visibility.canViewFull).toBe(true);
  });

  it('rejects malformed feed input and limits above the cap', () => {
    const { handlers } = harness();
    expect(
      call(handlers, 'POST /api/v1/social-wall/feed-preview', { posts: 'nope' }).body?.error
    ).toBe('SOCIAL_WALL_INPUT_INVALID');
    expect(
      call(handlers, 'POST /api/v1/social-wall/feed-preview', {
        posts: [post('a', 1)],
        limit: 201,
      }).body?.error
    ).toBe('SOCIAL_WALL_INPUT_INVALID');
    expect(
      call(handlers, 'POST /api/v1/social-wall/feed-preview', {
        posts: [{ ...post('a', 1), visibility: 'EVERYONE' }],
      }).body?.error
    ).toBe('SOCIAL_WALL_INPUT_INVALID');
  });

  it('stops before building a body when the limiter denies', () => {
    const { handlers } = harness(false);
    const record = call(handlers, 'GET /api/v1/social-wall/capabilities');
    expect(record.body).toBeUndefined();
    expect(record.headers?.['Cache-Control']).toBe('public, max-age=60');
  });
});
