# The Reddit Times

Turn a public Reddit discussion into an interactive newspaper. The model writes OpenUI Lang to choose the headline, quotes and leads. Each lead can open a different tool on the page.

This recipe adapts the newspaper layout and source-checking approach from [The HN Times](https://github.com/thesysdev/hntimes). It uses Monid credits to fetch public posts and comments through ScrapeCreators.

## Run the sample

Use Node.js 22.13 or newer. From the root of the cookbook, run

```sh
cd monid/reddit-times
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The sample uses fictional comments, illustrative prices and saved OpenUI programs. It works without keys.

1. Select **Too expensive**. Move the slider from five people to one. A $12 monthly seat goes from $720 to $144 a year.
2. Select **What did they switch to?** The calculator gives way to a comparison of Obsidian and Google Docs.
3. Choose **Find people who switched back** under each option. Compare what brought each team back. Expand an author’s name to read the source text.

## Print a live edition

Copy [.env.example](./.env.example) to `.env.local` in this directory. Create a [Monid API key](https://app.monid.ai/access/api-keys) in the workspace with your credits. Set `MONID_API_KEY` and `OPENAI_API_KEY`, then restart the server. Both keys stay on the server.

Printing a new thread uses one Monid call. Following a research, comparison or switch-back lead adds one search call. Each uncached call has a USD cap of `maxCost: 0.002`. A new thread and one search cost at most $0.004 in Monid credits. OpenAI bills generation separately. [Check current tool prices](https://api.monid.ai/public/v1/endpoints?provider=scrapecreators&q=reddit)

Run the recipe on loopback. For a private preview, put the app behind an authenticated proxy and set `EDITION_ORIGIN` to the exact browser origin, including the scheme and port. The route checks the browser origin. The proxy must authenticate users and restrict access to paid requests.

Paste a public post URL containing `/comments/` or a `https://redd.it/<post-id>` link and select **Print edition**. For Reddit share links containing `/s/`, open the post first and copy its full URL. The model chooses leads from the retrieved comments, so different discussions produce different tools.

## How the recipe works

### Read the thread

[The Monid client](./src/monid.ts) extracts a post ID and sends the canonical Reddit URL to ScrapeCreators through Monid. The server reuses successful public responses for an hour in the local Next.js cache. If Monid rate-limits a search, the app labels follow-ups based on the original thread. Switch-back searches require related comments, so the app asks you to retry when those are unavailable.

| Monid endpoint | Input | Use |
| --- | --- | --- |
| `/reddit/post-comments` | `url`, `sort: "confidence"` | Read the post and select up to 20 comments with direct links |
| `/reddit/search` | `query`, `filter: "posts"`, `sort: "relevance"` | Find up to eight related discussions |
| `/reddit/search` | `query`, `filter: "comments"`, `sort: "relevance"` | Find up to eight comments about switching back |

### Generate the controls

[The component library](./src/library.tsx) defines five OpenUI components. The predev and prebuild scripts generate the library specification. [The edition route](./src/app/api/edition/route.ts) uses it to prompt GPT-4.1 mini. For example, a front page can ask the reader to follow a cost lead and quote its source.

```text
root = Paper("The price of an empty seat", "One team is rethinking its wiki bill.", [cost, voice])
cost = Lead("Too expensive", "Estimate the yearly bill.", "cost", "Team subscriptions")
voice = Quote(1, 0)
```

The server numbers the sentences in each source. The model picks a source and a sentence by index. For example, `Quote(1, 0)` selects the first sentence of the first comment. The route checks both indexes, and [the page](./src/app/page.tsx) renders the original words with OpenUI’s `Renderer`. Expand an attribution to inspect the retrieved text and open the original thread. Headlines, summaries and trade-offs are model interpretations.

### Follow a lead

The cost lead asks for `Rate` blocks. [The rate parser](./src/edition.ts) reads monthly prices per seat, person or user. It treats a plain dollar sign as USD and skips sentences with multiple dollar amounts or other currency prefixes such as CA$. The slider calculates annual totals locally in cents.

Research leads search Reddit for more perspectives. Product comparison leads return `Option` blocks with setup effort and trade-offs. Select an option to search comments in other threads for its name plus “switched back”. The server checks for return language in the quoted sentence and shows an empty finding when none qualifies. Expand the search results to check the direction of a move and read each comment in context.

## Verify

Run `npm run verify` to test currency handling, regenerate the OpenUI specification, type-check and build the Next.js app. Use the sample steps above to exercise each path. [Sample programs](./src/sample.ts) are a starting point for experimenting with different layouts offline.
