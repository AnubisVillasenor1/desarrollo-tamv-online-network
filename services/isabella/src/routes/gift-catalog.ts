/**
 * Superficie de solo lectura del catálogo CGIFTS y cotización determinista.
 *
 * state: draft | engine-generated. Expone datos y cálculo; no cobra, no persiste
 * una puja y no concede autoridad. La creación o liquidación de subastas queda
 * fuera de esta superficie pública y requiere una capa autenticada aparte.
 */
import type { Application, Request, RequestHandler, Response } from 'express';
import type { FixedWindowRateLimiter } from '../security/rate-limit';
import {
  GIFT_CATEGORIES,
  GIFT_CATALOG_DISCLOSURE,
  GIFT_CATALOG_VERSION,
  getGift,
  giftCatalogSummary,
  listGifts,
  quoteGift,
  type GiftCategory,
  type GiftRenderTier,
} from '../commerce/gift-catalog';

export const GIFT_CATALOG_ROUTES_VERSION = '1.0.0' as const;
export const GIFT_CATALOG_PUBLIC_SURFACE = 'read-only-gift-catalog-and-quote' as const;

export interface GiftCatalogRouteDeps {
  readonly app: Application;
  readonly enforceRateLimit: (
    req: Request,
    res: Response,
    limiter: FixedWindowRateLimiter,
    bucket: string
  ) => boolean;
  readonly rateLimiter: FixedWindowRateLimiter;
  readonly publicSurface: typeof GIFT_CATALOG_PUBLIC_SURFACE;
}

const CATEGORIES = new Set<GiftCategory>(['light', 'epic', 'legendary', 'ultra']);
const RENDER_TIERS = new Set<GiftRenderTier>(['webxr', 'webgl3d', '2d']);

function singleQuery(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}

export function registerGiftCatalogRoutes(deps: GiftCatalogRouteDeps): void {
  const { app, enforceRateLimit, rateLimiter } = deps;

  const catalog: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    if (!enforceRateLimit(req, res, rateLimiter, 'gift-catalog')) return;
    const category = singleQuery(req.query.category);
    if (category && !CATEGORIES.has(category as GiftCategory)) {
      res.status(400).json({ success: false, error: 'GIFT_CATEGORY_INVALID' });
      return;
    }
    const renderTier = singleQuery(req.query.renderTier);
    if (renderTier && !RENDER_TIERS.has(renderTier as GiftRenderTier)) {
      res.status(400).json({ success: false, error: 'GIFT_RENDER_TIER_INVALID' });
      return;
    }
    const maxPriceRaw = singleQuery(req.query.maxPriceMinor);
    let maxPriceMinor: number | undefined;
    if (maxPriceRaw !== undefined) {
      maxPriceMinor = Number(maxPriceRaw);
      if (!Number.isInteger(maxPriceMinor) || maxPriceMinor < 0) {
        res.status(400).json({ success: false, error: 'GIFT_MAX_PRICE_INVALID' });
        return;
      }
    }
    const gifts = listGifts({
      category: category as GiftCategory | undefined,
      renderTier: renderTier as GiftRenderTier | undefined,
      maxPriceMinor,
    });
    res.json({
      success: true,
      version: GIFT_CATALOG_VERSION,
      disclosure: GIFT_CATALOG_DISCLOSURE,
      summary: giftCatalogSummary(),
      categories: GIFT_CATEGORIES,
      count: gifts.length,
      gifts,
      fundsMoved: false,
    });
  };

  const giftById: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=60');
    if (!enforceRateLimit(req, res, rateLimiter, 'gift-catalog')) return;
    const id = typeof req.params.id === 'string' ? req.params.id : '';
    const gift = getGift(id);
    if (!gift) {
      res.status(404).json({ success: false, error: 'GIFT_NOT_FOUND' });
      return;
    }
    res.json({
      success: true,
      version: GIFT_CATALOG_VERSION,
      disclosure: GIFT_CATALOG_DISCLOSURE,
      gift,
      fundsMoved: false,
    });
  };

  const quote: RequestHandler = (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    if (!enforceRateLimit(req, res, rateLimiter, 'gift-quote')) return;
    const body = (req.body ?? {}) as { giftId?: unknown; platformFeeBps?: unknown };
    if (typeof body.giftId !== 'string' || !body.giftId.trim()) {
      res.status(400).json({ success: false, error: 'GIFT_ID_REQUIRED' });
      return;
    }
    let platformFeeBps: number | undefined;
    if (body.platformFeeBps !== undefined) {
      if (
        typeof body.platformFeeBps !== 'number' ||
        !Number.isInteger(body.platformFeeBps)
      ) {
        res.status(400).json({ success: false, error: 'GIFT_COMMISSION_INVALID' });
        return;
      }
      platformFeeBps = body.platformFeeBps;
    }
    try {
      const result = quoteGift(body.giftId.trim(), platformFeeBps);
      res.json({ success: true, version: GIFT_CATALOG_ROUTES_VERSION, quote: result });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'GIFT_QUOTE_FAILED';
      if (message.startsWith('GIFT_NOT_FOUND')) {
        res.status(404).json({ success: false, error: 'GIFT_NOT_FOUND' });
        return;
      }
      if (message.startsWith('GIFT_COMMISSION_OUT_OF_RANGE')) {
        res.status(400).json({ success: false, error: 'GIFT_COMMISSION_OUT_OF_RANGE' });
        return;
      }
      res.status(500).json({ success: false, error: 'GIFT_QUOTE_FAILED' });
    }
  };

  app.get('/api/v1/gifts/catalog', catalog);
  app.get('/api/v1/gifts/catalog/:id', giftById);
  app.post('/api/v1/gifts/quote', quote);
}
