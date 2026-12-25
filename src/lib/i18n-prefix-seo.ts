/**
 * SM-11 全站 16 语种路径前缀与完整 SEO 响应头公共模块
 *
 * 定位：零外部依赖、零样式、零页面框架耦合，供全部 TanStack Router + Cloudflare Worker 站点镜像复用。
 *
 * 支持 16 大全球高商业价值语种（全部从左到右排版，不破坏页面布局）：
 * en（无前缀默认，x-default）、zh、zh-tw、es、de、fr、ja、ko、pt、it、nl、ru、pl、tr、vi、id。
 */

export const SUPPORTED_LOCALES = [
  "en",
  "zh",
  "zh-tw",
  "es",
  "de",
  "fr",
  "ja",
  "ko",
  "pt",
  "it",
  "nl",
  "ru",
  "pl",
  "tr",
  "vi",
  "id",
] as const;

export type SiteLocale = (typeof SUPPORTED_LOCALES)[number];

export const NON_DEFAULT_LOCALES = [
  "zh",
  "zh-tw",
  "es",
  "de",
  "fr",
  "ja",
  "ko",
  "pt",
  "it",
  "nl",
  "ru",
  "pl",
  "tr",
  "vi",
  "id",
] as const;

export type NonDefaultLocale = (typeof NON_DEFAULT_LOCALES)[number];
export type Lang = "en" | "zh-CN";

export const BILINGUAL_ONLY_LOCALES: readonly SiteLocale[] = ["en", "zh"] as const;

export interface LocaleDescriptor {
  code: SiteLocale;
  /** HTML <html lang="...">、HTTP Content-Language 与 JSON-LD inLanguage 标准值 */
  htmlLang: string;
  /** <link rel="alternate" hreflang="..."> 与 sitemap xhtml:link 标准值 */
  hreflang: string;
  /** OpenGraph og:locale */
  ogLocale: string;
  /** OpenGraph og:locale:alternate */
  altOgLocale: string;
  /** 语言切换菜单与页脚真实链接展示的母语名称 */
  nativeLabel: string;
  /** 顶栏紧凑按钮短标签 */
  shortLabel: string;
  /** URL 路径前缀（英文为空串，其余为 /zh、/es 等） */
  prefix: string;
}

