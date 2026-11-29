"use client";
import { Bot, FileText, ImageIcon, Layers, ListChecks, ListOrdered, MoreHorizontal, Network, PenLine, Presentation, Sparkles, Trash2, Upload } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { api, relTime } from "@/lib/client";
import { Badge, Button, Card, Empty, PageHeader, Segmented } from "@/components/ui";
import { UploadModal } from "@/components/UploadModal";
import { CreateModal, type CreateKind } from "@/components/CreateModal";

type Mat = { id: string; title: string; kind: string; pages: number; summary: string | null; class_id: string | null; owner_id: string; created_at: number; status: string };

export function LibraryClient({
  userId,
  materials,
  decks,
  maps,
  sets,
  skills,
}: {
  userId: string;
  materials: Mat[];
  decks: { id: string; title: string; created_at: number }[];
  maps: { id: string; title: string; created_at: number }[];
  sets: { id: string; title: string; kind: string; created_at: number }[];
  skills: { id: string; name: string }[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<"materials" | "created">("materials");
  const [upload, setUpload] = useState(false);
  const [create, setCreate] = useState<{ kind?: CreateKind; materialId?: string } | null>(null);

  const created = [
    ...decks.map((d) => ({ ...d, type: "deck" as const })),
    ...maps.map((m) => ({ ...m, type: "map" as const })),
    ...sets.map((s) => ({ ...s, type: s.kind === "flashcards" ? ("cards" as const) : s.kind === "parsons" ? ("parsons" as const) : ("quiz" as const) })),
  ].sort((a, b) => b.created_at - a.created_at);

  const onCreated = (kind: CreateKind, r: { setId?: string; id?: string }) => {
    if (kind === "presentation" && r.id) router.push(`/student/library/deck/${r.id}`);
    else if (kind === "conceptmap" && r.id) router.push(`/student/library/map/${r.id}`);
    else if (kind === "flashcards" && r.setId) router.push(`/student/practice/review?set=${r.setId}`);
    else if ((kind === "quiz" || kind === "parsons") && r.setId) router.push(`/student/practice/quiz/${r.setId}`);
  };

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader
        title="Library"
        subtitle="Your class materials and your own notes. The tutor answers from them and cites the page."
        action={
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setUpload(true)}>
              <Upload className="h-4 w-4" /> Upload
            </Button>
            <Button onClick={() => setCreate({})}>
              <Sparkles className="h-4 w-4" /> Create
            </Button>
          </div>
        }
      />

      <Segmented
        className="mb-5"
        value={tab}
        onChange={setTab}
        options={[
          { value: "materials", label: `Materials · ${materials.length}` },
          { value: "created", label: `Made by you · ${created.length}` },
        ]}
      />

      {tab === "materials" &&
        (materials.length === 0 ? (
          <Empty icon={<FileText className="h-8 w-8" />} title="No materials yet" text="Upload your notes, a PDF, or a photo of a textbook page." action={<Button onClick={() => setUpload(true)}>Upload</Button>} />
        ) : (
          <div className="space-y-2">
            {materials.map((m) => (
              <MaterialRow key={m.id} m={m} mine={m.owner_id === userId} onCreate={(kind) => setCreate({ kind, materialId: m.id })} onDeleted={() => router.refresh()} />
            ))}
          </div>
        ))}

      {tab === "created" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Link href="/student/library/deck/new" className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-[13.5px] text-muted transition-colors hover:border-accent/50 hover:text-fg">
              <PenLine className="h-5 w-5 text-accent-strong" />
              <div>
                <div className="font-medium text-fg">Build your own slides</div>
                <div className="text-[12px]">You write them, the AI coaches you</div>
              </div>
            </Link>
            <Link href="/student/library/map/new" className="flex items-center gap-3 rounded-2xl border border-dashed border-line p-4 text-[13.5px] text-muted transition-colors hover:border-accent/50 hover:text-fg">
              <Network className="h-5 w-5 text-accent-strong" />
              <div>
                <div className="font-medium text-fg">Draw your own concept map</div>
                <div className="text-[12px]">Connect the ideas, get feedback</div>
              </div>
            </Link>
          </div>
          {created.length === 0 ? (
            <Empty icon={<Sparkles className="h-8 w-8" />} title="Nothing created yet" text="Turn any material or topic into flashcards, a quiz, an interactive lesson, or a concept map." action={<Button onClick={() => setCreate({})}>Create</Button>} />
          ) : (
            <Card className="divide-y divide-line-soft">
              {created.map((c) => {
                const meta = {
                  deck: { icon: Presentation, href: `/student/library/deck/${c.id}`, label: "Interactive lesson" },
                  map: { icon: Network, href: `/student/library/map/${c.id}`, label: "Concept map" },
                  cards: { icon: Layers, href: `/student/practice/review?set=${c.id}`, label: "Flashcards" },
                  quiz: { icon: ListChecks, href: `/student/practice/quiz/${c.id}`, label: "Quiz" },
                  parsons: { icon: ListOrdered, href: `/student/practice/quiz/${c.id}`, label: "Code order puzzles" },
                }[c.type];
                return (
                  <Link key={c.type + c.id} href={meta.href} className="group flex items-center gap-4 px-5 py-3.5 first:rounded-t-2xl last:rounded-b-2xl hover:bg-surface-2">
                    <meta.icon className="h-[18px] w-[18px] text-faint group-hover:text-accent-strong" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[14px] font-medium">{c.title}</div>
                      <div className="text-[12px] text-muted">
                        {meta.label} · {relTime(c.created_at)}
                      </div>
                    </div>
                  </Link>
                );
              })}
            </Card>
          )}
        </div>
      )}

      <UploadModal open={upload} onClose={() => setUpload(false)} onDone={() => router.refresh()} />
      <CreateModal open={!!create} onClose={() => setCreate(null)} onCreated={onCreated} materials={materials.filter((m) => m.status === "ready")} skills={skills} initial={create ?? undefined} />
    </div>
  );
}

