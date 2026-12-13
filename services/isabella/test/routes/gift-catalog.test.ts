import { describe, expect, it } from 'vitest';
import type { Application, Request, Response } from 'express';
import type { FixedWindowRateLimiter } from '../../src/security/rate-limit';
import {
  GIFT_CATALOG_PUBLIC_SURFACE,
  GIFT_CATALOG_ROUTES_VERSION,
  registerGiftCatalogRoutes,
} from '../../src/routes/gift-catalog';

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
  registerGiftCatalogRoutes({
    app,
    enforceRateLimit: () => allow,
    rateLimiter: {} as FixedWindowRateLimiter,
    publicSurface: GIFT_CATALOG_PUBLIC_SURFACE,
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

function call(
  handlers: Map<string, Handler>,
  key: string,
  input: { params?: Record<string, string>; query?: Record<string, unknown>; body?: unknown } = {}
) {
  const handler = handlers.get(key);
  if (!handler) throw new Error(`handler not registered: ${key}`);
  const record: Recorded = {};
  handler(
    { params: input.params ?? {}, query: input.query ?? {}, body: input.body } as unknown as Request,
    response(record)
  );
  return record;
}

describe('gift catalog routes', () => {
  it('registers the read-only surface and the quote endpoint', () => {
    const { handlers } = harness();
    expect([...handlers.keys()].sort()).toEqual([
      'GET /api/v1/gifts/catalog',
      'GET /api/v1/gifts/catalog/:id',
      'POST /api/v1/gifts/quote',
    ]);
  });

  it('lists gifts with the summary and no funds movement', () => {
    const { handlers } = harness();
    const record = call(handlers, 'GET /api/v1/gifts/catalog');
    expect(record.status).toBeUndefined();
    const body = record.body as Record<string, unknown>;
    expect(body.success).toBe(true);
    expect(body.fundsMoved).toBe(false);
    expect(Array.isArray(body.gifts)).toBe(true);
    expect((body.gifts as unknown[]).length).toBeGreaterThanOrEqual(30);
    expect(body.version).toBe('cgifts-catalog-v1.0.0');
  });

  it('filters by category and rejects an unknown category', () => {
    const { handlers } = harness();
    const ok = call(handlers, 'GET /api/v1/gifts/catalog', { query: { category: 'legendary' } });
    const okBody = ok.body as Record<string, unknown>;
    expect((okBody.gifts as Array<{ category: string }>).every((g) => g.category === 'legendary')).toBe(
      true
    );
    const bad = call(handlers, 'GET /api/v1/gifts/catalog', { query: { category: 'platinum' } });
    expect(bad.status).toBe(400);
    expect((bad.body as Record<string, unknown>).error).toBe('GIFT_CATEGORY_INVALID');
  });

  it('returns a gift by id and 404 for an unknown id', () => {
    const { handlers } = harness();
    const ok = call(handlers, 'GET /api/v1/gifts/catalog/:id', {
      params: { id: 'mini-anubis-ultra' },
    });
    const gift = (ok.body as Record<string, unknown>).gift as Record<string, unknown>;
    expect(gift.name).toBe('Mini Anubis Ultra');
    const missing = call(handlers, 'GET /api/v1/gifts/catalog/:id', { params: { id: 'nope' } });
    expect(missing.status).toBe(404);
  });

  it('quotes exactly and fails closed on bad input', () => {
    const { handlers } = harness();
    const ok = call(handlers, 'POST /api/v1/gifts/quote', {
      body: { giftId: 'heart-light', platformFeeBps: 2_000 },
    });
    const quote = (ok.body as Record<string, unknown>).quote as Record<string, unknown>;
    expect(quote.priceMinor).toBe(199);
    expect(quote.platformFeeMinor).toBe(39);
    expect(quote.creatorMinor).toBe(160);
    expect(quote.fundsMoved).toBe(false);
    expect(ok.body).toMatchObject({ success: true, version: GIFT_CATALOG_ROUTES_VERSION });

    const missing = call(handlers, 'POST /api/v1/gifts/quote', { body: {} });
    expect(missing.status).toBe(400);
    const unknown = call(handlers, 'POST /api/v1/gifts/quote', { body: { giftId: 'nope' } });
    expect(unknown.status).toBe(404);
    const outOfRange = call(handlers, 'POST /api/v1/gifts/quote', {
      body: { giftId: 'heart-light', platformFeeBps: 9_000 },
    });
    expect(outOfRange.status).toBe(400);
    expect((outOfRange.body as Record<string, unknown>).error).toBe(
      'GIFT_COMMISSION_OUT_OF_RANGE'
    );
  });

  it('stops before building a body when the limiter denies', () => {
    const { handlers } = harness(false);
    const record = call(handlers, 'GET /api/v1/gifts/catalog');
    expect(record.body).toBeUndefined();
    expect(record.headers?.['Cache-Control']).toBe('public, max-age=60');
  });
});
