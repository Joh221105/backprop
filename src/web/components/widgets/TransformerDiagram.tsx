/**
 * Static diagram of a pre-norm transformer block, drawn bottom to top:
 * tokens -> embeddings + positional encoding -> [LayerNorm -> multi-head
 * self-attention -> residual add -> LayerNorm -> feed-forward -> residual add]
 * repeated N times -> final layer -> logits -> softmax over the vocabulary.
 */
import { useId } from "react";
import { Arrowheads, Box } from "./sysParts.tsx";

const CX = 150; // centre of the main column
const BX = 60; // box left edge
const BW = 180; // box width
const RX = 262; // x of the residual (skip) lines

function Add({ y }: { y: number }) {
  return (
    <g>
      <circle cx={CX} cy={y} r={11} className="sys-box-accent" />
      <text x={CX} y={y + 5} textAnchor="middle" className="sys-label-strong">+</text>
    </g>
  );
}

export function TransformerDiagram() {
  const id = "tf" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const arrow = `url(#${id}-plain)`;
  const up = (from: number, to: number) => (
    <line x1={CX} y1={from} x2={CX} y2={to} className="sys-arrow" markerEnd={arrow} />
  );

  return (
    <figure className="widget">
      <svg
        viewBox="0 0 400 605"
        className="sys-svg"
        role="img"
        aria-label="Pre-norm transformer, bottom to top: tokens become embeddings plus positional encoding. Each block applies LayerNorm, multi-head self-attention and a residual add, then LayerNorm, a feed-forward network and a second residual add. The block repeats N times. A final layer produces logits and a softmax over the vocabulary."
      >
        <Arrowheads prefix={id} />
        {/* Output head */}
        <Box x={BX} y={8} w={BW} h={34} lines={["softmax over vocabulary"]} tone="good" />
        {up(70, 44)}
        <Box x={BX} y={70} w={BW} h={46} lines={["final layer → logits"]} sub={["one score per vocabulary word"]} />
        {up(142, 118)}

        {/* One block */}
        <rect x={50} y={142} width={218} height={346} rx={10} className="sys-region" />
        <text x={264} y={480} textAnchor="end" className="sys-sub">block (pre-norm)</text>
        <Add y={170} />
        {up(200, 183)}
        <Box x={BX} y={200} w={BW} h={46} lines={["Feed-forward network"]} sub={["widen 4× → GELU → narrow"]} tone="warn" />
        {up(262, 248)}
        <Box x={BX} y={262} w={BW} h={26} lines={["LayerNorm"]} />
        {up(305, 290)}
        <Add y={316} />
        {up(344, 329)}
        <Box x={BX} y={344} w={BW} h={46} lines={["Multi-head"]} sub={["self-attention"]} tone="accent" />
        {up(406, 392)}
        <Box x={BX} y={406} w={BW} h={26} lines={["LayerNorm"]} />
        <line x1={CX} y1={498} x2={CX} y2={434} className="sys-arrow" markerEnd={arrow} />

        {/* Residual connections */}
        <path d={`M${CX},456 H${RX} V316 H${CX + 13}`} className="sys-arrow" markerEnd={arrow} />
        <path d={`M${CX},297 H${RX} V170 H${CX + 13}`} className="sys-arrow" markerEnd={arrow} />
        <circle cx={CX} cy={456} r={3} className="sys-arrowhead" />
        <circle cx={CX} cy={297} r={3} className="sys-arrowhead" />
        <text x={RX - 4} y={448} textAnchor="end" className="sys-sub">residual</text>

        {/* Repeat bracket */}
        <path d="M44,146 H36 V484 H44" className="sys-arrow" />
        <text x={22} y={320} textAnchor="middle" className="sys-label-strong">×N</text>

        {/* Side notes */}
        <text className="sys-sub">
          <tspan x={274} y={355}>attention mixes</tspan>
          <tspan x={274} y={370}>information across</tspan>
          <tspan x={274} y={385}>positions</tspan>
        </text>
        <text className="sys-sub">
          <tspan x={274} y={212}>FFN works on each</tspan>
          <tspan x={274} y={227}>position separately</tspan>
        </text>
        <text className="sys-sub">
          <tspan x={274} y={160}>add: sub-layer input</tspan>
          <tspan x={274} y={175}>+ sub-layer output</tspan>
        </text>

        {/* Input */}
        <Box x={BX} y={498} w={BW} h={46} lines={["token embeddings"]} sub={["+ positional encoding"]} />
        {up(570, 546)}
        <Box x={BX} y={570} w={BW} h={28} lines={["tokens: the · cat · sat"]} />
      </svg>
      <figcaption className="muted small sys-caption">
        Read from the bottom up. Each block normalizes before each sub-layer (pre-norm) and adds the sub-layer's input back
        through a residual connection.
      </figcaption>
    </figure>
  );
}
