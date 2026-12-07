"use client";

import { ThemeProvider } from "@openuidev/intelligent-ui-library";
import {
  AgentInterface,
  fetchLLM,
  openAIAdapter,
  openAIMessageFormat,
  useSystemThemeMode,
} from "@openuidev/react-ui";
import { library } from "../library";

const llm = fetchLLM({
  url: "/api/chat",
  streamAdapter: openAIAdapter(),
  messageFormat: openAIMessageFormat,
});

const starters = [
  {
    displayText: "A weekend in Lisbon",
    prompt: "Plan a two-day Lisbon trip for two people who like bakeries, viewpoints, and trams.",
  },
  {
    displayText: "Three days in Kyoto",
    prompt: "Plan three days in Kyoto with quiet temples, local food, and one rainy-day option.",
  },
  {
    displayText: "One day in Mumbai",
    prompt: "Plan a day in Mumbai for a first visit with a budget of ₹2,500 and no taxis.",
  },
];

export default function TripPlanner() {
  const mode = useSystemThemeMode();

  return (
    <main>
      <ThemeProvider mode={mode}>
        <AgentInterface
          agentName="Trip Planner"
          llm={llm}
          componentLibrary={library}
          theme={{ mode }}
          starters={starters}
        >
          <AgentInterface.Welcome
            title="Where are you headed?"
            description="Share a destination and what you like to do. Get a day-by-day itinerary you can refine."
          />
          <AgentInterface.Composer placeholder="Tell me about your trip…" />
        </AgentInterface>
      </ThemeProvider>
    </main>
  );
}
