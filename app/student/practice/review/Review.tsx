"use client";
import clsx from "clsx";
import { ArrowLeft, CheckCircle2, Eye, Layers } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, fmtDuration } from "@/lib/client";
import { Markdown } from "@/components/Markdown";
import { Bar, Button, Dots, Empty, LinkButton } from "@/components/ui";

type CardT = { id: string; skill_id: string | null; prompt: string; answer: string; source: string | null };

const RATINGS = [
  { r: 1, label: "Again", key: "1", cls: "hover:border-bad/50 hover:bg-bad-soft", sub: "Forgot" },
  { r: 2, label: "Hard", key: "2", cls: "hover:border-warn/50 hover:bg-warn-soft", sub: "Struggled" },
  { r: 3, label: "Good", key: "3", cls: "hover:border-good/50 hover:bg-good-soft", sub: "Recalled" },
  { r: 4, label: "Easy", key: "4", cls: "hover:border-info/50 hover:bg-info-soft", sub: "Instantly" },
];

export function Review({ setId }: { setId: string | null }) {
  const router = useRouter();
  const [cards, setCards] = useState<CardT[] | null>(null);
  const [mode, setMode] = useState<"due" | "new" | "set">("due");
  const [i, setI] = useState(0);
  const [shown, setShown] = useState(false);
  const [busy, setBusy] = useState(false);
  const [last, setLast] = useState<string | null>(null);
  const [stats, setStats] = useState({ again: 0, ok: 0 });
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    api<{ mode: "due" | "new" | "set"; cards: CardT[] }>(`/api/practice/cards${setId ? `?set=${setId}` : ""}`)
      .then((r) => {
        setCards(r.cards);
        setMode(r.mode);
      })
      .catch((e) => setErr(e.message));
  }, [setId]);

  const card = cards?.[i];

  const rate = useCallback(
    async (r: number) => {
      if (!card || busy) return;
      setBusy(true);
      try {
        const res = await api<{ due: number }>("/api/practice/review", { itemId: card.id, rating: r });
        setLast(`${RATINGS[r - 1].label}: see it again in ${fmtDuration(res.due - Date.now())}`);
        setStats((s) => (r === 1 ? { ...s, again: s.again + 1 } : { ...s, ok: s.ok + 1 }));
        if (r === 1) setCards((c) => (c ? [...c, card] : c)); // re-queue in this session
        setI((x) => x + 1);
        setShown(false);
      } catch (e) {
        setErr((e as Error).message);
      } finally {
        setBusy(false);
      }
    },
    [card, busy],
  );

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA") return;
      if (e.code === "Space" && !shown) {
        e.preventDefault();
        setShown(true);
      } else if (shown && ["1", "2", "3", "4"].includes(e.key)) rate(+e.key);
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [shown, rate]);

  const done = cards && i >= cards.length;

  return (
    <div className="mx-auto max-w-2xl">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/student/practice" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">{mode === "new" ? "Learn new cards" : mode === "set" ? "Flashcards" : "Spaced review"}</h1>
        {cards && cards.length > 0 && !done && <span className="ml-auto text-[13px] text-muted">{Math.min(i + 1, cards.length)} / {cards.length}</span>}
      </div>
      {cards && cards.length > 0 && <Bar value={Math.min(1, i / cards.length)} color="#1f3d33" className="mb-8" />}

      {err && <p className="text-sm text-bad">{err}</p>}
      {!cards && !err && (
        <div className="flex justify-center py-20">
          <Dots />
        </div>
      )}
      {cards && cards.length === 0 && (
        <Empty icon={<Layers className="h-8 w-8" />} title="Nothing to review right now" text="Come back later, or create flashcards from your materials in the Library." action={<LinkButton href="/student/library">Create flashcards</LinkButton>} />
      )}

      {card && !done && (
        <div key={card.id + i} className="animate-rise">
          <div className="relative min-h-[300px] rounded-2xl border border-line bg-surface p-8 sm:p-10">
            {mode === "new" && <span className="absolute right-5 top-5 rounded-md bg-accent-soft px-2.5 py-0.5 text-[11px] font-medium text-accent">New</span>}
            <div className="text-[11.5px] uppercase tracking-wider text-faint">Question</div>
            <Markdown className="mt-3 text-[18px] leading-relaxed">{card.prompt}</Markdown>
            {shown ? (
              <div className="mt-8 border-t border-line-soft pt-6 animate-fade-in">
                <div className="text-[11.5px] uppercase tracking-wider text-faint">Answer</div>
                <Markdown className="mt-3 text-[16px]">{card.answer}</Markdown>
                {card.source && <div className="mt-4 text-[11.5px] text-faint">Source: {card.source}</div>}
              </div>
            ) : (
              <p className="mt-10 text-[13px] text-muted">Try to recall the answer before you reveal it. Even a failed attempt makes the memory stronger.</p>
            )}
          </div>

          <div className="mt-5">
            {!shown ? (
              <Button size="lg" className="w-full" onClick={() => setShown(true)}>
                <Eye className="h-4 w-4" /> Show answer <span className="ml-1 text-[11px] opacity-60">Space</span>
              </Button>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                {RATINGS.map((r) => (
                  <button key={r.r} disabled={busy} onClick={() => rate(r.r)} className={clsx("rounded-xl border border-line bg-surface px-2 py-3 text-center transition-colors disabled:opacity-50", r.cls)}>
                    <div className="text-[14px] font-medium">{r.label}</div>
                    <div className="text-[11px] text-faint">
                      {r.sub} · {r.key}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
          {last && <p className="mt-4 text-center text-[12px] text-faint">{last}</p>}
        </div>
      )}

      {done && cards.length > 0 && (
        <div className="py-10 text-center animate-rise">
          <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-good" />
          <h2 className="text-xl font-semibold">Session complete</h2>
          <p className="mt-1 text-[14px] text-muted">
            {stats.ok} recalled · {stats.again} to see again soon. Each card comes back right before you'd forget it.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button variant="secondary" onClick={() => router.push("/student/practice")}>
              Back to practice
            </Button>
            <LinkButton href="/student">Go to Today</LinkButton>
          </div>
        </div>
      )}
    </div>
  );
}
