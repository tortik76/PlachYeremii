import { all, j } from "@/lib/db";
import { NoClass } from "@/components/NoClass";
import { teacherContext } from "@/lib/teacher";
import { ContentClient } from "./ContentClient";

export const dynamic = "force-dynamic";

export default async function Content({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { user, classId } = await teacherContext();
  const sp = await searchParams;
  if (!classId) return <NoClass page="Materials, questions and lessons" />;
  const pending = all<{ id: string; set_id: string | null; skill_id: string | null; type: string; prompt: string; answer: string; options_json: string | null; explanation: string | null; source: string | null }>(
    "SELECT id, set_id, skill_id, type, prompt, answer, options_json, explanation, source FROM items WHERE class_id = ? AND approved = 0 ORDER BY created_at DESC",
    classId,
  ).map((i) => ({ ...i, options: j<{ text: string; tag?: string }[]>(i.options_json, []), optionsJson: i.options_json }));
  const sets = all<{ id: string; title: string; kind: string; assigned: number; meta_json: string; created_at: number; source: string }>(
    "SELECT id, title, kind, assigned, meta_json, created_at, source FROM item_sets WHERE class_id = ? ORDER BY created_at DESC",
    classId,
  ).map((s) => {
    const ids = j<{ itemIds: string[] }>(s.meta_json, { itemIds: [] }).itemIds;
    const approved = ids.length ? all<{ c: number }>(`SELECT COUNT(*) c FROM items WHERE approved = 1 AND id IN (${ids.map(() => "?").join(",")})`, ...ids)[0].c : 0;
    return { id: s.id, title: s.title, kind: s.kind, assigned: !!s.assigned, total: ids.length, approved, createdAt: s.created_at, source: s.source };
  });
  const materials = all<{ id: string; title: string; kind: string; pages: number; summary: string | null; skills_json: string | null; created_at: number; status: string }>(
    "SELECT id, title, kind, pages, summary, skills_json, created_at, status FROM materials WHERE class_id = ? ORDER BY created_at DESC",
    classId,
  ).map((m) => ({ ...m, skills: j<string[]>(m.skills_json, []) }));
  const decks = all<{ id: string; title: string; created_at: number }>("SELECT id, title, created_at FROM presentations WHERE class_id = ? ORDER BY created_at DESC", classId);
  const maps = all<{ id: string; title: string; created_at: number }>(
    "SELECT id, title, created_at FROM concept_maps WHERE class_id = ? OR (owner_id = ? AND class_id IS NULL) ORDER BY created_at DESC",
    classId,
    user.id,
  );
  const skills = all<{ id: string; name: string }>("SELECT id, name FROM skills WHERE class_id = ? ORDER BY ord", classId);
  const bank = all<{ skill_id: string; type: string; c: number }>("SELECT skill_id, type, COUNT(*) c FROM items WHERE class_id = ? AND approved = 1 GROUP BY skill_id, type", classId);
  return (
    <ContentClient
      teacherId={user.id}
      classId={classId}
      tab={(sp.tab as "queue" | "materials" | "quizzes" | "lessons") ?? (pending.length ? "queue" : "materials")}
      pending={pending}
      sets={sets}
      materials={materials}
      decks={decks}
      maps={maps}
      skills={skills}
      bank={bank}
    />
  );
}
