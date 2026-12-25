/**
 * 全站共用四层防爬虫过滤与完整全页用户行为上报模块（SM-01）
 * 严格匹配主站 /api/events/core-feature 的严格参数校验规则：
 * - 仅在生产域名、非本地开发、非自动化/爬虫浏览器中通过 fetch(keepalive, credentials: include) 上报
 * - 覆盖全部 14 项标准页面行为事件，全部记为 status: "succeeded"，不触发故障告警
 * - 绝不采集邮箱、输入内容、查询参数、Cookie 或页面正文
 */

export const DATACENTER_ASNS = new Set([
  9009, // M247
  20473, // Vultr / Choopa
  16509, // AWS
  14618, // AWS
  14061, // DigitalOcean
  16276, // OVH
  24940, // Hetzner
  8075, // Microsoft Azure
  15169, // Google Cloud
  396982, // Google Cloud
  63949, // Linode / Akamai
  31898, // Oracle Cloud
  45102, // Alibaba Cloud
  132203, // Tencent Cloud
]);

const BOT_UA_PATTERN =
  /HeadlessChrome|PhantomJS|Playwright|Puppeteer|Selenium|webdriver|Googlebot|Bingbot|Baiduspider|YandexBot|DuckDuckBot|Bytespider|GPTBot|ChatGPT-User|OAI-SearchBot|ClaudeBot|anthropic-ai|PerplexityBot|Applebot|AhrefsBot|SemrushBot|MJ12bot|DotBot|PetalBot|Sogou|360Spider|ia_archiver|facebookexternalhit|bingpreview|slurp|mediapartners|Lighthouse|PageSpeed|GTmetrix|Pingdom|UptimeRobot|StatusCake|Datadog|NewRelic|bot|crawler|spider|headless|curl\/|curl\b|wget\/|wget\b|python-requests|go-http-client|scrapy|axios|node-fetch/i;

const DEFAULT_EVENTS_ENDPOINT = "https://windseed.app/api/events/core-feature";
const DEFAULT_PROJECT_VERSION = "1.0.0";
const SESSION_STORAGE_KEY = "ws_behavior_session_id_v1";
const IGNORE_TELEMETRY_KEYS = ["windseed_ignore_telemetry", "ws_ignore_visitor_monitor"] as const;

const MAX_ROUTE_LENGTH = 120;
const MAX_DURATION_MS = 24 * 60 * 60 * 1000;
const MIN_ENGAGE_MS = 500;
const MAX_ENGAGE_MS = 60 * 60 * 1000;
const SCROLL_THROTTLE_MS = 120;
const SCROLL_MILESTONES = [25, 50, 75, 100] as const;
const RAGE_WINDOW_MS = 800;
const RAGE_THRESHOLD = 3;
const RAGE_COOLDOWN_MS = 3000;
const DEAD_CLICK_DELAY_MS = 300;
const DEAD_CLICK_COOLDOWN_MS = 3000;
const CONTROL_CHANGE_THROTTLE_MS = 1500;
const FORM_ERROR_COOLDOWN_MS = 1500;

const IDENTIFIER_RE = /^[a-z0-9][a-z0-9._-]*$/;
const METADATA_KEY_RE = /^[A-Za-z][A-Za-z0-9._-]*$/;
const SENSITIVE_META_KEY_RE =
  /email|phone|mobile|token|secret|password|passwd|auth|cookie|apikey|api_key|credential|bearer|payload|content|filename|signer/i;
