How do devices connect to the internet:
- Cell towers: phone sends radio waves to cell towers and that talks to the internet (through fiber optic cables to reach servers, website, apps, etc.) 
- Wifi at home: router serve as mini cell towers, take in radio waves from your device, sends it to the modem and the modem sends it over to the server (medium can be fiber, cable, DSL, or satellite, depending on the ISP) 
- SOS feature on phones allow your phone to connect to sattelites for emergencies
- Lower Frequencies travel further and can pass through obstacles but carry less data/s 
- Higher frequencies travel shorter but can't pass through obstacles, but carry a lot of data/s
- 4g/LTE: protocol governs the radio waves from phone to cell towers (physical hardware)
  - works on finding faster ways to get data from phone to towers  
- 5g: upgrade to 4g, higher frequency (mmWave) -> carry lot of data = faster, lower latency
  - very short range and gets impeded easily, so it is usually only available in packed areas such as cities with lots of cell towers
- Phone calls work the same as internet, except it is connecting two people together 
  - can be done through wifi as well (without cell towers), but still need a carrier
  - Zoom, teams, discord, whatsapp, wechat calls are done through internet (not needing a carrier)

------------

Neural Ordinary Differential Equations (NODE): neural networks goes layer by layer, which creates a staircase pattern, NODE smooths it out, and solves for ODE 
- we use a neural network (f) that is trained to take in the inputs (current position and time where t= 0 is the start and t = 1 is the end) and outputs which direction and magnitude to step in (through repeated baby steps) to get to the output 
- good if we have time series with irregular sampling 

