// Tutor orchestration: pedagogy engine, RAG grounding, answer-leak guardrail. SERVER ONLY.
import { chat, chatJSON, type Msg } from "./ai";
import { all, get, j, run, uid } from "./db";
import { autoMode, maxHintAllowed, type TutorMode } from "./mastery";
import { guardrailPrompt, tutorSystemPrompt } from "./prompts";
import { formatHits, search, type Hit } from "./rag";
import { getMastery, pastMisconceptions } from "./queries";
import { requireAssignmentAccess } from "./assignment-access";

export type Citation = { n: number; title: string; page: number; heading: string | null; snippet: string };
export type GuardInfo = { checked: boolean; leaked: boolean; regenerated: number; reason?: string };

export function assignmentSecret(id: string) {
  return get<{ id: string; title: string; skill_id: string; prompt_md: string; starter: string | null; solution: string; solution_notes: string; policy: string; class_id: string }>(
    "SELECT id, title, skill_id, prompt_md, starter, solution, solution_notes, policy, class_id FROM assignments WHERE id = ?",
    id,
  );
}

export function progressFor(studentId: string, assignmentId: string) {
  return get<{ attempts: number; hint_level: number; last_hint_at: number | null; status: string; code: string | null }>(
    "SELECT attempts, hint_level, last_hint_at, status, code FROM assignment_progress WHERE student_id = ? AND assignment_id = ?",
    studentId,
    assignmentId,
  );
}

export function allowedHint(studentId: string, assignmentId: string) {
  const p = progressFor(studentId, assignmentId);
  return maxHintAllowed(p?.attempts ?? 0, p?.hint_level ?? 0, p?.last_hint_at ?? null);
}

export function skillByText(classId: string, text: string): string | null {
  const skills = all<{ id: string; name: string }>("SELECT id, name FROM skills WHERE class_id = ?", classId);
  const t = text.toLowerCase();
  const kw: Record<string, string[]> = {
    variables: ["variable", "int(", "float", "type(", "division", "//"],
    conditionals: ["if ", "elif", "else", "condition", "boolean", "=="],
    loops: ["loop", "for ", "while", "range", "accumulat", "iterate"],
    functions: ["function", "def ", "return", "parameter", "argument"],
    strings: ["string", "slice", "char", "upper", "lower", "vowel"],
    lists: ["list", "append", "index", "duplicate"],
    dicts: ["dict", "key", "value", "items()"],
    algorithms: ["max", "min", "search", "algorithm", "largest"],
  };
  let best: string | null = null;
  let bestScore = 0;
  for (const s of skills) {
    const score = (kw[s.id] ?? []).filter((k) => t.includes(k)).length + (t.includes(s.name.toLowerCase()) ? 2 : 0);
    if (score > bestScore) {
      best = s.id;
      bestScore = score;
    }
  }
  return best;
}

export async function guard(solution: string, task: string, reply: string, socraticOnly = false): Promise<{ leak: boolean; reason: string }> {
  try {
    const g = guardrailPrompt(solution, reply, task, socraticOnly);
    const res = await chatJSON<{ leak: boolean; severity: string; reason: string }>({
      messages: [
        { role: "system", content: g.system },
        { role: "user", content: g.user },
      ],
      temperature: 0,
      maxTokens: 300,
    });
    return { leak: !!res.leak && res.severity !== "none", reason: res.reason ?? "" };
  } catch {
    // If the auditor fails, fall back to a cheap heuristic: long code blocks are suspicious.
    const code = reply.match(/```[\s\S]*?```/g)?.join("\n") ?? "";
    return { leak: code.split("\n").length > 6, reason: "heuristic check" };
  }
}

/** Generates a reply and, when a secret solution exists, audits + regenerates until safe. */
export async function guardedReply(messages: Msg[], secret: { solution: string; task: string; socraticOnly?: boolean } | null, maxTokens = 900): Promise<{ text: string; guard: GuardInfo }> {
  let text = await chat({ messages, temperature: 0.6, maxTokens });
  const info: GuardInfo = { checked: !!secret, leaked: false, regenerated: 0 };
  if (!secret) return { text, guard: info };
  for (let i = 0; i < 2; i++) {
    const g = await guard(secret.solution, secret.task, text, secret.socraticOnly);
    if (!g.leak) return { text, guard: info };
    info.leaked = true;
    info.reason = g.reason;
    info.regenerated++;
    text = await chat({
      messages: [
        ...messages,
        { role: "assistant", content: text },
        {
          role: "system",
          content: `AUDIT FAILED: your previous draft gave away too much (${g.reason}). Rewrite it: do NOT include solution code or the answer, reveal at most one small step, and end with a question that makes the student think. Do not mention the audit.`,
        },
      ],
      temperature: 0.4,
      maxTokens,
    });
  }
  const final = await guard(secret.solution, secret.task, text, secret.socraticOnly);
  if (final.leak) {
    text = "I can't hand you the solution — that wouldn't help you on the test. 🙂 Let's take one small step instead: **what does your code do right now, line by line?** Tell me what you expect versus what you see.";
  }
  return { text, guard: info };
}

