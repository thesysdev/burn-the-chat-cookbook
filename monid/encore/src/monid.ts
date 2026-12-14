import { z } from "zod/v4";

export class InputError extends Error {}

export function parseVideo(link: string) {
  const url = URL.parse(link);
  if (!url || !["http:", "https:"].includes(url.protocol)) return;
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  if (host === "tiktok.com") {
    const id = url.pathname.match(/^\/@[^/]+\/video\/(\d{15,24})\/?$/)?.[1];
    if (id) return { platform: "tiktok", id };
  }
  let id;
  if (host === "youtu.be") id = url.pathname.slice(1);
  if (host === "youtube.com") {
    id =
      url.pathname === "/watch"
        ? url.searchParams.get("v")
        : url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
  }
  if (id && /^[\w-]{11}$/.test(id)) return { platform: "youtube", id };
}

async function run(
  endpoint: string,
  body: { video: string; limit?: number } | { query: string; limit: number },
  signal: AbortSignal,
) {
  const response = await fetch("https://api.monid.ai/v1/run", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.MONID_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ provider: "sft", endpoint, input: { body }, maxCost: 0 }),
    signal,
  });
  // These tools return 404 for empty searches and missing comments or captions.
  if (response.status === 404) return null;
  if (response.status === 429)
    throw new InputError("Monid’s free limit was reached. Try again later.");
  if (!response.ok)
    throw new InputError(`Monid could not run ${endpoint} (${response.status}). Try again later.`);
  const data = await response.json();
  if (data.status !== "COMPLETED")
    throw new InputError("Monid did not complete " + endpoint + ". Try again later.");
  return data.output;
}

export async function readVideo(
  video: NonNullable<ReturnType<typeof parseVideo>>,
  signal: AbortSignal,
) {
  const prefix = "/free/" + video.platform;
  const body = { video: video.id };
  const [feedback, caption] = await Promise.all([
    run(prefix + "/comments", { ...body, limit: 20 }, signal),
    run(prefix + "/transcript", body, signal),
  ]);
  const comments = z
    .array(z.object({ text: z.string() }))
    .parse(feedback?.comments ?? [])
    .map(({ text }) => text.trim().slice(0, 800))
    .filter(Boolean);
  if (!comments.length)
    throw new InputError("No public comments found. Try another video with comments enabled.");
  const transcript = z.string().parse(caption?.text ?? "");
  return { comments, transcript };
}

const results = z.array(
  z.object({
    url: z.string(),
    title: z.string().nullish(),
    text: z.string().nullish(),
  }),
);

export async function search(platform: string, query: string, signal: AbortSignal) {
  const result = await run("/free/" + platform + "/search", { query, limit: 4 }, signal);
  const sites = platform === "youtube" ? ["youtube.com", "youtu.be"] : [platform + ".com"];
  return results
    .parse(result?.posts ?? result?.videos ?? [])
    .flatMap((item) => {
      const title = item.title || item.text;
      const url = URL.parse(item.url);
      if (
        !url ||
        url.protocol !== "https:" ||
        !title ||
        !sites.some((site) => url.hostname === site || url.hostname.endsWith("." + site))
      )
        return [];
      return [{ title: title.slice(0, 220), url: url.href, platform }];
    })
    .slice(0, 4);
}
