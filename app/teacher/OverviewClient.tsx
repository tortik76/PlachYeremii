"use client";
import { ArrowRight, Hand, Sparkles, Wand2, MessageSquareQuote } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, relTime } from "@/lib/client";
import { Avatar, Badge, Button, Card, Dots, Stat } from "@/components/ui";
import { InterventionModal } from "@/components/InterventionModal";
import { PairRows } from "@/components/charts";

type Props = {
  classId: string;
  avg: number;
  skills: { id: string; name: string }[];
  skillAvg: { id: string; name: string; avg: number | null; mastered: number; started: number }[];
  students: { id: string; name: string; color: string; mastery: Record<string, number | null>; avg: number; flags: string[]; lastActive: number }[];
  misconceptions: { tag: string; label: string; skill_id: string; description: string; c: number; students: number; recent: number }[];
  help: { id: string; student_id: string; name: string; title: string; message: string; created_at: number }[];
  assignments: { id: string; title: string; completed: number; inProgress: number; notStarted: number; stuck: number; stuckNames: string[]; avgHint: number; due_at: number }[];
  tickets: { name: string; learned: string; confusing: string; created_at: number }[];
  gains: { skill: string; pre: number; post: number }[];
  activeWeek: number;
};

export function OverviewClient(p: Props) {
  const router = useRouter();
  const [tag, setTag] = useState<string | null>(null);
  const [clusters, setClusters] = useState<{ confusing: { theme: string; count: number; quotes: string[] }[]; suggestion: string } | null>(null);
  const [clusterBusy, setClusterBusy] = useState(false);
  const flagged = p.students.filter((s) => s.flags.length).sort((a, b) => b.flags.length - a.flags.length);
  const maxMis = Math.max(1, ...p.misconceptions.map((m) => m.recent || m.c));
  const skillName = Object.fromEntries(p.skills.map((s) => [s.id, s.name]));
  const due = p.assignments.filter((a) => a.due_at > Date.now()).sort((a, b) => a.due_at - b.due_at)[0];
  const total = p.students.length;

  const resolve = async (id: string) => {
    await api("/api/teacher/help", { id });
    router.refresh();
  };

  const cluster = async () => {
    setClusterBusy(true);
    try {
      setClusters(await api("/api/teacher/tickets", { classId: p.classId }));
    } finally {
      setClusterBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Average mastery" value={`${Math.round(p.avg * 100)}%`} hint="Across all started skills" />
        <Stat label="Active this week" value={`${p.activeWeek}/${total}`} hint={`${total - p.activeWeek} haven't practised`} tone={p.activeWeek / total < 0.6 ? "warn" : undefined} />
        <Stat label="Asking for help" value={p.help.length} hint="After using all 3 hints" tone={p.help.length ? "warn" : undefined} />
        {due ? <Stat label={`Next due: ${due.title}`} value={`${due.completed}/${total}`} hint={`${due.stuck} stuck · avg hint level ${due.avgHint.toFixed(1)}`} /> : <Stat label="Assignments" value={p.assignments.length} />}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* attention */}
        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="text-[14.5px] font-medium">Needs your attention</div>
            <Link href="/teacher/students" className="text-[12.5px] text-muted hover:text-fg">
              All students →
            </Link>
          </div>
          <div className="space-y-2">
            {p.help.map((h) => (
              <div key={h.id} className="rounded-xl border border-warn/25 bg-warn-soft p-3">
                <div className="flex items-start gap-3">
                  <Hand className="mt-0.5 h-4 w-4 shrink-0 text-warn" />
                  <div className="min-w-0 flex-1">
                    <div className="text-[13.5px]">
                      <Link href={`/teacher/students/${h.student_id}`} className="font-medium hover:underline">
                        {h.name}
                      </Link>{" "}
                      <span className="text-muted">is stuck on {h.title}</span>
                    </div>
                    <div className="mt-0.5 text-[12.5px] text-fg-soft">“{h.message}”</div>
                    <div className="mt-2 flex items-center gap-3 text-[11.5px]">
                      <span className="text-faint">{relTime(h.created_at)}</span>
                      <Link href={`/teacher/students/${h.student_id}`} className="text-accent-strong hover:underline">
                        See their code
                      </Link>
                      <button onClick={() => resolve(h.id)} className="text-muted hover:text-fg">
                        Mark resolved
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
            {flagged.slice(0, 5).map((s) => (
              <Link key={s.id} href={`/teacher/students/${s.id}`} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-2">
                <Avatar name={s.name} color={s.color} size={28} />
                <span className="flex-1 text-[13.5px]">{s.name}</span>
                <div className="flex flex-wrap justify-end gap-1">
                  {s.flags.slice(0, 2).map((f) => (
                    <Badge key={f} tone={f.startsWith("Inactive") ? "neutral" : "warn"}>
                      {f}
                    </Badge>
                  ))}
                </div>
              </Link>
            ))}
            {!p.help.length && !flagged.length && <p className="text-[13px] text-muted">Everyone's on track.</p>}
          </div>
        </Card>

        {/* misconceptions */}
        <Card className="p-5">
          <div className="mb-1 text-[14.5px] font-medium">Top misconceptions this week</div>
          <div className="mb-4 text-[12.5px] text-muted">Tagged automatically from wrong answers and failing code</div>
          <div className="space-y-3">
            {p.misconceptions.map((m) => (
              <div key={m.tag} className="group">
                <div className="mb-1 flex items-center gap-2">
                  <span className="flex-1 text-[13.5px]">
                    {m.label} <span className="text-[11.5px] text-faint">· {skillName[m.skill_id] ?? m.skill_id}</span>
                  </span>
                  <span className="text-[12px] text-muted">{m.students} students</span>
                  <button onClick={() => setTag(m.tag)} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[12px] text-accent-strong opacity-80 hover:bg-accent-soft hover:opacity-100">
                    <Wand2 className="h-3.5 w-3.5" /> Plan
                  </button>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <div className="h-full rounded-full bg-accent" style={{ width: `${((m.recent || m.c) / maxMis) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5">
          <div className="mb-1 text-[14.5px] font-medium">Where students get stuck</div>
          <div className="mb-4 text-[12.5px] text-muted">“Stuck” = reached hint 3 or 5+ attempts without passing</div>
          <div className="space-y-4">
            {p.assignments.map((a) => (
              <div key={a.id}>
                <div className="mb-1.5 flex items-center justify-between text-[13px]">
                  <span>{a.title}</span>
                  <span className="text-[12px] text-muted">
                    {a.completed} done · {a.stuck > 0 ? <span className="text-warn">{a.stuck} stuck</span> : "0 stuck"}
                  </span>
                </div>
                <div className="flex h-2 gap-[2px] overflow-hidden rounded-full">
                  <div className="bg-good" style={{ width: `${(a.completed / total) * 100}%` }} title="Completed" />
                  <div className="bg-accent" style={{ width: `${((a.inProgress - a.stuck) / total) * 100}%` }} title="In progress" />
                  <div className="bg-warn" style={{ width: `${(a.stuck / total) * 100}%` }} title="Stuck" />
                  <div className="flex-1 bg-surface-3" title="Not started" />
                </div>
              </div>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-4 text-[11.5px] text-muted">
            {[
              ["bg-good", "Completed"],
              ["bg-accent", "In progress"],
              ["bg-warn", "Stuck"],
              ["bg-surface-3", "Not started"],
            ].map(([c, l]) => (
              <span key={l} className="inline-flex items-center gap-1.5">
                <span className={`h-2.5 w-2.5 rounded-[3px] ${c}`} /> {l}
              </span>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <div className="text-[14.5px] font-medium">Exit tickets</div>
              <div className="text-[12.5px] text-muted">What students say is still confusing</div>
            </div>
            {!clusters && (
              <Button size="sm" variant="secondary" onClick={cluster} loading={clusterBusy}>
                <Sparkles className="h-3.5 w-3.5" /> Group themes
              </Button>
            )}
          </div>
          {clusterBusy && <Dots />}
          {clusters ? (
            <div className="space-y-3 animate-fade-in">
              {clusters.confusing.map((c) => (
                <div key={c.theme} className="rounded-xl border border-line-soft p-3">
                  <div className="flex items-center justify-between text-[13.5px]">
                    <span className="font-medium">{c.theme}</span>
                    <Badge>{c.count}</Badge>
                  </div>
                  {c.quotes?.[0] && <div className="mt-1 text-[12.5px] text-muted">“{c.quotes[0]}”</div>}
                </div>
              ))}
              {clusters.suggestion && <div className="rounded-xl bg-accent-soft px-3 py-2.5 text-[13px]">💡 {clusters.suggestion}</div>}
            </div>
          ) : (
            <div className="space-y-2.5">
              {p.tickets.map((t, i) => (
                <div key={i} className="flex gap-2.5 text-[13px]">
                  <MessageSquareQuote className="mt-0.5 h-3.5 w-3.5 shrink-0 text-faint" />
                  <span className="text-fg-soft">{t.confusing || t.learned}</span>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {p.gains.length > 0 && (
        <Card className="p-5">
          <div className="mb-1 text-[14.5px] font-medium">Learning gain</div>
          <div className="mb-4 text-[12.5px] text-muted">Class average on pre-tests vs post-tests</div>
          <div className="max-w-xl">
            <PairRows labels={["Pre-test", "Post-test"]} rows={p.gains.map((g) => ({ label: g.skill, a: Math.round(g.pre * 100), b: Math.round(g.post * 100) }))} />
          </div>
        </Card>
      )}

      <Link href="/teacher/ask" className="group flex items-center gap-4 rounded-2xl border border-accent/30 bg-gradient-to-r from-accent/[0.12] to-surface p-5 transition-colors hover:border-accent/60">
        <Sparkles className="h-6 w-6 text-accent-strong" />
        <div className="flex-1">
          <div className="font-medium">Ask AI about your class</div>
          <div className="text-[13px] text-muted">“What should I re-teach on Monday?” · “How is Ben doing?” · “Who needs a small group?”</div>
        </div>
        <ArrowRight className="h-5 w-5 text-faint transition-transform group-hover:translate-x-1 group-hover:text-fg" />
      </Link>

      <InterventionModal tag={tag} classId={p.classId} onClose={() => setTag(null)} />
    </div>
  );
}
