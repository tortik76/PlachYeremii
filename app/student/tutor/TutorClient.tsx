"use client";
import clsx from "clsx";
import { ArrowUp, Camera, ChevronDown, History, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api, relTime } from "@/lib/client";
import { TUTOR_MODES, autoMode, levelFor, LEVEL_LABEL, type TutorMode } from "@/lib/mastery";
import { Message, type ChatMsg } from "@/components/chat/Message";
import { PhotoModal } from "@/components/chat/PhotoModal";
import { Dots } from "@/components/ui";

type Skill = { id: string; name: string; p: number };

/** Starter questions built from the student's own unlocked skills (weakest first), so they always match their class. None without skills. */
function suggestions(skills: Skill[], teachback: boolean): string[] {
  const names = [...skills].sort((a, b) => a.p - b.p).slice(0, 3).map((s) => s.name);
  if (teachback) return names.map((n) => `Let me explain ${n} to you`);
  const templates = [(n: string) => `Help me understand ${n}`, (n: string) => `Quiz me on ${n}`, (n: string) => `What's a common mistake with ${n}?`];
  return names.map((n, i) => templates[i](n));
}

function Dropdown<T extends string>({ value, options, onChange, label, align = "left" }: { value: T; options: { id: T; label: string; blurb?: string }[]; onChange: (v: T) => void; label: string; align?: "left" | "right" }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        e.preventDefault();
        setOpen(false);
        ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
      }
    };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("mousedown", h);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const cur = options.find((o) => o.id === value);
  return (
    <div ref={ref} className="relative">
      <button aria-expanded={open} onClick={() => setOpen((o) => !o)} className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[12.5px] text-muted transition-colors hover:bg-surface-2 hover:text-fg">
        <span className="text-faint">{label}</span> <span className="font-medium text-fg-soft">{cur?.label}</span> <ChevronDown className="h-3.5 w-3.5" />
      </button>
      {open && (
        <div className={clsx("absolute bottom-full z-30 mb-2 max-h-80 w-64 overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-pop animate-fade-in", align === "right" ? "right-0" : "left-0")}>
          {options.map((o) => (
            <button
              key={o.id}
              onClick={() => {
                onChange(o.id);
                setOpen(false);
              }}
              className={clsx("block w-full rounded-lg px-3 py-2 text-left hover:bg-surface-3", o.id === value && "bg-surface-3")}
            >
              <div className="text-[13px] font-medium">{o.label}</div>
              {o.blurb && <div className="text-[11.5px] text-muted">{o.blurb}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function TutorClient({ name, skills, initialSkill, initialMode, initialChat, initialQ }: { name: string; skills: Skill[]; initialSkill: string | null; initialMode: string; initialChat: string | null; initialQ: string | null }) {
  const [chatId, setChatId] = useState<string | null>(initialChat);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState(initialQ ?? "");
  const [mode, setMode] = useState<TutorMode>((TUTOR_MODES.some((m) => m.id === initialMode) ? initialMode : "auto") as TutorMode);
  const [skill, setSkill] = useState<string>(initialSkill ?? "any");
  const [busy, setBusy] = useState(false);
  const [phase, setPhase] = useState("Thinking");
  const [err, setErr] = useState<string | null>(null);
  const [history, setHistory] = useState<{ id: string; title: string; updated_at: number }[] | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [photo, setPhoto] = useState(false);
  const bottom = useRef<HTMLDivElement>(null);
  const ta = useRef<HTMLTextAreaElement>(null);

  const cur = skills.find((s) => s.id === skill);
  const effective = mode === "auto" ? (cur ? autoMode(cur.p) : null) : mode;
  const teachback = mode === "teachback";

  useEffect(() => {
    bottom.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, busy]);

  const loadChat = useCallback(async (id: string) => {
    try {
      const r = await api<{ chat: { mode: string }; messages: ChatMsg[] }>(`/api/tutor/chats/${id}`);
      setChatId(id);
      setMessages(r.messages);
      if (r.chat.mode) setMode(r.chat.mode as TutorMode);
    } catch (e) {
      setErr((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (initialChat) loadChat(initialChat);
  }, [initialChat, loadChat]);

  const openHistory = async () => {
    setShowHistory((s) => !s);
    const r = await api<{ chats: { id: string; title: string; updated_at: number }[] }>("/api/tutor/chats");
    setHistory(r.chats);
  };

  const send = async (text?: string, display?: string) => {
    const msg = (text ?? input).trim();
    if (!msg || busy) return;
    setErr(null);
    setInput("");
    const tempId = "tmp" + Date.now();
    setMessages((m) => [...m, { id: tempId, role: "user", content: display ?? msg }]);
    setBusy(true);
    setPhase("Thinking");
    const t1 = setTimeout(() => setPhase("Checking it doesn't give the answer away"), 2200);
    try {
      const r = await api<{ chatId: string; message: ChatMsg }>("/api/tutor/chat", { chatId, message: msg, displayMessage: display ?? null, mode, skillId: skill === "any" ? null : skill });
      setChatId(r.chatId);
      setMessages((m) => [...m, r.message]);
    } catch (e) {
      setErr((e as Error).message);
      setMessages((m) => m.filter((x) => x.id !== tempId));
      setInput(msg);
    } finally {
      clearTimeout(t1);
      setBusy(false);
      ta.current?.focus();
    }
  };

  const newChat = () => {
    setChatId(null);
    setMessages([]);
    setErr(null);
    setShowHistory(false);
    ta.current?.focus();
  };

  const del = async (id: string) => {
    await api(`/api/tutor/chats/${id}`, undefined, "DELETE");
    setHistory((h) => h?.filter((c) => c.id !== id) ?? null);
    if (id === chatId) newChat();
  };

  const empty = messages.length === 0;

  return (
    <div className="mx-auto flex h-[calc(100dvh-9.5rem)] max-w-3xl flex-col lg:h-[calc(100dvh-4.5rem)]">
      {/* top bar */}
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2 text-[13px] text-muted">
          <ShieldCheck className="h-4 w-4 text-good" /> Guides you with questions; never hands out solutions
        </div>
        <div className="relative flex items-center gap-1">
          <button onClick={openHistory} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" title="Past chats">
            <History className="h-[18px] w-[18px]" />
          </button>
          <button onClick={newChat} className="rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" title="New chat">
            <Plus className="h-[18px] w-[18px]" />
          </button>
          {showHistory && (
            <div className="absolute right-0 top-full z-30 mt-1 max-h-96 w-72 overflow-y-auto rounded-lg border border-line bg-surface p-1 shadow-pop animate-fade-in">
              {!history ? (
                <div className="p-3">
                  <Dots />
                </div>
              ) : history.length === 0 ? (
                <div className="p-3 text-[13px] text-muted">No past chats yet.</div>
              ) : (
                history.map((c) => (
                  <div key={c.id} className="group flex items-center rounded-lg hover:bg-surface-3">
                    <button
                      onClick={() => {
                        loadChat(c.id);
                        setShowHistory(false);
                      }}
                      className="min-w-0 flex-1 px-3 py-2 text-left"
                    >
                      <div className="truncate text-[13px]">{c.title}</div>
                      <div className="text-[11px] text-faint">{relTime(c.updated_at)}</div>
                    </button>
                    <button onClick={() => del(c.id)} className="mr-1 rounded p-1.5 text-faint opacity-0 hover:text-bad group-hover:opacity-100" title="Delete">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>

      {/* messages */}
      <div className="-mx-2 flex-1 overflow-y-auto px-2">
        {empty ? (
          <div className="flex h-full flex-col items-center justify-center pb-10 text-center animate-fade-in">
            {teachback ? (
              <>
                <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-line bg-surface-2 text-xl font-bold text-accent">S</div>
                <h2 className="text-2xl font-semibold tracking-tight">Teach Sam something</h2>
                <p className="mt-2 max-w-md text-[14.5px] text-muted">Sam is a classmate who's a bit confused. Explaining it to Sam is one of the best ways to find out what you really understand.</p>
              </>
            ) : (
              <>
                <h2 className="text-2xl font-semibold tracking-tight">What are we learning, {name}?</h2>
                <p className="mt-2 max-w-md text-[14.5px] text-muted">
                  Ask about anything from class. I'll help you work it out yourself, one step at a time.
                  {cur && effective && (
                    <>
                      {" "}
                      For <span className="text-fg-soft">{cur.name}</span> you're at <span className="text-fg-soft">{LEVEL_LABEL[levelFor(cur.p)]}</span>, so I'll use{" "}
                      <span className="text-fg-soft">{TUTOR_MODES.find((m) => m.id === effective)?.label.toLowerCase()}</span>.
                    </>
                  )}
                </p>
              </>
            )}
            <div className="mt-7 flex w-full max-w-md flex-col gap-2">
              {suggestions(skills, teachback).map((s) => (
                <button key={s} onClick={() => send(s)} className="rounded-lg border border-line bg-surface px-4 py-3 text-left text-[13.5px] text-fg-soft transition-colors hover:border-accent/40 hover:text-fg">
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="space-y-6 py-4">
            {messages.map((m) => (
              <Message key={m.id} m={m} teachback={teachback} />
            ))}
            {busy && (
              <div className="flex items-center gap-3 animate-fade-in">
                <div className={clsx("flex h-7 w-7 items-center justify-center rounded-md border border-line text-[12px] font-bold", teachback ? "bg-surface-2 text-accent" : "bg-accent-soft text-accent")}>{teachback ? "S" : "M"}</div>
                <Dots />
                <span className="text-[12.5px] text-faint">{phase}…</span>
              </div>
            )}
            <div ref={bottom} />
          </div>
        )}
      </div>

      {/* composer */}
      <div className="pt-3">
        {err && <div className="mb-2 rounded-lg bg-bad-soft px-3 py-2 text-[13px] text-bad">{err}</div>}
        <div className="rounded-xl border border-line bg-surface p-2 shadow-card focus-within:border-accent/50">
          <textarea
            ref={ta}
            value={input}
            onChange={(e) => {
              setInput(e.target.value);
              e.target.style.height = "auto";
              e.target.style.height = Math.min(180, e.target.scrollHeight) + "px";
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                send();
              }
            }}
            rows={1}
            placeholder={teachback ? "Explain it to Sam…" : "Ask a question or describe what you tried…"}
            className="block max-h-[180px] w-full resize-none bg-transparent px-2.5 py-2 text-[14.5px] placeholder:text-faint focus:outline-none"
          />
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 flex-wrap items-center">
              <button onClick={() => setPhoto(true)} className="mr-1 rounded-lg p-2 text-muted hover:bg-surface-2 hover:text-fg" title="Add a photo of your work or a problem">
                <Camera className="h-[18px] w-[18px]" />
              </button>
              <Dropdown label="Style" value={mode} onChange={setMode} options={TUTOR_MODES.map((m) => ({ id: m.id, label: m.label, blurb: m.blurb }))} />
              {skills.length > 0 && <Dropdown label="Topic" value={skill} onChange={setSkill} options={[{ id: "any", label: "Any" }, ...skills.map((s) => ({ id: s.id, label: s.name, blurb: `${Math.round(s.p * 100)}% mastery` }))]} />}
            </div>
            <button
              onClick={() => send()}
              disabled={!input.trim() || busy}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-accent text-white transition-colors hover:bg-accent-strong disabled:bg-surface-3 disabled:text-faint"
              aria-label="Send"
            >
              <ArrowUp className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
      </div>
      <PhotoModal open={photo} onClose={() => setPhoto(false)} onContinue={(m, d) => send(m, d)} />
    </div>
  );
}
