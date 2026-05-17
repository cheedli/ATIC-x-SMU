import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, Loader2 } from "lucide-react";
import { docPreviewUrl, docDownloadUrl } from "@/lib/api";

export function DocumentPreview({
  filename,
  onClose,
}: {
  filename: string | null;
  onClose: () => void;
}) {
  const [html, setHtml] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!filename) return;
    let alive = true;
    setHtml(null);
    setError(null);
    fetch(docPreviewUrl(filename))
      .then(async (r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        return r.text();
      })
      .then((t) => { if (alive) setHtml(t); })
      .catch((e) => { if (alive) setError(String(e)); });
    return () => { alive = false; };
  }, [filename]);

  return (
    <AnimatePresence>
      {filename && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-foreground/20 backdrop-blur-sm"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 280 }}
            className="fixed right-0 top-0 z-50 flex h-full w-full max-w-2xl flex-col bg-background border-l border-border shadow-2xl"
          >
            <header className="flex items-center justify-between border-b border-border px-5 py-3.5 bg-card">
              <div className="min-w-0">
                <div className="font-mono text-sm truncate">{filename}</div>
                <div className="mono-caption text-[10px]">Aperçu du document</div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={docDownloadUrl(filename)}
                  download
                  className="inline-flex items-center gap-1.5 rounded-md border border-border bg-card px-3 py-1.5 text-xs font-medium hover:bg-muted transition-colors"
                >
                  <Download className="h-3.5 w-3.5" />
                  Télécharger
                </a>
                <button
                  onClick={onClose}
                  className="h-8 w-8 inline-flex items-center justify-center rounded-md border border-border bg-card hover:bg-muted transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </header>

            <div className="flex-1 overflow-y-auto bg-muted/30 p-8">
              <div className="mx-auto max-w-[640px] bg-background rounded shadow-xl border border-border p-10 min-h-[842px]">
                {!html && !error && (
                  <div className="flex items-center justify-center py-10 text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin mr-2" />
                    <span className="text-sm">Chargement du document…</span>
                  </div>
                )}
                {error && (
                  <p className="text-sm text-destructive">Erreur : {error}</p>
                )}
                {html && (
                  <div
                    className="wakil-doc-preview text-sm leading-relaxed text-foreground/90"
                    dangerouslySetInnerHTML={{ __html: html }}
                  />
                )}
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
