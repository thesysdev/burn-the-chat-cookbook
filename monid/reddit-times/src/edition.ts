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
  searchLimited?: boolean;
};

export type Selection = {
  kind: "cost" | "research" | "compare" | "back";
  topic: string;
  label: string;
};

// Split identically on the server and client. Model output only selects text.
export function sentences(source: Source) {
  return source.text
    .trim()
    .split(/(?<=[.!?。！？])\s+|\n+/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

// Only accept explicit monthly per-person dollar amounts. Never infer a billing period.
export function monthlyRate(quote: string) {
  // Rate references a sentence, so two prices cannot be assigned to products reliably.
  if (quote.indexOf("$") !== quote.lastIndexOf("$")) return null;
  const match = quote.match(
    /(?<![\p{L}\d])(?:USD?\s*)?\$(\d{1,6}(?:\.\d{1,2})?)\s*(?:USD\s*)?(?:(?:per |a |\/\s*)(?:seat|user|person)\s*(?:per |a |\/\s*)month|(?:per |a |\/\s*)month\s*(?:per |a |\/\s*)(?:seat|user|person))\b/iu,
  );
  if (match?.index === undefined) return null;

  // An explicit US$ or $12 USD identifies the rate even after "converted from CAD,".
  const cents = Math.round(Number(match[1]) * 100);
  if (/^US|USD/i.test(match[0])) return cents;

  // For plain dollar amounts, check only nearby currency qualifiers.
  const before = quote.slice(0, match.index).replace(/[\s:),]+$/, "");
  const after = quote
    .slice(match.index + match[0].length)
    .replace(/^[\s,(:–—-]+(?:in\s+)?/i, "");
  if (/^USD\b/i.test(after)) return cents;
  if (/\b(?:CAD|AUD|NZD|HKD|SGD|Canadian dollars?|Australian dollars?)$/i.test(before))
    return null;
  if (/^(?:CAD|AUD|NZD|HKD|SGD|Canadian dollars?|Australian dollars?)\b/i.test(after))
    return null;
  return cents;
}
