/**
 * Wakil API client.
 *
 * All endpoints are proxied through `/api/*` by Vite (see vite.config.ts).
 * Functions throw on non-2xx; callers handle errors explicitly.
 */

const BASE = "/api";

export type CompanyStatus = "healthy" | "watch" | "stress";

export type PortfolioCompany = {
  id: string;
  name: string;
  promoter: string;
  cadre: string;
  fonds: string;
  sector: string;
  activity_status: string;
  status: CompanyStatus;
  last_revenue_kdt: number | null;
  last_revenue_year: number | null;
  apii_status: string;
};

export type CompanyDetail = {
  name: string;
  metrics: {
    revenue: Record<string, number>;
    ebitda: Record<string, number>;
    net_income: Record<string, number>;
  };
  activity_status: string;
  apii_status: string;
  key_facts: string;
  attention_points: string;
  raw: Record<string, unknown>;
};

export type Deliverable = {
  id: string;
  filename: string;
  agent: string;
  type: string;
  size_bytes: number;
  created_at: string;
  url: string;
  fmt: string;
  status: string;
  signed_at?: string | null;
};

export type UploadedFile = {
  filename: string;
  size_bytes: number;
  uploaded_at: string;
  ext: string;
};

export type AuditEvent = {
  kind: string;
  run_id?: string;
  agent?: string;
  company?: string;
  trigger?: string;
  tool?: string;
  input?: Record<string, unknown>;
  result?: string;
  ok?: boolean;
  ms?: number;
  ts: string;
};

export type AuditStep = {
  tool: string;
  input?: Record<string, unknown>;
  result?: string;
  ok: boolean;
  ms?: number;
  ts: string;
};

export type AuditRun = {
  id: string;
  agent?: string;
  company?: string;
  trigger?: string;
  started_at: string;
  finished_at?: string | null;
  deliverable?: { filename?: string } | null;
  status: "running" | "done" | "error" | "max_iterations";
  steps: AuditStep[];
};

/** Severity-ranked finding shared across all agents' dashboards. */
export type DashboardFinding = {
  severity: "critical" | "high" | "medium" | "low";
  title: string;
  detail: string;
  metric?: string;
};

/** Urgency-grouped recommendation shared across all agents' dashboards. */
export type DashboardRecommendation = {
  urgency: "immediate" | "30_days" | "quarterly" | "next_ic";
  title: string;
  rationale?: string;
};

export type RakibDashboard = {
  ok?: boolean;
  company: string;
  headline: string;
  verdict: "SAINE" | "VIGILANCE" | "ÉLEVÉE" | "ALARMANTE" | string;
  distress_score: number;
  interpretation?: string | null;
  metric_tags: { revenue?: string; ebitda?: string; net_income?: string };
  trend: {
    revenue: Array<{ year: number; value: number | null }>;
    ebitda: Array<{ year: number; value: number | null }>;
    net_income: Array<{ year: number; value: number | null }>;
    unit?: string;
  };
  components: Array<{
    key: string;
    label: string;
    weight: number;
    value?: number | null;
    value_pct?: number | null;
  }>;
  growth_rates: Array<{ label: string; value_pct: number }>;
  findings: DashboardFinding[];
  recommendations: DashboardRecommendation[];
  context: {
    promoter?: string | null;
    fund?: string | null;
    cadre?: string | null;
    activity_status?: string | null;
    apii_status?: string | null;
    duree_investissement?: string | null;
  };
};

/** Node in Hakim's UBO tree. Recursive: each node may have children. */
export type UBONode = {
  id: string;
  name: string;
  kind: "company" | "natural" | "legal" | "fund" | "holding" | string;
  ownership_pct?: number | null;
  jurisdiction?: string | null;
  status: "company" | "clear" | "hit" | "offshore" | string;
  children?: UBONode[];
};

