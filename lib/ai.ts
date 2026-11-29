// DeepSeek (via the hackathon PERUN OpenAI-compatible gateway). SERVER ONLY.
import fs from "node:fs";
import path from "node:path";

export const CHAT_MODEL = "deepseek-v4.1-flash";
export const EMBED_MODEL = "bge-m3";

// Credentials come from the project's perun.env (takes precedence over any inherited env vars).
let creds: { base?: string; key?: string } | null = null;
function env() {
  if (!creds) {
    const fromFile: Record<string, string> = {};
    const p = path.join(process.cwd(), "perun.env");
    if (fs.existsSync(p)) {
      for (const line of fs.readFileSync(p, "utf8").replace(/^﻿/, "").split(/\r?\n/)) {
        const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
        if (m) fromFile[m[1]] = m[2].replace(/^["']|["']$/g, "");
      }
    }
    creds = { base: fromFile.PERUN_BASE_URL || process.env.PERUN_BASE_URL, key: fromFile.PERUN_API_KEY || process.env.PERUN_API_KEY };
  }
  const { base, key } = creds;
  if (!base || !key) throw new Error("AI is not configured: PERUN_BASE_URL / PERUN_API_KEY missing (perun.env).");
  return { base: base.replace(/\/$/, ""), key };
}

export type Msg = { role: "system" | "user" | "assistant"; content: string };

type ChatOpts = {
  messages: Msg[];
  json?: boolean;
  thinking?: boolean;
  temperature?: number;
  maxTokens?: number;
  timeoutMs?: number;
};

// Request timeouts. Replies normally arrive in 1–10 s, so fail fast instead of leaving a page spinning for minutes.
// Override with AI_TIMEOUT_MS (plain requests) / AI_STREAM_TIMEOUT_MS (time to the first streamed byte).
const ms = (v: string | undefined, d: number) => (Number(v) > 0 ? Number(v) : d);
const TIMEOUT_MS = ms(process.env.AI_TIMEOUT_MS, 40_000);
const STREAM_TIMEOUT_MS = ms(process.env.AI_STREAM_TIMEOUT_MS, 30_000);

// The gateway allows 8 parallel requests per key. Keep a shared queue below that and retry 429s.
const MAX_PARALLEL = 6;
type G = typeof globalThis & { __aiSlots?: { active: number; queue: (() => void)[] } };
const slots = ((globalThis as G).__aiSlots ??= { active: 0, queue: [] });
async function acquire() {
  if (slots.active < MAX_PARALLEL) {
    slots.active++;
    return;
  }
  await new Promise<void>((resolve) => slots.queue.push(resolve));
}
function release() {
  const next = slots.queue.shift();
  if (next) next();
  else slots.active--;
}

async function post(pathname: string, body: unknown, timeoutMs = TIMEOUT_MS, stream = false) {
  const { base, key } = env();
  for (let attempt = 0; ; attempt++) {
    await acquire();
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), timeoutMs);
    let releaseOnExit = true;
    try {
      const res = await fetch(`${base}${pathname}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: ctrl.signal,
      });
      if (res.status === 429 && attempt < 4) {
        await res.text().catch(() => "");
        await new Promise((r) => setTimeout(r, 600 * 2 ** attempt + Math.random() * 300));
        continue;
      }
      if (!res.ok) {
        const txt = await res.text().catch(() => "");
        throw new Error(res.status === 429 ? "The AI is busy right now. Please try again in a moment." : `AI request failed (${res.status}): ${txt.slice(0, 300)}`);
      }
      if (stream && res.body) {
        // hold the slot until the stream finishes
        releaseOnExit = false;
        clearTimeout(t);
        const reader = res.body.getReader();
        let done = false;
        const finish = () => {
          if (!done) {
            done = true;
            release();
          }
        };
        const wrapped = new ReadableStream<Uint8Array>({
          async pull(c) {
            try {
              const { value, done: d } = await reader.read();
              if (d) {
                finish();
                c.close();
              } else c.enqueue(value);
            } catch (e) {
              finish();
              c.error(e);
            }
          },
          cancel() {
            finish();
            reader.cancel().catch(() => {});
          },
        });
        return new Response(wrapped, { status: res.status, headers: res.headers });
      }
      return res;
    } finally {
      clearTimeout(t);
      if (releaseOnExit) release();
    }
  }
}

function body(o: ChatOpts, stream = false) {
  return {
    model: CHAT_MODEL,
    messages: o.messages,
    temperature: o.temperature ?? 0.6,
    max_tokens: o.maxTokens ?? (o.thinking ? 6000 : 1500),
    stream,
    ...(o.json ? { response_format: { type: "json_object" } } : {}),
    chat_template_kwargs: { thinking: !!o.thinking },
  };
}

export async function chat(o: ChatOpts): Promise<string> {
  const res = await post("/chat/completions", body(o), o.timeoutMs);
  const data = await res.json();
  const content: string | null = data?.choices?.[0]?.message?.content ?? null;
  if (!content) throw new Error("AI returned an empty response.");
  return content.trim();
}

/** Robust JSON helper: JSON mode + tolerant parsing + one retry. */
export async function chatJSON<T = any>(o: Omit<ChatOpts, "json">): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const raw = await chat({ ...o, json: true, temperature: o.temperature ?? 0.4 });
      return parseJSONLoose<T>(raw);
    } catch (e) {
      lastErr = e;
      // Retry only malformed/empty answers. A timeout or a gateway error would just double the wait.
      const m = e instanceof Error ? `${e.name} ${e.message}` : String(e);
      if (/abort|timeout|AI request failed|AI is busy|not configured/i.test(m)) break;
    }
  }
  throw lastErr;
}

export function parseJSONLoose<T>(raw: string): T {
  try {
    return JSON.parse(raw);
  } catch {
    const s = raw.replace(/^```(?:json)?/i, "").replace(/```$/, "");
    const start = Math.min(...["{", "["].map((c) => (s.indexOf(c) === -1 ? Infinity : s.indexOf(c))));
    const end = Math.max(s.lastIndexOf("}"), s.lastIndexOf("]"));
    if (start === Infinity || end < 0) throw new Error("AI did not return JSON.");
    return JSON.parse(s.slice(start, end + 1));
  }
}

/** Streams plain text deltas (content only). */
export async function chatStream(o: ChatOpts): Promise<ReadableStream<Uint8Array>> {
  const res = await post("/chat/completions", body(o, true), o.timeoutMs ?? STREAM_TIMEOUT_MS, true);
  const reader = res.body!.getReader();
  const dec = new TextDecoder();
  const enc = new TextEncoder();
  let buf = "";
  return new ReadableStream({
    async pull(controller) {
      while (true) {
        const { value, done } = await reader.read();
        if (done) {
          controller.close();
          return;
        }
        buf += dec.decode(value, { stream: true });
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        let emitted = false;
        for (const line of lines) {
          const l = line.trim();
          if (!l.startsWith("data:")) continue;
          const payload = l.slice(5).trim();
          if (payload === "[DONE]") {
            controller.close();
            return;
          }
          try {
            const delta = JSON.parse(payload)?.choices?.[0]?.delta?.content;
            if (delta) {
              controller.enqueue(enc.encode(delta));
              emitted = true;
            }
          } catch {
            /* ignore keep-alives */
          }
        }
        if (emitted) return;
      }
    },
    cancel() {
      reader.cancel().catch(() => {});
    },
  });
}

export async function embed(texts: string[]): Promise<number[][]> {
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 32) {
    const batch = texts.slice(i, i + 32).map((t) => t.slice(0, 8000));
    const res = await post("/embeddings", { model: EMBED_MODEL, input: batch }, Math.min(TIMEOUT_MS, 30_000));
    const data = await res.json();
    for (const d of data.data) out.push(d.embedding);
  }
  return out;
}

export function aiErrorMessage(e: unknown) {
  const m = e instanceof Error ? e.message : String(e);
  if (m.includes("abort")) return "The AI took too long to answer. Please try again.";
  return m;
}
