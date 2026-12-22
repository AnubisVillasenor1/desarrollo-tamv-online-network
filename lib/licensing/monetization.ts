/**
 * Modelo de monetización de TAMV — política ejecutable.
 *
 * Regla que este módulo impone:
 *   1. Lo publicado bajo Apache-2.0 o CC BY 4.0 puede reutilizarse
 *      comercialmente por terceros sin pagar a TAMV ni al creador. Ninguna
 *      función de este archivo puede generar una regalía por esa reutilización.
 *   2. El reparto del 75 % sólo existe sobre el neto de una venta concreta
 *      procesada por TAMV para una obra original listada por su creador.
 *   3. Los módulos privados y los servicios se cobran por contrato o licencia
 *      comercial, no por una licencia abierta que ya concedió esos derechos.
 *
 * Este archivo no procesa pagos, no custodia dinero, no verifica identidad
 * fiscal y no sustituye los términos del marketplace ni la revisión legal.
 * Calcula y valida el reparto que una ruta de cobro autorizada debería usar.
 */

export const BPS_DENOMINATOR = 10_000 as const;

export type AssetClass =
  | "public_software"
  | "public_documentation"
  | "public_dataset"
  | "private_module"
  | "marketplace_listing"
  | "professional_service";

export type ChargeKind =
  | "none"
  | "service_fee"
  | "marketplace_sale"
  | "commercial_license";

export interface AssetPolicy {
  readonly assetClass: AssetClass;
  readonly labelEs: string;
  readonly defaultLicense: string;
  readonly chargeKind: ChargeKind;
  /** Si TAMV puede cobrar al comprador por este activo. */
  readonly mayChargeBuyer: boolean;
  /** Reparto mínimo del neto que debe recibir el creador, en puntos base. */
  readonly minimumCreatorShareBps: number;
  /** Reparto por defecto; 0 cuando lo define un contrato. */
  readonly creatorShareBps: number;
  /** Ponderaciones internas, aplicadas únicamente a la porción de plataforma. */
  readonly phoenixPlatformShareBps: number;
  readonly infrastructurePlatformShareBps: number;
  readonly daoTreasuryPlatformShareBps: number;
  /** Si el mero uso por un tercero genera una obligación de pago. */
  readonly chargesThirdPartyReuse: boolean;
  readonly requiresSignedAnnex: boolean;
  readonly requiresMarketplaceTerms: boolean;
  readonly rationaleEs: string;
}

const PUBLIC_REUSE_RATIONALE =
  "La licencia abierta ya concede uso comercial y no se puede revocar ni cobrar por reutilizarla. " +
  "Los ingresos de TAMV vienen de servicios, alojamiento, soporte, membresías o activos privados, " +
  "no de una regalía sobre este material.";

