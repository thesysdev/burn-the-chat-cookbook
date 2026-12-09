"use client";

import { parseMessage } from "@openuidev/lang-core";
import { Renderer } from "@openuidev/react-lang";
import {
  AgentInterface,
  type AssistantMessageComponent,
  fetchLLM,
  openAIAdapter,
  openAIMessageFormat,
  useSystemThemeMode,
} from "@openuidev/react-ui";
import { useMemo } from "react";
import { isCompleteTripResponse, library } from "../library";

const llm = fetchLLM({
  url: "/api/chat",
  streamAdapter: openAIAdapter(),
  messageFormat: openAIMessageFormat,
});

const TripResponse: AssistantMessageComponent = ({ message, isStreaming }) => {
  const { content } = parseMessage(message.content ?? "", { streaming: isStreaming });
  const isComplete = useMemo(
    () => !isStreaming && isCompleteTripResponse(content),
    [content, isStreaming],
  );

  if (!isStreaming && !isComplete) {
    return <p className="trip-message" role="status">I couldn’t generate a complete itinerary. Try asking again or narrowing down the trip.</p>;
  }

  return <Renderer response={content} library={library} isStreaming={isStreaming} />;
};

const components = { AssistantMessage: TripResponse };

const starters = [
  {
    displayText: "A weekend in Lisbon",
    prompt: "Plan a two-day Lisbon trip for two people who like bakeries, viewpoints, and trams.",
  },
  {
    displayText: "Lisbon vs Porto",
    prompt: "Compare Lisbon vs Porto for a 3-day food and architecture trip, and show standout places.",
  },
  {
    displayText: "Best areas in Kyoto",
    prompt: "Show the best neighborhoods to stay in Kyoto with quick facts and a photo grid.",
  },
  {
    displayText: "One day in Mumbai on ₹2,500",
    prompt: "Plan a day in Mumbai for a first visit with a budget of ₹2,500 and no taxis.",
  },
];

export default function TripPlanner() {
  const mode = useSystemThemeMode();

  return (
    <main>
      <AgentInterface
        agentName="Trip Planner"
        llm={llm}
        componentLibrary={library}
        components={components}
        theme={{ mode }}
        starters={starters}
      >
        <AgentInterface.Welcome
          title="Where are you headed?"
          description="Share a destination and what you like to do. Get a day-by-day itinerary you can refine."
        />
        <AgentInterface.Composer placeholder="Tell me about your trip…" />
      </AgentInterface>
    </main>
  );
}