function MaterialRow({ m, mine, onCreate, onDeleted }: { m: Mat; mine: boolean; onCreate: (k: CreateKind) => void; onDeleted: () => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const Icon = m.kind === "image" ? ImageIcon : FileText;
  const del = async () => {
    if (!confirm(`Delete "${m.title}"?`)) return;
    await api(`/api/materials/${m.id}`, undefined, "DELETE");
    onDeleted();
  };
  return (
    <Card className="flex items-start gap-4 p-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-surface-2">
        <Icon className="h-5 w-5 text-accent-strong" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[14.5px] font-medium">{m.title}</span>
          {m.class_id ? <Badge tone="info">Class</Badge> : <Badge>Personal</Badge>}
          {m.status !== "ready" && <Badge tone="warn">Processing</Badge>}
        </div>
        {m.summary && <p className="mt-1 line-clamp-2 text-[13px] text-muted">{m.summary}</p>}
        <div className="mt-1.5 text-[11.5px] text-faint">
          {m.pages} page{m.pages === 1 ? "" : "s"} · {m.kind.toUpperCase()} · {relTime(m.created_at)}
        </div>
      </div>
      <div ref={ref} className="relative">
        <button onClick={() => setOpen((o) => !o)} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Actions">
          <MoreHorizontal className="h-4 w-4" />
        </button>
        {open && (
          <div className="absolute right-0 top-full z-20 mt-1 w-56 overflow-hidden rounded-xl border border-line bg-surface-2 py-1 shadow-2xl animate-fade-in">
            {[
              { k: "flashcards" as const, icon: Layers, label: "Make flashcards" },
              { k: "quiz" as const, icon: ListChecks, label: "Make a practice quiz" },
              { k: "presentation" as const, icon: Presentation, label: "Interactive lesson" },
              { k: "conceptmap" as const, icon: Network, label: "Concept map" },
            ].map((o) => (
              <button key={o.k} onClick={() => (setOpen(false), onCreate(o.k))} className="flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-fg-soft hover:bg-surface-3">
                <o.icon className="h-4 w-4 text-faint" /> {o.label}
              </button>
            ))}
            <Link href={`/student/tutor?q=${encodeURIComponent(`Help me study "${m.title}". Start by asking what I already know.`)}`} className="flex w-full items-center gap-2.5 px-3 py-2 text-[13px] text-fg-soft hover:bg-surface-3">
              <Bot className="h-4 w-4 text-faint" /> Study it with the tutor
            </Link>
            {mine && (
              <button onClick={del} className="flex w-full items-center gap-2.5 border-t border-line px-3 py-2 text-[13px] text-bad hover:bg-surface-3">
                <Trash2 className="h-4 w-4" /> Delete
              </button>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}

