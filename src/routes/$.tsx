import { createFileRoute } from "@tanstack/react-router";
import { BUDGET_SCENARIOS, COMPARE_PAIRS, GUIDES } from "../data/collections";
import { bySlug } from "../lib/catalog";
import { PROD_ORIGIN } from "../lib/constants";
import { loadGuideDoc, type GuideDoc } from "../lib/guides";
import { loadMessages } from "../lib/i18n";
import {
  BILINGUAL_ONLY_LOCALES,
  buildMultilingualSeoHead,
  extractLocaleFromPathname,
  stripLocalePrefix,
  type SiteLocale,
} from "../lib/i18n-prefix-seo";
import { AccountPage, BudgetDetailPage, BudgetListPage, CompareDetailPage, CompareListPage, DirectoryPage, ExportPage, GuideDetailPage, GuidesListPage, LegalPage, MediaCreditsPage, PricingPage, SubmitPage, ToolDetailPage } from "../components/pages";

interface RouteData {
  locale: SiteLocale;
  bare: string;
  messages: Awaited<ReturnType<typeof loadMessages>>;
  guideDoc: GuideDoc | null;
}

export const Route = createFileRoute("/$")({
  loader: async ({ params }): Promise<RouteData> => {
    const raw = `/${params._splat || ""}`;
    const normalized = raw.length > 1 ? raw.replace(/\/+$/, "") : "/";
    const locale = extractLocaleFromPathname(normalized);
    const bare = stripLocalePrefix(normalized);
    const messages = await loadMessages(locale);
    let guideDoc: GuideDoc | null = null;
    if (bare.startsWith("/guides/")) {
      guideDoc = await loadGuideDoc(bare.slice("/guides/".length), locale);
    }
    return { locale, bare, messages, guideDoc };
  },
  head: ({ loaderData }) => {
    if (!loaderData) return {};
    const { locale, bare, messages: m, guideDoc } = loaderData;
    let title = m.metaTitle;
    let description = m.metaDesc;
    let locales: readonly SiteLocale[] | undefined;
    if (bare.startsWith("/tools/")) {
      const t = bySlug.get(bare.slice("/tools/".length));
      if (t) { title = `${t.name} Pricing & License | RouteHarrier`; description = t.desc; }
    } else if (bare === "/compare") title = `${m.navCompare} | RouteHarrier`;
    else if (bare.startsWith("/compare/")) {
      const pair = COMPARE_PAIRS.find((p) => `/compare/${p.slug}` === bare);
      if (pair) title = `${pair.title} | RouteHarrier`;
    } else if (bare === "/budget") title = `${m.navBudget} | RouteHarrier`;
    else if (bare.startsWith("/budget/")) {
      const sc = BUDGET_SCENARIOS.find((s) => `/budget/${s.slug}` === bare);
      if (sc) title = `${sc.title} | RouteHarrier`;
    } else if (bare === "/guides") {
      title = `${m.navGuides} | RouteHarrier`;
      locales = BILINGUAL_ONLY_LOCALES;
    } else if (bare.startsWith("/guides/")) {
      title = guideDoc ? `${guideDoc.title} | RouteHarrier` : `${m.navGuides} | RouteHarrier`;
      description = guideDoc?.subtitle || m.metaDesc;
      locales = BILINGUAL_ONLY_LOCALES;
    } else if (bare === "/pricing") title = `${m.navPricing} | RouteHarrier`;
    else if (bare === "/export") title = `${m.exportTitle} | RouteHarrier`;
    else if (bare === "/submit") title = `${m.navSubmit} | RouteHarrier`;
    else if (bare === "/account") title = `${m.navAccount} | RouteHarrier`;
    else if (bare === "/privacy") title = `${m.footerPrivacy} | RouteHarrier`;
    else if (bare === "/terms") title = `${m.footerTerms} | RouteHarrier`;
    else if (bare === "/refund") title = `${m.footerRefund} | RouteHarrier`;
    else if (bare === "/media-credits") title = `${m.creditsTitle} | RouteHarrier`;
    const head = buildMultilingualSeoHead({ origin: PROD_ORIGIN, pathname: bare, locale, title, description, enabledLocales: locales });
    const meta = head.meta
      .filter((entry) => entry.property !== "og:image" && entry.name !== "twitter:image")
      .map((entry) => (entry.name === "twitter:card" ? { ...entry, content: "summary" } : entry));
    return { meta, links: head.links };
  },
  component: () => {
    const { locale, bare, messages: m, guideDoc } = Route.useLoaderData();
    if (bare === "/") return <DirectoryPage locale={locale} m={m} />;
    if (bare === "/compare") return <CompareListPage locale={locale} m={m} />;
    if (bare.startsWith("/compare/")) return <CompareDetailPage locale={locale} m={m} slug={bare.slice("/compare/".length)} />;
    if (bare === "/budget") return <BudgetListPage locale={locale} m={m} />;
    if (bare.startsWith("/budget/")) return <BudgetDetailPage locale={locale} m={m} slug={bare.slice("/budget/".length)} />;
    if (bare === "/guides") return <GuidesListPage locale={locale} m={m} />;
    if (bare.startsWith("/guides/")) {
      const slug = bare.slice("/guides/".length);
      if (GUIDES.some((g) => g.slug === slug) && guideDoc) return <GuideDetailPage locale={locale} m={m} doc={guideDoc} />;
      return <GuidesListPage locale={locale} m={m} />;
    }
    if (bare.startsWith("/tools/")) return <ToolDetailPage locale={locale} m={m} slug={bare.slice("/tools/".length)} />;
    if (bare === "/pricing") return <PricingPage locale={locale} m={m} />;
    if (bare === "/export") return <ExportPage locale={locale} m={m} />;
    if (bare === "/submit") return <SubmitPage locale={locale} m={m} />;
    if (bare === "/account") return <AccountPage locale={locale} m={m} />;
    if (bare === "/privacy") return <LegalPage locale={locale} m={m} kind="privacy" />;
    if (bare === "/terms") return <LegalPage locale={locale} m={m} kind="terms" />;
    if (bare === "/refund") return <LegalPage locale={locale} m={m} kind="refund" />;
    if (bare === "/media-credits") return <MediaCreditsPage locale={locale} m={m} />;
    return <DirectoryPage locale={locale} m={m} />;
  },
});
