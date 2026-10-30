# Comprehensive Computer Vision Glossary

---

## 1. Fundamentals of Digital Images

*   **Pixel (Picture Element):** The smallest addressable unit in a raster image, typically represented by numeric intensity values.
*   **Resolution:** The total number of pixels in an image (e.g., $1920 \times 1080$), determining the spatial detail.
*   **Aspect Ratio:** The proportional relationship between an image’s width and height (e.g., 16:9, 4:3).
*   **Color Spaces:** Mathematical representations of color:
    *   **RGB:** Red, Green, Blue; standard additive color space for displays.
    *   **BGR:** Blue, Green, Red; default color arrangement used in OpenCV.
    *   **Grayscale:** Single-channel representation of intensity (luminance).
    *   **HSV / HSL:** Hue (color), Saturation (vibrancy), Value/Lightness (brightness); widely used in traditional color-based segmentation.
    *   **CMYK:** Cyan, Magenta, Yellow, Key (Black); subtractive color model used in printing.
*   **Bit Depth:** The number of bits used to represent each pixel channel (e.g., 8-bit depth ranges from 0 to 255).
*   **Histogram:** A graphical representation showing the distribution of pixel intensities across an image.
*   **Histogram Equalization:** A contrast-enhancement technique that redistributes pixel intensities evenly across the histogram.

---

## 2. Classical Image Processing

*   **Spatial Filtering & Convolution:** Sliding a small matrix (a **kernel** or **mask**) over an image to compute element-wise products and sums, altering pixel values based on neighbors.
*   **Image Smoothing / Blurring:**
    *   **Box Blur:** Uniform averaging of neighboring pixels.
    *   **Gaussian Blur:** Weighted averaging using a 2D Gaussian function; attenuates high-frequency noise.
    *   **Median Blur:** Replaces the center pixel with the median of its neighborhood; highly effective against salt-and-pepper noise.
    *   **Bilateral Filter:** Blurs while preserving sharp edges by considering both spatial distance and intensity differences.
*   **Edge Detection:**
    *   **Image Gradient:** The directional rate of change in pixel intensity ($\nabla I = [\frac{\partial I}{\partial x}, \frac{\partial I}{\partial y}]^T$).
    *   **Sobel / Scharr Operator:** First-derivative filters highlighting horizontal and vertical intensity transitions.
    *   **Laplacian:** Second-derivative operator identifying zero-crossings corresponding to edges.
    *   **Canny Edge Detector:** Multi-stage algorithm featuring Gaussian smoothing, gradient calculation, non-maximum suppression (NMS), and hysteresis thresholding.
*   **Morphological Operations:** Shape-based operations on binary or grayscale images using a structuring element:
    *   **Dilation:** Expands boundaries of foreground objects.
    *   **Erosion:** Shrinks boundaries of foreground objects.
    *   **Opening:** Erosion followed by dilation; eliminates small background noise/specks.
    *   **Closing:** Dilation followed by erosion; closes holes and bridges thin gaps.
*   **Thresholding:**
    *   **Binary Thresholding:** Converts grayscale to binary based on a fixed value $T$.
    *   **Otsu’s Thresholding:** Calculates an optimal global threshold by maximizing inter-class variance between foreground and background.
    *   **Adaptive Thresholding:** Dynamically calculates local thresholds across different sub-regions of an image.

---

## 3. Classical Feature Extraction & Geometry

*   **Corners, Blobs, and Keypoints:** Salient, distinctive regions in an image invariant to certain geometric transformations.
    *   **Harris Corner Detector:** Uses eigenvalues of the local gradient matrix to locate corners.
    *   **SIFT (Scale-Invariant Feature Transform):** Detects scale- and rotation-invariant keypoints using Difference of Gaussians (DoG).
    *   **SURF (Speeded-Up Robust Features):** Accelerated approximation of SIFT using integral images.
    *   **FAST / ORB:** Efficient keypoint detector (FAST) combined with an oriented BRIEF descriptor, designed for real-time applications.
    *   **HOG (Histogram of Oriented Gradients):** Counts occurrences of gradient orientations in localized portions of an image; historically popular for pedestrian detection.
*   **Transformations & Geometry:**
    *   **Affine Transformation:** Linear transformation preserving points, straight lines, and parallelism (translation, scaling, rotation, shearing).
    *   **Homography (Projective Transformation):** A $3 \times 3$ mapping matrix between two planar projections of the same scene.
    *   **Epipolar Geometry:** The geometric relationship between two stereo cameras viewing the same 3D scene.
    *   **RANSAC (Random Sample Consensus):** Iterative method to estimate mathematical model parameters from data containing extreme outliers (e.g., matching mismatched keypoints).

---

## 4. Deep Learning Building Blocks for Vision

*   **Convolutional Layer (Conv2D):** Learns parameterized spatial filters to extract hierarchical features (low-level edges to high-level semantics).
*   **Receptive Field:** The region of the input image that directly influences the activation of a specific unit in a feature map.
*   **Padding:** Adding extra pixels around the border:
    *   **Valid:** No padding; spatial dimensions shrink after convolution.
    *   **Same:** Padding added such that output spatial dimensions equal input dimensions (assuming stride 1).
*   **Stride:** The step size the kernel moves across the image grid.
*   **Dilated / Atrous Convolution:** Convolution with spaces between kernel elements, enlarging the receptive field without increasing parameter count.
*   **Transposed Convolution (Deconvolution):** Up-sampling layer that increases spatial dimensions.
*   **Pooling:**
    *   **Max Pooling:** Down-samples by taking the maximum value in a window.
    *   **Average / Global Average Pooling (GAP):** Averages across windows; GAP averages an entire feature map down to a single value per channel to reduce parameters before final classification.
