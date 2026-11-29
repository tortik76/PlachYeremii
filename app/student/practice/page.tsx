import Link from "next/link";
import { ArrowRight, FlaskConical, Layers, ListChecks, Sparkles } from "lucide-react";
import { all, get } from "@/lib/db";
import { requireUser, studentClassId } from "@/lib/session";
import { dueCount, studentSkillStates } from "@/lib/queries";
import { assignedSets } from "@/lib/student";
import { Badge, Card, PageHeader, Ring } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Practice() {
  const user = await requireUser("student");
  const classId = studentClassId(user.id);
  const due = dueCount(user.id);
  const next = get<{ due_at: number }>("SELECT MIN(due_at) due_at FROM reviews WHERE student_id = ? AND due_at > ?", user.id, Date.now());
  const totalCards = get<{ c: number }>("SELECT COUNT(*) c FROM reviews WHERE student_id = ?", user.id)?.c ?? 0;
  const sets = classId ? assignedSets(user.id, classId) : [];
  const mine = all<{ id: string; title: string; kind: string; created_at: number }>("SELECT id, title, kind, created_at FROM item_sets WHERE owner_id = ? ORDER BY created_at DESC LIMIT 8", user.id);
  const skills = classId ? studentSkillStates(user.id, classId).filter((s) => s.status !== "locked") : [];
  const tests = all<{ skill_id: string; kind: string }>("SELECT skill_id, kind FROM test_results WHERE student_id = ?", user.id);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Practice" subtitle="Pulling knowledge out of memory, spaced over days, is the most reliable way to remember it." />

      <Link href="/student/practice/review" className="group relative mb-8 flex items-center gap-5 overflow-hidden rounded-xl border border-line bg-surface p-6 transition-colors hover:border-accent/40">
        <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden />
        <div className="flex h-14 w-14 items-center justify-center rounded-lg border border-line bg-surface-2 text-accent">
          <Layers className="h-7 w-7" />
        </div>
        <div className="flex-1">
          <div className="text-lg font-semibold">{due > 0 ? `${due} card${due > 1 ? "s" : ""} due for review` : "You're all caught up"}</div>
          <div className="mt-0.5 text-[13.5px] text-muted">
            {due > 0 ? "Mixed topics, scheduled by FSRS spaced repetition" : next?.due_at ? `Next review ${new Date(next.due_at).toLocaleDateString("en-GB", { weekday: "long" })}. You can still learn new cards.` : "Learn some new cards to start your queue."}
            {totalCards > 0 && ` · ${totalCards} cards in your deck`}
          </div>
        </div>
        <ArrowRight className="h-5 w-5 text-faint transition-transform group-hover:translate-x-1 group-hover:text-fg" />
      </Link>

      {sets.length > 0 && (
        <section className="mb-8">
          <div className="mb-3 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">From your teacher</div>
          <Card className="divide-y divide-line-soft">
            {sets.map((s) => (
              <Link key={s.id} href={`/student/practice/quiz/${s.id}`} className="group flex items-center gap-4 px-5 py-4 first:rounded-t-xl last:rounded-b-xl hover:bg-surface-2">
                <ListChecks className="h-[18px] w-[18px] text-faint group-hover:text-accent" />
                <div className="flex-1">
                  <div className="text-[14.5px] font-medium">{s.title}</div>
                  <div className="text-[12.5px] text-muted">{s.total} questions</div>
                </div>
                {s.done >= s.total ? <Badge tone="good">Done</Badge> : s.done > 0 ? <Badge tone="accent">{s.done}/{s.total}</Badge> : <Badge tone="warn">New</Badge>}
              </Link>
            ))}
          </Card>
        </section>
      )}

      {skills.length > 0 && (
      <section className="mb-8">
        <div className="mb-3 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Quick quiz by topic</div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {skills.map((s) => (
            <Link key={s.id} href={`/student/practice/quiz/skill-${s.id}`} className="flex items-center gap-3 rounded-2xl border border-line bg-surface p-3.5 transition-colors hover:border-accent/40 hover:bg-surface-2">
              <Ring value={s.p} size={38} stroke={3.5}>
                <span className="text-[10px]">{Math.round(s.p * 100)}</span>
              </Ring>
              <span className="text-[13.5px] font-medium leading-tight">{s.name}</span>
            </Link>
          ))}
        </div>
      </section>

      )}

      {skills.length > 0 && (
      <section className="mb-8">
        <div className="mb-3 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Measure your progress</div>
        <Card className="p-5">
          <div className="flex items-start gap-3">
            <FlaskConical className="mt-0.5 h-[18px] w-[18px] text-accent" />
            <div className="flex-1">
              <div className="text-[14.5px] font-medium">Before & after tests</div>
              <p className="mt-0.5 text-[13px] text-muted">Take a short test before a topic and again after. The difference is your real learning gain.</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {skills.slice(0, 6).map((s) => {
                  const hasPre = tests.some((t) => t.skill_id === s.id && t.kind === "pre");
                  const hasPost = tests.some((t) => t.skill_id === s.id && t.kind === "post");
                  const kind = hasPre && !hasPost ? "post" : hasPre && hasPost ? "post" : "pre";
                  return (
                    <Link key={s.id} href={`/student/practice/quiz/${kind}-${s.id}`} className="rounded-lg border border-line px-3 py-1.5 text-[12.5px] text-fg-soft hover:border-accent/40 hover:text-fg">
                      {s.name} · {kind === "pre" ? "pre-test" : hasPost ? "retake post-test" : "post-test"}
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>
        </Card>
      </section>
      )}

      {mine.length > 0 && (
        <section>
          <div className="mb-3 flex items-center justify-between">
            <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Made by you</div>
            <Link href="/student/library" className="text-[12.5px] text-muted hover:text-fg">
              Create more →
            </Link>
          </div>
          <Card className="divide-y divide-line-soft">
            {mine.map((s) => (
              <Link
                key={s.id}
                href={s.kind === "flashcards" ? `/student/practice/review?set=${s.id}` : `/student/practice/quiz/${s.id}`}
                className="group flex items-center gap-4 px-5 py-3.5 first:rounded-t-xl last:rounded-b-xl hover:bg-surface-2"
              >
                {s.kind === "flashcards" ? <Layers className="h-4 w-4 text-faint" /> : <Sparkles className="h-4 w-4 text-faint" />}
                <span className="flex-1 text-[14px]">{s.title}</span>
                <ArrowRight className="h-4 w-4 text-faint group-hover:text-fg" />
              </Link>
            ))}
          </Card>
        </section>
      )}
    </div>
  );
}
