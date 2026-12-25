import { type ReactNode } from "react";
import { PROD_ORIGIN, PRODUCT_ID } from "../lib/constants";
import { localizePath, SUPPORTED_LOCALES, stripLocalePrefix, type SiteLocale } from "../lib/i18n-prefix-seo";
import type { Messages } from "../lib/i18n/en";
import { createWindseedAccountHook } from "../lib/shared-kit/directory-account-client";

export const useRouteHarrierAccount = createWindseedAccountHook(PRODUCT_ID, PROD_ORIGIN);

const LOCALE_LABELS: Record<SiteLocale, string> = {
  en: "English",
  zh: "简体中文",
  "zh-tw": "繁體中文",
  ja: "日本語",
  ko: "한국어",
  de: "Deutsch",
  fr: "Français",
  es: "Español",
  pt: "Português",
  it: "Italiano",
  nl: "Nederlands",
  pl: "Polski",
  ru: "Русский",
  tr: "Türkçe",
  vi: "Tiếng Việt",
  id: "Bahasa Indonesia",
};

export function Shell(props: {
  locale: SiteLocale;
  m: Messages;
  activeNav: "dir" | "compare" | "budget" | "guides" | "pricing" | "submit" | "account";
  children: ReactNode;
}) {
  const { locale, m, activeNav, children } = props;
  const { account } = useRouteHarrierAccount();
  const href = (p: string) => localizePath(p, locale);

  const onLocaleChange = (next: string) => {
    const bare = typeof window !== "undefined" ? stripLocalePrefix(window.location.pathname) : "/";
    if (typeof window !== "undefined") window.location.href = localizePath(bare, next as SiteLocale);
  };

  return (
    <div>
      <div className="rh-nav-shell">
        <header className="rh-nav-pill">
          <a href={href("/")} className="rh-brand">
            <span className="rh-monogram" aria-hidden="true">RH</span>
            <span>{m.brandName}</span>
          </a>
          <nav className="rh-nav" aria-label="Primary">
            <a href={href("/")} className={activeNav === "dir" ? "is-active" : ""}>{m.navDirectory}</a>
            <a href={href("/compare")} className={activeNav === "compare" ? "is-active" : ""}>{m.navCompare}</a>
            <a href={href("/budget")} className={activeNav === "budget" ? "is-active" : ""}>{m.navBudget}</a>
            <a href={href("/guides")} className={activeNav === "guides" ? "is-active" : ""}>{m.navGuides}</a>
            <a href={href("/pricing")} className={activeNav === "pricing" ? "is-active" : ""}>{m.navPricing}</a>
            <a href={href("/submit")} className={activeNav === "submit" ? "is-active" : ""}>{m.navSubmit}</a>
          </nav>
          <div className="rh-nav-actions">
            <select aria-label="Language" className="rh-locale-select" value={locale} onChange={(e) => onLocaleChange(e.target.value)}>
              {SUPPORTED_LOCALES.map((loc) => (
                <option key={loc} value={loc}>{LOCALE_LABELS[loc]}</option>
              ))}
            </select>
            <a href={href("/account")} className="rh-btn rh-btn-amber">
              <i className="ri-user-3-line" aria-hidden="true" />
              <span>{account.loggedIn ? m.accountPlan : m.navAccount}</span>
            </a>
          </div>
        </header>
      </div>

      {children}

      <footer className="rh-footer">
        <div className="rh-footer-inner">
          <div><strong>{m.brandName}</strong> · {m.footerTagline}</div>
          <div className="rh-footer-links">
            <a href={href("/privacy")}>{m.footerPrivacy}</a>
            <a href={href("/terms")}>{m.footerTerms}</a>
            <a href={href("/refund")}>{m.footerRefund}</a>
            <a href={href("/media-credits")}>{m.footerCredits}</a>
          </div>
        </div>
      </footer>
    </div>
  );
}
