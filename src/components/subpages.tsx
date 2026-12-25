import { useEffect, useState } from "react";
import { bySlug, CATEGORIES, estimateMonthly, formatMoney, items, logoPath, type CategoryId, type PricingModel } from "../lib/catalog";
import type { GuideDoc } from "../lib/guides";
import { localizePath, type SiteLocale } from "../lib/i18n-prefix-seo";
import { fmt } from "../lib/i18n";
import type { Messages } from "../lib/i18n/en";
import { categoryLabel, modelLabel, unitLabel } from "../lib/labels";
import { trackEvent } from "../lib/telemetry";
import { useRouteHarrierAccount } from "./shell";

export function ToolDetailBody(props: { locale: SiteLocale; m: Messages; slug: string }) {
  const { locale, m, slug } = props;
  const tool = bySlug.get(slug);
  const href = (p: string) => localizePath(p, locale);
  if (!tool) {
    return (
      <main className="rh-main">
        <div className="rh-panel"><p>{m.noResults}</p><a className="rh-btn rh-btn-secondary" href={href("/")}>{m.toolBack}</a></div>
      </main>
    );
  }
  const sample = { vehicles: 15, deliveries: 1000, dispatchers: 3, cycle: "annual" as const };
  const est = estimateMonthly(tool, sample);
  const related = items.filter((it) => it.cat === tool.cat && it.slug !== tool.slug).slice(0, 6);

  return (
    <>
      <div className="rh-page-head">
        <a href={href("/")} style={{ fontSize: 13.5, display: "inline-block", marginBottom: 12 }}>← {m.toolBack}</a>
        <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
          <img src={logoPath(tool.slug)} alt="" width={44} height={44} style={{ width: 44, height: 44, borderRadius: 10, background: "#fff", border: "1px solid var(--rh-border)", objectFit: "contain" }} />
          <div>
            <h1>{tool.name}</h1>
            <p>{categoryLabel(tool.cat, m)} · {tool.model === "oss" && tool.oss ? `${tool.oss.license} · ★ ${tool.oss.stars.toLocaleString("en-US")}` : modelLabel(tool.model, m)}</p>
          </div>
        </div>
      </div>

      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-two-col" style={{ marginBottom: 24 }}>
          <div className="rh-panel">
            <p style={{ marginTop: 0, fontSize: 16, lineHeight: 1.65 }}>{tool.desc}</p>
            <img src={`/media/items/previews/${tool.slug}.jpg`} alt={`${tool.name} preview`} width={640} height={380} style={{ width: "100%", height: "auto", borderRadius: 10, border: "1px solid var(--rh-border)", display: "block", marginBottom: 16 }} />
            <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
              <a className="rh-btn rh-btn-amber" href={tool.pricingUrl} target="_blank" rel="noopener noreferrer">{m.toolVisitPricing}</a>
              <a className="rh-btn rh-btn-secondary" href={tool.url} target="_blank" rel="noopener noreferrer">{m.toolVisitSite}</a>
            </div>
          </div>

          <div className="rh-panel">
            <h2 style={{ fontSize: 20, color: "var(--rh-petrol)", marginBottom: 12 }}>{m.toolPricingNote}</h2>
            <p style={{ fontSize: 13.5, color: "var(--rh-ink-muted)", margin: "0 0 8px" }}>
              {fmt(m.toolEstAtCurrent, { veh: sample.vehicles, del: sample.deliveries, disp: sample.dispatchers, cycle: m.cycleAnnual })}
            </p>
            <div className="rh-mono" style={{ fontSize: 32, fontWeight: 700, color: "var(--rh-petrol)", marginBottom: 14 }}>
              {tool.model === "oss" ? m.freeLabel : est !== null ? `${formatMoney(est)}${m.perMoSuffix}` : m.modelQuote}
            </div>
            {tool.rate ? (
              <ul style={{ paddingLeft: 18, margin: "0 0 14px", lineHeight: 1.65 }}>
                <li><strong>{m.colUnit}:</strong> {unitLabel(tool.rate.unit, m)}</li>
                <li><strong>Plan:</strong> {tool.rate.planName}</li>
                <li><strong>{m.cycleAnnual}:</strong> {formatMoney(tool.rate.annualMonthly)} / {m.cycleMonthly}: {formatMoney(tool.rate.monthlyRate)}</li>
                {tool.rate.baseMonthly ? <li><strong>Base fee:</strong> {formatMoney(tool.rate.baseMonthly)}/mo</li> : null}
                {tool.rate.includedOrders ? <li><strong>Included stops/orders:</strong> {tool.rate.includedOrders.toLocaleString("en-US")}</li> : null}
                <li><strong>{m.toolVerifiedDate}:</strong> {tool.rate.verifiedDate}</li>
                <li>{tool.rate.note}</li>
              </ul>
            ) : tool.oss ? (
              <ul style={{ paddingLeft: 18, margin: "0 0 14px", lineHeight: 1.65 }}>
                <li><strong>{m.toolOssLicense}:</strong> {tool.oss.license}</li>
                <li><strong>{m.toolOssStars}:</strong> {tool.oss.stars.toLocaleString("en-US")}</li>
                <li><strong>{m.updatedLabel}:</strong> {tool.oss.pushedAt}</li>
                <li><a href={tool.url} target="_blank" rel="noopener noreferrer">{tool.oss.repo}</a></li>
              </ul>
            ) : (
              <p style={{ color: "var(--rh-ink-muted)" }}>Vendor requires a custom quote. Confirm per-vehicle hardware charges, contract length, and API limits directly before signing.</p>
            )}
            <aside className="rh-disclaimer" style={{ marginTop: 18 }}><strong>{m.disclaimerTitle}:</strong> {m.disclaimerBody}</aside>
          </div>
        </div>

        <h2 style={{ fontSize: 22, color: "var(--rh-petrol)", marginBottom: 14 }}>{m.toolRelated}</h2>
        <div className="rh-three-col">
          {related.map((r) => (
            <article key={r.slug} className="rh-oss-card">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <img className="rh-logo" src={logoPath(r.slug)} alt="" loading="lazy" width={28} height={28} style={{ width: 28, height: 28 }} />
                <a href={href(`/tools/${r.slug}`)} style={{ fontWeight: 700, color: "var(--rh-petrol)" }}>{r.name}</a>
              </div>
              <p style={{ margin: 0, fontSize: 13.5, color: "var(--rh-ink-muted)" }}>{r.desc}</p>
            </article>
          ))}
        </div>
      </main>
    </>
  );
}

