"use client";
import clsx from "clsx";
import { Camera, CheckCircle2, CircleX, FileQuestion, PenLine, Upload } from "lucide-react";
import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { Bar, Button, Modal, Textarea } from "../ui";

type WorkResult = { steps: { n: number; text: string; ok: boolean }[]; first_wrong_step: number | null; question: string; encouragement: string; misconception: string | null };
type ProblemResult = { problem: string; topic: string; opening_question: string };

export async function ocrImage(file: File, onProgress: (p: number, status: string) => void): Promise<string> {
  const { createWorker } = await import("tesseract.js");
  const worker = await createWorker("eng", 1, {
    logger: (m: { status: string; progress: number }) => onProgress(m.progress ?? 0, m.status ?? ""),
  });
  try {
    const { data } = await worker.recognize(file);
    return data.text.trim();
  } finally {
    await worker.terminate();
  }
}

/**
 * Photo → OCR in the browser (DeepSeek is text-only) → editable transcript → AI.
 * "My work": finds the FIRST wrong step and asks about it. "A problem": starts a guided session.
 */
export function PhotoModal({ open, onClose, onContinue }: { open: boolean; onClose: () => void; onContinue: (message: string, display: string) => void }) {
  const [kind, setKind] = useState<"work" | "problem">("work");
  const [img, setImg] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [ocr, setOcr] = useState<{ p: number; status: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [work, setWork] = useState<WorkResult | null>(null);
  const [problem, setProblem] = useState<ProblemResult | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const reset = () => {
    setImg(null);
    setText("");
    setNote("");
    setOcr(null);
    setWork(null);
    setProblem(null);
    setErr(null);
  };
  const close = () => {
    reset();
    onClose();
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (!f.type.startsWith("image/")) return setErr("Please choose an image file.");
    setErr(null);
    setImg(URL.createObjectURL(f));
    setOcr({ p: 0, status: "loading" });
    try {
      const t = await ocrImage(f, (p, status) => setOcr({ p, status }));
      setText(t);
      if (!t) setErr("No text found. You can type what's on the photo below.");
    } catch {
      setErr("Text recognition failed. You can type the steps below instead.");
    } finally {
      setOcr(null);
    }
  };

  const analyze = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api("/api/photo", { kind, text, note });
      if (kind === "work") setWork(r as WorkResult);
      else setProblem(r as ProblemResult);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const cont = () => {
    if (work) {
      const wrong = work.steps.find((s) => s.n === work.first_wrong_step);
      onContinue(
        `I photographed my handwritten work. Transcript:\n${work.steps.map((s) => `${s.n}. ${s.text}`).join("\n")}\n\nThe first questionable step seems to be step ${work.first_wrong_step ?? "?"}${wrong ? ` ("${wrong.text}")` : ""}. You asked me: "${work.question}". Guide me from here without fixing it for me.`,
        `📷 My work (${work.steps.length} steps) — help me find my mistake`,
      );
    } else if (problem) {
      onContinue(`I photographed this problem: "${problem.problem}" (topic: ${problem.topic}). Help me get started without solving it. Your opening question was: "${problem.opening_question}".`, `📷 Problem: ${problem.problem.slice(0, 90)}`);
    }
    close();
  };

  return (
    <Modal open={open} onClose={close} title="Add a photo" wide>
      {!work && !problem && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {[
              { k: "work" as const, icon: PenLine, t: "My work", d: "Find my first mistake" },
              { k: "problem" as const, icon: FileQuestion, t: "A problem", d: "Help me get started" },
            ].map((o) => (
              <button
                key={o.k}
                onClick={() => setKind(o.k)}
                className={clsx("flex items-center gap-3 rounded-xl border p-3 text-left transition-colors", kind === o.k ? "border-accent/60 bg-accent-soft" : "border-line hover:bg-surface-2")}
              >
                <o.icon className={clsx("h-5 w-5", kind === o.k ? "text-accent-strong" : "text-faint")} />
                <div>
                  <div className="text-[14px] font-medium">{o.t}</div>
                  <div className="text-[12px] text-muted">{o.d}</div>
                </div>
              </button>
            ))}
          </div>

          {!img ? (
            <button
              onClick={() => input.current?.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                onFile(e.dataTransfer.files[0]);
              }}
              className="flex w-full flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-10 text-muted transition-colors hover:border-accent/50 hover:text-fg"
            >
              <Camera className="h-7 w-7" />
              <div className="text-[14px] font-medium">Take or choose a photo</div>
              <div className="text-[12px] text-faint">Clear, well-lit photos work best · or drag & drop</div>
            </button>
          ) : img === "typed" ? (
            <Textarea rows={6} autoFocus placeholder={kind === "work" ? "Write your steps, one per line…" : "Write the problem…"} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-[13px]" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-[180px_1fr]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img} alt="Uploaded" className="max-h-56 w-full rounded-xl border border-line object-contain" />
              <div>
                {ocr ? (
                  <div className="pt-6">
                    <div className="mb-2 text-[13px] text-muted">Reading text… {ocr.status === "recognizing text" ? `${Math.round(ocr.p * 100)}%` : ""}</div>
                    <Bar value={ocr.status === "recognizing text" ? ocr.p : 0.08} color="#1f3d33" />
                  </div>
                ) : (
                  <>
                    <div className="mb-1.5 text-[12px] text-muted">What we read (fix anything that's wrong):</div>
                    <Textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-[12.5px]" />
                  </>
                )}
              </div>
            </div>
          )}
          <input ref={input} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />

          {!img && (
            <button onClick={() => setImg("typed")} className="text-[12.5px] text-muted underline-offset-4 hover:text-fg hover:underline">
              No photo? Type it instead
            </button>
          )}
          {img && !ocr && <Textarea rows={2} placeholder="Optional: anything you want to add (e.g. 'I think line 3 is wrong')" value={note} onChange={(e) => setNote(e.target.value)} />}
          {err && <p className="text-sm text-warn">{err}</p>}
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={close}>
              Cancel
            </Button>
            <Button onClick={analyze} loading={busy} disabled={!text.trim() || !!ocr}>
              <Upload className="h-4 w-4" /> {kind === "work" ? "Check my work" : "Start"}
            </Button>
          </div>
        </div>
      )}

      {work && (
        <div className="space-y-4 animate-fade-in">
          <div className="space-y-1.5">
            {work.steps.map((s) => {
              const first = s.n === work.first_wrong_step;
              const after = work.first_wrong_step != null && s.n > work.first_wrong_step;
              return (
                <div key={s.n} className={clsx("flex items-start gap-3 rounded-xl border px-3 py-2", first ? "border-warn/50 bg-warn-soft" : "border-line-soft", after && "opacity-50")}>
                  <span className="mt-0.5 w-5 text-[12px] text-faint">{s.n}</span>
                  <span className="flex-1 font-mono text-[13px]">{s.text}</span>
                  {first ? <CircleX className="h-4 w-4 text-warn" /> : !after ? <CheckCircle2 className="h-4 w-4 text-good" /> : null}
                </div>
              );
            })}
          </div>
          <div className="rounded-xl border border-accent/25 bg-accent-soft p-4">
            <div className="mb-1 text-[12px] font-medium text-accent-strong">{work.first_wrong_step ? `Look at step ${work.first_wrong_step}` : "Nice work"}</div>
            <div className="text-[14.5px]">{work.question}</div>
            {work.encouragement && <div className="mt-2 text-[12.5px] text-muted">{work.encouragement}</div>}
          </div>
          <p className="text-[12px] text-faint">Mentora points to the first step that needs another look, but it won't fix the step for you.</p>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={reset}>
              Another photo
            </Button>
            <Button onClick={cont}>Discuss with tutor</Button>
          </div>
        </div>
      )}

      {problem && (
        <div className="space-y-4 animate-fade-in">
          <div className="rounded-xl border border-line bg-bg-soft p-4">
            <div className="mb-1 text-[11px] uppercase tracking-wider text-faint">{problem.topic}</div>
            <div className="text-[14.5px]">{problem.problem}</div>
          </div>
          <div className="rounded-xl border border-accent/25 bg-accent-soft p-4 text-[14.5px]">{problem.opening_question}</div>
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={reset}>
              Another photo
            </Button>
            <Button onClick={cont}>Start guided session</Button>
          </div>
        </div>
      )}
    </Modal>
  );
}
