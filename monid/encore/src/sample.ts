import type { Analysis, FollowUp } from "./types";

export const sample: Analysis = {
  title: "I built an app with Claude Code in 20 minutes",
  coverage: "Sample video · Illustrative comments and search results",
  questions: [
    {
      question: "What did the app actually cost?",
      topic: "Claude Code",
      query: "Claude Code cost",
      examples: [
        "Can you show how much you spent on tokens?",
        "Do you pay for hosting on top of Claude?",
        "How much did the whole thing cost including the domain?",
      ],
    },
    {
      question: "How did you deploy it?",
      topic: "Claude Code",
      query: "Claude Code deployment",
      examples: [
        "I got this far too! How do I put mine online?",
        "Can we see the part between localhost and a live URL?",
      ],
    },
  ],
};

export const samplePlans: FollowUp[] = [
  {
    sources: [
      { platform: "Reddit", title: "Does a subscription cover the whole build?" },
      { platform: "YouTube", title: "Comparing Claude Code plans for a weekend project" },
    ],
    program: `root = Plan("Here's every dollar I spent getting my 20-minute app online.", "Plan comparisons cover subscriptions. Show the launch-day receipts too, including any free services.", [costs, shots])
costs = Expenses("Launch day costs", ["AI credits or plan", "Domain registration", "First month of hosting"])
shots = Checklist("Shots to capture", ["Hide personal details on each receipt", "Show the total next to the live app"])`,
  },
  {
    sources: [
      { platform: "Reddit", title: "My app works locally but fails after deployment" },
      { platform: "YouTube", title: "Deploy a starter app from GitHub" },
    ],
    program: `root = Plan("Let's take the app from localhost to a link anyone can open.", "Most examples start with a ready repository. Record the handoff from the editor and the first check on a second device.", [steps, notes])
steps = Checklist("Recording checklist", ["Run the production build locally", "Push the project to a repository", "Connect it to your hosting provider", "Show where to configure variables with values hidden", "Open the public URL on your phone"])
notes = Notes("Troubleshooting tip", "What went wrong on your first deploy?")`,
  },
];
