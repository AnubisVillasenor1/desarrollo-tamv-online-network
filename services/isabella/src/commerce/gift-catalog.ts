/**
 * CGIFTS — catálogo determinista de regalos digitales (state: draft | engine-generated).
 *
 * Origen: el repositorio `ecosistema-tamv-online` describía un catálogo CGIFTS de
 * 30+ regalos, cuatro categorías y efectos XR. Aquí se implementa SOLO el núcleo
 * verificable: datos canónicos, validación y cotización exacta en unidades menores.
 *
 * Invariantes (CAPABILITY ≠ AUTHORITY ≠ EXECUTION):
 * - Cotizar calcula un reparto; NO cobra, NO debita, NO transfiere. Todo resultado
 *   declara `fundsMoved: false`.
 * - Los precios se expresan en centavos enteros de USD; no entra punto flotante.
 * - Los efectos son descriptores de presentación. No se afirma que exista un
 *   renderer WebXR productivo: el consumidor decide el fallback (`webxr` → `webgl3d`
 *   → `2d`) y el catálogo nunca promete hardware ni cuentas.
 */
import { splitPlatformRevenue, type PlatformRevenueAllocation } from './revenue-share';

export const GIFT_CATALOG_VERSION = 'cgifts-catalog-v1.0.0' as const;
export const GIFT_CATALOG_DISCLOSURE =
  'CAPABILITY ≠ AUTHORITY ≠ EXECUTION ≠ EVIDENCE: cotizar no mueve fondos.' as const;

export type GiftCategory = 'light' | 'epic' | 'legendary' | 'ultra';
export type GiftRenderTier = 'webxr' | 'webgl3d' | '2d';

export interface GiftCategorySpec {
  readonly id: GiftCategory;
  readonly label: string;
  /** Precio mínimo permitido en centavos (USD). */
  readonly minPriceMinor: number;
  /** Precio máximo permitido en centavos (USD). */
  readonly maxPriceMinor: number;
  /** Intensidad háptica por defecto (0..1). */
  readonly hapticIntensity: number;
  /** Presupuesto de partículas por defecto (0..2000). */
  readonly particleBudget: number;
}

export const GIFT_CATEGORIES: Readonly<Record<GiftCategory, GiftCategorySpec>> = Object.freeze({
  light: {
    id: 'light',
    label: 'Luz',
    minPriceMinor: 100,
    maxPriceMinor: 1_000,
    hapticIntensity: 0.3,
    particleBudget: 240,
  },
  epic: {
    id: 'epic',
    label: 'Épico',
    minPriceMinor: 1_000,
    maxPriceMinor: 5_000,
    hapticIntensity: 0.55,
    particleBudget: 720,
  },
  legendary: {
    id: 'legendary',
    label: 'Legendario',
    minPriceMinor: 5_000,
    maxPriceMinor: 10_000,
    hapticIntensity: 0.8,
    particleBudget: 1_200,
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    minPriceMinor: 30_000,
    maxPriceMinor: 30_000,
    hapticIntensity: 1,
    particleBudget: 2_000,
  },
});

export interface GiftEffect {
  readonly renderTier: GiftRenderTier;
  readonly particleBudget: number;
  readonly hapticIntensity: number;
  /** El efecto conserva significado sin animación ni movimiento. */
  readonly reducedMotionSafe: boolean;
  readonly description: string;
}

export interface GiftDefinition {
  readonly id: string;
  readonly name: string;
  readonly category: GiftCategory;
  /** Precio en centavos enteros de USD. */
  readonly priceMinor: number;
  readonly effect: GiftEffect;
}

interface GiftSeed {
  readonly id: string;
  readonly name: string;
  readonly category: GiftCategory;
  readonly priceMinor: number;
  readonly description: string;
  readonly reducedMotionSafe?: boolean;
}

