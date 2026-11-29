"use client";
import clsx from "clsx";
import {
  BookOpen,
  Bot,
  ChartNoAxesColumn,
  Code2,
  Headphones,
  House,
  Layers,
  LibraryBig,
  LogOut,
  Map,
  MessageSquareText,
  RotateCcw,
  Sparkles,
  Users,
  ChevronDown,
  Plus,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/lib/client";
import { Logo } from "./Logo";
import { CreateClassModal } from "./CreateClassModal";
import { Avatar, Button, Input, Modal } from "./ui";

type NavItem = { href: string; label: string; icon: typeof House; badge?: number; exact?: boolean };

export function Shell({
  role,
  user,
  children,
  badges = {},
  classes,
  classId,
  className,
  allowDemoReset = false,
}: {
  role: "student" | "teacher";
  user: { name: string; color: string };
  children: ReactNode;
  badges?: { due?: number; help?: number; approvals?: number };
  classes?: { id: string; name: string; join_code: string }[];
  classId?: string | null;
  className?: string | null;
  allowDemoReset?: boolean;
}) {
  const path = usePathname();
  const router = useRouter();
  const nav: NavItem[] =
    role === "student"
      ? [
          { href: "/student", label: "Today", icon: House, exact: true },
          { href: "/student/tutor", label: "Tutor", icon: Bot },
          { href: "/student/assignments", label: "Assignments", icon: Code2 },
          { href: "/student/practice", label: "Practice", icon: Layers, badge: badges.due },
          { href: "/student/roadmap", label: "Roadmap", icon: Map },
          { href: "/student/library", label: "Library", icon: LibraryBig },
          { href: "/student/progress", label: "Progress", icon: ChartNoAxesColumn },
        ]
      : [
          { href: "/teacher", label: "Overview", icon: House, exact: true },
          { href: "/teacher/ask", label: "Ask AI", icon: Sparkles },
          { href: "/teacher/students", label: "Students", icon: Users, badge: badges.help },
          { href: "/teacher/content", label: "Content", icon: BookOpen, badge: badges.approvals },
          { href: "/teacher/assignments", label: "Assignments", icon: Code2 },
        ];
  const active = (n: NavItem) => (n.exact ? path === n.href : path.startsWith(n.href));

  if (path.includes("/focus")) return <>{children}</>;

  return (
    <div className="flex min-h-screen">
      {/* Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[236px] shrink-0 flex-col border-r border-line-soft bg-bg-soft px-3 py-5 lg:flex">
        <div className="px-3 pb-5">
          <Logo />
        </div>
        {role === "teacher" && classes && <ClassSwitcher classes={classes} classId={classId ?? null} />}
        {role === "student" && <StudentClassSwitcher classes={classes ?? []} classId={classId ?? null} />}
        <nav className="flex flex-col gap-0.5">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={clsx(
                "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors",
                active(n) ? "bg-surface-2 text-fg" : "text-muted hover:bg-surface hover:text-fg",
              )}
            >
              <n.icon className={clsx("h-[18px] w-[18px]", active(n) ? "text-accent-strong" : "text-faint group-hover:text-fg-soft")} />
              <span className="flex-1">{n.label}</span>
              {!!n.badge && <span className="rounded-full bg-accent px-1.5 py-px text-[11px] font-semibold text-white">{n.badge}</span>}
            </Link>
          ))}
        </nav>

        {role === "student" && (
          <Link
            href="/student/focus"
            className="mx-1 mt-5 flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-3 text-[13.5px] font-medium text-fg-soft transition-colors hover:border-accent/40 hover:text-fg"
          >
            <Headphones className="h-[18px] w-[18px] text-accent-strong" />
            Focus mode
          </Link>
        )}

        <div className="mt-auto">
          <UserMenu user={user} role={role} allowDemoReset={allowDemoReset} onDone={() => router.refresh()} />
        </div>
      </aside>

      {/* Mobile top bar */}
      <div className="fixed inset-x-0 top-0 z-30 flex h-14 items-center justify-between border-b border-line-soft bg-bg/90 px-4 backdrop-blur lg:hidden">
        <Logo size={24} />
        <div className="flex items-center gap-2">
          {role === "student" && <StudentClassSwitcher classes={classes ?? []} classId={classId ?? null} compact />}
          {role === "student" && (
            <Link href="/student/focus" className="rounded-lg p-2 text-muted hover:text-fg" aria-label="Focus mode">
              <Headphones className="h-5 w-5" />
            </Link>
          )}
          <UserMenu user={user} role={role} allowDemoReset={allowDemoReset} compact onDone={() => router.refresh()} extra={nav.slice(5)} />
        </div>
      </div>

      <main className="min-w-0 flex-1 pb-24 pt-14 lg:pb-0 lg:pt-0">
        <div className="mx-auto w-full max-w-[1180px] px-4 py-6 sm:px-6 lg:px-10 lg:py-9">{children}</div>
      </main>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line-soft bg-bg/95 px-1 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
        {nav.slice(0, 5).map((n) => (
          <Link key={n.href} href={n.href} className={clsx("relative flex flex-1 flex-col items-center gap-1 py-2.5 text-[10.5px] font-medium", active(n) ? "text-fg" : "text-faint")}>
            <n.icon className={clsx("h-5 w-5", active(n) && "text-accent-strong")} />
            {n.label}
            {!!n.badge && <span className="absolute right-[22%] top-1.5 h-2 w-2 rounded-full bg-accent" />}
          </Link>
        ))}
      </nav>
    </div>
  );
}

/** Students can be in several classes; this switches the active one or joins another. */
function StudentClassSwitcher({ classes, classId, compact }: { classes: { id: string; name: string; join_code: string }[]; classId: string | null; compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [joining, setJoining] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const cur = classes.find((c) => c.id === classId) ?? classes[0];
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const pick = async (id: string) => {
    setOpen(false);
    if (id === cur?.id) return;
    await api("/api/classes/active", { classId: id });
    router.push("/student");
    router.refresh();
  };
  const join = async () => {
    setBusy(true);
    setErr(null);
    try {
      await api("/api/classes/join", { code });
      setJoining(false);
      setCode("");
      router.push("/student");
      router.refresh();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <div ref={ref} className={clsx("relative", !compact && "mx-1 mb-4")}>
      {compact ? (
        <button onClick={() => setOpen((o) => !o)} className="flex max-w-[150px] items-center gap-1 rounded-lg border border-line-soft px-2.5 py-1.5 text-[12px] text-fg-soft">
          <span className="truncate">{cur?.name ?? "Join a class"}</span>
          <ChevronDown className="h-3.5 w-3.5 shrink-0 text-faint" />
        </button>
      ) : (
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-xl border border-line-soft bg-surface/60 px-3 py-2 text-left hover:border-line">
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] uppercase tracking-wider text-faint">{classes.length > 1 ? `Class · ${classes.length} joined` : "Class"}</div>
            <div className="truncate text-[13px] text-fg-soft">{cur?.name ?? "No class yet"}</div>
          </div>
          <ChevronDown className="h-4 w-4 text-faint" />
        </button>
      )}
      {open && (
        <div className={clsx("absolute top-full z-40 mt-1 overflow-hidden rounded-xl border border-line bg-surface-2 shadow-xl animate-fade-in", compact ? "right-0 w-60" : "inset-x-0")}>
          {classes.map((c) => (
            <button key={c.id} onClick={() => pick(c.id)} className={clsx("flex w-full items-center gap-2 px-3 py-2 text-left text-[13px] hover:bg-surface-3", c.id === cur?.id ? "text-fg" : "text-muted")}>
              <span className="flex-1 truncate">{c.name}</span>
              {c.id === cur?.id && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
            </button>
          ))}
          <button onClick={() => (setJoining(true), setOpen(false))} className="flex w-full items-center gap-2 border-t border-line px-3 py-2 text-left text-[13px] text-accent-strong hover:bg-surface-3">
            <Plus className="h-3.5 w-3.5" /> Join another class
          </button>
        </div>
      )}
      <Modal open={joining} onClose={() => (setJoining(false), setErr(null))} title="Join a class">
        <div className="space-y-4">
          <p className="text-[13.5px] text-muted">Enter the code your teacher shared. You can be in several classes and switch between them here.</p>
          <Input autoFocus placeholder="e.g. PY3M8D" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} className="font-mono tracking-widest" onKeyDown={(e) => e.key === "Enter" && code.trim() && join()} />
          {err && <p className="text-sm text-bad">{err}</p>}
          <Button className="w-full" loading={busy} disabled={!code.trim()} onClick={join}>
            Join
          </Button>
        </div>
      </Modal>
    </div>
  );
}

function ClassSwitcher({ classes, classId }: { classes: { id: string; name: string; join_code: string }[]; classId: string | null }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const cur = classes.find((c) => c.id === classId) ?? classes[0];
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const pick = (id: string) => {
    document.cookie = `mentora_class=${id}; path=/; max-age=2592000; samesite=lax`;
    setOpen(false);
    router.refresh();
  };
  return (
    <div ref={ref} className="relative mx-1 mb-4">
      {cur ? (
        <button onClick={() => setOpen((o) => !o)} className="flex w-full items-center gap-2 rounded-xl border border-line-soft bg-surface/60 px-3 py-2 text-left hover:border-line">
          <div className="min-w-0 flex-1">
            <div className="text-[10.5px] uppercase tracking-wider text-faint">Class · code {cur.join_code}</div>
            <div className="truncate text-[13px] text-fg-soft">{cur.name}</div>
          </div>
          <ChevronDown className="h-4 w-4 text-faint" />
        </button>
      ) : (
        <button onClick={() => setCreating(true)} className="flex w-full items-center gap-2 rounded-xl border border-dashed border-line px-3 py-2.5 text-left text-[13px] text-accent-strong hover:border-accent/50">
          <Plus className="h-4 w-4" /> Create your first class
        </button>
      )}
      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-line bg-surface-2 shadow-xl animate-fade-in">
          {classes.map((c) => (
            <button key={c.id} onClick={() => pick(c.id)} className={clsx("block w-full truncate px-3 py-2 text-left text-[13px] hover:bg-surface-3", c.id === cur?.id ? "text-fg" : "text-muted")}>
              {c.name}
            </button>
          ))}
          <button onClick={() => (setCreating(true), setOpen(false))} className="flex w-full items-center gap-2 border-t border-line px-3 py-2 text-left text-[13px] text-accent-strong hover:bg-surface-3">
            <Plus className="h-3.5 w-3.5" /> New class
          </button>
        </div>
      )}
      <CreateClassModal open={creating} onClose={() => setCreating(false)} />
    </div>
  );
}

