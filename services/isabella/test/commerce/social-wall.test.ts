import { describe, expect, it } from 'vitest';
import {
  FEED_MAX_LIMIT,
  SOCIAL_WALL_VERSION,
  SUPERLIKE_DEFAULT_PLATFORM_FEE_BPS,
  SUPERLIKE_DEFAULT_PRICE_MINOR,
  SUPERLIKE_MAX_PLATFORM_FEE_BPS,
  SUPERLIKE_MAX_PRICE_MINOR,
  SUPERLIKE_MIN_PLATFORM_FEE_BPS,
  SUPERLIKE_MIN_PRICE_MINOR,
  applySuperlike,
  applyTachido,
  commentPriorityScore,
  quoteBadge,
  quoteSuperlike,
  rankComments,
  rankFeed,
  registerComment,
  registerShare,
  resolveVisibility,
  scorePost,
  socialWallSummary,
  type CommentBadge,
  type PostEngagement,
  type SocialComment,
  type SocialPost,
  type ViewerContext,
} from '../../src/commerce/social-wall';

const BASE_ENGAGEMENT: PostEngagement = {
  tachidos: 0,
  tadehuevs: 0,
  comments: 0,
  shares: 0,
  creatorRevenueMinor: 0,
  platformRevenueMinor: 0,
  badgesRevenueMinor: 0,
};

function makePost(
  overrides: Partial<Omit<SocialPost, 'engagement'>> & {
    engagement?: Partial<PostEngagement>;
  } = {}
): SocialPost {
  const { engagement, ...rest } = overrides;
  return {
    id: 'post-1',
    authorId: 'author-1',
    createdAt: '2026-12-11T00:00:00.000Z',
    visibility: 'PUBLIC_FREE',
    isCensoredForPublic: false,
    ethicalScore: 0,
    riskScore: 0,
    engagement: { ...BASE_ENGAGEMENT, ...engagement },
    ...rest,
  };
}

function makeViewer(overrides: Partial<ViewerContext> = {}): ViewerContext {
  return {
    viewerId: 'viewer-1',
    subscriptions: [],
    paidUnlocks: [],
    ...overrides,
  };
}

describe('social wall visibility', () => {
  it('shows the full post to its author', () => {
    const post = makePost({ authorId: 'viewer-1', visibility: 'OWNER_ONLY' });
    const decision = resolveVisibility(post, makeViewer());
    expect(decision.canViewFull).toBe(true);
    expect(decision.reason).toBe('author');
  });

  it('shows public posts without paywall', () => {
    const decision = resolveVisibility(makePost(), makeViewer({ viewerId: null }));
    expect(decision).toMatchObject({
      canViewFull: true,
      showBlur: false,
      showPaywallBanner: false,
      reason: 'public',
    });
  });

  it('blurs locked previews until the viewer unlocks them', () => {
    const post = makePost({ id: 'locked-1', visibility: 'LOCKED_PREVIEW' });
    const locked = resolveVisibility(post, makeViewer());
    expect(locked).toMatchObject({ canViewFull: false, showBlur: true, reason: 'paywall' });
    const unlocked = resolveVisibility(
      post,
      makeViewer({ paidUnlocks: ['locked-1'] })
    );
    expect(unlocked).toMatchObject({ canViewFull: true, reason: 'paid_unlock' });
  });

  it('limits subscriber-only posts to subscribed viewers', () => {
    const post = makePost({ authorId: 'author-2', visibility: 'SUBSCRIBERS_ONLY' });
    expect(resolveVisibility(post, makeViewer()).reason).toBe('paywall');
    expect(
      resolveVisibility(post, makeViewer({ subscriptions: ['author-2'] })).reason
    ).toBe('subscriber');
  });

  it('keeps owner-only posts blurred without a paywall', () => {
    const post = makePost({ visibility: 'OWNER_ONLY' });
    expect(resolveVisibility(post, makeViewer({ viewerId: null }))).toMatchObject({
      canViewFull: false,
      showBlur: true,
      showPaywallBanner: false,
      showCensoredNotice: false,
      reason: 'owner_only',
    });
  });

  it('marks censored content and only reveals it after an unlock', () => {
    const post = makePost({ id: 'censored-1', isCensoredForPublic: true });
    expect(resolveVisibility(post, makeViewer())).toMatchObject({
      canViewFull: false,
      showBlur: true,
      showCensoredNotice: true,
      reason: 'censored',
    });
    expect(
      resolveVisibility(post, makeViewer({ paidUnlocks: ['censored-1'] })).canViewFull
    ).toBe(true);
  });

  it('lets moderators review the full content', () => {
    const post = makePost({ visibility: 'OWNER_ONLY', isCensoredForPublic: true });
    expect(resolveVisibility(post, makeViewer({ isModerator: true }))).toMatchObject({
      canViewFull: true,
      reason: 'moderator',
      showCensoredNotice: true,
    });
  });
});