export const LOCALE_DESCRIPTORS: Record<SiteLocale, LocaleDescriptor> = {
  en: {
    code: "en",
    htmlLang: "en",
    hreflang: "en",
    ogLocale: "en_US",
    altOgLocale: "zh_CN",
    nativeLabel: "English",
    shortLabel: "EN",
    prefix: "",
  },
  zh: {
    code: "zh",
    htmlLang: "zh-CN",
    hreflang: "zh-Hans",
    ogLocale: "zh_CN",
    altOgLocale: "en_US",
    nativeLabel: "简体中文",
    shortLabel: "中文",
    prefix: "/zh",
  },
  "zh-tw": {
    code: "zh-tw",
    htmlLang: "zh-TW",
    hreflang: "zh-Hant",
    ogLocale: "zh_TW",
    altOgLocale: "en_US",
    nativeLabel: "繁體中文",
    shortLabel: "繁體",
    prefix: "/zh-tw",
  },
  es: {
    code: "es",
    htmlLang: "es",
    hreflang: "es",
    ogLocale: "es_ES",
    altOgLocale: "en_US",
    nativeLabel: "Español",
    shortLabel: "ES",
    prefix: "/es",
  },
  de: {
    code: "de",
    htmlLang: "de",
    hreflang: "de",
    ogLocale: "de_DE",
    altOgLocale: "en_US",
    nativeLabel: "Deutsch",
    shortLabel: "DE",
    prefix: "/de",
  },
  fr: {
    code: "fr",
    htmlLang: "fr",
    hreflang: "fr",
    ogLocale: "fr_FR",
    altOgLocale: "en_US",
    nativeLabel: "Français",
    shortLabel: "FR",
    prefix: "/fr",
  },
  ja: {
    code: "ja",
    htmlLang: "ja",
    hreflang: "ja",
    ogLocale: "ja_JP",
    altOgLocale: "en_US",
    nativeLabel: "日本語",
    shortLabel: "日本語",
    prefix: "/ja",
  },
  ko: {
    code: "ko",
    htmlLang: "ko",
    hreflang: "ko",
    ogLocale: "ko_KR",
    altOgLocale: "en_US",
    nativeLabel: "한국어",
    shortLabel: "한국어",
    prefix: "/ko",
  },
  pt: {
    code: "pt",
    htmlLang: "pt-BR",
    hreflang: "pt",
    ogLocale: "pt_BR",
    altOgLocale: "en_US",
    nativeLabel: "Português",
    shortLabel: "PT",
    prefix: "/pt",
  },
  it: {
    code: "it",
    htmlLang: "it",
    hreflang: "it",
    ogLocale: "it_IT",
    altOgLocale: "en_US",
    nativeLabel: "Italiano",
    shortLabel: "IT",
    prefix: "/it",
  },
  nl: {
    code: "nl",
    htmlLang: "nl",
    hreflang: "nl",
    ogLocale: "nl_NL",
    altOgLocale: "en_US",
    nativeLabel: "Nederlands",
    shortLabel: "NL",
    prefix: "/nl",
  },
  ru: {
    code: "ru",
    htmlLang: "ru",
    hreflang: "ru",
    ogLocale: "ru_RU",
    altOgLocale: "en_US",
    nativeLabel: "Русский",
    shortLabel: "RU",
    prefix: "/ru",
  },
  pl: {
    code: "pl",
    htmlLang: "pl",
    hreflang: "pl",
    ogLocale: "pl_PL",
    altOgLocale: "en_US",
    nativeLabel: "Polski",
    shortLabel: "PL",
    prefix: "/pl",
  },
  tr: {
    code: "tr",
    htmlLang: "tr",
    hreflang: "tr",
    ogLocale: "tr_TR",
    altOgLocale: "en_US",
    nativeLabel: "Türkçe",
    shortLabel: "TR",
    prefix: "/tr",
  },
  vi: {
    code: "vi",
    htmlLang: "vi",
    hreflang: "vi",
    ogLocale: "vi_VN",
    altOgLocale: "en_US",
    nativeLabel: "Tiếng Việt",
    shortLabel: "VI",
    prefix: "/vi",
  },
  id: {
    code: "id",
    htmlLang: "id",
    hreflang: "id",
    ogLocale: "id_ID",
    altOgLocale: "en_US",
    nativeLabel: "Bahasa Indonesia",
    shortLabel: "ID",
    prefix: "/id",
  },
};

export const PUBLIC_HTML_CACHE_CONTROL =
  "public, max-age=0, s-maxage=300, stale-while-revalidate=600";

const NON_DEFAULT_SET = new Set<string>(NON_DEFAULT_LOCALES);
const STATIC_EXT_RE = /\.[a-z0-9]{2,5}$/i;

/** 判断路径是否属于不需要加语言前缀的接口或静态资源路径 */
export function isBypassLocalePath(pathname: string): boolean {
  if (!pathname || pathname === "/") return false;
  return (
    pathname === "/api" ||
    pathname.startsWith("/api/") ||
    pathname === "/ph" ||
    pathname.startsWith("/ph/") ||
    pathname.startsWith("/assets/") ||
    pathname.startsWith("/media/") ||
    pathname.startsWith("/brand/") ||
    pathname.startsWith("/images/") ||
    pathname === "/robots.txt" ||
    pathname === "/sitemap.xml" ||
    pathname === "/llms.txt" ||
    pathname === "/favicon.ico" ||
    pathname === "/favicon.png" ||
    pathname === "/apple-touch-icon.png" ||
    pathname === "/logo.png" ||
    pathname === "/og.jpg" ||
    pathname === "/og-image.jpg" ||
    STATIC_EXT_RE.test(pathname)
  );
}

