/**
 * Decision Score client-side helpers: types, recommendation bands,
 * Positivus-friendly color tokens. Keep this file dependency-free so
 * components can import without dragging in extra context.
 */

export type Recommendation =
  | "INVEST"
  | "MONITOR"
  | "ENGAGE"
  | "EXIT"
  | "INCOMPLETE";

export type SubScoreKey =
  | "sub_financial"
  | "sub_compliance"
  | "sub_esg"
  | "sub_strategic";

export const SUB_LABELS_FR: Record<SubScoreKey, string> = {
  sub_financial: "Santé financière",
  sub_compliance: "Risque conformité",
  sub_esg: "Maturité ESG",
  sub_strategic: "Levier stratégique",
};

export const SUB_AGENT_BY_KEY: Record<SubScoreKey, string> = {
  sub_financial: "rakib",
  sub_compliance: "hakim",
  sub_esg: "tahir",
  sub_strategic: "strategic",
};

export type DecisionRationale = Partial<Record<SubScoreKey, unknown>>;

export type DecisionComposite = {
  fund_id: string;
  company: string;
  sub_financial: number | null;
  sub_compliance: number | null;
  sub_esg: number | null;
  sub_strategic: number | null;
  rationale: DecisionRationale;
  composite: number | null;
  recommendation: Recommendation;
  partial: boolean;
  computed_at: string;
};

export type DecisionSubScore = {
  run_id: string;
  agent: string;
  sub_score: number;
  rationale: Record<string, unknown>;
  created_at: string;
};

export type DecisionEnvelope = {
  fund_id: string;
  company: string;
  composite: DecisionComposite | null;
  history: DecisionSubScore[];
};

// Recommendation bands match backend scoring.py exactly.
export function bandFor(score: number | null | undefined): Recommendation {
  if (score == null) return "INCOMPLETE";
  if (score >= 72) return "INVEST";
  if (score >= 55) return "MONITOR";
  if (score >= 35) return "ENGAGE";
  return "EXIT";
}

/** Tailwind utility classes for each recommendation, Positivus-tuned. */
export function recommendationClasses(rec: Recommendation): {
  pill: string;
  border: string;
  bg: string;
  ring: string;
} {
  switch (rec) {
    case "INVEST":
      return {
        pill: "bg-accent text-accent-foreground border-foreground",
        border: "border-accent",
        bg: "bg-accent/10",
        ring: "ring-accent/60",
      };
    case "MONITOR":
      return {
        pill: "bg-foreground text-background border-foreground",
        border: "border-foreground/60",
        bg: "bg-foreground/5",
        ring: "ring-foreground/40",
      };
    case "ENGAGE":
      return {
        pill: "bg-[#E2C275] text-foreground border-foreground",
        border: "border-[#E2C275]",
        bg: "bg-[#E2C275]/15",
        ring: "ring-[#E2C275]/60",
      };
    case "EXIT":
      return {
        pill: "bg-destructive text-destructive-foreground border-destructive",
        border: "border-destructive",
        bg: "bg-destructive/10",
        ring: "ring-destructive/40",
      };
    default:
      return {
        pill: "bg-muted text-muted-foreground border-foreground/30",
        border: "border-foreground/20",
        bg: "bg-muted/40",
        ring: "ring-foreground/20",
      };
  }
}

/** Color the sub-bar based on the same band logic. */
export function subScoreClass(score: number | null | undefined): string {
  if (score == null) return "bg-foreground/15";
  if (score >= 72) return "bg-accent";
  if (score >= 55) return "bg-foreground";
  if (score >= 35) return "bg-[#E2C275]";
  return "bg-destructive";
}

export function recommendationLabel(rec: Recommendation): string {
  switch (rec) {
    case "INVEST":
      return "Renforcer";
    case "MONITOR":
      return "Suivre";
    case "ENGAGE":
      return "Engager";
    case "EXIT":
      return "Sortir";
    default:
      return "Données partielles";
  }
}
