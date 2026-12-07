import { askJson } from "@/lib/claude";
import { DIRS, DOMS, MAX_TEXT } from "@/lib/constants";
import { domainPrompt } from "@/lib/prompts";

export const maxDuration = 20;

export async function POST(req: Request) {
  let text: unknown;
  try {
    text = (await req.json())?.text;
  } catch {
    return Response.json({ error: "bad_request" }, { status: 400 });
  }
  if (typeof text !== "string" || !text.trim() || text.length > MAX_TEXT)
    return Response.json({ error: "bad_request" }, { status: 400 });
  try {
    const r = await askJson(domainPrompt(text));
    return Response.json({
      refuse: r.refuse === true,
      domain: typeof r.domain === "string" && DOMS.includes(r.domain) ? r.domain : null,
      direction: typeof r.direction === "string" && DIRS.includes(r.direction) ? r.direction : null,
    });
  } catch {
    return Response.json({ error: "unavailable" }, { status: 502 });
  }
}
