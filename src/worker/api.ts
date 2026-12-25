import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { z } from "zod";
import { items, pricedItems } from "../lib/catalog";
import { BRAND_NAME, PROD_ORIGIN, PRODUCT_ID } from "../lib/constants";
import {
  fetchWindseedUpstream,
  loadDirectoryAccountOverview,
  readCookieValue,
  registerDirectoryAccountRoutes,
} from "../lib/shared-kit/directory-account-routes";
import { isHumanAnalyticsRequest } from "../lib/shared-kit/worker-platform-proxy";
import { buildFleetWorkbook } from "../lib/workbook";
import { listDiscoveredTools } from "./discovery";

export { BRAND_NAME, PROD_ORIGIN, PRODUCT_ID };
export const SESSION_COOKIE = "rh_session";

export interface Env {
  ASSETS?: Fetcher;
  DB: D1Database;
  WINDSEED_AUTH?: Fetcher;
  WINDSEED_ACCOUNT_ORIGIN?: string;
  SITE_STAGE?: string;
  INDEXNOW_KEY?: string;
}

const allowedEvents = [
  "directory_visit", "tool_opened", "price_opened", "search_used",
  "compare_added", "compare_opened", "sample_download", "export_download",
  "checkout_started", "vendor_submitted", "claim_clicked", "feedback_sent",
  "pricing_view", "budget_changed", "budget_saved",
] as const;

const metricSchema = z.object({
  eventName: z.enum(allowedEvents),
  routePath: z.string().max(180).default("/"),
  locale: z.string().max(16).default("en"),
  meta: z.record(z.string(), z.union([z.string().max(120), z.number(), z.boolean()])).default({}),
});

const submissionSchema = z.object({
  toolSlug: z.string().trim().regex(/^[a-z0-9-]{0,80}$/).default(""),
  toolName: z.string().trim().min(2).max(120),
  website: z.string().trim().url().refine((u) => u.startsWith("https://"), "HTTPS required"),
  category: z.enum(["route-opt", "last-mile", "fleet-gps", "freight-tms", "yard-dock"]),
  summary: z.string().trim().min(10).max(600),
  pricingModel: z.enum(["commercial", "freemium", "oss", "quote"]).default("commercial"),
  startingPrice: z.string().trim().max(80).default(""),
  contactEmail: z.string().trim().email().max(254),
  tier: z.enum(["free", "featured"]).default("free"),
});

const presetSchema = z.object({
  label: z.string().trim().min(1).max(64),
  vehicles: z.number().int().min(1).max(5000),
  deliveries: z.number().int().min(0).max(500000).default(1000),
  dispatchers: z.number().int().min(1).max(500).default(3),
  cycle: z.enum(["annual", "monthly"]).default("annual"),
});

const feedbackSchema = z.object({
  submissionId: z.string().uuid(),
  message: z.string().trim().min(5).max(2500),
  email: z.union([z.string().email().max(254), z.literal("")]).default(""),
  locale: z.string().max(16).default("en"),
  category: z.enum(["bug", "feature_request", "usability", "other"]).default("other"),
  website: z.literal("").default(""),
}).strict();

function numParam(raw: string | undefined, fallback: number, min: number, max: number): number {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : fallback;
}

function isSameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).origin === new URL(req.url).origin; } catch { return false; }
}