export const ASSET_POLICIES: Record<AssetClass, AssetPolicy> = {
  public_software: {
    assetClass: "public_software",
    labelEs: "Software público del repositorio",
    defaultLicense: "Apache-2.0",
    chargeKind: "none",
    mayChargeBuyer: false,
    minimumCreatorShareBps: 0,
    creatorShareBps: 0,
    phoenixPlatformShareBps: 0,
    infrastructurePlatformShareBps: 0,
    daoTreasuryPlatformShareBps: 0,
    chargesThirdPartyReuse: false,
    requiresSignedAnnex: false,
    requiresMarketplaceTerms: false,
    rationaleEs: PUBLIC_REUSE_RATIONALE,
  },
  public_documentation: {
    assetClass: "public_documentation",
    labelEs: "Documentación narrativa pública",
    defaultLicense: "CC-BY-4.0",
    chargeKind: "none",
    mayChargeBuyer: false,
    minimumCreatorShareBps: 0,
    creatorShareBps: 0,
    phoenixPlatformShareBps: 0,
    infrastructurePlatformShareBps: 0,
    daoTreasuryPlatformShareBps: 0,
    chargesThirdPartyReuse: false,
    requiresSignedAnnex: false,
    requiresMarketplaceTerms: false,
    rationaleEs:
      "CC BY 4.0 permite reutilización comercial con atribución. Si se necesita cobrar por un texto, " +
      "no debe publicarse bajo CC BY: se vende como obra privada o encargo con contrato específico.",
  },
  public_dataset: {
    assetClass: "public_dataset",
    labelEs: "Base de datos pública con manifiesto",
    defaultLicense: "ODbL-1.0 (sólo si el manifiesto lo aplica)",
    chargeKind: "none",
    mayChargeBuyer: false,
    minimumCreatorShareBps: 0,
    creatorShareBps: 0,
    phoenixPlatformShareBps: 0,
    infrastructurePlatformShareBps: 0,
    daoTreasuryPlatformShareBps: 0,
    chargesThirdPartyReuse: false,
    requiresSignedAnnex: false,
    requiresMarketplaceTerms: false,
    rationaleEs:
      "ODbL también permite uso comercial y no autoriza cobrar por la reutilización. Un dataset que se " +
      "quiera vender debe licenciarse aparte como activo privado, con derechos y privacidad revisados.",
  },
  private_module: {
    assetClass: "private_module",
    labelEs: "Módulo o know-how privado",
    defaultLicense: "TAMV-PRIVATE-1.0 (borrador, anexo firmado)",
    chargeKind: "commercial_license",
    mayChargeBuyer: true,
    minimumCreatorShareBps: 0,
    creatorShareBps: 0,
    phoenixPlatformShareBps: 0,
    infrastructurePlatformShareBps: 0,
    daoTreasuryPlatformShareBps: BPS_DENOMINATOR,
    chargesThirdPartyReuse: true,
    requiresSignedAnnex: true,
    requiresMarketplaceTerms: false,
    rationaleEs:
      "Sólo aplica a activos enumerados, excluidos del repositorio público y con titularidad acreditada. " +
      "No recupera derechos ya concedidos por Apache-2.0 ni obliga a quien usa el código abierto.",
  },
  marketplace_listing: {
    assetClass: "marketplace_listing",
    labelEs: "Obra original vendida en el marketplace",
    defaultLicense: "Términos del marketplace + licencia elegida por el creador",
    chargeKind: "marketplace_sale",
    mayChargeBuyer: true,
    minimumCreatorShareBps: 7_500,
    creatorShareBps: 7_500,
    phoenixPlatformShareBps: 2_000,
    infrastructurePlatformShareBps: 3_000,
    daoTreasuryPlatformShareBps: 5_000,
    chargesThirdPartyReuse: false,
    requiresSignedAnnex: false,
    requiresMarketplaceTerms: true,
    rationaleEs:
      "El 75 % se calcula sobre el neto de una venta concreta procesada por TAMV, no sobre el bruto " +
      "anunciado ni sobre reutilizaciones posteriores. La obra debe ser original, no estar ya publicada " +
      "bajo CC BY y el creador debe superar identidad, impuestos y cobro.",
  },
  professional_service: {
    assetClass: "professional_service",
    labelEs: "Servicio profesional (integración, soporte, formación)",
    defaultLicense: "Contrato de servicios",
    chargeKind: "service_fee",
    mayChargeBuyer: true,
    minimumCreatorShareBps: 0,
    creatorShareBps: 0,
    phoenixPlatformShareBps: 0,
    infrastructurePlatformShareBps: 0,
    daoTreasuryPlatformShareBps: BPS_DENOMINATOR,
    chargesThirdPartyReuse: false,
    requiresSignedAnnex: false,
    requiresMarketplaceTerms: false,
    rationaleEs:
      "El pago retribuye trabajo y responsabilidad contractual. La retribución del prestador se pacta " +
      "en el contrato; este cálculo no la sustituye ni crea derechos sobre el código abierto.",
  },
};

export class MonetizationError extends Error {
  readonly code: string;

  constructor(code: string, message: string) {
    super(`${code}: ${message}`);
    this.name = "MonetizationError";
    this.code = code;
  }
}

export function isAssetClass(value: string): value is AssetClass {
  return Object.hasOwn(ASSET_POLICIES, value);
}

export function getAssetPolicy(assetClass: AssetClass): AssetPolicy {
  if (typeof assetClass !== "string" || !isAssetClass(assetClass)) {
    throw new MonetizationError("UNKNOWN_ASSET_CLASS", "Clase de activo desconocida.");
  }
  return ASSET_POLICIES[assetClass];
}

export interface SettlementInput {
  assetClass: AssetClass;
  /** Importe cobrado al comprador, en centavos enteros. */
  grossCents: number;
  /** Comisión real del procesador de pagos, en centavos enteros. */
  processorFeeCents?: number;
  /** Devoluciones o contracargos ya reconocidos, en centavos enteros. */
  refundedCents?: number;
  /** Reparto de contrato; nunca puede quedar por debajo del mínimo del activo. */
  creatorShareBps?: number;
}

export interface Settlement {
  readonly assetClass: AssetClass;
  readonly grossCents: number;
  readonly processorFeeCents: number;
  readonly refundedCents: number;
  readonly netCents: number;
  readonly creatorShareBps: number;
  readonly platformShareBps: number;
  readonly creatorCents: number;
  readonly phoenixFundCents: number;
  readonly infrastructureCents: number;
  readonly daoTreasuryCents: number;
  /** Suma de los tres destinos internos de la porción TAMV. */
  readonly platformCents: number;
}

// Avoid rounding the intermediate product before allocating whole cents.
function allocate(cents: number, weight: number, denominator: number): number {
  return Number(BigInt(cents) * BigInt(weight) / BigInt(denominator));
}

function assertInteger(value: number, name: string, minimum: number): void {
  if (!Number.isSafeInteger(value) || value < minimum) {
    throw new MonetizationError("INVALID_AMOUNT", `${name} debe ser un entero mayor o igual a ${minimum}.`);
  }
}

