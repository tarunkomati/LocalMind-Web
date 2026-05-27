/**
 * LocalMind OS Web Simulation Engine
 * Core state machine driving local vault lock gates, animated chunk indexing,
 * SVG force-like clustered graph layouts, vector cosine search, and grounded RAG RAG chat
 * with study guides, flippable flashcards, and interactive graded quizzes.
 */

// -------------------- Preloaded Mock Data --------------------
const INITIAL_SOURCES = [
  {
    source_file: "lecture_notes_tcp.pdf",
    kind: "pdf",
    chunks: 45,
    pages: 8,
    sizeBytes: 1258291, // 1.2MB
    topics: ["TCP Congestion", "Slow Start", "Fast Retransmit", "Tahoe & Reno"],
    description: "Course lecture notes on networking protocols, focusing on sliding window mechanics, transmission states, and threshold drop recovery."
  },
  {
    source_file: "deep_learning_course.md",
    kind: "md",
    chunks: 52,
    sizeBytes: 860160, // 840KB
    topics: ["Neural Nets", "Loss Functions", "Cross Entropy", "MSE Derivatives"],
    description: "Study guide detailing loss surface gradients, backpropagation vectors, entropy calculations, and activation scaling."
  },
  {
    source_file: "project_plan_local_rag.json",
    kind: "json",
    chunks: 31,
    sizeBytes: 122880, // 120KB
    topics: ["Local RAG", "Vector Search", "GGUF Inference", "FAISS Indexes"],
    description: "Design proposal outlining SentenceTransformers embedding integration, FAISS database coordinates, and CPU quantization profiles."
  }
];

const SEARCH_CHUNKS = [
  // TCP Chunks
  {
    chunk_id: "chk_tcp_1",
    source_file: "lecture_notes_tcp.pdf",
    score: 0.942,
    retrieval_score: 0.910,
    block_kind: "text",
    section_path: ["TCP Transport", "Congestion States", "Slow Start"],
    text: "During the Slow Start phase, the congestion window size (cwnd) begins at 1 MSS (Maximum Segment Size) and increases exponentially. For each received ACK, cwnd increases by 1 MSS. Thus, cwnd doubles every Round Trip Time (RTT). This exponential scaling continues until cwnd reaches the slow start threshold (ssthresh). If a packet loss occurs before ssthresh, the algorithm drops ssthresh to max(cwnd/2, 2 MSS) and resets cwnd to 1 MSS, reverting to Tahoe state control.",
    citation: "[1]"
  },
  {
    chunk_id: "chk_tcp_2",
    source_file: "lecture_notes_tcp.pdf",
    score: 0.884,
    retrieval_score: 0.852,
    block_kind: "table",
    section_path: ["TCP Transport", "Congestion States", "Avoidance & Recovery"],
    text: "TCP Reno introduces the Fast Recovery state to avoid the severe throughput drop of TCP Tahoe. When three duplicate ACKs are received, Reno: 1. Sets ssthresh = cwnd / 2. 2. Sets cwnd = ssthresh + 3 * MSS (inflating the window for segments already buffered). 3. Retransmits the lost segment. If a timeout occurs, Reno behaves like Tahoe: ssthresh = cwnd / 2, cwnd = 1 MSS, and Slow Start resumes.",
    citation: "[2]"
  },
  {
    chunk_id: "chk_tcp_3",
    source_file: "lecture_notes_tcp.pdf",
    score: 0.765,
    retrieval_score: 0.720,
    block_kind: "text",
    section_path: ["TCP Transport", "Sliding Window", "Flow Control"],
    text: "Flow control prevents a fast sender from overwhelming a slow receiver. The receiver advertises its Receive Window (rwnd) in the TCP header. The sender must guarantee that LastByteSent - LastByteAcked <= rwnd. Congestion control, on the other hand, prevents the sender from overloading the network nodes. The actual transmission window is limited by min(cwnd, rwnd).",
    citation: "[3]"
  },
  // Deep Learning Chunks
  {
    chunk_id: "chk_dl_1",
    source_file: "deep_learning_course.md",
    score: 0.926,
    retrieval_score: 0.895,
    block_kind: "code",
    section_path: ["Loss Functions", "Cross Entropy", "Binary Classification"],
    text: "Binary Cross-Entropy Loss evaluates predicted probabilities against true targets. Formally: L = -[y * log(p) + (1 - y) * log(1 - p)]. The derivative with respect to the input activation (z) prior to sigmoid scaling is remarkably simple: dL/dz = p - y. This elegant linearity prevents gradient saturation at activation extremes, allowing faster weights updating compared to Mean Squared Error (MSE) which suffers from backprop fade.",
    citation: "[4]"
  },
  {
    chunk_id: "chk_dl_2",
    source_file: "deep_learning_course.md",
    score: 0.841,
    retrieval_score: 0.812,
    block_kind: "text",
    section_path: ["Loss Functions", "Mean Squared Error", "Regression"],
    text: "Mean Squared Error (MSE) loss calculates squared variance: L = 1/N * sum((y_pred - y_true)^2). For neural network classification tasks, applying MSE combined with a sigmoid output layer introduces learning saturation. Because the sigmoid derivative d(sigmoid)/dz = p * (1 - p) appears in the chain rule gradient, if the network makes a highly confident incorrect prediction (p close to 0 or 1), the gradient approaches zero, stalling backpropagation entirely.",
    citation: "[5]"
  },
  {
    chunk_id: "chk_dl_3",
    source_file: "deep_learning_course.md",
    score: 0.795,
    retrieval_score: 0.758,
    block_kind: "text",
    section_path: ["Optimizers", "Gradient Descent", "Adam & SGD"],
    text: "Stochastic Gradient Descent (SGD) updates parameters along the negative gradient: w = w - lr * grad. Momentum improves this by smoothing high-frequency variances: v = beta * v + lr * grad. Adam (Adaptive Moment Estimation) further refines updates by tracking both the first moment (mean of gradients) and second moment (uncentered variance of gradients), scaling updates element-wise: w = w - lr * m_hat / (sqrt(v_hat) + epsilon).",
    citation: "[6]"
  },
  // Project Plan Chunks
  {
    chunk_id: "chk_rag_1",
    source_file: "project_plan_local_rag.json",
    score: 0.912,
    retrieval_score: 0.880,
    block_kind: "text",
    section_path: ["System Design", "Ingest", "Chunking overlapping"],
    text: "Hierarchical header-aware chunking maintains semantic proximity. When processing Markdown or PDF outlines, chunk transitions are anchored at structural H1-H4 headings. The chunker maintains a maximum token capacity of 380 tokens with a 15% rolling overlap. If a new header is encountered, the chunker forces a boundary break, preserving parent section paths to embed structured file hierarchies inside FAISS indices.",
    citation: "[7]"
  },
  {
    chunk_id: "chk_rag_2",
    source_file: "project_plan_local_rag.json",
    score: 0.824,
    retrieval_score: 0.795,
    block_kind: "text",
    section_path: ["Inference", "Quantization", "Hardware Profiles"],
    text: "To run GGUF models on consumer processors with 8GB RAM without swapping latency, strict 4-bit CPU quantization is mandatory. Testing shows Q4_K_M formats for Qwen2.5-1.5B achieve average generation speeds of 18 tokens per second on single-thread pipelines, whereas unquantized FP16 pipelines drop to less than 3 tokens per second, locking up standard systems.",
    citation: "[8]"
  }
];

