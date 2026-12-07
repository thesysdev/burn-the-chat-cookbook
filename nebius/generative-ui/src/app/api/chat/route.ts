import { generateSystemPrompt } from "@openuidev/lang-core";
import { z } from "zod";
import spec from "../../../generated/spec.json";

const { promptOptions, ...library } = spec;
const systemPrompt = generateSystemPrompt({ library, promptOptions });
const completionsUrl = "https://api.tokenfactory.nebius.com/v1/chat/completions";

const chatRequest = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }))
    .min(1),
});

export async function POST(request: Request) {
  const body: unknown = await request.json().catch(() => null);
  const parsed = chatRequest.safeParse(body);
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
    return Response.json({ error: "Send text messages ending with a user turn." }, { status: 400 });
  }

  const apiKey = process.env.NEBIUS_API_KEY?.trim();
  const model = process.env.NEBIUS_MODEL?.trim();
  if (!apiKey || !model) {
    return Response.json(
      { error: "Set NEBIUS_API_KEY and NEBIUS_MODEL in .env.local." },
      { status: 503 },
    );
  }

  try {
    const upstream = await fetch(completionsUrl, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: systemPrompt }, ...parsed.data.messages],
        stream: true,
      }),
      signal: request.signal,
    });

    const contentType = upstream.headers.get("content-type");
    if (!upstream.ok || !upstream.body || !contentType?.includes("text/event-stream")) {
      await upstream.body?.cancel();
      return Response.json(
        { error: `Token Factory did not return a stream (HTTP ${upstream.status}). Check your key and model.` },
        { status: 502 },
      );
    }

    return new Response(upstream.body, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" },
    });
  } catch (error) {
    if (request.signal.aborted) throw error;
    return Response.json({ error: "Could not reach Nebius Token Factory." }, { status: 502 });
  }
}
