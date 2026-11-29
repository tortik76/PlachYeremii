// Seeds a realistic demo class so dashboards are meaningful from the first click. SERVER ONLY.
import type { DatabaseSync } from "node:sqlite";
import { createEmptyCard, fsrs, Rating, type Grade } from "ts-fsrs";
import { ASSIGNMENTS, COURSE_NOTES, COURSE_NOTES_TITLE, ITEMS, MISCONCEPTIONS, SKILLS } from "./curriculum";
import { bktUpdate, BKT } from "./mastery";
import { BLANK_STUDENT_ID, BLANK_TEACHER_ID, DAY, DEMO_CLASS_ID, DEMO_STUDENT_ID, DEMO_TEACHER_ID } from "./constants";

function mulberry32(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// The example class is kept small (10 students) so the dashboards stay readable in a demo.
const STUDENTS: [string, string, number][] = [
  // id, name, ability (-2..2)
  [DEMO_STUDENT_ID, "Alex Rivera", 0.2],
  ["s_anna", "Anna Kovács", 1.4],
  ["s_ben", "Ben Carter", -0.9],
  ["s_chloe", "Chloe Martin", 0.6],
  ["s_daniel", "Daniel Szabó", -0.3],
  ["s_emma", "Emma Horváth", 1.1],
  ["s_felix", "Felix Wagner", -1.4],
  ["s_grace", "Grace Lee", 1.7],
  ["s_kira", "Kira Tóth", -1.1],
  ["s_peter", "Peter Varga", -1.7],
];

/** Every account the seed creates (example teacher + students, and the empty accounts). Never reachable by typing a name. */
export const SEEDED_USER_IDS: string[] = [DEMO_TEACHER_ID, BLANK_STUDENT_ID, BLANK_TEACHER_ID, ...STUDENTS.map(([id]) => id)];

/** Students of earlier, larger versions of the example class (removed from existing databases by a migration). */
export const RETIRED_DEMO_STUDENTS = ["s_hugo", "s_isla", "s_jonas", "s_liam", "s_maya", "s_noah", "s_olivia", "s_quinn", "s_rosa", "s_sami", "s_tara", "s_umar", "s_vera", "s_zoe"];

const COLORS = ["#8b7bff", "#3ccf8e", "#f2b14c", "#5aa9ff", "#f2616b", "#c084fc", "#2dd4bf", "#fb923c", "#f472b6", "#a3e635"];

// When each skill was taught (days ago: start → end) and how hard it is.
const SKILL_WINDOW: Record<string, [number, number, number]> = {
  variables: [21, 15, -0.6],
  conditionals: [16, 10, -0.2],
  loops: [11, 0, 0.5],
  functions: [8, 0, 0.6],
  strings: [6, 0, 0.4],
  lists: [5, 0, 0.7],
  dicts: [2, 0, 1.0],
  algorithms: [2, 0, 1.1],
};

// Class-wide misconception prevalence (makes realistic clusters for the teacher dashboard).
const TAG_WEIGHT: Record<string, number> = {
  "off-by-one": 6,
  "accumulator-reset": 3.4,
  "index-vs-value": 1.6,
  "print-vs-return": 3.4,
  "early-return": 2.2,
  "init-max-zero": 3,
  "elif-order": 2,
  "boundary-condition": 1.8,
  "case-sensitivity": 2,
  "key-error": 2,
  "str-int-mix": 1.4,
};

const EXIT_TICKETS: [string, string][] = [
  ["range() stops before the end number", "why my total keeps going back to zero"],
  ["how to use an accumulator", "when to use while instead of for"],
  ["% 2 tells me if a number is even", "the difference between index and value in a loop"],
  ["return gives the value back to the caller", "why my function prints None"],
  ["elif only runs if the earlier ones were false", "where the return should go when there's a loop"],
  ["I can loop over a string letter by letter", "upper/lower case when counting"],
  ["lists start at index 0", "range(len(x)) is confusing"],
  ["functions make code reusable", "return vs print — still mixing them up"],
  ["how to check edge cases with tests", "nothing really, the hints helped"],
  ["the order of if/elif matters", "what happens with negative numbers in max"],
  ["get() avoids KeyError", "how dictionaries are different from lists"],
  ["accumulator must be outside the loop", "while loops that never stop"],
];

// Students who haven't been active for a while (for realistic "needs attention" data)
const INACTIVE: Record<string, number> = { s_ben: 6, s_daniel: 8 };

const HELP_MSGS: [string, string, string][] = [
  ["s_felix", "a-sum-evens", "I've tried 5 times and my total is always the last even number. Hints didn't help."],
  ["s_peter", "a-sum-evens", "I don't understand why my function returns None"],
  ["s_kira", "a-largest", "All my tests pass except 'All negative' and I don't get why"],
];

export function seedSkillMap(d: DatabaseSync, classId: string) {
  const ins = d.prepare("INSERT INTO skills VALUES (?,?,?,?,?,?,?)");
  const edge = d.prepare("INSERT INTO skill_edges VALUES (?,?,?)");
  SKILLS.forEach((s, i) => {
    ins.run(s.id, classId, s.name, s.description, s.col, s.row, i);
    for (const p of s.prereqs) edge.run(classId, p, s.id);
  });
}

export function seed(d: DatabaseSync) {
  const rng = mulberry32(20261128);
  const now = Date.now();
  const r = (sql: string, ...p: (string | number | null)[]) => d.prepare(sql).run(...p);
  const id = (pre: string) => pre + Math.floor(rng() * 1e12).toString(36) + Math.floor(rng() * 1e6).toString(36);
  const pick = <T,>(arr: T[]) => arr[Math.floor(rng() * arr.length)];
  const sigmoid = (x: number) => 1 / (1 + Math.exp(-x));

  d.exec("BEGIN");
  try {
    r("INSERT INTO users VALUES (?,?,?,?,1)", DEMO_TEACHER_ID, "teacher", "Ms. Novak", "#3ccf8e");
    STUDENTS.forEach(([sid, name], i) => r("INSERT INTO users VALUES (?,?,?,?,?)", sid, "student", name, COLORS[i % COLORS.length], sid === DEMO_STUDENT_ID ? 1 : 0));
    r("INSERT INTO classes VALUES (?,?,?,?,?,?)", DEMO_CLASS_ID, DEMO_TEACHER_ID, "Python Foundations · 10B", "Computer Science", "PY7K2Q", now - 30 * DAY);
    r("INSERT INTO classes VALUES (?,?,?,?,?,?)", "c_py10a", DEMO_TEACHER_ID, "Python Foundations · 10A", "Computer Science", "PY3M8D", now - 30 * DAY);
    for (const [sid] of STUDENTS) r("INSERT INTO enrollments VALUES (?,?,?)", DEMO_CLASS_ID, sid, now - 28 * DAY);

    SKILLS.forEach((s, i) => {
      r("INSERT INTO skills VALUES (?,?,?,?,?,?,?)", s.id, DEMO_CLASS_ID, s.name, s.description, s.col, s.row, i);
      for (const p of s.prereqs) r("INSERT INTO skill_edges VALUES (?,?,?)", DEMO_CLASS_ID, p, s.id);
    });
    for (const m of MISCONCEPTIONS) r("INSERT OR IGNORE INTO misconceptions VALUES (?,?,?,?)", m.tag, m.skill, m.label, m.description);

    for (const a of ASSIGNMENTS) {
      r(
        "INSERT INTO assignments VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)",
        a.id, DEMO_CLASS_ID, a.title, a.skill, a.summary, a.promptMd, a.starter, JSON.stringify(a.tests), a.solution, a.solutionNotes, a.policy,
        now + a.dueInDays * DAY, now - 7 * DAY,
      );
    }

    // Item bank
    const pageOf = (skill: string) => SKILLS.findIndex((s) => s.id === skill) + 1;
    const itemIds: { id: string; skill: string; type: string }[] = [];
    ITEMS.forEach((it, i) => {
      const iid = `it_${i}`;
      itemIds.push({ id: iid, skill: it.skill, type: it.type });
      r(
        "INSERT INTO items VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        iid, DEMO_CLASS_ID, DEMO_TEACHER_ID, null, it.skill, it.type, it.prompt, it.answer, it.options ? JSON.stringify(it.options) : null,
        it.explanation ?? null, it.difficulty, it.bloom, 1, `${COURSE_NOTES_TITLE}, p.${pageOf(it.skill)}`, now - 20 * DAY,
      );
    });
    // Pending AI-generated items (approval queue)
    const pending: [string, string, string, string, { text: string; tag?: string }[] | null, string][] = [
      ["loops", "mcq", "What is the last value printed by `for i in range(1, 10, 3): print(i)`?", "7", [{ text: "7" }, { text: "10", tag: "off-by-one" }, { text: "9", tag: "off-by-one" }, { text: "4" }], "range(1, 10, 3) gives 1, 4, 7 — 10 is excluded."],
      ["functions", "mcq", "Which line makes `def f(x): x * 2` return a value?", "return x * 2", [{ text: "return x * 2" }, { text: "print(x * 2)", tag: "print-vs-return" }, { text: "x = x * 2" }, { text: "f = x * 2" }], "Only return hands the value back to the caller."],
      ["strings", "flashcard", "What does `\"hello\"[-1]` give?", "`\"o\"` — negative indices count from the end.", null, ""],
      ["loops", "short", "Explain in your own words why `total = 0` must be written before the loop.", "If it is inside the loop it is reset on every iteration, so only the last value is kept.", null, "Accumulator pattern."],
    ];
    const setId = "set_gen_notes";
    r("INSERT INTO item_sets VALUES (?,?,?,?,?,?,?,?,?,?)", setId, DEMO_CLASS_ID, DEMO_TEACHER_ID, "Generated from Course Notes (pages 3–5)", "quiz", "loops", 0, "ai", JSON.stringify({ itemIds: [] }), now - 1 * DAY);
    const pendIds: string[] = [];
    pending.forEach(([skill, type, prompt, answer, options, expl], i) => {
      const iid = `it_pending_${i}`;
      pendIds.push(iid);
      r(
        "INSERT INTO items VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        iid, DEMO_CLASS_ID, DEMO_TEACHER_ID, setId, skill, type, prompt, answer, options ? JSON.stringify(options) : null, expl || null, 2, "apply", 0,
        `AI · ${COURSE_NOTES_TITLE}, p.${pageOf(skill)}`, now - 1 * DAY,
      );
    });
    r("UPDATE item_sets SET meta_json = ? WHERE id = ?", JSON.stringify({ itemIds: pendIds }), setId);

    // Teacher-assigned quiz
    const loopIds = itemIds.filter((x) => x.skill === "loops" && x.type !== "flashcard").map((x) => x.id);
    const funcIds = itemIds.filter((x) => x.skill === "functions" && x.type === "mcq").map((x) => x.id);
    r("INSERT INTO item_sets VALUES (?,?,?,?,?,?,?,?,?,?)", "set_loops_checkin", DEMO_CLASS_ID, DEMO_TEACHER_ID, "Loops & functions check-in", "quiz", "loops", 1, "teacher", JSON.stringify({ itemIds: [...loopIds, ...funcIds] }), now - 2 * DAY);

    // Course notes material + chunks (embeddings are filled in lazily by the RAG module)
    const matId = "mat_course_notes";
    const fullText = COURSE_NOTES.map((p) => `# ${p.heading}\n${p.text}`).join("\n\n");
    r(
      "INSERT INTO materials VALUES (?,?,?,?,?,?,?,?,?,?,?)",
      matId, DEMO_TEACHER_ID, DEMO_CLASS_ID, COURSE_NOTES_TITLE, "notes", "ready", fullText, COURSE_NOTES.length,
      "Course notes covering variables, conditionals, loops, functions, strings, lists, dictionaries and basic algorithms.",
      JSON.stringify(SKILLS.map((s) => s.name)), now - 25 * DAY,
    );
    let ci = 0;
    for (const p of COURSE_NOTES) {
      for (const para of p.text.split(/\n\n+/)) {
        r("INSERT INTO chunks VALUES (?,?,?,?,?,?,?)", `${matId}_${ci}`, matId, ci, p.page, p.heading, para.trim(), null);
        ci++;
      }
    }

    // ---------- Simulated history ----------
    const tagsBySkill: Record<string, string[]> = {};
    for (const m of MISCONCEPTIONS) (tagsBySkill[m.skill] ||= []).push(m.tag);
    const allTags = MISCONCEPTIONS.map((m) => m.tag);

    const masteryOf: Record<string, Record<string, number>> = {};

    const insAttempt = (sid: string, kind: string, skill: string, correct: boolean, hint: number, conf: number, tag: string | null, at: number, assignment: string | null, item: string | null) =>
      r("INSERT INTO attempts VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)", id("at_"), sid, kind, assignment, item, skill, correct ? 1 : 0, hint, conf, tag, Math.round(30 + rng() * 240), null, at);

    for (const [sid, , ability] of STUDENTS) {
      const isAlex = sid === DEMO_STUDENT_ID;
      masteryOf[sid] = {};
      const signature = [pick(allTags), pick(allTags)];
      const overconfident = rng() < 0.3;
      const reach = isAlex ? 6 : Math.max(3, Math.min(8, Math.round(5 + ability * 1.6 + (rng() - 0.5) * 2)));

      SKILLS.forEach((s, k) => {
        if (k >= reach) return;
        const [start, end, diff] = SKILL_WINDOW[s.id];
        const n = isAlex ? [7, 7, 9, 6, 4, 4, 0, 0][k] : Math.round(4 + rng() * 8);
        let p = BKT.prior;
        let nAtt = 0;
        for (let jx = 0; jx < n; jx++) {
          const daysAgo = start - ((start - end) * (jx + rng() * 0.8)) / Math.max(1, n);
          const at = now - Math.max(0.02, daysAgo, INACTIVE[sid] ?? 0) * DAY - rng() * 6 * 3600_000;
          const pc = sigmoid(ability * 1.25 + 0.32 * jx - diff * 1.6 + (isAlex ? [1.2, 1, 0, -0.4, -0.6, -0.8, 0, 0][k] : 0));
          const correct = rng() < pc;
          const kindRoll = rng();
          const kind = kindRoll < 0.55 ? "quiz" : kindRoll < 0.82 ? "code" : "review";
          const hint = kind === "code" ? Math.min(3, Math.max(0, Math.round((1 - pc) * 3.4 + (rng() - 0.5)))) : 0;
          const conf = overconfident ? (rng() < 0.75 ? 4 : 3) : correct ? (rng() < 0.6 ? 3 : 4) : rng() < 0.6 ? 2 : 1;
          let tag: string | null = null;
          if (!correct) {
            const options = tagsBySkill[s.id] || [];
            const weights = options.map((t) => (TAG_WEIGHT[t] ?? 1) * (signature.includes(t) ? 3 : 1));
            let x = rng() * weights.reduce((a, b) => a + b, 0);
            for (let q = 0; q < options.length; q++) {
              x -= weights[q];
              if (x <= 0) {
                tag = options[q];
                break;
              }
            }
            tag ||= options[0] ?? null;
          }
          const assignment = kind === "code" ? ASSIGNMENTS.find((a) => a.skill === s.id)?.id ?? null : null;
          const item = kind !== "code" ? itemIds.filter((x) => x.skill === s.id)[Math.floor(rng() * 5)]?.id ?? null : null;
          insAttempt(sid, assignment ? kind : kind === "code" ? "quiz" : kind, s.id, correct, hint, conf, tag, at, assignment, item);
          p = bktUpdate(p, correct, hint);
          nAtt++;
        }
        if (isAlex) p = [0.92, 0.86, 0.58, 0.44, 0.31, 0.24, 0.1, 0.1][k];
        masteryOf[sid][s.id] = p;
        r("INSERT INTO mastery VALUES (?,?,?,?,?)", sid, s.id, p, nAtt, now - end * DAY);
      });

      // assignment progress
      for (const a of ASSIGNMENTS) {
        const p = masteryOf[sid][a.skill];
        if (p === undefined) continue;
        if (isAlex) {
          if (a.id === "a-grade-letter") {
            r("INSERT INTO assignment_progress VALUES (?,?,?,?,?,?,?,?,?,?,?)", sid, a.id, a.solution, "completed", 3, 1, now - 3 * DAY, a.tests.length, a.tests.length, now - 4 * DAY, now - 3 * DAY);
          }
          continue;
        }
        const total = a.tests.length;
        if (p > 0.62 || (a.id === "a-grade-letter" && rng() < 0.8)) {
          const attempts = 1 + Math.floor(rng() * 4);
          r("INSERT INTO assignment_progress VALUES (?,?,?,?,?,?,?,?,?,?,?)", sid, a.id, a.solution, "completed", attempts, Math.min(3, Math.floor(rng() * attempts)), null, total, total, now - 5 * DAY, now - Math.floor(rng() * 4) * DAY);
        } else if (rng() < 0.75) {
          const attempts = 2 + Math.floor(rng() * 6);
          const hl = Math.min(3, Math.floor(attempts / 2) + (rng() < 0.4 ? 1 : 0));
          const passed = Math.max(1, Math.floor(total * (0.3 + rng() * 0.45)));
          r("INSERT INTO assignment_progress VALUES (?,?,?,?,?,?,?,?,?,?,?)", sid, a.id, a.starter, "in_progress", attempts, hl, now - rng() * 2 * DAY, passed, total, now - 3 * DAY, null);
        }
      }

      // time-on-task sessions
      for (let dAgo = 20; dAgo >= (INACTIVE[sid] ?? 0); dAgo--) {
        const active = isAlex ? dAgo <= 5 || rng() < 0.55 : rng() < 0.35 + ability * 0.12;
        if (!active) continue;
        const types = ["tutor", "quiz", "review", "focus", "code"];
        const n = 1 + Math.floor(rng() * 3);
        for (let q = 0; q < n; q++) {
          const skill = SKILLS[Math.min(reach - 1, Math.floor(rng() * reach))].id;
          r("INSERT INTO sessions VALUES (?,?,?,?,?,?)", id("se_"), sid, pick(types), skill, now - dAgo * DAY - rng() * 8 * 3600_000, Math.round(300 + rng() * 1800));
        }
      }

      // pre/post tests
      for (const s of SKILLS.slice(0, 3)) {
        const p = masteryOf[sid][s.id] ?? 0.2;
        const pre = Math.max(0.05, Math.min(0.9, 0.25 + ability * 0.1 + (rng() - 0.5) * 0.2));
        r("INSERT INTO test_results VALUES (?,?,?,?,?)", sid, s.id, "pre", pre, now - (SKILL_WINDOW[s.id][0] + 1) * DAY);
        if (!isAlex || s.id !== "loops") {
          const post = Math.max(pre, Math.min(1, p * 0.9 + 0.1 + (rng() - 0.5) * 0.1));
          r("INSERT INTO test_results VALUES (?,?,?,?,?)", sid, s.id, "post", post, now - SKILL_WINDOW[s.id][1] * DAY);
        }
      }
    }

    // Alex: spaced-repetition cards
    const f = fsrs();
    const alexCards = itemIds.filter((x) => x.type === "flashcard" && ["variables", "conditionals", "loops", "functions"].includes(x.skill));
    alexCards.forEach((c, i) => {
      let card = createEmptyCard(new Date(now - 10 * DAY));
      const reviews = 1 + (i % 3);
      let t = now - 10 * DAY;
      for (let k = 0; k < reviews; k++) {
        const grade = (i % 4 === 0 ? Rating.Hard : Rating.Good) as Grade;
        card = f.next(card, new Date(t), grade).card;
        t = Math.min(now - DAY, card.due.getTime());
      }
      // Make about half due today
      const due = i % 2 === 0 ? now - (1 + (i % 3)) * 3600_000 : now + (1 + (i % 5)) * DAY;
      card.due = new Date(due);
      r("INSERT INTO reviews VALUES (?,?,?,?,?,?)", DEMO_STUDENT_ID, c.id, JSON.stringify(card), due, reviews, i % 4 === 0 ? 1 : 0);
    });

    // help requests + exit tickets
    for (const [sid, aid, msg] of HELP_MSGS) {
      const a = ASSIGNMENTS.find((x) => x.id === aid)!;
      r("INSERT INTO help_requests VALUES (?,?,?,?,?,?,?)", id("hr_"), sid, aid, a.skill, msg, "open", now - rng() * 20 * 3600_000);
    }
    const others = STUDENTS.filter(([sid]) => sid !== DEMO_STUDENT_ID);
    EXIT_TICKETS.forEach(([learned, confusing], i) => {
      const [sid] = others[(i * 5) % others.length];
      r("INSERT INTO exit_tickets VALUES (?,?,?,?,?,?)", id("et_"), sid, i % 2 ? "a-sum-evens" : "a-grade-letter", learned, confusing, now - (i % 6) * DAY - rng() * DAY);
    });

    d.exec("COMMIT");
  } catch (e) {
    d.exec("ROLLBACK");
    throw e;
  }
}
