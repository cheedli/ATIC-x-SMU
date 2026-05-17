/**
 * Drop a file anywhere → Wakil routes it to the right agent.
 *
 * Listens on `document` for drag events. Activates a full-screen overlay
 * when something is dragged over the window. On drop, sniffs the filename
 * to pick an agent, uploads via the existing company-upload endpoint when
 * the user is on a company workspace, then navigates / toasts.
 *
 * Fail-safe: if no current company can be inferred, the overlay tells the
 * user to open a company first.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { UploadCloud, FileWarning } from "lucide-react";
import { uploadCompanyFile } from "@/lib/api";

type AgentMatch = {
  agent: "rakib" | "hakim" | "tahir" | "khariq";
  reason: string;
};

function matchAgent(filename: string): AgentMatch | null {
  const lc = filename.toLowerCase();
  if (lc.startsWith("fec") || lc.endsWith(".csv")) {
    return { agent: "rakib", reason: "FEC ledger → Rakib (monitoring)" };
  }
  if (lc.startsWith("declaration_apii") || lc.includes("extrait_rne") || lc.includes("rne")) {
    return { agent: "hakim", reason: "RNE / APII → Hakim (compliance)" };
  }
  if (lc.startsWith("fiche") || lc.includes("esg") || lc.includes("ungc")) {
    return { agent: "tahir", reason: "fiche société / ESG → Tahir" };
  }
  if (
    lc.startsWith("acquirer")
    || lc.startsWith("exit_")
    || lc.includes("waterfall")
    || lc.includes("teaser")
  ) {
    return { agent: "khariq", reason: "acquéreurs / sortie → Khariq" };
  }
  return null;
}

type Status =
  | { kind: "idle" }
  | { kind: "uploading"; file: string }
  | { kind: "ok"; file: string; match: AgentMatch; company: string }
  | { kind: "error"; message: string };

export function GlobalDropOverlay() {
  const [visible, setVisible] = useState(false);
  const [status, setStatus] = useState<Status>({ kind: "idle" });
  const navigate = useNavigate();
  const location = useLocation();
  const dragCounter = useRef(0);

  // Infer the active company from the URL.
  const currentCompany = (() => {
    const m = location.pathname.match(/^\/app\/company\/([^/]+)/);
    return m ? decodeURIComponent(m[1]) : null;
  })();

  // Global drag listeners. Use a counter to avoid flicker on child elements.
  useEffect(() => {
    function onEnter(e: DragEvent) {
      if (!e.dataTransfer || !Array.from(e.dataTransfer.types || []).includes("Files")) {
        return;
      }
      dragCounter.current += 1;
      setVisible(true);
    }
    function onLeave() {
      dragCounter.current = Math.max(0, dragCounter.current - 1);
      if (dragCounter.current === 0) setVisible(false);
    }
    function onOver(e: DragEvent) {
      e.preventDefault();
    }
    function onDrop(e: DragEvent) {
      e.preventDefault();
      dragCounter.current = 0;
      setVisible(false);
      const file = e.dataTransfer?.files?.[0];
      if (file) void handleFile(file);
    }
    window.addEventListener("dragenter", onEnter);
    window.addEventListener("dragleave", onLeave);
    window.addEventListener("dragover", onOver);
    window.addEventListener("drop", onDrop);
    return () => {
      window.removeEventListener("dragenter", onEnter);
      window.removeEventListener("dragleave", onLeave);
      window.removeEventListener("dragover", onOver);
      window.removeEventListener("drop", onDrop);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentCompany]);

  const handleFile = useCallback(
    async (file: File) => {
      const match = matchAgent(file.name);
      if (!match) {
        setStatus({
          kind: "error",
          message: `Type inconnu pour ${file.name}. Renommez avec un préfixe (fec_, declaration_apii_, fiche_, deal_).`,
        });
        scheduleHide();
        return;
      }
      if (!currentCompany) {
        setStatus({
          kind: "error",
          message: `Ouvrez d'abord une société pour déposer ${file.name}.`,
        });
        scheduleHide();
        return;
      }
      setStatus({ kind: "uploading", file: file.name });
      try {
        await uploadCompanyFile(currentCompany, file);
        setStatus({
          kind: "ok",
          file: file.name,
          match,
          company: currentCompany,
        });
        scheduleHide();
        // Navigate to the appropriate agent tab after a short pause.
        const tab =
          match.agent === "rakib"
            ? "rakib"
            : match.agent === "hakim"
            ? "hakim"
            : match.agent === "tahir"
            ? "tahir"
            : "khariq";
        window.setTimeout(() => {
          navigate(`/app/company/${encodeURIComponent(currentCompany)}?tab=${tab}`);
        }, 800);
      } catch (e) {
        setStatus({
          kind: "error",
          message: e instanceof Error ? e.message : String(e),
        });
        scheduleHide();
      }
    },
    [currentCompany, navigate],
  );

  function scheduleHide() {
    window.setTimeout(() => setStatus({ kind: "idle" }), 3500);
  }

  return (
    <>
      <AnimatePresence>
        {visible && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="pointer-events-none fixed inset-0 z-40 flex items-center justify-center bg-foreground/40 backdrop-blur-sm"
          >
            <motion.div
              initial={{ scale: 0.92, y: 8 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.92, y: 8 }}
              className="pointer-events-auto rounded-[1.75rem] border-2 border-foreground bg-accent px-8 py-6 text-foreground shadow-[0_8px_0_0_var(--color-foreground)]"
            >
              <div className="flex items-center gap-3">
                <UploadCloud className="h-7 w-7" />
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em]">
                    Déposez ici
                  </div>
                  <div className="font-display text-xl font-semibold">
                    Wakil routera le fichier au bon agent
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {status.kind !== "idle" && (
          <motion.div
            initial={{ y: 16, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 16, opacity: 0 }}
            className="fixed bottom-6 right-6 z-50 max-w-sm rounded-2xl border-2 border-foreground bg-card px-4 py-3 shadow-[0_6px_0_0_var(--color-foreground)]"
          >
            {status.kind === "uploading" && (
              <div className="flex items-center gap-3">
                <UploadCloud className="h-5 w-5" />
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/60">
                    Upload
                  </div>
                  <div className="text-sm font-semibold">{status.file}</div>
                </div>
              </div>
            )}
            {status.kind === "ok" && (
              <div className="flex items-start gap-3">
                <UploadCloud className="h-5 w-5 text-accent-foreground" />
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-foreground/60">
                    Routage Wakil
                  </div>
                  <div className="text-sm font-semibold">{status.match.reason}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-foreground/60">
                    {status.file} → {status.company}
                  </div>
                </div>
              </div>
            )}
            {status.kind === "error" && (
              <div className="flex items-start gap-3 text-destructive">
                <FileWarning className="h-5 w-5" />
                <div>
                  <div className="font-mono text-[10px] font-bold uppercase tracking-wider">
                    Erreur
                  </div>
                  <div className="text-sm font-semibold">{status.message}</div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
