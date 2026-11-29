import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { Logo } from "@/components/Logo";
import { RolePicker } from "./RolePicker";

export const dynamic = "force-dynamic";

export default async function Landing() {
  const u = await currentUser();
  if (u) redirect(u.role === "teacher" ? "/teacher" : "/student");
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

        <RolePicker />
      </section>
    </main>
  );
}
