/**
 * 全站通用 Cloudflare Worker 安全与代理中间件（SM-02）
 * 统一封装：PostHog /ph/* 防爬虫代理、WindSeed 统一反馈转发、非生产域名 noindex 保护、
 * 静态资源错误禁缓存与 D1 统计真人请求校验。严禁包含任何业务 UI 或视觉样式。
 */

import { isBotUserAgent, isDatacenterAsn } from "./bot-and-behavior";

export interface PlatformProxyEnv {
  ASSETS?: Fetcher;
  WINDSEED_AUTH?: Fetcher;
  WINDSEED_ACCOUNT_ORIGIN?: string;
}

export function isHumanAnalyticsRequest(request: Request, prodHost: string): boolean {
  const url = new URL(request.url);
  if (url.hostname.toLowerCase() !== prodHost.toLowerCase()) return false;
  const ua = request.headers.get("user-agent") || "";
  if (isBotUserAgent(ua)) return false;
  const cf = (request as unknown as { cf?: { asn?: number } }).cf;
  if (isDatacenterAsn(cf?.asn)) return false;
  return true;
}

export async function proxyPostHogRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const subPath = url.pathname.replace(/^\/ph/, "") || "/";
  const isStatic = subPath.startsWith("/static/");
  const ua = request.headers.get("user-agent") || "";
  const cf = (request as unknown as { cf?: { asn?: number } }).cf;

  if (!isStatic && (isBotUserAgent(ua) || isDatacenterAsn(cf?.asn))) {
    return new Response(JSON.stringify({ status: 1 }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const targetHost = isStatic ? "https://us-assets.i.posthog.com" : "https://us.i.posthog.com";
  const upstreamUrl = `${targetHost}${subPath}${url.search}`;
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.delete("cookie");

  return fetch(upstreamUrl, {
    method: request.method,
    headers,
    body: request.method === "GET" || request.method === "HEAD" ? undefined : request.body,
  });
}

export async function proxyFeedbackToWindseed(
  request: Request,
  env: PlatformProxyEnv,
  opts: { siteId: string; prodOrigin: string }
): Promise<Response> {
  const body = (await request.json().catch(() => null)) as {
    message?: string;
    email?: string;
    page?: string;
  } | null;

  const message = String(body?.message || "").trim();
  if (message.length < 4 || message.length > 2000) {
    return new Response(JSON.stringify({ ok: false, error: "Message must be 4-2000 characters" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const payload = JSON.stringify({
    product: opts.siteId,
    sourceUrl: `${opts.prodOrigin}${String(body?.page || "/").slice(0, 160)}`,
    email: String(body?.email || "").trim().slice(0, 160) || undefined,
    message,
  });

  const init: RequestInit = {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload,
  };

  try {
    const upstream = env.WINDSEED_AUTH
      ? await env.WINDSEED_AUTH.fetch(new Request("https://windseed.app/api/feedback", init))
      : await fetch(`${(env.WINDSEED_ACCOUNT_ORIGIN || "https://windseed.app").replace(/\/$/, "")}/api/feedback`, init);

    if (upstream.ok) {
      return new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    }
    return new Response(JSON.stringify({ ok: false, error: "Feedback service unavailable" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  } catch {
    return new Response(JSON.stringify({ ok: false, error: "Feedback forward error" }), {
      status: 502,
      headers: { "Content-Type": "application/json" },
    });
  }
}

export function buildRobotsTxtResponse(
  prodOrigin: string,
  disallowPaths: string[] = ["/api/", "/account"]
): Response {
  const lines = [
    "User-agent: *",
    "Allow: /",
    ...disallowPaths.map((p) => `Disallow: ${p}`),
    `Sitemap: ${prodOrigin.replace(/\/$/, "")}/sitemap.xml`,
  ];
  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

export async function fetchStaticAssetNoCacheErrors(
  assets: Fetcher,
  request: Request
): Promise<Response> {
  const assetRes = await assets.fetch(request);
  if (assetRes.status >= 400) {
    const noCache = new Response(assetRes.body, assetRes);
    noCache.headers.set("Cache-Control", "no-store");
    return noCache;
  }
  return assetRes;
}

export function applyNonProdNoindex(
  response: Response,
  requestHostname: string,
  prodHost: string
): Response {
  if (requestHostname.toLowerCase() === prodHost.toLowerCase()) {
    return response;
  }
  const headers = new Headers(response.headers);
  headers.set("X-Robots-Tag", "noindex, nofollow");
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
