// Bayesian Knowledge Tracing + pedagogy engine helpers (pure functions, safe for client and server).

export const BKT = { prior: 0.2, learn: 0.15, slip: 0.1, guess: 0.2 };

export type EvidenceKind = "code" | "quiz" | "review" | "pretest" | "posttest";

/**
 * How far one observation may move mastery, by type of evidence. A graded coding assignment is the
 * strongest evidence; a single quick-quiz answer counts less; a self-rated flashcard least (FSRS already
 * handles its scheduling). `weight` scales the BKT step, `cap` limits the change from one observation:
 * one quiz answer moves a skill by at most 5 points (a whole 8-question quiz by at most 40), one flashcard
 * by at most 3. A completed assignment keeps the full BKT step.
 */
export const EVIDENCE: Record<EvidenceKind, { weight: number; cap: number }> = {
  code: { weight: 1, cap: 1 },
  pretest: { weight: 0.5, cap: 0.08 },
  posttest: { weight: 0.5, cap: 0.08 },
  quiz: { weight: 0.3, cap: 0.05 },
  review: { weight: 0.2, cap: 0.03 },
};

const clampP = (x: number) => Math.min(0.995, Math.max(0.01, x));

/**
 * Update P(mastery) after one observation. hintLevel gives partial credit for hinted correct answers.
 * `partial` (0..1, e.g. share of tests passed) softens multi-step observations like a whole program:
 * the evidence is a mix of "correct" and "wrong" posteriors, applied at 60% strength.
 * `opts.credit` (0..1) is partial credit for a correct-but-effortful answer (a flashcard rated "Hard").
 * `opts.weight` / `opts.cap` scale and limit the step (see EVIDENCE); defaults keep the full BKT step.
 */
export function bktUpdate(p: number, correct: boolean, hintLevel = 0, partial?: number, opts: { weight?: number; cap?: number; credit?: number } = {}): number {
  const { learn: T, slip: S, guess: G } = BKT;
  const post = (c: boolean) =>
    c ? (p * (1 - S)) / (p * (1 - S) + (1 - p) * G) : (p * S) / (p * S + (1 - p) * (1 - G));
  let next: number;
  if (!correct && partial != null) {
    const mixed = partial * post(true) + (1 - partial) * post(false);
    next = 0.6 * mixed + 0.4 * p;
  } else if (correct && (hintLevel > 0 || opts.credit != null)) {
    const w = Math.max(0, Math.min(opts.credit ?? 1, 1 - 0.25 * hintLevel));
    next = w * post(true) + (1 - w) * p; // partial credit
  } else {
    next = post(correct);
  }
  next = clampP(next + (1 - next) * T * (correct ? 1 : 0.5));
  const weight = opts.weight ?? 1;
  const cap = opts.cap ?? 1;
  const delta = Math.max(-cap, Math.min(cap, weight * (next - p)));
  return clampP(p + delta);
}

export type Level = "novice" | "developing" | "proficient";
export function levelFor(p: number): Level {
  if (p < 0.4) return "novice";
  if (p <= 0.8) return "developing";
  return "proficient";
}

export const LEVEL_LABEL: Record<Level, string> = {
  novice: "Getting started",
  developing: "Developing",
  proficient: "Proficient",
};

export const MASTERY_THRESHOLD = 0.8;

/** Confidence rating (1 guessing … 4 certain) → expected probability of being right. */
export const CONF_PROB = [0.25, 0.5, 0.75, 0.95];
export const confProb = (c: number) => CONF_PROB[Math.max(1, Math.min(4, c)) - 1];

export type TutorMode = "auto" | "socratic" | "worked" | "faded" | "quiz" | "teachback" | "eli12" | "why";

export const TUTOR_MODES: { id: TutorMode; label: string; blurb: string }[] = [
  { id: "auto", label: "Auto", blurb: "Picks the best style for your level" },
  { id: "socratic", label: "Socratic", blurb: "Guides you with questions" },
  { id: "worked", label: "Worked example", blurb: "Shows a similar solved example, you explain it" },
  { id: "faded", label: "Fill the gaps", blurb: "A partly solved example, you finish it" },
  { id: "quiz", label: "Quiz me", blurb: "Rapid recall questions" },
  { id: "teachback", label: "Teach Sam", blurb: "Explain it to a confused classmate" },
  { id: "eli12", label: "Simple words", blurb: "Plain language, everyday analogies" },
  { id: "why", label: "Why?", blurb: "Deeper why-questions and edge cases" },
];

/** Pedagogy engine: map mastery to a concrete mode (expertise reversal effect). */
export function autoMode(p: number): Exclude<TutorMode, "auto"> {
  const lvl = levelFor(p);
  if (lvl === "novice") return "worked";
  if (lvl === "developing") return "socratic";
  return "why";
}

/** Hint ladder gates. attempts = test runs / submissions on this task. */
export const HINT_LEVELS = [
  { level: 1, name: "Concept nudge", unlock: "after 1 attempt" },
  { level: 2, name: "Strategy hint", unlock: "after 2 attempts, or 2 min after hint 1" },
  { level: 3, name: "Similar example", unlock: "after 3 attempts" },
] as const;

export function maxHintAllowed(attempts: number, lastHintLevel: number, lastHintAt: number | null, now = Date.now()): number {
  let allowed = 0;
  if (attempts >= 1) allowed = 1;
  if (attempts >= 2 || (lastHintLevel >= 1 && lastHintAt && now - lastHintAt > 2 * 60_000)) allowed = Math.max(allowed, 2);
  if (attempts >= 3) allowed = 3;
  return allowed;
}

export function pct(p: number) {
  return Math.round(p * 100);
}
