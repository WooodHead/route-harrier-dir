import { localizePath, type SiteLocale } from "../lib/i18n-prefix-seo";
import type { Messages } from "../lib/i18n/en";

export function MissingBlock(props: { locale: SiteLocale; m: Messages }) {
  return (
    <main className="rh-main">
      <div className="rh-panel" style={{ maxWidth: 520, margin: "40px auto" }}>
        <h2 style={{ fontSize: 22, color: "var(--rh-petrol)", marginBottom: 10 }}>404</h2>
        <p style={{ color: "var(--rh-ink-muted)", marginBottom: 18 }}>{props.m.noResults}</p>
        <a className="rh-btn rh-btn-amber" href={localizePath("/", props.locale)}>{props.m.backHome}</a>
      </div>
    </main>
  );
}
