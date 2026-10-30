# Backprop: PRD

Oct 29, 2026 · @John

## Overview

Build Backprop, a local, offline study app that teaches about 550 AI, ML, computer vision and computing concepts to a complete beginner. It combines a textbook, knowledge checks, flashcards and spaced repetition. The curriculum comes from three sets of source notes plus about 250 foundation concepts added to fill gaps (Section: Curriculum map).

**Name.** Backprop: An Interactive Guide to AI, Machine Learning and Computer Vision. In backpropagation, errors flow backward through a network and strengthen the earlier layers. The app works the same way: every review and every "Builds on" link sends the learner back to earlier concepts and makes them stronger. Use "Backprop" as the app's title and window name, and `backprop` as the repo name. The backpropagation concept page (Module 8) should point out the namesake.

**Goals**

- A beginner can read the modules in order and never meet a term before it has been explained. Each new concept arrives through an analogy and is tied to concepts already learned.
- Every concept is tested in at least two ways: a flashcard and a knowledge check.
- Spaced repetition schedules reviews so concepts stick for months, not days.
- The learner can add new terms later without touching code.

**Non-goals (v1)**

- No accounts, cloud sync, or multi-user support.
- No LLM calls at runtime. Free-text answers are self-graded against a rubric.
- No interview-prep framing. The angle is pure understanding: intuition first, then mechanism.
- No mobile app. A responsive layout is enough.

## Decisions already made

| Topic | Decision | Implication |
| --- | --- | --- |
| Platform and stack | Claude Code chooses | Must meet the constraints in Technical constraints. Record the choice and its reasons in the repo README. |
| Free-text grading | Self-graded with a rubric | Show a model answer plus a 3 to 5 point checklist. The learner ticks the points they covered. |
| Content authoring | Claude Code writes the content | The PRD supplies the curriculum, schema, standards and one worked example. Content lives as data files in the repo. |
| Gap filling | Generous | About 250 added concepts, marked `source: added`, mostly beginner foundations. |
| Angle | Pure understanding | Every concept leads with intuition and an analogy, then the mechanism. No interview scripts. |
| Question types | All four | Multiple choice, typed recall, scenario, and explain in your own words. |

## Learner profile and learning approach

The learner is a CS graduate student who treats this material as new. Write for a complete beginner, but never talk down. Assume comfort with basic programming. Assume no linear algebra, calculus, statistics or hardware knowledge.

The app uses four evidence-based learning techniques. Each one maps to a feature:

| Technique | What it means | Where it lives |
| --- | --- | --- |
| Retrieval practice | Pulling an answer from memory teaches more than rereading | Knowledge checks, flashcards, typed recall |
| Spaced repetition | Reviews spread over growing intervals beat cramming | SRS scheduler and daily review queue |
| Interleaving | Mixing related concepts forces you to tell them apart | Review sessions mix modules; distractors come from confusable concepts |
| Elaboration | Explaining why and how builds connected understanding | Explain-in-your-own-words questions, analogies, related-concept links |

Order matters more than anything else for a beginner. The curriculum is ordered so every concept's prerequisites come earlier.

## Learn mode (textbook reader)

Learn mode presents the curriculum as Parts, then Modules, then Lessons. A lesson holds 3 to 8 related concepts and takes about 10 to 15 minutes.

**Concept page.** Each concept renders these parts in order:

1. **Term and aliases.** For example: "Intersection over Union (IoU)".
2. **One-line definition.** At most two sentences, in plain words.
3. **Intuition.** An everyday analogy, the line saying where the analogy breaks down, and a "Builds on" line relating the concept to earlier concepts. See Teaching approach in Content authoring standards.
4. **How it works.** For hard concepts, a Simple explanation shown first, with an expandable In depth explanation below it. Basic concepts get a single explanation of 100 to 250 words, or numbered steps for a process.
5. **Visual.** Optional. A diagram, an interactive widget, or a formula rendered with KaTeX. Include one wherever a picture explains faster than words, such as convolution sliding, U-Net shape, or the memory hierarchy.
6. **Worked example.** A concrete case with real numbers or a real scenario.
7. **Common confusions.** What it is often mixed up with, and the difference.
8. **Connections.** Links to prerequisites, related concepts, and "compare with" concepts.
9. **From your notes.** A collapsible panel showing the learner's original note, plus a correction callout when the note contains an error (Section: Accuracy corrections).
10. **Quick check.** One multiple-choice question, answered inline before moving on.

**Lesson flow.**

- Concepts appear one at a time, with Next and Back buttons and a progress bar.
- Finishing a lesson opens an **end-of-lesson check**: 5 to 8 questions mixing all four types, covering this lesson plus 1 or 2 concepts from earlier lessons (interleaving).
- A score under 80% suggests rereading the missed concepts. It never blocks progress.
- A concept counts as **learned** once its lesson is completed. Learned concepts enter the spaced repetition queue.

**Navigation.**

- A sidebar shows the module tree, with a status per concept: new, learning, review, or mastered.
- The learner can jump to any module. A soft warning appears when unlearned prerequisites exist.
- Every term mentioned inside explanation text links to its own concept page. A hover preview shows its one-line definition.

## Knowledge checks: four question types and grading

All grading runs locally, with no LLM involved. Every question records its result, which feeds the concept's spaced-repetition schedule (Section: Spaced repetition).

| Type | What the learner does | Grading | Maps to SRS rating |
| --- | --- | --- | --- |
| Multiple choice | Picks 1 of 4 options | Automatic. Every option has its own explanation, shown after answering. | Correct on first try: Good. Wrong: Again. |
| Typed recall | Types a term from its definition, or a short definition from its term | Term answers: automatic, using fuzzy matching against the term and its aliases. Definition answers: self-graded against the model answer. | Exact match: Good. Fuzzy match the learner confirms: Hard. Wrong: Again. Self-graded: the learner picks the rating. |
| Scenario | Reads a short situation and picks the best concept or approach | Automatic, plus an explanation of why the other options fit worse | Same as multiple choice |
| Explain in your own words | Writes a 2 to 5 sentence explanation in a text box | Self-graded. The model answer and a 3 to 5 point rubric appear next to the learner's text. The learner ticks each rubric point they covered. | 80% or more of points: Good. 50 to 79%: Hard. Under 50%: Again. The learner can override. |

