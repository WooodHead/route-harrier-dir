/**
 * 目录站共用 Windseed 账号会话与 Dodo 结账代理路由（SM-12）
 * 纯后端 Hono 路由与 Cookie 读写逻辑，不含任何前端页面或视觉样式。
 */

import type { Hono } from "hono";
import {
  evaluateFeaturedMembership,
  isValidSubmissionId,
} from "./directory-core";
import type { PlatformProxyEnv } from "./worker-platform-proxy";

export interface DirectoryAccountRouteOptions {
  productId: string;
  brandName: string;
  sessionCookieName: string;
  defaultWindseedOrigin?: string;
  proPriceUsd: number;
  featuredPriceUsd: number;
}

export interface DirectoryAccountOverview {
  loggedIn: boolean;
  active: boolean;
  featuredActive: boolean;
  plan: string;
  email: string | null;
  accountId: string | null;
  windseedOrigin: string;
  activePlans: Array<{ planSlug?: string; status?: string }>;
}

export function readCookieValue(req: Request, name: string): string | null {
  const raw = req.headers.get("cookie") || "";
  for (const part of raw.split(";")) {
    const [k, ...rest] = part.trim().split("=");
    if (k === name) return decodeURIComponent(rest.join("="));
  }
  return null;
}

export function resolveWindseedOrigin(
  env: PlatformProxyEnv,
  fallback = "https://windseed.app"
): string {
  return (env.WINDSEED_ACCOUNT_ORIGIN || fallback).replace(/\/$/, "");
}

export async function fetchWindseedUpstream(
  env: PlatformProxyEnv,
  path: string,
  init?: RequestInit,
  fallbackOrigin = "https://windseed.app"
): Promise<Response> {
  const origin = resolveWindseedOrigin(env, fallbackOrigin);
  const url = `${origin}${path}`;
  if (env.WINDSEED_AUTH) {
    return env.WINDSEED_AUTH.fetch(new Request(url, init));
  }
  return fetch(url, init);
}

export async function loadDirectoryAccountOverview(
  env: PlatformProxyEnv,
  token: string | null,
  productId: string,
  fallbackOrigin = "https://windseed.app"
): Promise<DirectoryAccountOverview> {
  const windseedOrigin = resolveWindseedOrigin(env, fallbackOrigin);
  const empty: DirectoryAccountOverview = {
    loggedIn: false,
    active: false,
    featuredActive: false,
    plan: "free",
    email: null,
    accountId: null,
    windseedOrigin,
    activePlans: [],
  };
  if (!token) return empty;
  try {
    const upstream = await fetchWindseedUpstream(
      env,
      `/api/account/overview?productId=${encodeURIComponent(productId)}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          Accept: "application/json",
        },
      },
      fallbackOrigin
    );
    if (!upstream.ok) return empty;
    const raw = (await upstream.json()) as {
      account?: { id?: string; email?: string };
      user?: { id?: string; email?: string };
      entitlements?: Array<{ planSlug?: string; status?: string }>;
      activePlans?: Array<{ planSlug?: string; status?: string }>;
      active?: boolean;
      plan?: string;
    };
    const plans = raw.activePlans || raw.entitlements || [];
    const proActive =
      Boolean(raw.active) ||
      plans.some(
        (p) =>
          p?.planSlug === "pro" &&
          (!p.status || p.status === "active" || p.status === "paid" || p.status === "completed")
      );
    const featuredActive = evaluateFeaturedMembership(plans, "featured");
    const email = raw.account?.email || raw.user?.email || null;
    const accountId = raw.account?.id || raw.user?.id || null;
    return {
      loggedIn: Boolean(email || accountId),
      active: proActive,
      featuredActive,
      plan: proActive ? "pro" : featuredActive ? "featured" : raw.plan || "free",
      email,
      accountId,
      windseedOrigin,
      activePlans: plans,
    };
  } catch {
    return empty;
  }
}

export function registerDirectoryAccountRoutes<E extends PlatformProxyEnv>(
  app: Hono<{ Bindings: E }>,
  opts: DirectoryAccountRouteOptions
) {
  const fallbackOrigin = opts.defaultWindseedOrigin || "https://windseed.app";

  app.get("/api/account/config", (c) =>
    c.json({
      ok: true,
      productId: opts.productId,
      brand: opts.brandName,
      windseedOrigin: resolveWindseedOrigin(c.env, fallbackOrigin),
      plans: {
        pro: { slug: "pro", priceUsd: opts.proPriceUsd },
        featured: { slug: "featured", priceUsd: opts.featuredPriceUsd },
      },
    })
  );

  app.post("/api/account/session", async (c) => {
    const body = (await c.req.json().catch(() => null)) as { token?: string } | null;
    const token = String(body?.token || "").trim();
    if (!token || token.length < 16 || token.length > 2048) {
      return c.json({ ok: false, error: "Invalid session token" }, 400);
    }
    const res = c.json({ ok: true });
    res.headers.append(
      "Set-Cookie",
      `${opts.sessionCookieName}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=2592000`
    );
    return res;
  });

  app.post("/api/account/logout", (c) => {
    const res = c.json({ ok: true });
    res.headers.append(
      "Set-Cookie",
      `${opts.sessionCookieName}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`
    );
    return res;
  });

  app.get("/api/account/overview", async (c) => {
    const token = readCookieValue(c.req.raw, opts.sessionCookieName);
    const overview = await loadDirectoryAccountOverview(c.env, token, opts.productId, fallbackOrigin);
    return c.json(overview);
  });

  app.get("/api/account/me", async (c) => {
    const token = readCookieValue(c.req.raw, opts.sessionCookieName);
    const overview = await loadDirectoryAccountOverview(c.env, token, opts.productId, fallbackOrigin);
    return c.json(overview);
  });

  app.post("/api/account/checkout", async (c) => {
    const token = readCookieValue(c.req.raw, opts.sessionCookieName);
    if (!token) {
      return c.json({ ok: false, error: "Sign in with Google required" }, 401);
    }
    const body = (await c.req.json().catch(() => null)) as {
      planSlug?: string;
      submissionId?: string;
    } | null;
    const planSlug = body?.planSlug === "featured" ? "featured" : "pro";
    const payload: Record<string, string> = {
      productId: opts.productId,
      planSlug,
    };
    if (body?.submissionId && isValidSubmissionId(body.submissionId)) {
      payload.referenceId = body.submissionId.trim();
    }
    const upstream = await fetchWindseedUpstream(
      c.env,
      "/api/account/checkout",
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      },
      fallbackOrigin
    );
    const text = await upstream.text();
    return new Response(text, {
      status: upstream.status,
      headers: { "Content-Type": "application/json" },
    });
  });
}