// Graph Nodes & Edges Constellation (mimicking GraphView.tsx layout)
const GRAPH_DATA = {
  nodes: [
    // Documents
    { id: "n_doc_1", label: "lecture_notes_tcp.pdf", type: "doc", degree: 6, mentions: 8 },
    { id: "n_doc_2", label: "deep_learning_course.md", type: "doc", degree: 5, mentions: 6 },
    { id: "n_doc_3", label: "project_plan_local_rag.json", type: "doc", degree: 4, mentions: 4 },
    // Topics
    { id: "n_top_1", label: "TCP Congestion", type: "topic", degree: 5, mentions: 7 },
    { id: "n_top_2", label: "Loss Functions", type: "topic", degree: 4, mentions: 5 },
    { id: "n_top_3", label: "Vector Search", type: "topic", degree: 3, mentions: 3 },
    { id: "n_top_4", label: "GGUF Inference", type: "topic", degree: 3, mentions: 4 },
    { id: "n_top_5", label: "Fast Recovery", type: "topic", degree: 2, mentions: 2 },
    { id: "n_top_6", label: "Gradients backpropagation", type: "topic", degree: 2, mentions: 3 },
    // Projects
    { id: "n_proj_1", label: "Semester Exam Review", type: "project", degree: 4, mentions: 4 },
    { id: "n_proj_2", label: "AI Core Research", type: "project", degree: 3, mentions: 3 },
    { id: "n_proj_3", label: "LocalMind OS Dev", type: "project", degree: 3, mentions: 4 },
    // People
    { id: "n_peop_1", label: "Dr. Tarun (Professor)", type: "person", degree: 3, mentions: 3 },
    { id: "n_peop_2", label: "Llama-cpp Team", type: "person", degree: 2, mentions: 2 },
    { id: "n_peop_3", label: "FAISS developers", type: "person", degree: 2, mentions: 1 },
    // Others
    { id: "n_oth_1", label: "Study Guide v1.0", type: "other", degree: 3, mentions: 2 },
    { id: "n_oth_2", label: "Latency Benchmark", type: "other", degree: 2, mentions: 1 }
  ],
  edges: [
    { source: "n_doc_1", target: "n_top_1", relation: "contains_topic", weight: 4 },
    { source: "n_doc_1", target: "n_top_5", relation: "details_state", weight: 3 },
    { source: "n_doc_1", target: "n_proj_1", relation: "tagged_under", weight: 2 },
    { source: "n_doc_1", target: "n_peop_1", relation: "assigned_by", weight: 3 },
    
    { source: "n_doc_2", target: "n_top_2", relation: "contains_topic", weight: 4 },
    { source: "n_doc_2", target: "n_top_6", relation: "details_state", weight: 3 },
    { source: "n_doc_2", target: "n_proj_2", relation: "tagged_under", weight: 2 },
    
    { source: "n_doc_3", target: "n_top_3", relation: "outlines_module", weight: 3 },
    { source: "n_doc_3", target: "n_top_4", relation: "outlines_module", weight: 3 },
    { source: "n_doc_3", target: "n_proj_3", relation: "tagged_under", weight: 3 },
    
    { source: "n_top_1", target: "n_top_5", relation: "subconcept", weight: 3 },
    { source: "n_top_2", target: "n_top_6", relation: "subconcept", weight: 3 },
    
    { source: "n_top_3", target: "n_top_4", relation: "integrated_in", weight: 2 },
    { source: "n_top_4", target: "n_peop_2", relation: "maintained_by", weight: 2 },
    { source: "n_top_3", target: "n_peop_3", relation: "maintained_by", weight: 2 },
    
    { source: "n_proj_1", target: "n_oth_1", relation: "generates", weight: 2 },
    { source: "n_proj_3", target: "n_oth_2", relation: "evaluates", weight: 2 },
    { source: "n_peop_1", target: "n_proj_1", relation: "mentors", weight: 2 },
    { source: "n_oth_1", target: "n_doc_1", relation: "cites", weight: 2 },
    { source: "n_oth_1", target: "n_doc_2", relation: "cites", weight: 2 }
  ]
};

// Group coordinates on canvas stage
const GROUP_ZONES = {
  doc: { x: 80, y: 72, width: 300, height: 248 },
  project: { x: 462, y: 72, width: 300, height: 248 },
  topic: { x: 844, y: 72, width: 300, height: 248 },
  person: { x: 224, y: 432, width: 320, height: 252 },
  other: { x: 676, y: 432, width: 320, height: 252 }
};

const TYPE_COLORS = {
  doc: "#d5b071",
  person: "#7bd3a7",
  project: "#71c7bb",
  topic: "#7c9fe6",
  other: "#8d96a7"
};

const TYPE_LABELS = {
  doc: "Documents",
  project: "Projects",
  topic: "Topics",
  person: "People",
  other: "Other"
};

// -------------------- App State Management --------------------
class AppStateManager {
  constructor() {
    this.vaultPassphrase = localStorage.getItem("lm_passphrase") || "";
    this.vaultLocked = this.vaultPassphrase ? true : false;
    this.activeTab = "landing";
    
    // Catalog state
    this.sourceFiles = JSON.parse(localStorage.getItem("lm_sources")) || [...INITIAL_SOURCES];
    this.totalChunks = this.sourceFiles.reduce((acc, f) => acc + f.chunks, 0);
    this.graphNodes = GRAPH_DATA.nodes.length;
    
    // Chat state
    this.messages = [];
    this.selectedScopeFiles = [];
    this.answerMode = "answer"; // answer, study_guide, flashcards, quiz
    this.topK = 6;
    this.trustMode = true;
    
    // Stats & activity
    this.recentQueries = [
      "Explain Slow Start vs Congestion Avoidance",
      "Derivative of Cross Entropy Loss",
      "Adam optimizer parameters explained",
      "MiniLM-L6 vector precision check"
    ];
    this.mostSearchedTopics = [
      { topic: "TCP Congestion States", count: 28 },
      { topic: "Loss Function Derivatives", count: 19 },
      { topic: "Local Vector Embedding", count: 14 },
      { topic: "CPU GGUF Speedups", count: 11 }
    ];
    this.weakTopics = ["TCP Congestion", "Loss Functions", "Fast Recovery", "Neural Nets"];
    
    // Graph View settings
    this.graphFilter = "all";
    this.graphSearch = "";
    this.graphDensity = 140;
    this.graphFocusNodeId = null;
    this.graphFocusActive = false;
  }

  saveSources() {
    localStorage.setItem("lm_sources", JSON.stringify(this.sourceFiles));
    this.totalChunks = this.sourceFiles.reduce((acc, f) => acc + f.chunks, 0);
  }

  savePassphrase(pwd) {
    this.vaultPassphrase = pwd;
    localStorage.setItem("lm_passphrase", pwd);
    this.vaultLocked = false;
  }
}

// Instantiate Global App State
const app = new AppStateManager();

// -------------------- UI Elements & Event Listeners --------------------
document.addEventListener("DOMContentLoaded", () => {
  initUI();
  setupEventListeners();
  renderAll();
});

function initUI() {
  // Check security state
  const gate = document.getElementById("security-gate");
  const title = document.getElementById("security-title");
  const desc = document.getElementById("security-description");
  const btn = document.getElementById("btn-security-submit");

  if (!app.vaultPassphrase) {
    // Setup Passphrase
    gate.classList.remove("hidden");
    title.innerText = "Initialize Local Vault";
    desc.innerText = "Set a passphrase to encrypt your persisted local knowledge base, activity logs, and vector coordinates.";
    btn.innerText = "Set Vault Passphrase";
  } else if (app.vaultLocked) {
    // Lock screen
    gate.classList.remove("hidden");
    title.innerText = "Vault Locked";
    desc.innerText = "Enter your secure passphrase to decrypt your offline environment and load database nodes.";
    btn.innerText = "Unlock Vault";
  } else {
    gate.classList.add("hidden");
  }

  // Set default values for sliders/toggles
  document.getElementById("chat-top-k").value = app.topK;
  document.getElementById("label-top-k").innerText = `${app.topK} sources`;
  
  if (app.trustMode) {
    document.getElementById("btn-toggle-trust-mode").classList.add("active");
  } else {
    document.getElementById("btn-toggle-trust-mode").classList.remove("active");
  }
}

