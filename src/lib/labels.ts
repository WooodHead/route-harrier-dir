import type { CategoryId, PricingModel, RateCard } from "./catalog";
import type { SiteLocale } from "./i18n-prefix-seo";
import type { Messages } from "./i18n/en";

export function categoryLabel(cat: CategoryId, m: Messages): string {
  switch (cat) {
    case "route-opt": return m.catRouteOpt;
    case "last-mile": return m.catLastMile;
    case "fleet-gps": return m.catFleetGps;
    case "freight-tms": return m.catFreightTms;
    case "yard-dock": return m.catYardDock;
  }
}

export function modelLabel(model: PricingModel, m: Messages): string {
  switch (model) {
    case "commercial": return m.modelCommercial;
    case "freemium": return m.modelFreemium;
    case "oss": return m.modelOss;
    case "quote": return m.modelQuote;
  }
}

export function unitLabel(unit: RateCard["unit"] | undefined, m: Messages): string {
  switch (unit) {
    case "per_vehicle": return m.unitPerVehicle;
    case "per_user": return m.unitPerUser;
    case "per_order_band": return m.unitPerOrderBand;
    case "base_plus_vehicle": return m.unitBasePlusVehicle;
    case "flat_tier": return m.unitFlatTier;
    default: return m.unitQuote;
  }
}

export function isZhLocale(loc: SiteLocale): boolean {
  return loc === "zh" || loc === "zh-tw";
}