export function GuideArticleBody(props: { locale: SiteLocale; m: Messages; doc: GuideDoc }) {
  const { locale, m, doc } = props;
  const href = (p: string) => localizePath(p, locale);
  return (
    <>
      <div className="rh-page-head">
        <a href={href("/guides")} style={{ fontSize: 13.5, display: "inline-block", marginBottom: 10 }}>← {m.navGuides}</a>
        <h1>{doc.title}</h1>
        {doc.subtitle ? <p>{doc.subtitle}</p> : null}
        <div style={{ marginTop: 8, fontSize: 13, color: "var(--rh-ink-muted)" }}>{doc.publishedDate}</div>
      </div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <article className="rh-panel rh-guide-article">
          {doc.disclaimer ? <div className="rh-disclaimer" style={{ marginTop: 0, marginBottom: 22 }}><strong>{m.disclaimerTitle}:</strong> {doc.disclaimer}</div> : null}
          {doc.sections.map((sec, i) => (
            <section key={i}>
              <h2>{sec.heading}</h2>
              {(sec.paragraphs || []).map((p, j) => <p key={j}>{p}</p>)}
              {sec.bullets && sec.bullets.length > 0 ? <ul>{sec.bullets.map((b, k) => <li key={k}>{b}</li>)}</ul> : null}
              {sec.table ? (
                <div className="rh-table-wrap" style={{ margin: "16px 0" }}>
                  <table className="rh-table">
                    <thead><tr>{sec.table.headers.map((h, hi) => <th key={hi}>{h}</th>)}</tr></thead>
                    <tbody>{sec.table.rows.map((row, ri) => <tr key={ri}>{row.map((cell, ci) => <td key={ci}>{cell}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              ) : null}
            </section>
          ))}
          {doc.faqs && doc.faqs.length > 0 ? (
            <section>
              <h2>{m.guideFaq}</h2>
              {doc.faqs.map((fq, i) => <div key={i} style={{ marginBottom: 14 }}><h3 style={{ fontSize: 16, color: "var(--rh-petrol)", marginBottom: 4 }}>{fq.q}</h3><p>{fq.a}</p></div>)}
            </section>
          ) : null}
          {doc.sources && doc.sources.length > 0 ? (
            <section>
              <h2>{m.guideSources}</h2>
              <ul>{doc.sources.map((s, i) => <li key={i}><a href={s.url} target="_blank" rel="noopener noreferrer">{s.label}</a></li>)}</ul>
            </section>
          ) : null}
        </article>
      </main>
    </>
  );
}

export function PricingBody(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const { account, startCheckout } = useRouteHarrierAccount();
  const [err, setErr] = useState("");
  const href = (p: string) => localizePath(p, locale);

  const buyPro = async () => {
    if (account.active) { window.location.href = href("/export"); return; }
    trackEvent("checkout_started", "/pricing", locale, { plan: "pro" });
    const res = await startCheckout("pro");
    if (!res.ok) setErr(m.buyCheckoutErr);
  };

  return (
    <>
      <div className="rh-page-head"><h1>{m.pricingTitle}</h1><p>{m.pricingSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-two-col">
          <div className="rh-panel" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontWeight: 700, color: "var(--rh-amber)" }}>{m.proTitle}</div>
            <div className="rh-mono" style={{ fontSize: 38, fontWeight: 700, color: "var(--rh-petrol)" }}>{m.proPrice}</div>
            <div style={{ fontSize: 13.5, color: "var(--rh-ink-muted)" }}>{m.proPeriod}</div>
            <p style={{ margin: 0 }}>{m.proDesc}</p>
            <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.7 }}>
              <li>{m.proF1}</li><li>{m.proF2}</li><li>{m.proF3}</li><li>{m.proF4}</li>
            </ul>
            <button type="button" className="rh-btn rh-btn-amber" style={{ marginTop: "auto" }} onClick={buyPro}>{account.active ? m.proOwned : m.proCta}</button>
          </div>
          <div className="rh-panel" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <div style={{ fontWeight: 700, color: "var(--rh-teal)" }}>{m.featTitle}</div>
            <div className="rh-mono" style={{ fontSize: 38, fontWeight: 700, color: "var(--rh-petrol)" }}>{m.featPrice}</div>
            <div style={{ fontSize: 13.5, color: "var(--rh-ink-muted)" }}>{m.featPeriod}</div>
            <p style={{ margin: 0 }}>{m.featDesc}</p>
            <ul style={{ paddingLeft: 18, margin: 0, lineHeight: 1.7 }}>
              <li>{m.featF1}</li><li>{m.featF2}</li><li>{m.featF3}</li><li>{m.featF4}</li>
            </ul>
            <a className="rh-btn rh-btn-petrol" style={{ marginTop: "auto" }} href={href("/submit")}>{m.featCta}</a>
          </div>
        </div>
        {err ? <p style={{ color: "var(--rh-amber)", fontWeight: 600 }}>{err}</p> : null}
        <aside className="rh-disclaimer"><strong>{m.disclaimerTitle}:</strong> {m.disclaimerBody}</aside>
      </main>
    </>
  );
}

export function ExportBody(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const { account, startCheckout, startGoogleSignIn } = useRouteHarrierAccount();
  const [msg, setMsg] = useState("");
  const href = (p: string) => localizePath(p, locale);
  const buy = async () => {
    trackEvent("checkout_started", "/export", locale, { plan: "pro" });
    const res = await startCheckout("pro");
    if (!res.ok) setMsg(m.buyCheckoutErr);
  };
  return (
    <>
      <div className="rh-page-head"><h1>{m.exportTitle}</h1><p>{m.exportSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-panel" style={{ maxWidth: 680 }}>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 12, marginBottom: 16 }}>
            <a className="rh-btn rh-btn-secondary" href="/api/export/workbook?mode=sample&vehicles=15&deliveries=1000&dispatchers=3&cycle=annual">{m.exportSampleBtn}</a>
            {account.active ? (
              <a className="rh-btn rh-btn-amber" href="/api/export/workbook?mode=pro&vehicles=15&deliveries=1000&dispatchers=3&cycle=annual">{m.exportProBtn}</a>
            ) : (
              <button type="button" className="rh-btn rh-btn-amber" onClick={buy}>{m.exportBuyBtn}</button>
            )}
          </div>
          {!account.loggedIn ? (
            <div>
              <p style={{ color: "var(--rh-ink-muted)", fontSize: 14 }}>{m.exportSignInHint}</p>
              <button type="button" className="rh-btn rh-btn-secondary" onClick={() => startGoogleSignIn(typeof window !== "undefined" ? `${window.location.origin}${href("/export")}` : undefined)}>{m.accountSignIn}</button>
            </div>
          ) : null}
          {msg ? <p style={{ color: "var(--rh-amber)", fontWeight: 600 }}>{msg}</p> : null}
        </div>
      </main>
    </>
  );
}

export function SubmitBody(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const { startCheckout } = useRouteHarrierAccount();
  const [name, setName] = useState("");
  const [website, setWebsite] = useState("");
  const [category, setCategory] = useState<CategoryId>("route-opt");
  const [pricingModel, setPricingModel] = useState<PricingModel>("commercial");
  const [startingPrice, setStartingPrice] = useState("");
  const [email, setEmail] = useState("");
  const [summary, setSummary] = useState("");
  const [tier, setTier] = useState<"free" | "featured">("free");
  const [statusMsg, setStatusMsg] = useState("");
  const [busy, setBusy] = useState(false);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setStatusMsg("");
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ toolName: name, website, category, pricingModel, startingPrice, contactEmail: email, summary, tier }),
      });
      const d = (await res.json().catch(() => ({}))) as { ok?: boolean; id?: string };
      if (!res.ok || !d.ok || !d.id) setStatusMsg(m.submitErr);
      else if (tier === "featured") {
        trackEvent("vendor_submitted", "/submit", locale, { tier: "featured" });
        const ck = await startCheckout("featured", d.id);
        if (!ck.ok) setStatusMsg(fmt(m.submitOk, { id: d.id }));
      } else {
        trackEvent("vendor_submitted", "/submit", locale, { tier: "free" });
        setStatusMsg(fmt(m.submitOk, { id: d.id }));
        setName(""); setWebsite(""); setStartingPrice(""); setSummary("");
      }
    } finally { setBusy(false); }
  };

  return (
    <>
      <div className="rh-page-head"><h1>{m.submitTitle}</h1><p>{m.submitSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-panel">
          <form className="rh-form" onSubmit={onSubmit}>
            <label className="rh-field"><span className="rh-field-label">{m.submitName}</span><input className="rh-input" required value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label className="rh-field"><span className="rh-field-label">{m.submitWebsite}</span><input className="rh-input" type="url" required placeholder="https://" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
            <div className="rh-two-col">
              <label className="rh-field">
                <span className="rh-field-label">{m.submitCategory}</span>
                <select className="rh-select" value={category} onChange={(e) => setCategory(e.target.value as CategoryId)}>
                  {CATEGORIES.map((c) => <option key={c} value={c}>{categoryLabel(c, m)}</option>)}
                </select>
              </label>
              <label className="rh-field">
                <span className="rh-field-label">{m.submitModel}</span>
                <select className="rh-select" value={pricingModel} onChange={(e) => setPricingModel(e.target.value as PricingModel)}>
                  <option value="commercial">{m.modelCommercial}</option>
                  <option value="freemium">{m.modelFreemium}</option>
                  <option value="oss">{m.modelOss}</option>
                  <option value="quote">{m.modelQuote}</option>
                </select>
              </label>
            </div>
            <label className="rh-field"><span className="rh-field-label">{m.submitStarting}</span><input className="rh-input" value={startingPrice} onChange={(e) => setStartingPrice(e.target.value)} placeholder="e.g. $35/driver/mo" /></label>
            <label className="rh-field"><span className="rh-field-label">{m.submitEmail}</span><input className="rh-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
            <label className="rh-field"><span className="rh-field-label">{m.submitSummary}</span><textarea className="rh-textarea" required minLength={10} value={summary} onChange={(e) => setSummary(e.target.value)} /></label>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 14 }}>
              <label className="rh-check-label"><input type="radio" name="tier" checked={tier === "free"} onChange={() => setTier("free")} /><span>{m.submitTierFree}</span></label>
              <label className="rh-check-label"><input type="radio" name="tier" checked={tier === "featured"} onChange={() => setTier("featured")} /><span>{m.submitTierFeat}</span></label>
            </div>
            <button type="submit" className="rh-btn rh-btn-amber" disabled={busy} style={{ alignSelf: "flex-start" }}>{busy ? m.loadingText : m.submitBtn}</button>
            {statusMsg ? <p style={{ color: "var(--rh-petrol)", fontWeight: 600, margin: 0 }}>{statusMsg}</p> : null}
          </form>
        </div>
      </main>
    </>
  );
}

