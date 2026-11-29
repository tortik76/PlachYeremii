// AI content generation grounded in class/personal materials. SERVER ONLY.
import { chatJSON } from "./ai";
import { all, get, run, uid } from "./db";
import { genConceptMapPrompt, genFlashcardsPrompt, genParsonsPrompt, genPresentationPrompt, genQuizPrompt } from "./prompts";
import { search } from "./rag";

export type Source = { materialId?: string | null; skillId?: string | null; topic?: string | null };

export async function sourceText(src: Source, scope: { classId: string | null; ownerId: string }): Promise<{ text: string; label: string }> {
  if (src.materialId) {
    const m = get<{ title: string; text: string; class_id: string | null; owner_id: string }>("SELECT title, text, class_id, owner_id FROM materials WHERE id = ?", src.materialId);
    if (!m || (m.owner_id !== scope.ownerId && m.class_id !== scope.classId)) throw new Error("Material not found");
    return { text: m.text.slice(0, 22000), label: m.title };
  }
  const skill = src.skillId ? get<{ name: string; description: string }>("SELECT name, description FROM skills WHERE id = ?", src.skillId) : null;
  const q = [skill?.name, skill?.description, src.topic].filter(Boolean).join(" — ");
  if (!q) throw new Error("Pick a material, a skill or type a topic.");
  const hits = await search(q, { classId: scope.classId, ownerId: scope.ownerId }, 8);
  const text = hits.length ? hits.map((h) => `(${h.title}, p.${h.page}) ${h.content}`).join("\n\n") : `No class material found. Use accurate general knowledge about: ${q}`;
  return { text, label: skill?.name ?? src.topic ?? "Topic" };
}

function skillIds(classId: string | null) {
  if (!classId) return [] as { id: string; name: string }[];
  return all<{ id: string; name: string }>("SELECT id, name FROM skills WHERE class_id = ? ORDER BY ord", classId);
}

function resolveSkill(name: string | null | undefined, skills: { id: string; name: string }[], fallback: string | null) {
  if (!name) return fallback;
  const n = name.toLowerCase();
  return skills.find((s) => s.id === n || s.name.toLowerCase() === n || n.includes(s.id) || n.includes(s.name.toLowerCase()))?.id ?? fallback;
}

export async function generateFlashcards(src: Source, scope: { classId: string | null; ownerId: string; role: string }, n = 8) {
  const { text, label } = await sourceText(src, scope);
  const skills = skillIds(scope.classId);
  const p = genFlashcardsPrompt(text, n, skills.map((s) => s.id));
  const res = await chatJSON<{ cards: { front: string; back: string; skill: string; bloom: string }[] }>({
    messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }],
    maxTokens: 3000,
  });
  const setId = uid("set_");
  const now = Date.now();
  const approved = scope.role === "teacher" ? 0 : 1;
  const ids: string[] = [];
  for (const c of res.cards ?? []) {
    const id = uid("it_");
    ids.push(id);
    run(
      "INSERT INTO items VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id, scope.role === "teacher" ? scope.classId : null, scope.ownerId, setId, resolveSkill(c.skill, skills, src.skillId ?? null), "flashcard", c.front, c.back, null, null, 2, c.bloom ?? "understand", approved, `AI · ${label}`, now,
    );
  }
  run("INSERT INTO item_sets VALUES (?,?,?,?,?,?,?,?,?,?)", setId, scope.role === "teacher" ? scope.classId : null, scope.ownerId, `Flashcards · ${label}`, "flashcards", src.skillId ?? null, 0, "ai", JSON.stringify({ itemIds: ids }), now);
  return { setId, count: ids.length };
}

export async function generateQuiz(src: Source, scope: { classId: string | null; ownerId: string; role: string }, n = 6, kind = "quiz") {
  const { text, label } = await sourceText(src, scope);
  const skills = skillIds(scope.classId);
  const tax = all<{ tag: string }>("SELECT tag FROM misconceptions").map((t) => t.tag);
  const p = genQuizPrompt(text, n, skills.map((s) => s.id), tax);
  const res = await chatJSON<{ title: string; questions: { type: string; prompt: string; options?: { text: string; tag: string | null }[]; answer: string; explanation: string; skill: string; difficulty: number; bloom: string }[] }>({
    messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }],
    maxTokens: 5000,
  });
  const setId = uid("set_");
  const now = Date.now();
  const approved = scope.role === "teacher" ? 0 : 1;
  const ids: string[] = [];
  for (const q of res.questions ?? []) {
    if (!q.prompt || !q.answer) continue;
    const type = q.type === "short" ? "short" : "mcq";
    if (type === "mcq" && (!q.options?.length || !q.options.some((o) => o.text.trim() === q.answer.trim()))) continue; // drop malformed
    const id = uid("it_");
    ids.push(id);
    run(
      "INSERT INTO items VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id, scope.role === "teacher" ? scope.classId : null, scope.ownerId, setId, resolveSkill(q.skill, skills, src.skillId ?? null), type, q.prompt, q.answer,
      type === "mcq" ? JSON.stringify(q.options!.map((o) => ({ text: o.text, tag: o.tag && tax.includes(o.tag) ? o.tag : undefined }))) : null,
      q.explanation ?? null, q.difficulty ?? 2, q.bloom ?? "apply", approved, `AI · ${label}`, now,
    );
  }
  run("INSERT INTO item_sets VALUES (?,?,?,?,?,?,?,?,?,?)", setId, scope.role === "teacher" ? scope.classId : null, scope.ownerId, res.title || `Quiz · ${label}`, kind, src.skillId ?? null, 0, "ai", JSON.stringify({ itemIds: ids }), now);
  return { setId, count: ids.length };
}

