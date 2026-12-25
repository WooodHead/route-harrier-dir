import type { SiteLocale } from "../i18n-prefix-seo";
import en, { type Messages } from "./en";

const loaders: Record<SiteLocale, () => Promise<Messages>> = {
  en: async () => en,
  zh: () => import("./zh").then((m) => m.default),
  "zh-tw": () => import("./locales/zh-tw").then((m) => m.default),
  ja: () => import("./locales/ja").then((m) => m.default),
  ko: () => import("./locales/ko").then((m) => m.default),
  de: () => import("./locales/de").then((m) => m.default),
  fr: () => import("./locales/fr").then((m) => m.default),
  es: () => import("./locales/es").then((m) => m.default),
  pt: () => import("./locales/pt").then((m) => m.default),
  it: () => import("./locales/it").then((m) => m.default),
  nl: () => import("./locales/nl").then((m) => m.default),
  pl: () => import("./locales/pl").then((m) => m.default),
  ru: () => import("./locales/ru").then((m) => m.default),
  tr: () => import("./locales/tr").then((m) => m.default),
  vi: () => import("./locales/vi").then((m) => m.default),
  id: () => import("./locales/id").then((m) => m.default),
};

export async function loadMessages(locale: SiteLocale): Promise<Messages> {
  const fn = loaders[locale] || loaders.en;
  try { return await fn(); } catch { return en; }
}

export function fmt(tpl: string, vars: Record<string, string | number>): string {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? String(vars[k]) : `{${k}}`));
}
