import { Globe } from "lucide-react";
import { useLocale, type Locale } from "@/contexts/LocaleContext";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({
  compact = false,
  tone = "light",
}: {
  compact?: boolean;
  /** "dark" renders on the dark sidebar (cream-on-near-black). */
  tone?: "light" | "dark";
}) {
  const { locale, setLocale } = useLocale();
  const opts: { code: Locale; label: string }[] = [
    { code: "fr", label: "FR" },
    { code: "ar", label: "ع" },
    { code: "en", label: "EN" },
  ];

  const wrapClass =
    tone === "dark"
      ? "border-background/20 bg-background/5"
      : "border-border bg-card";

  const buttonClass = (active: boolean) =>
    cn(
      "px-2 py-1 text-[11px] font-mono font-semibold rounded transition-colors",
      tone === "dark"
        ? active
          ? "bg-accent text-foreground"
          : "text-background/65 hover:text-background"
        : active
          ? "bg-foreground text-background"
          : "text-muted-foreground hover:text-foreground",
    );

  if (compact) {
    return (
      <div
        className={cn(
          "inline-flex items-center gap-0.5 rounded-md border p-0.5",
          wrapClass,
        )}
      >
        {opts.map((o) => (
          <button
            key={o.code}
            onClick={() => setLocale(o.code)}
            className={buttonClass(locale === o.code)}
          >
            {o.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "inline-flex items-center gap-2 rounded-md border px-2 py-1",
        wrapClass,
      )}
    >
      <Globe
        className={cn(
          "h-3.5 w-3.5",
          tone === "dark" ? "text-background/60" : "text-muted-foreground",
        )}
      />
      {opts.map((o) => (
        <button
          key={o.code}
          onClick={() => setLocale(o.code)}
          className={buttonClass(locale === o.code)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
