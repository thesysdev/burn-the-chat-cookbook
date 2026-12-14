export type Source = {
  author: string;
  text: string;
  url?: string;
  title?: string;
};

export type Edition = {
  title: string;
  subreddit: string;
  url?: string;
  sources: Source[];
  program: string;
  query?: string;
  found?: number;
};

export type Selection = {
  kind: "cost" | "research" | "back";
  topic: string;
  label: string;
};

export function excerpt(source: Source | undefined, words: string) {
  const normalize = (s: string) => s.replace(/\s+/g, " ").trim();
  const quote = normalize(words);
  return source && quote && normalize(source.text).includes(quote) ? quote : null;
}

// Only accept explicit monthly per-person dollar amounts. Never infer a billing period.
export function monthlyRate(source: Source | undefined, words: string) {
  const quote = excerpt(source, words);
  if (!quote) return null;
  const match = quote.match(
    /\$(\d{1,6}(?:\.\d{1,2})?)\s*(?:(?:per |a |\/\s*)(?:seat|user|person)\s*(?:per |a |\/\s*)month|(?:per |a |\/\s*)month\s*(?:per |a |\/\s*)(?:seat|user|person))\b/i,
  );
  return match ? Math.round(Number(match[1]) * 100) : null;
}
