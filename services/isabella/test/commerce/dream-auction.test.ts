import { describe, expect, it } from 'vitest';
import {
  AUCTION_DEFAULT_EXTENSION_MS,
  auctionSummary,
  closeAuction,
  createAuction,
  minimumNextBidMinor,
  placeBid,
} from '../../src/commerce/dream-auction';

const OPEN = '2026-12-11T10:00:00.000Z';
const CLOSE = '2026-12-11T12:00:00.000Z';

function auction(reserveMinor = 30_000) {
  return createAuction({
    id: 'auction-1',
    giftId: 'mini-anubis-ultra',
    reserveMinor,
    opensAt: OPEN,
    closesAt: CLOSE,
  });
}

describe('gift auction (deterministic core)', () => {
  it('starts open with no bids and a positive reserve', () => {
    const state = auction();
    expect(state.status).toBe('open');
    expect(state.currentBidMinor).toBeNull();
    expect(state.bidCount).toBe(0);
    expect(state.version).toBe('gift-auction-v1.0.0');
  });

  it('rejects invalid windows and non-positive reserves', () => {
    expect(() =>
      createAuction({ id: 'a', giftId: 'g', reserveMinor: 0, opensAt: OPEN, closesAt: CLOSE })
    ).toThrow(/RESERVE/);
    expect(() =>
      createAuction({ id: 'a', giftId: 'g', reserveMinor: 100, opensAt: CLOSE, closesAt: OPEN })
    ).toThrow(/CLOSE_MUST_BE_AFTER_OPEN/);
    expect(() =>
      createAuction({ id: 'a', giftId: 'g', reserveMinor: 100, opensAt: OPEN, closesAt: 'not-a-date' })
    ).toThrow(/INVALID_CLOSESAT/);
  });

  it('computes the minimum next bid with a 5% increment rounded up', () => {
    const state = auction();
    expect(minimumNextBidMinor(state)).toBe(30_000);
    const first = placeBid(state, {
      bidderId: 'alice',
      amountMinor: 31_000,
      at: '2026-12-11T10:05:00.000Z',
    });
    expect(first.accepted).toBe(true);
    if (!first.accepted) return;
    expect(minimumNextBidMinor(first.state)).toBe(32_550);
  });

  it('rejects bids below reserve, below minimum and from the leading bidder', () => {
    const state = auction();
    const below = placeBid(state, {
      bidderId: 'alice',
      amountMinor: 29_999,
      at: '2026-12-11T10:05:00.000Z',
    });
    expect(below.accepted).toBe(false);
    if (below.accepted) return;
    expect(below.reason).toBe('amount_below_reserve');

    const accepted = placeBid(state, {
      bidderId: 'alice',
      amountMinor: 31_000,
      at: '2026-12-11T10:05:00.000Z',
    });
    expect(accepted.accepted).toBe(true);
    if (!accepted.accepted) return;

    const self = placeBid(accepted.state, {
      bidderId: 'alice',
      amountMinor: 40_000,
      at: '2026-12-11T10:06:00.000Z',
    });
    expect(self.accepted).toBe(false);
    if (self.accepted) return;
    expect(self.reason).toBe('bidder_already_leading');

    const low = placeBid(accepted.state, {
      bidderId: 'bob',
      amountMinor: 31_500,
      at: '2026-12-11T10:06:00.000Z',
    });
    expect(low.accepted).toBe(false);
    if (low.accepted) return;
    expect(low.reason).toBe('amount_below_minimum');
    expect(low.minimumMinor).toBe(32_550);
  });

  it('rejects bids after the close and extends a last-second bid', () => {
    const state = auction();
    const late = placeBid(state, {
      bidderId: 'alice',
      amountMinor: 30_000,
      at: CLOSE,
    });
    expect(late.accepted).toBe(false);
    if (late.accepted) return;
    expect(late.reason).toBe('bid_after_close');

    const snipe = placeBid(state, {
      bidderId: 'alice',
      amountMinor: 30_000,
      at: '2026-12-11T11:59:30.000Z',
    });
    expect(snipe.accepted).toBe(true);
    if (!snipe.accepted) return;
    expect(snipe.extendedByMs).toBe(AUCTION_DEFAULT_EXTENSION_MS);
    expect(Date.parse(snipe.state.closesAt)).toBe(
      Date.parse(CLOSE) + AUCTION_DEFAULT_EXTENSION_MS
    );
  });

  it('closes only after the deadline and summarizes the reserve state', () => {
    const state = auction();
    const early = closeAuction(state, '2026-12-11T11:00:00.000Z');
    expect(early.status).toBe('open');
    const after = closeAuction(state, CLOSE);
    expect(after.status).toBe('closed');
    expect(auctionSummary(state).reserveMet).toBe(false);

    const bid = placeBid(state, {
      bidderId: 'alice',
      amountMinor: 30_000,
      at: '2026-12-11T10:10:00.000Z',
    });
    expect(bid.accepted).toBe(true);
    if (!bid.accepted) return;
    const summary = auctionSummary(bid.state);
    expect(summary.reserveMet).toBe(true);
    expect(summary.minimumNextBidMinor).toBe(31_500);
    expect(summary.fundsMoved).toBe(false);
  });
});