const SEEDS: readonly GiftSeed[] = Object.freeze([
  // Luz — $1.00 a $10.00
  { id: 'dew-drop', name: 'Gota de Rocío', category: 'light', priceMinor: 129, description: 'Una gota de luz que cae y se disuelve.' },
  { id: 'aurora-veil', name: 'Velo Aurora', category: 'light', priceMinor: 149, description: 'Banda de color suave que cruza la escena.' },
  { id: 'firefly', name: 'Luciérnaga', category: 'light', priceMinor: 179, description: 'Punto cálido que orbita y parpadea.' },
  { id: 'heart-light', name: 'Corazón de Luz', category: 'light', priceMinor: 199, description: 'Corazón paramétrico con destellos.' },
  { id: 'petal-drift', name: 'Pétalo a la Deriva', category: 'light', priceMinor: 249, description: 'Pétalos lentos que giran sin prisa.' },
  { id: 'star-burst', name: 'Estrella Fugaz', category: 'light', priceMinor: 299, description: 'Estallido breve de chispas radiales.' },
  { id: 'comet-trail', name: 'Estela de Cometa', category: 'light', priceMinor: 349, description: 'Cometa con cola de partículas.' },
  { id: 'rainbow-wave', name: 'Onda Arcoíris', category: 'light', priceMinor: 399, description: 'Onda de color que barre la pantalla.' },
  { id: 'prism-rain', name: 'Lluvia de Prisma', category: 'light', priceMinor: 449, description: 'Cristales de luz que caen y refractan.' },
  { id: 'moon-whisper', name: 'Susurro de Luna', category: 'light', priceMinor: 499, description: 'Halo lunar con pulso lento.' },
  { id: 'sun-spark', name: 'Chispa Solar', category: 'light', priceMinor: 599, description: 'Destello dorado de corta duración.' },
  { id: 'leaf-drift', name: 'Hoja al Viento', category: 'light', priceMinor: 699, description: 'Hoja que planea y aterriza.' },
  { id: 'tide-glow', name: 'Marea Luminosa', category: 'light', priceMinor: 799, description: 'Marea de luz que sube y baja.' },
  { id: 'ember-kiss', name: 'Brasa', category: 'light', priceMinor: 899, description: 'Brasa que respira y se apaga.' },
  { id: 'dawn-pulse', name: 'Pulso del Alba', category: 'light', priceMinor: 949, description: 'Amanecer en miniatura con pulso suave.' },
  // Épico — $10.00 a $50.00
  { id: 'dragon-breath', name: 'Aliento de Dragón', category: 'epic', priceMinor: 1_200, description: 'Fuego volumétrico con física de partículas.' },
  { id: 'emerald-tide', name: 'Marea Esmeralda', category: 'epic', priceMinor: 1_500, description: 'Ola verde con espuma de luz.' },
  { id: 'time-vortex', name: 'Vórtice Temporal', category: 'epic', priceMinor: 1_800, description: 'Espiral que gira y contrae el espacio.' },
  { id: 'solar-forge', name: 'Forja Solar', category: 'epic', priceMinor: 2_100, description: 'Yunque de plasma con chispas ascendentes.' },
  { id: 'galaxy-spiral', name: 'Espiral Galáctica', category: 'epic', priceMinor: 2_400, description: 'Galaxia de partículas en rotación.' },
  { id: 'glacier-bell', name: 'Campana de Glaciar', category: 'epic', priceMinor: 2_700, description: 'Cristales de hielo que resuenan.' },
  { id: 'storm-crown', name: 'Corona de Tormenta', category: 'epic', priceMinor: 3_000, description: 'Relámpagos contenidos en una corona.' },
  { id: 'thunder-heart', name: 'Corazón de Trueno', category: 'epic', priceMinor: 3_300, description: 'Latido con ondas de choque.' },
  { id: 'phoenix-rise', name: 'Ascenso del Fénix', category: 'epic', priceMinor: 3_600, description: 'Ave de fuego que renace.' },
  { id: 'ember-wing', name: 'Ala de Brasa', category: 'epic', priceMinor: 3_900, description: 'Ala incandescente que se despliega.' },
  { id: 'crystal-choir', name: 'Coro de Cristal', category: 'epic', priceMinor: 4_200, description: 'Cristales que vibran en secuencia.' },
  { id: 'iron-bloom', name: 'Flor de Hierro', category: 'epic', priceMinor: 4_500, description: 'Flor metálica que abre pétalo a pétalo.' },
  { id: 'obsidian-bloom', name: 'Flor de Obsidiana', category: 'epic', priceMinor: 4_800, description: 'Pétalos negros con filo de luz.' },
  { id: 'neon-oracle', name: 'Oráculo Neón', category: 'epic', priceMinor: 4_900, description: 'Anillo de signos que se encienden.' },
  // Legendario — $50.00 a $100.00
  { id: 'reality-fracture', name: 'Fractura de Realidad', category: 'legendary', priceMinor: 5_500, description: 'Grieta de luz que divide la escena.' },
  { id: 'obsidian-gate', name: 'Puerta de Obsidiana', category: 'legendary', priceMinor: 6_000, description: 'Portal tallado que se abre lentamente.' },
  { id: 'universe-birth', name: 'Nacimiento del Universo', category: 'legendary', priceMinor: 6_500, description: 'Expansión de partículas desde un punto.' },
  { id: 'star-forge', name: 'Forja Estelar', category: 'legendary', priceMinor: 7_000, description: 'Estrella que se enciende en capas.' },
  { id: 'void-bloom', name: 'Flor del Vacío', category: 'legendary', priceMinor: 7_500, description: 'Flor que absorbe la luz a su alrededor.' },
  { id: 'eclipse-heart', name: 'Corazón de Eclipse', category: 'legendary', priceMinor: 8_000, description: 'Corona de sombra con anillo de fuego.' },
  { id: 'sovereign-seal', name: 'Sello Soberano', category: 'legendary', priceMinor: 8_500, description: 'Geometría sagrada que se sella.' },
  { id: 'titan-memory', name: 'Memoria de Titán', category: 'legendary', priceMinor: 9_000, description: 'Eco monumental que se repite.' },
  { id: 'serpent-crown', name: 'Corona de Serpiente', category: 'legendary', priceMinor: 9_500, description: 'Anillo emplumado que se enrosca.' },
  // Ultra — $300.00, subasta exclusiva
  { id: 'mini-anubis-ultra', name: 'Mini Anubis Ultra', category: 'ultra', priceMinor: 30_000, description: 'Manifestación completa con geometría sagrada, aura dorada y luz divina.' },
]);

