import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

export type Locale = "en" | "fr" | "ar";

const LABELS: Record<Locale, { label: string; native: string; dir: "ltr" | "rtl" }> = {
  en: { label: "English", native: "English", dir: "ltr" },
  fr: { label: "French", native: "Français", dir: "ltr" },
  ar: { label: "Arabic", native: "العربية", dir: "rtl" },
};

type Ctx = {
  locale: Locale;
  setLocale: (l: Locale) => void;
  dir: "ltr" | "rtl";
  label: (l: Locale) => string;
  native: (l: Locale) => string;
};

const LocaleCtx = createContext<Ctx | null>(null);

export function LocaleProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>(() => {
    try {
      const stored = localStorage.getItem("wakil.locale") as Locale | null;
      if (stored && LABELS[stored]) return stored;
    } catch {
      /* ignore */
    }
    return "fr";
  });

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = LABELS[locale].dir;
    try {
      localStorage.setItem("wakil.locale", locale);
    } catch {
      /* ignore */
    }
  }, [locale]);

  const value: Ctx = {
    locale,
    setLocale: setLocaleState,
    dir: LABELS[locale].dir,
    label: (l) => LABELS[l].label,
    native: (l) => LABELS[l].native,
  };
  return <LocaleCtx.Provider value={value}>{children}</LocaleCtx.Provider>;
}

export function useLocale() {
  const ctx = useContext(LocaleCtx);
  if (!ctx) throw new Error("useLocale must be used inside LocaleProvider");
  return ctx;
}