const ANONYMOUS_ID_RE =
  /^(?:[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|s-[a-z0-9]{8,24})$/i;
const EMAIL_RE = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const PURE_LONG_DIGITS_RE = /^\d{6,}$/;
const EMBEDDED_LONG_DIGITS_RE = /\d{6,}/g;
const LONG_HEX_RE = /^[0-9a-f]{16,}$/i;
const LONG_TOKEN_RE = /^(?=.*\d)(?=.*[A-Za-z])[A-Za-z0-9_]{24,}$/;
const PRESET_KEYWORD_RE = /(?:preset|sample|example)/i;

const INTERACTIVE_SELECTOR =
  'button, a[href], summary, [role="tab"], [role="button"], [role="switch"], [role="link"], [role="checkbox"], [role="radio"], [role="menuitem"], [role="option"], input, select, textarea, label, [contenteditable="true"]';

const PRESET_PATH_PREFIXES = [
  "/collections",
  "/categories",
  "/like",
  "/compare",
  "/stacks",
  "/presets",
  "/templates",
  "/scenarios",
  "/markets",
  "/plans",
  "/use-cases",
  "/benchmarks",
] as const;

const TOOL_DETAIL_PATH_PREFIXES = [
  "/tools",
  "/directories",
  "/games",
  "/kits",
  "/programs",
  "/projects",
  "/apis",
  "/servers",
] as const;

export type BehaviorPageType =
  | "home"
  | "tool"
  | "preset"
  | "guide"
  | "pricing"
  | "account"
  | "other";

export type BehaviorViewportBucket = "mobile" | "tablet" | "desktop";
export type BehaviorDurationBucket = "under_5s" | "5_15s" | "15_60s" | "1_3m" | "over_3m";
export type PaywallCloseReason = "button" | "backdrop" | "escape";
export type PrimitiveMetaValue = string | number | boolean | null;

/** 标准行为事件对应的中文功能名称 */
export const BEHAVIOR_FEATURE_NAMES: Readonly<Record<string, string>> = {
  behavior_page_view: "页面浏览",
  behavior_scroll_depth: "页面滚动深度",
  behavior_page_engage: "页面活跃停留",
  behavior_first_interaction: "首次页面互动",
  behavior_preset_click: "预设示例点击",
  behavior_tab_switch: "页面标签切换",
  behavior_control_change: "核心参数变更",
  behavior_faq_toggle: "常见问答展开",
  behavior_guide_toc_click: "指南目录跳转",
  behavior_cross_link_click: "站间导流点击",
  pro_paywall_dismissed: "升级提示关闭",
  pro_paywall_shown: "付费提示展示",
  pro_paywall_checkout_clicked: "点击前往结账",
  behavior_rage_click: "疑似狂点受阻",
  behavior_dead_click: "无响应点击",
  behavior_form_error: "表单校验受阻",
};

export interface BehaviorTrackerOptions {
  siteId: string;
  siteName?: string;
  prodHost: string;
  version?: string;
  endpoint?: string;
  /** 由路由组件传入当前路径；传入后由外层随路由变化重建监听 */
  route?: string;
  /** 仅用于单元测试或特殊调用方覆盖开发构建标记 */
  isDevBuild?: boolean;
}

export interface PaywallDismissInput {
  deliverableId: string;
  dwellMs: number;
  closeReason: PaywallCloseReason;
  route?: string;
}

export interface BehaviorEventExtra {
  featureName?: string;
  durationMs?: number;
  entryPoint?: string;
  route?: string;
  context?: Record<string, unknown>;
}

/** 严格匹配服务端 coreFeatureEventSchema.strict() 的请求体结构 */
export interface CoreFeatureBehaviorPayload {
  schemaVersion: 1;
  eventId: string;
  operationId: string;
  projectId: string;
  projectName: string;
  projectType: "web_app";
  projectVersion: string;
  featureId: string;
  featureName: string;
  status: "succeeded";
  surface: "page_behavior";
  entryPoint: string;
  locale: string;
  durationMs?: number;
  metadata: Record<string, PrimitiveMetaValue>;
  context: Record<string, PrimitiveMetaValue>;
}

let fallbackSessionId: string | null = null;

/** 生成符合 RFC 4122 规范的 UUID v4 */
export function createUuid(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (ch) => {
    const r = Math.floor(Math.random() * 16);
    const v = ch === "x" ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

/** 判断 UA 是否属于爬虫、无头浏览器或自动化工具 */
export function isBotUserAgent(ua: string | null | undefined): boolean {
  if (!ua) return true;
  return BOT_UA_PATTERN.test(ua);
}

/** 判断请求来源 ASN 是否属于常见机房网段 */
export function isDatacenterAsn(asn: number | string | null | undefined): boolean {
  const n = typeof asn === "number" ? asn : Number(asn);
  return Number.isFinite(n) && DATACENTER_ASNS.has(n);
}

function readLocalDevBuildFlag(): boolean {
  try {
    return Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);
  } catch {
    return false;
  }
}

function isLocalhostHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return (
    !host ||
    host === "localhost" ||
    host === "127.0.0.1" ||
    host === "[::1]" ||
    host === "::1" ||
    host.endsWith(".localhost")
  );
}

function hasIgnoreMonitorFlag(): boolean {
  if (typeof window === "undefined") return false;
  try {
    for (const key of IGNORE_TELEMETRY_KEYS) {
      if (window.localStorage?.getItem(key) === "1") return true;
    }
  } catch {
    // 隐私模式禁用本地存储时继续检查 Cookie
  }
  if (typeof document !== "undefined" && typeof document.cookie === "string") {
    for (const part of document.cookie.split(";")) {
      const trimmed = part.trim();
      if (trimmed === "ws_ignore_visitor_monitor=1" || trimmed === "windseed_ignore_telemetry=1") {
        return true;
      }
    }
  }
  return false;
}

/** 判断当前浏览器是否属于允许上报的生产环境真实用户会话 */
export function isProdHumanBrowser(prodHost: string, isDevBuildOverride?: boolean): boolean {
  if (typeof window === "undefined" || typeof navigator === "undefined") return false;
  const isDevBuild = isDevBuildOverride ?? readLocalDevBuildFlag();
  if (isDevBuild) return false;

  try {
    const host = (window.location?.hostname || "").trim().toLowerCase();
    const expectedHost = (prodHost || "").trim().toLowerCase();
    if (!expectedHost || isLocalhostHost(host) || host !== expectedHost) return false;

    const nav = navigator as Navigator & { webdriver?: boolean };
    if (nav.webdriver === true) return false;
    if (isBotUserAgent(nav.userAgent)) return false;

    const win = window as unknown as Record<string, unknown>;
    if (win.__playwright || win.__puppeteer || win._phantom || win.callPhantom) return false;

    if (typeof document !== "undefined" && (document.visibilityState as string) === "prerender") {
      return false;
    }

    if (Array.isArray(nav.languages) && nav.languages.length === 0) return false;
    if (
      typeof window.outerWidth === "number" &&
      typeof window.outerHeight === "number" &&
      window.outerWidth === 0 &&
      window.outerHeight === 0
    ) {
      return false;
    }
    if (window.innerWidth === 1920 && window.innerHeight === 870) return false;
    if (window.innerWidth < 260 || window.innerHeight < 300) return false;
    if (hasIgnoreMonitorFlag()) return false;
    return true;
  } catch {
    return false;
  }
}

/** 将带具体 slug 的目录路径归一化为静态路由模板（供目录分析与兼容调用方使用） */
export function normalizeStaticRouteTemplate(pathname: string): string {
  const p = (pathname || "/").split("?")[0].split("#")[0] || "/";
  if (p.startsWith("/directories/")) return "/directories/:slug";
  if (p.startsWith("/collections/")) return "/collections/:slug";
  if (p.startsWith("/categories/")) return "/categories/:slug";
  if (p.startsWith("/guides/")) return "/guides/:slug";
  if (p.startsWith("/programs/")) return "/programs/:slug";
  if (p.startsWith("/projects/")) return "/projects/:slug";
  if (p.startsWith("/apis/")) return "/apis/:slug";
  if (p.startsWith("/servers/")) return "/servers/:slug";
  if (p.startsWith("/games/")) return "/games/:slug";
  if (p.startsWith("/like/")) return "/like/:slug";
  if (p.startsWith("/tools/")) return "/tools/:slug";
  if (p.startsWith("/compare/")) return "/compare/:slug";
  if (p.startsWith("/kits/")) return "/kits/:slug";
  if (p.startsWith("/stacks/")) return "/stacks/:slug";
  return p;
}

/** 清洗页面路径：剥离查询参数、哈希、邮箱、UUID 与长数字/凭据片段，限制 120 字符 */
export function sanitizeBehaviorRoute(pathname: string): string {
  if (!pathname || typeof pathname !== "string") return "/";
  let raw = pathname.trim();
  if (!raw) return "/";

  if (/^https?:\/\//i.test(raw)) {
    try {
      raw = new URL(raw).pathname || "/";
    } catch {
      raw = "/";
    }
  }

  const withoutQuery = raw.split(/[?#]/, 1)[0]?.trim() || "/";
  const segments = withoutQuery.split("/").filter(Boolean);
  if (segments.length === 0) return "/";

  const cleanedSegments: string[] = [];
  for (const seg of segments) {
    let decoded = seg;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      decoded = seg;
    }

    if (
      decoded.includes("@") ||
      EMAIL_RE.test(decoded) ||
      EMAIL_RE.test(seg) ||
      UUID_RE.test(decoded) ||
      PURE_LONG_DIGITS_RE.test(decoded) ||
      LONG_HEX_RE.test(decoded) ||
      LONG_TOKEN_RE.test(decoded)
    ) {
      cleanedSegments.push(":id");
      continue;
    }

    const sanitized = decoded
      .replace(EMBEDDED_LONG_DIGITS_RE, ":id")
      .toLowerCase()
      .replace(/[^a-z0-9._:~-]+/g, "-")
      .replace(/^-+|-+$/g, "");

    if (sanitized) cleanedSegments.push(sanitized);
  }

  if (cleanedSegments.length === 0) return "/";
  let normalized = `/${cleanedSegments.join("/")}`;
  if (normalized.length > MAX_ROUTE_LENGTH) {
    normalized = normalized.slice(0, MAX_ROUTE_LENGTH).replace(/\/+$/, "") || "/";
  }
  return normalized;
}

/** 将标准化路径归入统一页面类型枚举 */
export function classifyPageType(pathname: string): BehaviorPageType {
  const path = sanitizeBehaviorRoute(pathname).toLowerCase();
  if (path === "/" || path === "/en" || path === "/zh" || path === "/zh-cn") return "home";
  if (path === "/guides" || path.startsWith("/guides/") || path.startsWith("/blog/")) return "guide";
  if (path === "/pricing" || path.startsWith("/pricing/")) return "pricing";
  if (path === "/account" || path.startsWith("/account/")) return "account";

  for (const prefix of PRESET_PATH_PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return "preset";
  }
  for (const prefix of TOOL_DETAIL_PATH_PREFIXES) {
    if (path === prefix || path.startsWith(`${prefix}/`)) return "tool";
  }
  return "other";
}

/** 按视口宽度划分设备档位 */
export function getViewportBucket(width: number): BehaviorViewportBucket {
  if (!Number.isFinite(width) || width < 640) return "mobile";
  if (width < 1024) return "tablet";
  return "desktop";
}

/** 按活跃停留毫秒数划分标准时长分桶 */
export function getDurationBucket(ms: number): BehaviorDurationBucket {
  if (!Number.isFinite(ms) || ms < 5_000) return "under_5s";
  if (ms < 15_000) return "5_15s";
  if (ms < 60_000) return "15_60s";
  if (ms < 180_000) return "1_3m";
  return "over_3m";
}

/** 将清洗后的路径转换为合法的 entryPoint 标识（匹配 ^[a-z0-9][a-z0-9._-]*$） */
export function routeToEntryPoint(route: string): string {
  const safe = sanitizeBehaviorRoute(route);
  if (!safe || safe === "/") return "home";
  const cleaned = safe
    .replace(/^\/+/, "")
    .replace(/[^a-z0-9._-]+/gi, "-")
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "")
    .toLowerCase()
    .slice(0, 64);
  return cleaned && IDENTIFIER_RE.test(cleaned) ? cleaned : "page";
}

function normalizeIdentifier(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/^[^a-z0-9]+|[^a-z0-9]+$/g, "")
    .slice(0, 128);
  return cleaned && IDENTIFIER_RE.test(cleaned) ? cleaned : fallback;
}

