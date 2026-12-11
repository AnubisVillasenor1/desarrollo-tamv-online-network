/**
 * SOCIAL WALL — núcleo determinista de visibilidad, superlikes y ranking.
 *
 * Origen: `ecosistema-nextgen-tamv/CORE/ai/tamv-social-wall.ts` (estado SPECIFIED).
 * Se porta SOLO la lógica verificable: resolución de visibilidad, cotización de
 * superlike, puntuación de comentarios y orden del feed. No se portan blockchain,
 * tokens, NFT, wallets, WebXR ni promesas de liquidación.
 *
 * Invariantes (CAPABILITY ≠ AUTHORITY ≠ EXECUTION):
 * - Cotizar y aplicar un superlike calcula un estado; NO cobra, NO debita y NO
 *   transfiere. Todo resultado declara `fundsMoved: false`.
 * - Los importes son centavos enteros de USD. No entra punto flotante en dinero.
 * - El peso de gobernanza es una señal de ranking advisory; no emite votos ni
 *   representa un token negociable.
 * - `applySuperlike` devuelve un post nuevo; no muta la entrada.
 */
import { splitPlatformRevenue, type PlatformRevenueAllocation } from './revenue-share';

export const SOCIAL_WALL_VERSION = 'social-wall-v1.0.0' as const;
export const SOCIAL_WALL_DISCLOSURE =
  'CAPABILITY ≠ AUTHORITY ≠ EXECUTION: el muro calcula visibilidad y reparto; no cobra, no emite tokens ni mueve fondos.' as const;

export type VisibilityMode =
  | 'PUBLIC_FREE'
  | 'LOCKED_PREVIEW'
  | 'SUBSCRIBERS_ONLY'
  | 'OWNER_ONLY';

export type CurationStatus = 'PENDING' | 'APPROVED' | 'FLAGGED' | 'SANCTIONED';

export const VISIBILITY_MODES: readonly VisibilityMode[] = Object.freeze([
  'PUBLIC_FREE',
  'LOCKED_PREVIEW',
  'SUBSCRIBERS_ONLY',
  'OWNER_ONLY',
]);

export const CURATION_STATUSES: readonly CurationStatus[] = Object.freeze([
  'PENDING',
  'APPROVED',
  'FLAGGED',
  'SANCTIONED',
]);

export const SUPERLIKE_DEFAULT_PRICE_MINOR = 500;
export const SUPERLIKE_MIN_PRICE_MINOR = 100;
export const SUPERLIKE_MAX_PRICE_MINOR = 100_000;
export const SUPERLIKE_DEFAULT_PLATFORM_FEE_BPS = 2_500;
export const SUPERLIKE_MIN_PLATFORM_FEE_BPS = 2_000;
export const SUPERLIKE_MAX_PLATFORM_FEE_BPS = 5_000;
export const FEED_DEFAULT_LIMIT = 50;
export const FEED_MAX_LIMIT = 200;
export const FEED_MAX_INPUT_POSTS = 50;

export interface PostEngagement {
  readonly tachidos: number;
  readonly tadehuevs: number;
  readonly comments: number;
  readonly shares: number;
  readonly creatorRevenueMinor: number;
  readonly platformRevenueMinor: number;
  readonly badgesRevenueMinor: number;
}

export interface PostGovernance {
  /** Peso advisory de gobernanza; puede ser negativo. No es un token. */
  readonly weight: number;
  readonly curationStatus: CurationStatus;
}

export interface SocialPost {
  readonly id: string;
  readonly authorId: string;
  readonly createdAt: string;
  readonly visibility: VisibilityMode;
  readonly unlockPriceMinor?: number;
  readonly isCensoredForPublic: boolean;
  readonly ethicalScore: number;
  readonly riskScore: number;
  readonly engagement: PostEngagement;
  readonly governance?: PostGovernance;
}

export interface ViewerContext {
  readonly viewerId: string | null;
  readonly subscriptions: readonly string[];
  readonly paidUnlocks: readonly string[];
  /** Moderación humana/automática: puede revisar el contenido completo. */
  readonly isModerator?: boolean;
}

export type VisibilityReason =
  | 'author'
  | 'moderator'
  | 'censored'
  | 'public'
  | 'paid_unlock'
  | 'subscriber'
  | 'paywall'
  | 'owner_only';