**Rules for all types**

- The learner commits an answer before any feedback appears.
- Feedback always explains why, never just right or wrong.
- The learner can flag a question as wrong or confusing. Flags are stored locally and listed on a "Flagged content" page, so the content can be fixed later.
- Typed recall uses tolerant matching: case-insensitive, ignoring punctuation and hyphens, with an edit distance of 2 or less for answers over 6 characters. All aliases count as correct. Example: "IoU" and "intersection over union" both pass.
- A rubric point is a specific idea, not a vague one. "Says the skip connection carries high-resolution spatial detail to the decoder" is good. "Mentions skip connections" is too vague.
- Explain questions are authored only for core concepts (`core: true`). Glossary-style terms such as BGR or Trichotomic get none.

## Flashcards

Flashcards come in two modes: **Review**, which follows the SRS schedule, and **Free browse**, a random deck the learner clicks through with no schedule impact unless they choose to rate cards.

**Card kinds** (each concept gets at least 2):

- **Term to meaning.** Front shows the term. Back shows the definition and the analogy.
- **Meaning to term.** Front shows the definition with the term blanked out. Back shows the term.
- **Compare.** For confusable pairs. Front: "Batch norm vs layer norm: what is the difference?" Back: a 2 to 3 line contrast.
- **Cloze.** Optional. A key fact with one word or phrase hidden, such as "U-Net's skip connections \[concatenate\] encoder features with decoder features."

**Free browse controls**

- Filters: module, part, source (your notes or added), status (new, learning, review, mastered, weak), and card kind.
- Shuffle on by default. The learner can flip, go next, or go previous.
- Keyboard: Space flips; Left and Right arrows navigate; 1 to 4 rate the card (Again, Hard, Good, Easy).
- After a flip, "Open concept" jumps to the full concept page.
- Session summary: cards seen, ratings given, and the weakest cards.

**Display.** Large readable type, KaTeX formulas, and an optional small diagram on the back. A smooth flip animation is fine, but it must honor reduced-motion settings.

## Spaced repetition

The app schedules the **concept**, not each card. Every review shows a different prompt for that concept, rotating through its flashcards and questions. This keeps the daily load equal to the number of due concepts, and it stops the learner from memorizing one card's wording instead of the idea. Compare cards are the exception: each confusable pair is its own scheduled item.

**Algorithm.** Use FSRS through a maintained open-source implementation, such as `ts-fsrs` or `py-fsrs`, depending on the stack. SM-2 is an acceptable fallback if FSRS integration is blocked. Put the scheduler behind a small interface, `schedule(item, rating, now) -> nextState`, so it can be swapped and unit-tested.

**Ratings.** Again, Hard, Good, Easy. Question types map to ratings as described in Knowledge checks. The learner can always override the suggested rating before it is saved.

**Item states.** New, then Learning, then Review. A failed review moves the item to Relearning. Mastered is a display label only, for items whose interval is 21 days or more. It does not change scheduling.

**Entry into the queue.** A concept becomes schedulable when its lesson is completed, or when the learner taps "Add to reviews" in free browse. Concepts first rated in a lesson's quick check or end-of-lesson check get that rating as their first review.

**Daily review session**

- Default caps: 15 new concepts per day and 200 reviews per day. Both are configurable.
- Order: overdue items first, then due items, interleaved across modules. Never show two concepts from the same lesson back to back when avoidable.
- Prompt rotation per review: choose the least recently used prompt type for that concept. Weight toward typed recall and explain questions once the item's interval passes 7 days, because harder retrieval suits stronger memories.
- "Weak" concepts are those with 3 or more lapses. They get a badge and appear in a filterable list.

**Target retention.** Default 0.9, configurable from 0.8 to 0.95.

## Dashboard, glossary search, add-a-term

**Dashboard (home screen)**

- Primary action: "Start reviews (N due)". Secondary action: "Continue: Module X, Lesson Y".
- A curriculum map showing each module's completion as a progress ring, colored by status.
- Stats: concepts learned out of total, mastered count, 30-day retention rate, and a review heatmap for the last 90 days.
- A short list of the 5 weakest concepts, with links.

**Glossary search**

- Instant search across terms, aliases and definitions, tolerant of typos.
- A results row shows the term, its one-line definition, module, status and source.
- An A to Z index view with the same filters as free browse.

**Add a term (no code needed)**

The learner keeps finding new terms, so adding one must be fast.

- Required fields: term and definition. Optional: aliases, module, analogy, notes, related terms (with autocomplete).
- On save, the app creates a concept marked `source: user-added`, plus two flashcards (term to meaning, meaning to term). The concept enters the review queue immediately.
- User-added concepts live in the user data store, not the content files, so content updates never overwrite them.
- A "Needs authoring" list shows user-added concepts without full content. A later Claude Code session can promote them into proper content files, with lessons and questions.

**Settings and data**

- Daily caps, target retention, theme (light, dark, system), and font size.
- Export all progress and user-added concepts as one JSON file. Import restores it.
- "Reset progress" requires typing a confirmation word.

## Content data model

Content and progress are stored separately. **Content** is read-only data files in the repo (`content/`), one file per module, validated by a schema. **Progress** is the user's database: SRS state, answers, flags, user-added concepts and settings. Updating content must never wipe progress. Every reference uses stable string ids.

**Entities**