function effectFor(seed: GiftSeed): GiftEffect {
  const spec = GIFT_CATEGORIES[seed.category];
  const renderTier: GiftRenderTier =
    seed.category === 'ultra' ? 'webxr' : seed.category === 'legendary' ? 'webgl3d' : 'webgl3d';
  return Object.freeze({
    renderTier,
    particleBudget: spec.particleBudget,
    hapticIntensity: spec.hapticIntensity,
    reducedMotionSafe: seed.reducedMotionSafe ?? true,
    description: seed.description,
  });
}

export const GIFT_CATALOG: readonly GiftDefinition[] = Object.freeze(
  SEEDS.map((seed) =>
    Object.freeze({
      id: seed.id,
      name: seed.name,
      category: seed.category,
      priceMinor: seed.priceMinor,
      effect: effectFor(seed),
    })
  )
);

export interface GiftCatalogSummary {
  readonly version: string;
  readonly disclosure: string;
  readonly total: number;
  readonly byCategory: Readonly<Record<GiftCategory, number>>;
  readonly minPriceMinor: number;
  readonly maxPriceMinor: number;
  readonly renderTiers: Readonly<Record<GiftRenderTier, number>>;
  readonly fundsMoved: false;
}

export function getGift(id: string): GiftDefinition | undefined {
  return GIFT_CATALOG.find((gift) => gift.id === id);
}

export interface GiftFilter {
  readonly category?: GiftCategory;
  readonly maxPriceMinor?: number;
  readonly renderTier?: GiftRenderTier;
}

export function listGifts(filter: GiftFilter = {}): readonly GiftDefinition[] {
  return GIFT_CATALOG.filter((gift) => {
    if (filter.category && gift.category !== filter.category) return false;
    if (filter.maxPriceMinor !== undefined && gift.priceMinor > filter.maxPriceMinor) return false;
    if (filter.renderTier && gift.effect.renderTier !== filter.renderTier) return false;
    return true;
  });
}

export function giftCatalogSummary(): GiftCatalogSummary {
  const byCategory: Record<GiftCategory, number> = {
    light: 0,
    epic: 0,
    legendary: 0,
    ultra: 0,
  };
  const renderTiers: Record<GiftRenderTier, number> = { webxr: 0, webgl3d: 0, '2d': 0 };
  let minPriceMinor = Number.POSITIVE_INFINITY;
  let maxPriceMinor = 0;
  for (const gift of GIFT_CATALOG) {
    byCategory[gift.category] += 1;
    renderTiers[gift.effect.renderTier] += 1;
    if (gift.priceMinor < minPriceMinor) minPriceMinor = gift.priceMinor;
    if (gift.priceMinor > maxPriceMinor) maxPriceMinor = gift.priceMinor;
  }
  return Object.freeze({
    version: GIFT_CATALOG_VERSION,
    disclosure: GIFT_CATALOG_DISCLOSURE,
    total: GIFT_CATALOG.length,
    byCategory: Object.freeze(byCategory),
    minPriceMinor: GIFT_CATALOG.length > 0 ? minPriceMinor : 0,
    maxPriceMinor,
    renderTiers: Object.freeze(renderTiers),
    fundsMoved: false,
  });
}