function setupEventListeners() {
  // Navigation tabs
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.addEventListener("click", () => {
      const tabName = btn.getAttribute("data-tab");
      switchTab(tabName);
    });
  });

  // Quick launch CTA
  document.getElementById("btn-quick-demo").addEventListener("click", () => {
    switchTab("dashboard");
  });

  // Security gate submission
  document.getElementById("security-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const pwdInput = document.getElementById("vault-passphrase");
    const pwd = pwdInput.value.trim();
    if (!pwd) return;

    if (!app.vaultPassphrase) {
      // First setup
      app.savePassphrase(pwd);
      showToast("success", "Encrypted vault initialized successfully!");
      document.getElementById("security-gate").classList.add("hidden");
      pwdInput.value = "";
      updateVaultStatusUI();
    } else {
      // Unlock
      if (pwd === app.vaultPassphrase) {
        app.vaultLocked = false;
        showToast("success", "Vault decrypted. Loading memory matrices...");
        document.getElementById("security-gate").classList.add("hidden");
        pwdInput.value = "";
        updateVaultStatusUI();
      } else {
        showToast("error", "Incorrect passphrase. Decryption failed.");
        pwdInput.focus();
      }
    }
  });

  // Lock workspace
  document.getElementById("btn-vault-lock").addEventListener("click", () => {
    app.vaultLocked = true;
    initUI();
    showToast("info", "Workspace locked. RAM cache cleared.");
    updateVaultStatusUI();
  });

  // Ingest: File selection
  const browseBtn = document.getElementById("btn-browse-files");
  const fileUploader = document.getElementById("file-uploader");
  const dropzone = document.getElementById("dropzone");

  browseBtn.addEventListener("click", () => fileUploader.click());
  fileUploader.addEventListener("change", (e) => {
    const files = Array.from(e.target.files);
    if (files.length) handleIngestFiles(files);
  });

  // Drag over dropzone
  dropzone.addEventListener("dragenter", (e) => { e.preventDefault(); dropzone.classList.add("drag-over"); });
  dropzone.addEventListener("dragover", (e) => { e.preventDefault(); dropzone.classList.add("drag-over"); });
  dropzone.addEventListener("dragleave", (e) => { e.preventDefault(); dropzone.classList.remove("drag-over"); });
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("drag-over");
    const files = Array.from(e.dataTransfer.files);
    if (files.length) handleIngestFiles(files);
  });

  // Chat controls: Toggle trust mode
  document.getElementById("btn-toggle-trust-mode").addEventListener("click", (e) => {
    const btn = e.currentTarget;
    app.trustMode = !app.trustMode;
    btn.classList.toggle("active", app.trustMode);
    showToast("info", `Strict Trust Mode ${app.trustMode ? "Enabled" : "Disabled"}`);
  });

  // Chat controls: top_k slider
  document.getElementById("chat-top-k").addEventListener("input", (e) => {
    app.topK = parseInt(e.target.value);
    document.getElementById("label-top-k").innerText = `${app.topK} sources`;
  });

  // Chat controls: Mode selection
  document.querySelectorAll(".btn-mode-select").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".btn-mode-select").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      app.answerMode = btn.getAttribute("data-mode");
      showToast("info", `Switched to ${app.answerMode.replace("_", " ")} mode`);
    });
  });

  // Chat: Input sending
  const chatInput = document.getElementById("chat-input");
  const btnChatSend = document.getElementById("btn-chat-send");

  btnChatSend.addEventListener("click", () => submitChatPrompt());
  chatInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submitChatPrompt();
    }
  });

  // Chat: Starters
  document.querySelectorAll(".btn-starter-prompt").forEach(btn => {
    btn.addEventListener("click", () => {
      const prompt = btn.getAttribute("data-prompt");
      chatInput.value = prompt;
      submitChatPrompt();
    });
  });

  // Search Execute
  document.getElementById("btn-search-execute").addEventListener("click", () => executeVectorSearch());
  document.getElementById("search-query-input").addEventListener("keydown", (e) => {
    if (e.key === "Enter") executeVectorSearch();
  });
  document.getElementById("btn-search-clear").addEventListener("click", () => {
    document.getElementById("search-query-input").value = "";
    renderSearchResults([]);
  });

  // Graph filters
  document.getElementById("graph-search-input").addEventListener("input", (e) => {
    app.graphSearch = e.target.value.trim().toLowerCase();
    renderKnowledgeGraph();
  });
  document.getElementById("graph-type-filter").addEventListener("change", (e) => {
    app.graphFilter = e.target.value;
    renderKnowledgeGraph();
  });
  document.getElementById("graph-density-filter").addEventListener("change", (e) => {
    app.graphDensity = parseInt(e.target.value);
    renderKnowledgeGraph();
  });
  document.getElementById("btn-toggle-graph-focus").addEventListener("click", (e) => {
    app.graphFocusActive = !app.graphFocusActive;
    e.target.innerText = `Spotlight: ${app.graphFocusActive ? "On" : "Off"}`;
    e.target.classList.toggle("active", app.graphFocusActive);
    renderKnowledgeGraph();
  });
}

// -------------------- Ingestion logic simulator --------------------
function handleIngestFiles(files) {
  if (app.vaultLocked) {
    showToast("error", "Vault locked. Please authenticate first.");
    return;
  }

  const file = files[0]; // Process first file in mockup demo
  const allowed = [".pdf", ".txt", ".md", ".json", ".py", ".js", ".ts", ".tsx"];
  const extension = file.name.substring(file.name.lastIndexOf(".")).toLowerCase();
  
  if (!allowed.includes(extension)) {
    showToast("error", `Unsupported file format. Allowed: ${allowed.join(", ")}`);
    return;
  }

  // Run Animated Chunking/Vectorization
  const progressContainer = document.getElementById("ingest-progress-container");
  const fileNameLabel = document.getElementById("ingest-file-name");
  const phaseLabel = document.getElementById("ingest-phase");
  const percentageLabel = document.getElementById("ingest-percentage");
  const fill = document.getElementById("ingest-progress-fill");

  const statChunks = document.getElementById("ingest-stat-chunks");
  const statEmbeds = document.getElementById("ingest-stat-embeds");
  const statNodes = document.getElementById("ingest-stat-nodes");

  progressContainer.classList.remove("hidden");
  fileNameLabel.innerText = file.name;
  
  let percentage = 0;
  
  const phases = [
    { limit: 20, desc: "Reading file structural lines..." },
    { limit: 45, desc: "Slicing text with heading overlap..." },
    { limit: 70, desc: "Generating MiniLM-L6 vector embeddings..." },
    { limit: 90, desc: "Inserting matrices into local FAISS db..." },
    { limit: 100, desc: "Re-mapping entity nodes on graph stage..." }
  ];

  const interval = setInterval(() => {
    percentage += 2;
    fill.style.width = `${percentage}%`;
    percentageLabel.innerText = `${percentage}%`;

    // Find current phase description
    const phaseObj = phases.find(p => percentage <= p.limit);
    if (phaseObj) phaseLabel.innerText = phaseObj.desc;

    // Simulate incremental numbers
    statChunks.innerText = Math.round(percentage * 0.45);
    statEmbeds.innerText = Math.round(percentage * 0.45);
    statNodes.innerText = Math.round(percentage * 0.15);

    if (percentage >= 100) {
      clearInterval(interval);
      setTimeout(() => {
        progressContainer.classList.add("hidden");
        
        // Add new file to state sources
        const newChunks = Math.round(Math.random() * 25 + 15);
        const newSize = file.size;
        const kind = extension.replace(".", "");

        const newSource = {
          source_file: file.name,
          kind: kind,
          chunks: newChunks,
          sizeBytes: newSize,
          topics: [file.name.replace(extension, "") + " core"],
          description: `User-ingested ${kind.toUpperCase()} file loaded offline.`
        };

        app.sourceFiles.push(newSource);
        app.saveSources();

        // Add node in knowledge graph
        const docId = `n_user_doc_${Date.now()}`;
        GRAPH_DATA.nodes.push({
          id: docId,
          label: file.name,
          type: "doc",
          degree: 3,
          mentions: 3
        });
        
        // Dynamic links
        const targetTopicNode = GRAPH_DATA.nodes.find(n => n.type === "topic");
        if (targetTopicNode) {
          GRAPH_DATA.edges.push({
            source: docId,
            target: targetTopicNode.id,
            relation: "user_linked",
            weight: 3
          });
        }

        app.graphNodes = GRAPH_DATA.nodes.length;
        app.lastIndexed = "Just Now";

        showToast("success", `${file.name} successfully parsed & vectorized!`);
        renderAll();
      }, 500);
    }
  }, 50);
}

// -------------------- Vector Search simulator --------------------
function executeVectorSearch() {
  const query = document.getElementById("search-query-input").value.trim();
  if (!query) {
    showToast("error", "Please enter a conceptual query first.");
    return;
  }

  const denseOnly = document.getElementById("search-dense-only").checked;
  const useRerank = document.getElementById("search-enable-reranker").checked;

  showToast("info", "Searching FAISS offline vector matrix...");

  setTimeout(() => {
    // Filter matching chunks by keyword
    let matches = [];
    const queryLower = query.toLowerCase();

    // Map through pre-baked chunks
    SEARCH_CHUNKS.forEach(chunk => {
      let textMatch = chunk.text.toLowerCase().includes(queryLower);
      let titleMatch = chunk.source_file.toLowerCase().includes(queryLower);
      let pathMatch = chunk.section_path.some(p => p.toLowerCase().includes(queryLower));

      let multiplier = 1;
      if (titleMatch) multiplier = 1.25;
      if (pathMatch) multiplier = 1.15;

      let baseScore = chunk.score;
      if (textMatch || titleMatch || pathMatch) {
        baseScore = Math.min(0.99, baseScore + 0.1);
      } else {
        // Semantic proxy
        baseScore = Math.max(0.32, baseScore - Math.random() * 0.2);
      }

      let similarity = baseScore * multiplier;
      let rerankScore = useRerank ? Math.min(0.98, similarity * 1.05) : similarity;

      matches.push({
        ...chunk,
        score: similarity,
        retrieval_score: rerankScore
      });
    });

    // Sort by score
    matches.sort((a, b) => b.retrieval_score - a.retrieval_score);

    // Limit by search catalog count
    renderSearchResults(matches.slice(0, 4));
    showToast("success", `Retrieved ${matches.length} grounded chunks.`);
  }, 400);
}