| Entity | Key fields |
| --- | --- |
| Part | id, title, order |
| Module | id, partId, title, order, summary |
| Lesson | id, moduleId, title, order, conceptIds\[\] |
| Concept | id, term, aliases\[\], lessonId, source (`notes` / `added`), core (bool), prerequisites\[\], related\[\], compareWith\[\], definition, difficulty (basic or hard), analogy, analogyLimit, bridges\[\] ({conceptId, relation, sentence}), simpleExplanation, deepExplanation (required when hard; markdown + KaTeX), example, confusions, visual?, notesOriginal?, notesCorrection? |
| Flashcard | id, conceptId (or pairIds\[\] for compare cards), kind (`term_to_meaning` / `meaning_to_term` / `compare` / `cloze`), front, back |
| Question | id, conceptIds\[\], type (`mcq` / `recall_term` / `recall_definition` / `scenario` / `explain`), prompt, options\[\] with per-option explanation, correctIndex, acceptedAnswers\[\], modelAnswer, rubric\[\] |
| ReviewItem (progress) | itemId (a concept id or a compare-pair id), fsrsState, due, lastReviewed, lapses, promptHistory\[\] |
| Attempt (progress) | id, questionOrCardId, conceptId, timestamp, response, autoResult, ratingGiven |
| UserConcept (progress) | same shape as Concept, with source `user-added` |

**Worked example (one complete concept)**

```json
{
  "id": "cosine-similarity",
  "term": "Cosine similarity",
  "aliases": ["cosine sim"],
  "lessonId": "math-vectors-2",
  "source": "notes",
  "core": true,
  "difficulty": "basic",
  "prerequisites": ["vector", "dot-product"],
  "related": ["embedding", "dense-search", "attention"],
  "compareWith": ["euclidean-distance"],
  "bridges": [
    { "conceptId": "dot-product", "relation": "extends", "sentence": "Cosine similarity is the dot product you just learned, divided by both lengths so that only direction counts." },
    { "conceptId": "euclidean-distance", "relation": "contrasts", "sentence": "Euclidean distance asks how far apart two points are; cosine similarity asks whether they point the same way." }
  ],
  "definition": "A score from -1 to 1 for how closely two vectors point in the same direction, ignoring their length.",
  "analogy": "Two people pointing at the same star agree, whether one is pointing with a short finger or a long stick.",
  "analogyLimit": "Pointing is 2D or 3D; embeddings have hundreds of dimensions, but the angle idea still holds.",
  "simpleExplanation": null,
  "deepExplanation": "Take the dot product of the two vectors and divide by the product of their lengths... 1 means same direction, 0 means unrelated (perpendicular), -1 means opposite. It is the standard way to compare embeddings, because direction carries meaning and length often reflects things like text length.",
  "example": "Embeddings for 'dog' and 'puppy' might score 0.86; 'dog' and 'invoice' might score 0.05 (illustrative numbers).",
  "confusions": "Not a distance. Higher means more similar. Euclidean distance is the opposite, and it is sensitive to length.",
  "visual": { "kind": "interactive", "spec": "Two draggable 2D arrows; show the angle and the live cosine value." },
  "notesOriginal": "measures how similar 2 vectors are to each other based on the angle between them rather than magnitude/length...",
  "notesCorrection": null
}
```

For a basic concept, `deepExplanation` holds the single explanation and `simpleExplanation` is null. For a hard concept, both are filled. For example, attention's simple layer reads: "Each word looks at every other word and decides how much each one matters for understanding it, like highlighting the key words in a sentence before answering a question about it." Its in-depth layer then covers queries, keys, values, dot-product scores, softmax and scaling, each bridged back to dot products and softmax from earlier modules.

The same concept carries at least: 2 flashcards, 1 MCQ, 1 typed recall, 1 scenario ("You want to find documents with similar meaning to a query embedding; which measure?"), and 1 explain question with a rubric such as: angle not length; range -1 to 1; why it suits embeddings.

## Content authoring standards for Claude Code

The content is the product. Treat writing it with the same rigor as code.

**Teaching approach: analogies, connections, two layers**

This is the most important rule set in the PRD. Every concept is taught through an analogy, tied explicitly to what the learner already knows, and, when it is hard, explained twice: simply first, then in depth.

1. **Analogy for every concept.** The analogy must map the mechanism, not just the mood. For "cache", "a small fridge next to the stove" works because it is close, small and fast. After the analogy, add one line that says where it breaks down (`analogyLimit`), so the analogy never becomes a misconception.
2. **Recurring anchor analogies.** Define about 10 running metaphors in `content/analogies.json` and extend them across modules instead of inventing a new image each time. Examples: a restaurant kitchen for computing and serving (memory hierarchy as hand, counter, fridge and warehouse; message queue as order tickets; inference vs serving as cooking vs running the restaurant); a hiker descending a foggy hill for gradient descent, learning rate and optimizers; a stencil or flashlight sliding over a page for convolution and kernels.
3. **Bridges to earlier concepts.** Every concept with prerequisites opens with a "Builds on" line naming 1 to 3 earlier concepts and saying exactly how the new one relates: extends, fixes a flaw in, is a special case of, or contrasts with. Examples:
   - BM25 is TF-IDF with a cap on repetition.
   - Layer norm is batch norm turned sideways: same math, averaged across one example's features instead of across the batch.
   - A CNN kernel is the Sobel filter from Module 14, except the network learns the numbers instead of a person choosing them.
   - GRPO is PPO without the critic: the group's average score replaces the critic's prediction.
   - Attention scores are dot products, the same operation behind cosine similarity in Module 1.
