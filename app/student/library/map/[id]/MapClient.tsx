"use client";
import { ArrowLeft, Plus, Sparkles, Trash2, X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { api } from "@/lib/client";
import { ConceptMap, type CMLink, type CMNode } from "@/components/ConceptMap";
import { Button, Card, Input, Modal, Select, Tip } from "@/components/ui";

export function MapView({ nodes, links }: { nodes: CMNode[]; links: CMLink[] }) {
  return <ConceptMap nodes={nodes} links={links} />;
}

type Fb = { score: number; good: string[]; missing: string[]; wrong: string[]; question: string };

export function MapBuilder({ skills }: { skills: { id: string; name: string }[] }) {
  const [skillId, setSkillId] = useState(skills[0]?.id ?? "");
  const [freeTopic, setFreeTopic] = useState("");
  const topic = skills.find((s) => s.id === skillId)?.name ?? freeTopic;
  const [nodes, setNodes] = useState<CMNode[]>([]);
  const [links, setLinks] = useState<CMLink[]>([]);
  const [label, setLabel] = useState("");
  const [sel, setSel] = useState<string | null>(null);
  const [pending, setPending] = useState<{ source: string; target: string } | null>(null);
  const [linkLabel, setLinkLabel] = useState("");
  const [fb, setFb] = useState<Fb | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const add = () => {
    const l = label.trim();
    if (!l || nodes.some((n) => n.label.toLowerCase() === l.toLowerCase())) return;
    setNodes((n) => [...n, { id: "n" + Date.now(), label: l, group: n.length % 4 }]);
    setLabel("");
  };
  const click = (id: string) => {
    if (!sel) return setSel(id);
    if (sel === id) return setSel(null);
    setPending({ source: sel, target: id });
    setSel(null);
  };
  const confirmLink = () => {
    if (!pending) return;
    setLinks((l) => [...l, { ...pending, label: linkLabel.trim() || "relates to" }]);
    setPending(null);
    setLinkLabel("");
  };
  const check = async () => {
    setBusy(true);
    setErr(null);
    try {
      setFb(await api<Fb>("/api/concept-map/check", { topic, skillId: skillId || null, nodes, links }));
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const name = (id: string) => nodes.find((n) => n.id === id)?.label;

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 flex items-center gap-3">
        <Link href="/student/library" className="rounded-lg p-1.5 text-muted hover:bg-surface-2 hover:text-fg" aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        <h1 className="text-xl font-semibold tracking-tight">Draw your own concept map</h1>
      </div>
      <Tip>Add the key ideas of a topic, then connect them: click one concept, then another, and name the link (e.g. “range() → produces → numbers”). Building the map yourself shows you what you really understand.</Tip>

      <div className="mt-5 grid gap-4 lg:grid-cols-[1fr_300px]">
        <Card className="overflow-hidden p-2">
          {nodes.length === 0 ? (
            <div className="flex h-[480px] items-center justify-center text-[13.5px] text-faint">Add your first concept →</div>
          ) : (
            <ConceptMap nodes={nodes} links={links} height={480} selected={sel} onNodeClick={click} />
          )}
        </Card>
        <div className="space-y-4">
          <Card className="space-y-3 p-4">
            {skills.length ? (
              <Select value={skillId} onChange={(e) => setSkillId(e.target.value)}>
                {skills.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </Select>
            ) : (
              <Input placeholder="Topic of your map" value={freeTopic} onChange={(e) => setFreeTopic(e.target.value)} />
            )}
            <div className="flex gap-2">
              <Input placeholder="New concept" value={label} onChange={(e) => setLabel(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} />
              <Button size="icon" onClick={add} aria-label="Add concept">
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            {sel && <p className="text-[12px] text-accent">Now click the concept to connect “{name(sel)}” to.</p>}
            {links.length > 0 && (
              <div className="max-h-48 space-y-1 overflow-y-auto">
                {links.map((l, i) => (
                  <div key={i} className="flex items-center gap-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[12px]">
                    <span className="flex-1 truncate">
                      {name(l.source)} <span className="text-faint">→ {l.label} →</span> {name(l.target)}
                    </span>
                    <button onClick={() => setLinks((x) => x.filter((_, k) => k !== i))} className="text-faint hover:text-bad" aria-label="Remove link">
                      <X className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
            {nodes.length > 0 && (
              <button onClick={() => (setNodes([]), setLinks([]), setFb(null))} className="flex items-center gap-1 text-[12px] text-faint hover:text-bad">
                <Trash2 className="h-3 w-3" /> Clear
              </button>
            )}
          </Card>
          <Button className="w-full" onClick={check} loading={busy} disabled={nodes.length < 2 || !topic.trim()}>
            <Sparkles className="h-4 w-4" /> Check my map
          </Button>
          {err && <p className="text-sm text-bad">{err}</p>}
          {fb && (
            <Card className="space-y-3 p-4 text-[13px] animate-rise">
              <div className="text-2xl font-semibold">
                {fb.score}
                <span className="text-sm text-faint">/100</span>
              </div>
              {fb.good?.length > 0 && <List title="Good" items={fb.good} tone="text-good" />}
              {fb.wrong?.length > 0 && <List title="Check these links" items={fb.wrong} tone="text-bad" />}
              {fb.missing?.length > 0 && <List title="Missing" items={fb.missing} tone="text-warn" />}
              {fb.question && <div className="rounded-md border border-line bg-surface-2 px-3 py-2 text-fg-soft"><span className="font-medium text-fg">Think first.</span> {fb.question}</div>}
            </Card>
          )}
        </div>
      </div>

      <Modal open={!!pending} onClose={() => setPending(null)} title="Name the connection">
        {pending && (
          <div className="space-y-4">
            <p className="text-[14px] text-muted">
              <span className="text-fg">{name(pending.source)}</span> → ? → <span className="text-fg">{name(pending.target)}</span>
            </p>
            <Input autoFocus placeholder="e.g. is a, needs, returns, produces" value={linkLabel} onChange={(e) => setLinkLabel(e.target.value)} onKeyDown={(e) => e.key === "Enter" && confirmLink()} />
            <Button className="w-full" onClick={confirmLink}>
              Connect
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function List({ title, items, tone }: { title: string; items: string[]; tone: string }) {
  return (
    <div>
      <div className={`mb-1 text-[11.5px] font-medium ${tone}`}>{title}</div>
      <ul className="space-y-0.5 text-fg-soft">
        {items.map((x) => (
          <li key={x}>• {x}</li>
        ))}
      </ul>
    </div>
  );
}