describe('social wall superlike quote', () => {
  it('keeps the exact split in integer cents and never moves funds', () => {
    for (const priceMinor of [
      SUPERLIKE_MIN_PRICE_MINOR,
      SUPERLIKE_DEFAULT_PRICE_MINOR,
      12_345,
      SUPERLIKE_MAX_PRICE_MINOR,
    ]) {
      for (const bps of [
        SUPERLIKE_MIN_PLATFORM_FEE_BPS,
        SUPERLIKE_DEFAULT_PLATFORM_FEE_BPS,
        3_333,
        SUPERLIKE_MAX_PLATFORM_FEE_BPS,
      ]) {
        const quote = quoteSuperlike(priceMinor, bps);
        expect(quote.priceMinor).toBe(priceMinor);
        expect(quote.platformFeeBps).toBe(bps);
        expect(quote.creatorMinor + quote.platformFeeMinor).toBe(priceMinor);
        expect(quote.creatorMinor).toBeGreaterThanOrEqual(0);
        expect(quote.platformFeeMinor).toBeGreaterThanOrEqual(0);
        expect(
          quote.allocation.phoenixFundCents +
            quote.allocation.infrastructureCents +
            quote.allocation.daoCents
        ).toBe(quote.platformFeeMinor);
        expect(quote.fundsMoved).toBe(false);
        expect(quote.currency).toBe('usd');
      }
    }
  });

  it('defaults to the documented price and fee', () => {
    const quote = quoteSuperlike();
    expect(quote.priceMinor).toBe(SUPERLIKE_DEFAULT_PRICE_MINOR);
    expect(quote.platformFeeBps).toBe(SUPERLIKE_DEFAULT_PLATFORM_FEE_BPS);
  });

  it('rejects prices and fees outside the allowed range', () => {
    expect(() => quoteSuperlike(SUPERLIKE_MIN_PRICE_MINOR - 1)).toThrow(
      /SOCIAL_WALL_INVALID_NUMBER/
    );
    expect(() => quoteSuperlike(SUPERLIKE_MAX_PRICE_MINOR + 1)).toThrow(
      /SOCIAL_WALL_INVALID_NUMBER/
    );
    expect(() => quoteSuperlike(500.5)).toThrow(/SOCIAL_WALL_INVALID_NUMBER/);
    expect(() => quoteSuperlike(500, SUPERLIKE_MIN_PLATFORM_FEE_BPS - 1)).toThrow(
      /SOCIAL_WALL_INVALID_NUMBER/
    );
    expect(() => quoteSuperlike(500, SUPERLIKE_MAX_PLATFORM_FEE_BPS + 1)).toThrow(
      /SOCIAL_WALL_INVALID_NUMBER/
    );
  });

  it('applies a quoted superlike without mutating the input or moving funds', () => {
    const post = makePost();
    const quote = quoteSuperlike(1_000, 2_500);
    const result = applySuperlike(post, quote);
    expect(result.fundsMoved).toBe(false);
    expect(result.post.engagement.tadehuevs).toBe(1);
    expect(result.post.engagement.creatorRevenueMinor).toBe(quote.creatorMinor);
    expect(result.post.engagement.platformRevenueMinor).toBe(quote.platformFeeMinor);
    expect(post.engagement.tadehuevs).toBe(0);
    expect(post.engagement.creatorRevenueMinor).toBe(0);
  });

  it('rejects an inconsistent quote', () => {
    const quote = { ...quoteSuperlike(500), platformFeeMinor: 1 };
    expect(() => applySuperlike(makePost(), quote)).toThrow(/SOCIAL_WALL_INVALID_QUOTE/);
  });
});

describe('social wall engagement counters', () => {
  it('increments tachidos, comments and shares without mutating the input', () => {
    const post = makePost();
    const liked = applyTachido(post);
    expect(liked.engagement.tachidos).toBe(1);
    expect(post.engagement.tachidos).toBe(0);
    expect(registerComment(liked).engagement.comments).toBe(1);
    expect(registerShare(liked).engagement.shares).toBe(1);
  });
});

