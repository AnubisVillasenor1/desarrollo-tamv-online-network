import { describe, expect, it } from 'vitest';
import {
  GIFT_CATALOG,
  GIFT_CATEGORIES,
  GIFT_DEFAULT_COMMISSION_BPS,
  GIFT_MAX_COMMISSION_BPS,
  GIFT_MIN_COMMISSION_BPS,
  getGift,
  giftCatalogSummary,
  listGifts,
  quoteGift,
  verifyGiftCatalog,
} from '../../src/commerce/gift-catalog';

describe('CGIFTS gift catalog', () => {
  it('has at least 30 unique, valid gifts across four categories', () => {
    expect(GIFT_CATALOG.length).toBeGreaterThanOrEqual(30);
    expect(verifyGiftCatalog()).toEqual([]);
    expect(new Set(GIFT_CATALOG.map((gift) => gift.id)).size).toBe(GIFT_CATALOG.length);
    const categories = new Set(GIFT_CATALOG.map((gift) => gift.category));
    expect([...categories].sort()).toEqual(['epic', 'legendary', 'light', 'ultra']);
  });

  it('keeps every price integer and inside its category band', () => {
    for (const gift of GIFT_CATALOG) {
      const band = GIFT_CATEGORIES[gift.category];
      expect(Number.isInteger(gift.priceMinor)).toBe(true);
      expect(gift.priceMinor).toBeGreaterThanOrEqual(band.minPriceMinor);
      expect(gift.priceMinor).toBeLessThanOrEqual(band.maxPriceMinor);
      expect(gift.effect.hapticIntensity).toBeGreaterThanOrEqual(0);
      expect(gift.effect.hapticIntensity).toBeLessThanOrEqual(1);
      expect(gift.effect.particleBudget).toBeLessThanOrEqual(2_000);
    }
  });

  it('summarizes the catalog without inventing funds movement', () => {
    const summary = giftCatalogSummary();
    expect(summary.total).toBe(GIFT_CATALOG.length);
    expect(summary.byCategory.light).toBeGreaterThan(0);
    expect(summary.byCategory.ultra).toBe(1);
    expect(summary.minPriceMinor).toBeGreaterThan(0);
    expect(summary.maxPriceMinor).toBe(30_000);
    expect(summary.fundsMoved).toBe(false);
  });

  it('filters by category, render tier and max price', () => {
    const light = listGifts({ category: 'light' });
    expect(light.length).toBeGreaterThan(0);
    expect(light.every((gift) => gift.category === 'light')).toBe(true);
    const ultra = listGifts({ renderTier: 'webxr' });
    expect(ultra.map((gift) => gift.id)).toEqual(['mini-anubis-ultra']);
    const cheap = listGifts({ maxPriceMinor: 500 });
    expect(cheap.length).toBeGreaterThan(0);
    expect(cheap.every((gift) => gift.priceMinor <= 500)).toBe(true);
  });

  it('returns undefined for an unknown gift', () => {
    expect(getGift('does-not-exist')).toBeUndefined();
  });

  it('quotes an exact split with no floating point and fundsMoved false', () => {
    const gift = getGift('mini-anubis-ultra');
    expect(gift).toBeDefined();
    const quote = quoteGift('mini-anubis-ultra');
    expect(quote.priceMinor).toBe(30_000);
    expect(quote.platformFeeBps).toBe(GIFT_DEFAULT_COMMISSION_BPS);
    expect(quote.creatorMinor + quote.platformFeeMinor).toBe(quote.priceMinor);
    const allocation = quote.allocation;
    expect(
      allocation.phoenixFundCents + allocation.infrastructureCents + allocation.daoCents
    ).toBe(quote.platformFeeMinor);
    expect(quote.fundsMoved).toBe(false);
    expect(quote.currency).toBe('usd');
  });

  it('holds the exact split for every gift and every allowed commission', () => {
    for (const gift of GIFT_CATALOG) {
      for (const bps of [GIFT_MIN_COMMISSION_BPS, 1_234, GIFT_MAX_COMMISSION_BPS]) {
        const quote = quoteGift(gift.id, bps);
        expect(quote.creatorMinor + quote.platformFeeMinor).toBe(gift.priceMinor);
        expect(quote.platformFeeMinor).toBeGreaterThanOrEqual(0);
        expect(quote.creatorMinor).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it('fails closed on unknown gifts and out-of-range commissions', () => {
    expect(() => quoteGift('does-not-exist')).toThrow(/GIFT_NOT_FOUND/);
    expect(() => quoteGift('heart-light', 999)).toThrow(/GIFT_COMMISSION_OUT_OF_RANGE/);
    expect(() => quoteGift('heart-light', 3_001)).toThrow(/GIFT_COMMISSION_OUT_OF_RANGE/);
    expect(() => quoteGift('heart-light', 1_500.5)).toThrow(/GIFT_COMMISSION_OUT_OF_RANGE/);
  });
});
