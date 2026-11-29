import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { chromium, type Browser } from "playwright-core";

export type PythonTest = { name: string; code: string };
export type VerifiedResult = { name: string; passed: boolean; error?: string | null };

// Student functions get a beginner-Python subset. Trusted tests retain imports
// (e.g. inspect.getsource), but execute in a separate namespace.
const RUNNER = `
import ast, builtins, io, json, linecache, contextlib
def grade(source, tests):
    results = []
    try:
        tree = ast.parse(source, filename="solution.py")
        for node in ast.walk(tree):
            if isinstance(node, (ast.Import, ast.ImportFrom, ast.ClassDef, ast.Global, ast.Nonlocal)):
                raise ValueError("Imports, classes and global/nonlocal declarations are not supported in these exercises.")
            if isinstance(node, ast.Attribute) and node.attr.startswith('_'):
                raise ValueError("Private/dunder attribute access is not supported.")
            if isinstance(node, ast.Name) and node.id.startswith('__'):
                raise ValueError("Dunder names are not supported.")
        names = "abs all any bin bool chr dict divmod enumerate filter float format frozenset hex int isinstance issubclass iter len list map max min next oct ord pow print range repr reversed round set slice sorted str sum tuple zip Exception ValueError TypeError IndexError KeyError ZeroDivisionError StopIteration AssertionError".split()
        safe = {name: getattr(builtins, name) for name in names}
        student = {"__builtins__": safe, "__name__": "__main__"}
        linecache.cache["solution.py"] = (len(source), None, source.splitlines(True), "solution.py")
        # Discard print output without keeping an unbounded StringIO in memory.
        class Sink:
            def write(self, text): return len(text)
            def flush(self): pass
        with contextlib.redirect_stdout(Sink()), contextlib.redirect_stderr(Sink()):
            exec(compile(tree, "solution.py", "exec"), student)
            for test in tests:
                namespace = {k:v for k,v in student.items() if k != "__builtins__"}
                try:
                    exec(test["code"], namespace)
                    results.append({"name": test["name"], "passed": True})
                except BaseException as error:
                    results.append({"name": test["name"], "passed": False, "error": type(error).__name__})
    except BaseException as error:
        results = [{"name": t["name"], "passed": False, "error": type(error).__name__ + ": " + str(error)[:200]} for t in tests]
    return json.dumps(results)
grade(__source, json.loads(__tests))
`;

let active = 0;
const MAX_ACTIVE = 2;
const MAX_WAIT_MS = 20_000;
const waiting: (() => void)[] = [];

/** Wait for one of the MAX_ACTIVE verifier slots instead of failing at once, so a class pressing Run together queues up. */
async function acquireSlot() {
  if (active < MAX_ACTIVE) { active++; return; }
  await new Promise<void>((resolve, reject) => {
    const wake = () => { clearTimeout(timer); active++; resolve(); };
    const timer = setTimeout(() => {
      const i = waiting.indexOf(wake);
      if (i >= 0) waiting.splice(i, 1);
      reject(Response.json({ error: "Code verification is busy. Please retry shortly." }, { status: 429 }));
    }, MAX_WAIT_MS);
    waiting.push(wake);
  });
}
function releaseSlot() {
  active--;
  waiting.shift()?.();
}
const ASSETS = new Map([
  ["/pyodide.js", "text/javascript"],
  ["/pyodide.asm.js", "text/javascript"],
  ["/pyodide.asm.wasm", "application/wasm"],
  ["/python_stdlib.zip", "application/zip"],
  ["/pyodide-lock.json", "application/json"],
]);

/** Re-execute canonical tests in a fresh, server-controlled browser, never Node Python. */
export async function verifyPython(code: string, tests: PythonTest[]): Promise<VerifiedResult[]> {
  if (!tests.length || tests.length > 30 || tests.some(t => typeof t.name !== "string" || typeof t.code !== "string" || t.code.length > 10000)) {
    throw Response.json({ error: "This assignment has invalid verification tests. Contact your teacher." }, { status: 422 });
  }
  await acquireSlot();
  let browser: Browser | undefined;
  const deadline = setTimeout(() => { void browser?.close().catch(() => {}); }, 20000);
  try {
    // Do not pass API keys or other application environment variables to Chrome.
    const env = Object.fromEntries(Object.entries(process.env).filter(([key, value]) => value !== undefined && /^(PATH|SYSTEMROOT|WINDIR|TEMP|TMP|HOME|USERPROFILE|LOCALAPPDATA|DISPLAY|XAUTHORITY|LANG)$/i.test(key))) as Record<string, string>;
    browser = await chromium.launch({
      headless: true, chromiumSandbox: true, env,
      ...(process.env.PYTHON_BROWSER_EXECUTABLE ? { executablePath: process.env.PYTHON_BROWSER_EXECUTABLE } : { channel: "chrome" }),
      timeout: 15000,
    });
    const context = await browser.newContext({ serviceWorkers: "block", acceptDownloads: false, permissions: [] });
    const origin = "https://python-grader.invalid";
    await context.route("**/*", async route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (url.pathname === "/") return route.fulfill({ contentType: "text/html", body: "<!doctype html><title>Python verifier</title>" });
      const contentType = ASSETS.get(url.pathname);
      if (!contentType || url.search) return route.abort();
      return route.fulfill({ contentType, body: await fs.readFile(path.join(process.cwd(), "node_modules", "pyodide", url.pathname.slice(1))) });
    });
    await context.routeWebSocket("**/*", ws => ws.close());
    const page = await context.newPage();
    page.setDefaultTimeout(15000);
    await page.goto(origin);
    await page.addScriptTag({ url: origin + "/pyodide.js" });
    await page.evaluate(async () => {
      const host = globalThis as any;
      host.__python = await host.loadPyodide({ indexURL: "https://python-grader.invalid/" });
    });
    // After initialization there is no network, application origin or host binding.
    await context.setOffline(true);
    let timeout: ReturnType<typeof setTimeout> | undefined;
    const expired = new Error("verification timeout");
    try {
      const text = await Promise.race([
        page.evaluate(({ code, tests, runner }) => {
          const py = (globalThis as any).__python;
          py.globals.set("__source", code);
          py.globals.set("__tests", JSON.stringify(tests));
          return py.runPython(runner) as string;
        }, { code, tests, runner: RUNNER }),
        new Promise<never>((_, reject) => { timeout = setTimeout(() => reject(expired), 6500); }),
      ]);
      const results: VerifiedResult[] = JSON.parse(text);
      if (results.length !== tests.length || results.some((r, i) => r.name !== tests[i].name || typeof r.passed !== "boolean")) throw new Error("Invalid verifier result");
      return results;
    } catch (error) {
      if (error === expired) return tests.map(t => ({ name: t.name, passed: false, error: "Timed out" }));
      throw error;
    } finally { clearTimeout(timeout); }
  } catch (error) {
    if (error instanceof Response) throw error;
    // Fail closed. Never fall back to student-supplied results on runner failure.
    throw Response.json({ error: "Server code verification is unavailable. Your code can still be saved; retry verification shortly." }, { status: 503 });
  } finally {
    clearTimeout(deadline);
    await browser?.close().catch(() => {});
    releaseSlot();
  }
}
