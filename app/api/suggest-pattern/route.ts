import { askJson } from "@/lib/claude";
import { MAX_TEXT } from "@/lib/constants";
import { patternPrompt } from "@/lib/prompts";

export const maxDuration = 20;

type Cand = { id: string; text: string };

const isCand = (c: unknown): c is Cand =>
  !!c &&
  typeof (c as Cand).id === "string" &&
  typeof (c as Cand).text === "string" &&
  (c as Cand).id.length <= 64 &&
  (c as Cand).text.length <= MAX_TEXT;

export async function POST(req: Request) {
  let body: { text?: unknown; candidates?: unknown };
  try {
    body = (await req.json()) ?? {};
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  const { text, candidates } = body;
  if (typeof text !== "string" || !text.trim() || text.length > MAX_TEXT)
    return Response.json({ error: "bad_request" }, { status: 400 });
  if (!Array.isArray(candidates) || !candidates.length || candidates.length > 50 || !candidates.every(isCand))
    return Response.json({ error: "bad_request" }, { status: 400 });
  const cands = candidates.map((c: Cand) => ({ id: c.id, text: c.text }));
  try {
    const r = await askJson(patternPrompt(text, cands));
    const id = typeof r.id === "string" && cands.some((c) => c.id === r.id) ? r.id : null;
    return Response.json({ id });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
