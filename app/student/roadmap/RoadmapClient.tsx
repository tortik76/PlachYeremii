"use client";
import clsx from "clsx";
import { Bot, CalendarDays, Check, Layers, ListChecks, Lock, RefreshCw, Trash2, Users, Wand2, Coffee, Code2, FlaskConical } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client";
import { Button, Card, Input, LinkButton, Modal, Ring, masteryColor, Dots } from "@/components/ui";

type S = { id: string; name: string; description: string; col: number; row: number; prereqs: string[]; p: number; status: "locked" | "available" | "in_progress" | "mastered" };
type Plan = { summary: string; days: { date: string; focus: string; tasks: { type: string; title: string; minutes: number; skill: string | null }[] }[] };

const TASK_ICON: Record<string, typeof Bot> = { review: Layers, tutor: Bot, assignment: Code2, quiz: ListChecks, teachback: Users, test: FlaskConical, rest: Coffee };
const TASK_HREF: Record<string, string> = { review: "/student/practice/review", tutor: "/student/tutor", assignment: "/student/assignments", quiz: "/student/practice", teachback: "/student/tutor?mode=teachback", test: "/student/practice", rest: "/student/focus" };

export function RoadmapClient({ skills, plan }: { skills: S[]; plan: { goal: string; targetDate: string; plan: Plan | null } | null }) {
  const router = useRouter();
  const [sel, setSel] = useState<S | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const cols = Math.max(...skills.map((s) => s.col)) + 1;
  const rows = Math.max(...skills.map((s) => s.row)) + 1;
  const byId = useMemo(() => new Map(skills.map((s) => [s.id, s])), [skills]);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const nodeRefs = useRef(new Map<string, HTMLButtonElement>());
  const [boxes, setBoxes] = useState<Record<string, { x: number; y: number; w: number; h: number }>>({});

  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const measure = () => {
      const cr = el.getBoundingClientRect();
      const next: Record<string, { x: number; y: number; w: number; h: number }> = {};
      nodeRefs.current.forEach((node, id) => {
        const r = node.getBoundingClientRect();
        next[id] = { x: r.left - cr.left, y: r.top - cr.top, w: r.width, h: r.height };
      });
      setBoxes(next);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    nodeRefs.current.forEach((n) => ro.observe(n));
    window.addEventListener("resize", measure);
    return () => {
      ro.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [skills]);

  return (
    <div className="space-y-8">
      <Card className="overflow-x-auto p-6">
        <div
          ref={containerRef}
          className="relative mx-auto"
          style={{
            display: "grid",
            gridTemplateColumns: `repeat(${cols}, max-content)`,
            gridTemplateRows: `repeat(${rows}, auto)`,
            columnGap: 56,
            rowGap: 40,
            width: "max-content",
            height: "max-content",
          }}
        >
          <svg className="pointer-events-none absolute inset-0 z-0" width="100%" height="100%">
            {skills.flatMap((s) =>
              s.prereqs.map((pid) => {
                const a = boxes[pid];
                const b = boxes[s.id];
                if (!a || !b) return null;
                const x1 = a.x + a.w;
                const y1 = a.y + a.h / 2;
                const x2 = b.x;
                const y2 = b.y + b.h / 2;
                const distX = x2 - x1;
                const dx = Math.sign(distX) * Math.min(64, Math.abs(distX) * 0.5);
                const ok = (byId.get(pid)?.p ?? 0) >= 0.5;
                return (
                  <path
                    key={pid + s.id}
                    d={`M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`}
                    stroke={ok ? "#8b7bff" : "#2a2f3e"}
                    strokeOpacity={ok ? 0.55 : 1}
                    strokeWidth={2}
                    fill="none"
                    strokeDasharray={ok ? undefined : "6 6"}
                    strokeLinecap="round"
                  />
                );
              }),
            )}
          </svg>
          {skills.map((s) => {
            const locked = s.status === "locked";
            return (
              <button
                key={s.id}
                ref={(n) => {
                  if (n) nodeRefs.current.set(s.id, n);
                  else nodeRefs.current.delete(s.id);
                }}
                onClick={() => setSel(s)}
                className={clsx(
                  "relative z-10 flex min-w-[150px] max-w-[240px] items-center gap-3 rounded-2xl border px-3 py-2.5 text-left transition-all hover:-translate-y-0.5",
                  locked ? "border-dashed border-line bg-bg-soft text-faint" : s.status === "mastered" ? "border-good/40 bg-good-soft" : "border-line bg-surface-2 hover:border-accent/50",
                  sel?.id === s.id && "ring-2 ring-accent",
                )}
                style={{ gridColumn: s.col + 1, gridRow: s.row + 1 }}
              >
                {locked ? (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-dashed border-line">
                    <Lock className="h-4 w-4" />
                  </div>
                ) : s.status === "mastered" ? (
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-good text-[#06210f]">
                    <Check className="h-5 w-5" />
                  </div>
                ) : (
                  <Ring value={s.p} size={40} stroke={3.5}>
                    <span className="text-[10.5px]">{Math.round(s.p * 100)}</span>
                  </Ring>
                )}
                <div className="min-w-0">
                  <div className={clsx("break-words text-[13px] font-medium leading-tight [overflow-wrap:anywhere]", locked ? "text-faint" : "text-fg")}>{s.name}</div>
                  <div className="mt-0.5 text-[11px] text-faint">{locked ? "Locked" : s.status === "mastered" ? "Mastered" : s.status === "available" ? "Ready to start" : "In progress"}</div>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Study plan */}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Study plan</div>
          {plan?.plan && (
            <button onClick={() => setPlanOpen(true)} className="inline-flex items-center gap-1.5 text-[12.5px] text-muted hover:text-fg">
              <RefreshCw className="h-3.5 w-3.5" /> Re-plan
            </button>
          )}
        </div>
        {plan?.plan ? (
          <PlanView plan={plan.plan} goal={plan.goal} target={plan.targetDate} onDelete={async () => (await api("/api/roadmap", undefined, "DELETE"), router.refresh())} />
        ) : (
          <Card className="flex flex-col items-center gap-3 p-8 text-center sm:flex-row sm:text-left">
            <CalendarDays className="h-8 w-8 text-accent-strong" />
            <div className="flex-1">
              <div className="font-medium">Have a test coming up?</div>
              <div className="text-[13.5px] text-muted">Get a day-by-day plan that follows your mastery: weak skills first, spaced reviews, and a practice test before the day.</div>
            </div>
            <Button onClick={() => setPlanOpen(true)}>
              <Wand2 className="h-4 w-4" /> Make my plan
            </Button>
          </Card>
        )}
      </section>

      <SkillModal s={sel} onClose={() => setSel(null)} byId={byId} />
      <PlanModal open={planOpen} onClose={() => setPlanOpen(false)} initial={plan} onDone={() => router.refresh()} />
    </div>
  );
}

function SkillModal({ s, onClose, byId }: { s: S | null; onClose: () => void; byId: Map<string, S> }) {
  if (!s) return null;
  const locked = s.status === "locked";
  return (
    <Modal open={!!s} onClose={onClose} title={s.name}>
      <p className="text-[14px] text-muted">{s.description}</p>
      <div className="mt-5 flex items-center gap-4 rounded-xl border border-line bg-bg-soft p-4">
        <Ring value={s.p} size={54} stroke={4.5}>
          <span className="text-[12px]">{Math.round(s.p * 100)}%</span>
        </Ring>
        <div className="text-[13px]">
          <div className="font-medium">Mastery estimate</div>
          <div className="text-muted">Updated after every attempt (Bayesian Knowledge Tracing). Hinted answers count as partial credit.</div>
        </div>
      </div>
      {s.prereqs.length > 0 && (
        <div className="mt-4">
          <div className="mb-2 text-[12px] text-muted">Builds on</div>
          <div className="flex flex-wrap gap-2">
            {s.prereqs.map((pid) => {
              const p = byId.get(pid)!;
              return (
                <span key={pid} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1 text-[12.5px]">
                  <span className="h-2 w-2 rounded-full" style={{ background: masteryColor(p.p) }} />
                  {p.name} · {Math.round(p.p * 100)}%
                </span>
              );
            })}
          </div>
        </div>
      )}
      {locked ? (
        <p className="mt-5 rounded-xl bg-surface-2 px-4 py-3 text-[13px] text-muted">Get the skills above to 50% to unlock this one. Building on solid foundations makes new topics much easier.</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-2 sm:grid-cols-3">
          <LinkButton href={`/student/tutor?skill=${s.id}`} variant="secondary" size="sm">
            <Bot className="h-4 w-4" /> Tutor
          </LinkButton>
          <LinkButton href={`/student/practice/quiz/skill-${s.id}`} variant="secondary" size="sm">
            <ListChecks className="h-4 w-4" /> Quick quiz
          </LinkButton>
          <LinkButton href={`/student/tutor?mode=teachback&skill=${s.id}`} variant="secondary" size="sm">
            <Users className="h-4 w-4" /> Teach Sam
          </LinkButton>
        </div>
      )}
    </Modal>
  );
}

function PlanModal({ open, onClose, initial, onDone }: { open: boolean; onClose: () => void; initial: { goal: string; targetDate: string } | null; onDone: () => void }) {
  const inTwoWeeks = new Date(Date.now() + 12 * 86_400_000).toISOString().slice(0, 10);
  const [goal, setGoal] = useState(initial?.goal ?? "Python unit test");
  const [date, setDate] = useState(initial?.targetDate ?? inTwoWeeks);
  const [mins, setMins] = useState(30);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/roadmap", { goal, targetDate: date, minutesPerDay: mins });
      onDone();
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal open={open} onClose={onClose} title="Plan toward a goal">
      <div className="space-y-4">
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] text-muted">What are you preparing for?</span>
          <Input value={goal} onChange={(e) => setGoal(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[12.5px] text-muted">When is it?</span>
          <Input type="date" value={date} min={new Date(Date.now() + 86_400_000).toISOString().slice(0, 10)} onChange={(e) => setDate(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1.5 flex justify-between text-[12.5px] text-muted">
            Time per day <span className="text-fg">{mins} min</span>
          </span>
          <input type="range" min={10} max={90} step={5} value={mins} onChange={(e) => setMins(+e.target.value)} className="w-full" />
        </label>
        {err && <p className="text-sm text-bad">{err}</p>}
        <Button className="w-full" onClick={go} loading={busy}>
          {busy ? "Building your plan" : "Create plan"}
        </Button>
        {busy && (
          <p className="text-center text-[12px] text-faint">
            Looking at your mastery, prerequisites and review queue… <Dots />
          </p>
        )}
      </div>
    </Modal>
  );
}

function PlanView({ plan, goal, target, onDelete }: { plan: Plan; goal: string; target: string; onDelete: () => void }) {
  const today = new Date().toISOString().slice(0, 10);
  const days = plan.days ?? [];
  const daysLeft = Math.max(0, Math.round((new Date(target).getTime() - new Date(today).getTime()) / 86_400_000));
  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-lg font-semibold">{goal}</div>
          <div className="text-[13px] text-muted">
            {new Date(target).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })} · {daysLeft} days left
          </div>
        </div>
        <button onClick={onDelete} className="rounded-lg p-2 text-faint hover:bg-surface-2 hover:text-bad" title="Delete plan">
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
      {plan.summary && <p className="mt-3 text-[13.5px] text-fg-soft">{plan.summary}</p>}
      <div className="mt-6 space-y-2">
        {days.map((d) => {
          const isToday = d.date === today;
          const past = d.date < today;
          return (
            <div key={d.date} className={clsx("rounded-xl border p-4", isToday ? "border-accent/50 bg-accent-soft" : "border-line-soft", past && "opacity-50")}>
              <div className="mb-2 flex items-center justify-between">
                <div className="text-[13px] font-medium">
                  {isToday ? "Today" : new Date(d.date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })} <span className="font-normal text-muted">· {d.focus}</span>
                </div>
                <div className="text-[11.5px] text-faint">{d.tasks.reduce((a, t) => a + (t.minutes || 0), 0)} min</div>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {d.tasks.map((t, k) => {
                  const Icon = TASK_ICON[t.type] ?? Bot;
                  return (
                    <Link key={k} href={TASK_HREF[t.type] ?? "/student"} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 py-1.5 text-[12.5px] text-fg-soft hover:border-accent/40 hover:text-fg">
                      <Icon className="h-3.5 w-3.5 text-faint" />
                      {t.title}
                      <span className="text-faint">{t.minutes}′</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </Card>
  );
}
