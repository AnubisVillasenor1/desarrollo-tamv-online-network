/**
 * Fichas marketplace OpenCode como datos exportables (módulo separado de la
 * UI de marketplace). Precio = coste Console oficial del catálogo vivo;
 * comisión TAMV solo si Edwin fijó porcentaje. Sin porcentaje/proveedor/
 * clave/revisión legal/checkout, la ficha NO es vendible (`sellable:false`)
 * y el total al usuario es null: no se inventa precio final.
 */
import type { OpenCodeCatalog } from "./catalog.ts";
import { evaluateChargingGate, type OpenCodeTamvConfig } from "./config.ts";

export interface OpenCodeMarketplaceCard {
  schema: "tamv.opencode.marketplace_card.v1";
  modelId: string;
  name: string;
  free: boolean;
  contextTokens: number | null;
  dataUse: string;
  priceUsdPerMillion: { input: number | null; output: number | null };
  commissionPercent: number | null;
  /** Precio final por 1M tokens; null mientras el cobro esté gated. */
  finalPriceUsdPerMillion: { input: number | null; output: number | null } | null;
  sellable: false;
  chargingBlockers: string[];
  catalogFetchedAt: string;
  catalogStale: boolean;
  warnings: string[];
}

export function marketplaceCards(
  catalog: OpenCodeCatalog,
  config: OpenCodeTamvConfig,
): OpenCodeMarketplaceCard[] {
  const gate = evaluateChargingGate(config);
  return catalog.models.map((model) => {
    const warnings: string[] = [];
    if (model.free) warnings.push("Gratuito de tiempo limitado vía OpenCode; sin datos personales ni confidenciales.");
    if (model.dataUse === "retained_for_improvement") warnings.push("Puede retener datos para mejorar el modelo.");
    if (model.dataUse === "unknown") warnings.push("Retención no declarada en la fuente oficial.");
    return {
      schema: "tamv.opencode.marketplace_card.v1",
      modelId: model.id,
      name: model.name,
      free: model.free,
      contextTokens: model.contextTokens,
      dataUse: model.dataUse,
      priceUsdPerMillion: {
        input: model.price.inputUsdPerMillion,
        output: model.price.outputUsdPerMillion,
      },
      commissionPercent: config.commissionPercent,
      finalPriceUsdPerMillion: null,
      sellable: false,
      chargingBlockers: gate.blockers,
      catalogFetchedAt: catalog.fetchedAt,
      catalogStale: catalog.stale,
      warnings,
    };
  });
}
