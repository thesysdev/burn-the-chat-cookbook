import { useThread } from "@openuidev/react-headless";
import { defineComponent, useIsStreaming } from "@openuidev/react-lang";
import {
  Callout,
  Card,
  CardHeader,
  FollowUpBlock,
  FollowUpItem,
  Tag,
} from "@openuidev/react-ui";
import {
  Calendar,
  ChevronDown,
  Clock,
  Compass,
  Footprints,
  Landmark,
  MapPin,
  Palette,
  ShieldCheck,
  Sparkles,
  TrainFront,
  Utensils,
  Wallet,
} from "lucide-react";
import { useEffect, useState } from "react";
import { z } from "zod";

const text = z.string().trim().min(1);
const amount = z.number().min(0).max(1_000_000_000);
const stopCategory = z.enum(["sight", "food", "transit", "walk", "culture"]);
type StopCategory = z.infer<typeof stopCategory>;

const photoCache = new Map<string, string | null>();

function usePlacePhoto(query: string | undefined, enabled: boolean, near?: string) {
  const trimmed = query?.trim() ?? "";
  const nearTrimmed = near?.trim() ?? "";
  const cacheKey = `${trimmed}::${nearTrimmed}`;
  const [url, setUrl] = useState<string | null>(() => (trimmed ? photoCache.get(cacheKey) ?? null : null));

  useEffect(() => {
    if (!enabled || trimmed.length < 2) return;
    if (photoCache.has(cacheKey)) {
      setUrl(photoCache.get(cacheKey) ?? null);
      return;
    }
    let cancelled = false;
    const controller = new AbortController();
    const params = new URLSearchParams({ q: trimmed });
    if (nearTrimmed) params.set("near", nearTrimmed);
    fetch(`/api/photo?${params.toString()}`, { signal: controller.signal })
      .then((res) => (res.ok ? res.json() : { url: null }))
      .then((data: { url?: string | null }) => {
        const next = typeof data.url === "string" ? data.url : null;
        photoCache.set(cacheKey, next);
        if (!cancelled) setUrl(next);
      })
      .catch(() => {
        if (!cancelled) setUrl(null);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [trimmed, nearTrimmed, cacheKey, enabled]);

  return url;
}

function CategoryIcon({ category, place }: { category?: StopCategory; place: string }) {
  const inferred: StopCategory =
    category ??
    (/lunch|dinner|breakfast|bakery|cafe|café|coffee|food|restaurant|market|snack|thali/i.test(place)
      ? "food"
      : /tram|train|metro|station|bus|ferry|transit/i.test(place)
        ? "transit"
        : /park|garden|walk|promenade|river|beach|canal|square|viewpoint|miradouro/i.test(place)
          ? "walk"
          : /museum|gallery|art|temple|shrine|convent|palace/i.test(place)
            ? "culture"
            : "sight");

  switch (inferred) {
    case "food":
      return <Utensils size={20} aria-hidden="true" />;
    case "transit":
      return <TrainFront size={20} aria-hidden="true" />;
    case "walk":
      return <Footprints size={20} aria-hidden="true" />;
    case "culture":
      return <Palette size={20} aria-hidden="true" />;
    default:
      return <Landmark size={20} aria-hidden="true" />;
  }
}

function StopThumbnail({
  place,
  destination,
  category,
  enabled,
}: {
  place: string;
  destination?: string;
  category?: StopCategory;
  enabled: boolean;
}) {
  const photoUrl = usePlacePhoto(place, enabled, destination);
  const [failed, setFailed] = useState(false);

  if (photoUrl && !failed) {
    return (
      <div className="trip-stop-thumb">
        <img
          src={photoUrl}
          alt={place}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className="trip-stop-thumb trip-stop-thumb--icon" aria-hidden="true">
      <CategoryIcon category={category} place={place} />
    </div>
  );
}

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
  const overCap = capMinor !== null && totalMinor > capMinor;
  const pct = capMinor && capMinor > 0 ? Math.min(100, Math.round((totalMinor / capMinor) * 100)) : 0;
  const statusTag = !hasPricedItems
    ? { text: "Prices to verify", variant: "neutral" as const }
    : overCap
      ? { text: "Over limit", variant: "danger" as const }
      : hasUnknownCosts
        ? { text: "Partial estimate", variant: "warning" as const }
        : capMinor !== null
          ? { text: "Within limit", variant: "success" as const }
          : { text: "Estimate", variant: "info" as const };

  return (
    <Card variant="card" width="full">
      <div className="trip-budget-header">
        <div className="trip-budget-title">
          <Wallet size={16} aria-hidden="true" />
          <h3>Estimated costs for the group</h3>
        </div>
        <Tag text={statusTag.text} variant={statusTag.variant} size="sm" />
      </div>
      {capMinor !== null && hasPricedItems && (
        <div className="trip-budget-meter" aria-hidden="true">
          <div
            className={`trip-budget-fill${overCap ? " trip-budget-fill--over" : ""}`}
            style={{ width: `${pct}%` }}
          />
        </div>
      )}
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
        <Callout
          variant="danger"
          description={`Priced items exceed the limit by ${formatMinorUnits(totalMinor - capMinor)}.`}
        />
      )}
      {hasUnknownCosts && (
        <p className="trip-budget-note">Confirm unpriced items to establish the full cost.</p>
      )}
    </Card>
  );
}

export const TripPlan = defineComponent({
  name: "TripPlan",
  description: "A trip itinerary with scheduled stops, optional estimated costs, and details to verify.",
  props: z.object({
    title: text,
    summary: text,
    destination: text.nullish().describe("City or region name for destination imagery, e.g. Lisbon, Kyoto, Amsterdam"),
    days: z.array(z.object({
      title: text,
      stops: z.array(z.object({
        time: text.describe("Approximate time, duration, or time of day"),
        place: text,
        detail: text,
        category: stopCategory.nullish().describe("Stop type: sight, food, transit, walk, or culture"),
      })).min(1).max(8),
      backup: text.optional().describe("Weather or accessibility alternative when relevant"),
    })).min(1).nullish(),
    budget: budgetSchema.nullish(),
    checks: z.array(text).max(8).nullish().describe("Important details to verify with official sources before relying on the plan"),
    followUps: z.array(text).max(3).nullish().describe("Short optional user requests that refine this trip"),
  }),
  component: function TripPlanView({ props }) {
    const isStreaming = useIsStreaming();
    const processMessage = useThread((state) => state.processMessage);
    const isRunning = useThread((state) => state.isRunning);
    const budget = budgetSchema.safeParse(props.budget);
    const heroPhoto = usePlacePhoto(props.destination ?? props.title, Boolean(props.destination || props.title));
    const [heroFailed, setHeroFailed] = useState(false);
    const dayCount = props.days?.filter(Boolean).length ?? 0;
    const stopCount = props.days?.reduce((sum, day) => sum + (day?.stops?.filter(Boolean).length ?? 0), 0) ?? 0;

    return (
      <article className="trip-plan">
        <header className={`trip-hero${heroPhoto && !heroFailed ? " trip-hero--photo" : ""}`}>
          {heroPhoto && !heroFailed && (
            <img
              className="trip-hero-img"
              src={heroPhoto}
              alt={props.destination ?? props.title ?? "Destination"}
              referrerPolicy="no-referrer"
              onError={() => setHeroFailed(true)}
            />
          )}
          <div className="trip-hero-body">
            {props.destination && (
              <span className="trip-hero-kicker">
                <MapPin size={13} aria-hidden="true" />
                {props.destination}
              </span>
            )}
            {props.title && <h2>{props.title}</h2>}
            {props.summary && <p>{props.summary}</p>}
            {(dayCount > 0 || stopCount > 0) && (
              <div className="trip-hero-tags">
                {dayCount > 0 && (
                  <Tag
                    size="sm"
                    variant="neutral"
                    icon={<Calendar size={12} aria-hidden="true" />}
                    text={`${dayCount} ${dayCount === 1 ? "day" : "days"}`}
                  />
                )}
                {stopCount > 0 && (
                  <Tag
                    size="sm"
                    variant="neutral"
                    icon={<Compass size={12} aria-hidden="true" />}
                    text={`${stopCount} ${stopCount === 1 ? "stop" : "stops"}`}
                  />
                )}
              </div>
            )}
          </div>
        </header>
        {props.days?.map((day, index) => day && (
          <Card variant="card" width="full" key={index}>
            <CardHeader title={<h3>{day.title}</h3>} />
            <ol className="trip-stops-visual">
              {day.stops?.map((stop, stopIndex) => stop?.place && (
                <li className="trip-stop-row" key={stopIndex}>
                  <StopThumbnail
                    place={stop.place}
                    destination={props.destination ?? undefined}
                    category={stop.category ?? undefined}
                    enabled={!isStreaming}
                  />
                  <div className="trip-stop-content">
                    <div className="trip-stop-meta">
                      <Tag
                        size="sm"
                        variant="info"
                        icon={<Clock size={11} aria-hidden="true" />}
                        text={stop.time}
                      />
                      <strong>{stop.place}</strong>
                    </div>
                    <p>{stop.detail}</p>
                  </div>
                </li>
              ))}
            </ol>
            {day.backup && (
              <Callout variant="info" title="Backup option" description={day.backup} />
            )}
          </Card>
        ))}
        {!isStreaming && budget.success && <Budget budget={budget.data} />}
        {!!props.checks?.length && (
          <details className="trip-checks-drawer">
            <summary>
              <span className="trip-checks-summary-label">
                <ShieldCheck size={16} aria-hidden="true" />
                Check before you go ({props.checks.length})
              </span>
              <ChevronDown size={16} className="trip-checks-chevron" aria-hidden="true" />
            </summary>
            <ul className="trip-checks">
              {props.checks.map((check, index) => <li key={index}>{check}</li>)}
            </ul>
          </details>
        )}
        {!isStreaming && !!props.followUps?.length && (
          <FollowUpBlock>
            {props.followUps.map((request, index) => (
              <FollowUpItem
                key={index}
                text={request}
                icon={<Sparkles size={14} aria-hidden="true" />}
                disabled={isRunning}
                onClick={() => void processMessage({ role: "user", content: request })}
              />
            ))}
          </FollowUpBlock>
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