/**
 * Calcula el reparto de una venta. Es determinista, usa aritmética entera y
 * garantiza que la suma de las partes sea exactamente el neto.
 */
export function settleSale(input: SettlementInput): Settlement {
  const policy = getAssetPolicy(input.assetClass);
  assertInteger(input.grossCents, "grossCents", 0);
  const processorFeeCents = input.processorFeeCents ?? 0;
  const refundedCents = input.refundedCents ?? 0;
  assertInteger(processorFeeCents, "processorFeeCents", 0);
  assertInteger(refundedCents, "refundedCents", 0);

  if (!policy.mayChargeBuyer && input.grossCents > 0) {
    throw new MonetizationError(
      "PUBLIC_ASSET_CANNOT_BE_SOLD",
      `${policy.labelEs} ya se publicó bajo ${policy.defaultLicense}; cobrar por ello contradice la licencia.`,
    );
  }
  if (processorFeeCents + refundedCents > input.grossCents) {
    throw new MonetizationError("FEES_EXCEED_GROSS", "Las comisiones y devoluciones superan el importe cobrado.");
  }

  const netCents = input.grossCents - processorFeeCents - refundedCents;
  const creatorShareBps = input.creatorShareBps ?? policy.creatorShareBps;
  if (
    !Number.isInteger(creatorShareBps) ||
    creatorShareBps < policy.minimumCreatorShareBps ||
    creatorShareBps > BPS_DENOMINATOR ||
    (policy.assetClass === "marketplace_listing" && creatorShareBps !== policy.creatorShareBps)
  ) {
    throw new MonetizationError(
      "INVALID_CREATOR_SHARE",
      `El reparto del creador debe estar entre ${policy.minimumCreatorShareBps} y ${BPS_DENOMINATOR} puntos base.`,
    );
  }
  if (!policy.mayChargeBuyer && (input.grossCents > 0 || creatorShareBps !== 0)) {
    throw new MonetizationError("PUBLIC_ASSET_CANNOT_BE_SOLD", policy.rationaleEs);
  }

  const creatorCents = allocate(netCents, creatorShareBps, BPS_DENOMINATOR);
  const platformCents = netCents - creatorCents;
  const platformWeightBps = policy.phoenixPlatformShareBps +
    policy.infrastructurePlatformShareBps + policy.daoTreasuryPlatformShareBps;
  if (policy.mayChargeBuyer && platformWeightBps !== BPS_DENOMINATOR) {
    throw new MonetizationError("INVALID_PLATFORM_ALLOCATION", "Las ponderaciones internas de TAMV deben sumar 10 000 puntos base.");
  }
  const phoenixFundCents = platformWeightBps === 0
    ? 0
    : allocate(platformCents, policy.phoenixPlatformShareBps, platformWeightBps);
  const infrastructureCents = platformWeightBps === 0
    ? 0
    : allocate(platformCents, policy.infrastructurePlatformShareBps, platformWeightBps);
  const daoTreasuryCents = platformCents - phoenixFundCents - infrastructureCents;

  return {
    assetClass: policy.assetClass,
    grossCents: input.grossCents,
    processorFeeCents,
    refundedCents,
    netCents,
    creatorShareBps,
    platformShareBps: BPS_DENOMINATOR - creatorShareBps,
    creatorCents,
    phoenixFundCents,
    infrastructureCents,
    daoTreasuryCents,
    platformCents,
  };
}

/**
 * Texto apto para superficies públicas. No promete regalías sobre material
 * abierto ni presenta el 75 % como ingreso garantizado.
 */
export function describeRevenueModel(assetClass: AssetClass): string {
  const policy = getAssetPolicy(assetClass);
  if (!policy.mayChargeBuyer) {
    return `${policy.labelEs}: ${policy.defaultLicense}. No genera pago por reutilización. ${policy.rationaleEs}`;
  }
  if (policy.assetClass === "marketplace_listing") {
    return (
      "Marketplace: de cada venta neta procesada por TAMV (importe menos comisión del procesador y " +
      "devoluciones), el creador recibe el 75 % y TAMV retiene el 25 %. De la parte de TAMV: 20 % al Fondo " +
      "Fénix, 30 % a infraestructura y 50 % a DAO/tesorería. No es una regalía sobre reutilización de " +
      "código abierto ni sobre obras ya publicadas bajo CC BY."
    );
  }
  return `${policy.labelEs}: se cobra por ${policy.chargeKind}. ${policy.rationaleEs}`;
}

/**
 * Guardia explícita para marketing y documentación: ningún activo abierto
 * puede sostener la afirmación de que su reutilización genera remuneración.
 */
export function canClaimRoyaltyOnReuse(assetClass: AssetClass): boolean {
  return getAssetPolicy(assetClass).chargesThirdPartyReuse;
}
