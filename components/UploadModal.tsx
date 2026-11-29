"use client";
import { FileUp, ImageIcon } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { ocrImage } from "./chat/PhotoModal";
import { Bar, Button, Input, Modal } from "./ui";

export type UploadResult = { id: string; title: string; pages: number; chunks: number; summary: string; skills: { name: string; description: string }[]; addedSkills?: string[] };

export function UploadModal({ open, onClose, onDone, classId, teacher }: { open: boolean; onClose: () => void; onDone: (r: UploadResult) => void; classId?: string | null; teacher?: boolean }) {
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [stage, setStage] = useState<string | null>(null);
  const [p, setP] = useState(0);
  const [err, setErr] = useState<string | null>(null);
  const [result, setResult] = useState<UploadResult | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const reset = () => {
    setFile(null);
    setTitle("");
    setStage(null);
    setErr(null);
    setResult(null);
    setP(0);
  };
  const close = () => {
    if (stage) return;
    reset();
    onClose();
  };

  const pick = (f?: File) => {
    if (!f) return;
    setFile(f);
    setTitle(f.name.replace(/\.[^.]+$/, ""));
    setErr(null);
  };

  const upload = async () => {
    if (!file) return;
    setErr(null);
    try {
      let r: UploadResult;
      if (file.type.startsWith("image/")) {
        setStage("Reading text from the photo");
        const text = await ocrImage(file, (prog, status) => status === "recognizing text" && setP(prog));
        setStage("Indexing for the tutor");
        r = await api<UploadResult>("/api/materials", { title, text, kind: "image", classId });
      } else {
        setStage("Reading and indexing the document");
        const fd = new FormData();
        fd.append("file", file);
        fd.append("title", title);
        if (classId) fd.append("classId", classId);
        r = await api<UploadResult>("/api/materials", fd);
      }
      setResult(r);
      onDone(r);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setStage(null);
    }
  };

  return (
    <Modal open={open} onClose={close} title={result ? "Ready" : "Add material"}>
      {result ? (
        <div className="space-y-4">
          <div className="rounded-xl border border-good/30 bg-good-soft p-4 text-[13.5px]">
            <div className="font-medium text-good">{result.title}</div>
            <div className="mt-0.5 text-muted">
              {result.pages} page{result.pages === 1 ? "" : "s"} · split into {result.chunks} searchable passages. The tutor will cite it by page.
            </div>
          </div>
          {result.summary && <p className="text-[13.5px] text-fg-soft">{result.summary}</p>}
          {result.skills?.length > 0 && (
            <div>
              <div className="mb-2 text-[12px] text-muted">Skills found</div>
              <div className="flex flex-wrap gap-1.5">
                {result.skills.map((s) => (
                  <span key={s.name} className="rounded-lg bg-surface-2 px-2.5 py-1 text-[12.5px]" title={s.description}>
                    {s.name}
                  </span>
                ))}
              </div>
            </div>
          )}
          {teacher && !!result.addedSkills?.length && (
            <p className="rounded-lg bg-accent-soft px-3 py-2 text-[12.5px] text-fg-soft">
              Added to this class's skill map: <span className="text-fg">{result.addedSkills.join(", ")}</span>. You can now pick them for assignments, and students see them on their roadmap.
            </p>
          )}
          {teacher && <p className="text-[12.5px] text-muted">A question bank is being generated from it now. You'll find it in Content → Review queue in a minute.</p>}
          <Button className="w-full" onClick={close}>
            Done
          </Button>
        </div>
      ) : (
        <div className="space-y-4">
          {!file ? (
            <button
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pick(e.dataTransfer.files[0]);
              }}
              className="flex w-full flex-col items-center gap-2 rounded-2xl border border-dashed border-line py-12 text-muted transition-colors hover:border-accent/50 hover:text-fg"
            >
              <FileUp className="h-7 w-7" />
              <div className="text-[14px] font-medium">Choose a file or drop it here</div>
              <div className="text-[12px] text-faint">PDF, Word, PowerPoint, text, or a photo of notes or a textbook page</div>
            </button>
          ) : (
            <div className="flex items-center gap-3 rounded-xl border border-line bg-bg-soft p-3">
              {file.type.startsWith("image/") ? <ImageIcon className="h-5 w-5 text-accent-strong" /> : <FileUp className="h-5 w-5 text-accent-strong" />}
              <div className="min-w-0 flex-1">
                <div className="truncate text-[13.5px]">{file.name}</div>
                <div className="text-[11.5px] text-faint">{(file.size / 1024).toFixed(0)} KB</div>
              </div>
              {!stage && (
                <button onClick={reset} className="text-[12px] text-muted hover:text-fg">
                  Change
                </button>
              )}
            </div>
          )}
          <input ref={input} type="file" accept=".pdf,.docx,.pptx,.txt,.md,image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
          {file && <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" disabled={!!stage} />}
          {stage && (
            <div>
              <div className="mb-2 text-[12.5px] text-muted">{stage}…</div>
              <Bar value={stage.startsWith("Reading text") ? Math.max(0.05, p) : 0.6} color="#1f3d33" className={stage.startsWith("Reading text") ? "" : "animate-pulse-soft"} />
            </div>
          )}
          {err && <p className="text-sm text-bad">{err}</p>}
          <Button className="w-full" onClick={upload} disabled={!file || !title.trim()} loading={!!stage}>
            Upload
          </Button>
        </div>
      )}
    </Modal>
  );
}