export type HakimDashboard = {
  ok?: boolean;
  company: string;
  headline: string;
  verdict: "CLAIR" | "VIGILANCE" | "ÉLEVÉE" | "CRITIQUE" | string;
  composite_risk: number;
  ubo_tree: UBONode;
  ubo_count: number;
  risk_drivers: Array<{
    key: string;
    label: string;
    weight: number;
    value?: number | null;
    value_pct?: number | null;
  }>;
  screening: {
    rows: Array<{
      name: string;
      ownership_pct?: number | null;
      list: string | null;
      matched_name: string | null;
      match_score: number | null;
      reason: string | null;
      status: "clear" | "hit";
    }>;
    lists_checked: string[];
    clear: boolean;
  };
  apii: {
    source?: string | null;
    fields: Record<string, string | null>;
    flags: string[];
  };
  findings: DashboardFinding[];
  recommendations: DashboardRecommendation[];
};

/** Point on Tahir's UN Global Compact radar. */
export type TahirRadarPoint = {
  id: number;
  key: string;
  label: string;
  title: string;
  group: "Human Rights" | "Labour" | "Environment" | "Anti-corruption" | string;
  score: number;
};

export type TahirDashboard = {
  ok?: boolean;
  company: string;
  headline: string;
  verdict: "DFI-READY" | "ENGAGE" | "SOUS SURVEILLANCE" | "EXCLUSION" | string;
  composite_score: number;
  dfi_ready: boolean;
  rating_used?: string | null;
  radar: TahirRadarPoint[];
  pillars: Array<{
    group: string;
    score: number;
    count: number;
    weakest_key: string | null;
  }>;
  signals: {
    sector?: string;
    cadre?: string;
    promoter?: string;
    employees?: string;
    export_status?: string;
    analyst_rating?: string;
    apii_status?: string;
    duree_investissement?: string;
  };
  certifications: string[];
  findings: DashboardFinding[];
  recommendations: DashboardRecommendation[];
};

export type KhariqDashboard = {
  ok?: boolean;
  company: string;
  headline: string;
  verdict: "EXIT-READY" | "PREPARE-FOR-EXIT" | "HOLD" | "NOT-READY" | string;
  readiness_score: number;
  readiness_verdict?: string | null;
  components: Array<{
    key: string;
    label: string;
    weight: number;
    value?: string | null;
    value_pct?: number | null;
  }>;
  target_price_meur: number;
  moic: number | null;
  irr_approx_pct: number | null;
  years_held: number | null;
  invested_meur: number | null;
  proceeds_to_fund_meur: number | null;
  fund_stake_pct: number | null;
  waterfall: Array<{
    key: string;
    label: string;
    value_meur: number;
    tone: "muted" | "foreground" | "warning" | "accent" | string;
  }>;
  waterfall_totals: {
    lp_total: number;
    gp_total: number;
  };
  assumptions: {
    preferred_return_pct?: number;
    carry_pct?: number;
    structure?: string;
  };
  acquirers: Array<{
    id?: string;
    name?: string;
    type?: string;
    geography?: string;
    ticket_range_meur?: [number, number];
    rationale?: string;
  }>;
  context: {
    promoter?: string | null;
    fund?: string | null;
    cadre?: string | null;
    date_mep?: string | null;
    duree_investissement?: string | null;
  };
  findings: DashboardFinding[];
  recommendations: DashboardRecommendation[];
};

/** Discriminated by `agent` on the AgentResult envelope. */
export type AgentDashboard =
  | RakibDashboard
  | HakimDashboard
  | TahirDashboard
  | KhariqDashboard;

export type AgentResult = {
  run_id: string;
  agent: string;
  company: string;
  markdown: string;
  deliverable: string | null;
  created_at: string;
  /** Present when the agent called emit_dashboard at the end of its run. */
  dashboard?: AgentDashboard | null;
};

export type Health = {
  status: string;
  service: string;
  version: string;
  anthropic_key: boolean;
  rag: Record<string, number>;
};

export type FundEntry = {
  id: string;
  name: string;
  label?: string;
  portfolio_size?: number;
  tagline?: string;
  currency?: string;
  country?: string;
  tier?: string;
};

