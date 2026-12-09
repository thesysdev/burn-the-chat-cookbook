# Trip Planner (Nebius Token Factory + OpenUI)

A full-featured generative UI trip planner ported from [`thesysdev/openui-trip-planner`](https://github.com/thesysdev/openui-trip-planner) to run on **Nebius Token Factory** (`deepseek-ai/DeepSeek-V4.1-Flash-1017`).

## Features

- **Explore (Moodboard journal)** — Bold editorial magazine spreads (full-bleed photography, dish trios, routes, comparisons, checklists, follow-ups) streamed in OpenUI Lang.
- **Chat** — Expressive conversational travel agent with inline photos, place cards, MapLibre route maps, live Trivago hotel search, date pickers, and follow-up suggestions.
- **Itinerary board** — Interactive day-by-day board with drag-and-drop, AI replanning, and live geocoded maps.

## Quick start

```bash
cd nebius/trip-planner
cp .env.example .env.local
# Add your NEBIUS_API_KEY to .env.local
npm install
npm run dev
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000).

## Configuration

| Variable | Required | Default | Description |
| --- | --- | --- | --- |
| `NEBIUS_API_KEY` | Yes | — | Nebius Token Factory API key (kept server-side) |
| `NEBIUS_MODEL` | No | `deepseek-ai/DeepSeek-V4.1-Flash-1017` | Nebius model ID |
| `UNSPLASH_ACCESS_KEY` | No | — | Optional photo provider (Wikipedia/Wikimedia works with no key) |
| `PEXELS_API_KEY` | No | — | Optional photo provider |