U-net: CNN segmentation, typical classification CNN downsamples (encoder) that shrinks image while extracting abstract features (this is good for "what object is this", but not for "exactly which pixels belong to it"
- U-net adds an upsampling (decoder) path that expands back to original resolution
  - *skip connections passes the feature maps before the encoder downsamples to the decoder (contains important spatial information, needed to restore quality) 
- Bottleneck: bottom of the U, where the network knows what the object is, but don't know the pixel perfect details of where its exact boundaries are (trying to upscale without help results in a blurry low res guess
  - the skip connection allows the encoder to pass the original high res image to the decoder before compression, so it can concatenate it with the low res guess after upsampling
    - important that we don't add them together since it will smudge it, having the original image as a reference, allows clear segmentation
- e.g., takes an medical scan, down sample it, knows there is a tumor, then it upsamples to draw the exact outline of the tumor (segmentation)

multi-head attention: core mechanism in transformers, looks at each token and decide how much to weight each of them when generating output 
- multi-head is doing this in parallel, each looking for different relationships (syntax, topic relevance, etc.)
  - the different relationships are found during training, not something we decide to look for

projections: takes a vector from one space and map it into another space (usually different dimensions) using linear transformation (i.e. take a vector, multiply it by a weight matrix and get a new vector)
- usually loses some information 
  - e.g., taking shadow of a 3D object onto a 2D wall, loses depth info
- useful when you need to reshape the it into the space needed for the next step

Feature Pyramid Network (FPN): similar to U-NET with downsampling and upsampling, except it has multiple levels of output (object detection/bounding)
- UNET makes 1 high resolution prediction at the very end (main use case, segmentation)
- FPN downsamples compresses image to get the deep smart meaning of the image but loses resolution
  - Then it upsamples them level by level, at each level it merges with the high res details from the downward pass
  - Essentially FPN is a U-net that is adapted at hunting objects of different sizes

LinkNet: same as u-net, but adds the feature/encoder map to the decoder/upsampled image instead of concatenating 
- when concatenating, we are doubling the number of channels, convolution layer needs to do twice as much math 
- Adding makes it faster, but it can blend features together, losing some crispness/granularity

**PSPNet: pyramid based image segmentation architecture, focuses on context, especially for images where objects blend together 
- Two steps of compression
  - Pyramid Pooling Module (PPM)
    - splits into 4 zoom levels that runs simultaneously, averaging out pixels at different grid levels to look through the scene in different lenses
      - 1x1 grid: captures the global context (whole image becomes 1 pixel, but has a lot of depth/channels, color, texture, lighting, etc.)
      - 2x2 grid: captures massive structures
      - 3x3 grid: captures medium-sized regions
      - 6x6 grid: captures small regions
  - 1x1 convolution on each grid (looks at each pixel 1 by 1), reduces the amount of channel/depth of the grids (compression)

DDP (Distributed Data Parallel): Deep learning technique when to speed up training across multiple GPUs.
- Every GPU gets an exact clone of the entire AI model
- Useful when the dataset is too large to be trained quickly by few GPUs
  - the models on each GPU gets trained on a subset (shard) of the overall dataset, after they all calculate their gradient via back prop, the result gets summed and averaged and then sent back to each, so the model remains identical 
- Use this when your model fits onto GPU and you have a lot of data and you want to train quickly

HBM (High Bandwidth Memory): ultra-fast type of RAM used specifically to power modern AI chips and supercomputers
- Traditional memory are flat chips laid around the main processor
  - data has to travel through circuits to get to the processor, but the bus interface is very narrow
    - Memory Wall: cores in the GPU can't get the data fast enough from the memory to do the calculation, sits idle a majority of the time
- HBM stacks chips vertically connected via TSV (Through Silicone Vias), data is able to go up and down instantaneously
  - the stacks are also placed very close to the GPU, stacked vertically and close to GPU makes the interface very wide
  - Very expensive and complex, necessary for AI data centers, overkill for everyday use

DRAM (Dynamic RAM): Stores temporary data that you are using right now (flat on the motherboard, away from processor)
- RAM stores a bunch of different bits (0-1), each bit contains a capacacitor and a transistor
  - When capacitor is full, it reads a 1, transistor lets electricity in or out of the capacitor 
  - Capacitors loses electricity passively over time
  - Memory controller scans through the entire chip, and sends electricity when there are leaks to get them back to 1s

SRAM (Static RAM): uses 6 transistors per bit, but no capacitors, so no leaking problem
- It is extremely fast because you don't need to wait for the capacitor to charge/drain
- Very expensive, and each bit takes up a lot of space because of the transistors
- commonly used as L1 and L2 cache in GPUs 

RAG (Retrieval Augmented Generation): able to respond to untrained data without fine tuning
- You ask your model a question, the question gets passed to a search tool first and it semantically finds all of the potentially relevant information in vector databas. Your prompt gets injected additional information, including reference to the relevant information (also include instructions such as Use ONLY the following reference text to answer the user's question.). The model is able to have extra information and the basically the answer as well so it doesnt have to search through the entire database.
- Typically uses a Hybrid search of dense search and BM25 (sparse search) when looking into the database

BM25 retrieval: Breaks down the query into a list of words and search up databases, bag-of-words algorithm, doesn't understand synonyms, grammar, etc. Evolved version of TF-IDF
- Fixes TF-IDF's problem of scaling with word repeition by adding a cap
  - if "Coffee" is mentioned for the first few times, it is a big deal, after the 20th time, it is no longer important

TF-IDF: measures how common the word appears in this article/document (Term Frequency) x how often the word appears across the database (Inverse Document Frequency, so less it appears across database = higher score)
- high score: high frequency in this document and low frequency across database
- low score: low frequency in this document and high frequency across database (common words such as "the")
- Flaw: scales linearly with word repetition

Hybrid search: combining dense and sparse search in parallel and reranking them
- Dense is good at semantics, bad at key words. opposite problem for sparse

Reranker: a cross encoder ai model is fed the query and a potential document and it gives it a score on how relevant the document is to the query
- slow, it is usually used as a later filtering system once all of the articles in a database has been narrowed down (usually through dense and/or sparse search)

ReAct (Reasoning and Acting): thinking process for AI, it thinks then acts, then observes the result, and then thinks again, etc.

Function Calling: LLM decision of which tool to use, along with a json with the reasoning on why it is needed

RAGAS (Retrieval Augmented Generation Assessment): open-source evaluation framework used to score and test RAG pipelines

LLM as judge: using a LLM to judge the output of another LLM

Abstraction Layer: Intermediate layer
 
Semantic Layer: a text file that tells you how to read a messy database (e.g., what each column means)

ROC-AUC: metric of how a binary classification model is performing
- judges how well the model separates the "yes" cases from the "no" cases across all possible decision thresholds
- robus against imbalanced dataset

BLEU (Bilingual Evaluation Understudy) Score: precision-based keyword matching metric primarily used to evaluate Machine Translation
- Evaluates how many of the machine translation words/phrases matches the human translation
- Problem: the machine translation can output a 2-word phrase, if that happens to be in the human translation, 100% accuracy
  - Brevity Penalty: penalize if AI output is shorter than human translation

ROUGE: recall-focused and primarily used to evaluate Text Summarization
- Compares AI summarization to human summarization

BERTScore: evaluation metric that favors AI semantic meaning
- passes both AI text and the human reference text through a pretrained language model (like BERT) to get their contextual embeddings. It then calculates the cosine similarity between the vectors of the words
- BLEU and ROUGE are focused on the exact wording, so if ai uses a synoym, it will receive a bad score 

VAE (Variational Autoencoder): similar to UNET with a downsample and upsample, but is focused on generating new images with the features learned from the original image

GAM (Generalized Additive Model): compromise between a linear regression (rigid) and neural network (complex, can't explain completely) on fitting data points
- Separates each feature, fit a smoothed curve to them (spline, fitting data locally and then stitching them together) and then add them together

Diffusion model: training involves taking a clean image and adding noise to it until it is just a punch of noncoherent colored pixels (complete noise), and the model predicts how much noise is added at each step and undos the noise. After training, you can give the model an incoherent noisy image, and it can generate a new image out of it by "cleaning" it up
- Types include: DDPM (old), Sora, Flux, DALL-E, etc.

GANs: two neural networks who are trained simultaneously, one is the counterfeiter (given a random noise vector, i.e. random noisy image, they try to generate an image out of it) and an art expert (whose job is to try and see if it can tell the art given by the counterfeiter is real or fake)
- Counterfeiter gets rewarded if it tricks the expert, and the expert gets rewarded if it guesses correctly
- Training stops when it reaches Nash Equilibrium (the counterfeiter gets so good that the expert can only distinguish it 50% of the time, i.e. random chance)

CLIP: OpenAI model that translates text into vectors that image generators can understand, also can do reverse image search (enter image, output text)
- trained using contrastive learning
- dual encoders (text and image encoder)
  - image encoder is primarily for contrastive learning but also for reverse image search

CFG: how closely a image generating AI follows your text prompt (low = ignore your prompt)
- Main model is trained on how to generate based on prompt and also how to generate on empty prompt

Score Function: vector field (map of arrows) that points to where the data is most dense, helps guide messy pixels into forming a realistic image

SGMs: model that uses score function

EBMs: assigns an input (image or text) an energy level (low = realistic, high = unrealistic), have the input roll down to the valleys

shadow deployment: deploy a new version of your model along with your current live version. Users use the live version as normal, but their inputs are put into the test model, outputs are discarded after generation (purely for test)

OpenTelemetry (OTel): Open source framework to get telemetry data (traces, metrics, logs)

SDK (Software Development Kit): folder you download with instructions on how to have your app interact with a certain platform. Contains libraries, code snippets, IDEs, documentations, compilers, etc.
- IOS SDK: the libraries inside of xcode that allows you to talk to iphone hardware features

OTLP: defines exactly how traces, metrics, and logs must be mathematically formatted to travel over a network safely (for telemetry)

XGBoost (Extreme Gradient Boosting): A regression and classification model for tabular data. It can find patterns in spreadsheets, and predict new entries
- uses a sequence of decision trees, each analyzing and correcting the math made by the tree before it
- Type of ensemble learning, in an assembly like fashion

Ensemble Learning: takes predictions from multiple models and combine it into one more accurate answer.

Random Forest: type of ensemble learning, many decision trees, take the majority answer

SVM: also a machine learning model for tabular data (like Random forest and XGBoost), but focused on spatial geometry 
- treats every column as a directional axis on a graph (if two columns, it makes a XY 2D graph)
  - it then is able to draw a line of best fit to maximize margin on both sides of the line (i.e., have the line right in the middle)

KL Divergence: measure of how different the actual real-world data distribution is from your model's predicted distribution.

Monte Carlo Estimation: computer runs a lot of random trials and take the average 
- use when there are too many moving variables 
- the more trial you run, the more accurate your answer/average

MLE (Maximum Likelihood Estimation): look at the actual result and then using statistic methods to find the exact parameter that would give that result 
- the driving factor in training model

Graph Neural Network (GNN): analyze graph data (interconnected relationships) to predict:
- Node Classification: predict a trait of a specific node
- Edge Prediction: predict if a connection should exist (e.g., People You May Know on Social media)
- Graph Classification: predict a property across the entire graph (e.g., feeding GNN a graph of a new chemical compound and determine if it is toxic)

message passing: used in GNN to share information between neighboring nodes

dims/Dimensions: number of columns, features 

Recurrent Neural Network (RNN): time series model processing sequential data (such as a sentence)
- Vanishing gradient problem
  - Long Short-Term Memory: internal gates to determine which information to keep and discard over long term
  - GRU (Gated Recurrent Unit): faster version of LSTM
- Replaced by trasnformers and their use of attention (looks at all words in parallel, instead of sequential)

latent dynamics: calculates and predicts how data in latent space evolve over time

latent space: hidden raw data that are compressed into a map by an encoder (embedding space used interchangeably), related points are grouped together 

phi coefficient: calciulates strength of association between 2 binary variables (Pass/fail is associated with if they Attended Review/Skipped Review)

Artifacts: digital files/assets created during model training

Logits: unnormalized prediction scores generated by neural network's output layer before it is converted into percentages

Fleet: group of multiple devices thata re coordinated as a single unified system

Buffer: temporary storage in RAM that holds data while it is being moved from one place to another
- Buffer Overflow
  - when you allocate 4 Bytes in your RAM to hold data, e.g., a 4 letter word
    - someone types in a 24 letter word, and there is no validation to check length of word, trying to cram 24 letters into 4 bytes, causes it to overflow and corrupt adjacent cells
      - can be used to run malicious commands by targeting the Return Address (tells CPU where to go after running a sub-task)

GIS (Geographic information systems): system that deals with data related to locations on earth, has layers thata you can toggle (base layer, infrastructure layer, demographic layer, live layer)
- Delivery apps use GIS to calculate delivery time, routing, etc.
- Business and Real estate uses GIS to track foot traffic 
- Public Health tracks spread of disease
- Environmental tracks fire spread, forest patterns, etc.

How RAM storage is separated:
- Stack: LIFO, things with known size, very fast (neatly stacked), but small (if stack overflows, it crashes)
- Heap: Large, empty space, can drop in any sized items, slower (messy), have to look at pointers to find the data, have to clean up unused memory or it causes memory leak (using RAM for no reason)

Frame rate (FPS): speed at which your computer or camera displays consecutive images (frames) to create illusion of motion, videos are just slideshow of images

Bit rate: amount of data processed per second to stream or playback a video or game (measured in Mbps or Kbps)
- FPS is in charge of how many frames are being show 
- Resolution/aspect ratio determines how many pixels will be on screen 
- Bit rate determines how much detail and data those pixels are allowed to carry

Frame cap: adding a limit to FPS to prevent:
- Screen tearing: if graphics card's FPS is greater than monitor's FPS, two frames will be displayed at the same time which a line in screen 
- Overheating and power waste
- Frame stuttering: frames swings wildly

IP address: address allowing you to send and receive data over the internet
- Public IP: external address assigned to router by ISP, identifies your home to the outside internet
- Private IP: internal address assigned by router to each individual device inside your wifi network
- Static IP: remains the same forever, required for hosting servers, VPNs, etc.
  - harder to hack, fast set up, free, efficient
  - can't host anything, hard to connect back into home computer without workarounds
- Dynamic IP: temporary address pulled from a large pool, changes automatically overtime
  - good for hosting, security risk, manual setup, ISP charges extra to lock down a public static IP

Ethernet: directly connecting into the router (direct connection or through wall jack)
- fast speed and small lag, no interference from other devices, secure

TLS (Transport Layer Security): protocol to send encrypted data over network 
- padlock on browser means that data between the endpoints cannt not be tampered or intercepted

FIPS: security standards by the US government on how technology should handle sensitive data

Odometry: method used by robots to estimate their change in position over time based on data from their own internal sensors
- An example is wheel odometry, calculating how many times the wheel spin to measure distance covered (prone to drift)
- type of dead reckoning

LiDAR (Light Detection and Ranging): fires millions of laser per second and tracking how long it takes to bounce back (Time of Flight) to create a 3D map (better than radar because radar uses long waves, good at seeing far away through fog, but blurry) 
- Mechanical LiDAR: sensor physically spins 360 
- Solid-State LiDAR: different lenses that is able to disperse the light without rotation

Dead Reckoning: estimating current position by applying speed, time, and heading to your previously known location to calculate your new location

Gain: output/input, usually measured in dB
- Antennas: antenna gain measures how efficiently focuses its wireless energy in a single direction
  - high gain -> very concentrated in a long narrow beam
  - dBi (Decibels relative to Isotropic): perfect antenna radiates wireless energy in a perfect sphere
    - if an antenna has 5 dBi, then it is 5 times stronger/focused than the theoretical perfect sphere
  - dBd (Decibels relative to Dipole): bunny ears on a tv
    - radiates the signal in a donut shape spread, orthogonal and centered on the antenna

Flask vs FAST API:
- Fast: asynchronous, uses pydantic for input typing, very fast, pure backend API
- Flask: building traditional HTML, flexibility, synchonrous, no data typing

HaLow: long range, low power version of WIFI
- wall penetrating and long distance
- Traditional WIFI operats on high frequency (2.4GHz, 5GHz, 6GHz), which can carry a lot of data, but short range
- HaLow is sub 1GHz, large range, high penetration 
  - low power (stays asleep until it has data to send)
  - can handle up to thousands of devices
  - faster than LoRa, but shorter range than it 

Wireless Trilemma or IOT Connectivity Triangle: have to choose between power, range, and bandwidth

NVIDIA Replicator: generates 3D synthetic data to train AI models

Isaac Lab: NVIDIA simulation warehouses so robots can learn to navigate and pick up inventory without hitting walls 

VLA: models that takes visual information along with natural language instructions and do an action

VLM: models that takes visual information and describes it with natural languages

azimuth = direction you are facing represented as an angle (0-360)

Bus: a shared communication pathway—like a physical set of wires or circuit traces—that transfers data, signals, or power between components inside a computer or between different computers

backlog: collection of issues, PR, etc.

Image compression can be done by CPU or GPU

## ML VOCAB

Test Driven Development (TDD): a software development approach where you write the test first before the code that passes the test

Chunking Strategy: splitting input into pieces for embedding and retrieval
- Fixed-size chunks (e.g., every 300 tokens = 1 chunk): simple but can cut off mid sentence
  - Can add an overlap 
- Sentence-Boundary
- Semantic: split at topic boundaries using embedding similarities
- Hierarchical: splits at section, subsection, paragraph, sentence, etc.

Data Slice: a subset of a dataset
Bandwidth: theoretical maximum rate which data could move across a link 
Throughput: rate data actually moves through a link 
Gb = Gigabits, differ by 8x, so 5.5Gb ~= 0.69 GB/s
5.5Gb Ethernet = bandwidth 
Dual 5.5Gb Ethernet: two ethernet ports, each with 5.5Gb/s. Dual ports can be added together (link aggregation) for 11Gb/s or use as redundancy/separation (one as backup, or each for a different network)

Switch: like a central hub, but it only forwards the data to the destination port in a local network
- A hub, sends data to everyone, and they have to sort out which one was meant for them
- Switch maps MAC address to each port by watching data traffic go by
  - If it doesn't know a MAC, it floods all ports (like a hub) and then learns the correct port from the reply
  - If it knows the MAC-Port, it sends the data to that port
- Has a switching capacity (backplane throughout) limitation to determine if it can handle all ports running  

Router: connects different networks to each other 

Clock (clock speed/clock rate): how many cycles/sec a processor runs (Hz)
- each cycle is a tick where the chip can do 1 unit of work
- usually higher = faster 
  - For GPU, it matters more how many cores running in parallel, memory bandwidth

Video Encoding/Decoding: converting videos between formats 
- Encode huge raw frames into manageable file 
- Decode to turn it into displayable frames
- Modern GPU have a dedicated hardware for this, so video encoding or playing 4K video doesnt affect compute performance

Ubuntu is a distribution of Linux
- Most production and ML infrastructure runs on Linux

Agentic Cluster: a bunch of ai agents coordinating and running tasks in parallel

Cosine Similarity: measures how similar 2 vectors are to each other based on the angle between them rather than magnitude/length
- If 2 vectors are pointing in same direction, they are max similar, if they are perpendicular, they are unrelated 
  - 1 = same direction (max similar)
  - 0 = perpendicular (no relationship)
  - -1 = opposite direction (max dissimilar)

Latency: how long one operation takes
- Ties in with throughput, bunching more work together increases throughput but increases latency

Floating Point Operatoins per Second (FLOPS): metric to measure a computer's processing performance (how many calculations it can execute in one second)
- common to quantify cost of model training/inference
- TFLOPS = 1 Trillion operations/second
- Usually higher clock speed = higher FLOPS 
- Measures the whole processor's arithmetic throughput (all of the cores added together)
  - 1 FLOPS = how many an execution unit reads 2 numbers from registers, do the operation and writes result to a register
    - FLOPS count how many of those FLOP can be sustained by the entire chip per second across all its cores 
- different for CPU and GPU
  - CPU has few cores, so FLOPS is low, while GPU has very high FLOPS
  - FLOPS is also different based on the prevision (e.g., GPU quotes different FLOPS for FP32 compared to FP16)

Precision: FP32, FP16, BF 16, INT8
- how many bits represent each number 
- Lower precision = faster and less memory 

VRAM: memory physically right next to GPU, holding data that GPU cores are working on 
- ML: holds the model's weight, intermediate results, and input data
  - cores can't compute on data in RAM or on disk 
    - very slow 
  - models have to be able to fit into VRAM
    - Not to store the results of calculation, more to hold all the data that the calculations would need, staged for the cores

Cache: storing frequently used data 

Memory Hierarchy: Registers (Smallest, fastest) > Cache > RAM > Disk (biggest, slowest)
- Register: fastest, smallest storage in computer, small slots inside the processor core, holds information that the core is using in that instant
  - e.g., a + b
    - Load a from memory into R1
    - Load b from memory into R2 
    - Runs a + b and stores it into R3 
    - Store result from R3 back out to memory
  - All actual calculations are done by registers
- Cache: Storing frequently used data 
- The goal is to keep the data you need higher on the ladder, waiting to get data from RAM or disk stalls the cores

Arithemetic Logic Unit (ALU)/Floating-Point Unit (FPU): the component that carries out the operation on the values held by the registers 

L1 Cache: smallest, fastest, private to each core, split into instruction and data cache. ~2-4 cycles (cycles is the latency measure, how long the core waits for the data to come back)
- RAM takes about 200 cycles

L2 Cache: medium, slightly slower, per core, ~10-20 cycles

L3 Cache: large, slowest of the 3, shared across all cores on the chip, ~40-75 cycles

Concurrency: managing multiple tasks that overlap in time
- a core can be conccurent by rapidly swapping between tasks (do a little bit of A, then switch to B, then back to A)
- Can be faked on one core by interweaving tasks to make it look simultaneous

Parallelism: running tasks simultaneously on multiple cores

Model/data drift: When the world changes (feature no longer relevant, input changes, etc.) , the model's performance degrades

Tokens/s: throughput metric for LLM inference 

Processor: chip that executes instructions, thing doing the computing, main = CPU, GPU for parallel work
- The cores in CPU and GPU does the actual execution
- Other types:
  - TPU: Google's custom chip built just for neural network math
  - ASIC: good at 1 jobm useless at everything else (TPUs, crypto mining)
  - DSP: specialized for audio/signal work 
- What makes processors specialized?
  - number and size of cores
  - physical circuitry 
  - memory system (cache, VRAMs, etc.)
  - Precision support (what number format the chip handles)

GPU: Graphical Processing Unit
- For parallel work
  - initially built for graphics because rendering frames requires computation of miliions of pixels independent for each other, having a lot of small cores is perfect for this task 
  - Neural network's matrix multiplication has the same problem that GPU can solve

Core: independent executing unit inside a processor
- need multiple cores for parallelism 
- CPUs have few powerful and flexible cores (for complex, sequential or branchy logic)
  - Quality > Quantity
- GPUs have a lot of simple cores (for doing same simple operation across a lot of data)
  - Quantity > Quality
  - Good for ML since neural networks are a bunch of matrix multiplications
  - Nvidia's GPUs (CUDA cores) and Tensor Cores
    - since a lot of simple cores doing same operation, can reuse numbers, don't need to constantly fetch from memory
    - Pytorch heavily uses CUDA
- Each one contains
  - Register: store data
  - ALU/FPU: unit that does the operation
  - Control unit: decode instruction and directs traffic
  - L1/L2 Cache

CUDA: software platform made by Nvidia to write code to run on CUDA cores (nvidia GPUs)

Cache hit: when a system finds the necessary data in its cache rather than slower storage

Race Condition: bug where outcome depends on timing
- when two async threads both read a counter of 5, add 1, both write 6. The counter should be 7, but because they both access the same resource, one of the update got lost
- nondeterministic because it can work most of the time, except for the one time the timing doesnt add up
- fix: enforce one at time access to shared data

Deadlock: when two or more threads hold resources that the other needs, complete standstill 
- caused by locks meant to fix race conditions

Memory Bandwidth: how fast data moves between memory and cores
- GPU cores are VERY fast and starving to do computation, so the bottleneck is how fast we can transfer the data to the core from VRAM and not FLOPS

Priority for ML hardware:
- Does model fit in VRAM (capacity)
  - Capacity is ususally determined by number of model parameters
- How fast can VRAM feed data to the cores (memory bandwidth)
- How fast can cores compute (FLOPS)

Inference = feeding input into trained model and getting an output
- ML researcher: cares about inference, does the model produce good output

Serving = the whole product system that delivers inferencing at scale
- Inference = cooking fish
- Serving = running the restaurant 
- ML Engineer = focus on latency, throughput, batching, scaling, reliability
- Not all inference endpoints are served (available to customer usage) 

Segmentation: which pixels belong to each object 
- Semantic Segmentation: labels each pixel by class, doesnt distinguish between instances of same class
- Instance Segmentation: separates objects by class

Object Detection: classifies the object and where it is (bounding box)

Intersection over Union (IOU): metric for detection/segmentation, how much predicted and actual regions overlap
- mAP (mean average precision): average of the area under the precision-recall curve across all object classes
  - standard benchmark metric for object detection

Vision Transformer (ViT): split image into patches, pass them as tokens into transformer

Optical Flow: estimating per-pixel motion between video frames (direction and speed things are moving)

Process: unit of execution, independent program with its own memory space, two processes cant touch each other's memory
- heavy to create, crashes stay contained

Thread: same as process, but within a process and shares the process's memory with other threads in the same process
- light to create, shared memory can cause race conditions and deadlocks

Model Registry: version controlled catalog for trained models (like GH for trained models with metadata)
- MLflow

Continuous Integration (CI) / Continuous Deployment (CD): automatically test and deploy code on every change
- every change starts a pipeline, runs all the tests and if passes, it deploys (you dont decide if the change is big enough for testing)
- catches breakage immediately because you know what you changes

Feature Stores: centralized data repository that manages and serves machine learning features
- allows sharing and reuse feature across different models
- Offline Store: large historical data for training
- Online Store: fast lookup for real time inference

Serving Throughput: how many inferencing requests (or tokens for LLMs) that the system completes per unit of time
- Batching: grouping multiple requests so GPU can process them all at once (but increases latency)

Cold Start: delay/penalty when something starts from nothing
- System/serving cold start: a new serving instance has to load model into VRAM, initialize, etc. so the first request is slow 
- ML cold start: a model can't make good prediction on items when it has no data on yet

Sharding: splitting a large dataset across multiple devices/servers, form of horizontal scaling - train large models that exceed the memory capacity of a single machine

Load Balancing: distribute incoming requests across multiple servers (horizontal scaling)

Message Queues: requests go into a queue and the worker works on them at their own pace

Containers: packaging software with all its dependencies (libraries, runtime, config) into a unit that runs the same anywhere 
- for ML it packages model, the library versions (CUDA, pytorch,etc.) and code so the deployment is reproducible  

Kubernetes (k8s): orchestrator for containers, managing multiple containers simultaneously

Cross entropy: loss function for classification, punishes for being confidently wrong and rewards high probability on correct class

LoRA: cheap fine tuning method
- different from LoRa (Long Range)
- updating all weights is very costly
- LoRA freezes original weights and adds additional adapters (extra weights that gets trained)

Quantization: lowering precision of the weights (e.g., FP32 -> INT8), same amount of weights, fewer bits, smaller but less accurate

Distillation: training a smaller model to mimic the output of larger model

Pruning: removing weights that contribute little 

You Only Look Once (YOLO): family of real time object detection models
- earlier detectors run in 2 stages (propose regions then classify, looking at images many times)
- YOLO is single pass predicting bounding boxes and class labels all at once
  - fast enough for real time videos

Protocol: an agreed upon set of rules for how to machines exchange data (format of message and sequence of exchanges)
- Networking is built in layers:
  - Internet Protocol (IP): handles addressing and routing (getting a packet to the right machine via IP address)
  - TCP: adds reliability (making sure all packets arrive, in order, and with none lost (retransmit)
  - HTTP: defines request/response structure, layer that web APIs live at
    - REST and gRPC are two different type of styles built on HTTP 
      - gRPC is good for speed and when both ends are yours, not human readable (compact binary instead of text)
      - REST: standard HTTP, uses JSON, GET/POST/PUT/DELETE
        - use when it is public facing API

Hotspot: an uneven load problem, one machine takes on more traffic or data than others

Distributed System: any system where multiple computers work together, coordinating over a network 
- Network Partition: when network splits, i.e. some machine in the system cant communicate with each other (cluster broken into isolated islands)
- CAP Theorem:
  - if a network partition occurs, you can only choose between C or A, otherwise you can have CAP
    - Consistency: every read returns the most recent write, or an error
    - Availability: Every request gets a response, even if data is stale
    - Partition Tolerance: system keeps working despite dropped or delayed messages between nodes/computers 
      - in real distributed system, this will always be mandatory
  - CP: refuse to serve rather than serve wrong data
  - AP: keep serving, tolerate temporary disagreement, reconcile later

Convolution: takes a tiny pattern/filter (height x width x channels), rotate it 180 degrees and slides it across the entire image, computes dot product between the filter/kernel and the current patch, producing a number that is high when it matches
- there are many filters each detecting different things (e.g., vertical edges, texture, color blobs, etc.)
  - They all slide through the same image, so each of the filter takes in the same inputs independently and creates a feature map each, which are stacked into the output (so the output depth is equal to the number of filters)
    - Although the RGB image has a depth of 3, the filter only slides in a 2D plane (since the depth is automatically captured when the filter is over it), so the feature map is also 2D
  - each filter has their own learned weights looking for their own pattern

Kernel (filter): the filter we slide across the image
- the network isn't told what patterns to look for, it learns by itself during training which kernels are useful 
- they are a grid of numbers containingg weights learned during training
  - CNN can be trained using supervised learning (giving an image and labeling it cat, dog, etc.)
  - can also be unsupervised, giving a bunch of images and having the model cluster them
  - Self-supervised learning: masking part of the image and having the model predict what is missing
    - this is what modern large model use, cuts out the cost of human labeling

Feature Map: result of the kernel sliding, shows where patterns are found

Stride: how big of a step the kernel takes when it slides (larger stride = fewer checks = smaller feature map)

Padding: if a kernel reaches the edge, add a border of empty pixels (0s) around the image, so the kernel can center on the original edge pixels

Channels: A colored image is 3 layers of Red, green, and blue grid with a depth/channel dimension of 3 

Convolutional Neural Network (CNN): convolutionn layers on top of each other
- Layering Example (not rigid):
  - First layer: detect edges, color changes, etc.
    - Only first layer sees the raw image
  - Second layer: takes first layer's feature map as input, use kernel to detects patterns of patterns (edge + edge = corner)
  - Third Layer: second layer's feature map as input, kernel to detect shapes 
  - Fourth layer: third layer's feature map as input -> kernel to detect components
  - Fifth Layer: fourth layer's feature map as input -> kernel to detect objects


Max Pooling: between convolution layers, condenses feature maps by taking small region (e.g., 2x2),finding the strongest value and discarding the rest in that region
- shrinks data
- don't care about small changes in position

Translation Invariance: a pattern looks the same no matter where it appears in the image
- Allows us to slide the kernel across the image while keeping its original weight (not having to update it when searching)

Structure from Motion (SfM): reconstructing 3D structure from set of 2D images from different perspectives

Context Rot: LLM performance degrades as conversation history or input data grows

LLM is a type of NLP