"use client";
import clsx from "clsx";
import {
  ArrowLeft,
  ArrowUp,
  CheckCircle2,
  ChevronDown,
  CircleX,
  Hand,
  Lightbulb,
  Lock,
  MessageCircleQuestion,
  Play,
  RotateCcw,
  Sparkles,
  Terminal,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api } from "@/lib/client";
import { usePython, type RunOutput } from "@/lib/usePython";
import { useAssignmentDraft } from "@/lib/useAssignmentDraft";
import { HINT_LEVELS } from "@/lib/mastery";
import { CodeEditor } from "@/components/CodeEditor";
import { Markdown } from "@/components/Markdown";
import { Message, type ChatMsg } from "@/components/chat/Message";
import { Badge, Bar, Button, Dots, LinkButton, Modal, Segmented, Textarea } from "@/components/ui";

type A = { id: string; title: string; promptMd: string; starter: string; tests: { name: string; code: string }[]; policy: string; dueAt: number; skillId: string; skillName: string };
type Init = { attempts: number; hintLevelUsed: number; allowed: number; completed: boolean; mastery: number; helpRequested: boolean };

const CONF = [
  { v: 1, label: "Guessing" },
  { v: 2, label: "Unsure" },
  { v: 3, label: "Fairly sure" },
  { v: 4, label: "Certain" },
];

