import { createParser } from "@openuidev/lang-core";
import { createLibrary } from "@openuidev/react-lang";
import { TripPlan, TripQuestion } from "./trip-plan";

export const library = createLibrary({
  components: [TripPlan, TripQuestion],
  root: "TripPlan",
});

const parser = createParser(library.toJSONSchema(), library.root);

export function isCompleteTripResponse(content: string) {
  const { root, meta } = parser.parse(content);
  if (!root || meta.incomplete || meta.errors.length || meta.unresolved.length || meta.orphaned.length) {
    return false;
  }

  if (root.typeName === TripPlan.name) {
    // The parser leaves forward references empty until their definitions arrive.
    const plan = TripPlan.props.safeParse(root.props);
    return plan.success && !!plan.data.days?.length;
  }
  return root.typeName === TripQuestion.name && TripQuestion.props.safeParse(root.props).success;
}

export const promptOptions = {
  preamble: "Plan practical trips from the user's destination, constraints, and interests.",
  additionalRules: [
    "For a trip, write root = TripPlan(title, summary, destination, [day1, day2], budget, checks, followUps), listing only the day references you need. Pass a clean city or region name in destination (such as Lisbon or Amsterdam) so the UI can load destination imagery. Define each day on its own statement immediately after root. Include one to four concrete stop objects inline in each day's stops array, with category set to sight, food, transit, walk, or culture. Keep summary and each stop detail crisp (1-2 short sentences) so the cards stay visual and scannable. Use backup for an alternative when relevant.",
    "Use literal strings, arrays, and objects, or references to statements. Do not use expressions or state. For a question without an itinerary or to ask for a missing destination, use root = TripQuestion(message).",
    "Preserve other constraints on follow-ups. If the requested plan is infeasible, explain briefly in summary and give one viable alternative in days. Leave unaffected days as close to the original as possible.",
    "Write budget = null unless the user requests costs or gives a budget. Use budget.cap only when the user states a numeric spending limit, including one from earlier user turns. Never infer a cap from an earlier assistant answer. Itemize costs for the whole group, including each paid admission, meal and any transport in scope. Use conservative estimates for standard prices you roughly know and a realistic group spending allowance for meals. Use null only when an estimate is unavailable. Leave prices, totals, and claims of budget fit out of the title, summary and stops. The app calculates and compares the total.",
    "For a hard cap, reserve money for meals and transport in scope before choosing paid sights. If any paid stop has an unknown price or would leave too little for the other expenses, use a free stop in the main itinerary and list its admission as 0. Keep unpriced paid options as optional extras. If the user insists on a paid stop that cannot be priced or afforded, explain the constraint and offer a separate lower-cost itinerary.",
    "You have no live travel data. Use a destination-based title. Never describe a trip, venue or meal as accessible, step-free, gluten-free, or allergy-safe based on an assumption. Put these checks in the verification list and make them a condition of including the venue or meal. Avoid unverified route numbers, opening hours, current service, and crowd or queue guarantees.",
    "Supply zero to three short follow-up prompts in the user's voice, such as Make day two work in the rain.",
  ],
  examples: [
    'root = TripPlan("A day in Lisbon", "One relaxed day in Belém for two people. Times are approximate.", "Lisbon", [day1], null, checks, ["Make this work in the rain"])\nday1 = { title: "Day 1 · Belém", stops: [{ time: "Morning", place: "Pastéis de Belém", detail: "Start with warm custard tarts and coffee.", category: "food" }, { time: "Midday", place: "Belém Tower", detail: "Stroll along the Tagus promenade to the waterfront tower.", category: "sight" }] }\nchecks = ["Confirm bakery opening hours before going."]',
    'root = TripQuestion("Where would you like to go?")',
  ],
};
