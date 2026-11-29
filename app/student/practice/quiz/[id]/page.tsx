import { notFound } from "next/navigation";
import { all, get, j } from "@/lib/db";
import { requireUser, studentClassId } from "@/lib/session";
import { Quiz, type QuizQ } from "./Quiz";

export const dynamic = "force-dynamic";

type Row = { id: string; type: string; prompt: string; answer: string; options_json: string | null; skill_id: string | null };

function shuffle<T>(a: T[]) {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [x[i], x[k]] = [x[k], x[i]];
  }
  return x;
}

/** Parsons pool = solution lines + distractors, shuffled (the student re-orders them). */
function parsonsPool(answer: string, optionsJson: string | null) {
  const lines = j<string[]>(answer, []);
  const distractors = j<{ distractors?: string[] }>(optionsJson, {}).distractors ?? [];
  return shuffle([...lines, ...distractors]);
}

export default async function QuizPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser("student");
  const { id } = await params;
  const classId = studentClassId(user.id);
  let title = "Quiz";
  let rows: Row[] = [];
  let kind: "quiz" | "pretest" | "posttest" = "quiz";
  let skillId: string | null = null;

  const m = id.match(/^(skill|pre|post)-(.+)$/);
  if (m) {
    skillId = m[2];
    const skill = get<{ name: string }>("SELECT name FROM skills WHERE id = ? AND class_id = ?", skillId, classId);
    if (!skill) notFound();
    kind = m[1] === "pre" ? "pretest" : m[1] === "post" ? "posttest" : "quiz";
    title = m[1] === "skill" ? `${skill.name} · quick quiz` : `${skill.name} · ${m[1] === "pre" ? "pre-test" : "post-test"}`;
    rows = all<Row>(
      "SELECT id, type, prompt, answer, options_json, skill_id FROM items WHERE skill_id = ? AND approved = 1 AND type IN ('mcq','short','parsons') AND (class_id = ? OR owner_id = ?)",
      skillId, classId, user.id,
    );
    rows = shuffle(rows).slice(0, kind === "quiz" ? 5 : 6);
  } else {
    const set = get<{ title: string; meta_json: string; skill_id: string | null; class_id: string | null; owner_id: string; assigned: number }>("SELECT * FROM item_sets WHERE id = ?", id);
    if (!set || (set.owner_id !== user.id && !(set.class_id === classId && set.assigned))) notFound();
    title = set.title;
    skillId = set.skill_id;
    const ids = j<{ itemIds: string[] }>(set.meta_json, { itemIds: [] }).itemIds;
    if (ids.length)
      rows = all<Row>(`SELECT id, type, prompt, answer, options_json, skill_id FROM items WHERE approved = 1 AND type IN ('mcq','short','parsons') AND id IN (${ids.map(() => "?").join(",")})`, ...ids);
  }
  const questions: QuizQ[] = rows.map((r) => ({
    id: r.id,
    type: r.type as QuizQ["type"],
    prompt: r.prompt,
    options: r.type === "mcq" ? shuffle(j<{ text: string }[]>(r.options_json, []).map((o) => o.text)) : r.type === "parsons" ? parsonsPool(r.answer, r.options_json) : [],
  }));
  return <Quiz title={title} questions={questions} kind={kind} skillId={skillId} />;
}
