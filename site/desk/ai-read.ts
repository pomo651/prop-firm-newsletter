import "server-only";
import { isValidPair, normalizePair } from "@/desk/logic";

// AI read for a trade (PRD LOG-3, ARCHITECTURE.md §1). Same prompt and
// provider shapes as Family Fridge's ai-analyze 'trade' task. Plain fetch,
// providers tried in order; one with no key is skipped.

export type ReadInput = { text?: string; image?: { base64: string; mediaType: string } };
export type ReadResult = { pair: string; direction: "long" | "short"; planned: boolean | null };

const PROMPT = [
  "You read one trade for a personal trading log, from a screenshot, a voice transcript or typed text.",
  "pair is the traded instrument as shown or said (e.g. EURUSD, BTC/USD, GBPJPY, MNQ, GC): letters, digits and / only. For futures give the root symbol without exchange or contract suffix (MNQ1! or CME_MINI:MNQ1! is MNQ).",
  'direction is "long" or "short".',
  "planned is true only when the text explicitly says the trade was planned, false only when it explicitly says unplanned or not planned, and null otherwise.",
  "Never guess planned from a screenshot alone — a chart or ticket never states it, so planned must be null unless accompanying text says otherwise.",
].join(" ");

const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["pair", "direction", "planned"],
  properties: {
    pair: { type: "string" },
    direction: { type: "string", enum: ["long", "short"] },
    planned: { type: ["boolean", "null"] },
  },
};

const TIMEOUT_MS = 8000;

function userText(input: ReadInput) {
  return input.text?.trim() || "Read the trade from this screenshot.";
}

async function post(url: string, headers: Record<string, string>, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function anthropic(input: ReadInput, key: string): Promise<unknown> {
  const content: unknown[] = [];
  if (input.image) content.push({ type: "image", source: { type: "base64", media_type: input.image.mediaType, data: input.image.base64 } });
  content.push({ type: "text", text: userText(input) });
  const data = await post(
    "https://api.anthropic.com/v1/messages",
    { "x-api-key": key, "anthropic-version": "2023-06-01" },
    {
      model: "claude-haiku-5-5",
      max_tokens: 1024,
      system: PROMPT,
      messages: [{ role: "user", content }],
      output_config: { effort: "low", format: { type: "json_schema", schema: SCHEMA } },
    },
  );
  if (data?.stop_reason === "refusal" || data?.stop_reason === "max_tokens") throw new Error(String(data.stop_reason));
  const block = (data?.content ?? []).find((b: { type?: string }) => b.type === "text");
  return JSON.parse(block?.text ?? "");
}

async function openai(input: ReadInput, key: string): Promise<unknown> {
  const content: unknown[] = [{ type: "text", text: userText(input) }];
  if (input.image) content.push({ type: "image_url", image_url: { url: `data:${input.image.mediaType};base64,${input.image.base64}` } });
  const data = await post(
    "https://api.openai.com/v1/chat/completions",
    { Authorization: `Bearer ${key}` },
    {
      model: "gpt-4.1-mini",
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content },
      ],
      response_format: { type: "json_schema", json_schema: { name: "trade_log", strict: true, schema: SCHEMA } },
    },
  );
  const msg = data?.choices?.[0]?.message;
  if (msg?.refusal) throw new Error("refused");
  return JSON.parse(msg?.content ?? "");
}

export function validate(raw: unknown, fromImageOnly: boolean): ReadResult | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  const pair = normalizePair(String(r.pair ?? ""));
  if (!isValidPair(pair)) return null;
  if (r.direction !== "long" && r.direction !== "short") return null;
  // Never trust "planned" read from an image alone (LOG-3).
  const planned = fromImageOnly ? null : typeof r.planned === "boolean" ? r.planned : null;
  return { pair, direction: r.direction, planned };
}

const PROVIDERS = [
  { env: "ANTHROPIC_API_KEY", call: anthropic },
  { env: "OPENAI_API_KEY", call: openai },
];

export function aiConfigured(): boolean {
  return PROVIDERS.some((p) => !!process.env[p.env]);
}

export async function readTrade(input: ReadInput): Promise<ReadResult | null> {
  const imageOnly = !!input.image && !input.text?.trim();
  for (const p of PROVIDERS) {
    const key = process.env[p.env];
    if (!key) continue;
    try {
      const result = validate(await p.call(input, key), imageOnly);
      if (result) return result;
    } catch {
      // Next provider. Logging never waits on the AI (LOG-7).
    }
  }
  return null;
}
