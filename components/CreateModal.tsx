"use client";
import clsx from "clsx";
import { Layers, ListChecks, ListOrdered, Network, Presentation } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/client";
import { Button, Dots, Input, Modal, Select } from "./ui";

export type CreateKind = "flashcards" | "quiz" | "parsons" | "presentation" | "conceptmap";

const KINDS: { k: CreateKind; icon: typeof Layers; label: string; text: string }[] = [
  { k: "flashcards", icon: Layers, label: "Flashcards", text: "Added to spaced review" },
  { k: "quiz", icon: ListChecks, label: "Practice quiz", text: "Multiple choice + explain" },
  { k: "parsons", icon: ListOrdered, label: "Code order puzzles", text: "Drag shuffled lines into a working program" },
  { k: "presentation", icon: Presentation, label: "Interactive lesson", text: "Slides with check questions" },
  { k: "conceptmap", icon: Network, label: "Concept map", text: "See how ideas connect" },
];

export function CreateModal({
  open,
  onClose,
  onCreated,
  materials,
  skills,
  initial,
  teacher,
  classId,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (kind: CreateKind, r: { setId?: string; id?: string; count?: number }) => void;
  materials: { id: string; title: string }[];
  skills: { id: string; name: string }[];
  initial?: { kind?: CreateKind; materialId?: string; skillId?: string };
  teacher?: boolean;
  classId?: string | null;
}) {
  const [kind, setKind] = useState<CreateKind>(initial?.kind ?? "flashcards");
  const [source, setSource] = useState<"material" | "skill" | "topic">(initial?.materialId ? "material" : initial?.skillId ? "skill" : materials.length ? "material" : skills.length ? "skill" : "topic");
  const [materialId, setMaterialId] = useState(initial?.materialId ?? materials[0]?.id ?? "");
  const [skillId, setSkillId] = useState(initial?.skillId ?? skills[0]?.id ?? "");
  const [topic, setTopic] = useState("");
  const [n, setN] = useState(8);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (initial?.kind) setKind(initial.kind);
    if (initial?.materialId) {
      setSource("material");
      setMaterialId(initial.materialId);
    } else if (initial?.skillId) {
      setSource("skill");
      setSkillId(initial.skillId);
    }
  }, [open, initial]);

  const go = async () => {
    setBusy(true);
    setErr(null);
    try {
      const r = await api("/api/generate", {
        kind,
        n,
        classId,
        materialId: source === "material" ? materialId : null,
        skillId: source === "skill" ? skillId : null,
        topic: source === "topic" ? topic : null,
      });
      onCreated(kind, r);
      onClose();
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={() => !busy && onClose()} title="Create with AI">
      <div className="space-y-5">
        <div className="grid grid-cols-2 gap-2">
          {KINDS.map((o) => (
            <button
              key={o.k}
              onClick={() => setKind(o.k)}
              className={clsx("flex items-start gap-3 rounded-xl border p-3 text-left transition-colors", kind === o.k ? "border-accent/60 bg-accent-soft" : "border-line hover:bg-surface-2")}
            >
              <o.icon className={clsx("mt-0.5 h-[18px] w-[18px]", kind === o.k ? "text-accent-strong" : "text-faint")} />
              <div>
                <div className="text-[13.5px] font-medium">{o.label}</div>
                <div className="text-[11.5px] text-muted">{o.text}</div>
              </div>
            </button>
          ))}
        </div>

        <div>
          <div className="mb-2 text-[12.5px] text-muted">Based on</div>
          <div className="mb-2 flex gap-1.5">
            {(["material", "skill", "topic"] as const).map((s) => (
              <button
                key={s}
                disabled={(s === "material" && !materials.length) || (s === "skill" && !skills.length)}
                onClick={() => setSource(s)}
                className={clsx("rounded-lg border px-3 py-1.5 text-[12.5px] capitalize disabled:opacity-40", source === s ? "border-accent/60 bg-accent-soft text-fg" : "border-line text-muted hover:text-fg")}
              >
                {s === "skill" ? "A class skill" : s === "material" ? "A material" : "Any topic"}
              </button>
            ))}
          </div>
          {source === "material" && (
            <Select value={materialId} onChange={(e) => setMaterialId(e.target.value)}>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.title}
                </option>
              ))}
            </Select>
          )}
          {source === "skill" && (
            <Select value={skillId} onChange={(e) => setSkillId(e.target.value)}>
              {skills.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
          {source === "topic" && <Input placeholder="e.g. while loops vs for loops" value={topic} onChange={(e) => setTopic(e.target.value)} />}
        </div>

        {(kind === "flashcards" || kind === "quiz" || kind === "parsons") && (
          <label className="block">
            <span className="mb-1.5 flex justify-between text-[12.5px] text-muted">
              How many <span className="text-fg">{n}</span>
            </span>
            <input type="range" min={4} max={12} value={n} onChange={(e) => setN(+e.target.value)} className="w-full" />
          </label>
        )}
        {teacher && (kind === "flashcards" || kind === "quiz" || kind === "parsons") && <p className="text-[12px] text-muted">Generated questions go to your review queue. Students only see them after you approve them.</p>}
        {teacher && (kind === "presentation" || kind === "conceptmap") && <p className="text-[12px] text-muted">It opens when it's ready, and students in this class can find it in their Library.</p>}
        {err && <p className="text-sm text-bad">{err}</p>}
        <Button className="w-full" onClick={go} loading={busy} disabled={source === "topic" && !topic.trim()}>
          {busy ? "Creating" : "Create"}
        </Button>
        {busy && (
          <p className="text-center text-[12px] text-faint">
            Grounding it in your materials <Dots />
          </p>
        )}
      </div>
    </Modal>
  );
}
