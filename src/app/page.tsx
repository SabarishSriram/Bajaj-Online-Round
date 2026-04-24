"use client";

import { FormEvent, ReactNode, useMemo, useState } from "react";
import type { BfhlResponse } from "@/lib/bfhl";

const SAMPLE_INPUT = [
  "A->B",
  "A->C",
  "B->D",
  "C->E",
  "E->F",
  "X->Y",
  "Y->Z",
  "Z->X",
  "P->Q",
  "Q->R",
  "G->H",
  "G->H",
  "G->I",
  "hello",
  "1->2",
  "A->",
];

function renderTree(value: unknown): ReactNode {
  if (!value || typeof value !== "object") {
    return <span className="tree-empty">{`{}`}</span>;
  }

  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length === 0) {
    return <span className="tree-empty">{`{}`}</span>;
  }

  return (
    <ul className="tree-list">
      {entries.map(([key, nodeValue]) => (
        <li key={key}>
          <span className="tree-node">{key}</span>
          {renderTree(nodeValue)}
        </li>
      ))}
    </ul>
  );
}

export default function Home() {
  const [inputText, setInputText] = useState(SAMPLE_INPUT.join("\n"));
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [result, setResult] = useState<BfhlResponse | null>(null);

  const parsedInput = useMemo(() => {
    return inputText
      .split(/\n|,/)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
  }, [inputText]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsLoading(true);
    setErrorMessage("");

    try {
      const response = await fetch("/bfhl", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ data: parsedInput }),
      });

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || "API request failed");
      }

      const payload = (await response.json()) as BfhlResponse;
      setResult(payload);
    } catch (error) {
      setResult(null);
      setErrorMessage(
        error instanceof Error
          ? `Request failed: ${error.message}`
          : "Request failed. Please try again.",
      );
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <main className="challenge-shell">
      <section className="hero-card">
        <h1>Hierarchy Analyzer</h1>
        <p>
          Submit node edges in the format <strong>X-&gt;Y</strong>. The app
          validates input, builds trees, detects cycles, and returns
          challenge-ready insights.
        </p>
      </section>

      <section className="input-card">
        <form onSubmit={handleSubmit} className="input-form">
          <label htmlFor="edgeInput">
            Nodes (one per line or comma-separated)
          </label>
          <textarea
            id="edgeInput"
            value={inputText}
            onChange={(event) => setInputText(event.target.value)}
            placeholder="A->B\nA->C\nB->D"
            rows={12}
          />
          <div className="form-actions">
            <button type="submit" disabled={isLoading}>
              {isLoading ? "Processing..." : "Submit to /bfhl"}
            </button>
            <button
              type="button"
              className="secondary"
              onClick={() => setInputText(SAMPLE_INPUT.join("\n"))}
            >
              Load Sample
            </button>
          </div>
        </form>
      </section>

      {errorMessage && (
        <section className="error-card" role="alert">
          <h2>API Error</h2>
          <p>{errorMessage}</p>
        </section>
      )}

      {result && (
        <section className="result-grid">
          <article className="result-card">
            <h2>Identity</h2>
            <dl>
              <dt>user_id</dt>
              <dd>{result.user_id}</dd>
              <dt>email_id</dt>
              <dd>{result.email_id}</dd>
              <dt>college_roll_number</dt>
              <dd>{result.college_roll_number}</dd>
            </dl>
          </article>

          <article className="result-card">
            <h2>Summary</h2>
            <dl>
              <dt>total_trees</dt>
              <dd>{result.summary.total_trees}</dd>
              <dt>total_cycles</dt>
              <dd>{result.summary.total_cycles}</dd>
              <dt>largest_tree_root</dt>
              <dd>{result.summary.largest_tree_root || "-"}</dd>
            </dl>
          </article>

          <article className="result-card">
            <h2>Invalid Entries</h2>
            {result.invalid_entries.length === 0 ? (
              <p>None</p>
            ) : (
              <ul>
                {result.invalid_entries.map((entry, index) => (
                  <li key={`invalid-${entry}-${index}`}>
                    {entry || "(empty string)"}
                  </li>
                ))}
              </ul>
            )}
          </article>

          <article className="result-card">
            <h2>Duplicate Edges</h2>
            {result.duplicate_edges.length === 0 ? (
              <p>None</p>
            ) : (
              <ul>
                {result.duplicate_edges.map((entry, index) => (
                  <li key={`dup-${entry}-${index}`}>{entry}</li>
                ))}
              </ul>
            )}
          </article>
        </section>
      )}

      {result && (
        <section className="hierarchy-section">
          <h2>Hierarchies</h2>
          <div className="hierarchy-grid">
            {result.hierarchies.map((item, index) => (
              <article className="hierarchy-card" key={`${item.root}-${index}`}>
                <header>
                  <h3>Root: {item.root}</h3>
                  {item.has_cycle ? (
                    <span className="pill danger">Cycle</span>
                  ) : (
                    <span className="pill">Depth: {item.depth}</span>
                  )}
                </header>
                <div className="tree-view">{renderTree(item.tree)}</div>
              </article>
            ))}
          </div>
        </section>
      )}
    </main>
  );
}
