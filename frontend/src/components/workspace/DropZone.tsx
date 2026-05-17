import { useState, useRef, type DragEvent, type ChangeEvent } from "react";
import { Upload, FileText, Loader2, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { uploadCompanyFile } from "@/lib/api";

type Status = "idle" | "uploading" | "done" | "error";

export function DropZone({
  companyName,
  onUploaded,
}: {
  companyName: string;
  onUploaded?: (filename: string) => void;
}) {
  const [over, setOver] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState<string>("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return;
    const file = files[0];
    setStatus("uploading");
    setMessage(file.name);
    try {
      const res = await uploadCompanyFile(companyName, file);
      setStatus("done");
      setMessage(`${res.filename} · ${(res.size_bytes / 1024).toFixed(1)} KB`);
      onUploaded?.(res.filename);
      setTimeout(() => setStatus("idle"), 2500);
    } catch (e) {
      setStatus("error");
      setMessage(String(e));
    }
  }

  function onDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault();
    setOver(false);
    handleFiles(e.dataTransfer.files);
  }

  function onInput(e: ChangeEvent<HTMLInputElement>) {
    handleFiles(e.target.files);
  }

  return (
    <label
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={onDrop}
      className={cn(
        "relative block cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors",
        over ? "border-accent bg-accent/5" : "border-border bg-card hover:bg-muted/30",
        status === "uploading" && "border-warning bg-warning/5",
        status === "done" && "border-success bg-success/5",
        status === "error" && "border-destructive bg-destructive/5",
      )}
    >
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        accept=".csv,.xlsx,.xls,.pdf,.docx,.doc,.txt"
        onChange={onInput}
      />

      <div className="flex flex-col items-center gap-2">
        {status === "uploading" ? (
          <Loader2 className="h-6 w-6 text-warning animate-spin" />
        ) : status === "done" ? (
          <CheckCircle2 className="h-6 w-6 text-success" />
        ) : status === "error" ? (
          <FileText className="h-6 w-6 text-destructive" />
        ) : (
          <Upload className="h-6 w-6 text-muted-foreground" />
        )}

        {status === "idle" && (
          <>
            <p className="text-sm font-medium">
              Déposer un fichier ici, ou cliquer pour parcourir
            </p>
            <p className="text-[11px] text-muted-foreground">
              FEC · OCA · APII · Business plan — CSV, XLSX, PDF, DOCX (max 50 MB)
            </p>
          </>
        )}
        {status === "uploading" && (
          <p className="text-sm">Téléversement de {message}…</p>
        )}
        {status === "done" && (
          <p className="text-sm">{message}</p>
        )}
        {status === "error" && (
          <p className="text-sm text-destructive">{message}</p>
        )}
      </div>
    </label>
  );
}
