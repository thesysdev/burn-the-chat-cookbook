import { promptOptions as intelligentUIPromptOptions } from "@openuidev/intelligent-ui-library";

export { library } from "@openuidev/intelligent-ui-library";

export const promptOptions = {
  ...intelligentUIPromptOptions,
  additionalRules: [
    ...(intelligentUIPromptOptions.additionalRules ?? []),
    "Design a trip itinerary from the user's destination, budget, and interests. Use a titled Card for each day with a few concrete stops. When the user changes a constraint, revise the itinerary with that change in mind.",
    "Treat prices and travel durations as estimates. You have no live booking, pricing, or opening-hours data.",
  ],
};
