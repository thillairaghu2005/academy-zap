/**
 * Display-only formatting helpers (F6). These are presentation helpers only —
 * every authoritative number (prices, totals, balances) comes from the mock
 * API; the client never derives amounts, it only formats them.
 */

const MONEY_FORMATTERS = new Map<string, Intl.NumberFormat>();
const MONEY_VALUE_CACHE = new Map<string, string>();
const MAX_MONEY_CACHE_ENTRIES = 512;

function getMoneyFormatter(
  locale: string,
  currencyCode: string,
  maximumFractionDigits: 0 | 2,
): Intl.NumberFormat {
  const key = `${locale}|${currencyCode}|${maximumFractionDigits}`;
  let formatter = MONEY_FORMATTERS.get(key);
  if (!formatter) {
    formatter = new Intl.NumberFormat(locale, {
      style: "currency",
      currency: currencyCode,
      maximumFractionDigits,
    });
    if (MONEY_FORMATTERS.size < 64) {
      MONEY_FORMATTERS.set(key, formatter);
    }
  }
  return formatter;
}

/** Minor units (cents/paise) → an INR-formatted display string. */
export function formatMoney(cents: number, currency = "inr"): string {
  const isInr = currency === "inr" || currency.toLowerCase() === "inr";
  const locale = isInr ? "en-IN" : "en-US";
  const currencyCode = isInr ? "INR" : currency.toUpperCase();
  const maximumFractionDigits: 0 | 2 = cents % 100 === 0 ? 0 : 2;

  const canCacheResult =
    Number.isFinite(cents) && (cents !== 0 || !Object.is(cents, -0));
  const resultKey = canCacheResult ? `${locale}|${currencyCode}|${cents}` : "";
  if (canCacheResult) {
    const cached = MONEY_VALUE_CACHE.get(resultKey);
    if (cached !== undefined) {
      return cached;
    }
  }

  const formatted = getMoneyFormatter(locale, currencyCode, maximumFractionDigits).format(
    cents / 100,
  );
  if (canCacheResult && MONEY_VALUE_CACHE.size < MAX_MONEY_CACHE_ENTRIES) {
    MONEY_VALUE_CACHE.set(resultKey, formatted);
  }
  return formatted;
}

function lazyDateTimeFormatter(
  locales?: string | string[],
  options?: Intl.DateTimeFormatOptions,
): () => Intl.DateTimeFormat {
  let formatter: Intl.DateTimeFormat | undefined;
  return () => (formatter ??= new Intl.DateTimeFormat(locales, options));
}

const getLocalDateFormatter = lazyDateTimeFormatter();
const getLocalDateTimeFormatter = lazyDateTimeFormatter(undefined, {
  year: "numeric", month: "numeric", day: "numeric",
  hour: "numeric", minute: "numeric", second: "numeric",
});
const getLocalTimeFormatter = lazyDateTimeFormatter(undefined, {
  hour: "numeric", minute: "numeric", second: "numeric",
});
const getLocalTimeMinuteFormatter = lazyDateTimeFormatter(undefined, {
  hour: "2-digit", minute: "2-digit",
});
const getShortMonthDayFormatter = lazyDateTimeFormatter(undefined, {
  month: "short", day: "numeric",
});
const getSupportDateTimeFormatter = lazyDateTimeFormatter("en-US", {
  month: "short", day: "numeric", hour: "2-digit", minute: "2-digit",
});
const getUsDateFormatter = lazyDateTimeFormatter("en-US");
const getLongEnglishDateFormatter = lazyDateTimeFormatter("en", {
  year: "numeric", month: "long", day: "numeric",
});
const getReviewDateFormatter = lazyDateTimeFormatter("en", { month: "short", year: "numeric" });
const getNotificationTimeFormatter = lazyDateTimeFormatter("en", {
  month: "short", day: "numeric", hour: "numeric", minute: "2-digit",
});

export function formatLocalDate(value: string | Date): string {
  return getLocalDateFormatter().format(new Date(value));
}

export function formatLocalDateTime(value: string | Date): string {
  return getLocalDateTimeFormatter().format(new Date(value));
}

export function formatLocalTime(value: string | Date): string {
  return getLocalTimeFormatter().format(new Date(value));
}

export function formatLocalTimeMinutes(value: string | Date): string {
  return getLocalTimeMinuteFormatter().format(new Date(value));
}

export function formatShortMonthDay(value: string | Date): string {
  return getShortMonthDayFormatter().format(new Date(value));
}

export function formatSupportDateTime(value: string | Date): string {
  return getSupportDateTimeFormatter().format(new Date(value));
}

export function formatUsDate(value: string | Date): string {
  return getUsDateFormatter().format(new Date(value));
}

export function formatLongEnglishDate(value: string | Date): string {
  return getLongEnglishDateFormatter().format(new Date(value));
}

export function formatRelativeLocalDate(base: string, daysAgo: number): string {
  const date = new Date(base);
  date.setDate(date.getDate() - daysAgo);
  return formatLocalDate(date);
}

export function formatReviewDate(value: string | Date): string {
  return getReviewDateFormatter().format(new Date(value));
}

export function formatNotificationTime(value: string | Date): string {
  return getNotificationTimeFormatter().format(new Date(value));
}

export function formatTimeAgo(
  iso: string,
  options?: { nowMs?: number; compactSeconds?: boolean },
): string {
  const nowMs = options?.nowMs ?? Date.now();
  const seconds = Math.max(0, Math.round((nowMs - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return options?.compactSeconds ? `${seconds}s ago` : "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}
