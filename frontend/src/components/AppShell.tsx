import { useState } from "react";
import { NavLink, Outlet, Link } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { WakilWordmark } from "@/components/brand/WakilLogo";
import { NAV } from "@/lib/agents";
import { cn } from "@/lib/utils";
import { useFund } from "@/contexts/FundContext";
import { LiveActivityTicker } from "@/components/landing/LiveActivityTicker";
import { LanguageSwitcher } from "@/components/brand/LanguageSwitcher";
import { useT } from "@/lib/i18n";

export function AppShell() {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex flex-1 flex-col">
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function Sidebar() {
  const t = useT();
  const sections = [
    { title: "", items: NAV.filter((n) => n.section === "overview") },
    { title: t("nav.tools"), items: NAV.filter((n) => n.section === "shared") },
  ];
  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-foreground text-background md:flex">
      <div className="flex h-16 items-center border-b border-background/10 px-5">
        <Link to="/" className="text-background">
          <WakilWordmark />
        </Link>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        {sections.map((s, si) => (
          <div key={si} className={si > 0 ? "mt-5" : ""}>
            {s.title && (
              <div className="px-3 pb-2 text-[11px] font-bold uppercase tracking-[0.14em] text-background/60">
                {s.title}
              </div>
            )}
            <ul className="space-y-1">
              {s.items.map((item) => (
                <li key={item.id}>
                  <NavLink
                    to={item.to}
                    end={item.to === "/app"}
                    className={({ isActive }) =>
                      cn(
                        "flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition-colors",
                        isActive
                          ? "bg-accent text-accent-foreground"
                          : "text-background/75 hover:text-background hover:bg-background/10",
                      )
                    }
                  >
                    <item.icon className="h-4 w-4 shrink-0" />
                    <span className="truncate">{t(item.labelKey)}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="border-t border-background/10 p-3">
        <div data-tour="activity-ticker">
          <LiveActivityTicker />
        </div>
        <div className="mt-2 flex justify-end">
          <LanguageSwitcher compact tone="dark" />
        </div>
        <div className="mt-2" data-tour="fund-switcher">
          <FundSwitcher />
        </div>
      </div>
    </aside>
  );
}

function FundSwitcher() {
  const { fund, funds, setFundId } = useFund();
  const [open, setOpen] = useState(false);
  const initial = fund.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase();

  return (
    <div className="relative">
      <button
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center gap-3 rounded-xl border border-background/15 bg-background/5 p-2.5 text-left hover:bg-background/10 transition-colors"
      >
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent text-accent-foreground font-display text-sm font-semibold">
          {initial}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold text-background">
            {fund.name}
          </div>
          <div className="truncate text-[10px] font-mono text-background/60">
            {fund.tagline || fund.label || "Wakil OS"}
          </div>
        </div>
        <ChevronDown className="h-3.5 w-3.5 shrink-0 text-background/60" />
      </button>
      {open && (
        <div className="absolute bottom-full left-0 right-0 z-30 mb-2 overflow-hidden rounded-xl border-2 border-background/30 bg-foreground text-background shadow-[0_6px_0_0_rgba(0,0,0,0.4)]">
          <ul className="divide-y divide-background/10">
            {funds.map((f) => (
              <li key={f.id}>
                <button
                  className={cn(
                    "flex w-full items-center gap-3 px-3 py-2 text-left hover:bg-background/5",
                    f.id === fund.id && "bg-background/10",
                  )}
                  onClick={() => {
                    setFundId(f.id);
                    setOpen(false);
                  }}
                >
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-accent text-accent-foreground font-display text-[11px] font-bold">
                    {f.name.split(" ").map((p) => p[0]).slice(0, 2).join("").toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[12px] font-semibold">
                      {f.name}
                    </div>
                    <div className="truncate font-mono text-[10px] text-background/60">
                      {f.tagline || f.label || ""}
                    </div>
                  </div>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export function PageHeader({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="border-b border-border bg-background/40">
      <div className="mx-auto max-w-7xl px-6 py-7 flex items-end justify-between gap-6">
        <div>
          {eyebrow && <div className="label-eyebrow mb-2">{eyebrow}</div>}
          <h1 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">
            {title}
          </h1>
          {subtitle && (
            <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{subtitle}</p>
          )}
        </div>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
    </div>
  );
}