/** 归一化任意输入语言码（兼容 zh-CN / zh-TW / zh-Hant / pt-BR / es-MX 等） */
export function normalizeSiteLocale(raw: unknown): SiteLocale {
  if (typeof raw !== "string") return "en";
  const low = raw.trim().toLowerCase().replace(/_/g, "-");
  if (low === "zh-tw" || low === "zh-hk" || low === "zh-mo" || low === "zh-hant" || low.startsWith("zh-hant-")) {
    return "zh-tw";
  }
  if (low === "zh" || low.startsWith("zh-")) return "zh";
  if (low === "es" || low.startsWith("es-")) return "es";
  if (low === "de" || low.startsWith("de-")) return "de";
  if (low === "fr" || low.startsWith("fr-")) return "fr";
  if (low === "ja" || low.startsWith("ja-")) return "ja";
  if (low === "ko" || low.startsWith("ko-")) return "ko";
  if (low === "pt" || low.startsWith("pt-")) return "pt";
  if (low === "it" || low.startsWith("it-")) return "it";
  if (low === "nl" || low.startsWith("nl-")) return "nl";
  if (low === "ru" || low.startsWith("ru-")) return "ru";
  if (low === "pl" || low.startsWith("pl-")) return "pl";
  if (low === "tr" || low.startsWith("tr-")) return "tr";
  if (low === "vi" || low.startsWith("vi-")) return "vi";
  if (low === "id" || low.startsWith("id-")) return "id";
  return "en";
}

export function localeToLang(locale: SiteLocale): Lang {
  return locale === "zh" ? "zh-CN" : "en";
}

/** 从 URL pathname 提取当前语言前缀（无前缀则默认为英文 en） */
export function extractLocaleFromPathname(pathname: string): SiteLocale {
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const seg = clean.split("/")[1]?.toLowerCase() ?? "";
  if (NON_DEFAULT_SET.has(seg)) {
    return seg as NonDefaultLocale;
  }
  return "en";
}

/** 去除路径开头的语言前缀与尾部多余斜杠，返回标准无前缀内部路径 */
export function stripLocalePrefix(pathname: string): string {
  const clean = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const parts = clean.split("/");
  const seg = parts[1]?.toLowerCase() ?? "";
  if (NON_DEFAULT_SET.has(seg)) {
    const rest = `/${parts.slice(2).join("/")}`;
    return rest === "/" ? "/" : rest.replace(/\/+$/, "") || "/";
  }
  return clean === "/" ? "/" : clean.replace(/\/+$/, "") || "/";
}

/** 将内部无前缀路径拼装为指定语言的公开路径（英文保持无前缀） */
export function localizePath(pathname: string, localeOrLang: SiteLocale | Lang | string): string {
  const bare = stripLocalePrefix(pathname);
  const locale = normalizeSiteLocale(localeOrLang);
  if (locale === "en" || isBypassLocalePath(bare)) {
    return bare;
  }
  return bare === "/" ? `/${locale}` : `/${locale}${bare}`;
}

export function getLocalizedOriginUrl(
  origin: string,
  pathname: string,
  localeOrLang: SiteLocale | Lang | string
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  return `${cleanOrigin}${localizePath(pathname, localeOrLang)}`;
}

/** 构造语言切换链接（自动清理旧 lang 查询参数，保留其他业务查询参数） */
export function buildLocaleSwitchHref(
  pathname: string,
  searchStr: string,
  targetLocale: SiteLocale | Lang | string
): string {
  const targetPath = localizePath(pathname, targetLocale);
  const rawSearch = searchStr.startsWith("?") ? searchStr.slice(1) : searchStr;
  if (!rawSearch) return targetPath;
  const params = new URLSearchParams(rawSearch);
  params.delete("lang");
  const nextSearch = params.toString();
  return nextSearch ? `${targetPath}?${nextSearch}` : targetPath;
}

/** 为 TanStack Router createRouter({ rewrite }) 构造按请求隔离的双向路径重写器 */
export function createLocaleRouterRewrite(
  getActiveLocale: () => SiteLocale,
  onInputLocale?: (locale: SiteLocale) => void
) {
  return {
    input: ({ url }: { url: URL }): URL => {
      if (!isBypassLocalePath(url.pathname)) {
        onInputLocale?.(extractLocaleFromPathname(url.pathname));
      }
      const bare = stripLocalePrefix(url.pathname);
      if (bare === url.pathname) return url;
      const next = new URL(url.href);
      next.pathname = bare;
      return next;
    },
    output: ({ url }: { url: URL }): URL => {
      if (isBypassLocalePath(url.pathname)) return url;
      if (extractLocaleFromPathname(url.pathname) !== "en") return url;
      const locale = getActiveLocale();
      if (locale === "en") return url;
      const next = new URL(url.href);
      next.pathname = localizePath(url.pathname, locale);
      return next;
    },
  };
}

