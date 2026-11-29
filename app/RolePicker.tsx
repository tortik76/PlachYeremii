"use client";
import { GraduationCap, Presentation, ArrowRight, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, Input, Modal } from "@/components/ui";

type Role = "student" | "teacher";

export function RolePicker() {
  const router = useRouter();
  const [asking, setAsking] = useState<Role | null>(null);
  const [name, setName] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const go = async (payload: { role: Role; name?: string; demo?: boolean }, key: string) => {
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

  const open = (r: Role) => {
    setErr(null);
    setName("");
    setAsking(r);
  };
  const close = () => {
    if (busy) return;
    setAsking(null);
    setErr(null);
  };
  const submit = () => {
    if (asking && name.trim().length >= 2) void go({ role: asking, name }, "name");
  };

  const opts = [
    { role: "student" as const, icon: GraduationCap, title: "I'm a student", text: "Start learning with a new account" },
    { role: "teacher" as const, icon: Presentation, title: "I'm a teacher", text: "Create a class with a new account" },
  ];

  return (
    <div className="mt-10 w-full animate-rise" style={{ animationDelay: "120ms" }}>
      <div className="mx-auto grid w-full max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
        {opts.map(({ role: r, icon: Icon, title, text }) => (
          <button
            key={r}
            onClick={() => open(r)}
            disabled={!!busy}
            className="group flex items-center gap-4 rounded-xl border border-line bg-surface p-5 text-left transition-colors hover:border-accent/40 hover:bg-surface-2 disabled:opacity-60"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-line bg-surface-2 text-accent">
              <Icon className="h-6 w-6" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{title}</div>
              <div className="mt-0.5 text-[13px] text-muted">{text}</div>
            </div>
            <ArrowRight className="h-5 w-5 shrink-0 text-faint transition-transform group-hover:translate-x-0.5 group-hover:text-fg" />
          </button>
        ))}
      </div>

      <div className="mx-auto mt-7 flex w-full max-w-xl flex-col items-center gap-2.5">
        <p className="text-[13px] text-muted">You can also try Mentora out with pre-made example accounts:</p>
        <div className="flex flex-wrap justify-center gap-2">
          {(["student", "teacher"] as const).map((r) => (
            <button
              key={r}
              onClick={() => go({ role: r, demo: true }, `demo-${r}`)}
              disabled={!!busy}
              className="inline-flex items-center gap-1.5 rounded-md border border-line px-3 py-1.5 text-[13px] text-fg-soft transition-colors hover:border-accent/40 hover:text-fg disabled:opacity-60"
            >
              {busy === `demo-${r}` && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {r === "student" ? "Example student · Alex" : "Example teacher · Ms. Novak"}
            </button>
          ))}
        </div>
        <p className="text-xs text-faint">Both are in a Python class of 10 students with a few weeks of history.</p>
      </div>

      {err && !asking && <p className="mt-3 text-sm text-bad">{err}</p>}

      <Modal open={asking !== null} onClose={close} title={asking === "teacher" ? "Welcome, teacher" : "Welcome to Mentora"}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <label className="block text-sm text-muted" htmlFor="login-name">
            What's your name?
          </label>
          <Input
            id="login-name"
            autoFocus
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={asking === "teacher" ? "e.g. Ms. Novak" : "e.g. Alex Rivera"}
            maxLength={40}
          />
          <p className="text-[12px] text-faint">
            {asking === "teacher"
              ? "New here? You'll get an empty account and create your first class."
              : "New here? You'll get an empty account and join your class with a code from your teacher."}{" "}
            Been here before? Enter the same name to pick up where you left off.
          </p>
          {err && <p className="text-sm text-bad">{err}</p>}
          <Button type="submit" className="w-full" loading={busy === "name"} disabled={name.trim().length < 2}>
            Continue
          </Button>
        </form>
      </Modal>
    </div>
  );
}
