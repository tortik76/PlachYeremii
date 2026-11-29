// Seed curriculum for the demo class "Python Foundations".
// SERVER ONLY: contains secret reference solutions. Never import from a client component.

export type SkillSeed = {
  id: string;
  name: string;
  description: string;
  prereqs: string[];
  col: number; // roadmap layout column
  row: number;
};

export const SKILLS: SkillSeed[] = [
  { id: "variables", name: "Variables & Types", description: "Storing values, int/float/str/bool, type conversion, arithmetic operators.", prereqs: [], col: 0, row: 1 },
  { id: "conditionals", name: "Conditionals", description: "if / elif / else, comparison and boolean operators.", prereqs: ["variables"], col: 1, row: 1 },
  { id: "loops", name: "Loops", description: "for loops, range(), while loops, accumulators.", prereqs: ["conditionals"], col: 2, row: 0 },
  { id: "functions", name: "Functions", description: "def, parameters, return values, scope.", prereqs: ["conditionals"], col: 2, row: 2 },
  { id: "strings", name: "Strings", description: "Indexing, slicing, methods, iterating over characters.", prereqs: ["loops"], col: 3, row: 0 },
  { id: "lists", name: "Lists", description: "Indexing, append, iteration, slicing, mutation.", prereqs: ["loops"], col: 3, row: 1 },
  { id: "dicts", name: "Dictionaries", description: "Key/value pairs, lookup, counting, iterating items.", prereqs: ["lists", "functions"], col: 4, row: 1 },
  { id: "algorithms", name: "Basic Algorithms", description: "Search, min/max, filtering, combining loops and functions.", prereqs: ["lists", "functions"], col: 4, row: 2 },
];

export type MisconceptionSeed = { tag: string; skill: string; label: string; description: string };

export const MISCONCEPTIONS: MisconceptionSeed[] = [
  { tag: "str-int-mix", skill: "variables", label: "Mixing str and int", description: "Adds or compares a string with a number without converting (e.g. \"5\" + 3, or input() treated as int)." },
  { tag: "int-division", skill: "variables", label: "/ vs // confusion", description: "Expects / to give an integer, or uses // where a float result is needed." },
  { tag: "assign-vs-compare", skill: "conditionals", label: "= vs ==", description: "Uses assignment = where comparison == is needed, or vice versa." },
  { tag: "elif-order", skill: "conditionals", label: "Wrong elif order", description: "Puts a broader condition before a narrower one, so later branches never run (e.g. >= 50 before >= 90)." },
  { tag: "boundary-condition", skill: "conditionals", label: "Boundary off (> vs >=)", description: "Uses > instead of >= (or the reverse) and gets the edge value wrong." },
  { tag: "off-by-one", skill: "loops", label: "Off-by-one / range end", description: "Forgets that range(a, b) stops before b, or loops one time too many / too few." },
  { tag: "accumulator-reset", skill: "loops", label: "Accumulator reset in loop", description: "Initialises the running total / counter inside the loop, so it resets every iteration." },
  { tag: "infinite-loop", skill: "loops", label: "while never ends", description: "Forgets to update the loop variable in a while loop." },
  { tag: "index-vs-value", skill: "loops", label: "Index vs value", description: "Confuses the loop index with the element (e.g. checks i % 2 instead of nums[i] % 2)." },
  { tag: "print-vs-return", skill: "functions", label: "print instead of return", description: "Prints the result inside the function instead of returning it, so the caller gets None." },
  { tag: "early-return", skill: "functions", label: "return inside loop", description: "Returns on the first iteration, before the loop has seen all elements." },
  { tag: "scope-confusion", skill: "functions", label: "Variable scope", description: "Expects a variable defined inside a function to exist outside it, or relies on globals." },
  { tag: "case-sensitivity", skill: "strings", label: "Case sensitivity", description: "Forgets that 'A' != 'a' when comparing or counting characters." },
  { tag: "slice-end", skill: "strings", label: "Slice end exclusive", description: "Expects s[a:b] to include index b." },
  { tag: "strings-immutable", skill: "strings", label: "Strings are immutable", description: "Tries to assign to s[i] or expects a method like upper() to change s in place." },
  { tag: "index-from-one", skill: "lists", label: "Indexing from 1", description: "Treats the first element as index 1 or the last as len(lst)." },
  { tag: "mutate-while-iterating", skill: "lists", label: "Changing list while looping", description: "Removes / inserts elements of the same list it is iterating over." },
  { tag: "membership-check", skill: "lists", label: "Membership check missing", description: "Doesn't check whether an item is already in the result before adding it." },
  { tag: "key-error", skill: "dicts", label: "Missing key (KeyError)", description: "Reads or increments d[key] before the key exists." },
  { tag: "keys-vs-items", skill: "dicts", label: "keys vs items", description: "Iterates a dict expecting (key, value) pairs but only gets keys." },
  { tag: "init-max-zero", skill: "algorithms", label: "Max starts at 0", description: "Initialises the running max with 0 so all-negative lists give the wrong answer." },
  { tag: "empty-input", skill: "algorithms", label: "Empty input ignored", description: "Doesn't handle an empty list/string edge case." },
];

