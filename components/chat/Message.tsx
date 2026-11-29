"use client";
import clsx from "clsx";
import { BookMarked, Lightbulb, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Markdown } from "../Markdown";
import { TUTOR_MODES } from "@/lib/mastery";

export type ChatMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  meta?: {
    mode?: string;
    modeWasAuto?: boolean;
    mastery?: number | null;
    skill?: string | null;
    hint?: number;
    hintRequest?: number;
    citations?: { n: number; title: string; page: number; heading: string | null; snippet: string }[];
    guard?: { checked: boolean; leaked: boolean; regenerated: number; reason?: string };
  };
  pending?: boolean;
};

export function Message({ m, compact, teachback }: { m: ChatMsg; compact?: boolean; teachback?: boolean }) {
  const [open, setOpen] = useState<number | null>(null);
  if (m.role === "user") {
    return (
      <div className="flex justify-end animate-rise">
        <div className={clsx("max-w-[85%] whitespace-pre-wrap rounded-2xl rounded-br-md bg-surface-3 px-4 py-2.5 text-[14.5px] leading-relaxed", compact && "text-[13.5px]")}>{m.content}</div>
      </div>
    );
  }
  const meta = m.meta ?? {};
  const modeLabel = TUTOR_MODES.find((x) => x.id === meta.mode)?.label;
  const isSam = teachback || meta.mode === "teachback";
  return (
    <div className="flex gap-3 animate-rise">
      <div
        className={clsx(
          "mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[12px] font-bold",
          meta.hint ? "bg-warn-soft text-warn" : isSam ? "border border-line bg-surface-2 text-accent" : "bg-accent-soft text-accent",
        )}
      >
        {meta.hint ? <Lightbulb className="h-4 w-4" /> : isSam ? "S" : "M"}
      </div>
      <div className="min-w-0 flex-1">
        {meta.hint && <div className="mb-1 text-[12px] font-medium text-warn">Hint {meta.hint}</div>}
        {m.pending ? <div className="pt-1.5 text-[14px] text-muted">{m.content}</div> : <Markdown className={compact ? "text-[13.5px]" : undefined}>{m.content}</Markdown>}
        {!m.pending && (modeLabel || meta.guard?.checked || meta.citations?.length) ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {modeLabel && !meta.hint && (
              <span className="rounded-md bg-surface-2 px-2 py-0.5 text-[11px] text-muted" title={meta.modeWasAuto ? "Chosen automatically from your mastery level" : "Chosen by you"}>
                {modeLabel}
                {meta.modeWasAuto && meta.mastery != null ? ` · auto (${Math.round(meta.mastery * 100)}% mastery)` : ""}
              </span>
            )}
            {meta.guard?.checked && (
              <span
                className={clsx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px]", meta.guard.leaked ? "bg-warn-soft text-warn" : "bg-good-soft text-good")}
                title={meta.guard.leaked ? `First draft gave too much away and was rewritten (${meta.guard.reason ?? ""})` : "Checked by a second AI: no solution leaked"}
              >
                <ShieldCheck className="h-3 w-3" />
                {meta.guard.leaked ? `Answer-leak blocked · rewritten ${meta.guard.regenerated}×` : "Answer-checked"}
              </span>
            )}
            {meta.citations?.map((c) => (
              <button
                key={c.n}
                onClick={() => setOpen(open === c.n ? null : c.n)}
                className={clsx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] transition-colors", open === c.n ? "bg-accent text-white" : "bg-accent-soft text-accent hover:bg-accent/25")}
              >
                <BookMarked className="h-3 w-3" />
                {c.n} · {c.title.length > 28 ? c.title.slice(0, 28) + "…" : c.title}, p.{c.page}
              </button>
            ))}
          </div>
        ) : null}
        {open != null && (
          <div className="mt-2 rounded-xl border border-line bg-bg-soft p-3 text-[12.5px] leading-relaxed text-fg-soft animate-fade-in">
            {(() => {
              const c = meta.citations!.find((x) => x.n === open)!;
              return (
                <>
                  <div className="mb-1 text-[11px] font-medium text-muted">
                    {c.title} · page {c.page}
                    {c.heading ? ` · ${c.heading}` : ""}
                  </div>
                  “{c.snippet}
                  {c.snippet.length >= 280 ? "…" : ""}”
                </>
              );
            })()}
          </div>
        )}
      </div>
    </div>
  );
}
