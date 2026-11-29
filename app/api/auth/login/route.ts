import { cookies } from "next/headers";
import { get, run, tx, uid } from "@/lib/db";
import { DEMO_STUDENT_ID, DEMO_TEACHER_ID } from "@/lib/constants";
import { SEEDED_USER_IDS } from "@/lib/seed";
import { bad, ok, route } from "@/lib/api";

const PALETTE = ["#8b7bff", "#3ccf8e", "#f2b14c", "#5aa9ff", "#f2616b", "#c084fc", "#2dd4bf", "#fb923c", "#f472b6", "#a3e635"];

type Body = { role?: string; name?: string; demo?: boolean };

const COOKIE = { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 } as const;

export const POST = route(async (req: Request) => {
  const body = (await req.json()) as Body;

  const role = body.role;
  if (role !== "student" && role !== "teacher") return bad("Unknown role");
  const c = await cookies();
  const redirect = role === "teacher" ? "/teacher" : "/student";

  // "Try it out" links: the pre-made example accounts with the seeded Python class
  if (body.demo) {
    const id = role === "teacher" ? DEMO_TEACHER_ID : DEMO_STUDENT_ID;
    if (!get("SELECT id FROM users WHERE id = ?", id)) return bad("Example account missing", 500);
    c.set("mentora_uid", id, COOKIE);
    c.delete("mentora_class");
    return ok({ redirect });
  }

  // Your own account (2–40 characters). New names start completely blank; the same name signs back in.
  const name = String(body.name ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 40) return bad("Enter your name (2–40 characters)");

  const user = tx(() => {
    // Never hand out the pre-made example accounts (or their seeded classmates) through a typed name.
    const marks = SEEDED_USER_IDS.map(() => "?").join(",");
    const existing = get<{ id: string; name: string }>(
      `SELECT id, name FROM users WHERE role = ? AND lower(name) = lower(?) AND is_demo = 0 AND id NOT IN (${marks}) ORDER BY rowid LIMIT 1`,
      role, name, ...SEEDED_USER_IDS,
    );
    if (existing) return existing;
    const id = uid(role === "teacher" ? "t_" : "s_");
    const color = PALETTE[Math.floor(Math.random() * PALETTE.length)];
    run("INSERT INTO users VALUES (?,?,?,?,0)", id, role, name, color);
    return { id, name };
  });

  c.set("mentora_uid", user.id, COOKIE);
  c.delete("mentora_class");
  return ok({ redirect, name: user.name });
});
