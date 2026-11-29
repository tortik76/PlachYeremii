// Recording attempts, mastery updates and spaced-repetition scheduling. SERVER ONLY.
import { createEmptyCard, fsrs, Rating, type Card, type Grade } from "ts-fsrs";
import { get, j, run, uid } from "./db";
import { bktUpdate, BKT, EVIDENCE } from "./mastery";
import { DAY } from "./constants";

const scheduler = fsrs({ enable_fuzz: true });

export function recordAttempt(o: {
  studentId: string;
  kind: "quiz" | "code" | "review" | "pretest" | "posttest";
  skillId: string | null;
  correct: boolean;
  hintLevel?: number;
  confidence?: number | null;
  misconception?: string | null;
  assignmentId?: string | null;
  itemId?: string | null;
  answer?: string | null;
  durationS?: number | null;
  updateMastery?: boolean;
  partial?: number;
  /** Partial credit (0..1) for a correct answer that took effort, e.g. a flashcard rated "Hard". */
  credit?: number;
}) {
  const now = Date.now();
  run(
    "INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
    uid("at_"), o.studentId, o.kind, o.assignmentId ?? null, o.itemId ?? null, o.skillId, o.correct ? 1 : 0, o.hintLevel ?? 0,
    o.confidence ?? null, o.misconception ?? null, o.durationS ?? null, o.answer?.slice(0, 4000) ?? null, now,
  );
  if (!o.skillId || o.updateMastery === false) return null;
  const prev = get<{ p: number; n: number }>("SELECT p, n FROM mastery WHERE student_id = ? AND skill_id = ?", o.studentId, o.skillId);
  const before = prev?.p ?? BKT.prior;
  // Weighted by evidence type: graded code moves mastery most, quick quizzes less, self-rated flashcards least.
  const after = bktUpdate(before, o.correct, o.hintLevel ?? 0, o.partial, { ...EVIDENCE[o.kind], credit: o.credit });
  run(
    "INSERT INTO mastery VALUES (?,?,?,?,?) ON CONFLICT(student_id, skill_id) DO UPDATE SET p = excluded.p, n = mastery.n + 1, updated_at = excluded.updated_at",
    o.studentId, o.skillId, after, 1, now,
  );
  return { before, after };
}

export function reviewItem(studentId: string, itemId: string, rating: 1 | 2 | 3 | 4) {
  const now = new Date();
  const row = get<{ card_json: string; reps: number; lapses: number }>("SELECT card_json, reps, lapses FROM reviews WHERE student_id = ? AND item_id = ?", studentId, itemId);
  let card: Card = row ? reviveCard(j<any>(row.card_json, null)) : createEmptyCard(now);
  const res = scheduler.next(card, now, rating as Grade);
  card = res.card;
  run(
    "INSERT INTO reviews VALUES (?,?,?,?,?,?) ON CONFLICT(student_id, item_id) DO UPDATE SET card_json = excluded.card_json, due_at = excluded.due_at, reps = reviews.reps + 1, lapses = reviews.lapses + ?",
    studentId, itemId, JSON.stringify(card), card.due.getTime(), 1, rating === 1 ? 1 : 0, rating === 1 ? 1 : 0,
  );
  return { due: card.due.getTime(), intervals: previewIntervals(card) };
}

/** Add an item to a student's review queue (e.g. after a confident error → early re-test). */
export function scheduleReview(studentId: string, itemId: string, inMs = DAY) {
  const exists = get("SELECT 1 FROM reviews WHERE student_id = ? AND item_id = ?", studentId, itemId);
  const due = Date.now() + inMs;
  if (exists) {
    run("UPDATE reviews SET due_at = MIN(due_at, ?) WHERE student_id = ? AND item_id = ?", due, studentId, itemId);
  } else {
    const card = createEmptyCard(new Date());
    card.due = new Date(due);
    run("INSERT INTO reviews VALUES (?,?,?,?,0,0)", studentId, itemId, JSON.stringify(card), due);
  }
}

export function reviveCard(c: any): Card {
  if (!c) return createEmptyCard(new Date());
  return { ...c, due: new Date(c.due), last_review: c.last_review ? new Date(c.last_review) : undefined };
}

export function previewIntervals(card: Card) {
  const now = new Date();
  const out: Record<number, number> = {};
  for (const r of [Rating.Again, Rating.Hard, Rating.Good, Rating.Easy]) {
    out[r] = scheduler.next(card, now, r as Grade).card.due.getTime() - now.getTime();
  }
  return out;
}

export function logSession(studentId: string, type: string, seconds: number, skillId: string | null = null) {
  if (seconds < 5) return;
  // merge into a recent session of the same type to avoid thousands of rows
  const recent = get<{ id: string }>("SELECT id FROM sessions WHERE student_id = ? AND type = ? AND started_at > ? ORDER BY started_at DESC LIMIT 1", studentId, type, Date.now() - 30 * 60_000);
  if (recent) run("UPDATE sessions SET seconds = seconds + ? WHERE id = ?", Math.round(seconds), recent.id);
  else run("INSERT INTO sessions VALUES (?,?,?,?,?,?)", uid("se_"), studentId, type, skillId, Date.now() - seconds * 1000, Math.round(seconds));
}