*   **Vision Transformer (ViT):** Architecture that splits an image into non-overlapping patches, flattens them into linear embeddings, and processes them with standard Transformer self-attention blocks.
*   **Multi-Scale Feature Pyramid Network (FPN):** Top-down architecture with lateral connections to construct multi-scale feature representations for detecting objects of varying sizes.

---

## 5. Core Computer Vision Tasks

| Task | Description | Output Format |
| :--- | :--- | :--- |
| **Image Classification** | Assigns a single categorical label to the entire image. | Class ID & probability |
| **Object Detection** | Locates and classifies multiple distinct objects within an image. | Bounding boxes $[x_{\min}, y_{\min}, x_{\max}, y_{\max}]$ + Class labels |
| **Semantic Segmentation** | Classifies every individual pixel into a semantic category without distinguishing separate instances. | Pixel-wise label mask ($H \times W$) |
| **Instance Segmentation** | Detects objects and delineates an individual pixel mask for each distinct instance. | Instance-specific masks + Class labels |
| **Panoptic Segmentation** | Combines semantic segmentation ("stuff" like sky, road) and instance segmentation ("things" like cars, people). | Unified per-pixel semantic and instance ID map |
| **Pose Estimation** | Identifies anatomical keypoints (joints, landmarks) to model human or object articulation. | 2D/3D coordinate arrays for joints |
| **Optical Flow** | Estimates apparent motion of brightness patterns between consecutive video frames. | 2D motion vector field |
| **Depth Estimation** | Predicts real-world distance from camera per pixel (monocular or stereo). | 2D depth map |

---

## 6. Object Detection & Localization Specifics

*   **Bounding Box Formats:**
    *   `[x_min, y_min, x_max, y_max]` (corner-based)
    *   `[x_center, y_center, width, height]` (center-based, commonly normalized in YOLO format)
*   **Anchor Boxes:** Predefined bounding boxes of fixed aspect ratios and scales used as reference priors for regression.
*   **Anchor-Free Detectors:** Models (e.g., CenterNet, FCOS) that predict object centers, bounding offsets, or keypoints directly without heuristic anchor grids.
*   **Two-Stage vs. One-Stage Detectors:**
    *   **Two-Stage (e.g., Faster R-CNN):** Generates region proposals first, then classifies and refines boundaries per proposal. High accuracy, slower inference.
    *   **One-Stage (e.g., YOLO, SSD, RetinaNet):** Directly maps input pixels to class probabilities and bounding box coordinates in a single pass. Optimized for real-time inference.
*   **Intersection over Union (IoU):** The ratio of the area of overlap between predicted and ground-truth boxes to their total area of union:
    $$\text{IoU} = \frac{\text{Area of Overlap}}{\text{Area of Union}}$$
*   **Non-Maximum Suppression (NMS):** Post-processing algorithm that eliminates redundant, overlapping bounding boxes by iteratively keeping the highest-confidence box and discarding others with IoU exceeding a threshold.
*   **Focal Loss:** A dynamically scaled cross-entropy loss that down-weights easy, well-classified examples to handle severe foreground-background class imbalance.

---

## 7. Generative & 3D Vision

*   **Generative Adversarial Networks (GANs):** Dual-network framework (Generator vs. Discriminator) used for tasks like image synthesis, style transfer (CycleGAN), and super-resolution.
*   **Diffusion Models:** Generative models that learn to reverse a gradual Gaussian noise degradation process to synthesize images from latent noise.
*   **Image Inpainting:** Filling in missing or damaged parts of an image plausibly.
*   **Super-Resolution:** Upscaling low-resolution imagery while reconstructing high-frequency details.
*   **Point Cloud:** A set of data points in 3D space defined by $(X, Y, Z)$ coordinates, often produced by LiDAR or stereo depth sensors.
*   **Voxel:** A 3D pixel representing a value on a regular grid in three-dimensional space.
*   **Neural Radiance Fields (NeRF):** Fully connected neural networks that map continuous 5D coordinates (spatial location $(x, y, z)$ and viewing direction $(\theta, \phi)$) to local volume density and emitted radiance.
*   **3D Gaussian Splatting:** Explicit 3D scene representation using differentiable 3D Gaussians for real-time radiance field rendering.

---

## 8. Evaluation Metrics

*   **Precision & Recall:**
    *   $\text{Precision} = \frac{\text{TP}}{\text{TP} + \text{FP}}$ (proportion of positive identifications that were correct)
    *   $\text{Recall} = \frac{\text{TP}}{\text{TP} + \text{FN}}$ (proportion of actual positives identified correctly)
*   **Mean Average Precision (mAP):** Standard benchmark metric for object detection, calculating the mean of the Average Precision (area under the precision-recall curve) across all classes at specific IoU thresholds (e.g., $\text{mAP@0.5}$, $\text{mAP@0.5:0.95}$).
*   **Mean Intersection over Union (mIoU):** Primary evaluation metric for semantic segmentation, averaging IoU scores across all distinct classes.
*   **Dice Coefficient / F1-Score:** Measures overlap between ground truth and prediction masks:
    $$\text{Dice} = \frac{2 \times |A \cap B|}{|A| + |B|}$$
*   **Fréchet Inception Distance (FID):** Metric evaluating the quality and diversity of images generated by generative models compared to real dataset distributions.