import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { all } from "@/lib/db";
import { BLANK_STUDENT_ID, BLANK_TEACHER_ID, DEMO_STUDENT_ID, DEMO_TEACHER_ID } from "@/lib/constants";
import { Logo } from "@/components/Logo";
import { RolePicker } from "./RolePicker";

export const dynamic = "force-dynamic";

export default async function Landing() {
  const u = await currentUser();
  if (u) redirect(u.role === "teacher" ? "/teacher" : "/student");
  // "Continue as": accounts that actually signed in on this server, most recent first. The seeded classmates
  // never sign in, and the demo/blank accounts already have their own buttons.
  const existing = all<{ id: string; role: string; name: string; color: string }>(
    `SELECT u.id, u.role, u.name, u.color FROM users u JOIN user_prefs p ON p.user_id = u.id AND p.key = 'last_login'
     WHERE u.id NOT IN (?, ?, ?, ?) ORDER BY CAST(p.value AS INTEGER) DESC LIMIT 12`,
    DEMO_STUDENT_ID, DEMO_TEACHER_ID, BLANK_STUDENT_ID, BLANK_TEACHER_ID,
  );
  return (
    <main className="relative flex min-h-screen flex-col overflow-hidden">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[-20%] h-[640px] w-[900px] -translate-x-1/2 rounded-full bg-accent/10 blur-[120px]" />
      </div>
      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-6">
        <Logo />
        <span className="rounded-full border border-line px-3 py-1 text-xs text-muted">Mentora</span>
      </header>

      <section className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 pb-16 text-center">
        <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-line bg-surface/60 px-3 py-1 text-xs text-fg-soft animate-fade-in">
          <span className="h-1.5 w-1.5 rounded-full bg-good" /> AI tutor that never gives the answer away
        </div>
        <h1 className="text-balance text-4xl font-semibold leading-[1.1] tracking-tight animate-rise sm:text-[54px]">
          Learn by <span className="text-accent-strong">thinking</span>,<br className="hidden sm:block" /> not by copying.
        </h1>
        <p className="mt-5 max-w-xl text-balance text-[15.5px] leading-relaxed text-muted animate-rise" style={{ animationDelay: "60ms" }}>
          Mentora guides students with questions and step-by-step hints, and shows teachers exactly where the class gets stuck.
        </p>

        <RolePicker users={existing} />

        <div className="mt-14 grid w-full grid-cols-1 gap-3 text-left sm:grid-cols-3">
          {[
            ["−17%", "exam scores with unrestricted ChatGPT", "Bastani et al., PNAS 2025"],
            ["2×", "learning gains with a well-designed AI tutor", "Kestin et al., Sci. Reports 2025"],
            ["0", "full solutions handed out by Mentora", "Guardrail-checked replies"],
          ].map(([n, t, s]) => (
            <div key={n} className="rounded-2xl border border-line-soft bg-surface/50 p-4">
              <div className="text-xl font-semibold">{n}</div>
              <div className="mt-1 text-[13px] text-fg-soft">{t}</div>
              <div className="mt-2 text-[11px] text-faint">{s}</div>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