4. **Two layers for hard concepts.** Concepts marked `difficulty: hard` get a **Simple explanation** (3 to 5 sentences, no math, only words already taught) shown first, and an expandable **In depth** explanation (150 to 400 words: mechanism, math with every symbol explained, edge cases). Basic concepts get one explanation of 100 to 250 words.
5. **Which concepts are hard.** Roughly 30 to 40% of the total. At minimum: gradient descent, backpropagation, chain rule, MLE, KL divergence, Bayesian inference, information entropy, kernel trick, SVM, Gaussian process, convolution, receptive field, batch vs layer norm, residual connections, attention, transformers, positional encoding, Flash Attention, MoE, contrastive learning, LoRA, mixed precision, homography, epipolar geometry, RANSAC, FPN, PSPNet, focal loss, mAP, NeRF, Gaussian splatting, SLAM, actor-critic, TD learning, PPO, GRPO, VAE, GAN, diffusion, score function, CAP theorem, race conditions and deadlocks.
6. **Tests follow the layers.** The quick check tests the simple layer. End-of-lesson checks and explain questions test the in-depth layer. At least one question per lesson tests a bridge, such as "How does LinkNet's merge step differ from U-Net's, and what does that trade off?"

**Voice and level**

- Write for a smart beginner. Define every technical word on first use, or link it to a concept that comes earlier.
- Lead with intuition, then mechanism, then detail. Keep sentences short.
- Every concept gets one concrete analogy. Never use an analogy that is technically misleading.
- Explain why a technique exists: the problem it solves and what came before it. Example: "BM25 fixes TF-IDF's linear growth with repetition."

**Accuracy**

- The source notes are a **term inventory and a voice reference, not ground truth**. Apply every fix in Accuracy corrections. If you find another error, fix it and set `notesCorrection`.
- Use formulas only where they aid understanding, such as IoU, Dice, cosine similarity, softmax, precision and recall. Always explain every symbol in words.
- Do not invent statistics or benchmark numbers. Illustrative numbers must be clearly labeled as made up.

**Minimum content per concept**

| Concept kind | Flashcards | MCQ | Typed recall | Scenario | Explain |
| --- | --- | --- | --- | --- | --- |
| Core (about 60%) | 2+ | 2 | 1 | 1 where a choice exists | 1 |
| Glossary (about 40%) | 2 | 1 | 1 | 0 | 0 |

Also author: a compare card for every pair in Term collisions, and for every `compareWith` link.

**Writing good questions**

- MCQ distractors come from confusable concepts, such as LinkNet vs U-Net or BLEU vs ROUGE. No joke or obviously wrong options. No "all of the above".
- Scenarios describe a real situation in 1 to 3 sentences. Example: "Your detector draws five overlapping boxes on one car. Which step fixes this?"
- Questions test understanding, not wording memorized from the definition.
- Every option explanation says why that option is right or wrong for this specific case.

**Visuals.** Required for at least the concepts in this list: convolution, stride, padding, pooling, CNN feature hierarchy, U-Net, FPN, residual connection, attention, transformer block, memory hierarchy, IoU, NMS, anchor boxes, precision and recall, ROC curve, gradient descent, overfitting, k-means, SVM margin, decision tree, LR schedules (one chart showing all of them), GAN loop, diffusion forward and reverse process, RAG pipeline, CAP theorem, and the OSI-style network layers. Prefer interactive widgets for gradient descent, convolution, IoU, k-means, LR schedules and cosine similarity.

**Validation.** Ship a `validate-content` script that runs in CI and before each build. It must check:

- Every file passes the schema.
- Every referenced id exists. Prerequisites form no cycles.
- Every prerequisite appears earlier in curriculum order than the concept that needs it.
- Each concept meets its minimum content counts. Every hard concept has both explanation layers. Every concept with prerequisites has at least one bridge, and every bridge points to an earlier concept.
- Each MCQ has exactly one correct option, and option text is unique.
- No two concepts share a term or alias, except declared collisions, which must use different ids and carry a disambiguation note.

## Curriculum map

The curriculum has 7 parts and 33 modules, with about 300 concepts from the source notes and about 250 added ones. Parts 1 to 5 form the main path in order. Part 6 (computing foundations) is an independent track the learner can study at any time. It must be finished before Part 7 (ML systems), which builds on both.

Claude Code splits each module into lessons of 3 to 8 concepts, keeping the order below where it reflects prerequisites. "From your notes" covers all three source files: `tech_and_ml_notes.md`, `computer_vision_glossary.md`, and the extra-terms list. Grouped glossary entries (for example "Color spaces") become one concept per item (RGB, BGR, HSV and so on).

### Part 1: Math toolkit

| Module | From your notes | Added |
| --- | --- | --- |
| 1. Vectors and matrices | Tensor, Dimensions (dims), Projection, Cosine similarity, Bivariate | Scalar, Vector, Matrix, Dot product, Matrix multiplication, Linear transformation, Vector length (norm), Euclidean distance, Weight matrix |
| 2. Calculus for learning | (none) | Function, Derivative, Partial derivative, Gradient, Chain rule, Local vs global minimum, Convex function |
| 3. Probability and statistics | Gaussian curve (normal distribution), Bayesian inference, Maximum likelihood estimation, KL divergence, Monte Carlo estimation, Phi coefficient | Random variable, Probability distribution, Mean, Variance, Standard deviation, Conditional probability, Bayes' rule, Prior and posterior, Likelihood, Correlation, Logarithm and log scale, Information entropy, Outlier |

### Part 2: Machine learning foundations

| Module | From your notes | Added |
| --- | --- | --- |
| 4. What is machine learning | Inference, Data slice, Artifacts, Inductive bias, Dimension invariant, Feature space | Model, Parameters (weights and biases), Hyperparameter, Feature, Label, Dataset, Training, Supervised learning, Unsupervised learning, Self-supervised learning, Reinforcement learning (preview), Classification vs regression, Train/validation/test split, Generalization, Overfitting, Underfitting, Bias-variance tradeoff, Data leakage, Class imbalance, Curse of dimensionality, Permutation invariance |
| 5. How models learn | Batch, Optimizer, Cross-entropy, Annealing, Simulated annealing, Relaxation algorithms | Loss function, Mean squared error, Gradient descent, Learning rate, Epoch, Mini-batch, Stochastic gradient descent, Convergence, Regularization (L1 and L2), Weight decay, Early stopping, Cross-validation |
| 6. Classical ML models | Support vector machine (SVM), Random forest, XGBoost, Ensemble learning, Generalized additive model (GAM), K-means clustering, Gaussian process, Kernel (covariance) | Linear regression, Logistic regression, Decision tree, Bagging, Boosting, K-nearest neighbors, Kernel trick, Spline, Centroid, Inertia, Principal component analysis (PCA), Hyperparameter search |
| 7. Measuring performance | ROC-AUC, Precision, Recall, BLEU, ROUGE, BERTScore, Trichotomic | Confusion matrix, True and false positives and negatives, Accuracy, F1 score, Decision threshold, ROC curve, Precision-recall curve (PR-AUC), Calibration, Baseline, Benchmark |

