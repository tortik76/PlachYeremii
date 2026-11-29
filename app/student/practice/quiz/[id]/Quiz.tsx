"use client";
import clsx from "clsx";
import { ArrowLeft, ArrowRight, CheckCircle2, CircleX, Lightbulb, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { api } from "@/lib/client";
import { Markdown } from "@/components/Markdown";
import { Bar, Button, Empty, LinkButton, Textarea } from "@/components/ui";

export type QuizQ = { id: string; type: "mcq" | "short" | "parsons"; prompt: string; options: string[] };
type Result = { correct: boolean; correctAnswer: string; feedback: string; misconception: { tag: string; label: string; description: string } | null; hypercorrection: boolean; mastery: { before: number; after: number } | null };

const CONF = ["Guessing", "Unsure", "Fairly sure", "Certain"];

function parseLines(s: string): string[] {
  try {
    const x = JSON.parse(s);
    return Array.isArray(x) ? x.map(String) : [];
  } catch {
    return [];
  }
}

export function Quiz({ title, questions, kind, skillId }: { title: string; questions: QuizQ[]; kind: "quiz" | "pretest" | "posttest"; skillId: string | null }) {
  const [i, setI] = useState(0);
  const [answer, setAnswer] = useState("");
  const [order, setOrder] = useState<string[]>([]);
  const [conf, setConf] = useState<number | null>(null);
  const [res, setRes] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<{ correct: boolean; conf: number | null }[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const isTest = kind !== "quiz";
  const q = questions[i];
  const done = i >= questions.length;
  const hasAnswer = q?.type === "parsons" ? order.length > 0 : !!answer.trim();

  const submit = async () => {
    if (!hasAnswer || busy) return;
    setBusy(true);
    setErr(null);
    try {
      const payload = q.type === "parsons" ? JSON.stringify(order) : answer;
      const r = await api<Result>("/api/practice/answer", { itemId: q.id, answer: payload, confidence: conf, kind });
      setRes(r);
      const nl = [...log, { correct: r.correct, conf }];
      setLog(nl);
      if (isTest && i === questions.length - 1 && skillId)
        await api("/api/practice/test-result", { skillId, kind: kind === "pretest" ? "pre" : "post", score: nl.filter((x) => x.correct).length / questions.length });
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const next = () => {
    setI((x) => x + 1);
    setAnswer("");
    setOrder([]);
    setConf(null);
    setRes(null);
  };

  if (!questions.length)
    return (
      <div className="mx-auto max-w-2xl">
        <Empty title="No questions here yet" text="Your teacher may still be reviewing them." action={<LinkButton href="/student/practice">Back</LinkButton>} />
      </div>
    );

  const score = log.filter((x) => x.correct).length;
  const confident = log.filter((x) => (x.conf ?? 0) >= 3);
  const confAcc = confident.length ? confident.filter((x) => x.correct).length / confident.length : null;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/student/practice" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{title}</h1>
        {!done && <span className="ml-auto text-[13px] text-muted">{i + 1} / {questions.length}</span>}
      </div>
      <Bar value={(i + (res ? 1 : 0)) / questions.length} color="#8b7bff" className="mb-8" />

      {!done && q && (
        <div key={q.id} className="animate-rise">
          <Markdown className="text-[17px] leading-relaxed">{q.prompt}</Markdown>

          <div className="mt-6">
            {q.type === "parsons" ? (
              <Parsons pool={q.options} order={order} setOrder={setOrder} disabled={!!res} model={res ? parseLines(res.correctAnswer) : undefined} />
            ) : q.type === "mcq" ? (
              <div className="space-y-2">
                {q.options.map((o) => {
                  const picked = answer === o;
                  const isRight = res && o === res.correctAnswer;
                  const isWrongPick = res && picked && !res.correct;
                  return (
                    <button
                      key={o}
                      disabled={!!res}
                      onClick={() => setAnswer(o)}
                      className={clsx(
                        "flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-[14.5px] transition-colors",
                        isRight ? "border-good/60 bg-good-soft" : isWrongPick ? "border-bad/60 bg-bad-soft" : picked ? "border-accent/60 bg-accent-soft" : "border-line bg-surface hover:bg-surface-2",
                      )}
                    >
                      <span className={clsx("h-4 w-4 shrink-0 rounded-full border-2", picked ? "border-accent bg-accent" : "border-line")} />
                      <Markdown className="flex-1 text-[14.5px]">{o}</Markdown>
                      {isRight && <CheckCircle2 className="h-4 w-4 text-good" />}
                      {isWrongPick && <CircleX className="h-4 w-4 text-bad" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <Textarea rows={4} disabled={!!res} placeholder="Explain in your own words…" value={answer} onChange={(e) => setAnswer(e.target.value)} />
            )}
          </div>

          {!res && (
            <div className="mt-6">
              <div className="mb-2 text-[12.5px] text-muted">How sure are you?</div>
              <div className="grid grid-cols-4 gap-1.5">
                {CONF.map((c, k) => (
                  <button
                    key={c}
                    onClick={() => setConf(k + 1)}
                    className={clsx("rounded-lg border px-2 py-2 text-[12.5px] transition-colors", conf === k + 1 ? "border-accent/60 bg-accent-soft text-fg" : "border-line text-muted hover:text-fg")}
                  >
                    {c}
                  </button>
                ))}
              </div>
              {err && <p className="mt-3 text-sm text-bad">{err}</p>}
              <Button size="lg" className="mt-5 w-full" onClick={submit} loading={busy} disabled={!hasAnswer}>
                Check answer
              </Button>
            </div>
          )}

          {res && (
            <div className="mt-6 space-y-3 animate-rise">
              <div className={clsx("rounded-2xl border p-4", res.correct ? "border-good/30 bg-good-soft" : "border-bad/30 bg-bad-soft")}>
                <div className={clsx("mb-1 flex items-center gap-2 font-medium", res.correct ? "text-good" : "text-bad")}>
                  {res.correct ? <CheckCircle2 className="h-4 w-4" /> : <CircleX className="h-4 w-4" />}
                  {res.correct ? "Correct" : "Not quite"}
                </div>
                {res.feedback && <Markdown className="text-[14px]">{res.feedback}</Markdown>}
                {!res.correct && q.type === "parsons" && parseLines(res.correctAnswer).length > 0 && (
                  <details className="mt-2 text-[13px] text-muted">
                    <summary className="cursor-pointer">Show the correct order</summary>
                    <div className="mt-2 space-y-1">
                      {parseLines(res.correctAnswer).map((l, k) => (
                        <div key={k} className="rounded-lg bg-bg-soft px-2.5 py-1 font-mono text-[12.5px] text-fg-soft">
                          <span className="mr-2 text-faint">{k + 1}.</span>
                          {l}
                        </div>
                      ))}
                    </div>
                  </details>
                )}
                {!res.correct && q.type === "short" && (
                  <details className="mt-2 text-[13px] text-muted">
                    <summary className="cursor-pointer">Show a model answer</summary>
                    <div className="mt-1">{res.correctAnswer}</div>
                  </details>
                )}
              </div>
              {res.misconception && (
                <div className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
                  <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  <div>
                    <div className="text-[13.5px] font-medium">Common mix-up: {res.misconception.label}</div>
                    <div className="mt-0.5 text-[13px] text-muted">{res.misconception.description}</div>
                  </div>
                </div>
              )}
              {res.hypercorrection && (
                <div className="flex gap-3 rounded-2xl border border-warn/30 bg-warn-soft p-4 text-[13px] text-fg-soft">
                  <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  You were certain, but this was wrong. That's actually great news: confident mistakes are the easiest to fix once you see why. We'll ask you again in a few hours.
                </div>
              )}
              <Button size="lg" className="w-full" onClick={next}>
                {i === questions.length - 1 ? "See results" : "Next question"} <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      )}

      {done && (
        <div className="py-8 text-center animate-rise">
          <div className="text-5xl font-semibold tracking-tight">
            {score}
            <span className="text-faint">/{questions.length}</span>
          </div>
          <p className="mt-2 text-[14px] text-muted">{isTest ? `Saved as your ${kind === "pretest" ? "pre-test" : "post-test"} score. Compare them in Progress.` : "Missed questions were added to your spaced review queue."}</p>
          {confAcc != null && (
            <div className="mx-auto mt-6 max-w-sm rounded-2xl border border-line bg-surface p-4 text-left">
              <div className="text-[12.5px] text-muted">Calibration</div>
              <div className="mt-1 text-[14px]">
                When you felt sure, you were right <span className="font-semibold">{Math.round(confAcc * 100)}%</span> of the time.
                {confAcc < 0.7 ? " Slow down on the questions you feel sure about." : " Your confidence is well calibrated."}
              </div>
            </div>
          )}
          <div className="mt-8 flex justify-center gap-2">
            <LinkButton href="/student/practice" variant="secondary">
              Back to practice
            </LinkButton>
            <LinkButton href="/student/progress">See progress</LinkButton>
          </div>
        </div>
      )}
    </div>
  );
}

/** Parsons problem: drag shuffled lines into the correct order (or tap + arrow buttons on touch). */
function Parsons({ pool, order, setOrder, disabled, model }: { pool: string[]; order: string[]; setOrder: (x: string[]) => void; disabled?: boolean; model?: string[] }) {
  const drag = useRef<{ line: string; from: "pool" | number } | null>(null);
  const [hover, setHover] = useState<number | "pool" | null>(null);
  const remaining = pool.filter((l) => !order.includes(l));
  const endDrag = () => {
    drag.current = null;
    setHover(null);
  };

  const dropSolution = (i: number) => {
    const d = drag.current;
    if (!d || disabled) return;
    if (d.from === "pool") {
      const x = [...order];
      x.splice(Math.min(i, x.length), 0, d.line);
      setOrder(x);
    } else {
      const x = [...order];
      const [l] = x.splice(d.from, 1);
      x.splice(d.from < i ? i - 1 : i, 0, l);
      setOrder(x);
    }
    endDrag();
  };

  const dropPool = () => {
    const d = drag.current;
    if (!d || disabled) return;
    if (typeof d.from === "number") setOrder(order.filter((_, k) => k !== d.from));
    endDrag();
  };

  const mini = "rounded-md p-1 text-[13px] leading-none text-muted hover:bg-surface-2 hover:text-fg disabled:opacity-25";

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div
        onDragOver={(e) => {
          if (drag.current) {
            e.preventDefault();
            setHover("pool");
          }
        }}
        onDrop={(e) => {
          e.preventDefault();
          dropPool();
        }}
        className={clsx("min-h-28 rounded-2xl border-2 border-dashed p-2 transition-colors", hover === "pool" ? "border-accent/50 bg-accent-soft" : "border-line bg-bg-soft")}
      >
        <div className="mb-1.5 px-1 text-[11.5px] font-medium uppercase tracking-wide text-faint">Lines</div>
        <div className="space-y-1.5">
          {remaining.map((l) => (
            <div
              key={l}
              draggable={!disabled}
              onDragStart={(e) => {
                drag.current = { line: l, from: "pool" };
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={endDrag}
              onClick={() => !disabled && setOrder([...order, l])}
              className={clsx(
                "cursor-grab select-none rounded-xl border border-line bg-surface px-3 py-2 font-mono text-[12.5px] transition-colors hover:border-accent/50 active:cursor-grabbing",
                disabled && "cursor-default opacity-70",
              )}
            >
              {l}
            </div>
          ))}
          {!remaining.length && <div className="px-1 py-2 text-[12px] text-faint">All lines used</div>}
        </div>
      </div>

      <div className={clsx("min-h-28 rounded-2xl border-2 border-dashed p-2 transition-colors", hover === order.length && drag.current ? "border-accent/50 bg-accent-soft" : "border-line bg-bg-soft")}>
        <div className="mb-1.5 px-1 text-[11.5px] font-medium uppercase tracking-wide text-faint">Your solution</div>
        <div className="space-y-1.5">
          {order.map((l, i) => {
            const state = model ? (model[i] === l ? "good" : "bad") : null;
            return (
              <div
                key={`${l}·${i}`}
                draggable={!disabled}
                onDragStart={(e) => {
                  drag.current = { line: l, from: i };
                  e.dataTransfer.effectAllowed = "move";
                }}
                onDragEnd={endDrag}
                onDragOver={(e) => {
                  if (drag.current) {
                    e.preventDefault();
                    setHover(i);
                  }
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  dropSolution(i);
                }}
                className={clsx(
                  "flex items-center gap-2 rounded-xl border px-2 py-1.5 font-mono text-[12.5px] transition-colors",
                  state === "good" ? "border-good/60 bg-good-soft" : state === "bad" ? "border-bad/60 bg-bad-soft" : hover === i ? "border-accent/60 bg-accent-soft" : "border-line bg-surface",
                )}
              >
                <span className="w-4 shrink-0 text-center font-sans text-[10.5px] text-faint">{i + 1}</span>
                <span className="min-w-0 flex-1 whitespace-pre-wrap break-words">{l}</span>
                {!disabled && (
                  <span className="flex shrink-0 items-center">
                    <button className={mini} disabled={i === 0} aria-label="Move up" onClick={() => { const x = [...order]; [x[i - 1], x[i]] = [x[i], x[i - 1]]; setOrder(x); }}>↑</button>
                    <button className={mini} disabled={i === order.length - 1} aria-label="Move down" onClick={() => { const x = [...order]; [x[i + 1], x[i]] = [x[i], x[i + 1]]; setOrder(x); }}>↓</button>
                    <button className={mini} aria-label="Remove" onClick={() => setOrder(order.filter((_, k) => k !== i))}>✕</button>
                  </span>
                )}
              </div>
            );
          })}
          <div
            onDragOver={(e) => {
              if (drag.current) {
                e.preventDefault();
                setHover(order.length);
              }
            }}
            onDrop={(e) => {
              e.preventDefault();
              dropSolution(order.length);
            }}
            className={clsx(
              "flex min-h-10 items-center justify-center rounded-xl border-2 border-dashed px-3 py-1.5 text-center text-[12px] transition-colors",
              hover === order.length && drag.current ? "border-accent/50 bg-accent-soft text-fg" : "border-line text-faint",
            )}
          >
            {order.length ? "Drop a line here to move it" : "Drag lines here — or tap a line to add it"}
          </div>
        </div>
      </div>
    </div>
  );
}
