import { generateSystemPrompt } from "@openuidev/lang-core";
import { z } from "zod";
import spec from "../../../generated/spec.json";

const { promptOptions, ...library } = spec;
const systemPrompt = generateSystemPrompt({ library, promptOptions });
const completionsUrl = "https://api.tokenfactory.nebius.com/v1/chat/completions";
const model = "deepseek-ai/DeepSeek-V4.1-Flash-1017";
const loopbackHost = /^(?:localhost|127\.0\.0\.1)(?::\d+)?$/i;

const chatRequest = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string() }))
    .min(1),
});

export async function POST(request: Request) {
  const host = request.headers.get("host");
  const origin = request.headers.get("origin");
  if (!host || !loopbackHost.test(host) || (origin !== null && origin !== `http://${host}`)) {
    return Response.json({ error: "Chat is available only from the local planner." }, { status: 403 });
  }

  const mediaType = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (mediaType !== "application/json") {
    return Response.json({ error: "Send chat requests as application/json." }, { status: 415 });
  }

  const body: unknown = await request.json().catch(() => null);
  const parsed = chatRequest.safeParse(body);
  if (!parsed.success || parsed.data.messages.at(-1)?.role !== "user") {
    return Response.json({ error: "Send text messages ending with a user turn." }, { status: 400 });
  }

  const apiKey = process.env.NEBIUS_API_KEY?.trim();
  if (!apiKey) {
    return Response.json(
      { error: "Set NEBIUS_API_KEY in .env.local." },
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
        reasoning_effort: "none",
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