function renderSearchResults(results) {
  const list = document.getElementById("search-results-list");
  if (!results.length) {
    list.innerHTML = `
      <div class="text-center py-12 text-zinc-500">
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="mx-auto mb-3 text-zinc-600"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
        <h5 class="text-sm font-semibold text-white">No active search results.</h5>
        <p class="text-xs max-w-sm mx-auto mt-2">Enter a query inside the search field to run similarity matching.</p>
      </div>
    `;
    return;
  }

  list.innerHTML = results.map(item => {
    const isOptimal = item.retrieval_score >= 0.85;
    const isHigh = item.retrieval_score >= 0.70 && item.retrieval_score < 0.85;
    const pillClass = isOptimal ? "status-pill" : isHigh ? "status-pill warn" : "status-pill danger";
    const pillLabel = isOptimal ? "Optimal match" : isHigh ? "Partial match" : "Weak match";

    return `
      <div class="metric-tile p-5 animate-rise space-y-3">
        <div class="flex items-center justify-between">
          <div class="flex items-center gap-2">
            <span class="tag font-semibold text-sky-400">${item.citation}</span>
            <span class="text-xs text-zinc-400 font-semibold">${item.source_file}</span>
          </div>
          <span class="${pillClass}">${pillLabel}</span>
        </div>
        <div class="text-xs text-zinc-500">
          Path: <strong class="text-white">${item.section_path.join(" > ")}</strong>
        </div>
        <p class="text-sm leading-6 text-zinc-300 mt-2 bg-white/1 p-3 rounded-[8px] border border-white/4">${highlightWords(item.text, document.getElementById("search-query-input").value)}</p>
        <div class="flex items-center justify-between text-[11px] text-zinc-500 pt-2 border-t border-white/4">
          <span>Dense Similarity: <strong class="text-white">${Math.round(item.score * 100)}%</strong></span>
          <span>Cross-Rerank: <strong class="text-sky-400">${Math.round(item.retrieval_score * 100)}%</strong></span>
          <span class="tag text-[9px] uppercase tracking-wider">${item.block_kind}</span>
        </div>
      </div>
    `;
  }).join("");
}

function highlightWords(text, query) {
  if (!query) return text;
  const terms = query.toLowerCase().split(/\s+/).filter(t => t.length > 2);
  let highlighted = text;
  
  terms.forEach(term => {
    const regex = new RegExp(`(${term})`, "gi");
    highlighted = highlighted.replace(regex, `<mark class="bg-sky-400/22 text-white border-b border-sky-400/50">$1</mark>`);
  });

  return highlighted;
}

// -------------------- Grounded RAG Chat simulator --------------------
function submitChatPrompt() {
  if (app.vaultLocked) {
    showToast("error", "Vault locked. Please authenticate first.");
    return;
  }

  const input = document.getElementById("chat-input");
  const prompt = input.value.trim();
  if (!prompt) return;

  // Add User message
  addChatMessage("user", prompt);
  input.value = "";
  app.recentQueries.unshift(prompt);
  if (app.recentQueries.length > 5) app.recentQueries.pop();

  // Typing indicator
  const indicator = document.getElementById("chat-typing-indicator");
  indicator.classList.remove("hidden");
  
  // Dynamic RAG responses based on queries
  setTimeout(() => {
    indicator.classList.add("hidden");
    const matchedResponse = evaluateRAGResponse(prompt);
    addChatMessage("assistant", matchedResponse);
    
    // Update stats
    document.getElementById("chat-stat-messages").innerText = app.messages.length;
    document.getElementById("chat-stat-sources").innerText = app.messages.reduce((acc, m) => acc + (m.sources?.length || 0), 0);
    document.getElementById("chat-stat-grounded").innerText = app.messages.filter(m => m.evidenceStatus === "grounded").length;
  }, 1200);
}

