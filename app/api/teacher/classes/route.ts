import { get, run, uid } from "@/lib/db";
import { apiUser } from "@/lib/session";
import { bad, ok, route } from "@/lib/api";

function code() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let c = "";
  for (let i = 0; i < 6; i++) c += chars[Math.floor(Math.random() * chars.length)];
  return c;
}

export const POST = route(async (req: Request) => {
  const user = await apiUser("teacher");
  const { name, subject } = await req.json();
  const n = String(name ?? "").trim();
  if (!n) return bad("Give the class a name");
  const id = uid("c_");
  let jc = code();
  while (get("SELECT 1 FROM classes WHERE join_code = ?", jc)) jc = code();
  run("INSERT INTO classes VALUES (?,?,?,?,?,?)", id, user.id, n.slice(0, 80), String(subject || "General").slice(0, 60), jc, Date.now());
  // New classes start empty: skills come from the topics of uploaded materials.
  return ok({ id, joinCode: jc });
});
