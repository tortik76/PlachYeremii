"use client";
import { CheckCircle2, CircleX, FlaskConical, MessageCircleQuestion, Plus, Sparkles } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { usePython, type RunOutput } from "@/lib/usePython";
import { Badge, Button, Card, Modal, PageHeader, Select, Textarea, Dots } from "@/components/ui";
import { Markdown } from "@/components/Markdown";

type Row = { id: string; title: string; skill: string; policy: string; dueAt: number; completed: number; inProgress: number; stuck: number; stuckNames: string[]; avgHint: number; avgAttempts: number };
type Draft = { title: string; summary: string; promptMd: string; starter: string; tests: { name: string; code: string }[]; solution: string; solutionNotes: string; skillId: string; policy: string; dueInDays: number };

export function AssignmentsClient({ classId, total, skills, assignments }: { classId: string; total: number; skills: { id: string; name: string }[]; assignments: Row[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const setPolicy = async (id: string, policy: string) => {
    await api("/api/teacher/assignments", { action: "policy", classId, id, policy });
    router.refresh();
  };
  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Assignments"
        subtitle="Coding exercises with automatic tests. Students get Socratic help and a rationed hint ladder, never the solution."
        action={
          <Button onClick={() => setOpen(true)}>
            <Plus className="h-4 w-4" /> New with AI
          </Button>
        }
      />
      <div className="space-y-3">
        {assignments.map((a) => {
          const days = Math.ceil((a.dueAt - Date.now()) / 86_400_000);
          return (
            <Card key={a.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-medium">{a.title}</span>
                    <Badge>{a.skill}</Badge>
                  </div>
                  <div className="mt-0.5 text-[12.5px] text-muted">{days < 0 ? `Was due ${-days} days ago` : days === 0 ? "Due today" : `Due in ${days} days`}</div>
                </div>
                <label className="flex cursor-pointer items-center gap-2 text-[12.5px] text-muted" title="Socratic only: the tutor uses questions, no worked examples of the same pattern">
                  <MessageCircleQuestion className="h-4 w-4" /> Socratic only
                  <input type="checkbox" className="h-4 w-4 accent-[#1f3d33]" checked={a.policy === "socratic-only"} onChange={(e) => setPolicy(a.id, e.target.checked ? "socratic-only" : "any")} />
                </label>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[
                  ["Completed", `${a.completed}/${total}`, ""],
                  ["In progress", a.inProgress, ""],
                  ["Stuck", a.stuck, a.stuck ? "text-warn" : ""],
                  ["Avg hint level", a.avgHint.toFixed(1), ""],
                ].map(([l, v, c]) => (
                  <div key={l as string} className="rounded-xl bg-bg-soft px-3 py-2">
                    <div className="text-[11.5px] text-faint">{l}</div>
                    <div className={`text-[17px] font-semibold ${c}`}>{v}</div>
                  </div>
                ))}
              </div>
              {a.stuckNames.length > 0 && <div className="mt-3 text-[12.5px] text-muted">Stuck: {a.stuckNames.join(", ")}</div>}
            </Card>
          );
        })}
      </div>
      <NewAssignment open={open} onClose={() => setOpen(false)} classId={classId} skills={skills} onPublished={() => router.refresh()} />
    </div>
  );
}

function NewAssignment({ open, onClose, classId, skills, onPublished }: { open: boolean; onClose: () => void; classId: string; skills: { id: string; name: string }[]; onPublished: () => void }) {
  const py = usePython();
  const [desc, setDesc] = useState("");
  const [skillId, setSkillId] = useState(skills[2]?.id ?? skills[0]?.id ?? "");
  useEffect(() => {
    if (!skills.some((s) => s.id === skillId)) setSkillId(skills[0]?.id ?? "");
  }, [skills, skillId]);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [check, setCheck] = useState<RunOutput | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const generate = async () => {
    setBusy("gen");
    setErr(null);
    setDraft(null);
    setCheck(null);
    try {
      const r = await api<{ draft: Draft }>("/api/teacher/assignments", { action: "generate", classId, description: desc, skillId });
      setDraft(r.draft);
      // validate: the reference solution must pass its own tests
      setBusy("check");
      setCheck(await py.run(r.draft.solution, r.draft.tests));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const publish = async () => {
    if (!draft) return;
    setBusy("pub");
    try {
      await api("/api/teacher/assignments", { action: "publish", classId, draft });
      onPublished();
      onClose();
      setDraft(null);
      setDesc("");
      setCheck(null);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(null);
    }
  };
  const allPass = check && !check.error && check.results.every((r) => r.passed);

  return (
    <Modal open={open} onClose={() => !busy && onClose()} title="New assignment" wide>
      <div className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] text-muted">What should students write?</span>
            <Textarea rows={3} placeholder="e.g. Count how many words in a sentence start with a capital letter" value={desc} onChange={(e) => setDesc(e.target.value)} />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-[12.5px] text-muted">Skill it practises</span>
            {skills.length ? (
              <Select value={skillId} onChange={(e) => setSkillId(e.target.value)}>
                {skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            ) : (
              <div className="rounded-xl border border-dashed border-line px-3 py-2 text-[12px] text-muted">This class has no skills yet. Upload material in Content and its topics become skills.</div>
            )}
            <span className="mt-1.5 block text-[11.5px] text-faint">Completing it updates this skill's mastery and roadmap progress.</span>
          </label>
        </div>
        <Button onClick={generate} loading={busy === "gen"} disabled={!desc.trim() || !skillId || !!busy}>
          <Sparkles className="h-4 w-4" /> {draft ? "Regenerate" : "Generate draft"}
        </Button>
        {err && <p className="text-sm text-bad">{err}</p>}

        {draft && (
          <div className="space-y-4 border-t border-line-soft pt-4 animate-fade-in">
            <div className="text-lg font-semibold">{draft.title}</div>
            <Markdown className="rounded-xl border border-line-soft p-4">{draft.promptMd}</Markdown>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <div className="mb-1.5 text-[12px] text-muted">Tests ({draft.tests.length})</div>
                <div className="space-y-1">
                  {draft.tests.map((t, i) => {
                    const r = check?.results[i];
                    return (
                      <div key={t.name} className="rounded-lg bg-bg-soft px-3 py-2">
                        <div className="flex items-center gap-2 text-[12.5px]">
                          {r ? r.passed ? <CheckCircle2 className="h-3.5 w-3.5 text-good" /> : <CircleX className="h-3.5 w-3.5 text-bad" /> : <span className="h-3.5 w-3.5" />}
                          {t.name}
                        </div>
                        <code className="mt-1 block whitespace-pre-wrap font-mono text-[11px] text-muted">{t.code}</code>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div>
                <div className="mb-1.5 text-[12px] text-muted">Reference solution (hidden from students)</div>
                <pre className="overflow-x-auto rounded-lg bg-bg-soft p-3 font-mono text-[12px]">{draft.solution}</pre>
              </div>
            </div>
            <div className={`flex items-center gap-2 rounded-xl px-4 py-3 text-[13px] ${busy === "check" ? "bg-surface-2" : allPass ? "bg-good-soft text-good" : "bg-warn-soft text-warn"}`}>
              <FlaskConical className="h-4 w-4" />
              {busy === "check" ? (
                <>
                  Running the reference solution against the tests <Dots />
                </>
              ) : allPass ? (
                "Verified: the reference solution passes every test."
              ) : (
                `Check failed: ${check?.error ?? "some tests fail with the reference solution"}. Regenerate before publishing.`
              )}
            </div>
            <div className="flex justify-end">
              <Button onClick={publish} loading={busy === "pub"} disabled={!allPass}>
                Publish to class
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