function evaluateRAGResponse(prompt) {
  const query = prompt.toLowerCase();
  
  // 1. Check if scope contains uploaded documents
  const scopedFiles = app.selectedScopeFiles;
  const hasScope = scopedFiles.length > 0;
  
  // Let's check matching files in scope
  const matchesTCP = !hasScope || scopedFiles.includes("lecture_notes_tcp.pdf");
  const matchesDL = !hasScope || scopedFiles.includes("deep_learning_course.md");
  const matchesPlan = !hasScope || scopedFiles.includes("project_plan_local_rag.json");

  // Strict Trust Mode refusal trigger
  const isGeneralQuery = !query.includes("tcp") && !query.includes("congestion") && !query.includes("slow start") && 
                         !query.includes("entropy") && !query.includes("mse") && !query.includes("loss") && 
                         !query.includes("learning") && !query.includes("rerank") && !query.includes("quantization") &&
                         !query.includes("rag") && !query.includes("revision") && !query.includes("plan");

  if (app.trustMode && isGeneralQuery) {
    return {
      text: "The local vector database contains **insufficient grounded evidence** to confidently answer this query. To prevent model hallucination and guarantee trust parameters, I have declined to guess.",
      evidenceStatus: "insufficient",
      confidence: 0.18,
      confidenceLabel: "low",
      sources: [],
      trustMode: true,
      followUpQuestion: "Would you like to scope the query to a specific file or ingest new materials covering this subject?"
    };
  }

  // Preloaded Answers
  if (query.includes("tcp") && matchesTCP) {
    const tcpSources = SEARCH_CHUNKS.filter(c => c.source_file === "lecture_notes_tcp.pdf");
    
    if (app.answerMode === "answer") {
      return {
        text: "According to your net lecture notes, the **TCP congestion window (cwnd)** dynamics behave as follows:\n\n1. **Slow Start Phase**: cwnd starts at 1 MSS and doubles every Round Trip Time (RTT), resulting in exponential window size expansion [1]. This progression continues until cwnd reaches the slow start threshold (`ssthresh`).\n2. **Threshold Reset**: If packet loss occurs, `ssthresh` drops to half of the current cwnd, and cwnd resets to 1 MSS, reverting to standard Tahoe slow-start coordinates [1].\n3. **Fast Recovery (TCP Reno)**: Reno optimizes Tahoe's throughput drop by introducing Fast Recovery [2]. Upon receiving three duplicate ACKs, it sets `ssthresh = cwnd/2` and inflates cwnd to `ssthresh + 3 * MSS`, retransmitting the lost segment without dropping back to 1 MSS [2].\n4. **Actual Window Constraints**: The total transmission window is restricted by the formula `min(cwnd, rwnd)` [3].",
        evidenceStatus: "grounded",
        confidence: 0.95,
        confidenceLabel: "high",
        sources: tcpSources,
        trustMode: app.trustMode
      };
    } else if (app.answerMode === "study_guide") {
      return {
        text: "### Study Guide: TCP Congestion Windows",
        answerMode: "study_guide",
        studyGuide: {
          coreIdea: "Congestion control coordinates sender window sizes to prevent overloading intermediate routers, distinct from flow control (which protects the receiver).",
          evidence: [
            "Slow Start doubles cwnd every RTT. (slide 14)",
            "Loss resets cwnd to 1 MSS (Tahoe) or ssthresh + 3 (Reno Fast Recovery)."
          ],
          recall: [
            "What is the starting size of cwnd in Slow Start?",
            "How does TCP Reno optimize Tahoe's timeout recovery?"
          ]
        },
        sources: tcpSources.slice(0, 2),
        evidenceStatus: "grounded",
        confidence: 0.92,
        confidenceLabel: "high"
      };
    } else if (app.answerMode === "flashcards") {
      return {
        text: "Interactive flashcards generated from `lecture_notes_tcp.pdf`:",
        answerMode: "flashcards",
        flashcards: [
          { q: "What is Slow Start starting window?", a: "1 MSS (Maximum Segment Size)." },
          { q: "What limits the sender transmission window?", a: "The minimum of congestion window (cwnd) and receiver window (rwnd)." },
          { q: "What triggers Fast Recovery in TCP Reno?", a: "Receiving 3 duplicate ACKs." }
        ],
        sources: tcpSources.slice(0, 1),
        evidenceStatus: "grounded",
        confidence: 0.89,
        confidenceLabel: "high"
      };
    } else if (app.answerMode === "quiz") {
      return {
        text: "Quick check quiz on TCP networking states:",
        answerMode: "quiz",
        quiz: {
          question: "When three duplicate ACKs are received, what does TCP Reno set cwnd to?",
          options: [
            "1 MSS (Full Reset)",
            "ssthresh + 3 * MSS (Fast Recovery)",
            "Half of the original cwnd",
            "Unlimited buffer capacity"
          ],
          correctIdx: 1,
          explanation: "Upon receiving three duplicate ACKs, TCP Reno sets ssthresh = cwnd / 2, and sets cwnd = ssthresh + 3 * MSS to inflate the window before retransmitting, bypassing the drop to 1 MSS."
        },
        sources: tcpSources.slice(0, 2),
        evidenceStatus: "grounded",
        confidence: 0.94,
        confidenceLabel: "high"
      };
    }
  }

  if ((query.includes("cross entropy") || query.includes("mse") || query.includes("loss")) && matchesDL) {
    const dlSources = SEARCH_CHUNKS.filter(c => c.source_file === "deep_learning_course.md");

    if (app.answerMode === "answer") {
      return {
        text: "Based on the Deep Learning Course materials, comparing **Cross-Entropy** and **Mean Squared Error (MSE)** reveals the following:\n\n1. **Binary Cross-Entropy Loss (BCE)**: Expressed as `L = -[y*log(p) + (1-y)*log(1-p)]`. When combined with a sigmoid layer, the derivative with respect to pre-activation activation `z` simplifies to `dL/dz = p - y` [4].\n2. **No Gradient Saturation**: Because the gradient `p - y` is linear and directly represents target error, backpropagation operates smoothly even at extreme activation ranges, avoiding training freezes [4].\n3. **MSE Loss Saturation**: MSE calculates squared deviation `sum((y_pred - y_true)^2)` [5]. However, combined with sigmoid outputs, the derivative includes the term `p * (1 - p)`. If the network predicts incorrectly with high confidence (e.g. `p` close to 0 but true label is 1), the derivative term `p*(1-p)` approaches zero [5]. This triggers gradient saturation, causing weights to stop updating entirely.",
        evidenceStatus: "grounded",
        confidence: 0.93,
        confidenceLabel: "high",
        sources: dlSources,
        trustMode: app.trustMode
      };
    } else if (app.answerMode === "study_guide") {
      return {
        text: "### Study Guide: Backprop Loss Gradients",
        answerMode: "study_guide",
        studyGuide: {
          coreIdea: "Cross-Entropy avoids gradient saturation by mathematically canceling out sigmoid derivative terms inside backprop equations, unlike MSE.",
          evidence: [
            "BCE pre-activation derivative: dL/dz = p - y.",
            "MSE derivative contains p*(1-p), leading to backprop stalls on confident errors."
          ],
          recall: [
            "Why does gradient saturation freeze learning?",
            "What is the mathematical definition of Binary Cross Entropy?"
          ]
        },
        sources: dlSources.slice(0, 2),
        evidenceStatus: "grounded",
        confidence: 0.91,
        confidenceLabel: "high"
      };
    } else if (app.answerMode === "flashcards") {
      return {
        text: "Interactive flashcards compiled from `deep_learning_course.md`:",
        answerMode: "flashcards",
        flashcards: [
          { q: "What is the BCE derivative prior to Sigmoid?", a: "dL/dz = p - y." },
          { q: "Why is MSE poor for sigmoid classification?", a: "Sigmoid derivative p*(1-p) stalls gradients when predicting incorrectly with high confidence." }
        ],
        sources: dlSources.slice(0, 1),
        evidenceStatus: "grounded",
        confidence: 0.88,
        confidenceLabel: "high"
      };
    } else if (app.answerMode === "quiz") {
      return {
        text: "Quick check quiz on loss gradients:",
        answerMode: "quiz",
        quiz: {
          question: "Why does Cross Entropy loss bypass learning saturation with sigmoid classifiers?",
          options: [
            "It drops activation functions entirely.",
            "The Sigmoid derivative term p*(1-p) is mathematically canceled out, leaving a stable gradient p - y.",
            "It increases the learning rate automatically.",
            "It requires unquantized double-precision weights."
          ],
          correctIdx: 1,
          explanation: "Cross-entropy derivative is dL/dz = p - y. Sigmoid's derivative term p*(1-p) is elegantly canceled out from the denominator, preserving linear learning steps."
        },
        sources: dlSources.slice(0, 2),
        evidenceStatus: "grounded",
        confidence: 0.95,
        confidenceLabel: "high"
      };
    }
  }

  // 7-day revision plan query
  if (query.includes("revision") || query.includes("plan") || query.includes("schedule")) {
    const hybridSources = SEARCH_CHUNKS.slice(0, 4);

    return {
      text: "### Grounded 7-Day Revision Plan\nBased on your weak topics (`TCP Congestion`, `Loss Functions`, `Fast Recovery`), here is a grounded plan to prepare:\n\n* **Days 1-2: Network Transports**\n  - Focus on Slow Start doubling cwnd every RTT [1].\n  - Compare Tahoe full resets to Reno Fast Recovery `ssthresh + 3` states [2].\n  - Check rwnd flow controls [3].\n* **Days 3-4: Neural Architectures**\n  - Study gradient saturation in classification networks using MSE [5].\n  - Master Binary Cross-Entropy derivatives `dL/dz = p - y` [4].\n* **Days 5-6: System Pipelines**\n  - Review local RAG systems, checking markdown hierarchical overlaps [7].\n  - Study 4-bit Q4_K_M cpu quantization latencies [8].\n* **Day 7: Simulation Checks**\n  - Execute search queries to evaluate reranker thresholds.",
      evidenceStatus: "grounded",
      confidence: 0.90,
      confidenceLabel: "high",
      sources: hybridSources,
      trustMode: app.trustMode
    };
  }

  // If in trust mode but matches partially
  if (app.trustMode) {
    return {
      text: "The local database returned only **partial evidence** matching your concepts. In strict Trust Mode, I can formulate an extractive outline but encourage you to verify cited chunks.",
      evidenceStatus: "limited",
      confidence: 0.54,
      confidenceLabel: "medium",
      sources: SEARCH_CHUNKS.slice(0, 2),
      trustMode: true,
      followUpQuestion: "Would you like to search for a specific term or upload a dedicated text file?"
    };
  }

  // Default response if trust mode is OFF
  return {
    text: `Grounded answer synthesized using fallback coordinates. Your question was: "${prompt}".\n\n1. MiniLM vector search returned relevant segments from your files.\n2. In local-first offline chat, the response is processed inside the sandboxed llama-cpp thread without leaking metadata. Please scope parameters to get exact references.`,
    evidenceStatus: "limited",
    confidence: 0.62,
    confidenceLabel: "medium",
    sources: SEARCH_CHUNKS.slice(2, 4),
    trustMode: false
  };
}