export interface VisibilityDecision {
  readonly canViewFull: boolean;
  readonly showBlur: boolean;
  readonly showPaywallBanner: boolean;
  readonly showCensoredNotice: boolean;
  readonly reason: VisibilityReason;
}

export interface SuperlikeQuote {
  readonly priceMinor: number;
  readonly currency: 'usd';
  readonly platformFeeBps: number;
  readonly platformFeeMinor: number;
  /** Parte del creador; `creatorMinor + platformFeeMinor === priceMinor`. */
  readonly creatorMinor: number;
  /** Reparto 20/30/50 de la comisión de plataforma. */
  readonly allocation: PlatformRevenueAllocation;
  readonly fundsMoved: false;
  readonly disclosure: string;
}

export interface SuperlikeApplication {
  readonly post: SocialPost;
  readonly fundsMoved: false;
  readonly disclosure: string;
}

export interface CommentBadge {
  readonly id: string;
  readonly name: string;
  /** Precio en centavos enteros de USD. */
  readonly priceMinor: number;
  /** Incremento entero sobre la prioridad del comentario. */
  readonly priorityBoost: number;
}

export interface SocialComment {
  readonly id: string;
  readonly postId: string;
  readonly authorId: string;
  readonly createdAt: string;
  readonly tachidos: number;
  readonly tadehuevs: number;
  readonly badgeId?: string;
}

export interface RankedComment {
  readonly comment: SocialComment;
  readonly score: number;
}

export interface RankedPost {
  readonly post: SocialPost;
  readonly visibility: VisibilityDecision;
  readonly score: number;
}

export interface BadgeQuote {
  readonly badgeId: string;
  readonly priceMinor: number;
  readonly creatorMinor: 0;
  readonly platformRevenueMinor: number;
  readonly currency: 'usd';
  readonly fundsMoved: false;
  readonly disclosure: string;
}

export interface SocialWallSummary {
  readonly version: typeof SOCIAL_WALL_VERSION;
  readonly disclosure: string;
  readonly visibilityModes: readonly VisibilityMode[];
  readonly superlike: {
    readonly defaultPriceMinor: number;
    readonly minPriceMinor: number;
    readonly maxPriceMinor: number;
    readonly defaultPlatformFeeBps: number;
    readonly minPlatformFeeBps: number;
    readonly maxPlatformFeeBps: number;
  };
  readonly feed: {
    readonly defaultLimit: number;
    readonly maxLimit: number;
    readonly maxInputPosts: number;
  };
  readonly fundsMoved: false;
}

function assertSafeIntegerInRange(name: string, value: number, min: number, max: number): void {
  if (!Number.isSafeInteger(value) || value < min || value > max) {
    throw new Error(`SOCIAL_WALL_INVALID_NUMBER: ${name} fuera de [${min}, ${max}].`);
  }
}

function assertCount(name: string, value: number): void {
  assertSafeIntegerInRange(name, value, 0, Number.MAX_SAFE_INTEGER);
}

function assertString(name: string, value: string): void {
  if (typeof value !== 'string' || value.trim().length === 0) {
    throw new Error(`SOCIAL_WALL_INVALID_STRING: ${name} vacío.`);
  }
}

