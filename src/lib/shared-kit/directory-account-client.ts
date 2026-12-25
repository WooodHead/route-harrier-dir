/**
 * 目录站共用 Windseed 一键 Google 登录与 Dodo 结账客户端（SM-03）
 * 自动接收主站回调 #ws_session= 并写入同源 HttpOnly Cookie，随后清理地址栏；
 * 纯技术状态与接口调用，不含任何界面组件或样式。
 */

import { useCallback, useEffect, useState } from "react";

export interface WindseedAccountState {
  loading: boolean;
  loggedIn: boolean;
  active: boolean;
  featuredActive: boolean;
  plan: string;
  email: string | null;
  accountId: string | null;
  windseedOrigin: string;
}

const INITIAL_ACCOUNT: WindseedAccountState = {
  loading: true,
  loggedIn: false,
  active: false,
  featuredActive: false,
  plan: "free",
  email: null,
  accountId: null,
  windseedOrigin: "https://windseed.app",
};

export function buildWindseedGoogleLoginUrl(
  productId: string,
  windseedOrigin: string,
  fallbackOrigin: string,
  returnTo?: string
): string {
  const origin = windseedOrigin.replace(/\/$/, "");
  const next = returnTo || (typeof window !== "undefined" ? window.location.href : fallbackOrigin);
  return `${origin}/api/account/google/start?productId=${encodeURIComponent(productId)}&returnTo=${encodeURIComponent(next)}`;
}

export function createWindseedAccountHook(productId: string, fallbackOrigin: string) {
  return function useWindseedAccount() {
    const [account, setAccount] = useState<WindseedAccountState>(INITIAL_ACCOUNT);

    const refresh = useCallback(async () => {
      try {
        const res = await fetch("/api/account/overview", { credentials: "include" });
        if (!res.ok) {
          setAccount((prev) => ({ ...prev, loading: false }));
          return;
        }
        const d = (await res.json()) as Partial<WindseedAccountState>;
        setAccount({
          loading: false,
          loggedIn: Boolean(d.loggedIn),
          active: Boolean(d.active),
          featuredActive: Boolean(d.featuredActive),
          plan: d.plan || "free",
          email: d.email || null,
          accountId: d.accountId || null,
          windseedOrigin: d.windseedOrigin || "https://windseed.app",
        });
      } catch {
        setAccount((prev) => ({ ...prev, loading: false }));
      }
    }, []);

    useEffect(() => {
      let alive = true;
      (async () => {
        try {
          const hash = window.location.hash || "";
          const m = hash.match(/ws_session=([^&]+)/);
          if (m && m[1]) {
            const token = decodeURIComponent(m[1]);
            await fetch("/api/account/session", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              credentials: "include",
              body: JSON.stringify({ token }),
            });
            const cleanUrl = `${window.location.pathname}${window.location.search}`;
            window.history.replaceState(null, "", cleanUrl);
          }
        } catch {
          // 忽略回跳解析异常
        }
        if (alive) await refresh();
      })();
      return () => {
        alive = false;
      };
    }, [refresh]);

    const startGoogleSignIn = useCallback(
      (returnTo?: string) => {
        window.location.href = buildWindseedGoogleLoginUrl(
          productId,
          account.windseedOrigin,
          fallbackOrigin,
          returnTo
        );
      },
      [account.windseedOrigin]
    );

    const signOut = useCallback(async () => {
      await fetch("/api/account/logout", { method: "POST", credentials: "include" }).catch(() => {});
      setAccount((prev) => ({
        ...prev,
        loggedIn: false,
        active: false,
        featuredActive: false,
        plan: "free",
        email: null,
        accountId: null,
      }));
    }, []);

    const startCheckout = useCallback(
      async (planSlug: "pro" | "featured", submissionId?: string) => {
        // 免前置登录直连主站收银台，已登录自动附带凭证并按套餐应用优惠码（WELCOME25 / FOUNDER30）
        const origin = (account.windseedOrigin || "https://windseed.app").replace(/\/$/, "");
        const discountCode = planSlug === "featured" ? "FOUNDER30" : "WELCOME25";
        const res = await fetch(`${origin}/api/account/guest-checkout`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            productId,
            planSlug,
            ...(submissionId ? { referenceId: submissionId } : {}),
            discountCode,
            source: `${productId}-${planSlug}`,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          checkoutUrl?: string;
          url?: string;
          alreadyOwned?: boolean;
          error?: string;
        };
        if (data.alreadyOwned) {
          await refresh();
          return { ok: true };
        }
        const checkoutUrl = data.checkoutUrl || data.url;
        if (res.ok && checkoutUrl) {
          try {
            const host = new URL(checkoutUrl).hostname.toLowerCase();
            if (host === "dodopayments.com" || host.endsWith(".dodopayments.com")) {
              window.location.href = checkoutUrl;
              return { ok: true };
            }
          } catch {
            // 忽略异常结账地址
          }
        }
        return { ok: false, error: data.error || "Unable to start checkout right now." };
      },
      [account.windseedOrigin, refresh]
    );

    return { account, refresh, startGoogleSignIn, signOut, startCheckout };
  };
}
