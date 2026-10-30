/**
 * The optional Visual section of a concept page. Formulas render with KaTeX.
 * Diagrams and interactive widgets come from a registry keyed by concept id;
 * the content file's `visual.spec` describes what each should show. Visuals
 * that have not been built render nothing.
 *
 * Widgets are loaded lazily (one small chunk each), so the main bundle stays
 * small and a concept page only loads the visual it shows.
 */
import { type ComponentType, lazy, type LazyExoticComponent, Suspense } from "react";
import type { Visual as VisualSpec } from "../../schema/content.ts";
import { Markdown } from "./Markdown.tsx";

type Loader = () => Promise<{ default: ComponentType }>;

/** Wrap a named export as a lazily loaded component. */
function widget<M extends Record<string, unknown>>(load: () => Promise<M>, name: keyof M): LazyExoticComponent<ComponentType> {
  const loader: Loader = () => load().then((m) => ({ default: m[name] as ComponentType }));
  return lazy(loader);
}

const Cosine = widget(() => import("./widgets/CosineSimilarityWidget.tsx"), "CosineSimilarityWidget");
const Convolution = widget(() => import("./widgets/ConvolutionWidget.tsx"), "ConvolutionWidget");
const Stride = widget(() => import("./widgets/StrideWidget.tsx"), "StrideWidget");
const Padding = widget(() => import("./widgets/PaddingDiagram.tsx"), "PaddingDiagram");
const Pooling = widget(() => import("./widgets/PoolingWidget.tsx"), "PoolingWidget");
const CnnHierarchy = widget(() => import("./widgets/CnnHierarchyDiagram.tsx"), "CnnHierarchyDiagram");
const GradientDescent = widget(() => import("./widgets/GradientDescentWidget.tsx"), "GradientDescentWidget");
const KMeans = widget(() => import("./widgets/KMeansWidget.tsx"), "KMeansWidget");
const LrSchedule = widget(() => import("./widgets/LearningRateScheduleWidget.tsx"), "LearningRateScheduleWidget");
const Overfitting = widget(() => import("./widgets/OverfittingWidget.tsx"), "OverfittingWidget");
const SvmMargin = widget(() => import("./widgets/SvmMarginDiagram.tsx"), "SvmMarginDiagram");
const DecisionTree = widget(() => import("./widgets/DecisionTreeDiagram.tsx"), "DecisionTreeDiagram");
const Threshold = widget(() => import("./widgets/ThresholdWidget.tsx"), "ThresholdWidget");
const RocCurve = widget(() => import("./widgets/RocCurveWidget.tsx"), "RocCurveWidget");
const Attention = widget(() => import("./widgets/AttentionWidget.tsx"), "AttentionWidget");
const Transformer = widget(() => import("./widgets/TransformerDiagram.tsx"), "TransformerDiagram");
const MemoryHierarchy = widget(() => import("./widgets/MemoryHierarchyDiagram.tsx"), "MemoryHierarchyDiagram");
const Gan = widget(() => import("./widgets/GanDiagram.tsx"), "GanDiagram");
const Diffusion = widget(() => import("./widgets/DiffusionWidget.tsx"), "DiffusionWidget");
const Rag = widget(() => import("./widgets/RagDiagram.tsx"), "RagDiagram");
const CapTheorem = widget(() => import("./widgets/CapTheoremWidget.tsx"), "CapTheoremWidget");
const NetworkLayers = widget(() => import("./widgets/NetworkLayersWidget.tsx"), "NetworkLayersWidget");
const Iou = widget(() => import("./widgets/IouWidget.tsx"), "IouWidget");
const Nms = widget(() => import("./widgets/NmsWidget.tsx"), "NmsWidget");
const AnchorBoxes = widget(() => import("./widgets/AnchorBoxesDiagram.tsx"), "AnchorBoxesDiagram");
const UNet = widget(() => import("./widgets/UNetDiagram.tsx"), "UNetDiagram");
const Fpn = widget(() => import("./widgets/FpnDiagram.tsx"), "FpnDiagram");
const Residual = widget(() => import("./widgets/ResidualConnectionWidget.tsx"), "ResidualConnectionWidget");

/** concept id -> visual component */
const WIDGETS: Record<string, LazyExoticComponent<ComponentType>> = {
  "cosine-similarity": Cosine,
  "cnn-convolution": Convolution,
  "image-convolution": Convolution,
  stride: Stride,
  padding: Padding,
  "max-pooling": Pooling,
  "average-pooling": Pooling,
  "cnn-hierarchy": CnnHierarchy,
  "gradient-descent": GradientDescent,
  "learning-rate": GradientDescent,
  "k-means-clustering": KMeans,
  "learning-rate-schedule": LrSchedule,
  overfitting: Overfitting,
  "support-vector-machine": SvmMargin,
  "decision-tree": DecisionTree,
  "decision-threshold": Threshold,
  "precision-metric": Threshold,
  "recall-metric": Threshold,
  "confusion-matrix": Threshold,
  "roc-curve": RocCurve,
  "pr-curve": RocCurve,
  attention: Attention,
  transformer: Transformer,
  "memory-hierarchy": MemoryHierarchy,
  gan: Gan,
  "diffusion-model": Diffusion,
  rag: Rag,
  "cap-theorem": CapTheorem,
  protocol: NetworkLayers,
  iou: Iou,
  "detection-nms": Nms,
  "anchor-boxes": AnchorBoxes,
  unet: UNet,
  "feature-pyramid-network": Fpn,
  "residual-connection": Residual,
};

export function hasVisual(conceptId: string, visual: VisualSpec | undefined): boolean {
  return !!visual && (visual.kind === "formula" || conceptId in WIDGETS);
}

export function Visual({ conceptId, visual }: { conceptId: string; visual: VisualSpec | undefined }) {
  if (!visual) return null;
  if (visual.kind === "formula") {
    const source = visual.spec.includes("$") ? visual.spec : `$$${visual.spec}$$`;
    return <Markdown text={source} noLinks />;
  }
  const Widget = WIDGETS[conceptId];
  if (!Widget) return null;
  return (
    <Suspense fallback={<div className="widget widget-loading muted small">Loading visual…</div>}>
      <Widget />
    </Suspense>
  );
}
