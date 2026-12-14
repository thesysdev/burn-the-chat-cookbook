"use client";

import { Renderer } from "@openuidev/react-lang";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  FastForward,
  Link2,
  LoaderCircle,
  Moon,
  Play,
  Sun,
} from "lucide-react";
import { useState } from "react";
import { library, QuestionContext } from "../library";
import { sample, samplePlans } from "../sample";
import type { Analysis, FollowUp, Question } from "../types";

async function request<T>(url: string, selection?: Question): Promise<T> {
  const response = await fetch("/api/ideas", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, selection }),
  });
  if (!response.headers.get("content-type")?.includes("application/json"))
    throw new Error("Could not connect. Please try again.");
  const data = await response.json();
  if (!response.ok) throw new Error(data.error);
  return data;
}

function Landing({
  busy,
  error,
  analyze,
}: {
  busy: boolean;
  error: string;
  analyze: (url: string) => void;
}) {
  return (
    <main className="landing">
      <div>
        <h1>
          What should I<br />
          <em>post next?</em>
        </h1>
        <p>
          Turn the questions in your YouTube or TikTok comments into a plan for your next video.
        </p>
        <form
          onSubmit={(event) => {
            event.preventDefault();
            analyze(String(new FormData(event.currentTarget).get("url")).trim());
          }}
        >
          <Link2 size={21} />
          <input
            required
            type="url"
            name="url"
            aria-label="YouTube or TikTok video URL"
            placeholder="Paste a video link"
            disabled={busy}
          />
          <button className="primary" disabled={busy}>
            {busy ? (
              <>
                <LoaderCircle className="spin" size={18} /> Reading
              </>
            ) : (
              <>
                Analyze <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        <button className="sample" onClick={() => analyze("")} disabled={busy}>
          <Play size={14} fill="currentColor" /> Try a sample video
        </button>
      </div>
      <div className="art" aria-hidden="true">
        <img src="/creator.webp" alt="" />
        <div className="comment first">
          <span>J</span>What did it cost?
        </div>
        <div className="comment last">
          <span>A</span>How did you deploy it?
        </div>
      </div>
    </main>
  );
}

function Workspace({
  analysis,
  url,
  reset,
}: {
  analysis: Analysis;
  url: string;
  reset: () => void;
}) {
  const [selected, setSelected] = useState<number>();
  const [plans, setPlans] = useState<Record<number, FollowUp>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function choose(index: number) {
    setSelected(index);
    setError("");
    if (plans[index]) return;
    setBusy(true);
    try {
      const plan = url
        ? await request<FollowUp>(url, analysis.questions[index])
        : samplePlans[index];
      setPlans((previous) => ({ ...previous, [index]: plan }));
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="workspace">
      <button className="back" disabled={busy} onClick={reset}>
        <ArrowLeft size={16} /> New video
      </button>
      <h1>{analysis.title}</h1>
      <p>{analysis.coverage}</p>
      <h2>What your audience asked</h2>
      <div className="questions">
        {analysis.questions.map(({ question, examples }, i) => (
          <button key={i} aria-pressed={i === selected} onClick={() => choose(i)} disabled={busy}>
            <strong>{question}</strong>
            <span>
              {examples.length} {examples.length === 1 ? "comment" : "comments"}{" "}
              <ChevronRight size={16} />
            </span>
          </button>
        ))}
      </div>
      {selected === undefined && (
        <p>Pick a question to explore related posts and build a filming plan.</p>
      )}
      {busy && (
        <p role="status">
          <LoaderCircle size={18} className="spin" /> Finding related posts and planning your video…
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error} Select a question to retry.
        </p>
      )}
      {analysis.questions.map(({ question, examples }, index) => {
        const plan = plans[index];
        if (!plan) return null;
        return (
          <div key={index} hidden={selected !== index}>
            <div className="evidence">
              <details>
                <summary>Viewer comments ({examples.length})</summary>
                {examples.map((text, i) => (
                  <blockquote key={i}>{text}</blockquote>
                ))}
              </details>
              <details>
                <summary>Related posts ({plan.sources.length})</summary>
                {!plan.sources.length && <p>No matches. This plan uses viewer comments only.</p>}
                {plan.sources.map(({ url, title, platform }, i) => (
                  <p key={i}>
                    <b>{platform}</b>{" "}
                    {url ? (
                      <a href={url} target="_blank" rel="noreferrer">
                        {title} ↗
                      </a>
                    ) : (
                      title
                    )}
                  </p>
                ))}
              </details>
            </div>
            <QuestionContext.Provider value={question}>
              <Renderer library={library} response={plan.program} isStreaming={false} />
            </QuestionContext.Provider>
          </div>
        );
      })}
    </main>
  );
}

export default function Page() {
  const [dark, setDark] = useState(false);
  const [video, setVideo] = useState<{ url: string; analysis: Analysis }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function analyze(url: string) {
    setError("");
    setBusy(true);
    try {
      const analysis = url ? await request<Analysis>(url) : sample;
      setVideo({ url, analysis });
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={dark ? "app dark" : "app"}>
      <header>
        <div className="brand">
          <FastForward fill="currentColor" />
          Encore
        </div>
        <a href="https://openui.com" target="_blank" rel="noreferrer">
          OpenUI <ArrowUpRight size={14} />
        </a>
        <a href="https://monid.ai/lp/free-social-api" target="_blank" rel="noreferrer">
          Monid <ArrowUpRight size={14} />
        </a>
        <button
          aria-label={dark ? "Use light theme" : "Use dark theme"}
          onClick={() => setDark(!dark)}
        >
          {dark ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </header>
      {video ? (
        <Workspace {...video} reset={() => setVideo(undefined)} />
      ) : (
        <Landing busy={busy} error={error} analyze={analyze} />
      )}
    </div>
  );
}