export function Workspace({ a, studentId, initialCode, initial, chatId: initialChatId, messages: initialMessages }: { a: A; studentId: string; initialCode: string; initial: Init; chatId: string | null; messages: ChatMsg[] }) {
  const router = useRouter();
  const py = usePython();
  const draft = useAssignmentDraft(studentId, a.id, initialCode);
  const { code } = draft;
  const setCode = (value: string) => { draft.setCode(value); setOut(null); };
  const [out, setOut] = useState<RunOutput | null>(null);
  const [asking, setAsking] = useState(false);
  const [running, setRunning] = useState(false);
  const [attempts, setAttempts] = useState(initial.attempts);
  const [allowed, setAllowed] = useState(initial.allowed);
  const [hintUsed, setHintUsed] = useState(initial.hintLevelUsed);
  const [completed, setCompleted] = useState(initial.completed);
  const [chatId, setChatId] = useState(initialChatId);
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ tone: "warn" | "accent"; text: string } | null>(null);
  const [celebrate, setCelebrate] = useState<{ before: number; after: number } | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpRequested, setHelpRequested] = useState(initial.helpRequested);
  const [taskOpen, setTaskOpen] = useState(true);
  const [tab, setTab] = useState<"code" | "tutor">("code");
  const [err, setErr] = useState<string | null>(null);
  const started = useRef(Date.now());
  const bottom = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const testsSummary = (o: RunOutput | null) =>
    o ? [o.error ? `ERROR: ${o.error}` : null, ...o.results.map((r) => `${r.passed ? "PASS" : "FAIL"} ${r.name}${r.error ? ` — ${r.error}` : ""}`), o.stdout ? `stdout: ${o.stdout.slice(0, 500)}` : null].filter(Boolean).join("\n") : "not run yet";

  const run = async (confidence: number | null) => {
    setAsking(false);
    setRunning(true);
    setNotice(null);
    setErr(null);
    const o = await py.run(code, a.tests);
    setOut(o);
    try {
      const r = await api<{
        results: RunOutput["results"];
        allPassed: boolean;
        firstCompletion: boolean;
        attempts: number;
        mastery: { before: number; after: number | null };
        misconception: { tag: string; label: string } | null;
        question: string | null;
        hypercorrection: boolean;
        hintAllowed: number;
      }>(`/api/assignments/${a.id}/attempt`, { code, results: o.results, confidence, durationS: Math.round((Date.now() - started.current) / 1000) });
      setAttempts(r.attempts);
      setAllowed(r.hintAllowed);
      if (!draft.isCurrent(code)) {
        setNotice({ tone: "warn", text: "Your code changed while the previous version was being verified. Run tests again for the latest version." });
        return;
      }
      // The server's pass/fail is authoritative. Its error text is terse ("AssertionError"), so when the browser run
      // agrees that a test failed, keep the browser's detailed message (e.g. "expected 6, got 4").
      setOut({
        ...o,
        results: r.results.map((s, i) => {
          const local = o.results[i];
          return !s.passed && local && local.name === s.name && !local.passed && local.error ? { ...s, error: local.error } : s;
        }),
      });
      if (r.allPassed) {
        if (r.firstCompletion) {
          setCompleted(true);
          setCelebrate({ before: r.mastery.before, after: r.mastery.after ?? r.mastery.before });
        } else setNotice({ tone: "accent", text: "Still passing. Nice! Try to make your solution simpler, or explain it to Sam." });
      } else {
        if (r.hypercorrection) setNotice({ tone: "warn", text: "You were certain, but a test failed. Confident mistakes are where you learn the most. We'll bring this topic back for a quick re-check soon." });
        if (r.question)
          setMessages((m) => [...m, { id: "dx" + Date.now(), role: "assistant", content: r.question!, meta: { mode: "socratic" } }]);
      }
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setRunning(false);
    }
  };

  const hint = async (level: number) => {
    setBusy("hint");
    setErr(null);
    setTab("tutor");
    try {
      const r = await api<{ chatId: string; message: ChatMsg; allowed: number }>("/api/tutor/hint", { assignmentId: a.id, level, code, tests: testsSummary(out) });
      setChatId(r.chatId);
      setMessages((m) => [...m, { id: "hr" + Date.now(), role: "user", content: `💡 Hint ${level}, please` }, r.message]);
      setHintUsed((h) => Math.max(h, level));
      setAllowed(r.allowed);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const send = async () => {
    const msg = input.trim();
    if (!msg || busy) return;
    setInput("");
    setErr(null);
    setMessages((m) => [...m, { id: "u" + Date.now(), role: "user", content: msg }]);
    setBusy("chat");
    try {
      const r = await api<{ chatId: string; message: ChatMsg }>("/api/tutor/chat", { chatId, message: msg, mode: "auto", assignmentId: a.id, code, tests: testsSummary(out) });
      setChatId(r.chatId);
      setMessages((m) => [...m, r.message]);
    } catch (e) {
      setErr((e as Error).message);
      setInput(msg);
    } finally {
      setBusy(null);
    }
  };

  const passed = out?.results.filter((r) => r.passed).length ?? 0;
  const days = Math.ceil((a.dueAt - Date.now()) / 86_400_000);

  const tutorPanel = (
    <div className="flex h-full min-h-0 flex-col rounded-2xl border border-line bg-surface">
      {/* Hint ladder */}
      <div className="border-b border-line-soft p-4">
        <div className="mb-2.5 flex items-center justify-between">
          <div className="text-[13px] font-medium">Hint ladder</div>
          <div className="text-[11.5px] text-faint">
            {attempts} attempt{attempts === 1 ? "" : "s"}
          </div>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {HINT_LEVELS.map((h) => {
            const unlocked = h.level <= allowed;
            const used = h.level <= hintUsed;
            return (
              <button
                key={h.level}
                disabled={!unlocked || busy === "hint"}
                onClick={() => hint(h.level)}
                title={unlocked ? h.name : `Unlocks ${h.unlock}`}
                className={clsx(
                  "flex flex-col items-start gap-0.5 rounded-xl border px-2.5 py-2 text-left transition-colors",
                  used ? "border-warn/30 bg-warn-soft" : unlocked ? "border-accent/40 bg-accent-soft hover:bg-accent/20" : "border-line-soft bg-bg-soft opacity-60",
                )}
              >
                <span className={clsx("flex items-center gap-1 text-[11px] font-semibold", used ? "text-warn" : unlocked ? "text-accent-strong" : "text-faint")}>
                  {unlocked ? <Lightbulb className="h-3 w-3" /> : <Lock className="h-3 w-3" />} Hint {h.level}
                </span>
                <span className="text-[11px] leading-tight text-muted">{h.name}</span>
              </button>
            );
          })}
        </div>
        {allowed === 0 && <p className="mt-2 text-[11.5px] text-faint">Run your code once to unlock the first hint. Trying first helps you learn.</p>}
        {hintUsed >= 3 && !completed && (
          <button onClick={() => setHelpOpen(true)} disabled={helpRequested} className="mt-2.5 flex w-full items-center justify-center gap-2 rounded-xl border border-line py-2 text-[12.5px] text-fg-soft hover:bg-surface-2 disabled:opacity-60">
            <Hand className="h-3.5 w-3.5" /> {helpRequested ? "Your teacher has been notified" : "Still stuck? Ask your teacher"}
          </button>
        )}
      </div>

      {/* Chat */}
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-4">
        {messages.length === 0 && (
          <div className="pt-6 text-center">
            <Sparkles className="mx-auto mb-2 h-5 w-5 text-accent-strong" />
            <div className="text-[13.5px] font-medium">Your tutor</div>
            <p className="mx-auto mt-1 max-w-[260px] text-[12.5px] text-muted">Tell me what you've tried or what confuses you. I can see your code and test results.</p>
          </div>
        )}
        {messages.map((m) => (
          <Message key={m.id} m={m} compact />
        ))}
        {busy && (
          <div className="flex items-center gap-2">
            <Dots /> <span className="text-[12px] text-faint">{busy === "hint" ? "Writing a hint for your code…" : "Thinking…"}</span>
          </div>
        )}
        <div ref={bottom} />
      </div>
      <div className="border-t border-line-soft p-3">
        <div className="flex items-end gap-2 rounded-xl border border-line bg-bg-soft p-1.5 focus-within:border-accent/50">
          <textarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder="Ask about your code…"
            className="max-h-32 flex-1 resize-none bg-transparent px-2 py-1.5 text-[13.5px] placeholder:text-faint focus:outline-none"
          />
          <button onClick={send} disabled={!input.trim() || !!busy} className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent text-white disabled:bg-surface-3 disabled:text-faint" aria-label="Send">
            <ArrowUp className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:h-[calc(100dvh-4.5rem)]">
      {/* header */}
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Link href="/student/assignments" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{a.title}</h1>
        <Badge>{a.skillName}</Badge>
        {a.policy === "socratic-only" && (
          <Badge tone="info">
            <MessageCircleQuestion className="h-3 w-3" /> Socratic only
          </Badge>
        )}
        {completed ? <Badge tone="good">Completed</Badge> : <span className={clsx("text-[12.5px]", days <= 1 ? "text-warn" : "text-muted")}>{days <= 0 ? "Due today" : `Due in ${days} day${days > 1 ? "s" : ""}`}</span>}
      </div>

      <div className="mb-3 lg:hidden">
        <Segmented value={tab} onChange={setTab} options={[{ value: "code", label: "Code" }, { value: "tutor", label: `Tutor${messages.length ? ` · ${messages.length}` : ""}` }]} />
      </div>

      <div className="grid min-h-0 flex-1 gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className={clsx("flex min-h-0 flex-col gap-4 overflow-y-auto pb-2", tab !== "code" && "hidden lg:flex")}>
          {/* task */}
          <div className="rounded-2xl border border-line bg-surface">
            <button onClick={() => setTaskOpen((o) => !o)} className="flex w-full items-center justify-between px-5 py-3.5 text-left">
              <span className="text-[13px] font-medium text-fg-soft">Task</span>
              <ChevronDown className={clsx("h-4 w-4 text-faint transition-transform", taskOpen && "rotate-180")} />
            </button>
            {taskOpen && <Markdown className="border-t border-line-soft px-5 py-4">{a.promptMd}</Markdown>}
          </div>

          {/* editor */}
          <div className="rounded-2xl border border-line bg-surface">
            <div className="flex items-center justify-between border-b border-line-soft px-4 py-2">
              <span className="font-mono text-[12px] text-muted">solution.py</span>
              <button
                onClick={() => confirm("Reset to the starter code?") && setCode(a.starter)}
                className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[12px] text-faint hover:bg-surface-2 hover:text-fg"
              >
                <RotateCcw className="h-3 w-3" /> Reset
              </button>
            </div>
            <div role="status" aria-live="polite" className={clsx("flex flex-wrap items-center gap-2 border-b border-line-soft px-4 py-2 text-[12px]", draft.status === "error" || !draft.localSafe ? "text-warn" : "text-muted")}>
              {draft.recovered && <span>Recovered an unsaved draft from this device.</span>}
              <span>{draft.status === "error" ? (draft.localSafe ? "Server save failed. Unsaved changes are stored on this device." : "Save failed. Changes are not saved on this device.") : draft.status === "saved" ? "Saved to server" : draft.localSafe ? "Unsaved changes stored on this device. Saving to server…" : "Unsaved changes. Local recovery is unavailable."}</span>
              {draft.status === "error" && <button type="button" onClick={draft.retry} className="font-medium underline">Retry save</button>}
            </div>
            <div className="bg-bg-soft/60">
              <CodeEditor value={code} onChange={setCode} />
            </div>
            <div className="relative flex items-center justify-between gap-3 border-t border-line-soft px-4 py-3">
              <span className="text-[12px] text-faint">
                {running ? "Running tests and verifying on the server…" : py.status === "loading" ? "Loading Python (first time only)…" : py.status === "error" ? "Python failed to load. Check your connection." : "Python ready · server verifies completion"}
              </span>
              <Button onClick={() => setAsking((s) => !s)} loading={running} disabled={py.status === "error"}>
                <Play className="h-4 w-4" /> Run tests
              </Button>
              {asking && (
                <div className="absolute bottom-full right-3 z-20 mb-2 w-[300px] rounded-2xl border border-line bg-surface-2 p-4 shadow-2xl animate-rise">
                  <div className="text-[13.5px] font-medium">How sure are you that it passes?</div>
                  <div className="mt-0.5 text-[11.5px] text-muted">Rating your confidence trains your sense of what you really know.</div>
                  <div className="mt-3 grid grid-cols-2 gap-1.5">
                    {CONF.map((c) => (
                      <button key={c.v} onClick={() => run(c.v)} className="rounded-lg border border-line bg-surface px-2 py-2 text-[12.5px] hover:border-accent/50 hover:bg-accent-soft">
                        {c.label}
                      </button>
                    ))}
                  </div>
                  <button onClick={() => run(null)} className="mt-2 w-full text-center text-[11.5px] text-faint hover:text-fg">
                    Skip
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* results */}
          {notice && (
            <div className={clsx("flex gap-3 rounded-xl border px-4 py-3 text-[13px] animate-rise", notice.tone === "warn" ? "border-warn/30 bg-warn-soft text-fg-soft" : "border-accent/30 bg-accent-soft text-fg-soft")}>
              {notice.tone === "warn" ? <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-warn" /> : <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-accent-strong" />}
              {notice.text}
            </div>
          )}
          {err && <div className="rounded-xl bg-bad-soft px-4 py-2.5 text-[13px] text-bad">{err}</div>}
          {out && (
            <div className="rounded-2xl border border-line bg-surface p-4 animate-rise">
              <div className="mb-3 flex items-center justify-between">
                <div className="text-[13px] font-medium">
                  Tests · <span className={passed === a.tests.length ? "text-good" : "text-fg-soft"}>{passed}/{a.tests.length} passing</span>
                </div>
                <Bar value={passed / a.tests.length} className="ml-4 max-w-[160px]" color={passed === a.tests.length ? "#3ccf8e" : "#8b7bff"} />
              </div>
              {out.error && (
                <div className="mb-3 rounded-lg border border-bad/25 bg-bad-soft px-3 py-2 font-mono text-[12px] text-bad">{out.error}</div>
              )}
              <div className="space-y-1.5">
                {out.results.map((r) => (
                  <div key={r.name} className="flex items-start gap-2.5 rounded-lg px-1 py-1">
                    {r.passed ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-good" /> : <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-bad" />}
                    <div className="min-w-0">
                      <div className="text-[13px]">{r.name}</div>
                      {!r.passed && r.error && r.error !== "Code did not run" && <div className="mt-0.5 break-words font-mono text-[11.5px] text-muted">{r.error}</div>}
                    </div>
                  </div>
                ))}
              </div>
              {out.stdout && (
                <div className="mt-3 rounded-lg bg-bg-soft p-3">
                  <div className="mb-1 flex items-center gap-1.5 text-[11px] text-faint">
                    <Terminal className="h-3 w-3" /> Printed output
                  </div>
                  <pre className="whitespace-pre-wrap font-mono text-[12px] text-fg-soft">{out.stdout}</pre>
                </div>
              )}
            </div>
          )}
        </div>

        <div className={clsx("min-h-[520px] lg:min-h-0", tab !== "tutor" && "hidden lg:block")}>{tutorPanel}</div>
      </div>

      <CompletionModal data={celebrate} a={a} onClose={() => (setCelebrate(null), router.refresh())} />
      <HelpModal open={helpOpen} onClose={() => setHelpOpen(false)} assignmentId={a.id} onDone={() => setHelpRequested(true)} />
    </div>
  );
}

function CompletionModal({ data, a, onClose }: { data: { before: number; after: number } | null; a: A; onClose: () => void }) {
  const [learned, setLearned] = useState("");
  const [confusing, setConfusing] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!data) return;
    setW(data.before);
    const t = setTimeout(() => setW(data.after), 350);
    return () => clearTimeout(t);
  }, [data]);
  if (!data) return null;
  const submit = async () => {
    setBusy(true);
    try {
      await api("/api/exit-ticket", { assignmentId: a.id, learned, confusing });
      setSent(true);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={!!data} onClose={onClose} title="">
      <div className="-mt-6 text-center">
        <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-good-soft">
          <CheckCircle2 className="h-8 w-8 text-good" />
        </div>
        <h2 className="text-xl font-semibold">All tests pass!</h2>
        <p className="mt-1 text-[13.5px] text-muted">You solved it yourself. That's what makes it stick.</p>
      </div>
      <div className="mt-6 rounded-xl border border-line bg-bg-soft p-4">
        <div className="mb-2 flex justify-between text-[12.5px]">
          <span className="text-muted">{a.skillName} mastery</span>
          <span className="font-medium">
            {Math.round(data.before * 100)}% → <span className="text-good">{Math.round(data.after * 100)}%</span>
          </span>
        </div>
        <Bar value={w} />
      </div>
      {!sent ? (
        <div className="mt-5 space-y-3">
          <div className="text-[13.5px] font-medium">Quick exit ticket</div>
          <Textarea rows={2} placeholder="In one sentence: what did you learn?" value={learned} onChange={(e) => setLearned(e.target.value)} />
          <Textarea rows={2} placeholder="What's still a bit confusing? (optional)" value={confusing} onChange={(e) => setConfusing(e.target.value)} />
          <div className="flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={onClose}>
              Skip
            </Button>
            <Button className="flex-1" onClick={submit} loading={busy} disabled={!learned.trim() && !confusing.trim()}>
              Send to teacher
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-5 space-y-3">
          <p className="text-center text-[13px] text-good">Thanks! Your teacher will see it.</p>
          <LinkButton href={`/student/tutor?mode=teachback&skill=${a.skillId}`} variant="secondary" className="w-full">
            Lock it in: explain your solution to Sam
          </LinkButton>
          <LinkButton href="/student/assignments" className="w-full">
            Back to assignments
          </LinkButton>
        </div>
      )}
    </Modal>
  );
}

function HelpModal({ open, onClose, assignmentId, onDone }: { open: boolean; onClose: () => void; assignmentId: string; onDone: () => void }) {
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const send = async () => {
    setBusy(true);
    try {
      await api(`/api/assignments/${assignmentId}/help`, { message: msg });
      onDone();
      onClose();
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Ask your teacher">
      <p className="mb-3 text-[13.5px] text-muted">You've used all three hints. That's fine, some things need a human. Your teacher will see your code and this note.</p>
      <Textarea rows={3} autoFocus placeholder="What have you tried, and where are you stuck?" value={msg} onChange={(e) => setMsg(e.target.value)} />
      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={send} loading={busy}>
          Send
        </Button>
      </div>
    </Modal>
  );
}