### Part 3: Deep learning

| Module | From your notes | Added |
| --- | --- | --- |
| 8. Neural networks | Activation value, Logits, Vanishing gradient, Xavier/Glorot init, Kaiming/He init, Batch normalization, Layer normalization, Residual (skip) connection, ResNet, Bottleneck layer | Neuron (perceptron), Layer (input, hidden, output), Multilayer perceptron, Activation function, ReLU, Sigmoid and tanh, GELU, Softmax, Forward pass, Backpropagation, Exploding gradient, Weight initialization, Dropout, Deep learning |
| 9. Training deep networks | Adam/AdamW, Learning rate warm-up, Decay phase, Cosine decay (annealing), Linear decay, Inverse square root decay, Gradient clipping, Gradient accumulation, Mixed precision training, Precision (FP32, FP16, BF16, INT8), Transfer learning (feature extraction), Fine-tuning, LoRA, Distributed Data Parallel (DDP) | Momentum, Learning rate schedule, Checkpoint, Data augmentation, Training and validation curves, Frozen layers, Pretraining, Foundation model, Model parallelism |
| 10. Representations | Latent space, Embedding space, Latent dynamics, Contrastive loss | Embedding, Encoder, Decoder, Autoencoder, Representation learning, Contrastive learning, Dimensionality reduction for visualization (t-SNE, UMAP) |
| 11. Sequences and transformers | Recurrent neural network (RNN), LSTM, GRU, Multi-head attention, Positional encoding, Flash Attention, Mixture of Experts (MoE), Dense MoE, Sparse MoE, BPE tokenization, Temperature sampling, Context rot, Salient tokens | Sequence data, Token, Tokenization, Vocabulary, Attention, Self-attention, Query, key and value, Transformer, Encoder-only vs decoder-only models, Causal masking, Top-k and top-p sampling, Context window, MoE router |
| 12. Graphs and continuous time | Graph neural network (GNN), Message passing, Node classification, Edge prediction, Graph classification, Neural ODE (NODE) | Graph, Node, Edge, Adjacency, Ordinary differential equation, Time series, Irregular sampling |

### Part 4: Computer vision

| Module | From your notes | Added |
| --- | --- | --- |
| 13. Digital images | Pixel, Resolution, Aspect ratio, Channels, RGB, BGR, Grayscale, HSV/HSL, CMYK, Bit depth, Histogram, Histogram equalization, Image compression | Image as an array (height x width x channels), Pixel value normalization, Lossy vs lossless formats (JPEG, PNG) |
| 14. Classical image processing | Spatial filtering and convolution, Kernel (mask), Box blur, Gaussian blur, Median blur, Bilateral filter, Image gradient, Sobel/Scharr, Laplacian, Canny edge detector, Dilation, Erosion, Opening, Closing, Binary thresholding, Otsu's thresholding, Adaptive thresholding | Image noise, Salt-and-pepper noise, Hysteresis thresholding, Structuring element, OpenCV |
| 15. Classical features and geometry | Corners, blobs and keypoints, Harris corner detector, SIFT, SURF, FAST, ORB, HOG, Affine transformation, Homography, Epipolar geometry, RANSAC | Feature descriptor, Feature matching, Scale and rotation invariance, Pinhole camera model, Camera intrinsics and extrinsics, Camera calibration, Image stitching |
| 16. Convolutional neural networks | Convolutional layer, Convolution (in CNNs), Kernel (filter), Feature map, Stride, Padding (valid and same), CNN layer hierarchy, Max pooling, Average and global average pooling, Translation invariance, Receptive field, Dilated (atrous) convolution, Transposed convolution, Depthwise separable convolution, Vision Transformer (ViT) | Weight sharing, Translation equivariance, Flatten, Classification head, Backbone, ImageNet, Upsampling, Image classification |
| 17. Object detection | Object detection, Bounding box, Bounding box formats, Anchor boxes, Anchor-free detectors, Two-stage vs one-stage detectors, Faster R-CNN, YOLO, SSD (Single Shot Detector), RetinaNet, Focal loss, Intersection over Union (IoU), Non-maximum suppression (NMS), Mean average precision (mAP), Feature Pyramid Network (FPN) | Confidence score, Region proposal, Detection head, Ground truth, Localization loss |
| 18. Segmentation and dense prediction | Semantic segmentation, Instance segmentation, Panoptic segmentation, U-Net, Encoder-decoder skip connections, LinkNet, PSPNet, Pyramid pooling module, 1x1 convolution, Pose estimation, Depth estimation, Optical flow, Mean IoU (mIoU), Dice coefficient | Mask, Mask R-CNN, Keypoint (pose), Promptable segmentation models |
| 19. 3D vision, sensing and robotics | Point cloud, Voxel, LiDAR, Mechanical vs solid-state LiDAR, Time of flight, Radar, Odometry, Wheel odometry, Dead reckoning, SLAM, Structure from Motion (SfM), Photogrammetry, NeRF, 3D Gaussian splatting, Azimuth, NVIDIA Replicator, Isaac Lab | Stereo vision, Depth camera, Drift, Inertial measurement unit (IMU), 6-DoF pose, Synthetic data, Sim-to-real gap, Sensor fusion |
| 20. Video and vision-language | Frame rate (FPS), Bit rate, Frame cap, Screen tearing, Frame stuttering, Video encoding and decoding, CLIP, Vision-language model (VLM), Vision-language-action model (VLA) | Codec, Zero-shot classification, Image captioning, Visual question answering, Multimodal model |

