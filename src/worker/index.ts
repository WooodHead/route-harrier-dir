import handler from "@tanstack/react-start/server-entry";
import { BUDGET_SCENARIOS, COMPARE_PAIRS, GUIDES } from "../data/collections";
import { items, pricedItems } from "../lib/catalog";
import {
  BILINGUAL_ONLY_LOCALES,
  buildLegacyLangRedirectResponse,
  buildMultilingualRobotsTxt,
  buildMultilingualSitemapXml,
  extractLocaleFromPathname,
  finalizeMultilingualPageHeaders,
  stripLocalePrefix,
  type MultilingualSitemapEntry,
} from "../lib/i18n-prefix-seo";
import { proxyPostHogRequest } from "../lib/shared-kit/worker-platform-proxy";
import { createApi, PROD_ORIGIN, type Env } from "./api";
import { runDiscoverySync } from "./discovery";

const sitemapEntries: MultilingualSitemapEntry[] = [
  { path: "/" },
  { path: "/compare" },
  ...COMPARE_PAIRS.map((p) => ({ path: `/compare/${p.slug}` })),
  { path: "/budget" },
  ...BUDGET_SCENARIOS.map((s) => ({ path: `/budget/${s.slug}` })),
  { path: "/guides", locales: BILINGUAL_ONLY_LOCALES },
  ...GUIDES.map((g) => ({ path: `/guides/${g.slug}`, locales: BILINGUAL_ONLY_LOCALES })),
  { path: "/pricing" },
  { path: "/export" },
  { path: "/submit" },
  { path: "/privacy" },
  { path: "/terms" },
  { path: "/refund" },
  { path: "/media-credits" },
  ...items.map((it) => ({ path: `/tools/${it.slug}` })),
];

const knownBarePaths = new Set<string>(["/account", ...sitemapEntries.map((e) => e.path)]);
const api = createApi();

const NOT_FOUND_HTML = (isZh: boolean) => `<!doctype html>
<html lang="${isZh ? "zh-CN" : "en"}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>${isZh ? "未找到页面" : "Page not found"} | RouteHarrier</title>
  <meta name="robots" content="noindex">
  <style>
    body{margin:0;background:#f3f6f7;color:#0e3b43;font-family:system-ui,-apple-system,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px}
    main{max-width:460px;background:#ffffff;border:1px solid #d5dfe2;border-radius:12px;padding:34px}
    h1{margin:0 0 12px;font-size:26px;font-weight:700}
    p{margin:0 0 22px;color:#486066;line-height:1.6}
    a{display:inline-block;padding:10px 18px;background:#b45309;color:#fff;text-decoration:none;border-radius:8px;font-weight:600}
  </style>
</head>
<body>
  <main>
    <h1>${isZh ? "未找到该页面（404）" : "Page not found (404)"}</h1>
    <p>${isZh ? "您访问的地址在 RouteHarrier 中不存在。" : "The route you requested does not exist on RouteHarrier."}</p>
    <a href="${isZh ? "/zh" : "/"}">${isZh ? "返回目录首页" : "Return to directory"}</a>
  </main>
</body>
</html>`;

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);
    const { pathname } = url;

    if (pathname === "/favicon.ico") {
      return new Response(null, { status: 204, headers: { "Cache-Control": "public, max-age=86400" } });
    }
    if (pathname.startsWith("/ph/")) return proxyPostHogRequest(request);
    if (pathname.startsWith("/api/")) return api.fetch(request, env, ctx);
    if (pathname === "/robots.txt") return buildMultilingualRobotsTxt(PROD_ORIGIN, url.hostname === "routeharrier.windseed.app");
    if (pathname === "/sitemap.xml") {
      return new Response(buildMultilingualSitemapXml(PROD_ORIGIN, sitemapEntries, "2026-12-25"), {
        status: 200,
        headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
      });
    }
    if (pathname === "/llms.txt") {
      const txt = [
        "# RouteHarrier",
        "> 2026 Route Optimization, Last-Mile Delivery, Fleet GPS & ELD Telematics, Freight TMS & Yard Scheduling Software Pricing Directory.",
        "",
        `- Catalog size: ${items.length} verified platforms (${pricedItems.length} with verified 2026 USD rate cards or active open-source licenses).`,
        `- Primary URL: ${PROD_ORIGIN}`,
        `- Notice: Informational software pricing reference only; does not constitute FMCSA/ELD regulatory compliance certification, DOT hours-of-service legal counsel, hazmat routing certification, or IFTA fuel-tax filing advice.`,
      ].join("\n");
      return new Response(txt, { status: 200, headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
    }

    const legacyRedirect = buildLegacyLangRedirectResponse(request);
    if (legacyRedirect) return legacyRedirect;

    if (pathname.startsWith("/assets/") || pathname.startsWith("/media/") || (env.INDEXNOW_KEY && pathname === `/${env.INDEXNOW_KEY}.txt`)) {
      if (env.ASSETS) return env.ASSETS.fetch(request);
    }

    const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, "") : "/";
    const loc = extractLocaleFromPathname(normalized);
    const bare = stripLocalePrefix(normalized);
    if (!knownBarePaths.has(bare)) {
      return new Response(NOT_FOUND_HTML(loc === "zh" || loc === "zh-tw"), {
        status: 404,
        headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" },
      });
    }

    return finalizeMultilingualPageHeaders(await handler.fetch(request), request, {
      isProdHost: url.hostname === "routeharrier.windseed.app",
    });
  },

  async scheduled(_controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(runDiscoverySync(env.DB));
  },
};
