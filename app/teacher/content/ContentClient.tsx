"use client";
import clsx from "clsx";
import { Check, FileText, ListChecks, ListOrdered, Network, Pencil, Presentation, Sparkles, Trash2, Upload, X, Layers } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, relTime } from "@/lib/client";
import { Badge, Button, Card, Empty, Input, PageHeader, Segmented, Textarea } from "@/components/ui";
import { Markdown } from "@/components/Markdown";
import { UploadModal } from "@/components/UploadModal";
import { CreateModal, type CreateKind } from "@/components/CreateModal";

type Item = { id: string; set_id: string | null; skill_id: string | null; type: string; prompt: string; answer: string; options: { text: string; tag?: string }[]; optionsJson: string | null; explanation: string | null; source: string | null };
type SetT = { id: string; title: string; kind: string; assigned: boolean; total: number; approved: number; createdAt: number; source: string };
type Tab = "queue" | "materials" | "quizzes" | "lessons";

export function ContentClient(p: {
  teacherId: string;
  classId: string;
  tab: Tab;
  pending: Item[];
  sets: SetT[];
  materials: { id: string; title: string; kind: string; pages: number; summary: string | null; skills: string[]; created_at: number; status: string }[];
  decks: { id: string; title: string; created_at: number }[];
  maps: { id: string; title: string; created_at: number }[];
  skills: { id: string; name: string }[];
  bank: { skill_id: string; type: string; c: number }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>(p.tab);
  const [upload, setUpload] = useState(false);
  const [create, setCreate] = useState<{ kind?: CreateKind; materialId?: string } | null>(null);
  const skillName = Object.fromEntries(p.skills.map((s) => [s.id, s.name]));

  const act = async (action: "approve" | "reject", ids: string[]) => {
    await api("/api/teacher/items", { action, ids });
    router.refresh();
  };
  const assign = async (setId: string, assigned: boolean, approveAll = false) => {
    await api("/api/teacher/sets", { setId, assigned, approveAll });
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Content"
        subtitle="Materials ground the tutor. Everything the AI generates waits for your approval before students see it."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setUpload(true)}>
              <Upload className="h-4 w-4" /> Upload
            </Button>
            <Button onClick={() => setCreate({})}>
              <Sparkles className="h-4 w-4" /> Generate
            </Button>
          </div>
        }
      />
      <Segmented
        className="mb-6"
        value={tab}
        onChange={setTab}
        options={[
          { value: "queue", label: `Review queue${p.pending.length ? ` · ${p.pending.length}` : ""}` },
          { value: "materials", label: "Materials" },
          { value: "quizzes", label: "Quizzes" },
          { value: "lessons", label: `Lessons & maps${p.decks.length + p.maps.length ? ` · ${p.decks.length + p.maps.length}` : ""}` },
        ]}
      />

      {tab === "queue" &&
        (p.pending.length === 0 ? (
          <Empty icon={<Check className="h-8 w-8" />} title="Nothing to review" text="Upload material or generate questions, and they'll appear here for approval." action={<Button onClick={() => setCreate({ kind: "quiz" })}>Generate questions</Button>} />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <p className="text-[13px] text-muted">Check each question for accuracy. Wrong options are tagged with the misconception they reveal.</p>
              <Button size="sm" variant="secondary" onClick={() => act("approve", p.pending.map((i) => i.id))}>
                <Check className="h-3.5 w-3.5" /> Approve all
              </Button>
            </div>
            {p.pending.map((it) => (
              <PendingItem key={it.id} it={it} skill={it.skill_id ? skillName[it.skill_id] : null} onAct={act} onSaved={() => router.refresh()} />
            ))}
          </div>
        ))}

      {tab === "materials" && (
        <div className="space-y-3">
          {p.materials.map((m) => (
            <Card key={m.id} className="p-5">
              <div className="flex items-start gap-4">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2">
                  <FileText className="h-5 w-5 text-accent-strong" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[15px] font-medium">{m.title}</span>
                    {m.status !== "ready" && <Badge tone="warn">Processing</Badge>}
                  </div>
                  {m.summary && <p className="mt-1 text-[13px] text-muted">{m.summary}</p>}
                  {m.skills.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {m.skills.map((s) => (
                        <span key={s} className="rounded-md bg-surface-2 px-2 py-0.5 text-[11.5px] text-fg-soft">
                          {s}
                        </span>
                      ))}
                    </div>
                  )}
                  <div className="mt-2 text-[11.5px] text-faint">
                    {m.pages} pages · {relTime(m.created_at)}
                  </div>
                </div>
                <div className="flex shrink-0 gap-1">
                  <Button size="sm" variant="ghost" onClick={() => setCreate({ kind: "quiz", materialId: m.id })}>
                    <ListChecks className="h-3.5 w-3.5" /> Quiz
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => setCreate({ kind: "presentation", materialId: m.id })}>
                    <Presentation className="h-3.5 w-3.5" /> Lesson
                  </Button>
                </div>
              </div>
            </Card>
          ))}
          <Card className="p-5">
            <div className="mb-3 text-[14px] font-medium">Approved question bank</div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {p.skills.map((s) => {
                const n = p.bank.filter((b) => b.skill_id === s.id).reduce((a, b) => a + b.c, 0);
                return (
                  <div key={s.id} className="rounded-xl bg-bg-soft px-3 py-2">
                    <div className="truncate text-[12.5px] text-fg-soft">{s.name}</div>
                    <div className="text-[16px] font-semibold">{n}</div>
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {tab === "quizzes" && (
        <Card className="divide-y divide-line-soft">
          {p.sets.length === 0 && <div className="p-5 text-[13px] text-muted">No quizzes yet.</div>}
          {p.sets.map((s) => (
            <div key={s.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              {s.kind === "flashcards" ? <Layers className="h-[18px] w-[18px] text-faint" /> : s.kind === "parsons" ? <ListOrdered className="h-[18px] w-[18px] text-faint" /> : <ListChecks className="h-[18px] w-[18px] text-faint" />}
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-medium">{s.title}</div>
                <div className="text-[12px] text-muted">
                  {s.approved}/{s.total} approved · {s.source === "ai" ? "AI-generated" : "By you"} · {relTime(s.createdAt)}
                </div>
              </div>
              {s.assigned ? (
                <>
                  <Badge tone="good">Assigned</Badge>
                  <Button size="sm" variant="ghost" onClick={() => assign(s.id, false)}>
                    Unassign
                  </Button>
                </>
              ) : s.approved < s.total ? (
                <Button size="sm" variant="secondary" onClick={() => assign(s.id, true, true)}>
                  Approve all & assign
                </Button>
              ) : (
                <Button size="sm" onClick={() => assign(s.id, true)}>
                  Assign to class
                </Button>
              )}
            </div>
          ))}
        </Card>
      )}

      {tab === "lessons" &&
        (p.decks.length + p.maps.length === 0 ? (
          <Empty
            icon={<Presentation className="h-8 w-8" />}
            title="No lessons or concept maps yet"
            text="Generate an interactive lesson (with check questions and speaker notes) or a concept map. Students in this class can open both from their Library."
            action={
              <div className="flex gap-2">
                <Button variant="secondary" onClick={() => setCreate({ kind: "conceptmap" })}>
                  Concept map
                </Button>
                <Button onClick={() => setCreate({ kind: "presentation" })}>Lesson</Button>
              </div>
            }
          />
        ) : (
          <Card className="divide-y divide-line-soft">
            {[...p.decks.map((d) => ({ ...d, kind: "deck" as const })), ...p.maps.map((m) => ({ ...m, kind: "map" as const }))]
              .sort((a, b) => b.created_at - a.created_at)
              .map((d) => (
                <Link
                  key={d.kind + d.id}
                  href={d.kind === "deck" ? `/teacher/content/deck/${d.id}` : `/teacher/content/map/${d.id}`}
                  className="flex items-center gap-4 px-5 py-4 first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-2"
                >
                  {d.kind === "deck" ? <Presentation className="h-[18px] w-[18px] text-faint" /> : <Network className="h-[18px] w-[18px] text-faint" />}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium">{d.title}</div>
                    <div className="text-[12px] text-muted">{d.kind === "deck" ? "Interactive lesson" : "Concept map"}</div>
                  </div>
                  <span className="text-[12px] text-muted">{relTime(d.created_at)}</span>
                </Link>
              ))}
          </Card>
        ))}

      <UploadModal open={upload} onClose={() => setUpload(false)} onDone={() => router.refresh()} classId={p.classId} teacher />
      <CreateModal
        open={!!create}
        onClose={() => setCreate(null)}
        teacher
        classId={p.classId}
        initial={create ?? undefined}
        materials={p.materials.filter((m) => m.status === "ready")}
        skills={p.skills}
        onCreated={(kind, r) => {
          if (kind === "presentation" && r.id) router.push(`/teacher/content/deck/${r.id}`);
          else if (kind === "conceptmap" && r.id) router.push(`/teacher/content/map/${r.id}`);
          else {
            setTab("queue");
            router.refresh();
          }
        }}
      />
    </div>
  );
}

function PendingItem({ it, skill, onAct, onSaved }: { it: Item; skill: string | null; onAct: (a: "approve" | "reject", ids: string[]) => void; onSaved: () => void }) {
  const [edit, setEdit] = useState(false);
  const [prompt, setPrompt] = useState(it.prompt);
  const [answer, setAnswer] = useState(it.answer);
  const [busy, setBusy] = useState(false);
  const parsonsLines = it.type === "parsons" ? parseLines(it.answer) : [];
  const parsonsDistractors = it.type === "parsons" ? (safeJson(it.optionsJson)?.distractors ?? []) : [];
  const save = async () => {
    setBusy(true);
    await api("/api/teacher/items", { action: "update", ids: [it.id], patch: { prompt, answer } });
    setBusy(false);
    setEdit(false);
    onSaved();
  };
  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge tone="accent">{it.type === "mcq" ? "Multiple choice" : it.type === "short" ? "Short answer" : it.type === "parsons" ? "Code order" : "Flashcard"}</Badge>
        {skill && <Badge>{skill}</Badge>}
        {it.source && <span className="text-[11.5px] text-faint">{it.source}</span>}
      </div>
      {edit ? (
        <div className="space-y-2">
          <Textarea rows={3} value={prompt} onChange={(e) => setPrompt(e.target.value)} />
          <Input value={answer} onChange={(e) => setAnswer(e.target.value)} placeholder="Answer" />
        </div>
      ) : (
        <>
          <Markdown className="text-[14.5px]">{it.prompt}</Markdown>
          {it.type === "mcq" ? (
            <div className="mt-3 space-y-1.5">
              {it.options.map((o) => (
                <div key={o.text} className={clsx("flex items-center gap-2 rounded-lg px-3 py-1.5 text-[13px]", o.text === it.answer ? "bg-good-soft text-fg" : "bg-bg-soft text-fg-soft")}>
                  {o.text === it.answer ? <Check className="h-3.5 w-3.5 text-good" /> : <span className="w-3.5" />}
                  <span className="flex-1">{o.text}</span>
                  {o.tag && <span className="text-[11px] text-warn">{o.tag}</span>}
                </div>
              ))}
            </div>
          ) : it.type === "parsons" ? (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1.5 text-[11.5px] font-medium uppercase tracking-wide text-faint">Solution in order</div>
                <div className="space-y-1">
                  {parsonsLines.map((l, i) => (
                    <div key={i} className="rounded-lg bg-good-soft px-3 py-1.5 font-mono text-[12.5px] text-fg-soft">
                      <span className="mr-2 text-faint">{i + 1}.</span>
                      {l}
                    </div>
                  ))}
                </div>
              </div>
              {parsonsDistractors.length > 0 && (
                <div>
                  <div className="mb-1.5 text-[11.5px] font-medium uppercase tracking-wide text-faint">Distractors (never correct)</div>
                  <div className="space-y-1">
                    {parsonsDistractors.map((l, i) => (
                      <div key={i} className="rounded-lg bg-warn-soft px-3 py-1.5 font-mono text-[12.5px] text-fg-soft">
                        {l}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="mt-3 rounded-lg bg-bg-soft px-3 py-2 text-[13px] text-fg-soft">
              <span className="text-faint">Answer: </span>
              {it.answer}
            </div>
          )}
          {it.explanation && <p className="mt-2 text-[12.5px] text-muted">{it.explanation}</p>}
        </>
      )}
      <div className="mt-4 flex justify-end gap-2">
        {edit ? (
          <>
            <Button size="sm" variant="ghost" onClick={() => setEdit(false)}>
              <X className="h-3.5 w-3.5" /> Cancel
            </Button>
            <Button size="sm" onClick={save} loading={busy}>
              Save
            </Button>
          </>
        ) : (
          <>
            <Button size="sm" variant="ghost" onClick={() => onAct("reject", [it.id])}>
              <Trash2 className="h-3.5 w-3.5" /> Reject
            </Button>
            {it.type !== "parsons" && (
              <Button size="sm" variant="ghost" onClick={() => setEdit(true)}>
                <Pencil className="h-3.5 w-3.5" /> Edit
              </Button>
            )}
            <Button size="sm" variant="good" onClick={() => onAct("approve", [it.id])}>
              <Check className="h-3.5 w-3.5" /> Approve
            </Button>
          </>
        )}
      </div>
    </Card>
  );
}

function parseLines(s: string): string[] {
  try {
    const x = JSON.parse(s);
    return Array.isArray(x) ? x.map(String) : [];
  } catch {
    return [];
  }
}

function safeJson(s: string | null): { distractors?: string[] } | null {
  if (!s) return null;
  try {
    return JSON.parse(s);
  } catch {
    return null;
  }
}
