import { createFileRoute } from "@tanstack/react-router";
import { PROD_ORIGIN } from "../lib/constants";
import { loadMessages } from "../lib/i18n";
import { buildMultilingualSeoHead, type SiteLocale } from "../lib/i18n-prefix-seo";
import { DirectoryPage } from "../components/pages";

export const Route = createFileRoute("/")({
  loader: async () => {
    const locale: SiteLocale = "en";
    return { locale, messages: await loadMessages(locale) };
  },
  head: ({ loaderData }) => {
    const m = loaderData?.messages;
    const head = buildMultilingualSeoHead({
      origin: PROD_ORIGIN,
      pathname: "/",
      locale: "en",
      title: m?.metaTitle || "RouteHarrier · 2026 Route Optimization, Fleet GPS & TMS Pricing",
      description: m?.metaDesc || "Compare verified 2026 route optimization, last-mile delivery, fleet GPS, freight TMS, and yard scheduling rate cards and OSS licenses.",
    });
    const meta = head.meta
      .filter((entry) => entry.property !== "og:image" && entry.name !== "twitter:image")
      .map((entry) => (entry.name === "twitter:card" ? { ...entry, content: "summary" } : entry));
    return { meta, links: head.links };
  },
  component: () => {
    const { locale, messages } = Route.useLoaderData();
    return <DirectoryPage locale={locale} m={messages} />;
  },
});
