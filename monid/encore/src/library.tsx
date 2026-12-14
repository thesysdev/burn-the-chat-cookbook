import { createLibrary, defineComponent } from "@openuidev/react-lang";
import { createContext, useContext, useState } from "react";
import { z } from "zod/v4";
import { ShareCard } from "./share-card";

export const QuestionContext = createContext("");

const Expenses = defineComponent({
  name: "Expenses",
  description:
    "Only for budget questions. Supply distinct cost labels for the creator to fill in, never estimated amounts.",
  props: z.object({ title: z.string(), labels: z.array(z.string()) }),
  component: function Expenses({ props }) {
    const [values, setValues] = useState<string[]>([]);
    if (!props.labels.length) return null;
    const total = values.reduce((sum, value) => sum + Math.round(Number(value) * 100), 0);
    return (
      <fieldset>
        <legend>{props.title}</legend>
        {props.labels.map((label, index) => (
          <label className="cost" key={index}>
            {label}
            <input
              type="number"
              min="0"
              step="0.01"
              placeholder="0.00"
              value={values[index] ?? ""}
              onChange={(event) => {
                const next = values.slice();
                next[index] = event.target.validity.rangeUnderflow ? "" : event.target.value;
                setValues(next);
              }}
            />
          </label>
        ))}
        <strong className="cost">
          Total (USD) <span>${(total / 100).toFixed(2)}</span>
        </strong>
      </fieldset>
    );
  },
});

const Checklist = defineComponent({
  name: "Checklist",
  description: "Checkable, concrete steps or shots to record, in order.",
  props: z.object({ title: z.string(), steps: z.array(z.string()) }),
  component: ({ props }) =>
    props.steps.length ? (
      <fieldset>
        <legend>{props.title}</legend>
        {props.steps.map((step, index) => (
          <label key={index} className="step">
            <input type="checkbox" />
            <span>{step}</span>
          </label>
        ))}
      </fieldset>
    ) : null,
});

const Notes = defineComponent({
  name: "Notes",
  description: "A writing prompt for a detail only the creator can supply.",
  props: z.object({ title: z.string(), placeholder: z.string() }),
  component: ({ props }) => (
    <label className="field">
      {props.title}
      <textarea placeholder={props.placeholder} />
    </label>
  ),
});

const Plan = defineComponent({
  name: "Plan",
  description:
    "One editable opening line, the opportunity in the research, and the tools to prepare the video.",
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
          <h2>Your follow-up</h2>
          <p>{props.angle}</p>
          <label className="field">
            Opening hook
            <textarea
              value={hook}
              maxLength={180}
              onChange={(event) => setEdit(event.target.value)}
            />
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