export function createApi() {
  const app = new Hono<{ Bindings: Env }>();

  app.get("/api/health", (c) =>
    c.json({ ok: true, productId: PRODUCT_ID, count: items.length, priced: pricedItems.length, verified: "2026-12-25" }),
  );

  app.use("/api/*", async (c, next) => {
    if (["POST", "PUT", "PATCH", "DELETE"].includes(c.req.method)) {
      if (!isSameOrigin(c.req.raw)) return c.json({ ok: false, error: "cross_origin_rejected" }, 403);
      const len = Number(c.req.header("content-length") || "0");
      if (len > 0 && !(c.req.header("content-type") || "").toLowerCase().includes("application/json")) {
        return c.json({ ok: false, error: "unsupported_media_type" }, 415);
      }
    }
    return next();
  });

  app.use("/api/*", bodyLimit({ maxSize: 64 * 1024 }));

  registerDirectoryAccountRoutes(app, {
    productId: PRODUCT_ID,
    brandName: BRAND_NAME,
    sessionCookieName: SESSION_COOKIE,
    proPriceUsd: 12,
    featuredPriceUsd: 29,
  });

  app.get("/api/discovery/items", async (c) => c.json({ ok: true, items: await listDiscoveredTools(c.env.DB, 18) }));

  app.post("/api/metrics", async (c) => {
    if (!isHumanAnalyticsRequest(c.req.raw, "routeharrier.windseed.app")) return c.json({ ok: true, skipped: true });
    const parsed = metricSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ ok: false, error: "invalid_metric" }, 400);
    await c.env.DB.prepare(`INSERT INTO route_events (event_name, route_path, locale, meta_json, created_at) VALUES (?1, ?2, ?3, ?4, ?5)`)
      .bind(parsed.data.eventName, parsed.data.routePath, parsed.data.locale, JSON.stringify(parsed.data.meta), new Date().toISOString()).run();
    return c.json({ ok: true });
  });

  app.get("/api/presets", async (c) => {
    const token = readCookieValue(c.req.raw, SESSION_COOKIE);
    if (!token) return c.json({ ok: true, presets: [] });
    const overview = await loadDirectoryAccountOverview(c.env, token, PRODUCT_ID);
    if (!overview.loggedIn || !overview.accountId) return c.json({ ok: true, presets: [] });
    const res = await c.env.DB.prepare(
      `SELECT id, label, vehicles, deliveries, dispatchers, cycle, created_at AS createdAt
       FROM route_presets WHERE owner_user_id = ?1 ORDER BY created_at DESC LIMIT 20`,
    ).bind(overview.accountId).all();
    return c.json({ ok: true, presets: res.results || [] });
  });

  app.post("/api/presets", async (c) => {
    const token = readCookieValue(c.req.raw, SESSION_COOKIE);
    if (!token) return c.json({ ok: false, error: "auth_required" }, 401);
    const overview = await loadDirectoryAccountOverview(c.env, token, PRODUCT_ID);
    if (!overview.loggedIn || !overview.accountId) return c.json({ ok: false, error: "auth_required" }, 401);
    const parsed = presetSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ ok: false, error: "invalid_preset" }, 400);
    const id = `pre_${crypto.randomUUID().replace(/-/g, "").slice(0, 14)}`;
    const now = new Date().toISOString();
    await c.env.DB.prepare(
      `INSERT INTO route_presets (id, owner_user_id, label, vehicles, deliveries, dispatchers, cycle, created_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`,
    ).bind(id, overview.accountId, parsed.data.label, parsed.data.vehicles, parsed.data.deliveries, parsed.data.dispatchers, parsed.data.cycle, now).run();
    return c.json({ ok: true, id, createdAt: now }, 201);
  });

  app.post("/api/submissions", async (c) => {
    const parsed = submissionSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ ok: false, error: "invalid_submission" }, 400);
    const token = readCookieValue(c.req.raw, SESSION_COOKIE);
    const overview = token ? await loadDirectoryAccountOverview(c.env, token, PRODUCT_ID) : null;
    const id = `sub_${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
    const now = new Date().toISOString();
    const slug = parsed.data.toolSlug || parsed.data.toolName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 64);
    await c.env.DB.prepare(
      `INSERT INTO route_submissions (id, tool_slug, tool_name, website, category, summary, pricing_model, starting_price, contact_email, owner_user_id, tier, status, badge_verified, dofollow, created_at, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, 'pending', 0, 0, ?12, ?12)`,
    ).bind(id, slug, parsed.data.toolName, parsed.data.website, parsed.data.category, parsed.data.summary, parsed.data.pricingModel, parsed.data.startingPrice, parsed.data.contactEmail, overview?.accountId || null, parsed.data.tier, now).run();
    return c.json({ ok: true, id, tier: parsed.data.tier, status: "pending" }, 201);
  });

  app.get("/api/export/workbook", async (c) => {
    const mode = c.req.query("mode") === "pro" ? "pro" : "sample";
    if (mode === "pro") {
      const token = readCookieValue(c.req.raw, SESSION_COOKIE);
      if (!token) return c.json({ ok: false, error: "pro_required" }, 401);
      const overview = await loadDirectoryAccountOverview(c.env, token, PRODUCT_ID);
      if (!overview.loggedIn || !overview.active) return c.json({ ok: false, error: "pro_required" }, overview.loggedIn ? 403 : 401);
    }
    const vehicles = numParam(c.req.query("vehicles"), 15, 1, 5000);
    const deliveries = numParam(c.req.query("deliveries"), 1000, 0, 500000);
    const dispatchers = numParam(c.req.query("dispatchers"), 3, 1, 500);
    const cycle = c.req.query("cycle") === "monthly" ? "monthly" : "annual";
    const bytes = buildFleetWorkbook({ mode, inputs: { vehicles, deliveries, dispatchers, cycle } });
    const filename = mode === "pro" ? `routeharrier-2026-fleet-pro-${vehicles}veh.xlsx` : "routeharrier-2026-fleet-sample.xlsx";
    return new Response(Buffer.from(bytes), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  });

  app.post("/api/feedback", async (c) => {
    const parsed = feedbackSchema.safeParse(await c.req.json().catch(() => null));
    if (!parsed.success) return c.json({ ok: false, error: "invalid_feedback" }, 400);
    const session = readCookieValue(c.req.raw, SESSION_COOKIE);
    const res = await fetchWindseedUpstream(c.env, "/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(session ? { Cookie: `ws_session=${session}` } : {}) },
      body: JSON.stringify({ ...parsed.data, product: PRODUCT_ID, siteOrigin: PROD_ORIGIN }),
    });
    return new Response(await res.text(), { status: res.status, headers: { "Content-Type": "application/json; charset=utf-8" } });
  });

  return app;
}
