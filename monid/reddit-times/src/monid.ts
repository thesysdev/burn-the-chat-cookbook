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
  selftext: z.string().nullish(),
  author: z.string().nullish(),
});
const comment = z.object({
  author: z.string().nullish(),
  body: z.string().nullish(),
  url: z.string().nullish(),
});
const threadComment = comment.extend({
  get replies() {
    return z.object({ items: z.array(threadComment).nullish() }).nullish();
  },
});

const provider = "scrapecreators";
const cacheDir = join(process.cwd(), ".next", "cache", "monid");
const hour = 60 * 60 * 1000;

// Cache only public output, never request headers or the Monid envelope.
async function run<T>(
  tool: "post-comments" | "search",
  queryParams: Record<string, string>,
  schema: z.ZodType<T>,
  signal: AbortSignal,
) {
  // Earlier thread cache entries omitted the reply tree.
  const cacheName = tool === "post-comments" ? "post-comments-v2" : tool;
  const key = createHash("sha256")
    .update(JSON.stringify([provider, cacheName, queryParams]))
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
      provider,
      endpoint: "/reddit/" + tool,
      input: { queryParams },
      maxCost: 0.002,
    }),
    signal,
  });
  const result = await response.json().catch(() => null);
  const providerStatus = result?.providerResponse?.httpStatus;
  if (response.status === 429 || providerStatus === 429)
    throw new RateLimitError("Monid’s rate limit was reached. Try again later.");
  if (response.status === 404 || providerStatus === 404)
    throw new EditionError("Monid couldn’t read this discussion. Try another public thread.");
  if (
    response.status === 402 ||
    result?.status === "BLOCKED" ||
    result?.errorCode === "MAX_COST_EXCEEDED"
  )
    throw new EditionError("Check your Monid credit balance, workspace budget and per-call limit.");
  const data = schema.safeParse(result?.output);
  if (!response.ok || providerStatus >= 400 || result?.status !== "COMPLETED" || !data.success)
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
    author: p.author ?? "[deleted]",
    text: (p.selftext || p.title).slice(0, 2400),
  };
}

function commentSource(reply: z.infer<typeof comment>): Source | undefined {
  const text = reply.body?.trim();
  if (!text || /^\[(deleted|removed)\]$/i.test(text) || !reply.url || !postId(reply.url)) return;
  return {
    author: reply.author ?? "[deleted]",
    text: text.slice(0, 1400),
    url: reply.url,
  };
}

export async function readThread(id: string, signal: AbortSignal) {
  const { post: thread, comments } = await run(
    "post-comments",
    { url: "https://www.reddit.com/comments/" + id + "/", sort: "confidence" },
    z.object({ success: z.literal(true), post, comments: z.array(threadComment) }),
    signal,
  );
  const original = source(thread);
  const replies: Source[] = [];
  // Keep top-level ordering, then fill remaining places from replies, even under removed parents.
  const queue = [...comments];
  for (const reply of queue) {
    const cited = commentSource(reply);
    if (cited) replies.push(cited);
    if (replies.length === 20) break;
    if (reply.replies?.items) queue.push(...reply.replies.items);
  }
  if (!replies.length)
    throw new EditionError("This thread has no readable comments. Try another discussion.");
  return {
    title: thread.title,
    subreddit: thread.subreddit,
    url: original.url,
    sources: [original, ...replies],
  };
}

export async function search(query: string, id: string, switchBack: boolean, signal: AbortSignal) {
  // Look for first-hand accounts in replies when readers challenge an alternative.
  if (switchBack) {
    const result = await run(
      "search",
      { query, filter: "comments", sort: "relevance" },
      z.object({
        success: z.literal(true),
        comments: z.array(comment.extend({ post: z.object({ title: z.string() }) })),
      }),
      signal,
    );
    const matches: Source[] = [];
    for (const reply of result.comments) {
      if (!reply.url || postId(reply.url) === id) continue;
      const cited = commentSource(reply);
      if (cited) matches.push({ ...cited, title: reply.post.title });
      if (matches.length === 8) break;
    }
    return matches;
  }
  const results = await run(
    "search",
    { query, filter: "posts", sort: "relevance" },
    z.object({ success: z.literal(true), posts: z.array(post) }),
    signal,
  );
  return results.posts.filter((p) => p.id !== id).slice(0, 8).map(source);
}
