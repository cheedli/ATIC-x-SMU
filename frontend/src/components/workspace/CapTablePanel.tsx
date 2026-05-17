/**
 * Cap table + ownership snapshot for a portfolio company.
 *
 * Mock-but-plausible: deterministic shareholder split seeded by company
 * name. The promoter (CEO) comes from `detail.raw["Promoteur"]` when
 * available so the cap table aligns with the contacts panel. Standard
 * Tunisian PE structure: promoter majority, fund minority, family/co-
 * founders, ESOP, occasional DFI/strategic. Tag-along/drag-along flags
 * come from the same seed.
 */
import { useMemo } from "react";
import { PieChart, Shield, AlertCircle } from "lucide-react";
import type { CompanyDetail } from "@/lib/api";
import { cn } from "@/lib/utils";

type Shareholder = {
  name: string;
  role: string;
  pct: number;
  voting_pct: number;
  type: "promoter" | "fund" | "cofounder" | "esop" | "dfi" | "family" | "strategic";
};

type Tone = "promoter" | "fund" | "cofounder" | "esop" | "dfi" | "family";

const TYPE_META: Record<
  Shareholder["type"],
  { label: string; tone: Tone }
> = {
  promoter: { label: "Promoteur", tone: "promoter" },
  fund: { label: "Wakil / Zitouna", tone: "fund" },
  cofounder: { label: "Co-fondateur", tone: "cofounder" },
  esop: { label: "ESOP", tone: "esop" },
  dfi: { label: "DFI", tone: "dfi" },
  family: { label: "Famille", tone: "family" },
  strategic: { label: "Stratégique", tone: "dfi" },
};

// Distinct named hex per shareholder type so the stacked bar reads as 6
// real categories instead of "shades of grey". Borrowed from Positivus's
// secondary palette: lime for the fund (accent), peach for promoter,
// sky/lavender for co-investors, sand for ESOP, slate for free float.
const TONE_HEX: Record<Tone, string> = {
  promoter: "#FFB7A0",  // peach
  fund: "#B9FF66",      // lime (accent)
  dfi: "#7BD0F7",       // sky
  cofounder: "#C8A8FF", // lavender
  esop: "#FFE08A",      // sand
  family: "#A9B4C2",    // slate
};

const FAMILY_NAMES = [
  "Trabelsi", "Ben Salah", "Khelil", "Hammami", "Belhadj", "Ben Romdhane",
];