function addChatMessage(role, contentObj) {
  const stream = document.getElementById("chat-conversation-stream");
  const empty = stream.querySelector(".empty-chat-state");
  if (empty) empty.remove();

  const msgId = `msg_${Date.now()}`;
  
  let html = "";
  let roleLabel = role === "user" ? "You" : "Assistant";
  let bubbleClass = role === "user" ? "message-bubble user animate-rise" : "message-bubble animate-rise";

  if (role === "user") {
    html = `
      <div class="${bubbleClass}" id="${msgId}">
        <div class="bubble-header">
          <span class="bubble-role">${roleLabel}</span>
          <span class="tag">Offline Sandbox</span>
        </div>
        <p class="bubble-text">${contentObj}</p>
      </div>
    `;
    stream.insertAdjacentHTML("beforeend", html);
    stream.scrollTop = stream.scrollHeight;
    
    // Add user message to state
    app.messages.push({ id: msgId, role: "user", text: contentObj });
  } else {
    // Assistant typewriter and templates
    const isStudy = contentObj.answerMode === "study_guide";
    const isFlash = contentObj.answerMode === "flashcards";
    const isQuiz = contentObj.answerMode === "quiz";

    let chips = "";
    if (contentObj.sources?.length) chips += `<span class="tag">${contentObj.sources.length} sources</span>`;
    
    const confidenceClass = contentObj.confidenceLabel === "high" ? "status-pill" : contentObj.confidenceLabel === "medium" ? "status-pill warn" : "status-pill danger";
    const confidenceText = contentObj.evidenceStatus === "grounded" ? "Grounded" : contentObj.evidenceStatus === "limited" ? "Partial" : "Insufficient";
    chips += `<span class="${confidenceClass}">${confidenceText} Evidence</span>`;

    html = `
      <div class="${bubbleClass}" id="${msgId}">
        <div class="bubble-header">
          <span class="bubble-role">${roleLabel}</span>
          <div class="bubble-meta-chips">${chips}</div>
        </div>
        
        <!-- Standard text area -->
        <p class="bubble-text" id="txt_${msgId}"></p>
        
        <!-- Custom mode wrappers -->
        <div class="study-guide-placeholder hidden" id="study_${msgId}"></div>
        <div class="flashcards-placeholder hidden" id="flash_${msgId}"></div>
        <div class="quiz-placeholder hidden" id="quiz_${msgId}"></div>

        <!-- Corrective next step block -->
        ${contentObj.followUpQuestion ? `
          <div class="refusal-block">
            <span class="refusal-title">Next Recommended Step</span>
            <p class="refusal-text">${contentObj.followUpQuestion}</p>
          </div>
        ` : ""}
      </div>
    `;
    stream.insertAdjacentHTML("beforeend", html);
    stream.scrollTop = stream.scrollHeight;

    // Save bot message to state
    app.messages.push({ 
      id: msgId, 
      role: "assistant", 
      text: contentObj.text,
      sources: contentObj.sources,
      evidenceStatus: contentObj.evidenceStatus
    });

    // Run Typewriter
    let txtElement = document.getElementById(`txt_${msgId}`);
    let text = contentObj.text;
    let i = 0;
    
    // Replace citations with clickable marks
    const formattedText = text.replace(/\[(\d+)\]/g, `<span class="citation-mark" onclick="inspectCitation($1)">$1</span>`);

    // In a mockup, we can output fast
    const timer = setInterval(() => {
      txtElement.innerHTML = formattedText.substring(0, i);
      stream.scrollTop = stream.scrollHeight;
      i += 6;
      if (i >= formattedText.length) {
        clearInterval(timer);
        txtElement.innerHTML = formattedText;
        
        // Load custom templates after typewriter
        if (isStudy) renderStudyGuideTemplate(contentObj.studyGuide, `study_${msgId}`);
        if (isFlash) renderFlashcardTemplate(contentObj.flashcards, `flash_${msgId}`);
        if (isQuiz) renderQuizTemplate(contentObj.quiz, `quiz_${msgId}`);
      }
    }, 15);
  }
}

// Render custom widgets
function renderStudyGuideTemplate(guide, containerId) {
  const container = document.getElementById(containerId);
  container.classList.remove("hidden");
  container.innerHTML = `
    <div class="study-guide-container animate-rise">
      <div class="study-guide-title">Structured Study Outline</div>
      <div class="study-section">
        <span class="study-section-header">Core Idea</span>
        <p class="study-section-body">${guide.coreIdea}</p>
      </div>
      <div class="study-section">
        <span class="study-section-header">Grounded Facts</span>
        <ul class="study-section-body space-y-1" style="list-style: disc; padding-left: 18px;">
          ${guide.evidence.map(e => `<li>${e}</li>`).join("")}
        </ul>
      </div>
      <div class="study-section">
        <span class="study-section-header">Recall Review checks</span>
        <ul class="study-section-body space-y-1" style="list-style: circle; padding-left: 18px; color: var(--accent);">
          ${guide.recall.map(r => `<li>${r}</li>`).join("")}
        </ul>
      </div>
    </div>
  `;
}

function renderFlashcardTemplate(cards, containerId) {
  const container = document.getElementById(containerId);
  container.classList.remove("hidden");
  container.innerHTML = `
    <div class="flashcards-wrapper animate-rise">
      ${cards.map((card, idx) => `
        <div class="flashcard-3d-scene" onclick="this.classList.toggle('flipped')">
          <div class="flashcard-inner">
            <div class="card-face card-face-front">
              <span class="eyebrow" style="font-size:8px;">Question</span>
              <p class="text-sm font-semibold mt-2">${card.q}</p>
              <span class="card-hint">Click to flip</span>
            </div>
            <div class="card-face card-face-back">
              <span class="eyebrow" style="font-size:8px; color:#fff;">Grounded fact</span>
              <p class="text-xs mt-2 leading-relaxed">${card.a}</p>
              <span class="card-hint">Click to flip</span>
            </div>
          </div>
        </div>
      `).join("")}
    </div>
  `;
}

function renderQuizTemplate(quiz, containerId) {
  const container = document.getElementById(containerId);
  container.classList.remove("hidden");
  
  window.currentQuiz = quiz;
  
  container.innerHTML = `
    <div class="quiz-widget animate-rise">
      <div class="quiz-question">${quiz.question}</div>
      <div class="quiz-options-list">
        ${quiz.options.map((opt, idx) => `
          <button type="button" class="quiz-option-btn" data-index="${idx}" onclick="selectQuizOption(this, ${idx})">
            ${opt}
          </button>
        `).join("")}
      </div>
      <button type="button" class="btn-primary w-full mt-4 py-2" onclick="gradeQuizAnswer('${containerId}')">Submit Answer</button>
      <div class="quiz-explanation-box hidden" id="expl_${containerId}">
        <strong>Grounded explanation:</strong>
        <p class="mt-1">${quiz.explanation}</p>
      </div>
    </div>
  `;
}

function selectQuizOption(btn, index) {
  const list = btn.parentElement;
  list.querySelectorAll(".quiz-option-btn").forEach(b => b.classList.remove("selected"));
  btn.classList.add("selected");
  window.selectedQuizIndex = index;
}

function gradeQuizAnswer(containerId) {
  if (window.selectedQuizIndex === undefined) {
    showToast("error", "Please select an option first.");
    return;
  }

  const container = document.getElementById(containerId);
  const correctIdx = window.currentQuiz.correctIdx;
  const selectedIdx = window.selectedQuizIndex;

  container.querySelectorAll(".quiz-option-btn").forEach((btn, idx) => {
    btn.classList.add("graded");
    btn.disabled = true;
    if (idx === correctIdx) {
      btn.classList.add("correct-glow");
    } else if (idx === selectedIdx) {
      btn.classList.add("incorrect-glow");
    }
  });

  // Show explanation
  document.getElementById(`expl_${containerId}`).classList.remove("hidden");

  if (selectedIdx === correctIdx) {
    showToast("success", "Correct! Explanations parsed from cited notes.");
  } else {
    showToast("error", "Incorrect answer. Check the evidence explanation.");
  }

  // Clear states
  window.selectedQuizIndex = undefined;
}

// Inspect Citation Details inside Sidebar Evidence Panel
function inspectCitation(id) {
  const panel = document.getElementById("evidence-inspector-panel");
  const empty = document.getElementById("graph-inspector-empty");
  const cnt = document.getElementById("evidence-panel-content");

  const chunk = SEARCH_CHUNKS.find(c => c.citation === `[${id}]`);
  if (!chunk) return;

  document.getElementById("evidence-citation-id").innerText = `[Citation ${id}]`;
  document.getElementById("evidence-confidence").innerText = `Confidence: ${Math.round(chunk.score * 100)}%`;
  document.getElementById("evidence-origin-file").innerText = chunk.source_file;
  document.getElementById("evidence-section-path").innerText = chunk.section_path.join(" > ");
  document.getElementById("evidence-text-snippet").innerText = chunk.text;

  cnt.classList.remove("hidden");
  
  // Highlight citation panel
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  showToast("info", `Inspecting citation evidence for [${id}]`);
}