function assertFinite(name: string, value: number): void {
  if (typeof value !== 'number' || !Number.isFinite(value)) {
    throw new Error(`SOCIAL_WALL_INVALID_NUMBER: ${name} no finito.`);
  }
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function assertEngagement(engagement: PostEngagement): void {
  assertCount('engagement.tachidos', engagement.tachidos);
  assertCount('engagement.tadehuevs', engagement.tadehuevs);
  assertCount('engagement.comments', engagement.comments);
  assertCount('engagement.shares', engagement.shares);
  assertCount('engagement.creatorRevenueMinor', engagement.creatorRevenueMinor);
  assertCount('engagement.platformRevenueMinor', engagement.platformRevenueMinor);
  assertCount('engagement.badgesRevenueMinor', engagement.badgesRevenueMinor);
}

function assertPostShape(post: SocialPost): void {
  assertString('post.id', post.id);
  assertString('post.authorId', post.authorId);
  assertString('post.createdAt', post.createdAt);
  if (!VISIBILITY_MODES.includes(post.visibility)) {
    throw new Error(`SOCIAL_WALL_INVALID_VISIBILITY: ${String(post.visibility)}.`);
  }
  if (post.unlockPriceMinor !== undefined) {
    assertCount('post.unlockPriceMinor', post.unlockPriceMinor);
  }
  if (typeof post.isCensoredForPublic !== 'boolean') {
    throw new Error('SOCIAL_WALL_INVALID_CENSOR_FLAG.');
  }
  assertFinite('post.ethicalScore', post.ethicalScore);
  assertFinite('post.riskScore', post.riskScore);
  assertEngagement(post.engagement);
  if (post.governance) {
    assertFinite('post.governance.weight', post.governance.weight);
    if (!CURATION_STATUSES.includes(post.governance.curationStatus)) {
      throw new Error(`SOCIAL_WALL_INVALID_CURATION: ${String(post.governance.curationStatus)}.`);
    }
  }
}

function assertCommentShape(comment: SocialComment): void {
  assertString('comment.id', comment.id);
  assertString('comment.postId', comment.postId);
  assertString('comment.authorId', comment.authorId);
  assertString('comment.createdAt', comment.createdAt);
  assertCount('comment.tachidos', comment.tachidos);
  assertCount('comment.tadehuevs', comment.tadehuevs);
}

function assertBadgeShape(badge: CommentBadge): void {
  assertString('badge.id', badge.id);
  assertString('badge.name', badge.name);
  assertSafeIntegerInRange('badge.priceMinor', badge.priceMinor, 1, Number.MAX_SAFE_INTEGER);
  assertSafeIntegerInRange('badge.priorityBoost', badge.priorityBoost, 0, 1_000_000);
}

/** Resuelve qué ve un viewer sin conceder acceso ni ejecutar efectos. */
export function resolveVisibility(post: SocialPost, viewer: ViewerContext): VisibilityDecision {
  assertPostShape(post);
  const isAuthor = viewer.viewerId !== null && post.authorId === viewer.viewerId;
  if (isAuthor) {
    return Object.freeze({
      canViewFull: true,
      showBlur: false,
      showPaywallBanner: false,
      showCensoredNotice: post.isCensoredForPublic,
      reason: 'author',
    });
  }

  if (viewer.isModerator === true) {
    return Object.freeze({
      canViewFull: true,
      showBlur: false,
      showPaywallBanner: false,
      showCensoredNotice: post.isCensoredForPublic,
      reason: 'moderator',
    });
  }

  const hasPaidUnlock = viewer.paidUnlocks.includes(post.id);
  const isSubscriber =
    viewer.viewerId !== null && viewer.subscriptions.includes(post.authorId);

  if (post.isCensoredForPublic && !hasPaidUnlock) {
    return Object.freeze({
      canViewFull: false,
      showBlur: true,
      showPaywallBanner: true,
      showCensoredNotice: true,
      reason: 'censored',
    });
  }

  switch (post.visibility) {
    case 'PUBLIC_FREE':
      return Object.freeze({
        canViewFull: true,
        showBlur: false,
        showPaywallBanner: false,
        showCensoredNotice: post.isCensoredForPublic,
        reason: 'public',
      });
    case 'LOCKED_PREVIEW':
      if (hasPaidUnlock) {
        return Object.freeze({
          canViewFull: true,
          showBlur: false,
          showPaywallBanner: false,
          showCensoredNotice: post.isCensoredForPublic,
          reason: 'paid_unlock',
        });
      }
      return Object.freeze({
        canViewFull: false,
        showBlur: true,
        showPaywallBanner: true,
        showCensoredNotice: post.isCensoredForPublic,
        reason: 'paywall',
      });
    case 'SUBSCRIBERS_ONLY':
      if (isSubscriber) {
        return Object.freeze({
          canViewFull: true,
          showBlur: false,
          showPaywallBanner: false,
          showCensoredNotice: post.isCensoredForPublic,
          reason: 'subscriber',
        });
      }
      return Object.freeze({
        canViewFull: false,
        showBlur: true,
        showPaywallBanner: true,
        showCensoredNotice: post.isCensoredForPublic,
        reason: 'paywall',
      });
    case 'OWNER_ONLY':
      return Object.freeze({
        canViewFull: false,
        showBlur: true,
        showPaywallBanner: false,
        showCensoredNotice: false,
        reason: 'owner_only',
      });
    default:
      throw new Error(`SOCIAL_WALL_INVALID_VISIBILITY: ${String(post.visibility)}.`);
  }
}

/** Cotiza un superlike con reparto exacto; no mueve fondos. */
export function quoteSuperlike(
  priceMinor: number = SUPERLIKE_DEFAULT_PRICE_MINOR,
  platformFeeBps: number = SUPERLIKE_DEFAULT_PLATFORM_FEE_BPS
): SuperlikeQuote {
  assertSafeIntegerInRange(
    'priceMinor',
    priceMinor,
    SUPERLIKE_MIN_PRICE_MINOR,
    SUPERLIKE_MAX_PRICE_MINOR
  );
  assertSafeIntegerInRange(
    'platformFeeBps',
    platformFeeBps,
    SUPERLIKE_MIN_PLATFORM_FEE_BPS,
    SUPERLIKE_MAX_PLATFORM_FEE_BPS
  );
  const platformFeeMinor = Number(
    (BigInt(priceMinor) * BigInt(platformFeeBps)) / 10_000n
  );
  const creatorMinor = priceMinor - platformFeeMinor;
  return Object.freeze({
    priceMinor,
    currency: 'usd' as const,
    platformFeeBps,
    platformFeeMinor,
    creatorMinor,
    allocation: splitPlatformRevenue(platformFeeMinor),
    fundsMoved: false as const,
    disclosure: SOCIAL_WALL_DISCLOSURE,
  });
}

/** Aplica un superlike ya cotizado al estado del post. No cobra ni transfiere. */
export function applySuperlike(post: SocialPost, quote: SuperlikeQuote): SuperlikeApplication {
  assertPostShape(post);
  assertSafeIntegerInRange(
    'quote.priceMinor',
    quote.priceMinor,
    SUPERLIKE_MIN_PRICE_MINOR,
    SUPERLIKE_MAX_PRICE_MINOR
  );
  if (
    !Number.isSafeInteger(quote.creatorMinor) ||
    quote.creatorMinor < 0 ||
    !Number.isSafeInteger(quote.platformFeeMinor) ||
    quote.platformFeeMinor < 0 ||
    quote.creatorMinor + quote.platformFeeMinor !== quote.priceMinor
  ) {
    throw new Error('SOCIAL_WALL_INVALID_QUOTE: el reparto no suma el precio.');
  }
  return Object.freeze({
    post: Object.freeze({
      ...post,
      engagement: Object.freeze({
        ...post.engagement,
        tadehuevs: post.engagement.tadehuevs + 1,
        creatorRevenueMinor: post.engagement.creatorRevenueMinor + quote.creatorMinor,
        platformRevenueMinor: post.engagement.platformRevenueMinor + quote.platformFeeMinor,
      }),
    }),
    fundsMoved: false as const,
    disclosure: SOCIAL_WALL_DISCLOSURE,
  });
}

/** Tachido gratuito (like). */
export function applyTachido(post: SocialPost): SocialPost {
  assertPostShape(post);
  return Object.freeze({
    ...post,
    engagement: Object.freeze({
      ...post.engagement,
      tachidos: post.engagement.tachidos + 1,
    }),
  });
}

/** Registra un comentario en el contador del post. */
export function registerComment(post: SocialPost): SocialPost {
  assertPostShape(post);
  return Object.freeze({
    ...post,
    engagement: Object.freeze({
      ...post.engagement,
      comments: post.engagement.comments + 1,
    }),
  });
}

/** Registra una compartición en el contador del post. */
export function registerShare(post: SocialPost): SocialPost {
  assertPostShape(post);
  return Object.freeze({
    ...post,
    engagement: Object.freeze({
      ...post.engagement,
      shares: post.engagement.shares + 1,
    }),
  });
}

/** Cotiza una insignia de comentario; el 100 % va a plataforma. */
export function quoteBadge(badge: CommentBadge): BadgeQuote {
  assertBadgeShape(badge);
  return Object.freeze({
    badgeId: badge.id,
    priceMinor: badge.priceMinor,
    creatorMinor: 0 as const,
    platformRevenueMinor: badge.priceMinor,
    currency: 'usd' as const,
    fundsMoved: false as const,
    disclosure: SOCIAL_WALL_DISCLOSURE,
  });
}

/** Prioridad determinista de un comentario (engagement + insignia). */
export function commentPriorityScore(
  comment: SocialComment,
  badges: Readonly<Record<string, CommentBadge>>
): number {
  assertCommentShape(comment);
  const badge = comment.badgeId ? badges[comment.badgeId] : undefined;
  if (badge) assertBadgeShape(badge);
  return comment.tachidos + comment.tadehuevs * 3 + (badge ? badge.priorityBoost : 0);
}

/** Ordena comentarios por prioridad; empate por fecha y luego id. */
export function rankComments(
  comments: readonly SocialComment[],
  badges: Readonly<Record<string, CommentBadge>> = {}
): readonly RankedComment[] {
  return Object.freeze(
    comments
      .map((comment) =>
        Object.freeze({
          comment,
          score: commentPriorityScore(comment, badges),
        })
      )
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.comment.createdAt !== b.comment.createdAt) {
          return a.comment.createdAt < b.comment.createdAt ? -1 : 1;
        }
        return a.comment.id < b.comment.id ? -1 : 1;
      })
  );
}

