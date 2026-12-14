# Encore — What should I post next? (Monid + OpenUI)

Turn public YouTube or TikTok comments into an interactive filming plan. The same video can lead to an expense sheet for a budget question or a recording checklist for a tutorial. Edit the opening line and download a square PNG to share with viewers.

[Follow the walkthrough](./walkthrough.md) · [Watch the sample demo](./demo.mp4)

## Quick start

Use Node.js 22.13 or later and npm. From the root of the Burn the Chat Cookbook, run

```sh
cd monid/encore
npm ci
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000) and choose **Try a sample video**. The sample uses illustrative comments and saved OpenUI Lang programs. It works without keys.

## Configuration

To analyze public videos, copy `.env.example` to `.env.local`, set `MONID_API_KEY` and `OPENAI_API_KEY`, then restart the server. Get keys from [Monid](https://monid.ai/lp/free-social-api) and [OpenAI](https://platform.openai.com/api-keys). Use a YouTube watch, Shorts or youtu.be link, or a full TikTok link in the form `https://www.tiktok.com/@creator/video/1234567890123456789`.

Live analysis sends comments and available transcript text to OpenAI. Each new question sends the selected examples and related search results to OpenAI. Monid runs use the free social endpoints with a zero cost cap and share the free tier's rate limits. OpenAI charges separately.

## How it works

- [The Next.js page](src/app/page.tsx) keeps a plan mounted for each selected question. You can switch between questions without losing edits. **New video** clears the workspace.
- [The Monid client](src/monid.ts) extracts the platform and video ID and calls the comments, transcript and search tools.
- [The route handler](src/app/api/ideas/route.ts) groups comments with structured output. On selection it searches Reddit and the video platform, asks the model for OpenUI Lang and checks the result against the generated library spec.
- [The React library](src/library.tsx) defines the plan, expense editor, checklist and note field. [The share card](src/share-card.tsx) draws the question and edited hook on a 1080 × 1080 canvas.
- [The sample](src/sample.ts) supplies both paths locally.

To add a control, define a component, add its reference to the plan's tools and register it in the library. Describe when to use it in the route and add a sample program. Run `npm run generate` after changing the library. Development and production builds also generate the spec automatically.

## Verify

Run `npm run verify` without credentials to generate the spec, type-check and build the app. To check the sample, enter 12.99 and 7 in the expense editor, switch to the deployment question and check a step. Switch back, confirm the total is 19.99, edit the hook and download the card.
