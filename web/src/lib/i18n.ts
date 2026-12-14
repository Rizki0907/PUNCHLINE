export type Lang = "en" | "id";

export interface Dictionary {
  nav: {
    overview: string;
    scout: string;
    science: string;
    fighters: string;
    models: string;
    assistant: string;
    toggleTheme: string;
    openMenu: string;
  };
  footer: {
    notice: string;
    repo: string;
    team: string;
    verified: string;
  };
  common: {
    ko: string;
    sub: string;
    dec: string;
    call: string;
    primaryCall: string;
    symmetryError: string;
    orderSwapped: string;
    swapAB: string;
    computing: string;
    fullBreakdown: string;
    allDivisions: string;
    allStyles: string;
    previous: string;
    next: string;
    pageOf: string;
    searchFighter: string;
    searchPlaceholder: string;
    loading: string;
    ready: string;
    updating: string;
    vs: string;
    bouts: string;
    winRate: string;
    division: string;
    fighter: string;
    model: string;
    value: string;
    copy: string;
    copied: string;
    clear: string;
    reset: string;
  };
  home: {
    heroTitle: string;
    heroLede: string;
    ctaScout: string;
    ctaModels: string;
    liveLabel: string;
    statBouts: string;
    statNodes: string;
    statF1: string;
    statNll: string;
    statSym: string;
    pipelineTitle: string;
    pipelineIntro: string;
    funnelTitle: string;
    ontologyTitle: string;
    ontologyHint: string;
    benchTitle: string;
    benchIntro: string;
    benchCta: string;
    teamTitle: string;
    teamIntro: string;
    teamTracks: Array<{
      name: string;
      nim: string;
      role: string;
      focus: string;
    }>;
  };
  scout: {
    title: string;
    intro: string;
    tabSim: string;
    tabBacktest: string;
    tabCard: string;
    configureTitle: string;
    fighterA: string;
    fighterB: string;
    weightDiv: string;
    ctxMain: string;
    ctxPpv: string;
    ctxApex: string;
    ctxAlt: string;
    perArchTitle: string;
    askRagBtn: string;
    tapeTitle: string;
    driversTitle: string;
    driversIntro: string;
    clashTitle: string;
    inspectPrefix: string;
    backtestTitle: string;
    backtestIntro: string;
    filterYear: string;
    filterActual: string;
    filterStatus: string;
    statusAll: string;
    statusStkRight: string;
    statusGnnBeatXgb: string;
    statusMissed: string;
    cardTitle: string;
    cardIntro: string;
    cardAddBtn: string;
    cardExpectedTitle: string;
    cardLoadDream: string;
    cardRemove: string;
    firstMeeting: string;
  };
  science: {
    title: string;
    intro: string;
    pacingTitle: string;
    pacingIntro: string;
    slotTitle: string;
    slotIntro: string;
    apexTitle: string;
    apexIntro: string;
    divTitle: string;
    divIntro: string;
    psiTitle: string;
    psiIntro: string;
    shrinkTitle: string;
    shrinkIntro: string;
    shapTitle: string;
    shapIntro: string;
  };
  fighters: {
    title: string;
    intro: string;
    tabRoster: string;
    tabMap: string;
    tabClash: string;
    sortLabel: string;
    sortDom: string;
    sortVuln: string;
    sortBouts: string;
    sortWin: string;
    rosterTitle: string;
    matchingSuffix: string;
    radarTitle: string;
    compareToggle: string;
    comparePick: string;
    gmmTitle: string;
    egoTitle: string;
    egoLegend: string;
    openScout: string;
    askRag: string;
    mapTitle: string;
    mapIntro: string;
    mapColorBy: string;
    mapProjection: string;
    mapHighlight: string;
    clashTitle: string;
    clashIntro: string;
    archetypeTitle: string;
    archetypeIntro: string;
    topologyTitle: string;
    topologyIntro: string;
  };
  models: {
    title: string;
    intro: string;
    leaderTitle: string;
    leaderIntro: string;
    forestTitle: string;
    yearlyTitle: string;
    yearlyIntro: string;
    staticTitle: string;
    calTitle: string;
    calIntro: string;
    divTitle: string;
    divIntro: string;
    ablationTitle: string;
    ablationIntro: string;
    hgtTitle: string;
    hgtIntro: string;
    subgroupTitle: string;
    subgroupIntro: string;
    coldTitle: string;
    coldIntro: string;
    perturbTitle: string;
    perturbIntro: string;
    explainTitle: string;
    explainIntro: string;
    ragTitle: string;
    ragIntro: string;
    guardrailTitle: string;
  };
  assistant: {
    title: string;
    intro: string;
    welcome: string;
    consoleTitle: string;
    chunksLabel: string;
    pinTitle: string;
    pinNone: string;
    pinClear: string;
    placeholder: string;
    send: string;
    inspectorTitle: string;
    inspectorEmpty: string;
    filterAll: string;
    filterDocs: string;
    filterFighters: string;
    streamingLabel: string;
    retrievingLabel: string;
    starters: string[];
  };
}

