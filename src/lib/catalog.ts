import rawCatalog from "../data/catalog.json";

export type CategoryId = "route-opt" | "last-mile" | "fleet-gps" | "freight-tms" | "yard-dock";
export type PricingModel = "commercial" | "freemium" | "oss" | "quote";
export type BillingCycle = "annual" | "monthly";

export interface RateBand {
  upTo: number;
  annualMonthly: number;
  monthlyRate: number;
}

export interface RateCard {
  unit: "per_vehicle" | "per_user" | "per_order_band" | "base_plus_vehicle" | "flat_tier";
  planName: string;
  baseMonthly?: number;
  annualMonthly: number;
  monthlyRate: number;
  includedOrders?: number;
  overagePerOrder?: number;
  freeTier?: boolean;
  bands?: RateBand[];
  note: string;
  sourceUrl: string;
  verifiedDate: string;
}

export interface OssInfo {
  repo: string;
  license: string;
  stars: number;
  pushedAt: string;
}

export interface FleetTool {
  slug: string;
  name: string;
  cat: CategoryId;
  model: PricingModel;
  desc: string;
  url: string;
  pricingUrl: string;
  rate: RateCard | null;
  oss?: OssInfo | null;
}

export interface EstimateInputs {
  vehicles: number;
  deliveries: number;
  dispatchers: number;
  cycle: BillingCycle;
}

export const CATEGORIES: CategoryId[] = [
  "route-opt",
  "last-mile",
  "fleet-gps",
  "freight-tms",
  "yard-dock",
];

const catalogData = rawCatalog as { verifiedDate: string; items: FleetTool[] };
export const VERIFIED_DATE = catalogData.verifiedDate;
export const items: FleetTool[] = catalogData.items;
export const pricedItems: FleetTool[] = items.filter((it) => it.rate !== null || it.model === "oss");
export const bySlug = new Map<string, FleetTool>(items.map((it) => [it.slug, it]));

export function estimateMonthly(item: FleetTool, input: EstimateInputs): number | null {
  if (item.model === "oss") return 0;
  const r = item.rate;
  if (!r) return null;
  const unitRate = input.cycle === "annual" ? r.annualMonthly : r.monthlyRate;
  if (r.unit === "per_order_band") {
    if (r.bands && r.bands.length > 0) {
      const band = r.bands.find((b) => input.deliveries <= b.upTo) || r.bands[r.bands.length - 1];
      return input.cycle === "annual" ? band.annualMonthly : band.monthlyRate;
    }
    const extra = r.includedOrders ? Math.max(0, input.deliveries - r.includedOrders) : 0;
    return Math.round((unitRate + extra * (r.overagePerOrder ?? 0)) * 100) / 100;
  }
  if (r.unit === "flat_tier") {
    if (r.bands && r.bands.length > 0) {
      const band = r.bands.find((b) => input.vehicles <= b.upTo) || r.bands[r.bands.length - 1];
      return input.cycle === "annual" ? band.annualMonthly : band.monthlyRate;
    }
    return unitRate;
  }
  if (r.unit === "base_plus_vehicle") {
    const base = r.baseMonthly ?? 0;
    return Math.round((base + input.vehicles * unitRate) * 100) / 100;
  }
  const qty = r.unit === "per_vehicle" ? input.vehicles : input.vehicles + Math.max(0, input.dispatchers - 1);
  return Math.round(qty * unitRate * 100) / 100;
}

export function formatMoney(n: number): string {
  return `$${n.toLocaleString("en-US", { maximumFractionDigits: n % 1 === 0 ? 0 : 2 })}`;
}

export function middleRange(input: EstimateInputs): { low: number; high: number; sampleCount: number } {
  const vals = items
    .filter((it) => it.rate !== null && it.model !== "oss")
    .map((it) => estimateMonthly(it, input))
    .filter((v): v is number => v !== null && v > 0)
    .sort((a, b) => a - b);
  if (vals.length < 4) return { low: 0, high: 0, sampleCount: vals.length };
  const lo = vals[Math.floor(vals.length * 0.2)];
  const hi = vals[Math.floor(vals.length * 0.8)];
  return { low: Math.round(lo), high: Math.round(hi), sampleCount: vals.length };
}

export function logoPath(slug: string): string {
  return `/media/items/logos/${slug}.png`;
}

export function previewPath(slug: string): string {
  return `/media/items/previews/${slug}.jpg`;
}