// -------------------- SVG Knowledge Graph Renderer --------------------
function renderKnowledgeGraph() {
  const svg = document.getElementById("graph-stage-svg");
  svg.innerHTML = "";

  const filter = app.graphFilter;
  const density = app.graphDensity;
  const search = app.graphSearch;

  // Filter nodes
  const filteredNodes = GRAPH_DATA.nodes.filter(n => {
    const typeMatch = filter === "all" || n.type === filter;
    const searchMatch = !search || n.label.toLowerCase().includes(search);
    return typeMatch && searchMatch;
  });

  const filteredNodeIds = new Set(filteredNodes.map(n => n.id));

  // Filter edges based on visible nodes
  const candidateEdges = GRAPH_DATA.edges.filter(e => {
    return filteredNodeIds.has(e.source) && filteredNodeIds.has(e.target);
  }).slice(0, density);

  // Position nodes inside group zones (mimicking GraphView.tsx buildLayout)
  const positionedNodes = [];
  const grouped = {};
  filteredNodes.forEach(n => {
    if (!grouped[n.type]) grouped[n.type] = [];
    grouped[n.type].push(n);
  });

  Object.keys(GROUP_ZONES).forEach((type, typeIndex) => {
    const zone = GROUP_ZONES[type];
    const centerX = zone.x + zone.width / 2;
    const centerY = zone.y + zone.height / 2;
    const group = grouped[type] || [];

    group.forEach((node, index) => {
      // Math formulas matching react layout
      const radius = Math.min(24, Math.max(12, 11 + node.mentions * 1.5));
      if (index === 0) {
        positionedNodes.push({ ...node, x: centerX, y: centerY, radius });
        return;
      }

      const ring = Math.floor(Math.sqrt(index)) + 1;
      const slots = Math.max(6, ring * 6);
      const positionInRing = (index - 1) % slots;
      const angle = ((positionInRing / slots) * Math.PI * 2) + typeIndex * 0.32;
      const offsetX = Math.cos(angle) * ring * 54 * 1.1;
      const offsetY = Math.sin(angle) * ring * 46;

      positionedNodes.push({
        ...node,
        x: Math.min(zone.x + zone.width - 24, Math.max(zone.x + 24, centerX + offsetX)),
        y: Math.min(zone.y + zone.height - 24, Math.max(zone.y + 24, centerY + offsetY)),
        radius
      });
    });
  });

  const nodesById = {};
  positionedNodes.forEach(n => nodesById[n.id] = n);

  // Spotlight scoping check
  const focusNodeId = app.graphFocusNodeId;
  const isFocusActive = app.graphFocusActive && focusNodeId;
  
  // Set of connected nodes in spotlight
  const activeFocusIds = new Set();
  if (isFocusActive) {
    activeFocusIds.add(focusNodeId);
    candidateEdges.forEach(e => {
      if (e.source === focusNodeId) activeFocusIds.add(e.target);
      if (e.target === focusNodeId) activeFocusIds.add(e.source);
    });
  }

  // Draw background grids & boxes
  let svgContent = `
    <rect width="1220" height="780" rx="20" fill="#050b14"/>
    <pattern id="grid" width="32" height="32" patternUnits="userSpaceOnUse">
      <path d="M 32 0 L 0 0 0 32" fill="none" stroke="rgba(148,163,184,0.04)" stroke-width="1" />
    </pattern>
    <rect width="1220" height="780" fill="url(#grid)" />
  `;

  // Draw Group bounding rectangles
  Object.keys(GROUP_ZONES).forEach(type => {
    const zone = GROUP_ZONES[type];
    const count = positionedNodes.filter(n => n.type === type).length;
    svgContent += `
      <g opacity="0.8">
        <rect x="${zone.x}" y="${zone.y}" width="${zone.width}" height="${zone.height}" rx="20" fill="rgba(255,255,255,0.01)" stroke="rgba(255,255,255,0.04)" stroke-dasharray="4 6"/>
        <text x="${zone.x + 16}" y="${zone.y + 24}" fill="rgba(255,255,255,0.4)" font-size="11" font-weight="600" font-family="var(--font-display)" letter-spacing="0.1em">${TYPE_LABELS[type].toUpperCase()}</text>
        <text x="${zone.x + zone.width - 24}" y="${zone.y + 24}" fill="rgba(255,255,255,0.25)" font-size="10">${count}</text>
      </g>
    `;
  });

  // Draw Edges (curved paths)
  candidateEdges.forEach(edge => {
    const sourceNode = nodesById[edge.source];
    const targetNode = nodesById[edge.target];
    if (!sourceNode || !targetNode) return;

    // Quadratic bezier curve calculation matching desktop math
    const dx = targetNode.x - sourceNode.x;
    const dy = targetNode.y - sourceNode.y;
    const distance = Math.hypot(dx, dy) || 1;
    const normalX = -dy / distance;
    const normalY = dx / distance;
    const curve = Math.min(distance * 0.12, 40) * (sourceNode.x < targetNode.x ? 1 : -1);
    
    const cx = (sourceNode.x + targetNode.x) / 2 + normalX * curve;
    const cy = (sourceNode.y + targetNode.y) / 2 + normalY * curve;

    let stroke = "rgba(125, 146, 173, 0.28)";
    let opacity = 0.65;
    let strokeWidth = 1 + edge.weight * 0.35;

    // Highlight edge in spotlight
    if (isFocusActive) {
      const isSelected = edge.source === focusNodeId || edge.target === focusNodeId;
      stroke = isSelected ? "rgba(116, 198, 157, 0.95)" : "rgba(71, 85, 105, 0.08)";
      opacity = isSelected ? 0.95 : 0.1;
      if (isSelected) strokeWidth = 2.4;
    }

    svgContent += `
      <path d="M ${sourceNode.x} ${sourceNode.y} Q ${cx} ${cy} ${targetNode.x} ${targetNode.y}" 
            fill="none" 
            stroke="${stroke}" 
            stroke-width="${strokeWidth}" 
            opacity="${opacity}" />
    `;
  });

  // Draw Nodes
  positionedNodes.forEach(node => {
    const isPinned = node.id === focusNodeId;
    const color = TYPE_COLORS[node.type];
    
    let radius = node.radius;
    let opacity = 1;
    let stroke = "rgba(255,255,255,0.15)";
    let strokeWidth = 1.2;

    if (isFocusActive) {
      const inScope = activeFocusIds.has(node.id);
      opacity = inScope ? 1 : 0.22;
      if (inScope) stroke = "rgba(255,255,255,0.45)";
    }

    if (isPinned) {
      radius += 4;
      stroke = "#fff";
      strokeWidth = 2.2;
    }

    svgContent += `
      <g class="graph-svg-node" transform="translate(${node.x}, ${node.y})" opacity="${opacity}" onclick="inspectGraphNode('${node.id}')" style="cursor:pointer;">
        <!-- Glowing aura for pinned node -->
        ${isPinned ? `<circle r="${radius + 10}" fill="none" stroke="rgba(255,255,255,0.06)" stroke-width="1.2" stroke-dasharray="4 6"/>` : ""}
        
        <circle r="${radius}" fill="${color}" fill-opacity="0.14" stroke="${color}" stroke-width="1" />
        <circle r="${Math.max(4, radius - 6)}" fill="${color}" stroke="${stroke}" stroke-width="${strokeWidth}" />
        <text y="3" text-anchor="middle" fill="#fff" font-size="8" font-weight="700">${node.degree}</text>
        
        <!-- Node Label -->
        <g transform="translate(0, ${radius + 15})">
          <rect x="-50" y="-10" width="100" height="20" rx="10" fill="rgba(8,15,25,0.72)" stroke="rgba(255,255,255,0.04)" stroke-width="0.8" />
          <text text-anchor="middle" fill="${isPinned ? '#fff' : '#d7deea'}" font-size="9" font-weight="${isPinned ? '600' : 'normal'}">${node.label.substring(0, 16)}</text>
        </g>
      </g>
    `;
  });

  svg.innerHTML = svgContent;

  // Update Graph counter text tag
  document.getElementById("graph-counter-tag").innerText = `${positionedNodes.length} nodes | ${candidateEdges.length} connections`;
}

function inspectGraphNode(nodeId) {
  app.graphFocusNodeId = nodeId;
  
  const empty = document.getElementById("graph-inspector-empty");
  const cnt = document.getElementById("graph-inspector-content");
  
  const node = GRAPH_DATA.nodes.find(n => n.id === nodeId);
  if (!node) return;

  empty.classList.add("hidden");
  cnt.classList.remove("hidden");

  document.getElementById("inspector-node-type").innerText = node.type;
  document.getElementById("inspector-node-degree").innerText = `${node.degree} connections`;
  document.getElementById("inspector-node-label").innerText = node.label;
  
  let typeDetail = "Registered element inside the secure sandbox.";
  if (node.type === "doc") typeDetail = "Indexed knowledge file. Contains heading overlapping text chunks parsed locally.";
  if (node.type === "topic") typeDetail = "Entity concept mapped semantically across documents.";
  if (node.type === "project") typeDetail = "Active execution lane tagging context references.";
  document.getElementById("inspector-node-desc").innerText = typeDetail;

  // Find linked connections
  const list = document.getElementById("inspector-relations-list");
  const links = GRAPH_DATA.edges.filter(e => e.source === nodeId || e.target === nodeId);

  list.innerHTML = links.map(link => {
    const otherId = link.source === nodeId ? link.target : link.source;
    const otherNode = GRAPH_DATA.nodes.find(n => n.id === otherId);
    if (!otherNode) return "";

    return `
      <div class="flex items-center justify-between p-2 rounded-[8px] bg-white/2 border border-white/4 text-xs">
        <div>
          <span class="text-zinc-500 font-semibold block text-[10px] uppercase">${link.relation.replace("_", " ")}</span>
          <strong class="text-white mt-1 block">${otherNode.label}</strong>
        </div>
        <span class="tag text-[9px]">W: ${link.weight}</span>
      </div>
    `;
  }).join("");

  renderKnowledgeGraph(); // Redraw with highlights
}

