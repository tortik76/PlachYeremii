import { cookies } from "next/headers";
import { get, run, tx, uid } from "@/lib/db";
import { BLANK_STUDENT_ID, BLANK_TEACHER_ID, DEMO_STUDENT_ID, DEMO_TEACHER_ID } from "@/lib/constants";
import { bad, ok, route } from "@/lib/api";

const PALETTE = ["#8b7bff", "#3ccf8e", "#f2b14c", "#5aa9ff", "#f2616b", "#c084fc", "#2dd4bf", "#fb923c", "#f472b6", "#a3e635"];

type Body = { role?: string; name?: string; userId?: string; blank?: boolean };

const COOKIE = { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 } as const;

/** Remember when an account last signed in, so the landing page can offer "continue as" for returning users. */
function touchLogin(userId: string) {
  run("INSERT INTO user_prefs VALUES (?, 'last_login', ?) ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value", userId, String(Date.now()));
}

export const POST = route(async (req: Request) => {
  const body = (await req.json()) as Body;

  // Direct login (e.g. "continue as" chips)
  if (body.userId) {
    const u = get<{ id: string; role: string }>("SELECT id, role FROM users WHERE id = ?", body.userId);
    if (!u) return bad("Account not found", 404);
    const c = await cookies();
    c.set("mentora_uid", u.id, COOKIE);
    c.delete("mentora_class"); // don't carry a class selection over from another account
    touchLogin(u.id);
    return ok({ redirect: u.role === "teacher" ? "/teacher" : "/student" });
  }

  const role = body.role;
  if (role !== "student" && role !== "teacher") return bad("Unknown role");
  const c = await cookies();

  // Demo buttons: a seeded demo account or a completely blank one
  if (!body.name) {
    const id = role === "teacher" ? (body.blank ? BLANK_TEACHER_ID : DEMO_TEACHER_ID) : body.blank ? BLANK_STUDENT_ID : DEMO_STUDENT_ID;
    const user = get("SELECT id FROM users WHERE id = ?", id);
    if (!user) return bad("Demo user missing", 500);
    c.set("mentora_uid", id, COOKIE);
    c.delete("mentora_class");
    touchLogin(id);
    return ok({ redirect: role === "teacher" ? "/teacher" : "/student" });
  }

  // Login with your own name (2–40 characters)
  const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40) return bad("Enter your name (2–40 characters)");

  const user = tx(() => {
    const existing = get<{ id: string; name: string }>("SELECT id, name FROM users WHERE role = ? AND lower(name) = lower(?)", role, name);
    if (existing) return existing;
    const id = uid(role === "teacher" ? "t_" : "s_");
    const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    run("INSERT INTO users VALUES (?,?,?,?,0)", id, role, name, color);
    return { id, name };
  });

  c.set("mentora_uid", user.id, COOKIE);
  c.delete("mentora_class");
  touchLogin(user.id);
  return ok({ redirect: role === "teacher" ? "/teacher" : "/student", name: user.name });
});
