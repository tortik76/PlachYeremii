import { redirect } from "next/navigation";
import { currentUser } from "@/lib/session";
import { Logo } from "@/components/Logo";
import { RolePicker } from "./RolePicker";

export const dynamic = "force-dynamic";

export default async function Landing() {
  const u = await currentUser();
  if (u) redirect(u.role === "teacher" ? "/teacher" : "/student");
  return (
    <main className="relative flex min-h-screen flex-col bg-bg">
      <header className="relative mx-auto flex w-full max-w-5xl items-center justify-between px-6 py-7">
        <Logo />
        <span className="text-[11.5px] uppercase tracking-[0.16em] text-faint">AI study companion</span>
      </header>
      <div className="mx-auto w-full max-w-5xl px-6">
        <div className="h-px w-full bg-line" />
      </div>

      <section className="relative mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-center px-6 pb-20 text-center">
        <div className="mb-6 inline-flex items-center gap-2 text-[11.5px] font-medium uppercase tracking-[0.16em] text-muted animate-fade-in">
          <span className="h-1 w-1 rounded-full bg-accent" /> Never gives the answer away
        </div>
        <h1 className="text-balance font-serif text-[44px] font-medium leading-[1.05] tracking-tight animate-rise sm:text-[64px]">
          Learn by <span className="text-accent">thinking</span>,<br className="hidden sm:block" /> not by copying.
        </h1>
        <p className="mt-6 max-w-xl text-balance text-[15.5px] leading-relaxed text-muted animate-rise" style={{ animationDelay: "60ms" }}>
          Mentora guides students with questions and step-by-step hints, and shows teachers exactly where the class gets stuck.
        </p>

        <RolePicker />
      </section>
    </main>
  );
}
