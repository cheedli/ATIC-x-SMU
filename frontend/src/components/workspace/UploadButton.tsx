/**
 * Compact upload-file button for a company workspace header.
 *
 * Wraps the same `uploadCompanyFile` endpoint as DropZone but as a small
 * Positivus pill instead of a full drop region. On success it briefly
 * flashes "Téléversé" then resets. Calls `onUploaded` so the parent can
 * refresh whichever list shows the uploaded files.
 */
import { useRef, useState, type ChangeEvent } from "react";
import { Upload, Loader2, CheckCircle2 } from "lucide-react";
import { uploadCompanyFile } from "@/lib/api";
import { cn } from "@/lib/utils";

type Status = "idle" | "uploading" | "done" | "error";

export function UploadButton({
  companyName,
  onUploaded,
  className,
}: {
  companyName: string;
  onUploaded?: (filename: string) => void;
  className?: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState<string>("");

  async function handleChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatus("uploading");
    try {
      const res = await uploadCompanyFile(companyName, file);
      setStatus("done");
      onUploaded?.(res.filename);
      setTimeout(() => setStatus("idle"), 1800);
    } catch (err) {
      setStatus("error");
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setTimeout(() => setStatus("idle"), 2500);
    } finally {
      // Allow re-selecting the same file.
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const label =
    status === "uploading"
      ? "Téléversement…"
      : status === "done"
        ? "Téléversé"
        : status === "error"
          ? "Échec · réessayer"
          : "Téléverser un document";

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        accept=".csv,.xlsx,.xls,.pdf,.docx,.doc,.txt"
        onChange={handleChange}
      />
      <button
        onClick={() => inputRef.current?.click()}
        disabled={status === "uploading"}
        title={status === "error" ? errorMsg : `Déposer un fichier pour ${companyName}`}
        className={cn(
          "inline-flex items-center gap-2 rounded-full border-2 border-foreground px-3 py-1.5 font-mono text-[11px] font-bold uppercase tracking-[0.08em] shadow-[0_2px_0_0_var(--color-foreground)] transition-all hover:translate-y-[1px] hover:shadow-none",
          status === "idle" && "bg-background hover:bg-accent/30",
          status === "uploading" && "bg-muted text-foreground/60 cursor-wait",
          status === "done" && "bg-accent",
          status === "error" && "border-destructive bg-destructive/10 text-destructive",
          className,
        )}
      >
        {status === "uploading" ? (
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
        ) : status === "done" ? (
          <CheckCircle2 className="h-3.5 w-3.5" />
        ) : (
          <Upload className="h-3.5 w-3.5" />
        )}
        <span>{label}</span>
      </button>
    </>
  );
}