function hashStr(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

function pick<T>(list: T[], seed: number): T {
  return list[seed % list.length];
}

function buildCapTable(
  companyName: string,
  detail: CompanyDetail | null,
): {
  shareholders: Shareholder[];
  drag_along: boolean;
  tag_along: boolean;
  preemption: boolean;
  capital_kdt: number;
  last_round_year: number;
  liquidation_pref: string;
} {
  const seed = hashStr(companyName);
  const promoter =
    (detail?.raw?.["Promoteur"] as string | undefined)?.trim() ||
    "Promoteur fondateur";

  const has_dfi = seed % 3 === 0;
  const has_family = seed % 2 === 0;

  // Raw weights — proportions, not percentages. We normalise to exactly 100%
  // at the end, so these can be any plausible relative magnitudes.
  type Slot = {
    name: string;
    role: string;
    type: Shareholder["type"];
    weight: number;
    extra_voting?: number;
  };

  const slots: Slot[] = [
    {
      name: promoter,
      role: "PDG",
      type: "promoter",
      weight: 38 + (seed % 20), // 38–57
      extra_voting: 3, // double-voting shares
    },
    {
      name: "Zitouna Capital",
      role: "Investisseur lead",
      type: "fund",
      weight: 18 + ((seed >> 3) % 14), // 18–31
    },
    {
      name: `${pick(["Mehdi", "Sami", "Hatem", "Karim"], seed >> 11)} ${pick(FAMILY_NAMES, seed >> 13)}`,
      role: "Co-fondateur",
      type: "cofounder",
      weight: 6 + ((seed >> 5) % 8), // 6–13
    },
    {
      name: "Plan ESOP",
      role: "Management & talents",
      type: "esop",
      weight: 4 + ((seed >> 7) % 5), // 4–8
    },
  ];

  if (has_dfi) {
    slots.push({
      name: pick(["BERD · EBRD", "Proparco", "FMO", "SFI · IFC"], seed >> 9),
      role: "Co-investisseur DFI",
      type: "dfi",
      weight: 8 + ((seed >> 4) % 6),
    });
  }
  if (has_family) {
    slots.push({
      name: `Famille ${pick(FAMILY_NAMES, seed >> 17)}`,
      role: "Actionnaire historique",
      type: "family",
      weight: 4 + ((seed >> 6) % 4),
    });
  }
  // Free float — small residual seed so it usually shows up.
  slots.push({
    name: "Autres minoritaires",
    role: "Free float",
    type: "family",
    weight: 2 + ((seed >> 19) % 4),
  });

  // Normalise weights to integer percentages summing to exactly 100.
  const totalWeight = slots.reduce((s, x) => s + x.weight, 0);
  const floats = slots.map((s) => (s.weight / totalWeight) * 100);
  const floors = floats.map((f) => Math.floor(f));
  let leftover = 100 - floors.reduce((s, x) => s + x, 0);
  // Distribute the leftover percentage points to the slots with the largest
  // fractional remainders (largest-remainder method).
  const order = floats
    .map((f, i) => ({ i, frac: f - Math.floor(f) }))
    .sort((a, b) => b.frac - a.frac);
  const pcts = [...floors];
  for (const { i } of order) {
    if (leftover <= 0) break;
    pcts[i] += 1;
    leftover -= 1;
  }

  const shareholders: Shareholder[] = slots.map((s, i) => ({
    name: s.name,
    role: s.role,
    type: s.type,
    pct: pcts[i],
    voting_pct: Math.min(pcts[i] + (s.extra_voting || 0), 100),
  }));

  return {
    shareholders,
    drag_along: seed % 2 === 0,
    tag_along: true, // standard PE protection — always on
    preemption: seed % 4 !== 0,
    capital_kdt: 250 + (seed % 1500),
    last_round_year: 2022 + (seed % 4),
    liquidation_pref: pick(["1x non-participating", "1x participating", "1.5x non-participating"], seed >> 8),
  };
}

export function CapTablePanel({
  companyName,
  detail,
}: {
  companyName: string;
  detail: CompanyDetail | null;
}) {
  const data = useMemo(
    () => buildCapTable(companyName, detail),
    [companyName, detail],
  );

  return (
    <section className="rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_4px_0_0_var(--color-foreground)] overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-foreground bg-muted px-5 py-3">
        <div className="flex items-center gap-2">
          <PieChart className="h-4 w-4" />
          <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em]">
            Cap table & gouvernance
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2 font-mono text-[10px] text-foreground/60">
          <span className="rounded-full border-2 border-foreground/15 bg-background px-2 py-0.5">
            Capital · {data.capital_kdt.toLocaleString("fr-FR")} KTND
          </span>
          <span className="rounded-full border-2 border-foreground/15 bg-background px-2 py-0.5">
            Dernier tour · {data.last_round_year}
          </span>
        </div>
      </div>

      {/* Horizontal stacked bar — full breakdown of ownership */}
      <div className="px-5 pt-4">
        <div className="flex h-3 overflow-hidden rounded-full border-2 border-foreground">
          {data.shareholders.map((s, i) => (
            <div
              key={`${s.name}-${i}`}
              className="h-full border-r-2 border-foreground last:border-r-0"
              style={{
                width: `${s.pct}%`,
                backgroundColor: TONE_HEX[TYPE_META[s.type].tone],
              }}
              title={`${s.name} · ${s.pct.toFixed(0)}%`}
            />
          ))}
        </div>
      </div>

      {/* Shareholder list */}
      <ul className="divide-y-2 divide-foreground/10 px-5 py-3">
        {data.shareholders.map((s, i) => {
          const meta = TYPE_META[s.type];
          const tone = meta.tone;
          return (
            <li
              key={`${s.name}-${i}`}
              className="flex items-center gap-3 py-2.5"
            >
              <span
                className="h-3 w-3 shrink-0 rounded-sm border-2 border-foreground"
                style={{ backgroundColor: TONE_HEX[tone] }}
              />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                  <span className="truncate text-sm font-semibold leading-tight">
                    {s.name}
                  </span>
                  <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-foreground/50">
                    {meta?.label || s.role}
                  </span>
                </div>
                <div className="mt-0.5 font-mono text-[10px] text-foreground/60">
                  {s.role}
                  {s.voting_pct !== s.pct && (
                    <span className="ml-2 text-foreground/45">
                      · {s.voting_pct.toFixed(0)}% des droits de vote
                    </span>
                  )}
                </div>
              </div>
              <div className="shrink-0 text-right">
                <div className="font-display text-base font-semibold tabular-nums leading-none">
                  {s.pct.toFixed(0)}%
                </div>
                <div className="mt-0.5 font-mono text-[9px] uppercase tracking-wider text-foreground/50">
                  économique
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Protections / pact clauses */}
      <div className="grid grid-cols-2 gap-px border-t-2 border-foreground/10 bg-foreground/10 sm:grid-cols-4">
        <ClauseChip
          label="Drag-along"
          active={data.drag_along}
          icon={<Shield className="h-3 w-3" />}
        />
        <ClauseChip
          label="Tag-along"
          active={data.tag_along}
          icon={<Shield className="h-3 w-3" />}
        />
        <ClauseChip
          label="Préemption"
          active={data.preemption}
          icon={<Shield className="h-3 w-3" />}
        />
        <div className="bg-card px-3 py-2.5">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-wider text-foreground/50">
            <AlertCircle className="h-3 w-3" /> Liq. pref.
          </div>
          <div className="mt-0.5 font-mono text-[10px] text-foreground/80">
            {data.liquidation_pref}
          </div>
        </div>
      </div>
    </section>
  );
}

function ClauseChip({
  label,
  active,
  icon,
}: {
  label: string;
  active: boolean;
  icon: React.ReactNode;
}) {
  return (
    <div className="bg-card px-3 py-2.5">
      <div
        className={cn(
          "flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase tracking-wider",
          active ? "text-foreground" : "text-foreground/40",
        )}
      >
        {icon} {label}
      </div>
      <div
        className={cn(
          "mt-0.5 font-mono text-[10px]",
          active ? "text-foreground/80" : "text-foreground/40",
        )}
      >
        {active ? "Activée" : "Non incluse"}
      </div>
    </div>
  );
}