export interface GiftCatalogIssue {
  readonly id: string;
  readonly code:
    | 'duplicate_id'
    | 'unknown_category'
    | 'price_out_of_range'
    | 'particle_budget_out_of_range'
    | 'haptic_out_of_range'
    | 'invalid_price';
  readonly detail: string;
}

/**
 * Verifica el catálogo sin lanzar en importación. Los tests y el build deben
 * exigir `issues.length === 0`; un catálogo inválido no debe cotizarse.
 */
export function verifyGiftCatalog(
  catalog: readonly GiftDefinition[] = GIFT_CATALOG
): readonly GiftCatalogIssue[] {
  const issues: GiftCatalogIssue[] = [];
  const seen = new Set<string>();
  for (const gift of catalog) {
    if (seen.has(gift.id)) {
      issues.push({ id: gift.id, code: 'duplicate_id', detail: 'El id ya existe.' });
    }
    seen.add(gift.id);
    const spec = GIFT_CATEGORIES[gift.category];
    if (!spec) {
      issues.push({ id: gift.id, code: 'unknown_category', detail: String(gift.category) });
      continue;
    }
    if (!Number.isInteger(gift.priceMinor) || gift.priceMinor <= 0) {
      issues.push({ id: gift.id, code: 'invalid_price', detail: String(gift.priceMinor) });
    } else if (gift.priceMinor < spec.minPriceMinor || gift.priceMinor > spec.maxPriceMinor) {
      issues.push({
        id: gift.id,
        code: 'price_out_of_range',
        detail: `${gift.priceMinor} fuera de [${spec.minPriceMinor}, ${spec.maxPriceMinor}]`,
      });
    }
    if (
      !Number.isInteger(gift.effect.particleBudget) ||
      gift.effect.particleBudget < 0 ||
      gift.effect.particleBudget > 2_000
    ) {
      issues.push({
        id: gift.id,
        code: 'particle_budget_out_of_range',
        detail: String(gift.effect.particleBudget),
      });
    }
    if (gift.effect.hapticIntensity < 0 || gift.effect.hapticIntensity > 1) {
      issues.push({
        id: gift.id,
        code: 'haptic_out_of_range',
        detail: String(gift.effect.hapticIntensity),
      });
    }
  }
  return Object.freeze(issues);
}

export interface GiftQuote {
  readonly giftId: string;
  readonly name: string;
  readonly category: GiftCategory;
  /** Precio total en centavos de USD. */
  readonly priceMinor: number;
  readonly currency: 'usd';
  /** Comisión de plataforma aplicada en basis points (1000..3000). */
  readonly platformFeeBps: number;
  readonly platformFeeMinor: number;
  /** Lo que recibe el creador; `creatorMinor + platformFeeMinor === priceMinor`. */
  readonly creatorMinor: number;
  /** Reparto 20/30/50 de la comisión de plataforma (Fénix / infraestructura / DAO). */
  readonly allocation: PlatformRevenueAllocation;
  readonly fundsMoved: false;
  readonly disclosure: string;
}

export const GIFT_MIN_COMMISSION_BPS = 1_000;
export const GIFT_MAX_COMMISSION_BPS = 3_000;
export const GIFT_DEFAULT_COMMISSION_BPS = 1_500;

export function quoteGift(
  giftId: string,
  platformFeeBps: number = GIFT_DEFAULT_COMMISSION_BPS
): GiftQuote {
  const gift = getGift(giftId);
  if (!gift) throw new Error(`GIFT_NOT_FOUND: ${giftId}`);
  if (
    !Number.isInteger(platformFeeBps) ||
    platformFeeBps < GIFT_MIN_COMMISSION_BPS ||
    platformFeeBps > GIFT_MAX_COMMISSION_BPS
  ) {
    throw new Error(
      `GIFT_COMMISSION_OUT_OF_RANGE: ${platformFeeBps} fuera de [${GIFT_MIN_COMMISSION_BPS}, ${GIFT_MAX_COMMISSION_BPS}]`
    );
  }
  const priceMinor = gift.priceMinor;
  const platformFeeMinor = Number((BigInt(priceMinor) * BigInt(platformFeeBps)) / 10_000n);
  const creatorMinor = priceMinor - platformFeeMinor;
  return Object.freeze({
    giftId: gift.id,
    name: gift.name,
    category: gift.category,
    priceMinor,
    currency: 'usd' as const,
    platformFeeBps,
    platformFeeMinor,
    creatorMinor,
    allocation: splitPlatformRevenue(platformFeeMinor),
    fundsMoved: false as const,
    disclosure: GIFT_CATALOG_DISCLOSURE,
  });
}
