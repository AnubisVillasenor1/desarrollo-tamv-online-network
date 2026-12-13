/**
 * Subastas deterministas para regalos ultra (state: draft | engine-generated).
 *
 * Origen: el repositorio `ecosistema-tamv-online` describía subastas de Mini
 * Anubis Ultra con liquidación en blockchain. Aquí se implementa SOLO la lógica
 * verificable de la puja: incremento mínimo, reserva, cierre y anti-sniping.
 *
 * Invariantes (CAPABILITY ≠ AUTHORITY ≠ EXECUTION):
 * - Evaluar una puja NO cobra, NO bloquea fondos y NO liquida. `fundsMoved: false`.
 * - No hay blockchain, NFT ni custodia: una puja aceptada es un estado en memoria
 *   o en la base que el operador decida persistir. La liquidación es otra capa.
 * - Todas las fechas son ISO-8601 en UTC y todos los importes son centavos
 *   enteros de USD. Sin punto flotante.
 */

export const AUCTION_VERSION = 'gift-auction-v1.0.0' as const;
export const AUCTION_DEFAULT_INCREMENT_BPS = 500; // 5 %
export const AUCTION_DEFAULT_EXTENSION_MS = 120_000; // 2 minutos
export const AUCTION_DEFAULT_SNIPE_WINDOW_MS = 120_000;

export type AuctionStatus = 'open' | 'closed' | 'cancelled';

export interface AuctionState {
  readonly id: string;
  readonly giftId: string;
  readonly status: AuctionStatus;
  readonly reserveMinor: number;
  readonly currentBidMinor: number | null;
  readonly currentBidderId: string | null;
  readonly opensAt: string;
  readonly closesAt: string;
  readonly bidCount: number;
  readonly version: typeof AUCTION_VERSION;
}

export interface AuctionOptions {
  /** Incremento mínimo sobre la puja actual, en basis points. */
  readonly incrementBps?: number;
  /** Ventana final en la que una puja extiende el cierre. */
  readonly snipeWindowMs?: number;
  /** Extensión aplicada cuando se puja dentro de la ventana final. */
  readonly extensionMs?: number;
}

export interface BidInput {
  readonly bidderId: string;
  readonly amountMinor: number;
  /** Instante de la puja; por defecto `new Date()`. */
  readonly at?: string;
}

export type BidRejection =
  | 'auction_not_open'
  | 'bidder_already_leading'
  | 'amount_not_integer'
  | 'amount_below_reserve'
  | 'amount_below_minimum'
  | 'bid_after_close'
  | 'invalid_timestamp';

export interface BidAccepted {
  readonly accepted: true;
  readonly state: AuctionState;
  /** Milisegundos añadidos al cierre por anti-sniping (0 si no aplica). */
  readonly extendedByMs: number;
  readonly fundsMoved: false;
}

export interface BidRejected {
  readonly accepted: false;
  readonly reason: BidRejection;
  readonly minimumMinor: number;
  readonly state: AuctionState;
  readonly fundsMoved: false;
}

export type BidDecision = BidAccepted | BidRejected;

export interface CreateAuctionInput {
  readonly id: string;
  readonly giftId: string;
  readonly reserveMinor: number;
  readonly opensAt?: string;
  readonly closesAt: string;
}

function assertInteger(name: string, value: number): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`AUCTION_INVALID_${name.toUpperCase()}: ${value}`);
  }
}

function assertIso(name: string, value: string): number {
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) throw new Error(`AUCTION_INVALID_${name.toUpperCase()}: ${value}`);
  return ms;
}

export function createAuction(input: CreateAuctionInput): AuctionState {
  assertInteger('reserveMinor', input.reserveMinor);
  if (input.reserveMinor <= 0) throw new Error('AUCTION_RESERVE_MUST_BE_POSITIVE');
  const opensMs = assertIso('opensAt', input.opensAt ?? new Date().toISOString());
  const closesMs = assertIso('closesAt', input.closesAt);
  if (closesMs <= opensMs) throw new Error('AUCTION_CLOSE_MUST_BE_AFTER_OPEN');
  return Object.freeze({
    id: input.id,
    giftId: input.giftId,
    status: 'open' as const,
    reserveMinor: input.reserveMinor,
    currentBidMinor: null,
    currentBidderId: null,
    opensAt: new Date(opensMs).toISOString(),
    closesAt: new Date(closesMs).toISOString(),
    bidCount: 0,
    version: AUCTION_VERSION,
  });
}

