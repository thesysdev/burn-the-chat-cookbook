import type { Edition, Selection } from "./edition";

export const sample: Edition = {
  title: "What software subscription did you finally cancel?",
  subreddit: "productivity",
  sources: [
    {
      author: "quietdesk",
      text: "What software subscription did you finally cancel? What replaced it?",
    },
    {
      author: "papertrail",
      text: "We paid $12 per seat per month for Notion. Half the team only opened it to read the lunch menu.",
    },
    {
      author: "localfirst",
      text: "I moved my notes to Obsidian in an afternoon. The hard part was losing the shared wiki.",
    },
    {
      author: "tabcloser",
      text: "We already had Docs. It took a weekend to untangle the permissions, but now we pay nothing extra.",
    },
    {
      author: "tinyoffice",
      text: "Our task board was $8 per user per month. A spreadsheet works just fine for four of us.",
    },
    {
      author: "linkkeeper",
      text: "I switched back from Obsidian when three clients needed to edit the same brief.",
    },
    {
      author: "designops",
      text: "We went back to Notion after our project tracker got buried in a folder of Docs.",
    },
  ],
  program: `root = Paper("The great subscription purge", "Redditors are cutting software bills one seat at a time. But what happens when a team trades its shared workspace for a folder of files?", [cost, swaps, first, second, third])
cost = Lead("Too expensive", "Calculate the yearly bill for your team.", "cost", "Software subscriptions")
swaps = Lead("What did they switch to?", "Compare the trade-offs and setup time.", "research", "Notion alternatives")
first = Quote(1, "Half the team only opened it to read the lunch menu.")
second = Quote(2, "I moved my notes to Obsidian in an afternoon.")
third = Quote(3, "We already had Docs.")`,
};

const stories: Record<string, string> = {
  cost: `root = Paper("Small fees, big annual bills", "Compare two separate subscriptions at the monthly rates readers reported.", [wiki, board])
wiki = Rate("Notion", 1, "We paid $12 per seat per month for Notion.")
board = Rate("Task board", 4, "Our task board was $8 per user per month.")`,
  research: `root = Paper("Two ways out of Notion", "The choice comes down to who needs to edit your files.", [notes, docs])
notes = Option("Obsidian", "Local notes, at the cost of a shared wiki.", "One afternoon", 2)
docs = Option("Google Docs", "No extra spend for this team. Sharing permissions needed a cleanup.", "One weekend", 3)`,
  Obsidian: `root = Paper("Collaboration brought one reader back", "For solo writing, the local files worked. Client edits changed the decision.", [voice])
voice = Quote(5, "I switched back from Obsidian when three clients needed to edit the same brief.")`,
  "Google Docs": `root = Paper("The tracker went missing", "One team returned to a structured workspace to keep projects visible.", [voice])
voice = Quote(6, "We went back to Notion after our project tracker got buried in a folder of Docs.")`,
};

export function sampleStory(selection: Selection): Edition {
  return {
    ...sample,
    program: stories[selection.kind === "back" ? selection.topic : selection.kind],
  };
}
