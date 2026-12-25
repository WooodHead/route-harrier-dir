export const GA4_ID = "G-L2ZKRC9SKG";
export const CLARITY_ID = "wder27n1t7";

export function trackEvent(
  eventName: string,
  routePath: string,
  locale: string,
  meta: Record<string, string | number | boolean> = {},
): void {
  if (typeof window === "undefined") return;
  if (window.location.hostname !== "routeharrier.windseed.app") return;
  try {
    void fetch("/api/metrics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ eventName, routePath, locale, meta }),
      keepalive: true,
    }).catch(() => {});
    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === "function") w.gtag("event", eventName, { routePath, locale, ...meta });
  } catch {
    // Non-blocking telemetry
  }
}
