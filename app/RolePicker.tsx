"use client";
import { GraduationCap, Presentation, ArrowRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";

type ExistingUser = { id: string; role: string; name: string; color: string };

export function RolePicker({ users = [] }: { users?: ExistingUser[] }) {
  const router = useRouter();
  const [role, setRole] = useState<"student" | "teacher">("student");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const go = async (payload: { role: "student" | "teacher"; name?: string; userId?: string; blank?: boolean }, key: string) => {
    setBusy(key);
    setErr(null);
    try {
      const r = await api<{ redirect: string }>("/api/auth/login", payload);
      router.push(r.redirect);
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(null);
    }
  };

  const opts = [
    { role: "student" as const, icon: GraduationCap, title: "I'm a student", text: "Continue as Alex · Python Foundations" },
    { role: "teacher" as const, icon: Presentation, title: "I'm a teacher", text: "Continue as Ms. Novak · class 10B" },
  ];

  return (
    <div className="mt-10 w-full animate-rise" style={{ animationDelay: "120ms" }}>
      <div className="mx-auto grid w-full max-w-md grid-cols-1 gap-3 sm:grid-cols-2">
        {opts.map(({ role: r, icon: Icon, title, text }) => (
          <button
            key={r}
            onClick={() => go({ role: r }, r)}
            disabled={!!busy}
            className="group flex items-center gap-4 rounded-2xl border border-line bg-surface p-5 text-left transition-all hover:-translate-y-0.5 hover:border-accent/50 hover:bg-surface-2 disabled:opacity-60"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{title}</div>
              <div className="mt-0.5 truncate text-[13px] text-muted">{text}</div>
            </div>
            {busy === r ? <Loader2 className="h-5 w-5 animate-spin text-muted" /> : <ArrowRight className="h-5 w-5 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />}
          </button>
        ))}
      </div>

      <div className="mx-auto mt-5 w-full max-w-md">
        <div className="mb-2 flex justify-center gap-1.5">
          {(["student", "teacher"] as const).map((r) => (
            <button
              key={r}
              onClick={() => setRole(r)}
              disabled={!!busy}
              className={`rounded-lg border px-3 py-1.5 text-[12.5px] capitalize transition-colors disabled:opacity-60 ${role === r ? "border-accent/60 bg-accent-soft text-fg" : "border-line text-muted hover:text-fg"}`}
            >
              {r}
            </button>
          ))}
        </div>
        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim().length >= 2) void go({ role, name }, "name");
          }}
        >
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={role === "teacher" ? "Your name, e.g. Ms. Novak" : "Your name, e.g. Alex Rivera"}
            maxLength={40}
            className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-[15px] outline-none placeholder:text-faint focus:border-accent/60"
          />
          <button
            type="submit"
            disabled={busy !== null || name.trim().length < 2}
            className="inline-flex h-12 shrink-0 items-center gap-2 rounded-xl bg-accent px-5 font-medium text-white shadow-[0_8px_24px_-8px_#8b7bff] transition-all hover:brightness-110 disabled:opacity-50"
          >
            {busy === "name" ? <Loader2 className="h-5 w-5 animate-spin" /> : <ArrowRight className="h-5 w-5" />}
          </button>
        </form>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-[13px] text-muted">
        <span>Or start from scratch with an empty account:</span>
        {(["student", "teacher"] as const).map((r) => (
          <button
            key={r}
            onClick={() => go({ role: r, blank: true }, `blank-${r}`)}
            disabled={!!busy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-fg-soft transition-colors hover:border-accent/50 hover:text-fg disabled:opacity-60"
          >
            {busy === `blank-${r}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            Blank {r}
          </button>
        ))}
      </div>

      {err && <p className="mt-3 text-sm text-bad">{err}</p>}

      {users.length > 0 && (
        <div className="mx-auto mt-6 w-full max-w-md border-t border-line-soft pt-5">
          <p className="mb-2 text-center text-[11px] font-medium uppercase tracking-[0.08em] text-faint">Or continue as</p>
          <div className="flex flex-wrap justify-center gap-2">
            {users.map((u) => (
              <button
                key={u.id}
                disabled={busy !== null}
                onClick={() => go({ role: u.role as "student" | "teacher", userId: u.id }, u.id)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-3 py-1.5 text-[13px] text-fg-soft transition-all hover:border-accent/50 hover:text-fg disabled:opacity-60"
              >
                <span className="h-2 w-2 rounded-full" style={{ background: u.color }} />
                {u.name}
                {busy === u.id && <Loader2 className="h-3.5 w-3.5 animate-spin text-muted" />}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="mt-5 text-center text-xs text-faint">No sign-up needed. Demo accounts come with a seeded class, blank accounts start empty — and your own name always creates your own account.</p>
    </div>
  );
}