### Part 5: Language, agents and generative AI

| Module | From your notes | Added |
| --- | --- | --- |
| 21. Large language models | Large language model (LLM), Natural language processing (NLP), In-context learning, Chain of thought (CoT), Computational trace, Perplexity, Function calling, ReAct, Agentic cluster, LLM as judge | Language model pretraining, Next-token prediction, Instruction tuning, Prompt and system prompt, Zero-shot and few-shot prompting, Hallucination, AI agent, Tool use |
| 22. Retrieval and RAG | Retrieval-augmented generation (RAG), Chunking strategy (fixed-size, overlap, sentence-boundary, semantic, hierarchical), Vector database, Dense search, Sparse search, TF-IDF, BM25, Hybrid search, Reranker, RAGAS | Corpus, Index, Approximate nearest neighbor search, Bi-encoder, Cross-encoder, Reciprocal rank fusion, Top-k retrieval, Recall@k, Faithfulness (groundedness) |
| 23. Reinforcement learning | Policy, Deterministic policy, Stochastic policy, Decision space, Value-based methods, Policy-based methods, Actor-critic methods, Temporal difference (TD) learning, Proximal Policy Optimization (PPO), Group Relative Policy Optimization (GRPO), Offline RL, Entropy (of a policy), Entropy collapse, World model, RLHF, RLVR | Agent, Environment, State, Action, Reward, Return, Episode, Exploration vs exploitation, Value function, Q-value, Credit assignment, Reward model, Advantage, Reward hacking |
| 24. Generative models | Variational autoencoder (VAE), GAN, Nash equilibrium, Diffusion model, DDPM, Score function, Score-based generative model (SGM), Energy-based model (EBM), Classifier-free guidance (CFG), Image inpainting, Super-resolution, Frechet Inception Distance (FID) | Generative vs discriminative models, Latent diffusion, Noise schedule, Sampling steps, Text-to-image, Mode collapse |
| 25. Trustworthy and collaborative learning | Federated learning (FL), Personalized FL, Concept bottleneck model (CBM), Concept embedding model (CEM) | Interpretability, Saliency map, Differential privacy, Dataset bias and fairness, Uncertainty estimation |

### Part 6: Computing foundations (independent track)

| Module | From your notes | Added |
| --- | --- | --- |
| 26. Inside a computer | Processor, Core, CPU, GPU, TPU, ASIC, DSP, Clock speed, Register, ALU/FPU, Control unit, Memory hierarchy, Cache, L1/L2/L3 cache, Cache hit, RAM, DRAM, SRAM, VRAM, HBM, Through-silicon via (TSV), Memory wall, SSD (Solid State Drive), Motherboard, Graphics card, PCIe slot, DIMM slot, Bus, FLOP and FLOPS (TFLOPS), CUDA, CUDA cores and Tensor cores, Linux and Ubuntu | Bit and byte, Binary, Floating-point number, Instruction, Operating system, Driver, Memory vs storage, Cache miss |
| 27. Programs at runtime | Process, Thread, Concurrency, Parallelism, Race condition, Deadlock, Stack, Heap, Memory leak, Buffer, Buffer overflow, Return address | Lock (mutex), Asynchronous code, Pointer, Garbage collection, Compiler vs interpreter |
| 28. Networks and the internet | Radio frequency trade-offs, Cell towers, Router, Modem, ISP, Wi-Fi, 4G/LTE, 5G and mmWave, Satellite SOS, Internet calls vs carrier calls, IP address, Public vs private IP, Static vs dynamic IP, Ethernet, Hub, Switch, MAC address, Switching capacity, Protocol, Internet Protocol (IP), TCP, HTTP, REST, gRPC, TLS, FIPS, Bandwidth, Throughput, Latency, Gb vs GB, Link aggregation, Wi-Fi HaLow, LoRa, Wireless trilemma, Gain, dBi, dBd, Fleet, GIS | Packet, DNS, UDP, Port, NAT, Client and server, API, JSON, Decibel, Frequency and wavelength |
| 29. Software engineering practices | SDK, Abstraction layer, Semantic layer, Test-driven development (TDD), CI/CD, Backlog, Flask vs FastAPI | Version control (Git), Pull request, Unit test, Integration test, Dependency, Virtual environment, Data validation (Pydantic), Logging |

### Part 7: ML systems and MLOps

| Module | From your notes | Added |
| --- | --- | --- |
| 30. Hardware for ML | ML hardware priorities (VRAM capacity, then memory bandwidth, then FLOPS), Memory bandwidth, Video encode/decode engines | Compute-bound vs memory-bound, Arithmetic intensity, GPU utilization, GPU interconnect (NVLink), Tensor and pipeline parallelism |
| 31. Distributed systems | Distributed system, Network partition, CAP theorem, Consistency, Availability, Partition tolerance, Load balancing, Message queue, Sharding, Hotspot, Containers, Kubernetes, Cold start (system) | Horizontal vs vertical scaling, Replication, Eventual consistency, Idempotency, Docker |
| 32. Serving and deploying models | Inference vs serving, Serving throughput, Tokens per second, Batching, Cold start (ML), Model registry, MLflow, ONNX, NVIDIA Triton Inference Server, Shadow deployment, Quantization, Distillation, Pruning, On-device ML (ODML), Feature store (online and offline) | Dynamic batching, Model compilation (TensorRT), KV cache, Canary deployment, A/B testing, Rollback, Tail latency (p95, p99), SLOs |
| 33. Monitoring and the ML lifecycle | Model and data drift, OpenTelemetry, OTLP, Telemetry (traces, metrics, logs) | Experiment tracking, Reproducibility, Data versioning, Concept drift vs data drift, Training-serving skew, Feedback loops, Retraining triggers, Observability |

## Accuracy corrections to source notes

