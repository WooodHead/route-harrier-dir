import { useEffect, useMemo, useState } from "react";
import {
  CATEGORIES,
  estimateMonthly,
  formatMoney,
  items,
  logoPath,
  middleRange,
  previewPath,
  pricedItems,
  type BillingCycle,
  type CategoryId,
} from "../lib/catalog";
import { localizePath, type SiteLocale } from "../lib/i18n-prefix-seo";
import { fmt } from "../lib/i18n";
import type { Messages } from "../lib/i18n/en";
import { categoryLabel, modelLabel, unitLabel } from "../lib/labels";
import { trackEvent } from "../lib/telemetry";
import type { DiscoveredRepo } from "../worker/discovery";
import { useRouteHarrierAccount } from "./shell";

const VEH_PRESETS = [5, 15, 30, 60, 150];
const STOP_PRESETS = [500, 1000, 2500, 5000, 15000];

export function DirectoryView(props: { locale: SiteLocale; m: Messages }) {
  const { locale, m } = props;
  const { account, startCheckout } = useRouteHarrierAccount();
  const [cat, setCat] = useState<"all" | CategoryId>("all");
  const [search, setSearch] = useState("");
  const [modelFilter, setModelFilter] = useState<"all" | "usd" | "freemium" | "oss" | "quote">("all");
  const [sort, setSort] = useState<"rec" | "low" | "high" | "name">("rec");
  const [view, setView] = useState<"cards" | "table">("cards");
  const [visible, setVisible] = useState(48);
  const [vehicles, setVehicles] = useState(15);
  const [deliveries, setDeliveries] = useState(1000);
  const [dispatchers, setDispatchers] = useState(3);
  const [cycle, setCycle] = useState<BillingCycle>("annual");
  const [selected, setSelected] = useState<string[]>([]);
  const [ossRepos, setOssRepos] = useState<DiscoveredRepo[]>([]);
  const [presetMsg, setPresetMsg] = useState("");

  useEffect(() => {
    trackEvent("directory_visit", localizePath("/", locale), locale);
    fetch("/api/discovery/items")
      .then((r) => r.json())
      .then((d: unknown) => {
        const payload = d as { items?: DiscoveredRepo[] };
        if (Array.isArray(payload.items)) setOssRepos(payload.items);
      })
      .catch(() => {});
  }, [locale]);

  const input = useMemo(() => ({ vehicles, deliveries, dispatchers, cycle }), [vehicles, deliveries, dispatchers, cycle]);
  const range = useMemo(() => middleRange(input), [input]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((it) => {
      if (cat !== "all" && it.cat !== cat) return false;
      if (modelFilter === "usd" && (!it.rate || it.model === "oss")) return false;
      if (modelFilter === "freemium" && it.model !== "freemium") return false;
      if (modelFilter === "oss" && it.model !== "oss") return false;
      if (modelFilter === "quote" && it.model !== "quote") return false;
      if (q) {
        const hay = `${it.name} ${it.slug} ${it.desc} ${it.cat} ${it.oss?.license || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const ranked = [...list];
    if (sort === "low") ranked.sort((a, b) => (estimateMonthly(a, input) ?? 9e9) - (estimateMonthly(b, input) ?? 9e9));
    else if (sort === "high") ranked.sort((a, b) => (estimateMonthly(b, input) ?? -1) - (estimateMonthly(a, input) ?? -1));
    else if (sort === "name") ranked.sort((a, b) => a.name.localeCompare(b.name));
    else {
      ranked.sort((a, b) => {
        const pa = a.rate ? 0 : a.model === "oss" ? 1 : 2;
        const pb = b.rate ? 0 : b.model === "oss" ? 1 : 2;
        return pa !== pb ? pa - pb : a.name.localeCompare(b.name);
      });
    }
    return ranked;
  }, [cat, modelFilter, search, sort, input]);

  const pageItems = filtered.slice(0, visible);
  const href = (p: string) => localizePath(p, locale);

  const toggleSelect = (slug: string) => {
    setSelected((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : prev.length < 2 ? [...prev, slug] : [prev[1], slug],
    );
  };

  const handleSavePreset = async () => {
    if (!account.loggedIn) { setPresetMsg(m.signInRequiredPreset); return; }
    const label = `${vehicles} veh · ${deliveries} stops (${cycle})`;
    const res = await fetch("/api/presets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ label, vehicles, deliveries, dispatchers, cycle }),
    });
    setPresetMsg(res.ok ? m.ctaSavedPreset : m.signInRequiredPreset);
    if (res.ok) trackEvent("budget_saved", "/", locale, { vehicles, deliveries });
    setTimeout(() => setPresetMsg(""), 3500);
  };

  const handleWorkbook = async () => {
    if (account.active) {
      window.location.href = `/api/export/workbook?mode=pro&vehicles=${vehicles}&deliveries=${deliveries}&dispatchers=${dispatchers}&cycle=${cycle}`;
      return;
    }
    trackEvent("checkout_started", "/", locale, { plan: "pro" });
    const res = await startCheckout("pro");
    if (!res.ok) setPresetMsg(m.buyCheckoutErr);
  };

  const badgeClass = (model: string) =>
    model === "commercial" ? "rh-badge-teal" : model === "freemium" ? "rh-badge-petrol" : model === "oss" ? "rh-badge-amber" : "rh-badge-neutral";

  return (
    <main className="rh-main">
      <section className="rh-hero">
        <h1 className="rh-hero-title">{m.heroTitle}</h1>
        <p className="rh-hero-sub">{m.heroSubtitle}</p>
        <p className="rh-hero-meta">
          <i className="ri-route-line" aria-hidden="true" />
          <span>{fmt(m.badgeCount, { count: items.length })}</span>
        </p>
      </section>

      <section className="rh-stage" aria-label="Fleet budget calculator">
        <div className="rh-stage-left">
          <div>
            <div className="rh-slider-head">
              <label htmlFor="rh-veh-range" className="rh-slider-label">{m.vehiclesLabel}</label>
              <span className="rh-slider-val">{vehicles}</span>
            </div>
            <input
              id="rh-veh-range"
              type="range"
              className="rh-range"
              min={1}
              max={200}
              value={Math.min(200, vehicles)}
              onChange={(e) => setVehicles(Number(e.target.value))}
            />
            <div className="rh-preset-row">
              {VEH_PRESETS.map((n) => (
                <button key={n} type="button" className={`rh-chip ${vehicles === n ? "is-active" : ""}`} onClick={() => setVehicles(n)}>{n}</button>
              ))}
            </div>
          </div>

          <div>
            <div className="rh-slider-head">
              <label htmlFor="rh-stop-range" className="rh-slider-label">{m.deliveriesLabel}</label>
              <span className="rh-slider-val">{deliveries.toLocaleString("en-US")}</span>
            </div>
            <input
              id="rh-stop-range"
              type="range"
              className="rh-range"
              min={100}
              max={20000}
              step={100}
              value={Math.min(20000, deliveries)}
              onChange={(e) => setDeliveries(Number(e.target.value))}
            />
            <div className="rh-preset-row">
              {STOP_PRESETS.map((n) => (
                <button key={n} type="button" className={`rh-chip ${deliveries === n ? "is-active" : ""}`} onClick={() => setDeliveries(n)}>
                  {n >= 1000 ? `${n / 1000}k` : n}
                </button>
              ))}
            </div>
          </div>

          <div className="rh-bottom-controls">
            <label className="rh-field">
              <span className="rh-field-label">{m.dispatchersLabel}</span>
              <input type="number" min={1} max={500} className="rh-num-input" value={dispatchers} onChange={(e) => setDispatchers(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} />
            </label>
            <div className="rh-field">
              <span className="rh-field-label">{cycle === "annual" ? m.cycleAnnual : m.cycleMonthly}</span>
              <div className="rh-cycle-toggle">
                <button type="button" className={cycle === "annual" ? "is-active" : ""} onClick={() => setCycle("annual")}>{m.cycleAnnual}</button>
                <button type="button" className={cycle === "monthly" ? "is-active" : ""} onClick={() => setCycle("monthly")}>{m.cycleMonthly}</button>
              </div>
            </div>
          </div>
        </div>

        <div className="rh-stage-right">
          <div>
            <div className="rh-est-eyebrow">{m.estLabel} ({fmt(m.estRangeNote, { n: range.sampleCount })})</div>
            <div className="rh-est-big">{formatMoney(range.low)} – {formatMoney(range.high)}</div>
          </div>
          <div className="rh-stage-actions">
            <button type="button" className="rh-btn rh-btn-amber" onClick={handleWorkbook}>
              <i className="ri-file-excel-2-line" aria-hidden="true" />
              <span>{account.active ? m.exportProBtn : m.ctaWorkbook}</span>
            </button>
            <button type="button" className="rh-btn rh-btn-on-dark" onClick={handleSavePreset}>
              <i className="ri-bookmark-line" aria-hidden="true" />
              <span>{m.ctaSavePreset}</span>
            </button>
            <a className="rh-sample-link" href={`/api/export/workbook?mode=sample&vehicles=${vehicles}&deliveries=${deliveries}&dispatchers=${dispatchers}&cycle=${cycle}`}>
              {m.ctaSample} →
            </a>
            {presetMsg ? <div style={{ fontSize: 13, color: "#fde68a", textAlign: "center" }}>{presetMsg}</div> : null}
          </div>
        </div>
      </section>

      <div className="rh-cat-strip" role="tablist" aria-label="Categories">
        <button type="button" role="tab" aria-selected={cat === "all"} className={`rh-cat-pill ${cat === "all" ? "is-active" : ""}`} onClick={() => { setCat("all"); setVisible(48); }}>
          <span>{m.catAll}</span><span className="rh-mono">{items.length}</span>
        </button>
        {CATEGORIES.map((c) => (
          <button key={c} type="button" role="tab" aria-selected={cat === c} className={`rh-cat-pill ${cat === c ? "is-active" : ""}`} onClick={() => { setCat(c); setVisible(48); }}>
            <span>{categoryLabel(c, m)}</span><span className="rh-mono">{items.filter((x) => x.cat === c).length}</span>
          </button>
        ))}
      </div>

      <div className="rh-toolbar">
        <div className="rh-search-wrap">
          <i className="ri-search-line" aria-hidden="true" />
          <input type="search" className="rh-search-input" placeholder={m.searchPlaceholder} value={search} onChange={(e) => { setSearch(e.target.value); setVisible(48); }} />
        </div>
        <div className="rh-toolbar-right">
          <select aria-label={m.filterAllPricing} className="rh-select" value={modelFilter} onChange={(e) => { setModelFilter(e.target.value as typeof modelFilter); setVisible(48); }}>
            <option value="all">{m.filterAllPricing}</option>
            <option value="usd">{m.filterVerifiedUsd}</option>
            <option value="freemium">{m.filterFreemium}</option>
            <option value="oss">{m.filterOss}</option>
            <option value="quote">{m.filterQuote}</option>
          </select>
          <select aria-label={m.sortRecommended} className="rh-select" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)}>
            <option value="rec">{m.sortRecommended}</option>
            <option value="low">{m.sortLowest}</option>
            <option value="high">{m.sortHighest}</option>
            <option value="name">{m.sortName}</option>
          </select>
          <div className="rh-view-toggle">
            <button type="button" className={view === "cards" ? "is-active" : ""} onClick={() => setView("cards")}>{m.viewCards}</button>
            <button type="button" className={view === "table" ? "is-active" : ""} onClick={() => setView("table")}>{m.viewTable}</button>
          </div>
        </div>
      </div>

      <p className="rh-count-line">
        {fmt(m.showingCount, { shown: pageItems.length, total: filtered.length })} · {fmt(m.estRangeNote, { n: pricedItems.length })}
      </p>

      {pageItems.length === 0 ? (
        <div className="rh-panel">
          <p>{m.noResults}</p>
          <button type="button" className="rh-btn rh-btn-secondary" onClick={() => { setSearch(""); setCat("all"); setModelFilter("all"); }}>{m.resetFilters}</button>
        </div>
      ) : view === "cards" ? (
        <div className="rh-card-grid">
          {pageItems.map((it) => {
            const est = estimateMonthly(it, input);
            const checked = selected.includes(it.slug);
            return (
              <article key={it.slug} className="rh-card">
                <div className="rh-card-media">
                  <img src={previewPath(it.slug)} alt={`${it.name} homepage preview`} loading="lazy" width={640} height={380} />
                </div>
                <div className="rh-card-body">
                  <div className="rh-card-head">
                    <img className="rh-logo" src={logoPath(it.slug)} alt="" loading="lazy" width={32} height={32} />
                    <div style={{ minWidth: 0 }}>
                      <div className="rh-card-title">{it.name}</div>
                      <div className="rh-card-cat">{categoryLabel(it.cat, m)}</div>
                    </div>
                  </div>
                  <p className="rh-card-desc">{it.desc}</p>
                  <div className="rh-card-price-row">
                    <span className={`rh-badge ${badgeClass(it.model)}`}>{it.model === "oss" && it.oss ? it.oss.license : modelLabel(it.model, m)}</span>
                    <span className="rh-card-est">{it.model === "oss" ? m.freeLabel : est !== null ? `${formatMoney(est)}${m.perMoSuffix}` : m.modelQuote}</span>
                  </div>
                  <div className="rh-card-foot">
                    <a href={href(`/tools/${it.slug}`)}>{m.btnDetails} →</a>
                    <label className="rh-check-label">
                      <input type="checkbox" checked={checked} onChange={() => toggleSelect(it.slug)} />
                      <span>{m.btnCompare}</span>
                    </label>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="rh-table-wrap">
          <table className="rh-table">
            <thead>
              <tr>
                <th>{m.colPlatform}</th><th>{m.colCategory}</th><th>{m.colModel}</th>
                <th>{m.colUnit}</th><th>{m.colRate}</th><th>{m.colEstMo}</th><th>{m.colAction}</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.map((it) => {
                const est = estimateMonthly(it, input);
                const r = it.rate;
                const unitRate = r ? (cycle === "annual" ? r.annualMonthly : r.monthlyRate) : null;
                return (
                  <tr key={it.slug}>
                    <td>
                      <div className="rh-table-plat">
                        <img className="rh-logo" src={logoPath(it.slug)} alt="" loading="lazy" width={26} height={26} style={{ width: 26, height: 26 }} />
                        <a href={href(`/tools/${it.slug}`)} style={{ color: "var(--rh-petrol)" }}>{it.name}</a>
                      </div>
                    </td>
                    <td>{categoryLabel(it.cat, m)}</td>
                    <td><span className={`rh-badge ${badgeClass(it.model)}`}>{it.model === "oss" && it.oss ? it.oss.license : modelLabel(it.model, m)}</span></td>
                    <td>{it.model === "oss" ? m.modelOss : unitLabel(r?.unit, m)}</td>
                    <td className="rh-mono">{unitRate !== null ? formatMoney(unitRate) : it.model === "oss" ? "$0" : "—"}</td>
                    <td className="rh-mono" style={{ fontWeight: 600 }}>{it.model === "oss" ? m.freeLabel : est !== null ? formatMoney(est) : m.modelQuote}</td>
                    <td>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <a href={href(`/tools/${it.slug}`)}>{m.btnDetails}</a>
                        <label className="rh-check-label">
                          <input type="checkbox" checked={selected.includes(it.slug)} onChange={() => toggleSelect(it.slug)} />
                          <span>{m.btnCompare}</span>
                        </label>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {filtered.length > visible ? (
        <div className="rh-load-more">
          <button type="button" className="rh-btn rh-btn-secondary" onClick={() => setVisible((v) => v + 48)}>
            {fmt(m.loadMore, { remaining: filtered.length - visible })}
          </button>
        </div>
      ) : null}

      {ossRepos.length > 0 ? (
        <section className="rh-oss-section">
          <div className="rh-section-head">
            <h2>{m.ossSectionTitle}</h2>
            <p>{m.ossSectionSub}</p>
          </div>
          <div className="rh-three-col">
            {ossRepos.slice(0, 6).map((repo) => (
              <article key={repo.slug} className="rh-oss-card">
                <div className="rh-oss-top">
                  <strong style={{ color: "var(--rh-petrol)" }}>{repo.name}</strong>
                  <span className="rh-badge rh-badge-amber">{repo.license}</span>
                </div>
                <p style={{ margin: 0, fontSize: 13.5, color: "var(--rh-ink-muted)" }}>{repo.description}</p>
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginTop: "auto", paddingTop: 6 }}>
                  <span className="rh-mono">★ {repo.stars.toLocaleString("en-US")}</span>
                  <a href={repo.githubUrl} target="_blank" rel="noopener noreferrer">{m.openRepo} →</a>
                </div>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      <aside className="rh-disclaimer">
        <strong>{m.disclaimerTitle}:</strong> {m.disclaimerBody}
      </aside>

      {selected.length > 0 ? (
        <div className="rh-compare-bar" role="status">
          <span>{fmt(m.compareBarSelected, { n: selected.length })}</span>
          {selected.length === 2 ? <a className="rh-btn rh-btn-amber" href={href(`/compare/${selected[0]}-vs-${selected[1]}`)}>{m.compareBarOpen}</a> : null}
          <button type="button" className="rh-btn rh-btn-on-dark" onClick={() => setSelected([])}>{m.compareBarClear}</button>
        </div>
      ) : null}
    </main>
  );
}
