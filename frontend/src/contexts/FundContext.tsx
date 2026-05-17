/**
 * Active-fund context. Mirrors the LocaleContext shape so reads are cheap
 * and the value is shared across the entire tree.
 *
 * `funds` is loaded lazily from `/api/funds` so adding a fund on the backend
 * surfaces it without a frontend rebuild. The selected `fund` defaults to
 * `zitouna` and persists in localStorage as `wakil.fund`.
 */
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";

export type Fund = {
  id: string;
  name: string;
  label?: string;
  portfolio_size?: number;
  tagline?: string;
  currency?: string;
  country?: string;
  tier?: string;
};

const FALLBACK_FUNDS: Fund[] = [
  { id: "zitouna", name: "Zitouna Capital", label: "FCPR ALPHA", portfolio_size: 12, currency: "TND" },
];

const DEFAULT_FUND_ID = "zitouna";
const STORAGE_KEY = "wakil.fund";

type Ctx = {
  fundId: string;
  fund: Fund;
  funds: Fund[];
  setFundId: (id: string) => void;
  loading: boolean;
};

const FundCtx = createContext<Ctx | null>(null);

export function FundProvider({ children }: { children: ReactNode }) {
  const [fundId, setFundIdState] = useState<string>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) return stored;
    } catch {
      /* ignore */
    }
    return DEFAULT_FUND_ID;
  });
  const [funds, setFunds] = useState<Fund[]>(FALLBACK_FUNDS);
  const [loading, setLoading] = useState(true);

  // Persist the chosen fund.
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, fundId);
    } catch {
      /* ignore */
    }
  }, [fundId]);

  // Load the live registry from the backend once on mount.
  useEffect(() => {
    let alive = true;
    fetch("/api/funds")
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((body) => {
        if (!alive) return;
        if (Array.isArray(body?.funds) && body.funds.length > 0) {
          setFunds(body.funds);
        }
      })
      .catch(() => {
        /* keep fallback */
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const fund =
    funds.find((f) => f.id === fundId) ?? funds[0] ?? FALLBACK_FUNDS[0];

  const value: Ctx = {
    fundId,
    fund,
    funds,
    setFundId: (id) => setFundIdState(id),
    loading,
  };
  return <FundCtx.Provider value={value}>{children}</FundCtx.Provider>;
}

export function useFund() {
  const ctx = useContext(FundCtx);
  if (!ctx) throw new Error("useFund must be used inside FundProvider");
  return ctx;
}