export async function generateParsons(src: Source, scope: { classId: string | null; ownerId: string; role: string }, n = 4) {
  const { text, label } = await sourceText(src, scope);
  const skills = skillIds(scope.classId);
  const p = genParsonsPrompt(text, n, skills.map((s) => s.id));
  const res = await chatJSON<{ title: string; problems: { prompt: string; lines: string[]; distractors?: string[]; explanation: string; skill: string; difficulty: number; bloom: string }[] }>({
    messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }],
    maxTokens: 4000,
  });
  const setId = uid("set_");
  const now = Date.now();
  const approved = scope.role === "teacher" ? 0 : 1;
  const ids: string[] = [];
  const clean = (l: unknown) => String(l ?? "").replace(/`/g, "").replace(/^\s*(python|py)\s*$/i, "").replace(/\s+$/, "");
  for (const q of res.problems ?? []) {
    if (!q.prompt || !Array.isArray(q.lines)) continue;
    const seen = new Set<string>();
    const lines: string[] = [];
    for (const raw of q.lines.slice(0, 10)) {
      const l = clean(raw);
      if (!l || seen.has(l)) continue;
      seen.add(l);
      lines.push(l);
    }
    if (lines.length < 3) continue; // drop malformed
    const distractors = [...new Set((q.distractors ?? []).map(clean).filter((l) => l && !seen.has(l)))].slice(0, 2);
    const id = uid("it_");
    ids.push(id);
    run(
      "INSERT INTO items VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id, scope.role === "teacher" ? scope.classId : null, scope.ownerId, setId, resolveSkill(q.skill, skills, src.skillId ?? null), "parsons", q.prompt, JSON.stringify(lines),
      JSON.stringify({ distractors }), q.explanation ?? null, q.difficulty ?? 2, q.bloom ?? "apply", approved, `AI · ${label}`, now,
    );
  }
  run("INSERT INTO item_sets VALUES (?,?,?,?,?,?,?,?,?,?)", setId, scope.role === "teacher" ? scope.classId : null, scope.ownerId, res.title || `Code order · ${label}`, "parsons", src.skillId ?? null, 0, "ai", JSON.stringify({ itemIds: ids }), now);
  return { setId, count: ids.length };
}

export async function generatePresentation(src: Source, scope: { classId: string | null; ownerId: string; role: string }) {
  const { text, label } = await sourceText(src, scope);
  const p = genPresentationPrompt(text, label, scope.role === "teacher" ? "teacher" : "student");
  const res = await chatJSON<{ title: string; slides: any[] }>({ messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }], maxTokens: 6000 });
  const id = uid("pr_");
  run("INSERT INTO presentations VALUES (?,?,?,?,?,?,?)", id, scope.ownerId, scope.role === "teacher" ? scope.classId : null, res.title || label, src.skillId ?? null, JSON.stringify(res.slides ?? []), Date.now());
  return { id };
}

export async function generateConceptMap(src: Source, scope: { classId: string | null; ownerId: string; role: string }) {
  const { text, label } = await sourceText(src, scope);
  const p = genConceptMapPrompt(text, label);
  const res = await chatJSON<{ title: string; nodes: any[]; links: any[] }>({ messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }], maxTokens: 3000 });
  const id = uid("cm_");
  run(
    "INSERT INTO concept_maps (id, owner_id, title, map_json, created_at, class_id) VALUES (?,?,?,?,?,?)",
    id, scope.ownerId, res.title || label, JSON.stringify({ nodes: res.nodes ?? [], links: res.links ?? [], topic: label }), Date.now(),
    scope.role === "teacher" ? scope.classId : null, // teacher maps are shared with the class
  );
  return { id };
}
