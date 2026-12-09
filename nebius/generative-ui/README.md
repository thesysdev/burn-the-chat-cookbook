# Generative UI trip planner

Describe a trip and get an itinerary rendered as OpenUI cards as the model generates it. Follow up with a new constraint and the model revises the plan using the conversation so far.

## Run locally

Use Node.js 22.13 or later and create a key in [Nebius Token Factory](https://tokenfactory.nebius.com/). This recipe uses `deepseek-ai/DeepSeek-V4.1-Flash-1017`.

```bash
cd nebius/generative-ui
npm ci
cp .env.example .env.local
```

Set `NEBIUS_API_KEY` in `.env.local`, then run:

```bash
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). Try **A weekend in Lisbon**, then ask **“Make day two work in the rain.”**

Follow-ups work in the active chat. This recipe uses the default in-memory thread storage, which retains only the starting prompt when you reopen a thread from the sidebar.

## How it works

1. The OpenUI CLI generates a spec from the same component library that renders the itinerary. The API route uses the spec to generate a system prompt locally.
2. Agent Interface sends the conversation as same-origin JSON to `/api/chat` on loopback. The server adds the system prompt and starts a streaming Chat Completions request to Nebius Token Factory. The recipe sets `reasoning_effort` to `none` so DeepSeek can start streaming itinerary text sooner. The API key stays on the server.
3. OpenUI's Chat Completions adapter reads the streamed OpenUI Lang. The model composes typed travel blocks inside `TripCanvas` (`DestinationHero`, `QuickFacts`, `DayTimeline`, `PlaceGrid`, `ComparisonTable`, `BudgetBreakdown`, `ChecklistCard`, `TipCallout`, `FollowUpChips`) so itineraries, comparisons, neighborhood guides, and packing lists each get a tailored layout. The planner checks the finished response and shows a retry message if it is incomplete.
4. The budget card adds up the model's itemized estimates and flags missing prices or a known overage. Current prices, travel times, and access details need to be confirmed with venues and operators.
5. Destination banners and landmark stop thumbnails load via a local `/api/photo` route backed by Wikipedia's public `pageimages` API (no extra API key), falling back to category icons when no exact JPEG photo matches.

Edit `src/library.ts` to customize the prompt rules or swap in your own components. Run `npm run build` to regenerate the spec and verify the production build without any API credentials.
