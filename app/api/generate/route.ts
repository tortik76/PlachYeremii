import { apiUser, studentClassId, teacherClasses } from "@/lib/session";
import { generateConceptMap, generateFlashcards, generateParsons, generatePresentation, generateQuiz } from "@/lib/content";
import { bad, ok, route } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export const POST = route(async (req: Request) => {
  const user = await apiUser();
  const b = await req.json();
  const classId = user.role === "teacher" ? (b.classId ?? teacherClasses(user.id)[0]?.id ?? null) : studentClassId(user.id);
  const scope = { classId, ownerId: user.id, role: user.role };
  const src = { materialId: b.materialId ?? null, skillId: b.skillId ?? null, topic: b.topic ?? null };
  switch (b.kind) {
    case "flashcards":
      return ok(await generateFlashcards(src, scope, Math.min(15, Number(b.n) || 8)));
    case "quiz":
      return ok(await generateQuiz(src, scope, Math.min(12, Number(b.n) || 6)));
    case "parsons":
      return ok(await generateParsons(src, scope, Math.min(8, Number(b.n) || 4)));
    case "presentation":
      return ok(await generatePresentation(src, scope));
    case "conceptmap":
      return ok(await generateConceptMap(src, scope));
    default:
      return bad("Unknown kind");
  }
});
