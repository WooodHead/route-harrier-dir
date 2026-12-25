/**
 * 全站共用目录业务纯逻辑模块（SM-04）
 * 统一域名标准化、非法与重复项清洗、付费置顶归属核验与 CSV 安全转义，不绑定任何界面样式。
 */

export const BLOCKED_DISCOVERY_KEYWORDS = [
  "porn",
  "xxx",
  "nsfw",
  "escort",
  "hentai",
  "onlyfans",
  "casino",
  "gambling",
  "betting",
  "slots",
  "poker",
  "adult",
  "camgirl",
  "erotic",
  "viagra",
];

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function isValidSubmissionId(id: string | null | undefined): boolean {
  return typeof id === "string" && UUID_PATTERN.test(id.trim());
}

export function normalizeWebsiteDomain(input: string): string {
  const raw = String(input || "").trim();
  if (!raw) return "";
  if (/^[a-z][a-z0-9+.-]*:/i.test(raw) && !/^https?:\/\//i.test(raw)) {
    return "";
  }
  try {
    const withProto = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
    const u = new URL(withProto);
    if (u.protocol !== "http:" && u.protocol !== "https:") return "";
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    return host.includes(".") ? host : "";
  } catch {
    return "";
  }
}

export function hasBlockedDiscoveryTerm(text: string): boolean {
  const lower = String(text || "").toLowerCase();
  return BLOCKED_DISCOVERY_KEYWORDS.some((kw) => lower.includes(kw));
}

export function canVerifySubmissionOwnership(params: {
  submissionOwnerId?: string | null;
  submissionEmail?: string | null;
  accountUserId?: string | null;
  accountEmail?: string | null;
}): boolean {
  const subOwner = (params.submissionOwnerId || "").trim();
  const accUser = (params.accountUserId || "").trim();
  if (subOwner && accUser && subOwner === accUser) return true;
  const subEmail = (params.submissionEmail || "").trim().toLowerCase();
  const accEmail = (params.accountEmail || "").trim().toLowerCase();
  if (subEmail && accEmail && subEmail === accEmail) return true;
  return false;
}

export function appendPaidFeaturedMarker(existingNotes: string | null | undefined, refNote: string): string {
  const current = (existingNotes || "").trim();
  const marker = `[paid_featured:${refNote}]`;
  if (current.includes(marker)) return current;
  return current ? `${current}\n${marker}` : marker;
}

export function evaluateFeaturedMembership(
  activePlans: Array<{ planSlug?: string; status?: string }> | null | undefined,
  featuredPlanSlug: string
): boolean {
  if (!Array.isArray(activePlans)) return false;
  return activePlans.some(
    (p) =>
      p &&
      (p.status === "active" || p.status === "completed" || p.status === "paid" || !p.status) &&
      p.planSlug === featuredPlanSlug
  );
}

const DIRECTORY_NON_DEFAULT_LOCALES = new Set([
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
]);

function normalizeLocalePrefix(lang?: string): string {
  const raw = typeof lang === "string" ? lang.trim().toLowerCase().replace(/_/g, "-") : "";
  if (!raw || raw === "en" || raw.startsWith("en-")) return "";
  if (raw === "zh-tw" || raw === "zh-hk" || raw === "zh-mo" || raw === "zh-hant") return "/zh-tw";
  if (raw === "zh" || raw === "zh-cn" || raw === "zh-sg" || raw === "zh-hans" || raw.startsWith("zh-")) {
    return "/zh";
  }
  if (DIRECTORY_NON_DEFAULT_LOCALES.has(raw)) return `/${raw}`;
  const base = raw.split("-")[0];
  return DIRECTORY_NON_DEFAULT_LOCALES.has(base) ? `/${base}` : "";
}

export function buildSubmitReturnPath(submissionId: string, lang?: string): string {
  const qs = new URLSearchParams();
  qs.set("featured", "done");
  qs.set("submission", submissionId);
  const prefix = normalizeLocalePrefix(lang);
  return `${prefix}/submit?${qs.toString()}`;
}

export function escapeCsvCell(value: string | number | boolean | null | undefined): string {
  let s = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSafeCsv(headers: string[], rows: Array<Array<string | number | boolean | null | undefined>>): string {
  const head = headers.map(escapeCsvCell).join(",");
  const body = rows.map((row) => row.map(escapeCsvCell).join(",")).join("\n");
  return `${head}\n${body}\n`;
}
