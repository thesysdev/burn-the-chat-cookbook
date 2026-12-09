import { createParser } from "@openuidev/lang-core";
import { createLibrary, type PromptOptions } from "@openuidev/react-lang";
import {
  BudgetBreakdown,
  ChecklistCard,
  ComparisonTable,
  DayTimeline,
  DestinationHero,
  FollowUpChips,
  PlaceGrid,
  QuickFacts,
  TipCallout,
  TripCanvas,
  TripQuestion,
} from "./trip-plan";

export const library = createLibrary({
  root: "TripCanvas",
  components: [
    TripCanvas,
    DestinationHero,
    QuickFacts,
    DayTimeline,
    PlaceGrid,
    ComparisonTable,
    BudgetBreakdown,
    ChecklistCard,
    TipCallout,
    FollowUpChips,
    TripQuestion,
  ],
  componentGroups: [
    {
      name: "Root",
      components: ["TripCanvas", "TripQuestion"],
      notes: ["Compose TripCanvas([block1, block2, ...]) by picking only the blocks that best fit the user's request."],
    },
    {
      name: "Overview & Comparison",
      components: ["DestinationHero", "QuickFacts", "ComparisonTable", "PlaceGrid"],
      notes: ["Use PlaceGrid for neighborhood/food/sight roundups and ComparisonTable for comparing cities, areas, or passes."],
    },
    {
      name: "Itinerary, Budget & Action",
      components: ["DayTimeline", "BudgetBreakdown", "ChecklistCard", "TipCallout", "FollowUpChips"],
      notes: ["Use DayTimeline for day-by-day plans, BudgetBreakdown when costs or caps are relevant, and ChecklistCard for packing or verification."],
    },
  ],
});

export const promptOptions: PromptOptions = {
  examples: [
    'root = TripCanvas([hero, facts, day1, checks, next])\nhero = DestinationHero("A day in Lisbon", "One relaxed day in Belém for two people. Times are approximate.", "Lisbon", ["1 day", "Walkable"])\nfacts = QuickFacts([{ label: "Best area", value: "Belém" }, { label: "Getting around", value: "Tram 15E + walking" }, { label: "Pace", value: "Relaxed" }])\nday1 = DayTimeline("Day 1 · Belém", "Lisbon", [{ time: "Morning", place: "Pastéis de Belém", detail: "Warm custard tarts and coffee before the queue builds.", category: "food" }, { time: "Midday", place: "Belém Tower", detail: "Walk along the Tagus waterfront to the tower.", category: "sight" }], "If it rains, spend extra time inside Jerónimos Monastery.")\nchecks = ChecklistCard("Check before you go", ["Confirm bakery and monument opening hours."], true)\nnext = FollowUpChips(["Make this work in the rain", "Add a second day in Alfama"])',
    'root = TripCanvas([compare, spots, tip, next])\ncompare = ComparisonTable("Lisbon vs Porto for 3 days", ["Lisbon", "Porto"], [{ criteria: "Vibe", values: ["Sunlit hills, trams, grand plazas", "Compact riverside lanes, azulejos, wine cellars"] }, { criteria: "Food focus", values: ["Pastéis de nata, tinned fish, petiscos", "Francesinha, port tastings, riverfront seafood"] }, { criteria: "Getting around", values: ["Metro, trams, steep walks", "Mostly walkable with one metro line"] }], "Pick Lisbon for variety and viewpoints, or Porto for a tighter walkable food trip.")\nspots = PlaceGrid("Standout places to anchor each city", "A quick visual feel for both stops.", null, [{ name: "Belém Tower", tag: "Lisbon", detail: "Waterfront Manueline fortress along the Tagus.", category: "sight" }, { name: "Ribeira, Porto", tag: "Porto", detail: "Colorful medieval riverfront below the Dom Luís I Bridge.", category: "walk" }])\ntip = TipCallout("Easy rail link", "Alfa Pendular trains connect Lisbon and Porto in about 3 hours if you want both.", "info")\nnext = FollowUpChips(["Build a 3-day Lisbon itinerary", "Build a 3-day Porto food plan"])',
  ],
  additionalRules: [
    "Respond only with OpenUI Lang statements. Do not add markdown fences or commentary.",
    "Tailor the layout to the user's question by choosing the right mix of blocks inside TripCanvas([...]) — do not force every response into the same template.",
    "Use DestinationHero + DayTimeline for itineraries; ComparisonTable + PlaceGrid for city/neighborhood/pass comparisons; PlaceGrid + QuickFacts for food, neighborhood, or sight guides; interactive ChecklistCard (collapsible: false) for packing or prep lists.",
    "Define every variable referenced in TripCanvas([...]) right after root, and never leave unused variables.",
    "Keep descriptions crisp (1–2 short sentences) so cards stay visual and scannable.",
    "Pass a clean city or region name in destination so the UI can load matching photos and disambiguate landmark names.",
    "Include BudgetBreakdown whenever the user mentions a budget, cost, or price limit. Use group totals in the user's currency. Use null for any cost you do not know reliably.",
    "For a hard spending cap, reserve money for meals and transport in scope before choosing paid sights. If any paid stop has an unknown price or would exceed the cap, use a free stop in the main plan (amount: 0) and mention paid alternatives as optional extras.",
    "Treat travel times, schedules, access, and prices as estimates. Include a collapsible ChecklistCard ('Check before you go', collapsible: true) when real-world hours, tickets, or transit details need confirming.",
    "If no destination or travel question is clear, write root = TripQuestion(\"...\").",
  ],
};

const parser = createParser(library.toJSONSchema());

export function isCompleteTripResponse(content: string): boolean {
  const parsed = parser.parse(content);
  const { root } = parsed;
  if (
    !root ||
    parsed.meta.incomplete ||
    parsed.meta.errors.length > 0 ||
    parsed.meta.unresolved.length > 0 ||
    parsed.meta.orphaned.length > 0
  ) {
    return false;
  }

  if (root.typeName === "TripQuestion") {
    return typeof root.props.message === "string" && root.props.message.trim().length > 0;
  }

  if (root.typeName !== "TripCanvas") {
    return false;
  }

  const sections = root.props.sections;
  if (!Array.isArray(sections) || sections.length === 0) {
    return false;
  }

  for (const section of sections) {
    if (!section || typeof section !== "object" || !("typeName" in section)) {
      return false;
    }
    const node = section as { typeName?: string; props?: Record<string, unknown> };
    if (node.typeName === "DayTimeline") {
      const stops = node.props?.stops;
      if (!Array.isArray(stops) || stops.length === 0) {
        return false;
      }
      const validStops = stops.every(
        (stop) =>
          Boolean(stop) &&
          typeof stop === "object" &&
          typeof (stop as Record<string, unknown>).time === "string" &&
          typeof (stop as Record<string, unknown>).place === "string" &&
          typeof (stop as Record<string, unknown>).detail === "string",
      );
      if (!validStops) return false;
    }

    if (node.typeName === "ComparisonTable") {
      const columns = node.props?.columns;
      const rows = node.props?.rows;
      if (!Array.isArray(columns) || columns.length < 2 || !Array.isArray(rows) || rows.length < 2) {
        return false;
      }
      const validRows = rows.every((row) => {
        if (!row || typeof row !== "object") return false;
        const values = (row as Record<string, unknown>).values;
        return Array.isArray(values) && values.length === columns.length;
      });
      if (!validRows) return false;
    }
  }

  return true;
}