export type TestSeed = { name: string; code: string };
export type AssignmentSeed = {
  id: string;
  title: string;
  skill: string;
  summary: string;
  promptMd: string;
  starter: string;
  tests: TestSeed[];
  solution: string; // SECRET
  solutionNotes: string; // SECRET, steps of reasoning used by the tutor
  dueInDays: number;
  policy: "any" | "socratic-only";
};

export const ASSIGNMENTS: AssignmentSeed[] = [
  {
    id: "a-sum-evens",
    title: "Sum of even numbers",
    skill: "loops",
    summary: "Write a function that adds up only the even numbers in a list.",
    promptMd: `Write a function \`sum_evens(nums)\` that returns the **sum of all even numbers** in the list \`nums\`.

- An even number is divisible by 2 with no remainder.
- If there are no even numbers (or the list is empty), return \`0\`.
- Negative numbers can be even too.

**Example**
\`\`\`python
sum_evens([1, 2, 3, 4])   # → 6
sum_evens([7, 9])         # → 0
\`\`\``,
    starter: `def sum_evens(nums):\n    # your code here\n    pass\n`,
    tests: [
      { name: "Basic list", code: "assert sum_evens([1, 2, 3, 4]) == 6" },
      { name: "No evens", code: "assert sum_evens([7, 9, 11]) == 0" },
      { name: "Empty list", code: "assert sum_evens([]) == 0" },
      { name: "Negative evens", code: "assert sum_evens([-4, -3, 2]) == -2" },
      { name: "Returns (not prints)", code: "assert sum_evens([10]) is not None and sum_evens([10]) == 10" },
    ],
    solution: `def sum_evens(nums):\n    total = 0\n    for n in nums:\n        if n % 2 == 0:\n            total += n\n    return total\n`,
    solutionNotes: "1) create an accumulator total = 0 BEFORE the loop. 2) iterate over the VALUES of nums. 3) test n % 2 == 0. 4) add n to total. 5) return total AFTER the loop (not inside it, not print).",
    dueInDays: 2,
    policy: "socratic-only",
  },
  {
    id: "a-grade-letter",
    title: "Grade letter",
    skill: "conditionals",
    summary: "Turn a percentage score into a letter grade with if/elif/else.",
    promptMd: `Write \`grade(score)\` that returns a letter for a score from 0 to 100:

| Score | Letter |
|---|---|
| 90 and above | \`"A"\` |
| 75 – 89 | \`"B"\` |
| 60 – 74 | \`"C"\` |
| below 60 | \`"F"\` |

Pay attention to the **boundaries** (exactly 90, exactly 75…).`,
    starter: `def grade(score):\n    # your code here\n    pass\n`,
    tests: [
      { name: "Top score", code: "assert grade(95) == 'A'" },
      { name: "Exactly 90", code: "assert grade(90) == 'A'" },
      { name: "Exactly 75", code: "assert grade(75) == 'B'" },
      { name: "Middle C", code: "assert grade(61) == 'C'" },
      { name: "Fail", code: "assert grade(59) == 'F'" },
    ],
    solution: `def grade(score):\n    if score >= 90:\n        return "A"\n    elif score >= 75:\n        return "B"\n    elif score >= 60:\n        return "C"\n    else:\n        return "F"\n`,
    solutionNotes: "1) check the HIGHEST threshold first. 2) use >= so the boundary value belongs to the higher grade. 3) each branch returns a string. 4) else covers everything below 60.",
    dueInDays: 1,
    policy: "any",
  },
  {
    id: "a-count-vowels",
    title: "Count the vowels",
    skill: "strings",
    summary: "Count how many vowels appear in a piece of text.",
    promptMd: `Write \`count_vowels(text)\` that returns how many vowels (**a, e, i, o, u**) are in \`text\`.

- Upper-case vowels count too (\`"A"\` is a vowel).
- Other characters (spaces, digits, punctuation) are ignored.

**Example**
\`\`\`python
count_vowels("Hello World")  # → 3
\`\`\``,
    starter: `def count_vowels(text):\n    # your code here\n    pass\n`,
    tests: [
      { name: "Simple word", code: "assert count_vowels('banana') == 3" },
      { name: "Mixed case", code: "assert count_vowels('Hello World') == 3" },
      { name: "All caps", code: "assert count_vowels('AEIOU') == 5" },
      { name: "No vowels", code: "assert count_vowels('rhythm') == 0" },
      { name: "Empty text", code: "assert count_vowels('') == 0" },
    ],
    solution: `def count_vowels(text):\n    count = 0\n    for ch in text.lower():\n        if ch in "aeiou":\n            count += 1\n    return count\n`,
    solutionNotes: "1) counter = 0 before the loop. 2) normalise case (lower()). 3) loop over characters. 4) membership test `in 'aeiou'`. 5) return the counter.",
    dueInDays: 4,
    policy: "any",
  },
  {
    id: "a-largest",
    title: "Find the largest (no max!)",
    skill: "algorithms",
    summary: "Find the biggest number in a list without using max().",
    promptMd: `Write \`largest(nums)\` that returns the **largest number** in a non-empty list — **without using \`max()\`** or \`sorted()\`.

Think about what your "best so far" should start as. Does your idea still work if **every number is negative**?`,
    starter: `def largest(nums):\n    # your code here\n    pass\n`,
    tests: [
      { name: "Positive numbers", code: "assert largest([3, 9, 2]) == 9" },
      { name: "Single element", code: "assert largest([5]) == 5" },
      { name: "All negative", code: "assert largest([-7, -2, -9]) == -2" },
      { name: "Max at the end", code: "assert largest([1, 2, 3, 10]) == 10" },
      { name: "No max() used", code: "import inspect\nassert 'max(' not in inspect.getsource(largest) and 'sorted(' not in inspect.getsource(largest)" },
    ],
    solution: `def largest(nums):\n    best = nums[0]\n    for n in nums[1:]:\n        if n > best:\n            best = n\n    return best\n`,
    solutionNotes: "1) start best with the FIRST element (not 0). 2) loop over the remaining elements. 3) if n > best, replace best. 4) return best after the loop.",
    dueInDays: 6,
    policy: "socratic-only",
  },
  {
    id: "a-unique",
    title: "Remove duplicates",
    skill: "lists",
    summary: "Return a new list without duplicates, keeping the original order.",
    promptMd: `Write \`unique(items)\` that returns a **new list** with duplicates removed, **keeping the first occurrence order**.

\`\`\`python
unique([3, 1, 3, 2, 1])  # → [3, 1, 2]
\`\`\`

Don't change the original list.`,
    starter: `def unique(items):\n    # your code here\n    pass\n`,
    tests: [
      { name: "Keeps order", code: "assert unique([3, 1, 3, 2, 1]) == [3, 1, 2]" },
      { name: "Already unique", code: "assert unique([1, 2, 3]) == [1, 2, 3]" },
      { name: "Empty", code: "assert unique([]) == []" },
      { name: "Strings", code: "assert unique(['a', 'b', 'a']) == ['a', 'b']" },
      { name: "Original unchanged", code: "x = [1, 1, 2]\nunique(x)\nassert x == [1, 1, 2]" },
    ],
    solution: `def unique(items):\n    result = []\n    for x in items:\n        if x not in result:\n            result.append(x)\n    return result\n`,
    solutionNotes: "1) create a NEW empty list. 2) loop over items. 3) only append if not already in the new list. 4) return the new list; never mutate items.",
    dueInDays: 8,
    policy: "any",
  },
  {
    id: "a-word-count",
    title: "Word counter",
    skill: "dicts",
    summary: "Count how often each word appears using a dictionary.",
    promptMd: `Write \`word_counts(text)\` that returns a **dictionary** mapping each word to how many times it appears.

- Split on spaces (\`text.split()\`).
- Treat words case-insensitively: \`"The"\` and \`"the"\` are the same word (use lower-case keys).

\`\`\`python
word_counts("the cat and the hat")
# → {"the": 2, "cat": 1, "and": 1, "hat": 1}
\`\`\``,
    starter: `def word_counts(text):\n    # your code here\n    pass\n`,
    tests: [
      { name: "Basic", code: "assert word_counts('the cat and the hat') == {'the': 2, 'cat': 1, 'and': 1, 'hat': 1}" },
      { name: "Case-insensitive", code: "assert word_counts('Go go GO') == {'go': 3}" },
      { name: "Empty text", code: "assert word_counts('') == {}" },
      { name: "Single word", code: "assert word_counts('hi') == {'hi': 1}" },
    ],
    solution: `def word_counts(text):\n    counts = {}\n    for word in text.lower().split():\n        counts[word] = counts.get(word, 0) + 1\n    return counts\n`,
    solutionNotes: "1) empty dict before the loop. 2) lower() then split(). 3) for each word, increment safely (get(word, 0) + 1 or an if-not-in check). 4) return the dict.",
    dueInDays: 10,
    policy: "any",
  },
];

