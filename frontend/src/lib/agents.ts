import {
  ShieldCheck,
  Activity,
  Leaf,
  DoorOpen,
  Radar,
  Inbox,
  ScrollText,
  LayoutDashboard,
  type LucideIcon,
} from "lucide-react";

export type AgentId = "hakim" | "rakib" | "tahir" | "khariq";

export type Agent = {
  id: AgentId;
  name: string;
  role: string;
  tagline: string;
  description: string;
  pressure: string;
  inputs: string[];
  outputs: string[];
  icon: LucideIcon;
  accent: string;
  hue: string;
};

export const AGENTS: Agent[] = [
  {
    id: "hakim",
    name: "Hakim",
    role: "Compliance",
    tagline: "Beneficial owners, PEP screening, CTAF declarations.",
    description:
      "Reads registration certificates, walks the holding chain, screens every person and entity against international sanctions and PEP lists, pre-drafts CTAF suspicious-activity reports.",
    pressure:
      "January 2026 CMF regulation. Every fund must operationalise AML/CTF/CFP now.",
    inputs: ["Registration certs", "Shareholder pacts", "Board minutes", "Transaction logs", "CMF circular"],
    outputs: ["Beneficial-owner graphs", "KYC files", "Sanctions screening", "Draft CTAF SARs", "Risk scores"],
    icon: ShieldCheck,
    accent: "text-sky",
    hue: "from-sky-500/20 to-sky-500/0",
  },
  {
    id: "rakib",
    name: "Rakib",
    role: "Monitoring",
    tagline: "KPI tracking, distress scoring, advisory letters.",
    description:
      "Pulls trial balance + FEC exports, normalises across charts of accounts, computes a composite distress score weighing cash, working capital, margin compression, and deadline risk.",
    pressure:
      "15+ portfolio companies per IM. Quarterly Excel refreshes catch problems months too late.",
    inputs: ["Trial balance", "FEC exports", "Business plans", "Peer financials", "APII filings"],
    outputs: ["KPI cards", "Distress scores", "Watch-lists", "Advisory letters", "Valuation memos"],
    icon: Activity,
    accent: "text-clay",
    hue: "from-orange-500/20 to-orange-500/0",
  },
  {
    id: "tahir",
    name: "Tahir",
    role: "ESG & Impact",
    tagline: "UN Global Compact scoring, DFI-ready narratives.",
    description:
      "Builds an ESG profile across the ten UN Global Compact principles. Pulls signals from self-reports, public data, news monitoring, operational metrics. Auto-generates ESG sections of LP reports.",
    pressure:
      "International LPs and DFIs gate capital on demonstrable ESG. ATIC joined UN Global Compact.",
    inputs: ["Activity descriptions", "Revenue mix", "Labour records", "Compliance filings", "News feeds"],
    outputs: ["ESG scorecards", "Drift alerts", "Trajectory charts", "Impact narratives", "DFI sections"],
    icon: Leaf,
    accent: "text-olive",
    hue: "from-emerald-500/20 to-emerald-500/0",
  },
  {
    id: "khariq",
    name: "Khariq",
    role: "Exit",
    tagline: "Exit-readiness, acquirer matching, teasers.",
    description:
      "Scores every portfolio company for exit-readiness, matches against a strategic and financial acquirer book, computes the indicative waterfall, and pre-drafts the exit teaser for the IC.",
    pressure:
      "Exit liquidity is the chronic gap in Tunisian PE. Holding periods drift, IC decisions wait on hand-built memos.",
    inputs: ["Portfolio financials", "Holding-period clock", "Acquirer book", "Exit policy", "Comparable multiples"],
    outputs: ["Exit-readiness scores", "Acquirer shortlists", "Waterfall projections", "Exit teasers", "IC notes"],
    icon: DoorOpen,
    accent: "text-gold",
    hue: "from-amber-500/20 to-amber-500/0",
  },
];

export const AGENT_MAP: Record<AgentId, Agent> = Object.fromEntries(
  AGENTS.map((a) => [a.id, a]),
) as Record<AgentId, Agent>;

export type NavItem = {
  id: string;
  /** Fallback label (FR). Use `labelKey` + `t()` to localise. */
  label: string;
  /** i18n string key (resolved via `lib/i18n`). */
  labelKey: string;
  to: string;
  icon: LucideIcon;
  section: "overview" | "agents" | "shared";
};

export const NAV: NavItem[] = [
  { id: "portfolio", label: "Portefeuille", labelKey: "nav.portfolio", to: "/app", icon: LayoutDashboard, section: "overview" },
  { id: "inbox", label: "Documents", labelKey: "nav.inbox", to: "/app/inbox", icon: Inbox, section: "shared" },
  { id: "lighthouse", label: "Lighthouse", labelKey: "nav.lighthouse", to: "/app/lighthouse", icon: Radar, section: "shared" },
  { id: "audit", label: "Audit", labelKey: "nav.audit", to: "/app/audit", icon: ScrollText, section: "shared" },
  { id: "rakib", label: "Rakib — Suivi", labelKey: "nav.rakib", to: "/app/rakib", icon: Activity, section: "agents" },
  { id: "hakim", label: "Hakim — Conformité", labelKey: "nav.hakim", to: "/app/hakim", icon: ShieldCheck, section: "agents" },
  { id: "tahir", label: "Tahir — ESG", labelKey: "nav.tahir", to: "/app/tahir", icon: Leaf, section: "agents" },
  { id: "khariq", label: "Khariq — Sortie", labelKey: "nav.khariq", to: "/app/khariq", icon: DoorOpen, section: "agents" },
];
