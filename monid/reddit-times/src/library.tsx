import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { createContext, useContext, useState } from "react";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { z } from "zod/v4";
import { sentences, monthlyRate, type Edition, type Selection } from "./edition";

type Desk = {
  edition: Edition;
  front: boolean;
  follow: (selection: Selection) => void;
  busy: boolean;
  active?: string;
};
export const DeskContext = createContext<Desk | null>(null);
const Seats = createContext(5);

function Citation({ index }: { index: number }) {
  const { edition } = useContext(DeskContext)!;
  const source = edition.sources[index];
  if (!source) return null;
  return (
    <details>
      <summary>u/{source.author}</summary>
      <p>{source.text}</p>
      {source.url && (
        <a href={source.url} target="_blank" rel="noreferrer">
          Open thread <ArrowUpRight size={14} />
        </a>
      )}
    </details>
  );
}

const Quote = defineComponent({
  name: "Quote",
  description: "Quote(source index, sentence number). Both numbers are zero-based.",
  props: z.object({ index: z.number(), sentence: z.number() }),
  component: function Quote({ props }) {
    const { edition } = useContext(DeskContext)!;
    const words = sentences(edition.sources[props.index])[props.sentence];
    return words ? (
      <blockquote>
        “{words}”<Citation index={props.index} />
      </blockquote>
    ) : null;
  },
});

const Lead = defineComponent({
  name: "Lead",
  description:
    "Clickable follow-up. Use research for stories, compare for product migrations, cost for team pricing.",
  props: z.object({
    label: z.string(),
    description: z.string(),
    kind: z.enum(["cost", "research", "compare"]),
    topic: z.string(),
  }),
  component: function Lead({ props }) {
    const desk = useContext(DeskContext)!;
    return (
      <button
        className="lead"
        disabled={desk.busy}
        aria-pressed={desk.active === props.label}
        onClick={() => desk.follow(props)}
      >
        <span>
          {props.label}
          <small>{props.description}</small>
        </span>
        <ArrowRight size={22} />
      </button>
    );
  },
});

const Rate = defineComponent({
  name: "Rate",
  description:
    "One subscription, source index and sentence number containing the monthly dollar rate per person.",
  props: z.object({ name: z.string(), index: z.number(), sentence: z.number() }),
  component: function Rate({ props }) {
    const { edition } = useContext(DeskContext)!;
    const count = useContext(Seats);
    const words = sentences(edition.sources[props.index])[props.sentence];
    const cents = monthlyRate(words);
    if (cents === null) return null;
    return (
      <section>
        <h3>{props.name}</h3>
        <p>{words}</p>
        <strong>
          {((cents * 12 * count) / 100).toLocaleString("en-US", {
            style: "currency",
            currency: "USD",
            minimumFractionDigits: 0,
          })}{" "}
          / year
        </strong>
        <Citation index={props.index} />
      </section>
    );
  },
});

const Option = defineComponent({
  name: "Option",
  description:
    "An alternative people mentioned, its trade-off, setup effort if stated, and source index.",
  props: z.object({ name: z.string(), tradeoff: z.string(), setup: z.string(), index: z.number() }),
  component: function Option({ props }) {
    const desk = useContext(DeskContext)!;
    return (
      <section>
        <h3>{props.name}</h3>
        <p>{props.tradeoff}</p>
        <b>Setup · {props.setup}</b>
        <Citation index={props.index} />
        <button
          className="back"
          aria-pressed={desk.active === props.name}
          disabled={desk.busy}
          onClick={() => desk.follow({ kind: "back", label: props.name, topic: props.name })}
        >
          Find people who switched back <ArrowRight size={16} />
        </button>
      </section>
    );
  },
});

const Paper = defineComponent({
  name: "Paper",
  description: "A newspaper headline, short summary, and ordered sections.",
  props: z.object({
    headline: z.string(),
    summary: z.string(),
    blocks: z.array(z.union([Quote.ref, Lead.ref, Option.ref, Rate.ref])),
  }),
  component: function Paper({ props, renderNode }) {
    const { edition, front } = useContext(DeskContext)!;
    const [seats, setSeats] = useState(5);
    const leads = props.blocks.filter((b) => b.typeName === "Lead");
    const rest = props.blocks.filter((b) => b.typeName !== "Lead");
    const rates = rest.some((b) => b.typeName === "Rate");
    return (
      <article>
        {front ? (
          <div className="splash">
            <div className="copy">
              <div className="tag">r/{edition.subreddit}</div>
              <h1>{props.headline}</h1>
              <p>{props.summary}</p>
            </div>
            {!edition.url && <img src="/cuts.webp" alt="Scissors cutting a long receipt" />}
            <aside>
              <div className="tag">Follow the story</div>
              {renderNode(leads)}
            </aside>
          </div>
        ) : (
          <>
            <h2>{props.headline}</h2>
            <p>{props.summary}</p>
          </>
        )}
        {rates && (
          <label>
            Team size · {seats}{" "}
            <input
              aria-label="Team size"
              type="range"
              min={1}
              max={100}
              value={seats}
              onChange={(e) => setSeats(Number(e.target.value))}
            />
          </label>
        )}
        {front && <div className="sectionTitle tag">From the comments</div>}
        <Seats.Provider value={seats}>
          <div className="columns">{renderNode(rest)}</div>
        </Seats.Provider>
      </article>
    );
  },
});

export const library = createLibrary({
  root: "Paper",
  components: [Paper, Lead, Quote, Rate, Option],
});