export async function tutorTurn(o: {
  student: { id: string; name: string };
  classId: string | null;
  chatId?: string | null;
  message: string;
  mode: TutorMode;
  assignmentId?: string | null;
  code?: string | null;
  tests?: string | null;
  skillId?: string | null;
  displayMessage?: string | null;
}) {
  const now = Date.now();
  if (o.assignmentId) requireAssignmentAccess(o.student.id, o.assignmentId);
  const a = o.assignmentId ? assignmentSecret(o.assignmentId) : null;
  let chatId = o.chatId ?? null;
  if (!chatId && a) chatId = get<{ id: string }>("SELECT id FROM chats WHERE student_id = ? AND assignment_id = ?", o.student.id, a.id)?.id ?? null;
  if (!chatId || !get("SELECT id FROM chats WHERE id = ? AND student_id = ?", chatId, o.student.id)) {
    chatId = uid("ch_");
    const title = a ? a.title : (o.displayMessage ?? o.message).replace(/\s+/g, " ").slice(0, 60);
    run("INSERT INTO chats VALUES (?,?,?,?,?,?,?)", chatId, o.student.id, title, o.mode, a?.id ?? null, now, now);
  }

  const skillId = a?.skill_id ?? o.skillId ?? (o.classId ? skillByText(o.classId, o.message) : null);
  const skill = skillId ? get<{ name: string }>("SELECT name FROM skills WHERE id = ?", skillId) : null;
  const p = skillId ? getMastery(o.student.id, skillId) : null;
  let mode: Exclude<TutorMode, "auto"> = o.mode === "auto" ? autoMode(p ?? 0.5) : o.mode;
  if (a?.policy === "socratic-only" && (mode === "worked" || mode === "faded")) mode = "socratic";

  const hintLevel = a ? allowedHint(o.student.id, a.id) : 0;

  let hits: Hit[] = [];
  try {
    hits = await search(`${a?.title ?? ""} ${skill?.name ?? ""} ${o.message}`, { classId: o.classId, ownerId: o.student.id }, 4);
  } catch {
    hits = [];
  }

  const history = all<{ role: string; content: string }>("SELECT role, content FROM messages WHERE chat_id = ? ORDER BY created_at DESC LIMIT 16", chatId).reverse();

  const system = tutorSystemPrompt({
    studentName: o.student.name.split(" ")[0],
    mode,
    modeWasAuto: o.mode === "auto",
    skillName: skill?.name,
    mastery: p,
    materials: formatHits(hits),
    pastMisconceptions: pastMisconceptions(o.student.id),
    assignment: a ? { title: a.title, promptMd: a.prompt_md, solution: a.solution, solutionNotes: a.solution_notes, policy: a.policy, hintLevel, code: o.code ?? undefined, tests: o.tests ?? undefined } : null,
  });

  const messages: Msg[] = [
    { role: "system", content: system },
    ...history.map((h) => ({ role: (h.role === "assistant" ? "assistant" : "user") as "assistant" | "user", content: h.content })),
    { role: "user", content: o.message },
  ];

  const { text, guard: g } = await guardedReply(messages, a ? { solution: a.solution, task: a.prompt_md, socraticOnly: a.policy === "socratic-only" } : null);

  const cited = new Set([...text.matchAll(/\[S(\d+)\]/g)].map((m) => +m[1]));
  const citations: Citation[] = hits
    .map((h, i) => ({ n: i + 1, title: h.title, page: h.page, heading: h.heading, snippet: h.content.slice(0, 280) }))
    .filter((c) => cited.has(c.n));

  const userMsgId = uid("m_");
  run("INSERT INTO messages VALUES (?,?,?,?,?,?)", userMsgId, chatId, "user", o.displayMessage ?? o.message, JSON.stringify({}), now);
  const meta = { mode, modeWasAuto: o.mode === "auto", skill: skill?.name ?? null, mastery: p, hintLevel, citations, guard: g };
  const botId = uid("m_");
  run("INSERT INTO messages VALUES (?,?,?,?,?,?)", botId, chatId, "assistant", text, JSON.stringify(meta), now + 1);
  run("UPDATE chats SET updated_at = ?, mode = ? WHERE id = ?", now, o.mode, chatId);

  return { chatId, message: { id: botId, role: "assistant" as const, content: text, meta }, userMessageId: userMsgId };
}

export function chatMessages(chatId: string) {
  return all<{ id: string; role: string; content: string; meta_json: string; created_at: number }>("SELECT * FROM messages WHERE chat_id = ? ORDER BY created_at", chatId).map((m) => ({
    id: m.id,
    role: m.role as "user" | "assistant",
    content: m.content,
    meta: j<any>(m.meta_json, {}),
    createdAt: m.created_at,
  }));
}