// ---------- Item bank (flashcards + multiple choice + Parsons) ----------
export type ItemSeed = {
  skill: string;
  type: "flashcard" | "mcq" | "short" | "parsons";
  prompt: string;
  answer: string; // mcq: correct option text · short: model answer · parsons: JSON array of solution lines in order
  options?: { text: string; tag?: string }[] | { distractors: string[] }; // mcq distractors (tag = misconception) · parsons distractor lines
  explanation?: string;
  difficulty: 1 | 2 | 3;
  bloom: "remember" | "understand" | "apply" | "analyze";
};

export const ITEMS: ItemSeed[] = [
  // variables
  { skill: "variables", type: "flashcard", prompt: "What does `type(3.0)` return?", answer: "`<class 'float'>` — any number with a decimal point is a float.", difficulty: 1, bloom: "remember" },
  { skill: "variables", type: "flashcard", prompt: "What is the difference between `7 / 2` and `7 // 2`?", answer: "`7 / 2` is true division → `3.5`. `7 // 2` is floor division → `3`.", difficulty: 1, bloom: "understand" },
  { skill: "variables", type: "flashcard", prompt: "How do you turn the string `\"42\"` into a number you can do maths with?", answer: "`int(\"42\")` → `42` (or `float(\"42\")` → `42.0`).", difficulty: 1, bloom: "remember" },
  { skill: "variables", type: "mcq", prompt: "What does `print(\"5\" + \"3\")` output?", answer: "53", options: [{ text: "53" }, { text: "8", tag: "str-int-mix" }, { text: "An error", tag: "str-int-mix" }, { text: "5 3" }], explanation: "Both values are strings, so `+` joins (concatenates) them: \"53\".", difficulty: 2, bloom: "apply" },
  { skill: "variables", type: "mcq", prompt: "What is the value of `x` after `x = 9 // 2`?", answer: "4", options: [{ text: "4" }, { text: "4.5", tag: "int-division" }, { text: "5", tag: "int-division" }, { text: "1" }], explanation: "`//` is floor division: it drops the fractional part, so 9 // 2 is 4.", difficulty: 1, bloom: "apply" },
  // conditionals
  { skill: "conditionals", type: "flashcard", prompt: "What is the difference between `=` and `==`?", answer: "`=` assigns a value to a variable. `==` compares two values and gives `True`/`False`.", difficulty: 1, bloom: "remember" },
  { skill: "conditionals", type: "flashcard", prompt: "In an if/elif chain, how many branches can run?", answer: "At most one — the first condition that is `True`. The rest are skipped.", difficulty: 1, bloom: "understand" },
  { skill: "conditionals", type: "flashcard", prompt: "When is `a and b` True? When is `a or b` True?", answer: "`and`: only when both are True. `or`: when at least one is True.", difficulty: 1, bloom: "remember" },
  { skill: "conditionals", type: "mcq", prompt: "`score = 90`. Which grade does this code return?\n```python\nif score >= 50: return 'pass'\nelif score >= 90: return 'excellent'\n```", answer: "pass", options: [{ text: "pass" }, { text: "excellent", tag: "elif-order" }, { text: "Both", tag: "elif-order" }, { text: "Nothing" }], explanation: "The first true branch wins. 90 >= 50 is already True, so 'excellent' is never reached — put the narrower condition first.", difficulty: 2, bloom: "analyze" },
  { skill: "conditionals", type: "mcq", prompt: "Which condition is True for exactly the numbers 1 to 10 (inclusive)?", answer: "1 <= n <= 10", options: [{ text: "1 <= n <= 10" }, { text: "1 < n < 10", tag: "boundary-condition" }, { text: "1 <= n < 10", tag: "boundary-condition" }, { text: "n = 1 or n = 10", tag: "assign-vs-compare" }], explanation: "Inclusive on both ends needs <= on both sides.", difficulty: 2, bloom: "apply" },
  // loops
  { skill: "loops", type: "flashcard", prompt: "Which numbers does `range(2, 6)` produce?", answer: "2, 3, 4, 5 — the end value 6 is **not** included.", difficulty: 1, bloom: "remember" },
  { skill: "loops", type: "flashcard", prompt: "What is an accumulator?", answer: "A variable created **before** a loop (e.g. `total = 0`) that the loop updates each iteration to build up a result.", difficulty: 1, bloom: "understand" },
  { skill: "loops", type: "flashcard", prompt: "What must change inside a `while` loop so it eventually stops?", answer: "Something the condition depends on (e.g. `i += 1`), otherwise it loops forever.", difficulty: 1, bloom: "understand" },
  { skill: "loops", type: "mcq", prompt: "How many times does `for i in range(5):` run?", answer: "5", options: [{ text: "5" }, { text: "6", tag: "off-by-one" }, { text: "4", tag: "off-by-one" }, { text: "Forever", tag: "infinite-loop" }], explanation: "range(5) produces 0,1,2,3,4 — five values.", difficulty: 1, bloom: "apply" },
  { skill: "loops", type: "mcq", prompt: "What does this print?\n```python\nfor n in [1, 2, 3]:\n    total = 0\n    total += n\nprint(total)\n```", answer: "3", options: [{ text: "3" }, { text: "6", tag: "accumulator-reset" }, { text: "0", tag: "accumulator-reset" }, { text: "1" }], explanation: "`total = 0` is inside the loop, so it resets every time. Only the last value (3) survives.", difficulty: 2, bloom: "analyze" },
  { skill: "loops", type: "short", prompt: "In one or two sentences: why does `for i in range(len(nums)): if i % 2 == 0: ...` NOT test whether the numbers are even?", answer: "Because i is the index (position), not the value. To test the number you need nums[i] % 2 or loop over the values directly.", explanation: "Index vs value confusion is a classic loop misconception.", difficulty: 3, bloom: "analyze" },
  { skill: "loops", type: "parsons", prompt: "Rebuild the program: it prints the sum of all even numbers from 1 to 10.", answer: JSON.stringify(["total = 0", "for n in range(1, 11):", "    if n % 2 == 0:", "        total += n", "print(total)"]), options: { distractors: ["total = 1", "        total += 1"] }, explanation: "The accumulator starts before the loop. Inside, test n % 2 == 0 and add n itself — not 1.", difficulty: 2, bloom: "apply" },
  { skill: "loops", type: "parsons", prompt: "Rebuild the program: it prints every character of the word on its own line, then the total count.", answer: JSON.stringify(["word = \"python\"", "count = 0", "for ch in word:", "    print(ch)", "    count += 1", "print(count)"]), options: { distractors: ["count = 1", "print(ch, count)"] }, explanation: "Print the character first, then update the counter; the final print runs after the loop ends.", difficulty: 2, bloom: "apply" },
  // functions
  { skill: "functions", type: "flashcard", prompt: "What does a function return if it has no `return` statement?", answer: "`None`.", difficulty: 1, bloom: "remember" },
  { skill: "functions", type: "flashcard", prompt: "What is the difference between `print(x)` and `return x` inside a function?", answer: "`print` only shows x on screen. `return` hands x back to the caller so it can be stored or used.", difficulty: 1, bloom: "understand" },
  { skill: "functions", type: "flashcard", prompt: "Parameter vs argument?", answer: "Parameter = the name in the function definition. Argument = the actual value passed in the call.", difficulty: 1, bloom: "remember" },
  { skill: "functions", type: "mcq", prompt: "```python\ndef double(x):\n    print(x * 2)\n\ny = double(4)\n```\nWhat is `y`?", answer: "None", options: [{ text: "None" }, { text: "8", tag: "print-vs-return" }, { text: "4" }, { text: "An error", tag: "print-vs-return" }], explanation: "The function prints 8 but returns nothing, so y is None.", difficulty: 2, bloom: "analyze" },
  { skill: "functions", type: "mcq", prompt: "```python\ndef has_neg(nums):\n    for n in nums:\n        if n < 0: return True\n        else: return False\n```\nWhat does `has_neg([1, -5])` return?", answer: "False", options: [{ text: "False" }, { text: "True", tag: "early-return" }, { text: "None" }, { text: "-5" }], explanation: "It returns on the very first element (1) — the loop never sees -5. The `return False` belongs after the loop.", difficulty: 3, bloom: "analyze" },
  { skill: "functions", type: "parsons", prompt: "Rebuild a function that returns the last element of a list, or None if the list is empty.", answer: JSON.stringify(["def last(items):", "    if not items:", "        return None", "    return items[-1]"]), options: { distractors: ["    print(items[-1])"] }, explanation: "Handle the empty case first, then return (not print) the last item.", difficulty: 2, bloom: "apply" },
  // strings
  { skill: "strings", type: "flashcard", prompt: "What does `\"python\"[1:4]` give?", answer: "`\"yth\"` — indices 1, 2, 3 (the end index 4 is excluded).", difficulty: 1, bloom: "apply" },
  { skill: "strings", type: "flashcard", prompt: "Does `s.upper()` change `s`?", answer: "No. Strings are immutable — `upper()` returns a **new** string. Use `s = s.upper()` to keep it.", difficulty: 2, bloom: "understand" },
  { skill: "strings", type: "flashcard", prompt: "How do you check if a character `ch` is a vowel?", answer: "`ch.lower() in \"aeiou\"`", difficulty: 1, bloom: "apply" },
  { skill: "strings", type: "mcq", prompt: "What is `\"Apple\".count(\"a\")`?", answer: "0", options: [{ text: "0" }, { text: "1", tag: "case-sensitivity" }, { text: "2" }, { text: "An error" }], explanation: "Comparisons are case-sensitive: 'A' is not 'a'.", difficulty: 2, bloom: "apply" },
  { skill: "strings", type: "mcq", prompt: "What happens with `s = \"cat\"; s[0] = \"b\"`?", answer: "TypeError", options: [{ text: "TypeError" }, { text: "s becomes \"bat\"", tag: "strings-immutable" }, { text: "s becomes \"b\"" }, { text: "Nothing happens", tag: "strings-immutable" }], explanation: "Strings can't be changed in place. Build a new one: s = 'b' + s[1:].", difficulty: 2, bloom: "understand" },
  // lists
  { skill: "lists", type: "flashcard", prompt: "What is the index of the first and the last element of a list `L`?", answer: "First: `L[0]`. Last: `L[-1]` (or `L[len(L) - 1]`).", difficulty: 1, bloom: "remember" },
  { skill: "lists", type: "flashcard", prompt: "`append` vs `extend`?", answer: "`append(x)` adds x as ONE element. `extend(iterable)` adds each element of the iterable.", difficulty: 2, bloom: "understand" },
  { skill: "lists", type: "flashcard", prompt: "How do you check if a value is in a list?", answer: "`value in my_list` → True/False.", difficulty: 1, bloom: "remember" },
  { skill: "lists", type: "mcq", prompt: "`nums = [4, 8, 15]`. What is `nums[len(nums)]`?", answer: "IndexError", options: [{ text: "IndexError" }, { text: "15", tag: "index-from-one" }, { text: "3" }, { text: "None" }], explanation: "Valid indices are 0..len-1, so len(nums) is one past the end.", difficulty: 2, bloom: "apply" },
  { skill: "lists", type: "mcq", prompt: "Why is removing items from a list *while looping over it* risky?", answer: "Elements shift and some get skipped", options: [{ text: "Elements shift and some get skipped" }, { text: "Python forbids it with a SyntaxError", tag: "mutate-while-iterating" }, { text: "It is completely safe", tag: "mutate-while-iterating" }, { text: "It makes a copy automatically", tag: "mutate-while-iterating" }], explanation: "The loop's position moves on while the list shrinks under it. Build a new list instead.", difficulty: 3, bloom: "understand" },
  // dicts
  { skill: "dicts", type: "flashcard", prompt: "How do you safely read a key that may not exist?", answer: "`d.get(key, default)` — returns default instead of raising KeyError.", difficulty: 1, bloom: "remember" },
  { skill: "dicts", type: "flashcard", prompt: "How do you loop over keys AND values of a dict?", answer: "`for key, value in d.items():`", difficulty: 1, bloom: "remember" },
  { skill: "dicts", type: "flashcard", prompt: "Counting pattern with a dict?", answer: "`counts[w] = counts.get(w, 0) + 1`", difficulty: 2, bloom: "apply" },
  { skill: "dicts", type: "mcq", prompt: "`d = {}` then `d['x'] += 1`. What happens?", answer: "KeyError", options: [{ text: "KeyError" }, { text: "d becomes {'x': 1}", tag: "key-error" }, { text: "d becomes {'x': 0}", tag: "key-error" }, { text: "Nothing" }], explanation: "`+=` must read d['x'] first, which doesn't exist yet.", difficulty: 2, bloom: "apply" },
  { skill: "dicts", type: "mcq", prompt: "What does `for k in {'a': 1, 'b': 2}:` give you in `k`?", answer: "The keys 'a' and 'b'", options: [{ text: "The keys 'a' and 'b'" }, { text: "Pairs ('a', 1) and ('b', 2)", tag: "keys-vs-items" }, { text: "The values 1 and 2", tag: "keys-vs-items" }, { text: "An error" }], explanation: "Looping a dict directly gives keys. Use .items() for pairs.", difficulty: 2, bloom: "understand" },
  // algorithms
  { skill: "algorithms", type: "flashcard", prompt: "What should a running maximum start as?", answer: "The first element of the list (not 0 — that breaks for all-negative lists).", difficulty: 2, bloom: "understand" },
  { skill: "algorithms", type: "flashcard", prompt: "Linear search in one sentence?", answer: "Check each element in order until you find the target (or reach the end).", difficulty: 1, bloom: "remember" },
  { skill: "algorithms", type: "mcq", prompt: "`best = 0` then keep the biggest of `[-3, -8, -1]`. What do you get?", answer: "0 (wrong!)", options: [{ text: "0 (wrong!)" }, { text: "-1", tag: "init-max-zero" }, { text: "-8" }, { text: "-3" }], explanation: "None of the numbers beats 0, so best stays 0 — a value that isn't even in the list.", difficulty: 3, bloom: "analyze" },
  { skill: "algorithms", type: "mcq", prompt: "Which input is the most important edge case for 'average of a list'?", answer: "An empty list", options: [{ text: "An empty list" }, { text: "A list of 3 numbers", tag: "empty-input" }, { text: "A sorted list" }, { text: "A list of floats" }], explanation: "len([]) is 0 → division by zero.", difficulty: 2, bloom: "analyze" },
];

