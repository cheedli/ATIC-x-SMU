/**
 * Onboarding modal — "Ajouter une nouvelle société".
 *
 * Drop zone with a five-stage ingestion pipeline (read docs → financials →
 * UBO → APII → ESG). Each stage animates as Wakil "parses" the dropped
 * documents and surfaces the structured signals to the agent layer.
 */
import { useCallback, useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  UploadCloud,
  FileText,
  FileSpreadsheet,
  FileBadge,
  Leaf,
  Users,
  CheckCircle2,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { onboardDemoCompany } from "@/lib/api";
import { cn } from "@/lib/utils";

type StageKey = "ingest" | "financials" | "ubo" | "apii" | "esg";

type StageState = "idle" | "running" | "done";

type Stage = {
  key: StageKey;
  label: string;
  detail: string;
  icon: typeof FileText;
};

const STAGES: Stage[] = [
  {
    key: "ingest",
    label: "Lecture des documents déposés",
    detail: "Identification des fichiers · extraction du texte · classification",
    icon: UploadCloud,
  },
  {
    key: "financials",
    label: "Extraction des indicateurs financiers",
    detail: "CA, EBITDA, résultat net · trajectoire pluriannuelle",
    icon: FileSpreadsheet,
  },
  {
    key: "ubo",
    label: "Construction du graphe UBO",
    detail: "Bénéficiaires effectifs · chaîne de détention · criblage",
    icon: Users,
  },
  {
    key: "apii",
    label: "Lecture de la déclaration APII",
    detail: "Régime fiscal · forme juridique · ancrage géographique",
    icon: FileBadge,
  },
  {
    key: "esg",
    label: "Détection des signaux ESG",
    detail: "Certifications · politiques de gouvernance · alignement DFI",
    icon: Leaf,
  },
];

const STAGE_MS = 700;

type DropFile = {
  name: string;
  size: number;
  kind: "xlsx" | "docx" | "pdf" | "json" | "other";
};

function inferKind(name: string): DropFile["kind"] {
  const lc = name.toLowerCase();
  if (lc.endsWith(".xlsx") || lc.endsWith(".xls")) return "xlsx";
  if (lc.endsWith(".docx") || lc.endsWith(".doc")) return "docx";
  if (lc.endsWith(".pdf")) return "pdf";
  if (lc.endsWith(".json")) return "json";
  return "other";
}

function iconFor(kind: DropFile["kind"]) {
  if (kind === "xlsx") return FileSpreadsheet;
  return FileText;
}

export function AddCompanyModal({
  open,
  onClose,
  onComplete,
}: {
  open: boolean;
  onClose: () => void;
  onComplete: (name: string) => void;
}) {
  const [files, setFiles] = useState<DropFile[]>([]);
  const [stageStates, setStageStates] = useState<Record<StageKey, StageState>>({
    ingest: "idle",
    financials: "idle",
    ubo: "idle",
    apii: "idle",
    esg: "idle",
  });
  const [running, setRunning] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const dragCounter = useRef(0);
  const [draggingOver, setDraggingOver] = useState(false);

  // Reset everything when the modal opens
  useEffect(() => {
    if (open) {
      setFiles([]);
      setStageStates({
        ingest: "idle",
        financials: "idle",
        ubo: "idle",
        apii: "idle",
        esg: "idle",
      });
      setRunning(false);
      setDone(false);
      setError(null);
    }
  }, [open]);

  // Close on Esc
  useEffect(() => {
    if (!open) return;
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !running) onClose();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, running, onClose]);

  const handleFiles = useCallback((list: FileList | File[]) => {
    const arr = Array.from(list).slice(0, 8).map((f) => ({
      name: f.name,
      size: f.size,
      kind: inferKind(f.name),
    }));
    setFiles((prev) => [...prev, ...arr].slice(0, 8));
  }, []);

  function onDragEnter(e: React.DragEvent) {
    e.preventDefault();
    dragCounter.current += 1;
    setDraggingOver(true);
  }
  function onDragLeave(e: React.DragEvent) {
    e.preventDefault();
    dragCounter.current = Math.max(0, dragCounter.current - 1);
    if (dragCounter.current === 0) setDraggingOver(false);
  }
  function onDragOver(e: React.DragEvent) {
    e.preventDefault();
  }
  function onDrop(e: React.DragEvent) {
    e.preventDefault();
    dragCounter.current = 0;
    setDraggingOver(false);
    if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
  }
  function onPickFiles(e: React.ChangeEvent<HTMLInputElement>) {
    if (e.target.files?.length) handleFiles(e.target.files);
  }

  async function ingest() {
    setRunning(true);
    setError(null);

    // Stage animation runs in parallel with the backend onboard call so
    // the pipeline never stalls mid-animation if the API is slow.
    let backendOk = false;
    const onboardPromise = onboardDemoCompany("vntr")
      .then((r) => {
        backendOk = r.ok;
        return r;
      })
      .catch(() => null);

    // Play stages sequentially
    for (const stage of STAGES) {
      setStageStates((s) => ({ ...s, [stage.key]: "running" }));
      await new Promise((res) => setTimeout(res, STAGE_MS));
      setStageStates((s) => ({ ...s, [stage.key]: "done" }));
    }

    const r = await onboardPromise;
    if (!r || !r.ok) {
      setError(
        r?.error
          || "Échec de l'extraction · veuillez réessayer ou contacter l'équipe Wakil.",
      );
      setRunning(false);
      return;
    }

    setDone(true);
    setRunning(false);
    // Surface a brief "done" state before notifying the parent so the user
    // sees the success indicator land.
    setTimeout(() => {
      onComplete(r.name || "");
    }, 900);
    void backendOk;
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-foreground/40 backdrop-blur-sm px-4 py-6"
      onClick={() => {
        if (!running) onClose();
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl overflow-hidden rounded-[1.75rem] border-2 border-foreground bg-card shadow-[0_10px_0_0_var(--color-foreground)]"
      >
        {/* Header */}
        <div className="flex items-center justify-between border-b-2 border-foreground bg-accent px-6 py-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border-2 border-foreground bg-background">
              <UploadCloud className="h-4 w-4" />
            </div>
            <div>
              <div className="font-mono text-[10px] font-bold uppercase tracking-[0.14em] text-foreground/70">
                Nouvelle société · onboarding
              </div>
              <div className="font-display text-lg font-semibold leading-tight">
                Déposez les documents — Wakil extrait le profil
              </div>
            </div>
          </div>
          <button
            onClick={() => {
              if (!running) onClose();
            }}
            disabled={running}
            aria-label="Fermer"
            className={cn(
              "rounded-full p-1 text-foreground/70 hover:text-foreground",
              running && "opacity-30 cursor-not-allowed",
            )}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-5 px-6 py-5">
          {/* Dropzone */}
          {!done && (
            <div
              onDragEnter={onDragEnter}
              onDragLeave={onDragLeave}
              onDragOver={onDragOver}
              onDrop={onDrop}
              className={cn(
                "relative rounded-2xl border-2 border-dashed px-5 py-7 text-center transition-colors",
                draggingOver
                  ? "border-foreground bg-accent/30"
                  : "border-foreground/30 bg-background",
                running && "opacity-60 pointer-events-none",
              )}
            >
              <UploadCloud className="mx-auto h-7 w-7 text-foreground/60" />
              <div className="mt-2 font-display text-base font-semibold">
                Déposez les documents de la société
              </div>
              <div className="mt-1 text-[12px] text-foreground/70">
                Excel financier · fiche société · UBO · déclaration APII · fiches RH/ESG
              </div>
              <label className="mt-3 inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1 font-mono text-[10px] font-bold uppercase tracking-wider hover:bg-muted cursor-pointer">
                <input
                  type="file"
                  multiple
                  className="hidden"
                  onChange={onPickFiles}
                />
                Parcourir
              </label>
              <div className="mt-3 font-mono text-[10px] text-foreground/50">
                Formats acceptés : .xlsx · .docx · .pdf — extraction automatique
              </div>
            </div>
          )}

          {/* File list */}
          {files.length > 0 && !done && (
            <div className="space-y-1.5">
              {files.map((f, i) => {
                const Icon = iconFor(f.kind);
                return (
                  <div
                    key={`${f.name}-${i}`}
                    className="flex items-center gap-3 rounded-lg border border-foreground/15 bg-background px-3 py-2"
                  >
                    <Icon className="h-4 w-4 text-foreground/65 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[12px] font-semibold">{f.name}</div>
                      <div className="font-mono text-[10px] text-foreground/55">
                        {(f.size / 1024).toFixed(1)} KB · {f.kind.toUpperCase()}
                      </div>
                    </div>
                    {running && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground/55" />
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Pipeline stages */}
          {(running || done) && (
            <div className="space-y-2">
              {STAGES.map((stage) => {
                const state = stageStates[stage.key];
                const Icon = stage.icon;
                return (
                  <motion.div
                    key={stage.key}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    className={cn(
                      "flex items-center gap-3 rounded-lg border-2 px-3 py-2",
                      state === "done"
                        ? "border-success/40 bg-success/5"
                        : state === "running"
                          ? "border-foreground bg-accent/15"
                          : "border-foreground/15 bg-background",
                    )}
                  >
                    <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-foreground/20 bg-background">
                      {state === "running" ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin text-foreground" />
                      ) : state === "done" ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-success" />
                      ) : (
                        <Icon className="h-3.5 w-3.5 text-foreground/55" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="text-[12px] font-semibold leading-tight">
                        {stage.label}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-foreground/65">
                        {stage.detail}
                      </div>
                    </div>
                    <AnimatePresence>
                      {state === "running" && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          exit={{ opacity: 0 }}
                          className="font-mono text-[10px] text-foreground/65"
                        >
                          en cours…
                        </motion.div>
                      )}
                      {state === "done" && (
                        <motion.div
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="font-mono text-[10px] font-bold text-success"
                        >
                          OK
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })}
            </div>
          )}

          {/* Error */}
          {error && (
            <div className="rounded-lg border-2 border-destructive bg-destructive/10 px-3 py-2 text-[12px] font-semibold text-destructive">
              {error}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t-2 border-foreground/10 bg-muted/40 px-6 py-3.5">
          <div className="font-mono text-[10px] text-foreground/65">
            {done
              ? "Profil extrait · société ajoutée au portefeuille"
              : running
                ? "Ingestion en cours · ne fermez pas la fenêtre"
                : files.length === 0
                  ? "Aucun document déposé"
                  : `${files.length} document${files.length > 1 ? "s" : ""} prêt${files.length > 1 ? "s" : ""} à l'ingestion`}
          </div>
          <div className="flex items-center gap-2">
            {!running && !done && (
              <>
                <Button variant="ghost" size="sm" onClick={onClose}>
                  Annuler
                </Button>
                <Button onClick={ingest}>
                  <ArrowRight className="h-3.5 w-3.5" />
                  Lancer l'ingestion
                </Button>
              </>
            )}
            {running && (
              <div className="flex items-center gap-2 font-mono text-[11px] text-foreground/70">
                <Loader2 className="h-3.5 w-3.5 animate-spin" /> Wakil ingère…
              </div>
            )}
            {done && (
              <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-success">
                <CheckCircle2 className="h-3.5 w-3.5" /> Terminé
              </div>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