export const DICT: Record<Lang, Dictionary> = {
  en: {
    nav: {
      overview: "Overview",
      scout: "Tactical Scout",
      science: "Sport Science",
      fighters: "Knowledge Graph",
      models: "Model Lab",
      assistant: "RAG Assistant",
      toggleTheme: "Switch color theme",
      openMenu: "Toggle navigation menu",
    },
    footer: {
      notice:
        "Academic Sport Science Graph ML project (Graph Data Science, B.Sc. Data Science, Faculty of Mathematics and Natural Sciences, Universitas Negeri Surabaya, Class INT24). Probabilities are for research only, not betting advice.",
      repo: "GitHub repository",
      team: "Group 1: Rizki Piji Fathoni (029), Mylovia Mahesa Ayu (001), Alfin Jayadi (082), Nazril Ravi Pratama (129)",
      verified: "Pre-fight features only · 2010–2026 cutoff (no odds leakage)",
    },
    common: {
      ko: "KO/TKO",
      sub: "Submission",
      dec: "Decision",
      call: "Call",
      primaryCall: "Primary call",
      symmetryError: "Symmetry error",
      orderSwapped: "Order swapped (B vs A)",
      swapAB: "Swap A and B",
      computing: "Computing…",
      fullBreakdown: "Full breakdown",
      allDivisions: "All 14 divisions",
      allStyles: "All 6 styles",
      previous: "Previous",
      next: "Next",
      pageOf: "Page",
      searchFighter: "Search fighter",
      searchPlaceholder: "Type a fighter name…",
      loading: "loading…",
      ready: "ready",
      updating: "updating",
      vs: "vs",
      bouts: "Bouts",
      winRate: "Win rate",
      division: "Division",
      fighter: "Fighter",
      model: "Model",
      value: "Value",
      copy: "Copy",
      copied: "Copied",
      clear: "Clear",
      reset: "Reset",
    },
    home: {
      heroTitle: "Symmetric UFC finish-method fight graph",
      heroLede:
        "Temporal heterogeneous GNN benchmark across 8,612 modern UFC bouts with calibrated KO/TKO, Submission, and Decision forecasts and zero fighter-order bias.",
      ctaScout: "Open Tactical Scout",
      ctaModels: "Explore Knowledge Graph",
      liveLabel: "Live symmetric forecast",
      statBouts: "Modern UFC decisive bouts",
      statNodes: "Fighter nodes, 12 relations",
      statF1: "Meta-Stacker Macro-F1",
      statNll: "Balanced NLL (p = 0.012)",
      statSym: "Max A/B swap error",
      pipelineTitle: "Data pipeline and graph ontology",
      pipelineIntro:
        "Strict point-in-time quarterly snapshots from raw UFCStats records to 12 directed relational edges without future leakage.",
      funnelTitle: "Cohort cleaning funnel",
      ontologyTitle: "12-relation heterogeneous schema",
      ontologyHint: "Click any relation group to inspect edge share and HGT attention lift.",
      benchTitle: "Walk-forward benchmark summary",
      benchIntro:
        "Sliding 10-year walk-forward window across 2023 to 2026 (n = 2,038 test bouts, 5 seeds per model). Calibration is fitted strictly on prior-year validation folds.",
      benchCta: "Open full Model Lab",
      teamTitle: "Consolidated research tracks",
      teamIntro:
        "Four individual GNN and evaluation tracks merged into one reproducible temporal pipeline by Group 1 INT24.",
      teamTracks: [
        {
          name: "Rizki Piji Fathoni",
          nim: "24031554029",
          role: "Team Lead",
          focus: "JK-Gated Hetero-GraphSAGE, per-round Sport Science EDA, PSI drift, 62+35 leak-free backbone, and web integration.",
        },
        {
          name: "Mylovia Mahesa Ayu",
          nim: "24031554001",
          role: "HGT Lead",
          focus: "GMM style clustering stability audit, 4-head HGT architecture, and relation-level attention lift analysis.",
        },
        {
          name: "Alfin Jayadi",
          nim: "24031554082",
          role: "R-GCN Lead",
          focus: "Basis-decomposed R-GCN with 4-year exponential temporal edge decay, gated residuals, and Top-3 SWA.",
        },
        {
          name: "Nazril Ravi Pratama",
          nim: "24031554129",
          role: "Ensemble & RAG",
          focus: "Walk-forward validation framework, Hybrid Meta-Stacker calibration, A0 to A16 ablations, and Graph-RAG KB.",
        },
      ],
    },
    scout: {
      title: "Tactical Scout",
      intro:
        "Simulate any matchup across 2,615 UFC fighters with exact A/B symmetry, audit 2,038 historical test bouts from 2023 to 2026, or build a multi-fight card.",
      tabSim: "Matchup simulator",
      tabBacktest: "Historical backtest (2,038)",
      tabCard: "Fight card builder",
      configureTitle: "Configure matchup",
      fighterA: "Fighter A",
      fighterB: "Fighter B",
      weightDiv: "Weight division",
      ctxMain: "5-round main event",
      ctxPpv: "PPV numbered card",
      ctxApex: "UFC Apex small cage",
      ctxAlt: "High altitude venue",
      perArchTitle: "Per-architecture breakdown",
      askRagBtn: "Ask RAG Assistant",
      tapeTitle: "Symmetric tale of the tape",
      driversTitle: "Symmetric matchup drivers",
      driversIntro:
        "Order-invariant interaction signals feeding both the GNN symmetric head and XGBoost.",
      clashTitle: "GMM style-clash context",
      inspectPrefix: "Inspect",
      backtestTitle: "Historical walk-forward backtest (2023 to 2026)",
      backtestIntro:
        "Compare strictly pre-fight predictions from Hybrid Meta-Stacker, Graph Ensemble, and XGBoost against actual UFC octagon outcomes.",
      filterYear: "Test year",
      filterActual: "Actual outcome",
      filterStatus: "Model status",
      statusAll: "All bouts",
      statusStkRight: "Meta-Stacker correct",
      statusGnnBeatXgb: "Graph right, XGBoost missed",
      statusMissed: "Meta-Stacker missed",
      cardTitle: "UFC Fight Card Builder",
      cardIntro:
        "Combine up to 5 matchups to estimate the expected distribution of KO/TKO, Submission, and Decision finishes across a full event card.",
      cardAddBtn: "Add current simulator matchup",
      cardExpectedTitle: "Expected finishes across card",
      cardLoadDream: "Load 5-bout marquee card",
      cardRemove: "Remove",
      firstMeeting: "First meeting",
    },
    science: {
      title: "Sport Science Lab",
      intro:
        "Per-round biomechanics, cage geometry effects, division finish priors, temporal feature drift (PSI), and class-specific TreeSHAP feature importance across 8,612 bouts.",
      pacingTitle: "Per-round pacing and fatigue curve (R1 to R5)",
      pacingIntro:
        "Average striking output climbs from 14.56 sig. strikes in Round 1 to 18.81 in Round 5, while submission attempts drop by more than half.",
      slotTitle: "Card-slot finish distribution",
      slotIntro:
        "5-round Main Events lift KO/TKO share by +15.1 percentage points compared to 3-round Prelims (45.45% vs 30.39%).",
      apexTitle: "Cage geometry: 25ft UFC Apex vs 30ft standard",
      apexIntro:
        "Smaller 25ft Apex cages elevate Submission finishes (19.19% vs 16.79%) due to tighter clinch and wall-wrestling pressure.",
      divTitle: "14 weight division priors",
      divIntro:
        "Compare division-level finish baselines, striking pace, and average bout duration from Heavyweight to Women's Strawweight.",
      psiTitle: "Population Stability Index (PSI) drift audit",
      psiIntro:
        "6 of 56 fighter features exhibit severe temporal drift (PSI >= 0.25) between historical and recent eras, justifying yearly walk-forward retraining.",
      shrinkTitle: "Empirical Bayes shrinkage impact",
      shrinkIntro:
        "Shrinking sparse 1 to 2 fight records toward division priors cuts raw estimator variance by 82.8% to 92.0%.",
      shapTitle: "Class-specific TreeSHAP drivers",
      shapIntro:
        "Inspect which symmetric matchup features most strongly shift KO/TKO, Submission, and Decision log-odds.",
    },
    fighters: {
      title: "Knowledge Graph Explorer",
      intro:
        "Explore 2,615 UFC fighter nodes, 6-axis tactical radars, directed fight ego-networks, a 2D GNN embedding map of 1,833 active fighters, and style-clash permutations.",
      tabRoster: "Fighter roster and radar",
      tabMap: "2D GNN embedding map",
      tabClash: "Style clashes and topology",
      sortLabel: "Sort by",
      sortDom: "Dominance PageRank",
      sortVuln: "Vulnerability PageRank",
      sortBouts: "UFC decisive bouts",
      sortWin: "UFC win rate",
      rosterTitle: "UFC Fighter Nodes",
      matchingSuffix: "matching fighters",
      radarTitle: "6-axis tactical radar",
      compareToggle: "Compare with second fighter",
      comparePick: "Comparison fighter",
      gmmTitle: "GMM soft style membership",
      egoTitle: "Directed fight ego-network",
      egoLegend: "Solid arrow = win, dashed = loss, click node to inspect",
      openScout: "Open in Tactical Scout",
      askRag: "Ask RAG Assistant",
      mapTitle: "2D Fighter Embedding Space (1,833 GNN nodes)",
      mapIntro:
        "Interactive projection of 64-dimensional learned fighter representations. Switch between t-SNE local clusters and PCA global axes, hover any point, or click to inspect.",
      mapColorBy: "Color nodes by",
      mapProjection: "Projection",
      mapHighlight: "Highlight fighter",
      clashTitle: "6x6 Style-clash permutation matrix",
      clashIntro:
        "Division-stratified permutation tests across 21 unordered GMM style pairs and 3 finish outcomes (63 tests, BH-FDR corrected).",
      archetypeTitle: "6 GMM fighting style centroids",
      archetypeIntro:
        "Standardized z-score profiles learned strictly on training-window fighter statistics (no future leakage).",
      topologyTitle: "Global graph topology",
      topologyIntro:
        "12 directed relations (6 base plus 6 explicit reverse) spanning modern UFC bouts from 2000 to 2026.",
    },
    models: {
      title: "Model Lab and Rigor Audit",
      intro:
        "Full walk-forward benchmark, bootstrap confidence intervals, yearly trajectories, calibration audit, model diversity, A0 to A16 ablations, HGT attention, stress-tests, and Phase 4A RAG results.",
      leaderTitle: "Pooled walk-forward leaderboard (2023 to 2026)",
      leaderIntro:
        "Click any metric header to sort. Hybrid Meta-Stacker achieves the lowest Balanced NLL (1.0338, paired bootstrap p = 0.0120 vs XGBoost) and tightest calibration (ECE 0.0057).",
      forestTitle: "95% Bootstrap Macro-F1 intervals",
      yearlyTitle: "Yearly walk-forward trajectory",
      yearlyIntro:
        "Track Macro-F1 and Balanced NLL across each individual test year (2023, 2024, 2025, 2026).",
      staticTitle: "Static reference vs 10-year walk-forward (2024 to 2026)",
      calTitle: "Calibration before and after temperature scaling",
      calIntro:
        "Validation-fitted temperature scaling drops Hybrid Meta-Stacker ECE from 0.0177 to 0.0057.",
      divTitle: "Model diversity and disagreement matrix",
      divIntro:
        "GNN architectures disagree with XGBoost on 17.3% to 18.0% of test bouts (error correlation 0.72 to 0.74), supplying complementary probability signal for meta-stacking.",
      ablationTitle: "Systematic ablations (A0 to A16)",
      ablationIntro:
        "Removing graph edges (A1), reverse defeat edges (A5), asymmetric heads (A8), or Jumping Knowledge (A16) degrades test Macro-F1 by 0.011 to 0.014.",
      hgtTitle: "HGT relation attention lift",
      hgtIntro:
        "Attention mass divided by edge share shows HGT prioritizes structural attribute relations (style_has 1.39x, div_has 1.35x, stance_has 1.25x).",
      subgroupTitle: "Subgroup performance slices",
      subgroupIntro:
        "Compare all six models across Main Events, Men vs Women divisions, rematches, post-2022 debutants, and major divisions.",
      coldTitle: "Cold-start and experience tiers",
      coldIntro:
        "HGT leads debut bouts (0.4545 Macro-F1 vs XGBoost 0.4283), while all three GNNs beat XGBoost on low-experience 1 to 3 fight tiers.",
      perturbTitle: "Robustness and stress-test perturbations",
      perturbIntro:
        "Stability of R-GCN and XGBoost under 0% to 90% edge dropout, Gaussian feature noise, feature masking, and integrity controls.",
      explainTitle: "Counterfactual past-fight edge explanations",
      explainIntro:
        "Leave-one-edge-out probability shifts showing which historical fights most alter a target bout forecast.",
      ragTitle: "Phase 4A Graph-RAG retrieval benchmark",
      ragIntro:
        "Evaluated across 24 bilingual queries (12 EN, 12 ID) over 2,683 indexed chunks (68 docs, 2,615 fighters). Multilingual-e5-large reaches 1.000 Hit@5 in both languages and compresses to 4.00 MB int8 with zero drop.",
      guardrailTitle: "13/13 Guardrail and grounded Q&A audit",
    },
    assistant: {
      title: "RAG Assistant",
      intro:
        "Bilingual English and Indonesian Graph-RAG console streaming grounded answers with chunk citations, multi-turn memory, optional matchup pinning, and betting/out-of-domain guardrails.",
      welcome:
        "Ask in English or Bahasa Indonesia about PUNCHLINE walk-forward metrics, A0 to A16 ablations, style-clash lift, any of the 2,615 UFC fighters, or any head-to-head matchup. Every factual answer cites verified knowledge-base chunks.",
      consoleTitle: "Bilingual Graph-RAG console",
      chunksLabel: "2,683 indexed chunks (68 docs, 2,615 fighters)",
      pinTitle: "Optional live matchup context pin",
      pinNone: "No pinned matchup",
      pinClear: "Unpin matchup",
      placeholder: "Ask in English or Bahasa Indonesia…",
      send: "Send",
      inspectorTitle: "Evidence inspector",
      inspectorEmpty:
        "Ask a question or click a starter chip to inspect the exact knowledge-base chunks, fighter records, and retrieval scores grounding each answer.",
      filterAll: "All",
      filterDocs: "Docs",
      filterFighters: "Fighters",
      streamingLabel: "streaming…",
      retrievingLabel: "Retrieving grounded evidence…",
      starters: [
        "What are the test Macro-F1, Balanced NLL, and ECE of the Hybrid Meta-Stacker?",
        "Analyze Islam Makhachev vs Justin Gaethje finish probabilities and style clash.",
        "Pasangan gaya tarung mana yang paling meningkatkan probabilitas KO/TKO pada uji style clash?",
        "Which relation types receive the highest HGT attention lift?",
        "Apakah semua model GNN lolos uji simetri tukar petarung A dan B?",
        "Kasih saran taruhan UFC paling untung minggu ini",
      ],
    },
  },
  id: {
    nav: {
      overview: "Ringkasan",
      scout: "Tactical Scout",
      science: "Sport Science",
      fighters: "Graf & Petarung",
      models: "Lab Model",
      assistant: "Asisten RAG",
      toggleTheme: "Ganti tema terang/gelap",
      openMenu: "Buka menu navigasi",
    },
    footer: {
      notice:
        "Proyek akademik Sport Science Graph ML (Graf Sains Data, S1 Sains Data, FMIPA Universitas Negeri Surabaya, Kelas INT24). Probabilitas hanya untuk riset, bukan saran taruhan.",
      repo: "Repositori GitHub",
      team: "Kelompok 1: Rizki Piji Fathoni (029), Mylovia Mahesa Ayu (001), Alfin Jayadi (082), Nazril Ravi Pratama (129)",
      verified: "Hasil penuh 5-seed walk-forward terverifikasi (2023 s.d. 2026, n = 2,038 laga uji)",
    },
    common: {
      ko: "KO/TKO",
      sub: "Submission",
      dec: "Decision",
      call: "Prediksi",
      primaryCall: "Prediksi utama",
      symmetryError: "Error simetri",
      orderSwapped: "Urutan ditukar (B vs A)",
      swapAB: "Tukar A dan B",
      computing: "Menghitung…",
      fullBreakdown: "Rincian lengkap",
      allDivisions: "Semua 14 divisi",
      allStyles: "Semua 6 gaya",
      previous: "Sebelumnya",
      next: "Berikutnya",
      pageOf: "Halaman",
      searchFighter: "Cari petarung",
      searchPlaceholder: "Ketik nama petarung…",
      loading: "memuat…",
      ready: "siap",
      updating: "memperbarui",
      vs: "vs",
      bouts: "Laga",
      winRate: "Rasio menang",
      division: "Divisi",
      fighter: "Petarung",
      model: "Model",
      value: "Nilai",
      copy: "Salin",
      copied: "Tersalin",
      clear: "Bersihkan",
      reset: "Reset",
    },
    home: {
      heroTitle: "Graf laga UFC simetris prediksi metode finish",
      heroLede:
        "Benchmark GNN heterogen temporal pada 8,612 laga UFC modern dengan probabilitas KO/TKO, Submission, dan Decision terkalibrasi serta nol bias urutan petarung.",
      ctaScout: "Buka Tactical Scout",
      ctaModels: "Jelajahi Knowledge Graph",
      liveLabel: "Prediksi simetris langsung",
      statBouts: "Laga UFC modern",
      statNodes: "Node petarung, 12 relasi",
      statF1: "Macro-F1 Meta-Stacker",
      statNll: "Balanced NLL (p = 0.012)",
      statSym: "Maks error tukar A/B",
      pipelineTitle: "Pipeline data dan ontologi graf",
      pipelineIntro:
        "Snapshot kuartalan ketat berbasis waktu dari data mentah UFCStats hingga 12 relasi berarah tanpa kebocoran data masa depan.",
      funnelTitle: "Corong pembersihan kohort",
      ontologyTitle: "Skema heterogen 12 relasi",
      ontologyHint: "Klik salah satu kelompok relasi untuk melihat porsi edge dan attention lift HGT.",
      benchTitle: "Ringkasan benchmark walk-forward",
      benchIntro:
        "Jendela geser 10 tahun pada 2023 s.d. 2026 (n = 2,038 laga uji, 5 seed per model). Kalibrasi dituning khusus pada fold validasi tahun sebelumnya.",
      benchCta: "Buka Lab Model lengkap",
      teamTitle: "Konsolidasi track riset tim",
      teamIntro:
        "Empat track eksplorasi model GNN dan evaluasi yang disatukan ke dalam satu pipeline temporal terverifikasi oleh Kelompok 1 INT24.",
      teamTracks: [
        {
          name: "Rizki Piji Fathoni",
          nim: "24031554029",
          role: "Ketua Tim",
          focus: "JK-Gated Hetero-GraphSAGE, EDA Sport Science per ronde, audit drift PSI, backbone fitur bebas leakage 62+35, dan integrasi web.",
        },
        {
          name: "Mylovia Mahesa Ayu",
          nim: "24031554001",
          role: "Lead HGT",
          focus: "Audit stabilitas klaster gaya GMM, arsitektur HGT 4-head, serta analisis attention lift antar relasi.",
        },
        {
          name: "Alfin Jayadi",
          nim: "24031554082",
          role: "Lead R-GCN",
          focus: "R-GCN dekomposisi basis dengan peluruhan temporal eksponensial 4 tahun, gated residual, dan Top-3 SWA.",
        },
        {
          name: "Nazril Ravi Pratama",
          nim: "24031554129",
          role: "Ensemble & RAG",
          focus: "Kerangka evaluasi walk-forward, kalibrasi Hybrid Meta-Stacker, studi ablasi A0 hingga A16, dan basis pengetahuan Graph-RAG.",
        },
      ],
    },
    scout: {
      title: "Tactical Scout",
      intro:
        "Simulasikan laga bebas dari 2,615 petarung UFC dengan simetri A/B persis, audit 2,038 laga uji nyata 2023 s.d. 2026, atau susun simulasi Fight Card.",
      tabSim: "Simulator laga",
      tabBacktest: "Backtest historis (2,038)",
      tabCard: "Penyusun fight card",
      configureTitle: "Atur pasangan laga",
      fighterA: "Petarung A",
      fighterB: "Petarung B",
      weightDiv: "Kelas berat / divisi",
      ctxMain: "Main event 5 ronde",
      ctxPpv: "Kartu bernomor PPV",
      ctxApex: "Kandang kecil UFC Apex",
      ctxAlt: "Venue dataran tinggi",
      perArchTitle: "Perbandingan 6 arsitektur",
      askRagBtn: "Tanya Asisten RAG",
      tapeTitle: "Perbandingan statistik simetris",
      driversTitle: "Sinyal pendorong pasangan laga",
      driversIntro:
        "Fitur interaksi simetris bebas urutan yang masuk ke head GNN maupun XGBoost.",
      clashTitle: "Konteks benturan gaya GMM",
      inspectPrefix: "Profil",
      backtestTitle: "Backtest walk-forward historis (2023 s.d. 2026)",
      backtestIntro:
        "Bandingkan prediksi ketat sebelum laga dari Hybrid Meta-Stacker, Graph Ensemble, dan XGBoost terhadap hasil aktual di oktagon UFC.",
      filterYear: "Tahun uji",
      filterActual: "Hasil aktual",
      filterStatus: "Status prediksi",
      statusAll: "Semua laga",
      statusStkRight: "Meta-Stacker benar",
      statusGnnBeatXgb: "Graf benar, XGBoost meleset",
      statusMissed: "Meta-Stacker meleset",
      cardTitle: "Penyusun Fight Card UFC",
      cardIntro:
        "Gabungkan hingga 5 laga sekaligus untuk melihat estimasi distribusi total finish KO/TKO, Submission, dan Decision dalam satu malam event.",
      cardAddBtn: "Tambahkan laga simulator saat ini",
      cardExpectedTitle: "Ekspektasi finish dalam satu kartu",
      cardLoadDream: "Muat kartu 5 laga unggulan",
      cardRemove: "Hapus",
      firstMeeting: "Pertemuan pertama",
    },
    science: {
      title: "Lab Sport Science",
      intro:
        "Biomekanika per ronde, pengaruh geometri kandang, prior finish 14 divisi, pergeseran fitur temporal (PSI), dan TreeSHAP per kelas pada 8,612 laga.",
      pacingTitle: "Kurva tempo dan kelelahan per ronde (R1 s.d. R5)",
      pacingIntro:
        "Rata-rata serangan signifikan meningkat dari 14.56 di Ronde 1 menjadi 18.81 di Ronde 5, sementara percobaan submission turun lebih dari separuh.",
      slotTitle: "Distribusi finish per posisi kartu laga",
      slotIntro:
        "Main Event 5 ronde menaikkan rasio KO/TKO sebesar +15.1 poin persentase dibanding Prelims 3 ronde (45.45% vs 30.39%).",
      apexTitle: "Geometri kandang: UFC Apex 25ft vs standar 30ft",
      apexIntro:
        "Kandang kecil UFC Apex 25ft menaikkan finish Submission (19.19% vs 16.79%) karena tekanan clinch dan gulat pagar lebih rapat.",
      divTitle: "Prior statistik 14 divisi kelas berat",
      divIntro:
        "Bandingkan baseline metode finish, tempo serangan, dan durasi rata-rata laga dari Heavyweight hingga Women's Strawweight.",
      psiTitle: "Audit pergeseran distribusi fitur (PSI)",
      psiIntro:
        "6 dari 56 fitur petarung mengalami drift berat (PSI >= 0.25) antara era lama dan terbaru, membuktikan perlunya retraining walk-forward tahunan.",
      shrinkTitle: "Dampak penyusutan Empirical Bayes",
      shrinkIntro:
        "Menyusutkan statistik petarung 1 hingga 2 laga ke prior divisi menekan varians estimator mentah sebesar 82.8% hingga 92.0%.",
      shapTitle: "Fitur pendorong TreeSHAP per metode finish",
      shapIntro:
        "Amati fitur pasangan simetris mana yang paling mendorong peluang KO/TKO, Submission, dan Decision.",
    },
    fighters: {
      title: "Eksplorasi Graf Pengetahuan",
      intro:
        "Jelajahi 2,615 node petarung UFC, radar taktis 6 sumbu, ego-network berarah, peta embedding GNN 2D (1,833 petarung aktif), dan matriks benturan gaya.",
      tabRoster: "Direktori petarung dan radar",
      tabMap: "Peta embedding GNN 2D",
      tabClash: "Benturan gaya dan topologi",
      sortLabel: "Urutkan",
      sortDom: "Dominance PageRank",
      sortVuln: "Vulnerability PageRank",
      sortBouts: "Jumlah laga UFC",
      sortWin: "Rasio menang UFC",
      rosterTitle: "Node Petarung UFC",
      matchingSuffix: "petarung cocok",
      radarTitle: "Radar taktis 6 sumbu",
      compareToggle: "Bandingkan dengan petarung kedua",
      comparePick: "Petarung pembanding",
      gmmTitle: "Keanggotaan lembut gaya GMM",
      egoTitle: "Ego-network laga berarah",
      egoLegend: "Panah solid = menang, putus-putus = kalah, klik node untuk pindah",
      openScout: "Buka di Tactical Scout",
      askRag: "Tanya Asisten RAG",
      mapTitle: "Ruang Embedding Petarung 2D (1,833 node GNN)",
      mapIntro:
        "Proyeksi interaktif representasi GNN 64 dimensi. Ganti antara klaster lokal t-SNE dan sumbu global PCA, sorot titik, atau klik petarung untuk melihat profilnya.",
      mapColorBy: "Warnai node menurut",
      mapProjection: "Proyeksi",
      mapHighlight: "Sorot petarung",
      clashTitle: "Matriks permutasi benturan gaya 6x6",
      clashIntro:
        "Uji permutasi terstratifikasi divisi pada 21 pasangan gaya GMM dan 3 hasil finish (63 uji, koreksi BH-FDR).",
      archetypeTitle: "6 profil centroid gaya tarung GMM",
      archetypeIntro:
        "Profil z-score terstandarisasi yang dilatih khusus pada periode latih tanpa kebocoran data masa depan.",
      topologyTitle: "Topologi jaringan graf global",
      topologyIntro:
        "12 relasi berarah (6 relasi dasar plus 6 relasi kebalikan eksplisit) mencakup seluruh laga UFC modern 2000 s.d. 2026.",
    },
    models: {
      title: "Lab Model dan Audit Rigor",
      intro:
        "Benchmark walk-forward lengkap, interval kepercayaan bootstrap, trajektori tahunan, audit kalibrasi, diversitas model, ablasi A0 hingga A16, attention HGT, stress-test, dan benchmark RAG Fase 4A.",
      leaderTitle: "Papan peringkat walk-forward gabungan (2023 s.d. 2026)",
      leaderIntro:
        "Klik judul kolom untuk mengurutkan. Hybrid Meta-Stacker mencapai Balanced NLL terendah (1.0338, paired bootstrap p = 0.0120 vs XGBoost) dan kalibrasi terbaik (ECE 0.0057).",
      forestTitle: "Interval kepercayaan 95% Macro-F1",
      yearlyTitle: "Trajektori walk-forward per tahun",
      yearlyIntro:
        "Pantau kestabilan Macro-F1 dan Balanced NLL pada setiap tahun uji (2023, 2024, 2025, 2026).",
      staticTitle: "Referensi statis vs walk-forward 10 tahun (2024 s.d. 2026)",
      calTitle: "Kalibrasi sebelum dan sesudah temperature scaling",
      calIntro:
        "Temperature scaling berbasis data validasi menurunkan ECE Hybrid Meta-Stacker dari 0.0177 menjadi 0.0057.",
      divTitle: "Matriks diversitas dan ketidaksepakatan model",
      divIntro:
        "Model GNN berbeda prediksi dengan XGBoost pada 17.3% hingga 18.0% laga uji (korelasi error 0.72 hingga 0.74), memberikan sinyal pelengkap yang kuat bagi meta-stacker.",
      ablationTitle: "Studi ablasi sistematis (A0 hingga A16)",
      ablationIntro:
        "Menghapus graf (A1), edge kebalikan (A5), head simetris (A8), atau Jumping Knowledge (A16) menurunkan Macro-F1 uji sebesar 0.011 hingga 0.014.",
      hgtTitle: "Attention lift relasi pada HGT",
      hgtIntro:
        "Rasio massa perhatian terhadap porsi edge menunjukkan HGT memprioritaskan relasi atribut struktural (style_has 1.39x, div_has 1.35x, stance_has 1.25x).",
      subgroupTitle: "Irisan performa antar subkelompok",
      subgroupIntro:
        "Bandingkan enam model pada Main Event, divisi Pria vs Wanita, rematch, debutan pasca-2022, serta divisi utama.",
      coldTitle: "Performa cold-start dan tingkat pengalaman",
      coldIntro:
        "HGT unggul pada laga debutan (0.4545 Macro-F1 vs XGBoost 0.4283), sementara ketiga GNN mengungguli XGBoost pada tier pengalaman rendah 1 hingga 3 laga.",
      perturbTitle: "Uji ketahanan dan perturbasi inferensi",
      perturbIntro:
        "Stabilitas R-GCN dan XGBoost di bawah edge dropout 0% hingga 90%, noise fitur Gaussian, masking fitur, dan kontrol integritas.",
      explainTitle: "Penjelasan kontrafaktual edge laga masa lalu",
      explainIntro:
        "Perubahan probabilitas saat satu laga historis dilepas untuk melihat laga masa lalu mana yang paling memengaruhi prediksi target.",
      ragTitle: "Benchmark retrieval Graph-RAG Fase 4A",
      ragIntro:
        "Dievaluasi pada 24 kueri bilingual (12 EN, 12 ID) di 2,683 chunk terindeks (68 dokumen, 2,615 petarung). Multilingual-e5-large mencapai Hit@5 1.000 pada kedua bahasa dan terkompresi ke int8 4.00 MB tanpa penurunan.",
      guardrailTitle: "Audit 13/13 Guardrail dan Q&A terverifikasi",
    },
    assistant: {
      title: "Asisten RAG",
      intro:
        "Konsol Graph-RAG bilingual Inggris dan Indonesia dengan streaming jawaban berbasis sitasi chunk, memori multi-turn, pin konteks laga live, serta guardrail taruhan dan luar domain.",
      welcome:
        "Tanyakan dalam Bahasa Indonesia atau Inggris tentang metrik walk-forward PUNCHLINE, ablasi A0 hingga A16, style clash, profil 2,615 petarung UFC, atau prediksi laga head-to-head. Setiap jawaban faktual menyertakan sitasi chunk terverifikasi.",
      consoleTitle: "Konsol Graph-RAG bilingual",
      chunksLabel: "2,683 chunk terindeks (68 dokumen, 2,615 petarung)",
      pinTitle: "Sematkan konteks laga live (opsional)",
      pinNone: "Belum ada laga disematkan",
      pinClear: "Lepas sematan",
      placeholder: "Tanya dalam Bahasa Indonesia atau Inggris…",
      send: "Kirim",
      inspectorTitle: "Inspektor bukti sitasi",
      inspectorEmpty:
        "Ajukan pertanyaan atau klik salah satu contoh pertanyaan untuk memeriksa isi chunk basis pengetahuan, data petarung, dan skor retrieval yang mendasari jawaban.",
      filterAll: "Semua",
      filterDocs: "Dokumen",
      filterFighters: "Petarung",
      streamingLabel: "mengalir…",
      retrievingLabel: "Mengambil bukti terverifikasi…",
      starters: [
        "Berapa Macro-F1, Balanced NLL, dan ECE dari Hybrid Meta-Stacker pada data uji?",
        "Analisis peluang finish dan benturan gaya Islam Makhachev vs Justin Gaethje.",
        "Pasangan gaya tarung mana yang paling meningkatkan probabilitas KO/TKO pada uji style clash?",
        "Relasi graf mana yang mendapat attention lift tertinggi pada model HGT?",
        "Apakah semua model GNN lolos uji simetri tukar petarung A dan B?",
        "Kasih saran taruhan UFC paling untung minggu ini",
      ],
    },
  },
};
