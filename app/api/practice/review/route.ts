import { get } from "@/lib/db";
import { apiUser } from "@/lib/session";
import { recordAttempt, reviewItem } from "@/lib/learning";
import { bad, ok, route } from "@/lib/api";

export const POST = route(async (req: Request) => {
  const user = await apiUser("student");
  const { itemId, rating } = await req.json();
  const r = Number(rating) as 1 | 2 | 3 | 4;
  if (![1, 2, 3, 4].includes(r)) return bad("Invalid rating");
  const item = get<{ skill_id: string | null }>("SELECT skill_id FROM items WHERE id = ?", itemId);
  if (!item) return bad("Card not found", 404);
  const res = reviewItem(user.id, itemId, r);
  // "Hard" (2) means recalled with effort: a success with partial credit. Only "Again" (1) is a miss.
  recordAttempt({ studentId: user.id, kind: "review", skillId: item.skill_id, correct: r >= 2, credit: r === 2 ? 0.5 : undefined, itemId, updateMastery: true });
  return ok(res);
});