The source notes contain 23 statements that are wrong or misleading. Each correction below must appear in the concept's `notesCorrection` field, shown as a callout in the "From your notes" panel. Teaching the corrected version is itself a learning moment, so keep the tone matter-of-fact.

| Concept | What the note says | Correct version |
| --- | --- | --- |
| Static vs dynamic IP | Static IP is free, harder to hack, and can't host; dynamic is good for hosting | The pros and cons are swapped. Static IPs suit hosting and remote access, usually cost extra, and are a fixed target. Dynamic IPs are the free default and change over time, which makes hosting awkward. |
| Antenna gain (dBi) | 5 dBi means 5 times stronger than isotropic | Decibels are logarithmic: +3 dB is about 2x power and +10 dB is 10x. 5 dBi is about 3.2x in the best direction. Gain redistributes energy; it never creates it. |
| 5G | 5G means higher-frequency mmWave with short range | 5G also runs on low and mid bands with good range. Only the mmWave part has very short range and poor penetration. |
| U-Net skip connections | Pass the original high-resolution image to the decoder | They pass the encoder's feature maps at each matching resolution level, not the raw image. The decoder concatenates them with its upsampled features. |
| FPN | A U-Net adapted for objects of different sizes | Similar shape, but FPN merges levels by addition (after a 1x1 convolution) rather than concatenation, and it makes predictions at every level. |
| PSPNet | Pools at 4 grid sizes, then 1x1 convolutions | Missing the last step: the pooled maps are upsampled and concatenated with the original feature map, so local detail and global context are combined. |
| Convolution in CNNs | The kernel is rotated 180 degrees, then slid | True mathematical convolution flips the kernel. CNN layers actually compute cross-correlation, with no flip. Because weights are learned, the difference does not matter. |
| Translation invariance | Lets us slide the kernel while keeping its weights | Reusing one kernel everywhere is weight sharing. It makes convolution translation equivariant (a shifted input gives a shifted feature map). Invariance comes mainly from pooling. |
| Instance segmentation | Separates objects by class | It separates each individual object, giving every car its own mask even though all cars share a class. |
| CLIP | Turns text into vectors for image generators, and turns images into text | CLIP embeds images and text into one shared space and scores how well they match. It cannot write text. It "captions" only by ranking candidate captions. Some image generators use its text encoder. |
| SVM | Draws a line of best fit with maximum margin | A line of best fit is regression. An SVM finds the decision boundary that leaves the widest margin between classes. The kernel trick lets that boundary curve. |
| Contrastive loss | Part of supervised learning | Mostly used in self-supervised learning, or on naturally paired data such as CLIP's image-caption pairs, with no manual labels. |
| VAE | Similar to U-Net | Shares the encoder-decoder shape, but has no skip connections (they would let information bypass the bottleneck). It encodes each input as a distribution (mean and variance), then samples from it. |
| GAN training | Stops at Nash equilibrium | Equilibrium is the theoretical ideal. Real GAN training is unstable, can suffer mode collapse, and is stopped using sample-quality metrics such as FID. |
| Diffusion model examples | DDPM, Sora, Flux, DALL-E | DDPM is a method. Sora, Flux and DALL-E 2 and 3 are products built on diffusion-family methods. The original DALL-E was not a diffusion model. |
| ROC-AUC | Robust against imbalanced datasets | It ignores the class ratio, which can make it look optimistic when positives are rare. PR-AUC is usually more informative there. |
| Function calling | The LLM outputs a JSON with its reasoning | The model outputs the function name and its arguments as structured JSON. The app runs the function and returns the result. |
| FLOPS | "1 FLOPS = how many an execution unit reads 2 numbers..." | A FLOP is one floating-point operation. FLOPS is operations per second. A fused multiply-add usually counts as 2 FLOPs. |
| Sharding | Splitting a dataset to train models too big for one machine | Two ideas are mixed. Data sharding splits the dataset across workers (as in DDP). A model too big for one GPU needs model parallelism or parameter sharding. |
| PCIe slot | Wired indirectly into the CPU | The main x16 graphics slot is usually wired directly to the CPU. Other slots often go through the chipset. |
| HBM | Data moves up and down instantaneously | Very fast, not instantaneous. The gain comes from a very wide interface (thousands of bits) and the short distance to the GPU. |
| Batch norm and ResNet | Before ResNets, people used batch norm | Both appeared in 2015, and ResNet uses batch norm inside its blocks. They are complementary, not one replacing the other. |
| Dimension invariant | Not affected by input size or ordering | Two separate ideas. Size invariance means any input length works. Permutation invariance means order does not matter. Teach them separately. |

**Notes that are incomplete rather than wrong.** Expand these in the explanation without a correction callout. RLHF: after the reward model, the policy is trained against it with RL (often PPO), with a penalty for drifting too far from the original model. GRPO: each answer's advantage is its score minus the group average, divided by the group's spread. Cosine decay: the note about feeding refined data at low learning rates describes a separate data-curriculum practice, not cosine decay itself. TLS: the padlock means the connection is encrypted and the server's identity was verified. It does not mean the site is trustworthy.

**Examples worth reusing.** The chess example for actor-critic, the anchor-box example of a person standing in front of a car, the fish restaurant analogy for inference vs serving, and the mole-on-a-face example for residual connections. These are good analogies. Keep them.

## Term collisions to disambiguate

The same word means different things across fields. Each meaning gets its own concept id, a disambiguation note on every page, and a compare flashcard. Search results must show all meanings, each labeled by field.