/** 构造完整对称 17 标签 hreflang（或指定可用语种集合）与当前语种自指 canonical */
export function buildMultilingualHeadLinks(
  origin: string,
  barePath: string,
  activeLocaleOrLang: SiteLocale | Lang | string,
  enabledLocales: readonly SiteLocale[] = SUPPORTED_LOCALES
): Array<{ rel: string; href: string; hrefLang?: string }> {
  const normalized = normalizeSiteLocale(activeLocaleOrLang);
  const effectiveLocale = enabledLocales.includes(normalized) ? normalized : "en";
  const cleanOrigin = origin.replace(/\/+$/, "");
  const cleanBare = stripLocalePrefix(barePath);
  const canonicalHref = `${cleanOrigin}${localizePath(cleanBare, effectiveLocale)}`;
  const links: Array<{ rel: string; href: string; hrefLang?: string }> = [
    { rel: "canonical", href: canonicalHref },
  ];
  for (const loc of enabledLocales) {
    const desc = LOCALE_DESCRIPTORS[loc];
    links.push({
      rel: "alternate",
      hrefLang: desc.hreflang,
      href: `${cleanOrigin}${localizePath(cleanBare, loc)}`,
    });
  }
  links.push({
    rel: "alternate",
    hrefLang: "x-default",
    href: `${cleanOrigin}${cleanBare}`,
  });
  return links;
}

export function buildMultilingualOgMeta(
  origin: string,
  barePath: string,
  activeLocaleOrLang: SiteLocale | Lang | string,
  enabledLocales: readonly SiteLocale[] = SUPPORTED_LOCALES
): Array<{ property: string; content: string }> {
  const normalized = normalizeSiteLocale(activeLocaleOrLang);
  const effectiveLocale = enabledLocales.includes(normalized) ? normalized : "en";
  const desc = LOCALE_DESCRIPTORS[effectiveLocale];
  const canonicalHref = getLocalizedOriginUrl(origin, barePath, effectiveLocale);
  return [
    { property: "og:url", content: canonicalHref },
    { property: "og:locale", content: desc.ogLocale },
    { property: "og:locale:alternate", content: desc.altOgLocale },
  ];
}

export interface MultilingualSeoHeadInput {
  origin: string;
  pathname: string;
  locale: SiteLocale | Lang | string;
  title: string;
  description: string;
  ogType?: "website" | "article";
  ogImage?: string;
  enabledLocales?: readonly SiteLocale[];
  extraMeta?: Array<Record<string, string>>;
}

/** 一步生成完整页面 head（title、description、OG、Twitter、自指 canonical 与对称 hreflang） */
export function buildMultilingualSeoHead(input: MultilingualSeoHeadInput) {
  const enabledLocales = input.enabledLocales ?? SUPPORTED_LOCALES;
  const normalized = normalizeSiteLocale(input.locale);
  const effectiveLocale = enabledLocales.includes(normalized) ? normalized : "en";
  const ogImage = input.ogImage || `${input.origin.replace(/\/+$/, "")}/og.jpg`;
  const meta: Array<Record<string, string>> = [
    { title: input.title },
    { name: "description", content: input.description },
    { property: "og:type", content: input.ogType || "website" },
    { property: "og:title", content: input.title },
    { property: "og:description", content: input.description },
    ...buildMultilingualOgMeta(input.origin, input.pathname, effectiveLocale, enabledLocales),
    { property: "og:image", content: ogImage },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: input.title },
    { name: "twitter:description", content: input.description },
    { name: "twitter:image", content: ogImage },
    ...(input.extraMeta || []),
  ];
  return {
    meta,
    links: buildMultilingualHeadLinks(input.origin, input.pathname, effectiveLocale, enabledLocales),
  };
}

export interface MultilingualSitemapEntry {
  path: string;
  lastmod?: string;
  priority?: string;
  changefreq?: string;
  locales?: readonly SiteLocale[];
}