describe('social wall comment ranking', () => {
  const badges: Record<string, CommentBadge> = {
    gold: { id: 'gold', name: 'Oro', priceMinor: 500, priorityBoost: 20 },
    silver: { id: 'silver', name: 'Plata', priceMinor: 300, priorityBoost: 5 },
  };

  function comment(overrides: Partial<SocialComment> = {}): SocialComment {
    return {
      id: 'comment-1',
      postId: 'post-1',
      authorId: 'author-1',
      createdAt: '2026-12-11T00:00:00.000Z',
      tachidos: 0,
      tadehuevs: 0,
      ...overrides,
    };
  }

  it('adds the badge boost to the engagement score', () => {
    expect(commentPriorityScore(comment(), badges)).toBe(0);
    expect(
      commentPriorityScore(comment({ tachidos: 2, tadehuevs: 1 }), badges)
    ).toBe(5);
    expect(
      commentPriorityScore(comment({ tachidos: 2, tadehuevs: 1, badgeId: 'gold' }), badges)
    ).toBe(25);
  });

  it('ignores an unknown badge id', () => {
    expect(commentPriorityScore(comment({ badgeId: 'missing' }), badges)).toBe(0);
  });

  it('sorts by score, then oldest first, then id', () => {
    const ranked = rankComments(
      [
        comment({ id: 'b', tachidos: 5, createdAt: '2026-12-11T00:00:02.000Z' }),
        comment({ id: 'c', tachidos: 5, createdAt: '2026-12-11T00:00:01.000Z' }),
        comment({ id: 'a', tachidos: 5, createdAt: '2026-12-11T00:00:01.000Z' }),
        comment({ id: 'd', tachidos: 1, badgeId: 'gold' }),
      ],
      badges
    );
    expect(ranked.map((entry) => entry.comment.id)).toEqual(['d', 'a', 'c', 'b']);
  });

  it('quotes a badge with all revenue to the platform and no funds moved', () => {
    const quote = quoteBadge(badges.gold);
    expect(quote).toMatchObject({
      badgeId: 'gold',
      priceMinor: 500,
      creatorMinor: 0,
      platformRevenueMinor: 500,
      fundsMoved: false,
      currency: 'usd',
    });
    expect(() =>
      quoteBadge({ id: 'x', name: 'X', priceMinor: 0, priorityBoost: 0 })
    ).toThrow(/SOCIAL_WALL_INVALID_NUMBER/);
  });
});

describe('social wall feed ranking', () => {
  it('is deterministic and penalizes flagged or sanctioned curation', () => {
    const base = makePost({ id: 'base', engagement: { tachidos: 10 } });
    const flagged = makePost({
      id: 'flagged',
      engagement: { tachidos: 10 },
      governance: { weight: 0, curationStatus: 'FLAGGED' },
    });
    const sanctioned = makePost({
      id: 'sanctioned',
      engagement: { tachidos: 10 },
      governance: { weight: 0, curationStatus: 'SANCTIONED' },
    });
    expect(scorePost(base)).toBe(10);
    expect(scorePost(flagged)).toBe(10 - 50);
    expect(scorePost(sanctioned)).toBe(10 - 200);
  });

  it('sorts by score, then newest, then id, and honors the limit', () => {
    const viewer = makeViewer();
    const feed = rankFeed(
      [
        makePost({ id: 'old-high', createdAt: '2026-12-11T00:00:00.000Z', engagement: { tachidos: 10 } }),
        makePost({ id: 'new-high', createdAt: '2026-12-11T00:00:01.000Z', engagement: { tachidos: 10 } }),
        makePost({ id: 'low', createdAt: '2026-12-11T00:00:02.000Z', engagement: { tachidos: 1 } }),
      ],
      viewer,
      2
    );
    expect(feed.map((entry) => entry.post.id)).toEqual(['new-high', 'old-high']);
    expect(feed[0]?.visibility.canViewFull).toBe(true);
  });

  it('agrees with the visibility decision for each ranked post', () => {
    const viewer = makeViewer({ paidUnlocks: ['unlocked'] });
    const feed = rankFeed(
      [
        makePost({ id: 'unlocked', visibility: 'LOCKED_PREVIEW' }),
        makePost({ id: 'locked', visibility: 'LOCKED_PREVIEW' }),
      ],
      viewer
    );
    const byId = new Map(feed.map((entry) => [entry.post.id, entry.visibility]));
    expect(byId.get('unlocked')?.canViewFull).toBe(true);
    expect(byId.get('locked')?.canViewFull).toBe(false);
  });

  it('rejects limits outside 1..FEED_MAX_LIMIT', () => {
    expect(() => rankFeed([], makeViewer(), 0)).toThrow(/SOCIAL_WALL_INVALID_NUMBER/);
    expect(() => rankFeed([], makeViewer(), FEED_MAX_LIMIT + 1)).toThrow(
      /SOCIAL_WALL_INVALID_NUMBER/
    );
  });
});

describe('social wall summary', () => {
  it('publishes limits, disclosure and fundsMoved=false', () => {
    const summary = socialWallSummary();
    expect(summary.version).toBe(SOCIAL_WALL_VERSION);
    expect(summary.fundsMoved).toBe(false);
    expect(summary.visibilityModes).toEqual([
      'PUBLIC_FREE',
      'LOCKED_PREVIEW',
      'SUBSCRIBERS_ONLY',
      'OWNER_ONLY',
    ]);
    expect(summary.superlike.defaultPriceMinor).toBe(SUPERLIKE_DEFAULT_PRICE_MINOR);
    expect(summary.superlike.minPlatformFeeBps).toBe(SUPERLIKE_MIN_PLATFORM_FEE_BPS);
    expect(summary.feed.maxInputPosts).toBeGreaterThan(0);
    expect(summary.disclosure).toMatch(/mueve fondos/);
  });
});
