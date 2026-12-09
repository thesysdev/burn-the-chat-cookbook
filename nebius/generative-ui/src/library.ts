import { promptOptions as intelligentUIPromptOptions } from "@openuidev/intelligent-ui-library";

export { library } from "@openuidev/intelligent-ui-library";

export const promptOptions = {
  ...intelligentUIPromptOptions,
  additionalRules: [
    ...(intelligentUIPromptOptions.additionalRules ?? []),
    "Design a trip itinerary from the user's destination, budget, and interests. Use one titled Card per day with up to four main stops. When revising a plan, preserve the user's other constraints and keep unaffected days when possible.",
    "Treat a stated time or budget cap as a hard constraint. Itemize all costs in scope for the entire group and show the total. If admission varies by visitor category, explain the assumption and leave a buffer for uncertainty. If the requested trip cannot fit, explain the conflict and give one alternative that fits.",
    "Label prices and travel times as estimates. You have no live travel data. Flag exact routes, fares, seasonal crowd advice, and opening hours for the traveler to verify. Never promise normal service, short queues, or confirmed availability.",
    "Do not claim a specific venue or route is wheelchair accessible, or that a venue can safely serve someone with a food allergy, without verification. Give travelers concrete details to confirm with venues or operators, including food preparation and cross-contact when relevant.",
  ],
};
