import { useThread } from "@openuidev/react-headless";
import { defineComponent, useIsStreaming } from "@openuidev/react-lang";
import { Button, Card, CardHeader } from "@openuidev/react-ui";
import { z } from "zod";

const text = z.string().trim().min(1);
const amount = z.number().int().min(0).max(1_000_000_000);
const budgetSchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/).describe("ISO 4217 currency, such as EUR, INR or JPY"),
  cap: amount.nullable().describe("Spending cap for the entire group, or null if unspecified"),
  items: z.array(z.object({
    label: text,
    amount: amount.nullable().describe("Estimated amount for the entire group in whole currency units, or null if unknown"),
  })).min(1).max(50),
});

function Budget({ budget }: { budget: z.infer<typeof budgetSchema> }) {
  const money = new Intl.NumberFormat("en", {
    style: "currency",
    currency: budget.currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  });
  const total = budget.items.reduce((sum, item) => sum + (item.amount ?? 0), 0);
  const hasUnknownCosts = budget.items.some((item) => item.amount === null);
  const hasPricedItems = budget.items.some((item) => item.amount !== null);

  return (
    <Card variant="card" width="full">
      <CardHeader title={<h3>Estimated costs for the group</h3>} />
      <dl className="trip-budget">
        {budget.items.map((item, index) => (
          <div key={index}>
            <dt>{item.label}</dt>
            <dd>{item.amount === null ? "Check price" : money.format(item.amount)}</dd>
          </div>
        ))}
        {hasPricedItems && (
          <div className="trip-total">
            <dt>{hasUnknownCosts ? "Subtotal of priced items" : "Estimated total"}</dt>
            <dd>{money.format(total)}</dd>
          </div>
        )}
        {budget.cap !== null && (
          <div>
            <dt>Budget limit</dt>
            <dd>{money.format(budget.cap)}</dd>
          </div>
        )}
      </dl>
      {budget.cap !== null && total > budget.cap && (
        <p>Priced items exceed the limit by {money.format(total - budget.cap)}.</p>
      )}
      {hasUnknownCosts && <p>Confirm unpriced items to establish the full cost.</p>}
    </Card>
  );
}

export const TripPlan = defineComponent({
  name: "TripPlan",
  description: "A trip itinerary with scheduled stops, optional estimated costs, and details to verify.",
  props: z.object({
    title: text,
    summary: text,
    days: z.array(z.object({
      title: text,
      stops: z.array(z.object({
        time: text.describe("Approximate time, duration, or time of day"),
        place: text,
        detail: text,
      })).min(1).max(8),
      backup: text.optional().describe("Weather or accessibility alternative when relevant"),
    })).min(1).max(14).nullish(),
    budget: budgetSchema.nullish(),
    checks: z.array(text).max(8).nullish().describe("Important details to verify with official sources before relying on the plan"),
    followUps: z.array(text).max(3).nullish().describe("Short optional user requests that refine this trip"),
  }),
  component: function TripPlanView({ props }) {
    const isStreaming = useIsStreaming();
    const processMessage = useThread((state) => state.processMessage);
    const isRunning = useThread((state) => state.isRunning);
    const budget = budgetSchema.safeParse(props.budget);

    return (
      <article className="trip-plan">
        {props.title && <h2>{props.title}</h2>}
        {props.summary && <p>{props.summary}</p>}
        {props.days?.map((day, index) => day && (
          <Card variant="card" width="full" key={index}>
            <CardHeader title={<h3>{day.title}</h3>} />
            <ol className="trip-stops">
              {day.stops?.map((stop, stopIndex) => stop?.place && (
                <li key={stopIndex}>
                  <strong>{stop.time} · {stop.place}</strong>
                  <p>{stop.detail}</p>
                </li>
              ))}
            </ol>
            {day.backup && <p><strong>Backup</strong> {day.backup}</p>}
          </Card>
        ))}
        {!isStreaming && budget.success && <Budget budget={budget.data} />}
        {!!props.checks?.length && (
          <Card variant="card" width="full">
            <CardHeader title={<h3>Check before you go</h3>} />
            <ul className="trip-checks">
              {props.checks.map((check, index) => <li key={index}>{check}</li>)}
            </ul>
          </Card>
        )}
        {!isStreaming && !!props.followUps?.length && (
          <div className="trip-follow-ups">
            {props.followUps.map((request, index) => (
              <Button
                key={index}
                variant="secondary"
                disabled={isRunning}
                onClick={() => void processMessage({ role: "user", content: request })}
              >
                {request}
              </Button>
            ))}
          </div>
        )}
      </article>
    );
  },
});

export const TripQuestion = defineComponent({
  name: "TripQuestion",
  description: "A concise response when a destination is missing or the user asks a question without requesting an itinerary.",
  props: z.object({ message: text }),
  component: ({ props }) => <p className="trip-message">{props.message}</p>,
});