function sanitizeSafeToken(raw: string | null | undefined): string {
  if (!raw || typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (!trimmed) return "";
  if (
    trimmed.includes("@") ||
    EMAIL_RE.test(trimmed) ||
    UUID_RE.test(trimmed) ||
    /\d{6,}/.test(trimmed)
  ) {
    return "";
  }
  return trimmed
    .toLowerCase()
    .replace(/[^a-z0-9._:-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}

function sanitizeTextValue(raw: string, maxLen: number): string {
  const clean = raw
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[redacted]")
    .replace(/\b(?:https?|blob|file):\/\/[^\s<>'"`)\]]+/gi, (m) => {
      try {
        const u = new URL(m);
        return u.protocol === "http:" || u.protocol === "https:" ? u.origin : "[redacted]";
      } catch {
        return "[redacted]";
      }
    })
    .trim();
  return clean.slice(0, maxLen);
}

function sanitizeRecord(
  raw: Record<string, unknown> | undefined,
  limits: { maxKeys: number; maxJsonLen: number }
): Record<string, PrimitiveMetaValue> {
  if (!raw || typeof raw !== "object") return {};
  const result: Record<string, PrimitiveMetaValue> = {};
  let count = 0;

  for (const [key, value] of Object.entries(raw)) {
    if (count >= limits.maxKeys) break;
    if (!key || key.length > 64 || !METADATA_KEY_RE.test(key)) continue;
    if (key !== "sessionId" && SENSITIVE_META_KEY_RE.test(key)) continue;

    let cleanVal: PrimitiveMetaValue | undefined;
    if (typeof value === "string") {
      const trimmed = value.trim();
      cleanVal =
        key === "sessionId" && ANONYMOUS_ID_RE.test(trimmed)
          ? trimmed
          : sanitizeTextValue(trimmed, 500);
    } else if (typeof value === "number" && Number.isFinite(value)) {
      cleanVal = value;
    } else if (typeof value === "boolean" || value === null) {
      cleanVal = value;
    } else {
      continue;
    }

    const candidate = { ...result, [key]: cleanVal };
    if (JSON.stringify(candidate).length > limits.maxJsonLen) continue;
    result[key] = cleanVal;
    count += 1;
  }
  return result;
}

/** 读取或生成当前标签页的匿名会话 UUID（仅存 sessionStorage，不写 Cookie） */
export function getBehaviorSessionId(): string {
  if (typeof window !== "undefined") {
    try {
      const existing = window.sessionStorage?.getItem(SESSION_STORAGE_KEY);
      if (existing && ANONYMOUS_ID_RE.test(existing)) return existing;
      const fresh = createUuid();
      window.sessionStorage?.setItem(SESSION_STORAGE_KEY, fresh);
      return fresh;
    } catch {
      // 隐私模式或禁用存储时改用当前页面内存编号
    }
  }
  fallbackSessionId ??= createUuid();
  return fallbackSessionId;
}

/** 提取不含正文与表单输入值的安全元素标识 */
export function extractSafeTargetId(el: Element | null): string {
  if (!el) return "unknown";
  const getAttr = typeof el.getAttribute === "function" ? (k: string) => el.getAttribute(k) : () => null;

  for (const attr of ["data-track-id", "data-track-tab", "data-track-preset", "aria-controls", "id", "data-testid"]) {
    const clean = sanitizeSafeToken(getAttr(attr));
    if (clean) return clean;
  }

  const tag = typeof el.tagName === "string" ? el.tagName.toLowerCase().replace(/[^a-z0-9-]/g, "") : "";
  return tag || "unknown";
}

/** 提取表单控件的安全字段标识（绝不读取输入值或占位词） */
export function extractSafeFieldId(el: Element | null): string {
  if (!el) return "unknown";
  const getAttr = typeof el.getAttribute === "function" ? (k: string) => el.getAttribute(k) : () => null;

  for (const attr of ["data-track-id", "id", "name", "aria-controls", "data-testid"]) {
    const clean = sanitizeSafeToken(getAttr(attr));
    if (clean) return clean;
  }

  const tag = typeof el.tagName === "string" ? el.tagName.toLowerCase().replace(/[^a-z0-9-]/g, "") : "";
  const inputType = sanitizeSafeToken(getAttr("type"));
  if (tag === "input" && inputType) return `input-${inputType}`;
  return tag || "unknown";
}

/** 将 HTML5 ValidityState 转换为有限枚举错误类型（绝不采集用户输入值） */
export function classifyFormErrorKind(el: Element | null): string {
  if (!el) return "validationError";
  const validity = (el as Partial<HTMLInputElement>).validity;
  if (!validity) return "validationError";
  if (validity.valueMissing) return "valueMissing";
  if (validity.typeMismatch) return "typeMismatch";
  if (validity.patternMismatch) return "patternMismatch";
  if (validity.tooShort) return "tooShort";
  if (validity.tooLong) return "tooLong";
  if (validity.rangeUnderflow) return "rangeUnderflow";
  if (validity.rangeOverflow) return "rangeOverflow";
  if (validity.stepMismatch) return "stepMismatch";
  if (validity.badInput) return "badInput";
  if (validity.customError) return "customError";
  return "validationError";
}

/** 判断同一元素在指定时间窗内是否发生连续快速点击 */
export function detectRageClick(
  history: number[],
  nowMs: number,
  windowMs = RAGE_WINDOW_MS,
  threshold = RAGE_THRESHOLD
): boolean {
  if (!Array.isArray(history) || !Number.isFinite(nowMs) || threshold <= 0) return false;
  let count = 0;
  for (const ts of history) {
    if (Number.isFinite(ts) && ts <= nowMs && nowMs - ts <= windowMs) {
      count += 1;
      if (count >= threshold) return true;
    }
  }
  return false;
}

function collectBrowserContext(route: string): Record<string, unknown> {
  if (typeof window === "undefined" || typeof navigator === "undefined") {
    return {
      stage: "prod",
      route,
      viewportWidth: 1280,
      viewportHeight: 800,
      viewportBucket: "desktop",
      language: "en",
    };
  }

  const nav = navigator as Navigator & {
    connection?: { effectiveType?: string; saveData?: boolean };
  };
  const width = Number.isFinite(window.innerWidth) ? window.innerWidth : 1280;
  const height = Number.isFinite(window.innerHeight) ? window.innerHeight : 800;
  const language = (nav.language || "en").trim().slice(0, 32) || "en";

  const ctx: Record<string, unknown> = {
    stage: "prod",
    host: (window.location?.hostname || "").toLowerCase(),
    route,
    viewportWidth: width,
    viewportHeight: height,
    viewport: `${width}x${height}`,
    viewportBucket: getViewportBucket(width),
    language,
    tzOffsetMin: new Date().getTimezoneOffset(),
    online: typeof nav.onLine === "boolean" ? nav.onLine : true,
  };

  try {
    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (timezone) ctx.timezone = timezone;
  } catch {
    // 忽略时区读取异常
  }
  if (window.screen?.width && window.screen?.height) {
    ctx.screen = `${window.screen.width}x${window.screen.height}`;
  }
  if (typeof window.devicePixelRatio === "number" && Number.isFinite(window.devicePixelRatio)) {
    ctx.dpr = Number(window.devicePixelRatio.toFixed(2));
  }
  if (Array.isArray(nav.languages) && nav.languages.length > 0) {
    ctx.languages = nav.languages.slice(0, 5).join(",");
  }
  if (typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency > 0) {
    ctx.hardwareConcurrency = nav.hardwareConcurrency;
  }
  if (typeof nav.maxTouchPoints === "number") {
    ctx.maxTouchPoints = nav.maxTouchPoints;
  }
  if (nav.connection?.effectiveType) {
    ctx.effectiveType = nav.connection.effectiveType;
  }
  if (typeof window.matchMedia === "function") {
    ctx.colorScheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
    ctx.reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }
  return ctx;
}

/** 构造严格匹配主站 /api/events/core-feature 校验规则的事件体 */
export function buildBehaviorEventPayload(
  opts: BehaviorTrackerOptions,
  featureId: string,
  meta: Record<string, unknown> = {},
  extra: BehaviorEventExtra = {}
): CoreFeatureBehaviorPayload {
  const rawRoute =
    extra.route ??
    opts.route ??
    (typeof window !== "undefined" ? window.location?.pathname || "/" : "/");
  const route = sanitizeBehaviorRoute(rawRoute);
  const pageType = classifyPageType(route);
  const safeFeatureId = normalizeIdentifier(featureId, "behavior_unknown");
  const featureName =
    sanitizeTextValue(
      extra.featureName || BEHAVIOR_FEATURE_NAMES[safeFeatureId] || safeFeatureId,
      120
    ) || safeFeatureId;
  const projectId = normalizeIdentifier(opts.siteId, "windseed-directory");
  const projectName = sanitizeTextValue(opts.siteName || opts.siteId || projectId, 120) || projectId;
  const projectVersion =
    sanitizeTextValue(opts.version || DEFAULT_PROJECT_VERSION, 40) || DEFAULT_PROJECT_VERSION;
  const entryPoint = extra.entryPoint
    ? normalizeIdentifier(extra.entryPoint, routeToEntryPoint(route))
    : routeToEntryPoint(route);
  const locale = (
    (typeof document !== "undefined" ? document.documentElement?.lang : "") ||
    (typeof navigator !== "undefined" ? navigator.language : "") ||
    "en"
  )
    .trim()
    .slice(0, 32) || "en";

  const {
    route: _ignoredRoute,
    pageType: _ignoredPageType,
    sessionId: _ignoredSessionId,
    ...restMeta
  } = meta;

  const payload: CoreFeatureBehaviorPayload = {
    schemaVersion: 1,
    eventId: createUuid(),
    operationId: createUuid(),
    projectId,
    projectName,
    projectType: "web_app",
    projectVersion,
    featureId: safeFeatureId,
    featureName,
    status: "succeeded",
    surface: "page_behavior",
    entryPoint,
    locale,
    metadata: sanitizeRecord(
      {
        route,
        pageType,
        sessionId: getBehaviorSessionId(),
        ...restMeta,
      },
      { maxKeys: 20, maxJsonLen: 4096 }
    ),
    context: sanitizeRecord(
      {
        ...collectBrowserContext(route),
        ...(extra.context || {}),
      },
      { maxKeys: 40, maxJsonLen: 8192 }
    ),
  };

  if (typeof extra.durationMs === "number" && Number.isFinite(extra.durationMs) && extra.durationMs >= 0) {
    payload.durationMs = Math.max(0, Math.min(MAX_DURATION_MS, Math.round(extra.durationMs)));
  }

  return payload;
}

/** 向集中事件接口发送单条页面行为事件（使用 fetch + keepalive + credentials: include，避免跨源 sendBeacon 拦截） */
export function emitPageBehaviorEvent(
  opts: BehaviorTrackerOptions,
  featureId: string,
  meta: Record<string, unknown> = {},
  extra: BehaviorEventExtra = {}
): void {
  if (!isProdHumanBrowser(opts.prodHost, opts.isDevBuild)) return;
  if (typeof fetch !== "function") return;
  const endpoint = opts.endpoint || DEFAULT_EVENTS_ENDPOINT;

  try {
    const payload = buildBehaviorEventPayload(opts, featureId, meta, extra);
    void fetch(endpoint, {
      method: "POST",
      credentials: "include",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {});
  } catch {
    // 忽略浏览器发送异常，绝不影响主流程
  }
}

/** 上报升级提示弹窗主动关闭事件（pro_paywall_dismissed） */
export function trackPaywallDismissed(
  opts: BehaviorTrackerOptions,
  input: PaywallDismissInput
): void {
  const dwellMs = Number.isFinite(input.dwellMs)
    ? Math.max(0, Math.min(MAX_ENGAGE_MS, Math.round(input.dwellMs)))
    : 0;
  const deliverableId = sanitizeSafeToken(input.deliverableId) || "pro-upgrade";
  const closeReason: PaywallCloseReason =
    input.closeReason === "backdrop" || input.closeReason === "escape"
      ? input.closeReason
      : "button";

  emitPageBehaviorEvent(
    opts,
    "pro_paywall_dismissed",
    {
      deliverableId,
      dwellMs,
      closeReason,
    },
    {
      featureName: BEHAVIOR_FEATURE_NAMES.pro_paywall_dismissed,
      durationMs: dwellMs,
      entryPoint: deliverableId,
      route: input.route,
    }
  );
}

function asElementLike(node: unknown): Element | null {
  if (!node || typeof node !== "object") return null;
  const candidate = node as Partial<Element>;
  return typeof candidate.tagName === "string" ? (candidate as Element) : null;
}

function safeClosest(el: Element | null, selector: string): Element | null {
  if (!el || typeof el.closest !== "function") return null;
  try {
    return el.closest(selector);
  } catch {
    return null;
  }
}

function parseSafeHttpUrl(href: string): URL | null {
  if (!href || typeof window === "undefined") return null;
  try {
    const parsed = new URL(href, window.location.href);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed;
  } catch {
    return null;
  }
}

function isWindseedHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase();
  return host === "windseed.app" || host.endsWith(".windseed.app");
}

function getSafeReferrerHost(): string {
  if (typeof document === "undefined" || !document.referrer) return "direct";
  try {
    const parsed = new URL(document.referrer);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "direct";
    return parsed.hostname.toLowerCase() || "direct";
  } catch {
    return "direct";
  }
}

function classifyControlKind(el: Element): string {
  const tag = (el.tagName || "").toLowerCase();
  const getAttr = typeof el.getAttribute === "function" ? (k: string) => el.getAttribute(k) : () => null;
  const role = (getAttr("role") || "").toLowerCase();
  if (role === "tab") return "tab";
  if (tag === "summary" || tag === "details") return "faq";
  if (tag === "a") return "link";
  if (tag === "button" || role === "button" || role === "switch") return "button";
  if (tag === "select") return "select";
  if (tag === "textarea") return "textarea";
  if (tag === "input") {
    const type = (getAttr("type") || "").toLowerCase();
    if (type === "search" || type === "checkbox" || type === "radio" || type === "range" || type === "number") {
      return type;
    }
    return "input";
  }
  return "other";
}

function detectGuideTocSectionId(anchor: Element, currentRoute: string): string | null {
  if (typeof anchor.getAttribute !== "function") return null;
  const rawHref = (anchor.getAttribute("href") || "").trim();
  if (!rawHref) return null;

  if (rawHref.startsWith("#") && rawHref.length > 1) {
    return sanitizeSafeToken(rawHref.slice(1)) || null;
  }

  const parsed = parseSafeHttpUrl(rawHref);
  if (
    parsed &&
    parsed.hash.length > 1 &&
    parsed.hostname.toLowerCase() === (window.location?.hostname || "").toLowerCase() &&
    sanitizeBehaviorRoute(parsed.pathname) === currentRoute
  ) {
    return sanitizeSafeToken(parsed.hash.slice(1)) || null;
  }
  return null;
}

function detectExplicitPresetId(el: Element): string | null {
  const getAttr = typeof el.getAttribute === "function" ? (k: string) => el.getAttribute(k) : () => null;
  const explicit = getAttr("data-track-preset") || getAttr("data-preset");
  if (explicit) return sanitizeSafeToken(explicit) || "preset";

  const presetAncestor = safeClosest(el, '[data-track-preset], [data-testid*="preset"]');
  if (presetAncestor) {
    const ancestorVal =
      typeof presetAncestor.getAttribute === "function"
        ? presetAncestor.getAttribute("data-track-preset")
        : null;
    return sanitizeSafeToken(ancestorVal) || extractSafeTargetId(el);
  }

  const safeId = extractSafeTargetId(el);
  if (PRESET_KEYWORD_RE.test(safeId)) return safeId;
  return null;
}

function detectTabId(el: Element, anchor: Element | null): string | null {
  const getAttr = typeof el.getAttribute === "function" ? (k: string) => el.getAttribute(k) : () => null;
  const explicit = getAttr("data-track-tab");
  if (explicit) return sanitizeSafeToken(explicit) || "tab";

  const role = (getAttr("role") || "").toLowerCase();
  const hasSelected = getAttr("aria-selected") !== null;
  const hasPressed = getAttr("aria-pressed") !== null && (el.tagName || "").toLowerCase() === "button";
  const inTabNav = Boolean(safeClosest(el, '[role="tablist"], [data-testid="tool-tabs-nav"]'));

  if (role === "tab" || hasSelected || inTabNav || hasPressed) {
    if (anchor && typeof anchor.getAttribute === "function") {
      const parsed = parseSafeHttpUrl(anchor.getAttribute("href") || "");
      if (parsed && parsed.hostname.toLowerCase() === (window.location?.hostname || "").toLowerCase()) {
        return sanitizeBehaviorRoute(parsed.pathname);
      }
    }
    return extractSafeTargetId(el);
  }
  return null;
}

function resolveDeadClickTarget(el: Element): Element | null {
  const tag = (el.tagName || "").toLowerCase();
  if (!tag || tag === "html" || tag === "body") return null;

  const explicitContainer = safeClosest(el, '.cursor-pointer, [data-track-dead-target="true"]');
  if (explicitContainer) {
    const cTag = (explicitContainer.tagName || "").toLowerCase();
    if (cTag !== "html" && cTag !== "body") return explicitContainer;
  }

  if (typeof window !== "undefined" && typeof window.getComputedStyle === "function") {
    try {
      if (window.getComputedStyle(el).cursor === "pointer") return el;
    } catch {
      // 忽略样式读取异常
    }
  }

  const classAttr = typeof el.getAttribute === "function" ? el.getAttribute("class") || "" : "";
  if (/\bcursor-pointer\b/.test(classAttr)) return el;
  if (typeof el.getAttribute === "function" && el.getAttribute("data-track-dead-target") === "true") {
    return el;
  }
  return null;
}

/** 挂载单页完整 14 项用户行为监听并返回清理函数（路由切换时清理会自动汇总上报活跃停留） */
export function attachPageBehaviorListeners(opts: BehaviorTrackerOptions): () => void {
  if (typeof window === "undefined" || typeof document === "undefined") return () => {};
  if (!isProdHumanBrowser(opts.prodHost, opts.isDevBuild)) return () => {};

  const managePopState = opts.route === undefined;
  const clickHistory = new WeakMap<Element, number[]>();
  const rageCooldown = new WeakMap<Element, number>();
  const deadCooldown = new WeakMap<Element, number>();
  const controlThrottle = new WeakMap<Element, number>();
  const formErrorCooldown = new WeakMap<Element, number>();
  const pendingDeadTimers = new Set<ReturnType<typeof setTimeout>>();

  let currentRoute = sanitizeBehaviorRoute(opts.route ?? window.location.pathname);
  let routeEnteredAt = Date.now();
  let activeMs = 0;
  let visibleSince: number | null = document.visibilityState === "visible" ? routeEnteredAt : null;
  let maxScrollPct = 0;
  let interacted = false;
  let engageFlushed = false;
  let scrollTimer: ReturnType<typeof setTimeout> | null = null;
  const sentScrollMilestones = new Set<number>();

  const emit = (
    featureId: string,
    extraMeta: Record<string, unknown>,
    durationMs?: number
  ) => {
    emitPageBehaviorEvent(opts, featureId, extraMeta, {
      durationMs,
      route: currentRoute,
    });
  };

  const emitPageView = () => {
    emit("behavior_page_view", {
      viewportBucket: getViewportBucket(window.innerWidth),
      referrerHost: getSafeReferrerHost(),
    });
  };

  const flushEngage = () => {
    if (engageFlushed) return;
    engageFlushed = true;
    if (visibleSince !== null) {
      activeMs += Math.max(0, Date.now() - visibleSince);
      visibleSince = null;
    }
    const finalMs = Math.min(MAX_ENGAGE_MS, Math.max(0, Math.round(activeMs)));
    if (finalMs < MIN_ENGAGE_MS) return;

    emit(
      "behavior_page_engage",
      {
        activeMs: finalMs,
        durationBucket: getDurationBucket(finalMs),
        maxScrollPct,
        interacted,
      },
      finalMs
    );
  };

  const clearPendingTimers = () => {
    if (scrollTimer !== null) {
      clearTimeout(scrollTimer);
      scrollTimer = null;
    }
    for (const timer of pendingDeadTimers) {
      clearTimeout(timer);
    }
    pendingDeadTimers.clear();
  };

  const resetRouteState = (nextRoute: string) => {
    clearPendingTimers();
    currentRoute = nextRoute;
    routeEnteredAt = Date.now();
    activeMs = 0;
    visibleSince = document.visibilityState === "visible" ? routeEnteredAt : null;
    maxScrollPct = 0;
    interacted = false;
    engageFlushed = false;
    sentScrollMilestones.clear();
    emitPageView();
  };

  const markFirstInteraction = (controlKind: string, target: Element | null) => {
    if (interacted) return;
    interacted = true;
    const timeToFirstMs = Math.max(0, Date.now() - routeEnteredAt);
    emit(
      "behavior_first_interaction",
      {
        controlKind,
        targetId: extractSafeTargetId(target),
        timeToFirstMs,
      },
      timeToFirstMs
    );
  };

  const evaluateScroll = () => {
    const docEl = document.documentElement;
    const body = document.body;
    const scrollHeight = Math.max(
      docEl?.scrollHeight || 0,
      body?.scrollHeight || 0,
      docEl?.clientHeight || 0
    );
    const viewHeight = window.innerHeight || docEl?.clientHeight || 0;
    if (scrollHeight <= 0 || viewHeight <= 0) return;

    const pct =
      scrollHeight <= viewHeight
        ? 100
        : Math.min(100, Math.max(0, Math.round(((window.scrollY + viewHeight) / scrollHeight) * 100)));
    if (pct > maxScrollPct) maxScrollPct = pct;

    const viewportBucket = getViewportBucket(window.innerWidth);
    for (const milestone of SCROLL_MILESTONES) {
      if (pct >= milestone && !sentScrollMilestones.has(milestone)) {
        sentScrollMilestones.add(milestone);
        emit("behavior_scroll_depth", {
          depthPct: milestone,
          viewportBucket,
        });
      }
    }
  };

  const onScroll = () => {
    if (scrollTimer !== null) return;
    scrollTimer = setTimeout(() => {
      scrollTimer = null;
      evaluateScroll();
    }, SCROLL_THROTTLE_MS);
  };

  const onVisibilityChange = () => {
    if (document.visibilityState === "hidden") {
      if (visibleSince !== null) {
        activeMs += Math.max(0, Date.now() - visibleSince);
        visibleSince = null;
      }
    } else if (document.visibilityState === "visible") {
      if (visibleSince === null && !engageFlushed) {
        visibleSince = Date.now();
      }
    }
  };

  const scheduleDeadClickCheck = (rawEl: Element, clickedAt: number) => {
    const el = resolveDeadClickTarget(rawEl);
    if (!el) return;
    const lastDead = deadCooldown.get(el) ?? 0;
    if (clickedAt - lastDead < DEAD_CLICK_COOLDOWN_MS) return;

    const beforeHref = window.location?.href || "";
    const beforeActive = document.activeElement ?? null;
    const beforeDialogs =
      typeof document.querySelectorAll === "function"
        ? document.querySelectorAll('[role="dialog"]').length
        : 0;

    const timer = setTimeout(() => {
      pendingDeadTimers.delete(timer);
      const afterHref = window.location?.href || "";
      const afterActive = document.activeElement ?? null;
      const afterDialogs =
        typeof document.querySelectorAll === "function"
          ? document.querySelectorAll('[role="dialog"]').length
          : 0;
      const stillConnected = !("isConnected" in el) || el.isConnected !== false;

      if (
        afterHref === beforeHref &&
        afterActive === beforeActive &&
        afterDialogs === beforeDialogs &&
        stillConnected
      ) {
        const now = Date.now();
        const prev = deadCooldown.get(el) ?? 0;
        if (now - prev >= DEAD_CLICK_COOLDOWN_MS) {
          deadCooldown.set(el, now);
          emit("behavior_dead_click", {
            targetTag: (el.tagName || "div").toLowerCase(),
            targetId: extractSafeTargetId(el),
          });
        }
      }
    }, DEAD_CLICK_DELAY_MS);
    pendingDeadTimers.add(timer);
  };

  const onClick = (event: MouseEvent) => {
    if ("isTrusted" in event && event.isTrusted === false) return;
    const rawTarget = asElementLike(event.target);
    if (!rawTarget) return;

    const now = Date.now();
    const interactive = safeClosest(rawTarget, INTERACTIVE_SELECTOR);
    const trackedEl = interactive || rawTarget;

    // 疑似狂点受阻：800ms 内同元素连点 >= 3 次，每元素 3000ms 冷却
    const prevHistory = clickHistory.get(trackedEl) ?? [];
    const nextHistory = prevHistory.filter((ts) => now - ts <= RAGE_WINDOW_MS);
    nextHistory.push(now);
    clickHistory.set(trackedEl, nextHistory);

    if (detectRageClick(nextHistory, now, RAGE_WINDOW_MS, RAGE_THRESHOLD)) {
      const lastCooldown = rageCooldown.get(trackedEl) ?? 0;
      if (now - lastCooldown >= RAGE_COOLDOWN_MS) {
        rageCooldown.set(trackedEl, now);
        emit("behavior_rage_click", {
          targetTag: (trackedEl.tagName || "div").toLowerCase(),
          targetId: extractSafeTargetId(trackedEl),
          clickCount: nextHistory.length,
          viewportBucket: getViewportBucket(window.innerWidth),
        });
      }
    }

    // 非交互元素但视觉像可点元素时，300ms 后检查是否产生路由/焦点/弹窗变化
    if (!interactive) {
      scheduleDeadClickCheck(rawTarget, now);
      return;
    }

    markFirstInteraction(classifyControlKind(interactive), interactive);

    const anchor =
      interactive.tagName.toLowerCase() === "a" ? interactive : safeClosest(rawTarget, "a[href]");

    // 指南目录页内章节跳转（#section）
    if (anchor) {
      const sectionId = detectGuideTocSectionId(anchor, currentRoute);
      if (sectionId) {
        emit("behavior_guide_toc_click", { sectionId });
        return;
      }

      // 站间导流点击（跳往其他 *.windseed.app 或 windseed.app 站点）
      const parsed = parseSafeHttpUrl(anchor.getAttribute?.("href") || "");
      if (parsed) {
        const targetHost = parsed.hostname.toLowerCase();
        const currentHost = (window.location?.hostname || "").toLowerCase();
        if (targetHost !== currentHost && isWindseedHost(targetHost)) {
          emit("behavior_cross_link_click", {
            targetHost,
            targetPath: sanitizeBehaviorRoute(parsed.pathname),
          });
          return;
        }
      }
    }

    // 预设示例或快捷参数点击
    const explicitPreset = detectExplicitPresetId(interactive);
    if (explicitPreset) {
      emit("behavior_preset_click", { presetId: explicitPreset });
      return;
    }

    // 页面标签/分类/模式切换
    const tabId = detectTabId(interactive, anchor);
    if (tabId) {
      emit("behavior_tab_switch", { tabId });
      return;
    }

    // 同站内指向精选合集/对比/专题分类页的链接记为预设点击
    if (anchor && typeof anchor.getAttribute === "function") {
      const parsed = parseSafeHttpUrl(anchor.getAttribute("href") || "");
      if (parsed && parsed.hostname.toLowerCase() === (window.location?.hostname || "").toLowerCase()) {
        const safeTargetPath = sanitizeBehaviorRoute(parsed.pathname);
        if (classifyPageType(safeTargetPath) === "preset") {
          emit("behavior_preset_click", { presetId: safeTargetPath });
        }
      }
    }
  };

  const handleControlActivity = (event: Event) => {
    if ("isTrusted" in event && event.isTrusted === false) return;
    const rawTarget = asElementLike(event.target);
    if (!rawTarget) return;
    const tag = (rawTarget.tagName || "").toLowerCase();
    if (tag !== "input" && tag !== "select" && tag !== "textarea") return;

    const controlKind = classifyControlKind(rawTarget);
    markFirstInteraction(controlKind, rawTarget);

    // 按控件 1500ms 节流，绝不采集用户输入内容
    const now = Date.now();
    const lastSent = controlThrottle.get(rawTarget) ?? 0;
    if (now - lastSent < CONTROL_CHANGE_THROTTLE_MS) return;
    controlThrottle.set(rawTarget, now);

    emit("behavior_control_change", {
      controlId: extractSafeFieldId(rawTarget),
      controlKind,
    });
  };

  const onToggle = (event: Event) => {
    const el = asElementLike(event.target);
    if (!el || (el.tagName || "").toLowerCase() !== "details") return;
    if (!(el as HTMLDetailsElement).open) return;

    markFirstInteraction("faq", el);
    let faqIndex = 0;
    if (typeof document.querySelectorAll === "function") {
      const list = Array.from(document.querySelectorAll("details"));
      const found = list.indexOf(el as HTMLDetailsElement);
      if (found >= 0) faqIndex = found;
    }
    emit("behavior_faq_toggle", {
      faqIndex,
      open: true,
    });
  };

  const onInvalid = (event: Event) => {
    const el = asElementLike(event.target);
    if (!el) return;
    const now = Date.now();
    const lastSent = formErrorCooldown.get(el) ?? 0;
    if (now - lastSent < FORM_ERROR_COOLDOWN_MS) return;
    formErrorCooldown.set(el, now);

    emit("behavior_form_error", {
      fieldId: extractSafeFieldId(el),
      errorKind: classifyFormErrorKind(el),
    });
  };

  const onPageHide = () => {
    flushEngage();
  };

  const onPopState = () => {
    const nextRoute = sanitizeBehaviorRoute(window.location.pathname);
    if (nextRoute === currentRoute) return;
    flushEngage();
    resetRouteState(nextRoute);
  };

  emitPageView();

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pagehide", onPageHide);
  if (managePopState) {
    window.addEventListener("popstate", onPopState);
  }
  document.addEventListener("visibilitychange", onVisibilityChange);
  document.addEventListener("click", onClick, true);
  document.addEventListener("change", handleControlActivity, true);
  document.addEventListener("input", handleControlActivity, true);
  document.addEventListener("toggle", onToggle, true);
  document.addEventListener("invalid", onInvalid, true);

  return () => {
    clearPendingTimers();
    flushEngage();
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pagehide", onPageHide);
    if (managePopState) {
      window.removeEventListener("popstate", onPopState);
    }
    document.removeEventListener("visibilitychange", onVisibilityChange);
    document.removeEventListener("click", onClick, true);
    document.removeEventListener("change", handleControlActivity, true);
    document.removeEventListener("input", handleControlActivity, true);
    document.removeEventListener("toggle", onToggle, true);
    document.removeEventListener("invalid", onInvalid, true);
  };
}