interface PresetRow { id: string; label: string; vehicles: number; deliveries: number; dispatchers: number; cycle: string; }

export function AccountBody(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const { account, startGoogleSignIn, signOut } = useRouteHarrierAccount();
  const [presets, setPresets] = useState<PresetRow[]>([]);
  const href = (p: string) => localizePath(p, locale);

  useEffect(() => {
    if (!account.loggedIn) { setPresets([]); return; }
    fetch("/api/presets", { credentials: "include" })
      .then((r) => r.json())
      .then((d: unknown) => {
        const payload = d as { presets?: PresetRow[] };
        if (Array.isArray(payload.presets)) setPresets(payload.presets);
      })
      .catch(() => {});
  }, [account.loggedIn]);

  return (
    <>
      <div className="rh-page-head"><h1>{m.accountTitle}</h1><p>{m.accountSub}</p></div>
      <main className="rh-main" style={{ paddingTop: 18 }}>
        <div className="rh-panel" style={{ maxWidth: 680 }}>
          {account.loading ? <p>{m.loadingText}</p> : account.loggedIn ? (
            <>
              <p style={{ marginTop: 0 }}><strong>{m.accountSignedInAs}:</strong> {account.email}</p>
              <p><strong>{m.accountPlan}:</strong> {account.active ? "Pro Workbook Unlocked" : "Free"}</p>
              <div style={{ display: "flex", gap: 10, marginBottom: 22, flexWrap: "wrap" }}>
                {account.active ? <a className="rh-btn rh-btn-amber" href="/api/export/workbook?mode=pro&vehicles=15&deliveries=1000&dispatchers=3&cycle=annual">{m.exportProBtn}</a> : <a className="rh-btn rh-btn-amber" href={href("/pricing")}>{m.proCta}</a>}
                <button type="button" className="rh-btn rh-btn-secondary" onClick={signOut}>{m.accountSignOut}</button>
              </div>
              <h2 style={{ fontSize: 18, color: "var(--rh-petrol)", marginBottom: 10 }}>{m.accountPresets}</h2>
              {presets.length === 0 ? <p style={{ color: "var(--rh-ink-muted)" }}>{m.accountNoPresets}</p> : (
                <ul style={{ paddingLeft: 18, lineHeight: 1.7 }}>
                  {presets.map((p) => <li key={p.id}><strong>{p.label}</strong> ({p.vehicles} veh · {p.deliveries} stops · {p.dispatchers} disp · {p.cycle})</li>)}
                </ul>
              )}
            </>
          ) : (
            <button type="button" className="rh-btn rh-btn-amber" onClick={() => startGoogleSignIn(typeof window !== "undefined" ? `${window.location.origin}${href("/account")}` : undefined)}>{m.accountSignIn}</button>
          )}
        </div>
      </main>
    </>
  );
}
