import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

/** يرسل البرومبت إلى Claude ويرجع كائن JSON من الرد، أو يرمي خطأ. */
export async function askJson(prompt: string): Promise<Record<string, unknown>> {
  client ??= new Anthropic({ maxRetries: 0, timeout: 15_000 });
  const msg = await client.messages.create({
    model: "claude-haiku-5-5",
    max_tokens: 100,
    thinking: { type: "disabled" },
    messages: [{ role: "user", content: prompt }],
  });
  if (msg.stop_reason === "refusal") throw new Error("refusal");
  const text = msg.content.map((b) => (b.type === "text" ? b.text : "")).join("");
  const m = text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("parse");
  const obj: unknown = JSON.parse(m[0]);
  if (!obj || typeof obj !== "object" || Array.isArray(obj)) throw new Error("parse");
  return obj as Record<string, unknown>;
}
