import { chatJSON } from "@/lib/ai";
import { all, db, run, uid } from "@/lib/db";
import { apiUser, studentClassId, teacherClasses } from "@/lib/session";
import { parseFile, paginate } from "@/lib/parse";
import { chunkPages, embedPending, type Page } from "@/lib/rag";
import { extractSkillsPrompt } from "@/lib/prompts";
import { generateFlashcards, generateQuiz } from "@/lib/content";
import { addSkillsToClass } from "@/lib/skills";
import { bad, ok, route } from "@/lib/api";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;

export const GET = route(async () => {
  const user = await apiUser();
  const classId = user.role === "teacher" ? null : studentClassId(user.id);
  const rows = all(
    `SELECT id, title, kind, status, pages, summary, class_id, owner_id, created_at FROM materials WHERE owner_id = ? ${classId ? "OR class_id = ?" : ""} ORDER BY created_at DESC`,
    user.id,
    ...(classId ? [classId] : []),
  );
  return ok({ materials: rows });
});

export const POST = route(async (req: Request) => {
  const user = await apiUser();
  let title = "";
  let kind = "text";
  let pages: Page[] = [];
  let classId: string | null = null;

  const ct = req.headers.get("content-type") ?? "";
  if (ct.includes("multipart/form-data")) {
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return bad("No file uploaded");
    if (file.size > 20 * 1024 * 1024) return bad("File is larger than 20 MB");
    title = String(form.get("title") || file.name.replace(/\.[^.]+$/, ""));
    classId = (form.get("classId") as string) || null;
    let parsed: Awaited<ReturnType<typeof parseFile>>;
    try {
      parsed = await parseFile(file.name, Buffer.from(await file.arrayBuffer()));
    } catch (e) {
      // Unsupported or unreadable files are the user's input problem, not a server error.
      const msg = e instanceof Error ? e.message : "";
      return bad(/^Unsupported file type/.test(msg) ? msg : "We couldn't read this file. Check that it isn't damaged or password-protected, or upload it as PDF, DOCX, PPTX or TXT.", 400);
    }
    kind = parsed.kind;
    pages = parsed.pages;
  } else {
    const b = await req.json();
    title = String(b.title || "Photo notes");
    kind = b.kind === "image" ? "image" : "text";
    classId = b.classId ?? null;
    pages = paginate(String(b.text ?? ""));
  }
  const totalText = pages.map((p) => p.text).join("\n\n").trim();
  if (totalText.length < 30) return bad("We couldn't read any text from this file. If it's a scanned PDF, upload it as a photo instead so it can be OCR'd.");

  if (user.role === "teacher") classId = classId ?? teacherClasses(user.id)[0]?.id ?? null;
  else classId = null; // student uploads are personal

  const id = uid("mat_");
  const now = Date.now();
  run("INSERT INTO materials VALUES (?,?,?,?,?,?,?,?,?,?,?)", id, user.id, classId, title, kind, "processing", totalText, pages.length, null, null, now);
  const chunks = chunkPages(pages);
  chunks.forEach((c, i) => run("INSERT INTO chunks VALUES (?,?,?,?,?,?,?)", `${id}_${i}`, id, i, c.page, c.heading, c.content, null));

  try {
    await embedPending(id);
  } catch (e) {
    console.warn("[materials] embedding failed, keyword search only", e);
  }

  // Summary + skill outline (seeds the roadmap / question bank)
  let summary = "";
  let skills: { name: string; description: string; prereqs: string[] }[] = [];
  try {
    const existing = classId ? all<{ name: string }>("SELECT name FROM skills WHERE class_id = ?", classId).map((s) => s.name) : [];
    const p = extractSkillsPrompt(totalText, existing);
    const res = await chatJSON<{ summary: string; skills: typeof skills }>({ messages: [{ role: "system", content: p.system }, { role: "user", content: p.user }], maxTokens: 1500 });
    summary = res.summary ?? "";
    skills = res.skills ?? [];
  } catch (e) {
    console.warn("[materials] skill extraction failed", e);
  }
  run("UPDATE materials SET status = 'ready', summary = ?, skills_json = ? WHERE id = ?", summary, JSON.stringify(skills.map((s) => s.name)), id);

  // Teacher uploads grow the class skill map (new topics become roadmap skills students can master)
  const addedSkills = user.role === "teacher" && classId ? addSkillsToClass(db(), classId, skills) : [];

  // Teacher: auto-generate a question bank into the approval queue (background)
  if (user.role === "teacher" && classId) {
    const scope = { classId, ownerId: user.id, role: "teacher" };
    generateQuiz({ materialId: id }, scope, 6).catch((e) => console.warn("[materials] quiz gen failed", e));
    generateFlashcards({ materialId: id }, scope, 6).catch((e) => console.warn("[materials] card gen failed", e));
  }

  return ok({ id, title, pages: pages.length, chunks: chunks.length, summary, skills, addedSkills });
});
