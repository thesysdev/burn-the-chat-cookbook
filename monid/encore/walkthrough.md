# Turn video comments into your next post with Monid and OpenUI

You just posted “I built an app in 20 minutes.” One viewer asks how much you spent on AI credits. Another wants to know what hosting costs. A third got the app running locally and needs help putting it online.

You could answer the first two with one video showing your receipts. The third calls for a screen recording. In this cookbook you'll build **Encore**, an app that lets you pick a viewer question and generates the controls you need to plan that video.

[Monid's Free Social API](https://monid.ai/lp/free-social-api) supplies comments, captions and related posts. The model groups the requests, then chooses React components from your OpenUI library when you pick a question. You can switch between plans, edit the opening line and download a card announcing the next video.

[Watch the sample demo](./demo.mp4) · [Open the recipe](./README.md)

## Try both questions

With Node.js 22.13 or later installed, run these commands.

```sh
git clone https://github.com/thesysdev/burn-the-chat-cookbook.git
cd burn-the-chat-cookbook/monid/encore
npm ci
npm run dev
```

Open [127.0.0.1:3000](http://127.0.0.1:3000) and select **Try a sample video**. The sample uses illustrative comments and two saved OpenUI responses, so you can try the full interaction without API keys.

1. Pick **What did the app actually cost?** Expand **Viewer comments** to see which questions belong together. Enter 12.99 for AI credits and 7 for a domain. The total updates to 19.99.
2. Change **Opening hook** to “I spent $19.99 to launch my app. Here's where it went.” Select **Download card** to save the preview as a square PNG.
3. Pick **How did you deploy it?** Check off a shot and add a troubleshooting tip. Switch back to the cost question to see your earlier edits.

## Connect a public video

Copy `.env.example` to `.env.local`. Set `MONID_API_KEY` with a [Monid key](https://monid.ai/lp/free-social-api) and `OPENAI_API_KEY` with an [OpenAI key](https://platform.openai.com/api-keys). Restart the server, paste a YouTube link or a full TikTok video URL and click **Analyze**.

The server makes two Monid calls when you submit a link and two more the first time you select each question. Each call uses a zero cost cap. Monid's free usage limits apply, and OpenAI bills separately for grouping comments and generating plans.

## Find questions the video left open

The [Monid client](./src/monid.ts) extracts the platform and video ID. It sends requests to Monid's run endpoint with the same envelope for all four tools.

```ts
const response = await fetch("https://api.monid.ai/v1/run", {
  method: "POST",
  headers: {
    Authorization: "Bearer " + process.env.MONID_API_KEY,
    "Content-Type": "application/json",
  },
  body: JSON.stringify({ provider: "sft", endpoint, input: { body }, maxCost: 0 }),
  signal,
});
```

Comments and captions can load in parallel. For a YouTube link, the prefix below resolves to `/free/youtube`. The same calls work for TikTok.

```ts
const prefix = "/free/" + video.platform;
const body = { video: video.id };
const [feedback, caption] = await Promise.all([
  run(prefix + "/comments", { ...body, limit: 20 }, signal),
  run(prefix + "/transcript", body, signal),
]);
```

The [route handler](./src/app/api/ideas/route.ts) sends indexed comments and up to 50,000 characters of transcript to the model. It asks the model to skip questions the video answered and group the rest by the video you'd film in response. The app labels results when captions are missing or the transcript was cut short.

For each group the model returns a question, two search phrases and the indices of supporting comments. Looking up those indices lets viewers read the original wording. The app ranks groups by the number of distinct supporting comments and shows up to four.

## Research the selected question

When you pick a question, the app searches Reddit for the broader subject and the original video platform for a more specific answer. For the budget question, those searches might be “claude code” and “Claude Code pricing.”

```ts
const sources = (
  await Promise.all([
    search("reddit", selection.topic, signal),
    search(video.platform, selection.query, signal),
  ])
)
  .flat()
  .filter((source) => parseVideo(source.url)?.id !== video.id);
```

You can open the links under **Related posts**. The model sees the titles and viewer comments and suggests something concrete to film. If both searches return no matches, the comments alone guide the plan.

## Let the model choose the controls

Every plan has an opening line and a suggested angle. What follows depends on the question. In the [component library](./src/library.tsx), the plan accepts a list of tools. Each entry can be an expense editor, a checklist or a place to write notes.

```tsx
const Plan = defineComponent({
  name: "Plan",
  props: z.object({
    hook: z.string(),
    angle: z.string(),
    tools: z.array(z.union([Expenses.ref, Checklist.ref, Notes.ref])),
  }),
  component: function Plan({ props, renderNode }) {
    const question = useContext(QuestionContext);
    const [edit, setEdit] = useState<string>();
    const hook = edit ?? props.hook;

    return (
      <div className="plan">
        <section>
          <p>{props.angle}</p>
          <label>
            Opening hook
            <textarea value={hook} onChange={(event) => setEdit(event.target.value)} />
          </label>
          {renderNode(props.tools)}
        </section>
        <ShareCard question={question} hook={hook} />
      </div>
    );
  },
});

export const library = createLibrary({
  root: "Plan",
  components: [Plan, Expenses, Checklist, Notes],
});
```

The OpenUI CLI generates a specification from this library before the app starts. The server uses it to write the model's instructions and check the returned program. The instructions tell the model to use an expense editor only when the viewer asks about money. React handles the arithmetic using the amounts you enter.

For a budget question the model can combine the expense editor with a short shot list.

```text
root = Plan("Here's every dollar I spent.", "Show the receipts on screen.", [costs, shots])
costs = Expenses("Launch costs", ["AI credits", "Domain", "Hosting"])
shots = Checklist("Shots to capture", ["Hide personal details", "Show the total"])
```

For a deployment question it can pair a longer checklist with a writing prompt.

```text
root = Plan("Let's get this app online.", "Record the first deploy.", [steps, notes])
steps = Checklist("Recording checklist", ["Build the app", "Deploy it", "Open the URL on your phone"])
notes = Notes("Troubleshooting tip", "What went wrong on your first deploy?")
```

The [page](./src/app/page.tsx) renders either program with the same React code.

```tsx
<QuestionContext.Provider value={question}>
  <Renderer library={library} response={plan.program} isStreaming={false} />
</QuestionContext.Provider>
```

The page keeps each visited plan mounted and hides the others. Switching questions preserves your totals, notes and checked steps. The [share card](./src/share-card.tsx) redraws locally as you edit the hook. When you publish your follow-up, select **New video** and paste its link to see what viewers ask next.
