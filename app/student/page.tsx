import Link from "next/link";
import { ArrowRight, Bot, Code2, Flame, Layers, ListChecks, Lock, UserPlus } from "lucide-react";
import { requireUser, studentClassId } from "@/lib/session";
import { nextTasks } from "@/lib/student";
import { studentSkillStates, studentStats } from "@/lib/queries";
import { Card, Ring } from "@/components/ui";
import { WeeklySummary, JoinClass } from "./TodayClient";

export const dynamic = "force-dynamic";

const ICON = { review: Layers, quiz: ListChecks, assignment: Code2, tutor: Bot, join: UserPlus };

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

export default async function Today({ searchParams }: { searchParams: Promise<{ join?: string }> }) {
  const user = await requireUser("student");
  const sp = await searchParams;
  const classId = studentClassId(user.id);
  const tasks = nextTasks(user.id, classId);
  const [first, ...rest] = tasks;
  const skills = classId ? studentSkillStates(user.id, classId) : [];
  const stats = studentStats(user.id);
  const FirstIcon = first ? ICON[first.kind] : Layers;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3 animate-rise">
        <div>
          <div className="text-[13px] text-muted">{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</div>
          <h1 className="mt-1 text-[28px] font-semibold tracking-tight">
            {greeting()}, {user.name.split(" ")[0]}
          </h1>
        </div>
        {stats.streak > 0 && (
          <div className="inline-flex items-center gap-1.5 rounded-md border border-warn/20 bg-warn-soft px-2.5 py-1 text-[12.5px] font-medium text-warn">
            <Flame className="h-4 w-4" /> {stats.streak}-day streak
          </div>
        )}
      </div>

      {(sp.join || !classId) && <JoinClass />}

      {classId && tasks.length === 0 && (
        <Card className="p-6 text-center animate-rise">
          <div className="text-[15px] font-medium">Nothing assigned in this class yet</div>
          <p className="mt-1 text-[13.5px] text-muted">When your teacher adds assignments or quizzes they'll show up here. Meanwhile, the Tutor and Practice are always open.</p>
        </Card>
      )}

      {first && first.kind !== "join" && (
        <section className="animate-rise" style={{ animationDelay: "50ms" }}>
          <div className="mb-3 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Up next</div>
          <Link
            href={first.href}
            className="group relative block overflow-hidden rounded-xl border border-line bg-surface p-6 transition-colors hover:border-accent/40"
          >
            <span className="absolute inset-y-0 left-0 w-[3px] bg-accent" aria-hidden />
            <div className="flex items-start gap-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-accent">
                <FirstIcon className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-lg font-semibold">{first.title}</div>
                <div className="mt-1 text-[14px] text-muted">{first.detail}</div>
                <div className="mt-4 inline-flex items-center gap-2 text-[13.5px] font-medium text-accent">
                  Start · about {first.minutes} min <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </div>
          </Link>
        </section>
      )}

      {rest.length > 0 && (
        <section className="mt-8 animate-rise" style={{ animationDelay: "100ms" }}>
          <div className="mb-3 text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Later today</div>
          <Card className="divide-y divide-line-soft">
            {rest.slice(0, 4).map((t, i) => {
              const Icon = ICON[t.kind];
              return (
                <Link key={i} href={t.href} className="group flex items-center gap-4 px-5 py-4 transition-colors first:rounded-t-xl last:rounded-b-xl hover:bg-surface-2">
                  <Icon className="h-[18px] w-[18px] shrink-0 text-faint group-hover:text-accent" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14.5px] font-medium">{t.title}</div>
                    <div className={`truncate text-[12.5px] ${t.tone === "warn" ? "text-warn" : "text-muted"}`}>{t.detail}</div>
                  </div>
                  <span className="hidden text-[12px] text-faint sm:block">{t.minutes} min</span>
                  <ArrowRight className="h-4 w-4 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
                </Link>
              );
            })}
          </Card>
        </section>
      )}

      {skills.length > 0 && (
        <section className="mt-8 animate-rise" style={{ animationDelay: "150ms" }}>
          <div className="mb-3 flex items-center justify-between">
            <div className="text-[12px] font-medium uppercase tracking-[0.08em] text-muted">Your skills</div>
            <Link href="/student/roadmap" className="text-[12.5px] text-muted hover:text-fg">
              Open roadmap →
            </Link>
          </div>
          <Card className="grid grid-cols-4 gap-y-5 p-5 sm:grid-cols-8">
            {skills.map((s) => (
              <Link key={s.id} href={s.status === "locked" ? "/student/roadmap" : `/student/tutor?skill=${s.id}`} className="group flex flex-col items-center gap-2 text-center" title={`${s.name}: ${Math.round(s.p * 100)}%`}>
                {s.status === "locked" ? (
                  <div className="flex h-[52px] w-[52px] items-center justify-center rounded-full border border-dashed border-line text-faint">
                    <Lock className="h-4 w-4" />
                  </div>
                ) : (
                  <Ring value={s.p} size={52} stroke={4}>
                    <span className="text-[11.5px]">{Math.round(s.p * 100)}</span>
                  </Ring>
                )}
                <span className="line-clamp-2 text-[11.5px] leading-tight text-muted group-hover:text-fg">{s.name}</span>
              </Link>
            ))}
          </Card>
        </section>
      )}

      {classId && (
        <section className="mt-8 animate-rise" style={{ animationDelay: "200ms" }}>
          <WeeklySummary />
        </section>
      )}
    </div>
  );
}