/** Puja mínima aceptable: reserva si no hay pujas; si no, actual + incremento (redondeo hacia arriba). */
export function minimumNextBidMinor(
  state: AuctionState,
  incrementBps: number = AUCTION_DEFAULT_INCREMENT_BPS
): number {
  if (!Number.isInteger(incrementBps) || incrementBps < 0) {
    throw new Error(`AUCTION_INVALID_INCREMENT_BPS: ${incrementBps}`);
  }
  if (state.currentBidMinor === null) return state.reserveMinor;
  const increment = Number(
    (BigInt(state.currentBidMinor) * BigInt(incrementBps) + 9_999n) / 10_000n
  );
  return state.currentBidMinor + increment;
}

export function placeBid(
  state: AuctionState,
  input: BidInput,
  options: AuctionOptions = {}
): BidDecision {
  const incrementBps = options.incrementBps ?? AUCTION_DEFAULT_INCREMENT_BPS;
  const snipeWindowMs = options.snipeWindowMs ?? AUCTION_DEFAULT_SNIPE_WINDOW_MS;
  const extensionMs = options.extensionMs ?? AUCTION_DEFAULT_EXTENSION_MS;
  const minimumMinor = minimumNextBidMinor(state, incrementBps);
  const closed = (reason: BidRejection): BidRejected =>
    Object.freeze({
      accepted: false as const,
      reason,
      minimumMinor,
      state,
      fundsMoved: false as const,
    });

  if (state.status !== 'open') return closed('auction_not_open');
  if (state.currentBidderId !== null && state.currentBidderId === input.bidderId) {
    return closed('bidder_already_leading');
  }
  if (!Number.isInteger(input.amountMinor)) return closed('amount_not_integer');

  const atMs = input.at === undefined ? Date.now() : Date.parse(input.at);
  if (!Number.isFinite(atMs)) return closed('invalid_timestamp');
  const closesMs = Date.parse(state.closesAt);
  if (atMs >= closesMs) return closed('bid_after_close');

  if (state.currentBidMinor === null) {
    if (input.amountMinor < state.reserveMinor) return closed('amount_below_reserve');
  } else if (input.amountMinor < minimumMinor) {
    return closed('amount_below_minimum');
  }

  const withinSnipeWindow = closesMs - atMs <= snipeWindowMs;
  const extendedByMs = withinSnipeWindow ? extensionMs : 0;
  const nextClosesAt =
    extendedByMs > 0 ? new Date(closesMs + extendedByMs).toISOString() : state.closesAt;

  const next = Object.freeze({
    ...state,
    currentBidMinor: input.amountMinor,
    currentBidderId: input.bidderId,
    closesAt: nextClosesAt,
    bidCount: state.bidCount + 1,
  });
  return Object.freeze({
    accepted: true as const,
    state: next,
    extendedByMs,
    fundsMoved: false as const,
  });
}

export function closeAuction(state: AuctionState, at: string = new Date().toISOString()): AuctionState {
  const atMs = assertIso('at', at);
  if (state.status !== 'open') return state;
  if (atMs < Date.parse(state.closesAt)) return state;
  return Object.freeze({ ...state, status: 'closed' as const });
}

export interface AuctionSummary {
  readonly id: string;
  readonly giftId: string;
  readonly status: AuctionStatus;
  readonly reserveMinor: number;
  readonly currentBidMinor: number | null;
  readonly currentBidderId: string | null;
  readonly minimumNextBidMinor: number;
  readonly bidCount: number;
  readonly closesAt: string;
  /** Una subasta abierta sin puja todavía no alcanzó la reserva. */
  readonly reserveMet: boolean;
  readonly fundsMoved: false;
}

export function auctionSummary(state: AuctionState): AuctionSummary {
  return Object.freeze({
    id: state.id,
    giftId: state.giftId,
    status: state.status,
    reserveMinor: state.reserveMinor,
    currentBidMinor: state.currentBidMinor,
    currentBidderId: state.currentBidderId,
    minimumNextBidMinor: minimumNextBidMinor(state),
    bidCount: state.bidCount,
    closesAt: state.closesAt,
    reserveMet: state.currentBidMinor !== null && state.currentBidMinor >= state.reserveMinor,
    fundsMoved: false as const,
  });
}
