import { all, get, run, uid } from "@/lib/db";
import { apiUser } from "@/lib/session";
import { DEMO_CLASS_ID } from "@/lib/constants";
import { seedSkillMap } from "@/lib/seed";
import { db } from "@/lib/db";
import { bad, ok, route } from "@/lib/api";

function code() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

export const POST = route(async (req: Request) => {
  const user = await apiUser("teacher");
  const { name, subject, template = true } = await req.json();
  const n = String(name ?? "").trim();
  if (!n) return bad("Give the class a name");
  const id = uid("c_");
  let jc = code();
  while (get("SELECT 1 FROM classes WHERE join_code = ?", jc)) jc = code();
  run("INSERT INTO classes VALUES (?,?,?,?,?,?)", id, user.id, n.slice(0, 80), String(subject || "General").slice(0, 60), jc, Date.now());
  // Optionally start with the Python Foundations skill map; otherwise skills come from uploaded materials.
  if (template) {
    // copy the demo class map if it is loaded, else seed the base Python map
    const demoSkills = all<any>("SELECT * FROM skills WHERE class_id = ?", DEMO_CLASS_ID);
    if (demoSkills.length > 0) {
      for (const s of demoSkills) run("INSERT INTO skills VALUES (?,?,?,?,?,?,?)", s.id, id, s.name, s.description, s.col, s.row, s.ord);
      for (const e of all<any>("SELECT * FROM skill_edges WHERE class_id = ?", DEMO_CLASS_ID)) run("INSERT INTO skill_edges VALUES (?,?,?)", id, e.from_id, e.to_id);
    } else {
      seedSkillMap(db(), id);
    }
  }
  return ok({ id, joinCode: jc });
});
