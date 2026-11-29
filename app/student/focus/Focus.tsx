"use client";
import clsx from "clsx";
import { ArrowLeft, Coffee, Droplets, Eye, Headphones, Pause, Play, RotateCcw, SkipForward, StretchHorizontal, Brain, ExternalLink } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Mixer, SOUNDS, chime, type SoundId } from "@/lib/sound";
import { Button, Segmented, Textarea, Dots } from "@/components/ui";

type Phase = "focus" | "break" | "long";
const fmt = (s: number) => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function Focus({ tasks }: { tasks: { title: string; href: string }[] }) {
  const [method, setMethod] = useState<"pomodoro" | "flowtime">("pomodoro");
  const [focusMin, setFocusMin] = useState(25);
  const [breakMin, setBreakMin] = useState(5);
  const [phase, setPhase] = useState<Phase>("focus");
  const [running, setRunning] = useState(false);
  const [left, setLeft] = useState(25 * 60);
  const [elapsed, setElapsed] = useState(0);
  const [cycles, setCycles] = useState(0);
  const [task, setTask] = useState(tasks[0]?.title ?? "");
  const [soundsOpen, setSoundsOpen] = useState(false);
  const [vols, setVols] = useState<Record<SoundId, number>>({ rain: 0, white: 0, pink: 0, brown: 0, waves: 0, binaural: 0 });
  const [recall, setRecall] = useState<{ question: string; answer: string } | null>(null);
  const [recallLoading, setRecallLoading] = useState(false);
  const [recallText, setRecallText] = useState("");
  const [showAns, setShowAns] = useState(false);
  const [todayMin, setTodayMin] = useState(0);
  const mixer = useRef<Mixer | null>(null);
  const logged = useRef(0); // focus seconds not yet logged

  useEffect(() => () => mixer.current?.close(), []);

  const logFocus = useCallback(() => {
    const s = logged.current;
    if (s < 30) return;
    logged.current = 0;
    api("/api/sessions", { type: "focus", seconds: s }).catch(() => {});
    setTodayMin((m) => m + Math.round(s / 60));
  }, []);

  const startBreak = useCallback(
    (isLong: boolean, suggested?: number) => {
      logFocus();
      chime();
      setPhase(isLong ? "long" : "break");
      setLeft((suggested ?? (isLong ? 15 : breakMin)) * 60);
      setRecall(null);
      setRecallText("");
      setShowAns(false);
      setRunning(true);
    },
    [breakMin, logFocus],
  );

  const endBreak = useCallback(async () => {
    chime();
    setPhase("focus");
    setLeft(focusMin * 60);
    setElapsed(0);
    setRunning(false);
    // free retrieval practice after the break
    setRecallLoading(true);
    try {
      setRecall(await api<{ question: string; answer: string }>("/api/focus/recall", { topic: "" }));
    } catch {
      setRecall(null);
    } finally {
      setRecallLoading(false);
    }
  }, [focusMin]);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      if (phase === "focus") {
        logged.current += 1;
        if (method === "flowtime") {
          setElapsed((e) => e + 1);
          return;
        }
      }
      setLeft((l) => Math.max(0, l - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [running, phase, method]);

  // phase transitions when a countdown reaches zero
  useEffect(() => {
    if (!running || left > 0 || (phase === "focus" && method === "flowtime")) return;
    if (phase === "focus") {
      const c = cycles + 1;
      setCycles(c);
      startBreak(c % 4 === 0);
    } else endBreak();
  }, [left, running, phase, method, cycles, startBreak, endBreak]);

  useEffect(() => {
    const flush = setInterval(logFocus, 60_000);
    return () => {
      clearInterval(flush);
      logFocus();
    };
  }, [logFocus]);

  const setVol = (id: SoundId, v: number) => {
    if (!mixer.current) mixer.current = new Mixer();
    mixer.current.setVolume(id, v);
    setVols((x) => ({ ...x, [id]: v }));
  };
  const anySound = Object.values(vols).some((v) => v > 0);

  const reset = () => {
    logFocus();
    setRunning(false);
    setPhase("focus");
    setLeft(focusMin * 60);
    setElapsed(0);
  };

  const display = phase === "focus" && method === "flowtime" ? fmt(elapsed) : fmt(left);
  const total = phase === "focus" ? focusMin * 60 : (phase === "long" ? 15 : breakMin) * 60;
  const progress = phase === "focus" && method === "flowtime" ? (elapsed % 3600) / 3600 : 1 - left / total;
  const onBreak = phase !== "focus";

  return (
    <div className={clsx("relative flex min-h-screen flex-col transition-colors duration-1000", onBreak ? "bg-surface-2" : "bg-bg")}>
      <header className="flex items-center justify-between px-5 py-4">
        <Link href="/student" onClick={logFocus} className="inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-[13px] text-muted hover:bg-surface hover:text-fg">
          <ArrowLeft className="h-4 w-4" /> Leave focus
        </Link>
        <div className="flex items-center gap-3 text-[12.5px] text-faint">
          {todayMin > 0 && <span>{todayMin} min focused</span>}
          <span>
            {cycles} session{cycles === 1 ? "" : "s"}
          </span>
        </div>
        <button
          onClick={() => setSoundsOpen((o) => !o)}
          className={clsx("inline-flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px]", anySound ? "bg-accent-soft text-accent" : "text-muted hover:bg-surface hover:text-fg")}
        >
          <Headphones className="h-4 w-4" /> Sounds{anySound ? " on" : ""}
        </button>
      </header>

      <main className="flex flex-1 flex-col items-center justify-center px-6 pb-16">
        {!onBreak && (
          <div className="mb-10 w-full max-w-md text-center">
            <input
              value={task}
              onChange={(e) => setTask(e.target.value)}
              placeholder="What are you working on?"
              className="w-full bg-transparent text-center text-[17px] text-fg-soft placeholder:text-faint focus:outline-none"
            />
            {tasks.length > 0 && !running && (
              <div className="mt-3 flex flex-wrap justify-center gap-1.5">
                {tasks.map((t) => (
                  <button key={t.title} onClick={() => setTask(t.title)} className={clsx("rounded-md border px-3 py-1 text-[12px]", task === t.title ? "border-accent/50 text-fg" : "border-line text-faint hover:text-fg")}>
                    {t.title}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {onBreak && (
          <div className="mb-8 text-center animate-fade-in">
            <div className="text-[13px] font-medium uppercase tracking-[0.12em] text-good">{phase === "long" ? "Long break" : "Break"}</div>
            <p className="mt-2 text-[15px] text-muted">Step away from the screen. Your brain consolidates while you rest.</p>
          </div>
        )}

        <div className="relative">
          <svg width="300" height="300" className="-rotate-90">
            <circle cx="150" cy="150" r="140" stroke="#e2ddd3" strokeWidth="4" fill="none" />
            <circle
              cx="150"
              cy="150"
              r="140"
              stroke={onBreak ? "#2f6b4f" : "#1f3d33"}
              strokeWidth="4"
              fill="none"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 140}
              strokeDashoffset={2 * Math.PI * 140 * (1 - progress)}
              style={{ transition: "stroke-dashoffset 1s linear" }}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <div className="font-mono text-[64px] font-light tabular-nums tracking-tight">{display}</div>
            <div className="mt-1 text-[12.5px] text-faint">{onBreak ? "until focus" : method === "flowtime" ? "focusing" : "focus"}</div>
          </div>
        </div>

        <div className="mt-10 flex items-center gap-3">
          <button onClick={reset} className="rounded-full p-3 text-faint hover:bg-surface hover:text-fg" title="Reset">
            <RotateCcw className="h-5 w-5" />
          </button>
          <button
            onClick={() => setRunning((r) => !r)}
            className={clsx("flex h-16 w-16 items-center justify-center rounded-full text-white transition-colors", onBreak ? "bg-good" : "bg-accent hover:bg-accent-strong")}
            aria-label={running ? "Pause" : "Start"}
          >
            {running ? <Pause className="h-7 w-7" /> : <Play className="ml-1 h-7 w-7" />}
          </button>
          <button
            onClick={() => (onBreak ? endBreak() : method === "flowtime" ? startBreak(false, Math.max(3, Math.round(elapsed / 60 / 5))) : startBreak((cycles + 1) % 4 === 0))}
            className="rounded-full p-3 text-faint hover:bg-surface hover:text-fg"
            title={onBreak ? "Skip break" : method === "flowtime" ? "Take a break now" : "Skip to break"}
          >
            {method === "flowtime" && !onBreak ? <Coffee className="h-5 w-5" /> : <SkipForward className="h-5 w-5" />}
          </button>
        </div>

        {!running && !onBreak && elapsed === 0 && left === focusMin * 60 && (
          <div className="mt-10 flex flex-col items-center gap-4 animate-fade-in">
            <Segmented
              value={method}
              onChange={(m) => {
                setMethod(m);
                setLeft(focusMin * 60);
                setElapsed(0);
              }}
              options={[
                { value: "pomodoro", label: "Pomodoro" },
                { value: "flowtime", label: "Flowtime" },
              ]}
            />
            {method === "pomodoro" ? (
              <div className="flex items-center gap-4 text-[12.5px] text-muted">
                <label className="flex items-center gap-2">
                  Focus
                  <select value={focusMin} onChange={(e) => (setFocusMin(+e.target.value), setLeft(+e.target.value * 60))} className="rounded-md border border-line bg-surface px-2 py-1 text-fg">
                    {[15, 20, 25, 30, 45, 50].map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex items-center gap-2">
                  Break
                  <select value={breakMin} onChange={(e) => setBreakMin(+e.target.value)} className="rounded-md border border-line bg-surface px-2 py-1 text-fg">
                    {[3, 5, 10].map((m) => (
                      <option key={m} value={m}>
                        {m} min
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            ) : (
              <p className="max-w-xs text-center text-[12.5px] text-faint">Work as long as you're in the flow and break when you choose. Suggested break: about 1/5 of the time you worked.</p>
            )}
          </div>
        )}

        {onBreak && (
          <div className="mt-10 grid w-full max-w-lg grid-cols-3 gap-2 animate-fade-in">
            {[
              { icon: StretchHorizontal, t: "Stretch" },
              { icon: Droplets, t: "Drink water" },
              { icon: Eye, t: "Look far away" },
            ].map((x) => (
              <div key={x.t} className="flex flex-col items-center gap-2 rounded-xl border border-good/15 bg-good-soft p-4 text-[12.5px] text-fg-soft">
                <x.icon className="h-5 w-5 text-good" /> {x.t}
              </div>
            ))}
          </div>
        )}

        {!onBreak && (recall || recallLoading) && (
          <div className="mt-10 w-full max-w-lg rounded-xl border border-line bg-surface p-5 animate-rise">
            <div className="mb-2 flex items-center gap-2 text-[12px] font-medium text-accent">
              <Brain className="h-4 w-4" /> Quick recall before you continue
            </div>
            {recallLoading ? (
              <Dots />
            ) : (
              recall && (
                <>
                  <div className="text-[15px]">{recall.question}</div>
                  <Textarea rows={2} className="mt-3" placeholder="Answer from memory…" value={recallText} onChange={(e) => setRecallText(e.target.value)} />
                  <div className="mt-3 flex items-center justify-between">
                    {showAns ? <div className="text-[13px] text-muted">{recall.answer}</div> : <span />}
                    {!showAns ? (
                      <Button size="sm" variant="secondary" onClick={() => setShowAns(true)} disabled={!recallText.trim()}>
                        Check
                      </Button>
                    ) : (
                      <Button size="sm" onClick={() => (setRecall(null), setRunning(true))}>
                        Start focusing
                      </Button>
                    )}
                  </div>
                </>
              )
            )}
          </div>
        )}

        {!running && !onBreak && tasks.find((t) => t.title === task) && (
          <Link href={tasks.find((t) => t.title === task)!.href} className="mt-6 inline-flex items-center gap-1.5 text-[12.5px] text-faint hover:text-fg">
            Open “{task}” <ExternalLink className="h-3 w-3" />
          </Link>
        )}
      </main>

      {soundsOpen && (
        <div className="absolute right-4 top-16 z-20 w-80 rounded-xl border border-line bg-surface p-5 shadow-pop animate-rise">
          <div className="mb-1 text-[14px] font-medium">Sound mixer</div>
          <p className="mb-4 text-[11.5px] leading-relaxed text-muted">
            Optional. Sounds can mask background noise and help some people relax, but research on improving learning is mixed (noise helped some learners with attention difficulties and slightly hurt others). Silence is a fine default.
          </p>
          <div className="space-y-3.5">
            {SOUNDS.map((s) => (
              <div key={s.id}>
                <div className="mb-1 flex justify-between text-[12.5px]">
                  <span className={vols[s.id] > 0 ? "text-fg" : "text-fg-soft"}>{s.label}</span>
                  <span className="text-[11px] text-faint">{s.note}</span>
                </div>
                <input type="range" min={0} max={1} step={0.05} value={vols[s.id]} onChange={(e) => setVol(s.id, +e.target.value)} className="w-full" aria-label={`${s.label} volume`} />
              </div>
            ))}
          </div>
          {anySound && (
            <button
              onClick={() => {
                mixer.current?.stopAll();
                setVols({ rain: 0, white: 0, pink: 0, brown: 0, waves: 0, binaural: 0 });
              }}
              className="mt-4 text-[12px] text-muted hover:text-fg"
            >
              Mute all
            </button>
          )}
        </div>
      )}
    </div>
  );
}
