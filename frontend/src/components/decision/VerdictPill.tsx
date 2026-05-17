/**
 * Recommendation pill — Positivus-styled chip with thick black border,
 * uppercase tracker, and a tone-driven background.
 * Reusable in the Decision Score card, portfolio table, compare page.
 */
import { cn } from "@/lib/utils";
import {
  type Recommendation,
  recommendationClasses,
  recommendationLabel,
} from "@/lib/decision";
import { useT } from "@/lib/i18n";

export function VerdictPill({
  recommendation,
  size = "md",
  className,
  showCode = true,
}: {
  recommendation: Recommendation;
  size?: "sm" | "md" | "lg";
  className?: string;
  /** Show the English code (INVEST/MONITOR/ENGAGE/EXIT) alongside the label. */
  showCode?: boolean;
}) {
  const t = useT();
  const classes = recommendationClasses(recommendation);
  const sizeClass =
    size === "sm"
      ? "h-6 px-2 text-[10px]"
      : size === "lg"
      ? "h-9 px-4 text-sm"
      : "h-7 px-3 text-[11px]";
  // Use the i18n key when it exists, otherwise fall back to the FR helper.
  const i18nKey = `decision.recommend.${recommendation}`;
  const translated = t(i18nKey);
  const label = translated === i18nKey ? recommendationLabel(recommendation) : translated;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 rounded-full border-2 font-bold uppercase tracking-[0.08em]",
        sizeClass,
        classes.pill,
        className,
      )}
    >
      {showCode && <span>{recommendation}</span>}
      {showCode && <span className="opacity-40">·</span>}
      <span className="capitalize tracking-normal">{label}</span>
    </span>
  );
}
