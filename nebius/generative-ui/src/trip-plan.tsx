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
  CheckSquare,
  ChevronDown,
  Clock,
  Compass,
  Footprints,
  Landmark,
  MapPin,
  Palette,
  ShieldCheck,
  Sparkles,
  Square,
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

function CategoryIcon({
  category,
  place,
  size = 20,
}: {
  category?: StopCategory;
  place: string;
  size?: number;
}) {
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
      return <Utensils size={size} aria-hidden="true" />;
    case "transit":
      return <TrainFront size={size} aria-hidden="true" />;
    case "walk":
      return <Footprints size={size} aria-hidden="true" />;
    case "culture":
      return <Palette size={size} aria-hidden="true" />;
    default:
      return <Landmark size={size} aria-hidden="true" />;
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

function PlaceCardMedia({
  name,
  destination,
  category,
  enabled,
}: {
  name: string;
  destination?: string;
  category?: StopCategory;
  enabled: boolean;
}) {
  const photoUrl = usePlacePhoto(name, enabled, destination);
  const [failed, setFailed] = useState(false);

  if (photoUrl && !failed) {
    return (
      <div className="trip-place-media">
        <img
          src={photoUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
        />
      </div>
    );
  }

  return (
    <div className="trip-place-media trip-place-media--icon" aria-hidden="true">
      <CategoryIcon category={category} place={name} size={26} />
    </div>
  );
}

export const DestinationHero = defineComponent({
  name: "DestinationHero",
  description: "Full-width visual destination banner with title, concise summary, city photo, and optional highlight tags.",
  props: z.object({
    title: text,
    summary: text,
    destination: text.describe("Clean city or region name for the banner photo, e.g. Lisbon, Kyoto, Amsterdam"),
    tags: z.array(text).max(4).nullish().describe("Short highlight chips, e.g. 2 days, Walkable, Under €70"),
  }),
  component: function DestinationHeroView({ props }) {
    const heroPhoto = usePlacePhoto(props.destination ?? props.title, Boolean(props.destination || props.title));
    const [heroFailed, setHeroFailed] = useState(false);

    return (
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
          {!!props.tags?.length && (
            <div className="trip-hero-tags">
              {props.tags.map((label, index) => (
                <Tag
                  key={index}
                  size="sm"
                  variant="neutral"
                  icon={index === 0 ? <Calendar size={12} aria-hidden="true" /> : <Compass size={12} aria-hidden="true" />}
                  text={label}
                />
              ))}
            </div>
          )}
        </div>
      </header>
    );
  },
});

export const QuickFacts = defineComponent({
  name: "QuickFacts",
  description: "Compact multi-column stat strip for key trip numbers or quick takeaways (pace, transit, best area, weather, budget).",
  props: z.object({
    items: z.array(z.object({
      label: text,
      value: text,
    })).min(2).max(6),
  }),
  component: function QuickFactsView({ props }) {
    if (!props.items?.length) return null;
    return (
      <dl className="trip-facts">
        {props.items.map((item, index) => item?.label && (
          <div className="trip-fact-tile" key={index}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    );
  },
});

export const DayTimeline = defineComponent({
  name: "DayTimeline",
  description: "Single day itinerary card with photo/icon stop rows, times, short details, and an optional backup option.",
  props: z.object({
    title: text,
    destination: text.nullish().describe("City or region name to disambiguate stop photos"),
    stops: z.array(z.object({
      time: text.describe("Approximate time, duration, or time of day"),
      place: text,
      detail: text,
      category: stopCategory.nullish().describe("sight, food, transit, walk, or culture"),
    })).min(1).max(8),
    backup: text.nullish().describe("Weather or accessibility alternative when relevant"),
  }),
  component: function DayTimelineView({ props }) {
    const isStreaming = useIsStreaming();
    return (
      <Card variant="card" width="full">
        <CardHeader title={<h3>{props.title}</h3>} />
        <ol className="trip-stops-visual">
          {props.stops?.map((stop, stopIndex) => stop?.place && (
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
        {props.backup && (
          <Callout variant="info" title="Backup option" description={props.backup} />
        )}
      </Card>
    );
  },
});

export const PlaceGrid = defineComponent({
  name: "PlaceGrid",
  description: "Visual photo-card grid for comparing neighborhoods, top spots, bakeries, museums, or rainy-day alternatives.",
  props: z.object({
    title: text,
    subtitle: text.nullish(),
    destination: text.nullish().describe("City or region name to disambiguate place photos"),
    places: z.array(z.object({
      name: text,
      tag: text.describe("Short highlight pill, e.g. Historic, Free, Best for pastry"),
      detail: text,
      category: stopCategory.nullish().describe("sight, food, transit, walk, or culture"),
    })).min(2).max(8),
  }),
  component: function PlaceGridView({ props }) {
    const isStreaming = useIsStreaming();
    return (
      <section className="trip-section-block">
        <div className="trip-section-heading">
          <h3>{props.title}</h3>
          {props.subtitle && <p>{props.subtitle}</p>}
        </div>
        <div className="trip-place-grid">
          {props.places?.map((place, index) => place?.name && (
            <article className="trip-place-card" key={index}>
              <PlaceCardMedia
                name={place.name}
                destination={props.destination ?? undefined}
                category={place.category ?? undefined}
                enabled={!isStreaming}
              />
              <div className="trip-place-card-body">
                <div className="trip-place-card-head">
                  <strong>{place.name}</strong>
                  {place.tag && <Tag size="sm" variant="info" text={place.tag} />}
                </div>
                <p>{place.detail}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    );
  },
});

export const ComparisonTable = defineComponent({
  name: "ComparisonTable",
  description: "Side-by-side comparison table for comparing destinations, neighborhoods, transit passes, or itinerary options.",
  props: z.object({
    title: text,
    columns: z.array(text).min(2).max(4).describe("Column headers for the options being compared, e.g. ['Lisbon', 'Porto']"),
    rows: z.array(z.object({
      criteria: text,
      values: z.array(text).min(2).max(4),
    })).min(2).max(8),
    verdict: text.nullish().describe("Short recommendation summarizing the comparison"),
  }),
  component: function ComparisonTableView({ props }) {
    if (!props.columns?.length || !props.rows?.length) return null;
    return (
      <Card variant="card" width="full">
        <CardHeader title={<h3>{props.title}</h3>} />
        <div className="trip-table-wrap">
          <table className="trip-table">
            <thead>
              <tr>
                <th>Criteria</th>
                {props.columns.map((col, idx) => (
                  <th key={idx}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {props.rows.map((row, rIdx) => row?.criteria && (
                <tr key={rIdx}>
                  <th>{row.criteria}</th>
                  {props.columns.map((_, cIdx) => (
                    <td key={cIdx}>{row.values?.[cIdx] ?? "—"}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {props.verdict && (
          <Callout variant="success" title="Recommendation" description={props.verdict} />
        )}
      </Card>
    );
  },
});

const budgetSchema = z.object({
  title: text.nullish(),
  currency: z.string().regex(/^[A-Z]{3}$/).describe("ISO 4217 currency, such as EUR, INR or JPY"),
  cap: amount.nullable().describe("Spending cap for the entire group, or null if unspecified"),
  items: z.array(z.object({
    label: text,
    amount: amount.nullable().describe("Estimated amount for the entire group in currency units, or null if unknown"),
  })).min(1).max(50),
});

export const BudgetBreakdown = defineComponent({
  name: "BudgetBreakdown",
  description: "Computed group cost breakdown with progress meter, status tag, and overage/unpriced warnings.",
  props: budgetSchema,
  component: function BudgetBreakdownView({ props }) {
    const isStreaming = useIsStreaming();
    const parsed = budgetSchema.safeParse(props);
    if (isStreaming || !parsed.success) return null;
    const budget = parsed.data;
    const money = new Intl.NumberFormat("en", {
      style: "currency",
      currency: budget.currency,
      trailingZeroDisplay: "stripIfInteger",
    });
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
            <h3>{budget.title ?? "Estimated costs for the group"}</h3>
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
  },
});

export const ChecklistCard = defineComponent({
  name: "ChecklistCard",
  description: "Checklist for verification notes (collapsible=true) or interactive packing/prep lists (collapsible=false).",
  props: z.object({
    title: text,
    items: z.array(text).min(1).max(10),
    collapsible: z.boolean().nullish().describe("true for a compact 'Check before you go' drawer; false for an interactive checklist"),
  }),
  component: function ChecklistCardView({ props }) {
    const [checked, setChecked] = useState<Record<number, boolean>>({});
    if (!props.items?.length) return null;

    if (props.collapsible) {
      return (
        <details className="trip-checks-drawer">
          <summary>
            <span className="trip-checks-summary-label">
              <ShieldCheck size={16} aria-hidden="true" />
              {props.title} ({props.items.length})
            </span>
            <ChevronDown size={16} className="trip-checks-chevron" aria-hidden="true" />
          </summary>
          <ul className="trip-checks">
            {props.items.map((item, index) => <li key={index}>{item}</li>)}
          </ul>
        </details>
      );
    }

    return (
      <Card variant="card" width="full">
        <CardHeader title={<h3>{props.title}</h3>} />
        <ul className="trip-checklist">
          {props.items.map((item, index) => {
            const isChecked = Boolean(checked[index]);
            return (
              <li key={index}>
                <button
                  type="button"
                  className={`trip-checklist-btn${isChecked ? " trip-checklist-btn--done" : ""}`}
                  onClick={() => setChecked((prev) => ({ ...prev, [index]: !prev[index] }))}
                  aria-pressed={isChecked}
                >
                  {isChecked ? <CheckSquare size={16} aria-hidden="true" /> : <Square size={16} aria-hidden="true" />}
                  <span>{item}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Card>
    );
  },
});

export const TipCallout = defineComponent({
  name: "TipCallout",
  description: "Highlighted tip, rainy-day swap, transit note, or warning.",
  props: z.object({
    title: text,
    description: text,
    tone: z.enum(["info", "warning", "success"]).nullish(),
  }),
  component: function TipCalloutView({ props }) {
    return (
      <Callout
        variant={props.tone ?? "info"}
        title={props.title}
        description={props.description}
      />
    );
  },
});

export const FollowUpChips = defineComponent({
  name: "FollowUpChips",
  description: "Clickable follow-up suggestion chips at the end of a response.",
  props: z.object({
    prompts: z.array(text).min(1).max(3),
  }),
  component: function FollowUpChipsView({ props }) {
    const isStreaming = useIsStreaming();
    const processMessage = useThread((state) => state.processMessage);
    const isRunning = useThread((state) => state.isRunning);
    if (isStreaming || !props.prompts?.length) return null;

    return (
      <FollowUpBlock>
        {props.prompts.map((prompt, index) => (
          <FollowUpItem
            key={index}
            text={prompt}
            icon={<Sparkles size={14} aria-hidden="true" />}
            disabled={isRunning}
            onClick={() => void processMessage({ role: "user", content: prompt })}
          />
        ))}
      </FollowUpBlock>
    );
  },
});

const sectionUnion = z.union([
  DestinationHero.ref,
  QuickFacts.ref,
  DayTimeline.ref,
  PlaceGrid.ref,
  ComparisonTable.ref,
  BudgetBreakdown.ref,
  ChecklistCard.ref,
  TipCallout.ref,
  FollowUpChips.ref,
]);

export const TripCanvas = defineComponent({
  name: "TripCanvas",
  description: "Root container that composes any ordered combination of travel UI blocks tailored to the user's request.",
  props: z.object({
    sections: z.array(sectionUnion).min(1).max(16),
  }),
  component: function TripCanvasView({ props, renderNode }) {
    return (
      <article className="trip-plan">
        {props.sections?.map((section, index) => (
          <div key={index}>{renderNode(section)}</div>
        ))}
      </article>
    );
  },
});

export const TripQuestion = defineComponent({
  name: "TripQuestion",
  description: "A concise response when a destination is missing or the user asks a quick question that needs no layout.",
  props: z.object({ message: text }),
  component: ({ props }) => <p className="trip-message">{props.message}</p>,
});