// -------------------- Workspace tab switcher --------------------
function switchTab(tabId) {
  if (app.vaultLocked && tabId !== "landing") {
    showToast("error", "Vault locked. Please authenticate first.");
    return;
  }

  app.activeTab = tabId;

  // Update tabs visibility
  document.querySelectorAll(".tab-pane").forEach(pane => {
    pane.classList.remove("active");
  });
  const activePane = document.getElementById(`tab-${tabId}`);
  if (activePane) activePane.classList.add("active");

  // Update sidebar active button
  document.querySelectorAll(".nav-item").forEach(btn => {
    btn.classList.remove("active");
    if (btn.getAttribute("data-tab") === tabId) {
      btn.classList.add("active");
    }
  });

  // Update Title in header
  const title = document.getElementById("current-tab-title");
  const eyebrow = document.querySelector(".current-tab-eyebrow");
  
  if (tabId === "landing") {
    title.innerText = "Showcase Home";
    eyebrow.innerText = "LocalMind OS";
  } else {
    const cleanName = tabId.charAt(0).toUpperCase() + tabId.slice(1).replace("_", " ");
    title.innerText = `${cleanName} Workspace`;
    eyebrow.innerText = "Interactive Simulator";
  }

  // Refresh tab-specific renderings
  if (tabId === "dashboard") renderDashboardData();
  if (tabId === "upload") renderCatalog();
  if (tabId === "chat") renderChatScopeSelector();
  if (tabId === "graph") {
    renderKnowledgeGraph();
    // Reset inspector
    document.getElementById("graph-inspector-empty").classList.remove("hidden");
    document.getElementById("graph-inspector-content").classList.add("hidden");
  }
}

// -------------------- Global State Renderers --------------------
function renderAll() {
  updateVaultStatusUI();
  renderDashboardData();
  renderCatalog();
  renderChatScopeSelector();
}

function updateVaultStatusUI() {
  const statusBlock = document.querySelector(".vault-status");
  const title = statusBlock.querySelector(".status-title");
  const sub = statusBlock.querySelector(".status-sub");
  const icon = statusBlock.querySelector("svg");

  if (app.vaultLocked) {
    statusBlock.classList.remove("unlocked");
    title.innerText = "Vault Locked";
    sub.innerText = "passphrase enabled";
    icon.innerHTML = `<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path>`;
  } else {
    statusBlock.classList.add("unlocked");
    title.innerText = "Vault Open";
    sub.innerText = "active sandbox memory";
    icon.innerHTML = `<rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 0-10 0v4"></path>`;
  }
}

function renderDashboardData() {
  document.getElementById("stat-indexed-files").innerText = app.sourceFiles.length;
  document.getElementById("stat-total-chunks").innerText = app.totalChunks;
  document.getElementById("stat-graph-nodes").innerText = app.graphNodes;
  document.getElementById("stat-last-indexed").innerText = app.lastIndexed;

  document.getElementById("stat-recent-queries-count").innerText = app.recentQueries.length;
  document.getElementById("stat-weak-topics-count").innerText = app.weakTopics.length;

  // Render recent queries list
  const queriesList = document.getElementById("recent-queries-list");
  queriesList.innerHTML = app.recentQueries.map(q => `
    <div class="rounded-[12px] border border-white/6 bg-white/1 p-3 text-xs text-zinc-300">
      ${q}
    </div>
  `).join("");

  // Render top topics
  const topicsList = document.getElementById("top-topics-list");
  topicsList.innerHTML = app.mostSearchedTopics.map(t => `
    <div class="flex items-center justify-between rounded-[12px] border border-white/6 bg-white/1 px-4 py-3">
      <span class="text-xs text-zinc-200">${t.topic}</span>
      <span class="tag text-[9px]">${t.count} hits</span>
    </div>
  `).join("");

  // Render weak topics chips
  const chipsList = document.getElementById("weak-topics-chips");
  chipsList.innerHTML = app.weakTopics.map(t => `<span class="tag text-[10px]">${t}</span>`).join("");
}

function renderCatalog() {
  document.getElementById("catalog-count-badge").innerText = `${app.sourceFiles.length} file${app.sourceFiles.length === 1 ? "" : "s"}`;
  
  const list = document.getElementById("catalog-list");
  list.innerHTML = app.sourceFiles.map((file, idx) => {
    const sizeFormatted = file.sizeBytes >= 1048576 
      ? `${(file.sizeBytes / 1048576).toFixed(1)} MB` 
      : `${(file.sizeBytes / 1024).toFixed(0)} KB`;
    
    return `
      <tr class="animate-rise">
        <td class="font-semibold text-white">${file.source_file}</td>
        <td><span class="tag text-[10px] uppercase">${file.kind}</span></td>
        <td class="text-sky-400 font-semibold">${file.chunks} chunks</td>
        <td>${sizeFormatted}</td>
        <td><span class="status-pill">Ready</span></td>
        <td class="text-right">
          <button type="button" class="btn-icon" title="Remove File" onclick="removeCatalogFile(${idx})">
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-danger"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </button>
        </td>
      </tr>
    `;
  }).join("");
}

function removeCatalogFile(idx) {
  const file = app.sourceFiles[idx];
  app.sourceFiles.splice(idx, 1);
  app.saveSources();
  showToast("info", `${file.source_file} deleted from local vault indices.`);
  renderAll();
}

function renderChatScopeSelector() {
  const container = document.getElementById("chat-file-scope-selector");
  container.innerHTML = app.sourceFiles.map(file => {
    const isSelected = app.selectedScopeFiles.includes(file.source_file);
    return `
      <button type="button" class="btn-file-scope ${isSelected ? 'selected' : ''}" onclick="toggleChatScope('${file.source_file}')">
        <span class="scope-label">${file.source_file}</span>
        <span class="scope-tag">${file.kind}</span>
      </button>
    `;
  }).join("");

  const clearBtn = document.getElementById("btn-clear-scope");
  if (app.selectedScopeFiles.length) {
    clearBtn.classList.remove("hidden");
    document.getElementById("chat-stat-scoped").innerText = `${app.selectedScopeFiles.length} files`;
  } else {
    clearBtn.classList.add("hidden");
    document.getElementById("chat-stat-scoped").innerText = "All";
  }
}

function toggleChatScope(filename) {
  const index = app.selectedScopeFiles.indexOf(filename);
  if (index >= 0) {
    app.selectedScopeFiles.splice(index, 1);
  } else {
    app.selectedScopeFiles.push(filename);
  }
  renderChatScopeSelector();
  showToast("info", `Scope configured: ${app.selectedScopeFiles.length ? app.selectedScopeFiles.length + " files active" : "using full vault context"}`);
}

document.getElementById("btn-clear-scope").addEventListener("click", () => {
  app.selectedScopeFiles = [];
  renderChatScopeSelector();
  showToast("info", "Scope reset: using all indexed files.");
});

// -------------------- Toast System implementation --------------------
function showToast(type, text) {
  const container = document.getElementById("toast-container");
  const id = `toast_${Date.now()}`;
  
  let icon = "";
  if (type === "success") icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`;
  if (type === "error") icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>`;
  if (type === "info") icon = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`;

  const html = `
    <div class="toast-message ${type}" id="${id}">
      <span class="toast-icon">${icon}</span>
      <span class="toast-text">${text}</span>
    </div>
  `;
  container.insertAdjacentHTML("beforeend", html);

  // Auto remove after 3s
  setTimeout(() => {
    const el = document.getElementById(id);
    if (el) {
      el.style.animation = "slide-out-toast 0.24s cubic-bezier(0.16, 1, 0.3, 1) forwards";
      setTimeout(() => el.remove(), 250);
    }
  }, 3200);
}

// Bind global instance methods to guarantee HTML inline compatibility
app.switchTab = switchTab;