export type FundsResponse = {
  default: string;
  funds: FundEntry[];
};

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return (await res.json()) as T;
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(`${BASE}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) throw new Error(`POST ${path} → ${res.status}`);
  return (await res.json()) as T;
}

// ── Health / overview ────────────────────────────────────────────────────────

export const getHealth = () => get<Health>("/health");

// ── Portfolio ────────────────────────────────────────────────────────────────

export const getPortfolio = (status?: CompanyStatus, fundId: string = "zitouna") => {
  if (fundId && fundId !== "zitouna") {
    return get<PortfolioCompany[]>(
      `/funds/${encodeURIComponent(fundId)}/portfolio${status ? `?status=${status}` : ""}`,
    );
  }
  return get<PortfolioCompany[]>(`/portfolio/${status ? `?status=${status}` : ""}`);
};

export const getCompany = (name: string, fundId: string = "zitouna") => {
  if (fundId && fundId !== "zitouna") {
    return get<CompanyDetail>(
      `/funds/${encodeURIComponent(fundId)}/portfolio/${encodeURIComponent(name)}`,
    );
  }
  return get<CompanyDetail>(`/portfolio/${encodeURIComponent(name)}`);
};

// ── Persisted agent results ────────────────────────────────────────────────

export async function getAgentResult(
  agent: string,
  company: string,
): Promise<AgentResult | null> {
  // GET /results/{agent}/{company} returns the row or null
  const res = await fetch(
    `${BASE}/results/${encodeURIComponent(agent)}/${encodeURIComponent(company)}`,
  );
  if (!res.ok) throw new Error(`GET /results → ${res.status}`);
  const body = await res.json();
  return body as AgentResult | null;
}

// ── Inbox / documents ────────────────────────────────────────────────────────

export const getInbox = () => get<Deliverable[]>("/inbox");

// ── Funds ────────────────────────────────────────────────────────────────────

export const listFunds = () => get<FundsResponse>("/funds");

// ── Decision Score ──────────────────────────────────────────────────────────

import type {
  DecisionEnvelope,
  DecisionComposite,
} from "./decision";

export const getDecision = (fundId: string, company: string) =>
  get<DecisionEnvelope>(
    `/funds/${encodeURIComponent(fundId)}/decision/${encodeURIComponent(company)}`,
  );

export const recomputeDecision = (fundId: string, company: string) =>
  post<{ composite: DecisionComposite }>(
    `/funds/${encodeURIComponent(fundId)}/decision/${encodeURIComponent(company)}/recompute`,
  );

export const listDecisions = (fundId: string) =>
  get<{ fund_id: string; items: DecisionComposite[] }>(
    `/funds/${encodeURIComponent(fundId)}/decisions`,
  );

// ── Ask Wakil ───────────────────────────────────────────────────────────────

export type AskWakilEvent =
  | { kind: "thinking"; text: string }
  | { kind: "answer"; markdown: string }
  | { kind: "action"; type: "navigate"; route: string }
  | { kind: "action"; type: "run_agent"; agent: string; company: string; fund_id: string }
  | { kind: "action"; type: "filter_portfolio"; criteria: Record<string, unknown> }
  | { kind: "action"; type: "compare"; companies: string[] }
  | { kind: "done" };

export type AskWakilRequest = {
  query: string;
  fund_id?: string;
  current_route?: string;
  current_company?: string;
  available_routes?: string[];
};

/**
 * Stream Ask-Wakil responses. Resolves the SSE EventSource lifecycle
 * through `fetch` + ReadableStream so the request can be POSTed with a body
 * (EventSource doesn't support POST).
 */
export async function askWakilStream(
  body: AskWakilRequest,
  onEvent: (ev: AskWakilEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const res = await fetch(`${BASE}/ask-wakil`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!res.ok || !res.body) {
    throw new Error(`POST /ask-wakil → ${res.status}`);
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder("utf-8");
  let buffer = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let idx: number;
    while ((idx = buffer.indexOf("\n\n")) !== -1) {
      const chunk = buffer.slice(0, idx);
      buffer = buffer.slice(idx + 2);
      const line = chunk.split("\n").find((l) => l.startsWith("data:"));
      if (!line) continue;
      const raw = line.replace(/^data:\s*/, "").trim();
      if (!raw) continue;
      try {
        const parsed = JSON.parse(raw) as AskWakilEvent;
        onEvent(parsed);
        if ((parsed as { kind?: string }).kind === "done") {
          return;
        }
      } catch {
        // skip malformed line
      }
    }
  }
}

// ── Replay ──────────────────────────────────────────────────────────────────

export type ReplayItem =
  | { kind: "thinking"; id: string; text: string; ts?: string }
  | {
      kind: "tool";
      id: string;
      name: string;
      input: Record<string, unknown>;
      status: "ok" | "fail";
      ms: number;
      result?: string;
      rawResult?: Record<string, unknown> | null;
      ts?: string;
    };

export type ReplayEnvelope = {
  run: {
    id: string;
    agent: string;
    company: string;
    fund_id: string;
    started_at?: string;
    finished_at?: string;
    deliverable?: { filename?: string } | null;
    status?: string;
  };
  items: ReplayItem[];
};

export const getReplay = (runId: string) =>
  get<ReplayEnvelope>(`/replay/${encodeURIComponent(runId)}`);

export const getLatestReplay = (agent: string, company: string) =>
  get<ReplayEnvelope>(
    `/replay/latest/${encodeURIComponent(agent)}/${encodeURIComponent(company)}`,
  );

// ── Peer benchmarking ───────────────────────────────────────────────────────

export type PeerMetric = {
  key: string;
  label: string;
  your: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
  higher_is_better: boolean;
  format: "int" | "mdt" | "score" | "pct" | string;
};

export type PeerEnvelope = {
  fund_id: string;
  peer_count: number;
  metrics: PeerMetric[];
  disclosure: string;
};

export const getPeerBench = (fundId: string) =>
  get<PeerEnvelope>(`/funds/${encodeURIComponent(fundId)}/peers`);

// ── Weekly briefing ─────────────────────────────────────────────────────────

export type WeeklyBriefing = {
  fund_id: string;
  markdown: string;
  runs_this_week: number;
  alerts: Array<{ company: string; composite: number | null; recommendation: string }>;
  wins: Array<{ company: string; composite: number | null; recommendation: string }>;
};

export const getWeeklyBriefing = (fundId: string) =>
  get<WeeklyBriefing>(`/funds/${encodeURIComponent(fundId)}/briefing/weekly`);

// ── Activity ticker ─────────────────────────────────────────────────────────

export type ActivityItemEntry = {
  id: number;
  label: string;
  detail: string;
  agent: string;
  ts: string;
};

export const getRecentActivity = (fundId: string = "zitouna", limit: number = 10) =>
  get<{ fund_id: string; items: ActivityItemEntry[] }>(
    `/activity/recent?fund_id=${encodeURIComponent(fundId)}&limit=${limit}`,
  );

// ── Reports + LP pack ──────────────────────────────────────────────────────

export const generateAticReport = () =>
  get<{
    ok: boolean;
    filename: string;
    url: string;
    size_bytes: number;
  }>("/reports/atic-q1-2026");

export const buildLpPack = (filenames: string[]) =>
  post<{
    ok: boolean;
    filename?: string;
    url?: string;
    size_bytes?: number;
    merged_count?: number;
    skipped?: string[];
    error?: string;
  }>("/lp-pack", { filenames });

export const signInboxItem = (filename: string) =>
  post<{ filename: string; signed_at: string | null }>(
    `/inbox/${encodeURIComponent(filename)}/sign`,
  );

export const unsignInboxItem = (filename: string) =>
  post<{ filename: string; signed_at: string | null }>(
    `/inbox/${encodeURIComponent(filename)}/unsign`,
  );

/** Absolute download URL for a deliverable filename. */
export const downloadUrl = (filename: string) =>
  `${BASE}/files/${encodeURIComponent(filename)}`;

export const getCompanyFiles = (company: string) =>
  get<UploadedFile[]>(`/companies/${encodeURIComponent(company)}/files`);

export async function uploadCompanyFile(
  company: string,
  file: File,
): Promise<{ ok: boolean; filename: string; size_bytes: number }> {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(
    `${BASE}/companies/${encodeURIComponent(company)}/upload`,
    { method: "POST", body: form },
  );
  if (!res.ok) throw new Error(`Upload failed: ${res.status}`);
  return await res.json();
}

// ── Audit / runs ─────────────────────────────────────────────────────────────

export const getAudit = (agent?: string, limit = 200) =>
  get<AuditEvent[]>(`/audit${agent ? `?agent=${agent}&limit=${limit}` : `?limit=${limit}`}`);

export const getAuditRuns = (agent?: string, limit = 50) =>
  get<AuditRun[]>(
    `/audit/runs${agent ? `?agent=${agent}&limit=${limit}` : `?limit=${limit}`}`,
  );

// ── Lighthouse ───────────────────────────────────────────────────────────────

export const getLighthouse = () => get<Record<string, unknown>>("/lighthouse");

// ── Stress test ──────────────────────────────────────────────────────────────

export type StressInput = {
  fx_pct: number;
  rate_bps: number;
  energy_pct: number;
  sector_pct: number;
};

export const runStress = (input: StressInput) =>
  post<Record<string, unknown>>("/stress", input);

// ── Demo company onboarding ──────────────────────────────────────────────────

export type DemoCompany = {
  id: string;
  name: string;
  fund_id: string;
  tagline: string;
  active: boolean;
};

export const listDemoCompanies = () =>
  get<DemoCompany[]>("/companies/demo");

export const onboardDemoCompany = (companyId: string) =>
  post<{ ok: boolean; id?: string; name?: string; active?: boolean; error?: string }>(
    "/companies/onboard-demo",
    { company_id: companyId },
  );

export const offboardDemoCompany = (companyId: string) =>
  post<{ ok: boolean; id?: string; active?: boolean }>(
    "/companies/offboard-demo",
    { company_id: companyId },
  );

// ── Document preview / download ──────────────────────────────────────────────

export const docPreviewUrl = (filename: string) =>
  `${BASE}/files/preview/${encodeURIComponent(filename)}`;

export const docDownloadUrl = (filename: string) =>
  `${BASE}/files/${encodeURIComponent(filename)}`;

// ── Agent run via SSE ────────────────────────────────────────────────────────

export type AgentEvent =
  | { kind: "start"; agent: string; company: string }
  | { kind: "thinking"; text: string }
  | { kind: "tool_call"; id: string; name: string; input: Record<string, unknown> }
  | {
      kind: "tool_result";
      id: string;
      name: string;
      result: Record<string, unknown>;
      ms: number;
    }
  | { kind: "done"; deliverable: Deliverable | null; note?: string }
  | { kind: "error"; message: string };

/**
 * Open an SSE stream for an agent run. The returned object exposes `.close()`.
 * `onEvent` is invoked for every parsed event.
 */
export function streamAgent(
  agent: string,
  company: string,
  trigger: string,
  onEvent: (ev: AgentEvent) => void,
  options: { fundId?: string } = {},
): { close: () => void } {
  const fundId = options.fundId || "zitouna";
  const url = `${BASE}/agents/stream?agent=${encodeURIComponent(agent)}&company=${encodeURIComponent(company)}&trigger=${encodeURIComponent(trigger)}&fund_id=${encodeURIComponent(fundId)}`;
  const es = new EventSource(url);
  es.onmessage = (msg) => {
    try {
      const parsed = JSON.parse(msg.data);
      onEvent(parsed);
      if (parsed.kind === "done" || parsed.kind === "error") {
        es.close();
      }
    } catch (e) {
      console.error("SSE parse error:", e, msg.data);
    }
  };
  es.onerror = () => {
    onEvent({ kind: "error", message: "SSE connection lost" });
    es.close();
  };
  return { close: () => es.close() };
}