function UserMenu({ user, role, compact, onDone, extra = [], allowDemoReset = false }: { user: { name: string; color: string }; role: string; compact?: boolean; onDone: () => void; extra?: NavItem[]; allowDemoReset?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const logout = async () => {
    setBusy("out");
    await api("/api/auth/logout", {});
    router.push("/");
    router.refresh();
  };
  const reset = async () => {
    if (!confirm("Load the demo class? This WIPES the current database — all real accounts, materials and progress will be lost.")) return;
    setBusy("reset");
    await api("/api/demo/reset", {});
    setBusy(null);
    setOpen(false);
    onDone();
  };
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className={clsx("flex items-center gap-3 rounded-xl text-left hover:bg-surface", compact ? "p-1" : "w-full px-2.5 py-2")}>
        <Avatar name={user.name} color={user.color} size={compact ? 30 : 34} />
        {!compact && (
          <div className="min-w-0">
            <div className="truncate text-[13.5px] font-medium">{user.name}</div>
            <div className="text-[11.5px] capitalize text-faint">{role}</div>
          </div>
        )}
      </button>
      {open && (
        <div className={clsx("absolute z-40 w-52 overflow-hidden rounded-xl border border-line bg-surface-2 py-1 shadow-xl animate-fade-in", compact ? "right-0 top-full mt-2" : "bottom-full left-0 mb-2")}>
          {extra.map((n) => (
            <Link key={n.href} href={n.href} onClick={() => setOpen(false)} className="flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-fg-soft hover:bg-surface-3">
              <n.icon className="h-4 w-4" /> {n.label}
            </Link>
          ))}
          {extra.length > 0 && <div className="my-1 border-t border-line" />}
          <button onClick={logout} className="flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-fg-soft hover:bg-surface-3">
            <LogOut className="h-4 w-4" /> {busy === "out" ? "Switching…" : "Switch role"}
          </button>
          {allowDemoReset && role === "teacher" && <button onClick={reset} className="flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-fg-soft hover:bg-surface-3">
            <RotateCcw className="h-4 w-4" /> {busy === "reset" ? "Loading…" : "Load demo class"}
          </button>}
          <div className="border-t border-line px-3 py-2 text-[11px] text-faint">
            <MessageSquareText className="mr-1 inline h-3 w-3" /> AI: DeepSeek V4.1 Flash
          </div>
        </div>
      )}
    </div>
  );
}
