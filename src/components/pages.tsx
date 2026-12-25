import { BUDGET_SCENARIOS, COMPARE_PAIRS, GUIDES } from "../data/collections";
import { bySlug, estimateMonthly, formatMoney, items, logoPath } from "../lib/catalog";
import type { GuideDoc } from "../lib/guides";
import { localizePath, type SiteLocale } from "../lib/i18n-prefix-seo";
import type { Messages } from "../lib/i18n/en";
import { categoryLabel, isZhLocale, modelLabel, unitLabel } from "../lib/labels";
import { DirectoryView } from "./directory";
import { Shell } from "./shell";
import { AccountBody, ExportBody, GuideArticleBody, PricingBody, SubmitBody, ToolDetailBody } from "./subpages";

export function DirectoryPage(props: { locale: SiteLocale; m: Messages }) {
  return <Shell locale={props.locale} m={props.m} activeNav="dir"><DirectoryView locale={props.locale} m={props.m} /></Shell>;
}

export function CompareListPage(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const href = (p: string) => localizePath(p, locale);
  return (
    <Shell locale={locale} m={m} activeNav="compare">
      <div className="rh-page-head"><h1>{m.compareTitle}</h1><p>{m.compareSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-three-col">
          {COMPARE_PAIRS.map((p) => (
            <a key={p.slug} href={href(`/compare/${p.slug}`)} className="rh-oss-card" style={{ color: "var(--rh-petrol)" }}>
              <strong>{p.title}</strong>
              <span style={{ fontSize: 13.5, color: "var(--rh-ink-muted)" }}>{p.focus}</span>
            </a>
          ))}
        </div>
      </main>
    </Shell>
  );
}

export function CompareDetailPage(props: { locale: SiteLocale; m: Messages; slug: string }) {
  const { locale, m, slug } = props;
  const pair = COMPARE_PAIRS.find((p) => p.slug === slug);
  const parts = slug.split("-vs-");
  const a = bySlug.get(pair?.a ?? parts[0]);
  const b = bySlug.get(pair?.b ?? parts[1]);
  const href = (p: string) => localizePath(p, locale);
  const sample = { vehicles: 15, deliveries: 1000, dispatchers: 3, cycle: "annual" as const };
  return (
    <Shell locale={locale} m={m} activeNav="compare">
      <div className="rh-page-head">
        <a href={href("/compare")} style={{ fontSize: 13.5, display: "inline-block", marginBottom: 10 }}>← {m.navCompare}</a>
        <h1>{pair?.title || `${a?.name || parts[0]} vs ${b?.name || parts[1]}`}</h1>
        <p>{pair?.focus || m.compareSub}</p>
      </div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        {a && b ? (
          <div className="rh-table-wrap">
            <table className="rh-table">
              <thead><tr><th>Metric</th><th>{a.name}</th><th>{b.name}</th></tr></thead>
              <tbody>
                <tr><td>{m.colCategory}</td><td>{categoryLabel(a.cat, m)}</td><td>{categoryLabel(b.cat, m)}</td></tr>
                <tr><td>{m.colModel}</td><td>{modelLabel(a.model, m)}</td><td>{modelLabel(b.model, m)}</td></tr>
                <tr><td>{m.colUnit}</td><td>{a.model === "oss" ? m.modelOss : unitLabel(a.rate?.unit, m)}</td><td>{b.model === "oss" ? m.modelOss : unitLabel(b.rate?.unit, m)}</td></tr>
                <tr><td>15 veh / 1k stops</td><td className="rh-mono">{a.model === "oss" ? "$0" : estimateMonthly(a, sample) !== null ? formatMoney(estimateMonthly(a, sample)!) : m.modelQuote}</td><td className="rh-mono">{b.model === "oss" ? "$0" : estimateMonthly(b, sample) !== null ? formatMoney(estimateMonthly(b, sample)!) : m.modelQuote}</td></tr>
                <tr><td>{m.toolPricingNote}</td><td>{a.rate?.note || a.oss?.license || "Custom quote"}</td><td>{b.rate?.note || b.oss?.license || "Custom quote"}</td></tr>
                <tr><td>Details</td><td><a href={href(`/tools/${a.slug}`)}>{m.btnDetails}</a></td><td><a href={href(`/tools/${b.slug}`)}>{m.btnDetails}</a></td></tr>
              </tbody>
            </table>
          </div>
        ) : <div className="rh-panel"><p>{m.compareSelectTwo}</p></div>}
        <aside className="rh-disclaimer"><strong>{m.disclaimerTitle}:</strong> {m.disclaimerBody}</aside>
      </main>
    </Shell>
  );
}

export function BudgetListPage(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const href = (p: string) => localizePath(p, locale);
  return (
    <Shell locale={locale} m={m} activeNav="budget">
      <div className="rh-page-head"><h1>{m.budgetTitle}</h1><p>{m.budgetSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-three-col">
          {BUDGET_SCENARIOS.map((s) => (
            <a key={s.slug} href={href(`/budget/${s.slug}`)} className="rh-oss-card" style={{ color: "var(--rh-petrol)" }}>
              <strong>{s.title}</strong>
              <span className="rh-mono" style={{ fontSize: 12.5, color: "var(--rh-teal)" }}>{s.vehicles} veh · {s.deliveries.toLocaleString("en-US")} stops · {s.cycle}</span>
              <span style={{ fontSize: 13.5, color: "var(--rh-ink-muted)" }}>{s.summary}</span>
            </a>
          ))}
        </div>
      </main>
    </Shell>
  );
}

export function BudgetDetailPage(props: { locale: SiteLocale; m: Messages; slug: string }) {
  const { locale, m, slug } = props;
  const sc = BUDGET_SCENARIOS.find((s) => s.slug === slug);
  const href = (p: string) => localizePath(p, locale);
  const input = sc ? { vehicles: sc.vehicles, deliveries: sc.deliveries, dispatchers: sc.dispatchers, cycle: sc.cycle } : { vehicles: 15, deliveries: 1000, dispatchers: 3, cycle: "annual" as const };
  const ranked = items.filter((it) => it.rate !== null).map((it) => ({ it, est: estimateMonthly(it, input) ?? 0 })).sort((a, b) => a.est - b.est).slice(0, 20);
  return (
    <Shell locale={locale} m={m} activeNav="budget">
      <div className="rh-page-head">
        <a href={href("/budget")} style={{ fontSize: 13.5, display: "inline-block", marginBottom: 10 }}>← {m.navBudget}</a>
        <h1>{sc?.title || m.budgetTitle}</h1>
        <p>{sc?.summary || m.budgetSub}</p>
      </div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-table-wrap">
          <table className="rh-table">
            <thead><tr><th>{m.colPlatform}</th><th>{m.colCategory}</th><th>{m.colUnit}</th><th>{m.colEstMo}</th></tr></thead>
            <tbody>
              {ranked.map(({ it, est }) => (
                <tr key={it.slug}>
                  <td><div className="rh-table-plat"><img className="rh-logo" src={logoPath(it.slug)} alt="" loading="lazy" width={26} height={26} style={{ width: 26, height: 26 }} /><a href={href(`/tools/${it.slug}`)} style={{ color: "var(--rh-petrol)" }}>{it.name}</a></div></td>
                  <td>{categoryLabel(it.cat, m)}</td>
                  <td>{unitLabel(it.rate?.unit, m)}</td>
                  <td className="rh-mono" style={{ fontWeight: 600 }}>{formatMoney(est)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <aside className="rh-disclaimer"><strong>{m.disclaimerTitle}:</strong> {m.disclaimerBody}</aside>
      </main>
    </Shell>
  );
}

export function GuidesListPage(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const zh = isZhLocale(locale);
  const href = (p: string) => localizePath(p, zh ? "zh" : "en");
  return (
    <Shell locale={locale} m={m} activeNav="guides">
      <div className="rh-page-head"><h1>{m.guidesTitle}</h1><p>{m.guidesSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-two-col">
          {GUIDES.map((g) => (
            <a key={g.slug} href={href(`/guides/${g.slug}`)} className="rh-panel" style={{ color: "var(--rh-petrol)", display: "flex", flexDirection: "column", gap: 8 }}>
              <strong style={{ fontSize: 19 }}>{zh ? g.titleZh : g.titleEn}</strong>
              <span style={{ fontSize: 14.5, color: "var(--rh-ink-muted)" }}>{zh ? g.summaryZh : g.summaryEn}</span>
            </a>
          ))}
        </div>
      </main>
    </Shell>
  );
}

export function GuideDetailPage(props: { locale: SiteLocale; m: Messages; doc: GuideDoc }) {
  return <Shell locale={props.locale} m={props.m} activeNav="guides"><GuideArticleBody locale={props.locale} m={props.m} doc={props.doc} /></Shell>;
}
export function ToolDetailPage(props: { locale: SiteLocale; m: Messages; slug: string }) {
  return <Shell locale={props.locale} m={props.m} activeNav="dir"><ToolDetailBody locale={props.locale} m={props.m} slug={props.slug} /></Shell>;
}
export function PricingPage(props: { locale: SiteLocale; m: Messages }) {
  return <Shell locale={props.locale} m={props.m} activeNav="pricing"><PricingBody locale={props.locale} m={props.m} /></Shell>;
}
export function ExportPage(props: { locale: SiteLocale; m: Messages }) {
  return <Shell locale={props.locale} m={props.m} activeNav="pricing"><ExportBody locale={props.locale} m={props.m} /></Shell>;
}
export function SubmitPage(props: { locale: SiteLocale; m: Messages }) {
  return <Shell locale={props.locale} m={props.m} activeNav="submit"><SubmitBody locale={props.locale} m={props.m} /></Shell>;
}
export function AccountPage(props: { locale: SiteLocale; m: Messages }) {
  return <Shell locale={props.locale} m={props.m} activeNav="account"><AccountBody locale={props.locale} m={props.m} /></Shell>;
}

export function LegalPage(props: { locale: SiteLocale; m: Messages; kind: "privacy" | "terms" | "refund" }) {
  const { locale, m, kind } = props;
  const title = kind === "privacy" ? m.footerPrivacy : kind === "terms" ? m.footerTerms : m.footerRefund;
  const body = kind === "privacy" ? m.privacyBody : kind === "terms" ? m.termsBody : m.refundBody;
  return (
    <Shell locale={locale} m={m} activeNav="dir">
      <div className="rh-page-head"><h1>{title}</h1></div>
      <main className="rh-main" style={{ paddingTop: 18 }}><div className="rh-panel" style={{ maxWidth: 740, lineHeight: 1.75 }}><p style={{ marginTop: 0 }}>{body}</p></div></main>
    </Shell>
  );
}

export function MediaCreditsPage(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  return (
    <Shell locale={locale} m={m} activeNav="dir">
      <div className="rh-page-head"><h1>{m.creditsTitle}</h1><p>{m.creditsSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-table-wrap">
          <table className="rh-table">
            <thead><tr><th>{m.colPlatform}</th><th>Official URL</th><th>Pricing / Repository</th></tr></thead>
            <tbody>
              {items.map((it) => (
                <tr key={it.slug}>
                  <td>{it.name}</td>
                  <td><a href={it.url} target="_blank" rel="noopener noreferrer">{it.url}</a></td>
                  <td><a href={it.pricingUrl} target="_blank" rel="noopener noreferrer">{it.pricingUrl}</a></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </Shell>
  );
}
