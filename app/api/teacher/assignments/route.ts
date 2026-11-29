import { chatJSON } from "@/lib/ai";
import { all, get, run, uid } from "@/lib/db";
import { apiUser } from "@/lib/session";
import { bad, ok, route } from "@/lib/api";
import { verifyPython } from "@/lib/python-grader";

export const runtime = "nodejs";
export const maxDuration = 120;

type Draft = { title: string; summary: string; promptMd: string; starter: string; tests: { name: string; code: string }[]; solution: string; solutionNotes: string; skillId: string; policy: string; dueInDays: number };

const SYSTEM = `You design a small Python programming exercise for secondary-school students, with automated tests.
Rules:
- The student writes ONE function. Give the exact signature in the prompt and in the starter code (body: "# your code here" and "pass").
- promptMd: clear Markdown task description with 1 example, mention edge cases students should consider.
- tests: 4–6 tests, each a short Python snippet using assert that calls the function. Cover normal cases AND edge cases (empty input, negatives, case, boundaries). Tests must pass with the reference solution. No imports except inspect if needed.
- solution: a simple, beginner-level reference solution (SECRET).
- solutionNotes: the reasoning steps numbered 1) 2) 3) in one line.
Return JSON: {"title": string, "summary": string (1 sentence), "promptMd": string, "starter": string, "tests": [{"name": string, "code": string}], "solution": string, "solutionNotes": string}`;

export const POST = route(async (req: Request) => {
  const user = await apiUser("teacher");
  const b = await req.json();
  const classId = b.classId;
  if (!get("SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?", classId, user.id)) return bad("Class not found", 404);

  if (b.action === "generate") {
    const desc = String(b.description ?? "").trim();
    if (!desc) return bad("Describe the exercise");
    const skill = get<{ name: string; description: string }>("SELECT name, description FROM skills WHERE id = ? AND class_id = ?", b.skillId, classId);
    const draft = await chatJSON<Draft>({
      messages: [
        { role: "system", content: SYSTEM },
        { role: "user", content: `Exercise idea: ${desc}\nTarget skill: ${skill?.name ?? "general"} — ${skill?.description ?? ""}` },
      ],
      maxTokens: 3000,
      temperature: 0.4,
    });
    return ok({ draft: { ...draft, skillId: b.skillId, policy: "any", dueInDays: 7 } });
  }

  if (b.action === "publish") {
    const d = b.draft as Draft;
    if (!d?.title || !d?.tests?.length || !d?.solution) return bad("Draft is incomplete");
    // The browser check gates the Publish button; re-check on the server so a draft whose reference solution fails its own tests is never published.
    const check = await verifyPython(String(d.solution), d.tests.map((t) => ({ name: String(t?.name ?? ""), code: String(t?.code ?? "") })));
    const failing = check.filter((r) => !r.passed).map((r) => r.name);
    if (failing.length) return bad(`The reference solution fails ${failing.length === 1 ? "a test" : "some tests"} (${failing.join(", ")}). Regenerate the draft before publishing.`, 422);
    const id = uid("a_");
    const now = Date.now();
    run(
      "INSERT INTO assignments VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
      id, classId, d.title, d.skillId, d.summary ?? "", d.promptMd, d.starter, JSON.stringify(d.tests), d.solution, d.solutionNotes ?? "",
      d.policy === "socratic-only" ? "socratic-only" : "any", now + Math.max(1, Number(d.dueInDays) || 7) * 86_400_000, now,
    );
    return ok({ id });
  }

  if (b.action === "policy") {
    const a = get("SELECT 1 FROM assignments WHERE id = ? AND class_id = ?", b.id, classId);
    if (!a) return bad("Not found", 404);
    run("UPDATE assignments SET policy = ? WHERE id = ?", b.policy === "socratic-only" ? "socratic-only" : "any", b.id);
    return ok({ ok: true });
  }

  return bad("Unknown action");
});

export const GET = route(async (req: Request) => {
  const user = await apiUser("teacher");
  const classId = new URL(req.url).searchParams.get("classId");
  if (!get("SELECT 1 FROM classes WHERE id = ? AND teacher_id = ?", classId, user.id)) return bad("Class not found", 404);
  return ok({ assignments: all("SELECT id, title, skill_id, policy, due_at FROM assignments WHERE class_id = ? ORDER BY due_at", classId) });
});
