import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod/v4";
import type { Source } from "./edition";

export class EditionError extends Error {}
export class RateLimitError extends EditionError {}

export function postId(link: string) {
  try {
    const { hostname, pathname, protocol } = new URL(link);
    if (!["https:", "http:"].includes(protocol)) return;
    if (hostname === "redd.it") return pathname.match(/^\/([a-z0-9]+)\/?$/i)?.[1];
    if (/^(?:(?:www|old|new|m)\.)?reddit\.com$/.test(hostname))
      return pathname.match(/^\/(?:r\/[\w]+\/)?comments\/([a-z0-9]+)(?:\/|$)/i)?.[1];
  } catch {
    return;
  }
}

const post = z.object({
  id: z.string().regex(/^[a-z0-9]+$/i),
  title: z.string(),
  subreddit: z.string(),
  text: z.string().nullish(),
  author: z.object({ handle: z.string().nullish() }).nullish(),
});
const comments = z.object({
  comments: z.array(z.object({ author: z.string().nullish(), text: z.string().nullish() })),
});

const cacheDir = join(process.cwd(), ".next", "cache", "monid");
const hour = 60 * 60 * 1000;

// Cache only public output, never request headers or the Monid envelope.
async function run<T>(
  tool: "post" | "comments" | "search",
  body: Record<string, string | number>,
  schema: z.ZodType<T>,
  signal: AbortSignal,
) {
  const key = createHash("sha256")
    .update(JSON.stringify([tool, body]))
    .digest("hex");
  const file = join(cacheDir, key + ".json");
  try {
    const cached = JSON.parse(await readFile(file, "utf8"));
    if (Date.now() - cached.savedAt < hour) return schema.parse(cached.output);
  } catch {
    // Missing or invalid data is a cache miss.
  }
  const response = await fetch("https://api.monid.ai/v1/run", {
    method: "POST",
    headers: {
      Authorization: "Bearer " + process.env.MONID_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      provider: "sft",
      endpoint: "/free/reddit/" + tool,
      input: { body },
      maxCost: 0,
    }),
    signal,
  });
  if (response.status === 429)
    throw new RateLimitError("Monid’s rate limit was reached. Try again later.");
  if (response.status === 404)
    throw new EditionError("Monid couldn’t read this discussion. Try another public thread.");
  const result = await response.json();
  const data = schema.safeParse(result.output);
  if (!response.ok || !data.success)
    throw new EditionError("Monid couldn’t retrieve the Reddit " + tool + " data. Please retry.");
  try {
    await mkdir(cacheDir, { recursive: true });
    const temp = file + "." + randomUUID();
    await writeFile(temp, JSON.stringify({ savedAt: Date.now(), output: data.data }));
    await rename(temp, file);
  } catch {
    // The recipe also runs on hosts with a read-only filesystem.
  }
  return data.data;
}

function source(p: z.infer<typeof post>): Source {
  return {
    url: "https://www.reddit.com/comments/" + p.id + "/",
    title: p.title,
    author: p.author?.handle ?? "[deleted]",
    text: (p.text || p.title).slice(0, 2400),
  };
}

export async function readThread(id: string, signal: AbortSignal) {
  const [thread, replies] = await Promise.all([
    run("post", { post: id }, post, signal),
    run("comments", { post: id, limit: 20 }, comments, signal),
  ]);
  const original = source(thread);
  const sources: Source[] = [original];
  for (const comment of replies.comments) {
    if (!comment.text?.trim() || /^\[(deleted|removed)\]$/i.test(comment.text)) continue;
    sources.push({
      author: comment.author ?? "[deleted]",
      text: comment.text.slice(0, 1400),
      url: original.url,
    });
  }
  if (sources.length < 2)
    throw new EditionError("This thread has no readable comments. Try another discussion.");
  return { title: thread.title, subreddit: thread.subreddit, url: original.url, sources };
}

export async function search(query: string, id: string, expand: boolean, signal: AbortSignal) {
  const results = await run(
    "search",
    { query, limit: 8, postedWithin: "all-time" },
    z.object({ posts: z.array(post) }),
    signal,
  );
  const matches = results.posts.filter((p) => p.id !== id);
  // Search snippets can end before the author describes the outcome.
  return Promise.all(
    matches.map(async (match, index) => {
      if (expand && index < 2 && match.text?.endsWith("…")) {
        try {
          const full = await run("post", { post: match.id }, post, signal);
          return { ...source(full), text: (full.text || full.title).slice(0, 8000) };
        } catch (error) {
          if (signal.aborted || !(error instanceof EditionError)) throw error;
        }
      }
      return source(match);
    }),
  );
}