// ---------- Course notes (the seeded class material used for RAG) ----------
export const COURSE_NOTES_TITLE = "Python Foundations — Course Notes";
export const COURSE_NOTES: { page: number; heading: string; text: string }[] = [
  { page: 1, heading: "Variables & Types", text: `A variable is a name that refers to a value. You create one with assignment: \`age = 15\`. Python has several basic types: int (whole numbers like 7), float (decimals like 3.5), str (text in quotes like "hi") and bool (True / False). Use type(x) to see a value's type.

Converting between types: int("42") gives 42, str(42) gives "42", float("2.5") gives 2.5. The input() function ALWAYS returns a string, so convert it before doing maths: n = int(input()).

Arithmetic: + - * behave as expected. / is true division and always gives a float (7 / 2 = 3.5). // is floor division (7 // 2 = 3) and % is the remainder (7 % 2 = 1). The remainder is how we test for even numbers: n % 2 == 0.

Common mistake: "5" + 3 raises a TypeError, and "5" + "3" gives "53" (joining text), not 8.` },
  { page: 2, heading: "Conditionals", text: `An if statement runs a block only when its condition is True. Comparison operators: == (equal), != (not equal), <, >, <=, >=. Note: = assigns, == compares.

if / elif / else: Python checks the conditions from top to bottom and runs only the FIRST branch whose condition is True. That's why order matters: when checking ranges, test the narrowest / highest threshold first. For example, check score >= 90 before score >= 75.

Boundaries: decide whether the edge value belongs to the branch. "90 and above" means >= 90, not > 90.

Boolean operators: and (both must be True), or (at least one True), not (flips the value).` },
  { page: 3, heading: "Loops", text: `A for loop repeats a block once for every element of a sequence: for n in [3, 5, 7]: print(n).

range(stop) produces 0, 1, ..., stop-1. range(start, stop) produces start ... stop-1. The stop value is never included — forgetting this causes off-by-one errors.

The accumulator pattern builds a result step by step: create the variable BEFORE the loop (total = 0), update it INSIDE the loop (total += n), and use it AFTER the loop. If you write total = 0 inside the loop, it resets every iteration.

Looping over values vs indices: for n in nums gives you the values. for i in range(len(nums)) gives you positions; then the value is nums[i]. Mixing them up (checking i instead of nums[i]) is a common bug.

while loops repeat as long as a condition is True. Something inside the loop must change the condition, or the loop never ends.` },
  { page: 4, heading: "Functions", text: `A function is a named, reusable block: def area(w, h): return w * h. w and h are parameters; in area(3, 4), 3 and 4 are arguments.

return sends a value back to the caller and immediately ends the function. print only displays text; a function that prints but never returns gives None to the caller.

A return inside a loop ends the whole function the first time it runs. If you need to look at every element first (e.g. "is there any negative?"), put the fallback return after the loop.

Scope: variables created inside a function only exist inside it. Pass data in through parameters and get it out through return.` },
  { page: 5, heading: "Strings", text: `Strings are sequences of characters. Index with s[0] (first) and s[-1] (last). Slicing s[a:b] gives characters from index a up to but NOT including b: "python"[1:4] is "yth".

Strings are immutable: s[0] = "x" is an error, and methods like s.upper(), s.lower(), s.replace() return NEW strings. Keep the result: s = s.lower().

Comparisons are case-sensitive: "A" == "a" is False. To compare or count without caring about case, normalise first with lower().

You can loop over a string character by character: for ch in text. Membership: "e" in "hello" is True.` },
  { page: 6, heading: "Lists", text: `A list stores items in order: nums = [4, 8, 15]. Indices start at 0, so the valid indices are 0 to len(nums) - 1. nums[len(nums)] raises an IndexError; use nums[-1] for the last item.

Adding: append(x) adds one item; extend(other) adds every item of another list. Membership: x in nums.

Building a new list is usually safer than changing the one you loop over. Removing items while iterating shifts the remaining elements and some get skipped.

Example — keep only unique items: create result = [], loop over the original, and append only if the item is not already in result.` },
  { page: 7, heading: "Dictionaries", text: `A dictionary maps keys to values: ages = {"ana": 15, "ben": 16}. Look up with ages["ana"]. Reading a missing key raises KeyError; d.get(key, default) returns the default instead.

Counting pattern: counts = {} then for each word: counts[word] = counts.get(word, 0) + 1.

Looping: for k in d gives keys. for k, v in d.items() gives key/value pairs. for v in d.values() gives values.` },
  { page: 8, heading: "Basic Algorithms", text: `Linear search: check each element in order until you find what you're looking for.

Finding the maximum without max(): keep a "best so far". Start it with the FIRST element of the list, not 0 — if every number is negative, a start of 0 would never be replaced and the answer would be wrong. Then loop over the rest and replace best whenever you see something bigger.

Always think about edge cases: an empty list, a single element, all-negative values, duplicates. Write a test for each.` },
];