/** Puntuación entera del feed. La ética penaliza riesgo y la curación sanciona. */
export function scorePost(post: SocialPost): number {
  assertPostShape(post);
  const engagement =
    post.engagement.tachidos +
    post.engagement.tadehuevs * 4 +
    post.engagement.comments * 2 +
    post.engagement.shares * 3;
  const revenue =
    Math.floor(post.engagement.creatorRevenueMinor / 100) +
    Math.floor(post.engagement.platformRevenueMinor / 200);
  const ethics = Math.trunc(clamp(post.ethicalScore, -100, 100)) - Math.trunc(clamp(post.riskScore, 0, 100));
  const governance = post.governance
    ? Math.trunc(Math.sqrt(Math.abs(Math.trunc(post.governance.weight))))
    : 0;
  const curationPenalty =
    post.governance?.curationStatus === 'FLAGGED'
      ? -50
      : post.governance?.curationStatus === 'SANCTIONED'
        ? -200
        : 0;
  return engagement + revenue + ethics + governance + curationPenalty;
}

/** Ordena un feed con visibilidad resuelta; no oculta ni modera por sí mismo. */
export function rankFeed(
  posts: readonly SocialPost[],
  viewer: ViewerContext,
  limit: number = FEED_DEFAULT_LIMIT
): readonly RankedPost[] {
  assertSafeIntegerInRange('limit', limit, 1, FEED_MAX_LIMIT);
  return Object.freeze(
    posts
      .map((post) =>
        Object.freeze({
          post,
          visibility: resolveVisibility(post, viewer),
          score: scorePost(post),
        })
      )
      .sort((a, b) => {
        if (b.score !== a.score) return b.score - a.score;
        if (a.post.createdAt !== b.post.createdAt) {
          return a.post.createdAt < b.post.createdAt ? 1 : -1;
        }
        return a.post.id < b.post.id ? -1 : 1;
      })
      .slice(0, limit)
  );
}

export function socialWallSummary(): SocialWallSummary {
  return Object.freeze({
    version: SOCIAL_WALL_VERSION,
    disclosure: SOCIAL_WALL_DISCLOSURE,
    visibilityModes: VISIBILITY_MODES,
    superlike: Object.freeze({
      defaultPriceMinor: SUPERLIKE_DEFAULT_PRICE_MINOR,
      minPriceMinor: SUPERLIKE_MIN_PRICE_MINOR,
      maxPriceMinor: SUPERLIKE_MAX_PRICE_MINOR,
      defaultPlatformFeeBps: SUPERLIKE_DEFAULT_PLATFORM_FEE_BPS,
      minPlatformFeeBps: SUPERLIKE_MIN_PLATFORM_FEE_BPS,
      maxPlatformFeeBps: SUPERLIKE_MAX_PLATFORM_FEE_BPS,
    }),
    feed: Object.freeze({
      defaultLimit: FEED_DEFAULT_LIMIT,
      maxLimit: FEED_MAX_LIMIT,
      maxInputPosts: FEED_MAX_INPUT_POSTS,
    }),
    fundsMoved: false,
  });
}
