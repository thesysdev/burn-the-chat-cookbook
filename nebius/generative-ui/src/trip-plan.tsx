import { useThread } from "@openuidev/react-headless";
import { defineComponent, useIsStreaming } from "@openuidev/react-lang";
import { Button, Card, CardHeader } from "@openuidev/react-ui";
import { z } from "zod";

const text = z.string().trim().min(1);
const amount = z.number().min(0).max(1_000_000_000);
const budgetSchema = z.object({
  currency: z.string().regex(/^[A-Z]{3}$/).describe("ISO 4217 currency, such as EUR, INR or JPY"),
  cap: amount.nullable().describe("Spending cap for the entire group, or null if unspecified"),
  items: z.array(z.object({
    label: text,
    amount: amount.nullable().describe("Estimated amount for the entire group in currency units, or null if unknown"),
  })).min(1).max(50),
});

function Budget({ budget }: { budget: z.infer<typeof budgetSchema> }) {
  const money = new Intl.NumberFormat("en", {
    style: "currency",
    currency: budget.currency,
    trailingZeroDisplay: "stripIfInteger",
  });
  // Sum minor units so equal totals and caps compare exactly.
  const minorUnitsPerUnit = 10 ** (money.resolvedOptions().maximumFractionDigits ?? 2);
  const toMinorUnits = (value: number) => Math.round(value * minorUnitsPerUnit);
  const formatMinorUnits = (value: number) => money.format(value / minorUnitsPerUnit);
  const totalMinor = budget.items.reduce((sum, item) => sum + toMinorUnits(item.amount ?? 0), 0);
  const capMinor = budget.cap === null ? null : toMinorUnits(budget.cap);
  const hasUnknownCosts = budget.items.some((item) => item.amount === null);
  const hasPricedItems = budget.items.some((item) => item.amount !== null);

  return (
    <Card variant="card" width="full">
      <CardHeader title={<h3>Estimated costs for the group</h3>} />
      <dl className="trip-budget">
        {budget.items.map((item, index) => (
          <div key={index}>
            <dt>{item.label}</dt>
            <dd>{item.amount === null ? "Check price" : formatMinorUnits(toMinorUnits(item.amount))}</dd>
          </div>
        ))}
        {hasPricedItems && (
          <div className="trip-total">
            <dt>{hasUnknownCosts ? "Subtotal of priced items" : "Estimated total"}</dt>
            <dd>{formatMinorUnits(totalMinor)}</dd>
          </div>
        )}
        {capMinor !== null && (
          <div>
            <dt>Budget limit</dt>
            <dd>{formatMinorUnits(capMinor)}</dd>
          </div>
        )}
      </dl>
      {capMinor !== null && totalMinor > capMinor && (
        <p>Priced items exceed the limit by {formatMinorUnits(totalMinor - capMinor)}.</p>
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