| Word | Meanings (each its own concept) |
| --- | --- |
| Kernel | CNN filter; image-processing mask; GP covariance function; SVM kernel trick; operating-system kernel; GPU (CUDA) kernel, a function launched on the GPU |
| Precision | Evaluation metric (TP over predicted positives); numeric format (FP32, FP16, INT8) |
| SSD | Solid State Drive; Single Shot Detector |
| LoRA vs LoRa | Low-Rank Adaptation for fine-tuning; Long Range radio |
| Convolution | Hand-designed image filter (blur, Sobel); learned CNN layer |
| NMS | Box suppression in object detection; thinning step inside the Canny edge detector |
| Entropy | Information entropy (uncertainty of a distribution); policy entropy in RL (the same math applied to action choices) |
| Bottleneck | Narrow middle of an encoder-decoder; ResNet bottleneck block; system performance bottleneck |
| Gradient | Calculus gradient used in training; image gradient (intensity change between pixels) |
| Cold start | System cold start (loading the model); ML cold start (no data on a new user or item) |
| Sharding | Data sharding for training; database sharding; parameter sharding |
| Annealing | Learning-rate annealing; simulated annealing (an optimization search) |
| Node | Graph node; server node in a cluster; neuron (informal) |
| Feature | Input column in classical ML; feature map in CNNs; product feature (avoid) |
| Latent space vs embedding space vs feature space | Learned compressed space; learned space for comparing items; human-chosen axes |
| Batch norm vs layer norm | Normalize per feature across the batch; normalize per example across its features |
| Bandwidth vs throughput vs latency | Maximum rate; actual rate; delay of one operation |
| Inference vs serving | Running the model once; the whole product system around it |
| Concurrency vs parallelism | Interleaving tasks over time; running tasks at the same instant |
| Process vs thread | Separate memory; shared memory inside a process |

## Technical constraints and non-functional requirements

Claude Code picks the stack, but it must satisfy every constraint below. Document the choice in the README in five lines or fewer.

**Must**

- Run locally with one command, such as `npm run dev` or `make run`. Work fully offline after install.
- Keep content (versioned files in `content/`) separate from progress (a local database such as SQLite, or a JSON file). Content updates must never touch progress.
- Render markdown, KaTeX math, and diagrams. Interactive widgets must be possible: small components embedded in a concept page.
- Run on macOS. Windows and Linux are nice to have.
- Put the SRS scheduler, answer matching and content validator behind pure functions, with unit tests.
- Back up progress automatically: a daily snapshot that keeps the last 7.

**Should**

- Load any concept page in under 200 ms. Search returns in under 100 ms across all concepts.
- Make every core action keyboard-operable. Meet WCAG AA contrast in light and dark themes.
- Stay readable from 360 px wide (phone browser) up to desktop.
- Include a seed script that loads content and creates an empty progress store.

**Must not**

- Make network calls at runtime: no analytics, telemetry or CDN fonts.
- Hardcode content inside UI components.

## Build phases and acceptance criteria

Build a thin working slice first, then all features, then the content in batches. Content is most of the work, about 550 concepts, so the app must be usable while content is still arriving.

1. **Foundation.** Choose the stack. Define the content schema and the progress store. Build the `validate-content` script and the SRS scheduler module, both with unit tests.
   - Gate: scheduler tests pass for all four ratings and the relearning path. The validator rejects a deliberately broken sample file.
2. **Vertical slice.** Write full content for Module 1 (Vectors and matrices) and Module 13 (Digital images). Build Learn mode, MCQ checks, both flashcard modes, the daily review session, and a basic dashboard.
   - Gate: the learner completes a lesson, sees its concepts due the next day, reviews them, and sees the intervals grow.
3. **Full feature set.** Add typed recall, scenario and explain questions with rubric self-grading. Add glossary search, add-a-term, settings, export and import, auto-backup, and the flagged-content page.
   - Gate: every item in the checklist below passes, except full content coverage.
4. **Content in batches.** Author one Part per batch, in curriculum order (Part 6 can go at any point before Part 7). Run the validator after every batch, and deliver a short batch report listing concept counts and any notes corrections applied.
   - Gate per batch: validator green. The learner spot-checks about 10% of concepts before the next batch starts.
5. **Visuals and polish.** Build the required visuals and interactive widgets, plus the stats heatmap, the weak-concepts list and accessibility fixes.

**Acceptance checklist**

- [ ] One command starts the app offline, with seeded content.
- [ ] Every concept in the curriculum map exists, with its required minimum content, and the validator passes.
- [ ] All 23 notes corrections appear as callouts on their concepts.
- [ ] Every term collision has separate concepts and a compare card.
- [ ] No concept page uses a term that is introduced later in the curriculum without linking to it.
- [ ] Quick checks, end-of-lesson checks and all four question types work, and each feeds the SRS.
- [ ] Review sessions rotate prompt types per concept and interleave modules.
- [ ] Free-browse flashcards shuffle, filter, flip, and work fully from the keyboard.
- [ ] Add-a-term creates a reviewable concept in under 30 seconds of typing.
- [ ] Progress survives content updates and app restarts. Export and import round-trip without loss.
- [ ] Light and dark themes both pass WCAG AA contrast.

## Handoff instructions for Claude Code

Hand Claude Code this PRD plus the three source files. Put them in the repo as follows:

- `docs/PRD.md`: this document, exported as Markdown.
- `source-notes/tech_and_ml_notes.md`, `source-notes/computer_vision_glossary.md`, `source-notes/extra_terms.tsv`: the original notes, unedited. They fill the `notesOriginal` field.

**Suggested first prompt**

```text
Read docs/PRD.md and the files in source-notes/. Start Phase 1 (Foundation).
Propose the stack in a short README section with your reasons, then build the
content schema, the progress store, the validate-content script and the SRS
scheduler with unit tests. Stop at the Phase 1 gate and show me the test output.
```

**Working rules for Claude Code**

- Work phase by phase and stop at each gate for review.
- When the PRD is ambiguous, choose the simplest option, note it in `docs/DECISIONS.md`, and keep going.
- Write content in batches of one Part. Never write all 550 concepts in a single pass.
- Treat the source notes as an inventory, not as truth. Apply Accuracy corrections and flag any new errors you find.
- Keep the `CLAUDE.md` file current with how to run, test, validate and add content, so later sessions can pick up where the last one stopped.
