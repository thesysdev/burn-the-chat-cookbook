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

  // Only an attached USD label can override context like "converted from CAD,".
  const cents = Math.round(Number(match[1]) * 100);
  const suffix = quote.slice(match.index + match[0].length).trimStart();
  const usdSuffix = /^(?:in\s+USD\b|\(\s*USD\s*\)|USD(?=\s*(?:$|[.,;:!?)])))/i;
  if (/^US|USD/i.test(match[0]) || usdSuffix.test(suffix)) return cents;

  // A new clause ("..., USD pricing varies") cannot override the currency of the rate.
  const before = quote.slice(0, match.index).replace(/[\s:),]+$/, "");
  if (/\b(?:CAD|AUD|NZD|HKD|SGD|Canadian dollars?|Australian dollars?)$/i.test(before))
    return null;
  const after = suffix.replace(/^[\s,(:–—-]*(?:in\s+)?/i, "");
  if (/^(?:CAD|AUD|NZD|HKD|SGD|Canadian dollars?|Australian dollars?)\b/i.test(after))
    return null;
  return cents;
}
