/**
 * Tiny i18n helper.
 *
 * - `t(key, vars?)` reads from `strings/{locale}.json`, falling back to fr.
 * - `useT()` is a React hook that respects the current LocaleContext.
 *
 * Keys are flat (e.g. "decision.recommend.INVEST"). Missing keys log a
 * warning in dev and return the key itself.
 */
import { useMemo } from "react";
import fr from "./strings/fr.json";
import en from "./strings/en.json";
import ar from "./strings/ar.json";
import { useLocale, type Locale } from "@/contexts/LocaleContext";

type Strings = Record<string, string>;

const BUNDLES: Record<Locale, Strings> = {
  fr: fr as Strings,
  en: en as Strings,
  ar: ar as Strings,
};

function interpolate(s: string, vars?: Record<string, string | number>): string {
  if (!vars) return s;
  return s.replace(/\{(\w+)\}/g, (_, k) =>
    vars[k] != null ? String(vars[k]) : `{${k}}`,
  );
}

export function tForLocale(
  locale: Locale,
  key: string,
  vars?: Record<string, string | number>,
): string {
  const bundle = BUNDLES[locale] || BUNDLES.fr;
  const fallback = BUNDLES.fr;
  const hit = bundle[key] ?? fallback[key];
  if (hit == null) {
    if (typeof console !== "undefined") {
      console.warn(`[i18n] missing key: ${key}`);
    }
    return key;
  }
  return interpolate(hit, vars);
}

export function useT() {
  const { locale } = useLocale();
  return useMemo(
    () =>
      (key: string, vars?: Record<string, string | number>) =>
        tForLocale(locale, key, vars),
    [locale],
  );
}
