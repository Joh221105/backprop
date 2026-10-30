/**
 * Static diagram of a RAG pipeline in two lanes. Indexing (offline):
 * documents -> chunking -> embedding model -> vector database (+ BM25 index).
 * Answering (per question): question -> embed -> retrieve top-k -> optional
 * reranker -> prompt builder -> LLM -> answer with citations. Callouts mark
 * where retrieval and generation failures happen and how each is measured.
 */
import { useId } from "react";
import { Arrowheads, Box } from "./sysParts.tsx";

const L = 8; // left lane x
const R = 224; // right lane x
const W = 168; // box width

export function RagDiagram() {
  const id = "rag" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const m = (s: string) => `url(#${id}-${s})`;
  const down = (x: number, from: number, to: number) => (
    <line x1={x} y1={from} x2={x} y2={to} className="sys-arrow" markerEnd={m("plain")} />
  );
  const lc = L + W / 2;
  const rc = R + W / 2;

  return (
    <figure className="widget">
      <svg
        viewBox="0 0 400 560"
        className="sys-svg"
        role="img"
        aria-label="RAG pipeline. Indexing, done offline: documents are chunked, embedded and stored in a vector database plus a BM25 index. Answering, per question: the question is embedded, the top-k chunks are retrieved from the database, optionally reranked, and placed in a prompt with instructions and source labels; the LLM writes an answer with citations. Retrieval failures happen at the retrieve step (measured by recall at k); generation failures happen at the LLM (measured by faithfulness)."
      >
        <Arrowheads prefix={id} />
        <text x={lc} y={24} textAnchor="middle" className="sys-label-strong">Indexing (offline)</text>
        <text x={rc} y={24} textAnchor="middle" className="sys-label-strong">Answering (per question)</text>
        <line x1={200} y1={8} x2={200} y2={210} className="sys-region" />

        {/* Indexing lane */}
        <Box x={L} y={40} w={W} h={40} lines={["documents"]} />
        {down(lc, 80, 100)}
        <Box x={L} y={102} w={W} h={40} lines={["chunking"]} />
        {down(lc, 142, 162)}
        <Box x={L} y={164} w={W} h={40} lines={["embedding model"]} />
        {down(lc, 204, 224)}
        <Box x={L} y={226} w={W} h={52} lines={["vector database"]} sub={["(plus a BM25 index)"]} tone="accent" />

        {/* Answering lane */}
        <Box x={R} y={40} w={W} h={40} lines={["question"]} />
        {down(rc, 80, 100)}
        <Box x={R} y={102} w={W} h={40} lines={["embed"]} sub={["same embedding model"]} />
        {down(rc, 142, 224)}
        <Box x={R} y={226} w={W} h={52} lines={["retrieve top-k"]} sub={["nearest chunks"]} />
        <line x1={L + W + 2} y1={252} x2={R - 2} y2={252} className="sys-arrow" markerStart={m("plain")} markerEnd={m("plain")} />
        {down(rc, 278, 298)}
        <Box x={R} y={300} w={W} h={40} lines={["reranker"]} sub={["optional"]} />
        {down(rc, 340, 360)}
        <Box x={R} y={362} w={W} h={66} lines={["prompt builder"]} sub={["instructions + top chunks", "(with sources) + question"]} />
        {down(rc, 428, 448)}
        <Box x={R} y={450} w={W} h={40} lines={["LLM"]} tone="warn" />
        {down(rc, 490, 510)}
        <Box x={R} y={512} w={W} h={40} lines={["answer with citations"]} tone="good" />

        {/* Where things go wrong */}
        <Box x={L} y={300} w={W - 14} h={64} lines={["retrieval failure"]} sub={["wrong chunks come back", "measure: recall@k"]} tone="bad" />
        <path d={`M${L + W - 14},318 C200,318 200,268 ${R - 4},268`} className="sys-arrow-bad" markerEnd={m("bad")} />
        <Box x={L} y={430} w={W - 14} h={64} lines={["generation failure"]} sub={["unsupported claims", "measure: faithfulness"]} tone="bad" />
        <line x1={L + W - 14} y1={470} x2={R - 4} y2={470} className="sys-arrow-bad" markerEnd={m("bad")} />
      </svg>
      <figcaption className="muted small sys-caption">
        The left lane runs once, ahead of time; the right lane runs for every question. Red callouts show where each kind of
        failure enters.
      </figcaption>
    </figure>
  );
}
