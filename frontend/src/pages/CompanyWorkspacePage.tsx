import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, MoreHorizontal } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import { getCompany, type CompanyDetail } from "@/lib/api";
import { useFund } from "@/contexts/FundContext";
import { OverviewTab } from "@/components/workspace/OverviewTab";
import { MonitoringTab } from "@/components/workspace/MonitoringTab";
import { ComplianceTab } from "@/components/workspace/ComplianceTab";
import { ESGTab } from "@/components/workspace/ESGTab";
import { ExitTab } from "@/components/workspace/ExitTab";
import {
  AgentLauncherButton,
  useAgentRunController,
} from "@/components/workspace/AgentTabBase";
import { UploadButton } from "@/components/workspace/UploadButton";

type TabKey = "overview" | "monitoring" | "compliance" | "esg" | "exit";

const TABS: { key: TabKey; label: string }[] = [
  { key: "overview", label: "Vue d'ensemble" },
  { key: "monitoring", label: "Rakib" },
  { key: "compliance", label: "Hakim" },
  { key: "esg", label: "Tahir" },
  { key: "exit", label: "Khariq" },
];

const ACTIVITY_TO_STATUS: Record<string, { color: string; label: string }> = {
  Rassurante:    { color: "bg-success",     label: "Rassurante" },
  Encourageante: { color: "bg-success",     label: "Encourageante" },
  Préoccupante:  { color: "bg-warning",     label: "Préoccupante" },
  Inquiétante:   { color: "bg-destructive", label: "Inquiétante" },
  Alarmante:     { color: "bg-destructive", label: "Alarmante" },
};

export function CompanyWorkspacePage() {
  const params = useParams<{ name: string }>();
  const navigate = useNavigate();
  const name = decodeURIComponent(params.name || "");

  const [tab, setTab] = useState<TabKey>("overview");
  const [detail, setDetail] = useState<CompanyDetail | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uploadKey, setUploadKey] = useState(0);

  // One controller per agent — kept around so switching tabs preserves run state.
  const rakib = useAgentRunController(name, "rakib");
  const hakim = useAgentRunController(name, "hakim");
  const tahir = useAgentRunController(name, "tahir");
  const khariq = useAgentRunController(name, "khariq");
  const activeController =
    tab === "monitoring" ? rakib :
    tab === "compliance" ? hakim :
    tab === "esg" ? tahir :
    tab === "exit" ? khariq :
    null;

  const { fundId } = useFund();

  useEffect(() => {
    let alive = true;
    setDetail(null);
    setError(null);
    getCompany(name, fundId)
      .then((d) => { if (alive) setDetail(d); })
      .catch((e) => { if (alive) setError(String(e)); });
    return () => { alive = false; };
  }, [name, fundId]);

  if (!name) {
    navigate("/app");
    return null;
  }

  const activity = detail?.activity_status || "";
  const meta = ACTIVITY_TO_STATUS[activity];

  return (
    <div className="flex flex-col min-h-full">
      {/* Header */}
      <div className="border-b border-border bg-background/40">
        <div className="mx-auto max-w-7xl px-6 py-5">
          <div className="flex items-center justify-between mb-4">
            <Link
              to="/app"
              className="inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Retour au portefeuille
            </Link>
            <div className="flex items-center gap-2">
              <button
                data-tour="command-bar-hint"
                onClick={() => {
                  const e = new KeyboardEvent("keydown", {
                    key: "k",
                    metaKey: true,
                    bubbles: true,
                  });
                  window.dispatchEvent(e);
                }}
                className="inline-flex h-8 items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-muted"
                title="Ouvrir Ask Wakil"
              >
                Ask Wakil
                <kbd className="rounded border border-foreground/40 bg-background px-1 py-px font-mono text-[9px]">
                  ⌘K
                </kbd>
              </button>
              <button className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted transition-colors">
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex items-start justify-between gap-6">
            <div className="min-w-0">
              <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
                {name}
              </h1>
              {detail && (
                <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {detail.raw["Promoteur"] != null && (
                    <span>{String(detail.raw["Promoteur"])}</span>
                  )}
                  {detail.raw["Fonds Récap"] != null && (
                    <>
                      <span className="text-border">·</span>
                      <span>{String(detail.raw["Fonds Récap"])}</span>
                    </>
                  )}
                  {detail.raw["Cadre Récap"] != null && (
                    <>
                      <span className="text-border">·</span>
                      <span>{String(detail.raw["Cadre Récap"])}</span>
                    </>
                  )}
                  {detail.apii_status && (
                    <>
                      <span className="text-border">·</span>
                      <span>APII : {detail.apii_status}</span>
                    </>
                  )}
                </div>
              )}
              {error && (
                <p className="mt-2 text-sm text-destructive">
                  Erreur : {error}
                </p>
              )}
            </div>

            {meta && (
              <div className="flex flex-col items-end gap-1.5">
                <Badge
                  variant={
                    meta.color === "bg-destructive"
                      ? "destructive"
                      : meta.color === "bg-warning"
                      ? "warning"
                      : "success"
                  }
                >
                  <span className={cn("h-1.5 w-1.5 rounded-full", meta.color)} />
                  {meta.label}
                </Badge>
              </div>
            )}
          </div>

          {/* Tabs + launch button */}
          <div className="mt-6 flex items-end justify-between gap-4 -mb-px">
            <div className="flex items-center gap-1" data-tour="company-tabs">
              {TABS.map((t) => (
                <button
                  key={t.key}
                  onClick={() => setTab(t.key)}
                  className={cn(
                    "px-4 py-2.5 text-sm font-medium transition-colors border-b-2 -mb-px",
                    tab === t.key
                      ? "border-foreground text-foreground"
                      : "border-transparent text-muted-foreground hover:text-foreground",
                  )}
                >
                  {t.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2 pb-1">
              <UploadButton
                companyName={name}
                onUploaded={() => setUploadKey((k) => k + 1)}
              />
              {activeController && (
                <div data-tour="agent-launch">
                  <AgentLauncherButton controller={activeController} />
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Tab content */}
      <div className="flex-1 mx-auto max-w-7xl w-full px-6 py-8">
        {tab === "overview" && (
          <OverviewTab
            companyName={name}
            detail={detail}
            uploadKey={uploadKey}
          />
        )}
        {tab === "monitoring" && <MonitoringTab companyName={name} controller={rakib} />}
        {tab === "compliance" && <ComplianceTab companyName={name} controller={hakim} />}
        {tab === "esg" && <ESGTab companyName={name} controller={tahir} />}
        {tab === "exit" && <ExitTab companyName={name} controller={khariq} />}
      </div>
    </div>
  );
}