/** 构造带对称 <xhtml:link> 的多语言 XML 站点地图（不含 ?lang= 参数） */
export function buildMultilingualSitemapXml(
  origin: string,
  entries: ReadonlyArray<MultilingualSitemapEntry>,
  defaultLastmod = "2026-12-15"
): string {
  const cleanOrigin = origin.replace(/\/+$/, "");
  const blocks: string[] = [];

  for (const entry of entries) {
    const raw = entry.path.startsWith("/") ? entry.path : `/${entry.path}`;
    const bare = stripLocalePrefix(raw);
    const locales = entry.locales ?? SUPPORTED_LOCALES;
    const lastmod = entry.lastmod || defaultLastmod;
    const alternates = locales
      .map((loc) => {
        const desc = LOCALE_DESCRIPTORS[loc];
        const href = `${cleanOrigin}${localizePath(bare, loc)}`;
        return `    <xhtml:link rel="alternate" hreflang="${desc.hreflang}" href="${href}" />`;
      })
      .concat([
        `    <xhtml:link rel="alternate" hreflang="x-default" href="${cleanOrigin}${bare}" />`,
      ])
      .join("\n");

    for (const loc of locales) {
      const locHref = `${cleanOrigin}${localizePath(bare, loc)}`;
      blocks.push(
        [
          "  <url>",
          `    <loc>${locHref}</loc>`,
          lastmod ? `    <lastmod>${lastmod}</lastmod>` : "",
          entry.changefreq ? `    <changefreq>${entry.changefreq}</changefreq>` : "",
          entry.priority ? `    <priority>${entry.priority}</priority>` : "",
          alternates,
          "  </url>",
        ]
          .filter(Boolean)
          .join("\n")
      );
    }
  }

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...blocks,
    "</urlset>",
    "",
  ].join("\n");
}

function makePermanentRedirect(location: string): Response {
  return new Response(null, {
    status: 301,
    headers: {
      Location: location,
      "Cache-Control": "public, max-age=86400",
    },
  });
}

/**
 * Worker 旧参数与冗余路径 301 跳转（零 Cookie、零 Vary: Cookie、可公开缓存）：
 * - /en、/en/、/en/... -> 301 至无前缀英文路径
 * - 非根路径末尾斜杠（如 /zh/、/es/、/ja/tools/）-> 301 至无尾斜杠规范路径
 * - ?lang=zh-CN / ?lang=es / ?lang=en 等 -> 301 至对应语言路径前缀，保留其余查询参数
 */
export function buildLegacyLangRedirectResponse(request: Request): Response | null {
  if (request.method !== "GET" && request.method !== "HEAD") return null;
  const url = new URL(request.url);
  if (isBypassLocalePath(url.pathname)) return null;

  let pathname = url.pathname;
  let changed = false;

  if (pathname === "/en" || pathname === "/en/") {
    pathname = "/";
    changed = true;
  } else if (pathname.startsWith("/en/")) {
    pathname = pathname.slice(3) || "/";
    changed = true;
  }

  const rawLang = url.searchParams.get("lang");
  if (rawLang !== null) {
    const targetLocale = normalizeSiteLocale(rawLang);
    url.searchParams.delete("lang");
    pathname = localizePath(pathname, targetLocale);
    changed = true;
  }

  if (pathname.length > 1 && pathname.endsWith("/")) {
    pathname = pathname.replace(/\/+$/, "") || "/";
    changed = true;
  }

  if (!changed) return null;
  url.pathname = pathname;
  return makePermanentRedirect(url.toString());
}

