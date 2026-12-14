"use client";
import { Renderer } from "@openuidev/react-lang";
import { ArrowRight, Link2, Moon, Sun } from "lucide-react";
import { useEffect, useState } from "react";
import { DeskContext, library } from "../library";
import { sample, sampleStory } from "../sample";
import type { Edition, Selection } from "../edition";

type Story = { edition: Edition; label: string };

export default function Page() {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  const [dark, setDark] = useState(false);
  const [url, setUrl] = useState("");
  const [pages, setPages] = useState<Story[]>([{ edition: sample, label: "Front page" }]);
  const [loading, setLoading] = useState<"thread" | "story" | null>(null);
  const [error, setError] = useState("");
  const front = pages[0].edition;
  async function open(selection?: Selection) {
    const depth = !selection ? 0 : selection.kind === "back" ? 2 : 1;
    setError("");
    setLoading(depth ? "story" : "thread");
    try {
      let edition: Edition;
      if (selection && !front.url) edition = sampleStory(selection);
      else {
        const response = await fetch("/api/edition", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: selection ? front.url : url, selection }),
        });
        if (!response.headers.get("content-type")?.includes("application/json"))
          throw new Error("Live editions are unavailable. Try the sample.");
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        edition = result;
      }
      setPages([...pages.slice(0, depth), { edition, label: selection?.label ?? "Front page" }]);
      requestAnimationFrame(() =>
        document
          .getElementById("page" + depth)
          ?.scrollIntoView({ behavior: "smooth", block: "nearest" }),
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : "Try again.");
    } finally {
      setLoading(null);
    }
  }
  return (
    <main className={dark ? "dark" : ""}>
      <div className="paper">
        <header>
          <div className="tag">{front.url ? "Reddit edition" : "Sample edition"}</div>
          <div className="masthead">The Reddit Times</div>
          <button aria-label="Toggle theme" onClick={() => setDark(!dark)}>
            {dark ? <Sun /> : <Moon />}
          </button>
        </header>
        <div className="folio">
          <span>OpenUI × Monid</span>
          <i>One thread, many stories</i>
          {front.url ? (
            <button
              disabled={!!loading}
              onClick={() => {
                setPages([{ edition: sample, label: "Front page" }]);
                setUrl("");
                setError("");
              }}
            >
              Sample edition
            </button>
          ) : (
            <span>Illustrative data</span>
          )}
        </div>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            open();
          }}
        >
          <Link2 />
          <input
            type="url"
            required
            placeholder="Paste a public Reddit thread URL"
            aria-label="Reddit thread URL"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <button disabled={!ready || !!loading}>
            {!ready ? "Loading…" : loading === "thread" ? "Printing…" : "Print edition"}{" "}
            <ArrowRight size={18} />
          </button>
        </form>
        <div className="original">
          {front.url ? (
            <a target="_blank" rel="noreferrer" href={front.url}>
              {front.title} ↗
            </a>
          ) : (
            front.title
          )}
        </div>
        {pages.map(({ edition, label }, i) => (
          <div id={"page" + i} className={i ? "story" : ""} key={i + edition.program}>
            {i > 0 && <div className="tag">{label}</div>}
            <DeskContext.Provider
              value={{
                edition,
                front: i === 0,
                follow: open,
                busy: !!loading,
                active: pages[i + 1]?.label,
              }}
            >
              <Renderer library={library} response={edition.program} isStreaming={false} />
            </DeskContext.Provider>
            {edition.searchLimited && (
              <p>Based on the original thread. Monid’s search rate limit was reached.</p>
            )}
            {edition.query && (
              <details className="sources">
                <summary>
                  Reddit search for “{edition.query}” · {edition.found} results
                </summary>
                {!!edition.found && (
                  <ul>
                    {edition.sources.slice(-edition.found).map((source) => (
                      <li key={source.url}>
                        <a href={source.url} target="_blank" rel="noreferrer">
                          {source.title} ↗
                        </a>
                      </li>
                    ))}
                  </ul>
                )}
              </details>
            )}
          </div>
        ))}
        {loading && (
          <div role="status">
            {loading === "thread" ? "Reading the thread…" : "Following the story…"}
          </div>
        )}
        {error && (
          <div role="alert">
            {error}
            <button onClick={() => setError("")}>Dismiss</button>
          </div>
        )}
      </div>
    </main>
  );
}
