"use client";
import clsx from "clsx";
import { ArrowLeft, Plus, Sparkles, Trash2 } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { Button, Card, Input, Select, Textarea, Tip } from "@/components/ui";

type Fb = { overall: string; slides: { index: number; comment: string; accuracy: "ok" | "check" | "wrong" }[]; missing: string[]; question: string };

/** Student-as-author: the student builds the deck, the AI gives coaching feedback instead of writing it. */
export function DeckBuilder({ skills }: { skills: { id: string; name: string }[] }) {
  const [skillId, setSkillId] = useState(skills[0]?.id ?? "");
  const [slides, setSlides] = useState([{ title: "", body: "" }, { title: "", body: "" }, { title: "", body: "" }]);
  const [fb, setFb] = useState<Fb | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [freeTopic, setFreeTopic] = useState("");
  const topic = skills.find((s) => s.id === skillId)?.name ?? freeTopic;

  const upd = (k: number, patch: Partial<{ title: string; body: string }>) => setSlides((s) => s.map((x, i) => (i === k ? { ...x, ...patch } : x)));
  const check = async () => {
    setBusy(true);
    setErr(null);
    try {
      setFb(await api<Fb>("/api/presentation/feedback", { topic, skillId: skillId || null, slides }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/student/library" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">Build your own slides</h1>
      </div>
      <Tip>Explaining a topic in your own words is much more powerful than reading someone else's slides. Write a few slides, then ask for feedback. The AI will coach you but won't write them for you.</Tip>

      <div className="mt-6 mb-4">
        <div className="mb-1.5 text-[12.5px] text-muted">Topic</div>
        {skills.length ? (
          <Select value={skillId} onChange={(e) => setSkillId(e.target.value)}>
            {skills.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </Select>
        ) : (
          <Input placeholder="What is your presentation about?" value={freeTopic} onChange={(e) => setFreeTopic(e.target.value)} />
        )}
      </div>

      <div className="space-y-3">
        {slides.map((s, k) => {
          const c = fb?.slides.find((x) => x.index === k + 1);
          return (
            <Card key={k} className="p-4">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-[12px] text-faint">Slide {k + 1}</span>
                {slides.length > 1 && (
                  <button onClick={() => setSlides((x) => x.filter((_, i) => i !== k))} className="rounded p-1 text-faint hover:text-bad" aria-label="Remove slide">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
              <Input placeholder="Slide title" value={s.title} onChange={(e) => upd(k, { title: e.target.value })} className="mb-2 font-medium" />
              <Textarea rows={3} placeholder="Key points, in your own words…" value={s.body} onChange={(e) => upd(k, { body: e.target.value })} />
              {c && (
                <div className={clsx("mt-3 rounded-lg px-3 py-2 text-[13px] animate-fade-in", c.accuracy === "ok" ? "bg-good-soft text-fg-soft" : c.accuracy === "check" ? "bg-warn-soft text-fg-soft" : "bg-bad-soft text-fg-soft")}>
                  {c.comment}
                </div>
              )}
            </Card>
          );
        })}
      </div>
      <button onClick={() => setSlides((s) => [...s, { title: "", body: "" }])} className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-line py-3 text-[13px] text-muted hover:border-accent/50 hover:text-fg">
        <Plus className="h-4 w-4" /> Add slide
      </button>

      {err && <p className="mt-4 text-sm text-bad">{err}</p>}
      <Button size="lg" className="mt-5 w-full" onClick={check} loading={busy} disabled={!topic.trim()}>
        <Sparkles className="h-4 w-4" /> Get feedback
      </Button>

      {fb && (
        <Card className="mt-6 space-y-4 p-5 animate-rise">
          <p className="text-[14.5px]">{fb.overall}</p>
          {fb.missing?.length > 0 && (
            <div>
              <div className="mb-1 text-[12.5px] text-muted">Worth adding</div>
              <ul className="space-y-1 text-[13.5px] text-fg-soft">
                {fb.missing.map((m) => (
                  <li key={m}>• {m}</li>
                ))}
              </ul>
            </div>
          )}
          {fb.question && <div className="rounded-lg border border-line bg-surface-2 px-4 py-3 text-[14px] text-fg-soft"><span className="font-medium text-fg">Think first.</span> {fb.question}</div>}
        </Card>
      )}
    </div>
  );
}