/** 构造覆盖英文及全部语言前缀私有路径的 robots.txt 响应 */
export function buildMultilingualRobotsTxt(
  prodOrigin: string,
  isProdHost: boolean,
  disallowPaths: readonly string[] = ["/account", "/share/", "/ph/", "/api/"]
): Response {
  if (!isProdHost) {
    return new Response("User-agent: *\nDisallow: /\n", {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=3600",
      },
    });
  }
  const expanded: string[] = [];
  for (const p of disallowPaths) {
    if (!expanded.includes(p)) expanded.push(p);
    if (!p.startsWith("/api") && !p.startsWith("/ph") && !p.startsWith("/*/")) {
      const wildcardP = `/*${p.startsWith("/") ? p : `/${p}`}`;
      if (!expanded.includes(wildcardP)) expanded.push(wildcardP);
    }
  }
  const lines = [
    "User-agent: *",
    "Allow: /",
    ...expanded.map((p) => `Disallow: ${p}`),
    `Sitemap: ${prodOrigin.replace(/\/+$/, "")}/sitemap.xml`,
    "",
  ];
  return new Response(lines.join("\n"), {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

export interface FinalizeMultilingualHeadersOptions {
  isProdHost: boolean;
  privatePrefixes?: readonly string[];
}

const DEFAULT_PRIVATE_PREFIXES = ["/account", "/share/", "/settings"];

/**
 * 统一清理与补全 Worker 页面响应头：
 * - 公开 2xx HTML 页：删除 Set-Cookie、从 Vary 中移除 Cookie、写入公开缓存头与对应语种 Content-Language；
 * - 私有路径（含 /zh/account、/es/account、/ja/share/...）与非生产域名：写入 X-Robots-Tag: noindex, nofollow；
 * - 私有路径保留 Cache-Control: private, no-store。
 */
export function finalizeMultilingualPageHeaders(
  response: Response,
  request: Request,
  options: FinalizeMultilingualHeadersOptions
): Response {
  const url = new URL(request.url);
  const barePath = stripLocalePrefix(url.pathname);
  const locale = extractLocaleFromPathname(url.pathname);
  const privatePrefixes = options.privatePrefixes ?? DEFAULT_PRIVATE_PREFIXES;
  const isPrivatePath = privatePrefixes.some((prefix) => {
    if (prefix.endsWith("/")) {
      return barePath.startsWith(prefix);
    }
    return barePath === prefix || barePath.startsWith(`${prefix}/`);
  });

  const headers = new Headers(response.headers);
  if (!options.isProdHost || isPrivatePath) {
    headers.set("X-Robots-Tag", "noindex, nofollow");
  }

  const contentType = (headers.get("content-type") || "").toLowerCase();
  const isHtml = contentType.includes("text/html");
  const isGetOrHead = request.method === "GET" || request.method === "HEAD";

  if (isPrivatePath) {
    headers.set("Cache-Control", "private, no-store");
  } else if (isGetOrHead && isHtml && response.status >= 200 && response.status < 300) {
    headers.delete("set-cookie");
    const varyRaw = headers.get("vary");
    if (varyRaw) {
      const kept = varyRaw
        .split(",")
        .map((v) => v.trim())
        .filter((v) => v && v.toLowerCase() !== "cookie");
      if (kept.length > 0) {
        headers.set("Vary", kept.join(", "));
      } else {
        headers.delete("Vary");
      }
    }
    headers.set("Cache-Control", PUBLIC_HTML_CACHE_CONTROL);
    headers.set("Content-Language", LOCALE_DESCRIPTORS[locale].htmlLang);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** 仅在浏览器端保存用户手动切换的语言偏好（不写 Cookie，不影响爬虫抓取与缓存） */
export function saveLocalePreference(storageKey: string, locale: SiteLocale | Lang | string): void {
  const g = globalThis as unknown as {
    window?: { localStorage?: { setItem(k: string, v: string): void } };
  };
  if (!g.window?.localStorage) return;
  try {
    g.window.localStorage.setItem(storageKey, normalizeSiteLocale(locale));
  } catch {
    // 隐私模式禁用 localStorage 时忽略
  }
}

/** 仅对真实回头访客在访问英文根路径 / 时按其手动保存的偏好跳转，爬虫与自动化浏览器绝不跳转 */
export function maybeRedirectStoredLocale(storageKey: string): void {
  const g = globalThis as unknown as {
    window?: {
      location: { pathname: string; search: string; hash: string; replace(u: string): void };
      localStorage?: { getItem(k: string): string | null };
    };
    navigator?: { webdriver?: boolean; userAgent?: string };
  };
  if (!g.window || !g.navigator) return;
  if (g.navigator.webdriver === true) return;
  if (/bot|crawler|spider|slurp|bingpreview|googlebot|baiduspider|yandex|duckduckbot/i.test(g.navigator.userAgent || "")) {
    return;
  }
  if (g.window.location.pathname !== "/") return;
  if (new URLSearchParams(g.window.location.search).has("lang")) return;
  try {
    const raw = g.window.localStorage?.getItem(storageKey);
    if (!raw) return;
    const saved = normalizeSiteLocale(raw);
    if (saved !== "en") {
      g.window.location.replace(`/${saved}${g.window.location.search}${g.window.location.hash}`);
    }
  } catch {
    // 忽略存储读取异常
  }
}
