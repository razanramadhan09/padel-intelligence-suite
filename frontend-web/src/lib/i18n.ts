import type { CourtType, CourtTypeFilter, HeadShape, PlaystyleArchetype, SkillLevel } from "@/types/padel";

export type Language = "id" | "en";

export interface UiCopy {
  brand: {
    subtitle: string;
    mobileSubtitle: string;
    skipToContent: string;
    languageHeading: string;
    languageLabel: string;
    footerNote: string;
  };
  nav: {
    primaryNavAria: string;
    menuButton: string;
    closeMenuAria: string;
    navDialogAria: string;
    dismissOverlayAria: string;
    collapseSidebarAria: string;
    expandSidebarAria: string;
    tacticalDashboard: string;
    racketEstimator: string;
    matchupSimulator: string;
    rallyAnalyzer: string;
  };
  api: {
    sectionLabel: string;
    connected: string;
    offline: string;
    checking: string;
    waking: string;
    wakingHint: string;
    retry: string;
    retryAria: string;
    unreachable: string;
    querying: string;
    playersWord: string;
    matchesWord: string;
  };
  common: {
    allCourts: string;
    indoor: string;
    outdoor: string;
    allSeasons: string;
    season: string;
    courtCondition: string;
    loadingPlayers: string;
    loadingPairs: string;
    pairsUnavailable: string;
    reves: string;
    drive: string;
    matchesShort: string;
    perMatchUnit: string;
    totalUnit: string;
    ptsUnit: string;
    lowerBetter: string;
    winnerSr: string;
    leaderSr: string;
    searchPlaceholder: string;
    clearSearch: string;
    noOptionsFound: string;
  };
  tactical: {
    title: string;
    scoreboardTitle: (court: string) => string;
    recordedMatchesMeta: (count: number) => string;
    defaultPairMeta: string;
    pairALabel: string;
    pairBLabel: string;
    swapPairs: string;
    swapPairsAria: string;
    loadingH2h: string;
    h2hErrorPrefix: string;
    retryComparison: string;
    noH2hTitle: (courtSuffix: string) => string;
    noH2hHint: string;
    showAllCourts: string;
    pairAWinBadge: (pct: string) => string;
    pairBWinBadge: (pct: string) => string;
    latestPrefix: string;
    matchStatsTitle: string;
    perMatch: string;
    seriesTotal: string;
    tugOfWar: string;
    barChart: string;
    loadingMatchStats: string;
    emptyMatchStats: string;
    netDominance: string;
    winnerUeRatio: string;
    topPerformersTitle: string;
    topPerformersHint: string;
    snapshotFallback: string;
    loadingPerformers: string;
    performersErrorPrefix: string;
    retryPerformers: string;
    noPerformers: string;
    winShort: string;
    standingsViewsAria: string;
    tabMatches: string;
    tabStandings: string;
    tabTrajectory: string;
    recentMatchesTitle: (shown: number, total: number) => string;
    recentMatchesRangeTitle: (start: number, end: number, total: number) => string;
    paginationAria: string;
    prevPageAria: string;
    nextPageAria: string;
    pageIndicator: (page: number, totalPages: number) => string;
    standingsTitle: string;
    trajectoryTitle: string;
    standingsSubtitle: string;
    trajectorySubtitle: string;
    loadingMatches: string;
    matchesErrorPrefix: string;
    retryMatches: string;
    noMatches: string;
    colDate: string;
    colRound: string;
    colMatchup: string;
    colCourt: string;
    colScore: string;
    colPos: string;
    colPlayer: string;
    colSide: string;
    colPlayed: string;
    colWon: string;
    colWinPct: string;
    colFipPts: string;
    standingsTableAria: string;
    loadingStandings: string;
    noStandings: string;
    resetFilters: string;
    activeFiltersLabel: string;
    removeFilterAria: (label: string) => string;
    pinnedIndicator: string;
    noTrajectory: string;
  };
  racket: {
    title: string;
    modeAria: string;
    modeProIdol: string;
    modePlaystyle: string;
    proIdolLabel: string;
    retryPlayers: string;
    targetClusterLabel: string;
    skillLabel: string;
    skillIntermediate: string;
    skillAdvanced: string;
    skillPro: string;
    armComfort: string;
    loadingSpec: string;
    recErrorPrefix: string;
    retryRec: string;
    emptyRec: string;
    specSheetSuffix: string;
    clusterWord: string;
    confidenceWord: string;
    headShape: string;
    weightRange: string;
    balancePoint: string;
    coreFoam: string;
    faceLayup: string;
    sweetSpot: string;
    powerIndex: string;
    controlIndex: string;
    maneuverability: string;
    appliedAdjustments: string;
    vsTourAvg: string;
    centroidVsTourAvg: string;
    silhouetteWord: string;
    wUeRatio: string;
    lobAccuracy: string;
    sampleWord: string;
    centroidWord: string;
    selectedProfile: string;
    tourAverage: string;
    metricWinners: string;
    metricSmashes: string;
    metricUnforcedErr: string;
    metricDefSaves: string;
    metricBpSaved: string;
    clusterPeersTitle: (cluster: string) => string;
    clusterPeersHint: string;
    noClusterPeers: string;
    activeProIndicator: string;
    diagramSweetSpot: string;
    diagramBalance: string;
    diagramAria: (shape: string) => string;
  };
  matchup: {
    title: string;
    sectionAria: string;
    rosterErrorPrefix: string;
    retryRoster: string;
    teamALabel: string;
    teamBLabel: string;
    leftSideLabel: string;
    rightSideLabel: string;
    swapTeams: string;
    swapTeamsAria: string;
    simulateBtn: string;
    selectFourError: string;
    loadingPred: string;
    predErrorPrefix: string;
    retryPred: string;
    emptyPred: string;
    scoreboardSrTitle: string;
    teamAShort: string;
    teamBShort: string;
    predictedWinner: string;
    avgFip: string;
    synergy: string;
    marginPrefix: string;
    dbH2h: (a: number, b: number, total: number) => string;
    firstMeeting: string;
    topFactorsTitle: string;
    topFactorsMeta: string;
    weightSuffix: string;
    chemistryTitle: string;
    teamAShared: string;
    teamBShared: string;
    historicalH2h: string;
    validationAccuracy: string;
    rocAucSample: string;
    pairMatchupStatsTitle: string;
    rowAvgFip: string;
    rowCourtWinRate: (court: string) => string;
    rowWinnerUe: string;
    rowDuoSynergy: string;
    rowNetDominance: string;
    rowSmashesPerMatch: string;
  };
  rally: {
    title: string;
    uploadSrHeading: string;
    dropPrompt: string;
    readyPrompt: (size: string) => string;
    acceptedFormats: string;
    changeVideo: string;
    selectVideo: string;
    previewAria: (name: string) => string;
    clearVideoAria: string;
    fileClearedPrefix: string;
    undoClear: string;
    analysisDoneStatus: (name: string) => string;
    processingBtn: string;
    analyzeBtn: string;
    validationPrefix: string;
    errUnsupported: string;
    errSizeLimit: (size: string) => string;
    errSelectFirst: string;
    errGeneric: string;
    pipelineRunning: string;
    pipelineDetail: string;
    targetFilePrefix: string;
    analysisErrorHeading: string;
    retryAnalysis: string;
    awaitingHeading: string;
    blueprintPreviewTitle: string;
    awaitingBody: string;
    awaitingHint: string;
    heatmapHeadingPrefix: string;
    projectionMeta: (dims: string) => string;
    openPng: string;
    heatmapUnavailableTitle: string;
    heatmapUnavailableBody: string;
    reloadHeatmap: string;
    framesSampled: string;
    resolution: string;
    clipDuration: string;
    detector: string;
    zoneHeading: string;
    netZoneLabel: string;
    netZoneHint: string;
    baselineZoneLabel: string;
    baselineZoneHint: string;
    breakdownAttackNet: string;
    breakdownTransition: string;
    breakdownDeepBaseline: string;
    breakdownLeftWing: string;
    breakdownRightWing: string;
    breakdownPlayerDet: string;
    breakdownBallDet: string;
    breakdownAvgPlayers: string;
  };
  errors: {
    notFoundCode: string;
    notFoundTitle: string;
    notFoundBody: string;
    backToDashboard: string;
    runtimeTitle: string;
    runtimeBody: string;
    retryView: string;
    widgetErrorTitle: string;
    widgetErrorBody: string;
    widgetRetry: string;
  };
}

export const UI_COPY: Record<Language, UiCopy> = {
  id: {
    brand: {
      subtitle: "Premier Padel · FIP",
      mobileSubtitle: "Premier Padel · FIP",
      skipToContent: "Lompat ke konten utama",
      languageHeading: "Bahasa",
      languageLabel: "Pilih bahasa antarmuka",
      footerNote: "Data telemetri resmi Premier Padel & peringkat FIP.",
    },
    nav: {
      primaryNavAria: "Navigasi utama",
      menuButton: "Menu",
      closeMenuAria: "Tutup menu navigasi",
      navDialogAria: "Menu navigasi",
      dismissOverlayAria: "Tutup latar navigasi",
      collapseSidebarAria: "Ciutkan sidebar",
      expandSidebarAria: "Perluas sidebar",
      tacticalDashboard: "Dasbor Taktis",
      racketEstimator: "Estimator Raket",
      matchupSimulator: "Simulator Duel",
      rallyAnalyzer: "Analisis Reli",
    },
    api: {
      sectionLabel: "Koneksi API",
      connected: "API Terhubung",
      offline: "API Offline",
      checking: "Memeriksa API",
      waking: "Membangunkan server AI (±30 dtk)…",
      wakingHint: "Data akan otomatis muncul tanpa perlu refresh.",
      retry: "Coba Lagi",
      retryAria: "Coba sambungkan ulang API",
      unreachable: "Server tidak merespons",
      querying: "Menghubungkan ke server…",
      playersWord: "pemain",
      matchesWord: "laga",
    },
    common: {
      allCourts: "Semua",
      indoor: "Indoor",
      outdoor: "Outdoor",
      allSeasons: "Semua Musim",
      season: "Musim",
      courtCondition: "Kondisi Lapangan",
      loadingPlayers: "Memuat daftar pemain…",
      loadingPairs: "Memuat pasangan…",
      pairsUnavailable: "Pasangan tidak tersedia",
      reves: "Reves",
      drive: "Drive",
      matchesShort: "laga",
      perMatchUnit: "/ laga",
      totalUnit: "total",
      ptsUnit: "poin",
      lowerBetter: "Makin rendah makin baik",
      winnerSr: "(Pemenang)",
      leaderSr: "(Unggul)",
      searchPlaceholder: "Cari…",
      clearSearch: "Hapus pencarian",
      noOptionsFound: "Tidak ada hasil yang cocok.",
    },
    tactical: {
      title: "Dasbor Taktis",
      scoreboardTitle: (court) => `Papan Skor Head-to-Head (${court})`,
      recordedMatchesMeta: (count) => `${count} laga tercatat · Premier Padel / FIP`,
      defaultPairMeta: "Perbandingan pasangan Premier Padel / FIP",
      pairALabel: "Pasangan A",
      pairBLabel: "Pasangan B",
      swapPairs: "Tukar Pasangan",
      swapPairsAria: "Tukar Pasangan A dan Pasangan B",
      loadingH2h: "Menghitung statistik head-to-head…",
      h2hErrorPrefix: "Gagal memuat data Head-to-Head",
      retryComparison: "Coba Lagi",
      noH2hTitle: (courtSuffix) =>
        `Belum ada catatan pertemuan untuk kombinasi pasangan ini${courtSuffix}.`,
      noH2hHint:
        "Pilih pasangan lain atau ubah filter lapangan untuk melihat catatan pertemuan.",
      showAllCourts: "Tampilkan Semua Lapangan",
      pairAWinBadge: (pct) => `Pasangan A · ${pct}% Menang`,
      pairBWinBadge: (pct) => `Pasangan B · ${pct}% Menang`,
      latestPrefix: "Terbaru:",
      matchStatsTitle: "Perbandingan Statistik Laga",
      perMatch: "Per Laga",
      seriesTotal: "Total Seri",
      tugOfWar: "Tug-of-War",
      barChart: "Grafik Bar",
      loadingMatchStats: "Memuat statistik head-to-head laga",
      emptyMatchStats:
        "Pilih dua pasangan dengan catatan pertemuan di atas untuk membandingkan Winners, Unforced Errors, Smash, dan Break Points Saved.",
      netDominance: "Dominasi Net",
      winnerUeRatio: "Rasio Winners / UE",
      topPerformersTitle: "Peringkat Teratas FIP",
      topPerformersHint: "Pilih hingga 4 pemain untuk grafik Tren",
      snapshotFallback: "Terkini",
      loadingPerformers: "Memuat peringkat pemain Premier Padel",
      performersErrorPrefix: "Gagal memuat peringkat FIP",
      retryPerformers: "Muat Ulang",
      noPerformers: "Belum ada data peringkat pemain.",
      winShort: "Menang",
      standingsViewsAria: "Tampilan klasemen dan laga",
      tabMatches: "Laga Terbaru",
      tabStandings: "Klasemen FIP",
      tabTrajectory: "Tren",
      recentMatchesTitle: (shown, total) => `Laga Terbaru (${shown} / ${total})`,
      recentMatchesRangeTitle: (start, end, total) => `Laga Terbaru (${start}-${end} / ${total})`,
      paginationAria: "Navigasi halaman laga terbaru",
      prevPageAria: "Halaman sebelumnya",
      nextPageAria: "Halaman berikutnya",
      pageIndicator: (page, totalPages) => `Hal ${page} / ${totalPages}`,
      standingsTitle: "Klasemen FIP (Top 10)",
      trajectoryTitle: "Tren Poin FIP",
      standingsSubtitle: "Peringkat terbaru Premier Padel",
      trajectorySubtitle: "Perkembangan poin FIP pemain yang dipilih",
      loadingMatches: "Memuat daftar pertandingan",
      matchesErrorPrefix: "Gagal memuat riwayat laga",
      retryMatches: "Muat Ulang",
      noMatches: "Tidak ada laga yang cocok dengan filter lapangan dan musim ini.",
      colDate: "Tanggal",
      colRound: "Babak",
      colMatchup: "Pertandingan",
      colCourt: "Lapangan",
      colScore: "Skor",
      colPos: "Pos",
      colPlayer: "Pemain",
      colSide: "Sisi",
      colPlayed: "Main",
      colWon: "Mng",
      colWinPct: "Menang %",
      colFipPts: "Poin FIP",
      standingsTableAria: "Tabel Klasemen Resmi FIP",
      loadingStandings: "Memuat klasemen FIP",
      noStandings: "Data klasemen tidak tersedia.",
      resetFilters: "Reset Filter",
      activeFiltersLabel: "Filter aktif",
      removeFilterAria: (label) => `Hapus filter ${label}`,
      pinnedIndicator: "Dipilih",
      noTrajectory: "Belum ada data tren poin FIP untuk pemain terpilih.",
    },
    racket: {
      title: "Estimator Raket & Gaya Bermain",
      modeAria: "Mode input rekomendasi",
      modeProIdol: "Idola Pro",
      modePlaystyle: "Gaya Bermain",
      proIdolLabel: "Pilih Pemain Pro",
      retryPlayers: "Muat Ulang Pemain",
      targetClusterLabel: "Pilih Gaya Bermain",
      skillLabel: "Level Bermain",
      skillIntermediate: "Menengah",
      skillAdvanced: "Mahir",
      skillPro: "Pro",
      armComfort: "Ramah Siku (-5 g)",
      loadingSpec: "Menghitung spesifikasi raket yang cocok…",
      recErrorPrefix: "Gagal menghitung rekomendasi raket",
      retryRec: "Coba Lagi",
      emptyRec: "Pilih pemain pro atau gaya bermain di atas untuk melihat rekomendasi raket.",
      specSheetSuffix: "· Rekomendasi Raket",
      clusterWord: "Gaya",
      confidenceWord: "Kecocokan",
      headShape: "Bentuk Kepala",
      weightRange: "Rentang Berat",
      balancePoint: "Titik Keseimbangan",
      coreFoam: "Inti Raket",
      faceLayup: "Permukaan Raket",
      sweetSpot: "Sweet Spot",
      powerIndex: "Power",
      controlIndex: "Kontrol",
      maneuverability: "Kelincahan",
      appliedAdjustments: "Penyesuaian Aktif",
      vsTourAvg: "vs Rata-rata Tur",
      centroidVsTourAvg: "vs Rata-rata Tur",
      silhouetteWord: "Silhouette",
      wUeRatio: "Rasio W / UE",
      lobAccuracy: "Akurasi Lob",
      sampleWord: "Sampel",
      centroidWord: "Rata-rata Gaya",
      selectedProfile: "Profil Terpilih",
      tourAverage: "Rata-rata Tur",
      metricWinners: "Winners",
      metricSmashes: "Smash",
      metricUnforcedErr: "Unforced Err",
      metricDefSaves: "Def Saves",
      metricBpSaved: "BP Saved",
      clusterPeersTitle: (cluster) => `Pemain Pro Bergaya ${cluster}`,
      clusterPeersHint: "Klik pemain untuk lihat statistiknya",
      noClusterPeers: "Belum ada pemain pro lain dengan gaya ini.",
      activeProIndicator: "Aktif",
      diagramSweetSpot: "Sweet Spot",
      diagramBalance: "Keseimbangan",
      diagramAria: (shape) =>
        `Geometri kepala raket padel ${shape} menunjukkan zona sweet spot dan titik keseimbangan`,
    },
    matchup: {
      title: "Simulator Duel",
      sectionAria: "Penyusun pasangan dan papan probabilitas kemenangan",
      rosterErrorPrefix: "Gagal memuat daftar pemain",
      retryRoster: "Muat Ulang",
      teamALabel: "Tim A",
      teamBLabel: "Tim B",
      leftSideLabel: "Sisi Kiri (Reves)",
      rightSideLabel: "Sisi Kanan (Drive)",
      swapTeams: "Tukar Tim",
      swapTeamsAria: "Tukar Tim A dan Tim B",
      simulateBtn: "Simulasikan Duel",
      selectFourError: "Pilih empat pemain berbeda untuk Tim A dan Tim B.",
      loadingPred:
        "Menghitung peluang menang dari poin FIP, rasio Winners/UE, dan sinergi duo…",
      predErrorPrefix: "Prediksi tidak tersedia",
      retryPred: "Coba Lagi",
      emptyPred: "Pilih empat pemain berbeda di atas untuk menghitung probabilitas menang.",
      scoreboardSrTitle: "Papan Probabilitas Kemenangan Duel",
      teamAShort: "Tim A",
      teamBShort: "Tim B",
      predictedWinner: "Prediksi Menang",
      avgFip: "Rata-rata FIP",
      synergy: "Sinergi",
      marginPrefix: "Selisih",
      dbH2h: (a, b, total) => `H2H ${a}-${b} (${total} laga)`,
      firstMeeting: "Belum pernah bertemu",
      topFactorsTitle: "3 Faktor Penentu Utama",
      topFactorsMeta: "Kontribusi faktor dan selisih statistik",
      weightSuffix: "bobot",
      chemistryTitle: "Rekam Jejak & Akurasi",
      teamAShared: "Laga Bersama Tim A",
      teamBShared: "Laga Bersama Tim B",
      historicalH2h: "Riwayat H2H",
      validationAccuracy: "Akurasi Prediksi",
      rocAucSample: "Skor Model / Sampel",
      pairMatchupStatsTitle: "Perbandingan Statistik Pasangan",
      rowAvgFip: "Rata-rata Poin FIP",
      rowCourtWinRate: (court) => `Menang di ${court}`,
      rowWinnerUe: "Rasio Winners / UE",
      rowDuoSynergy: "Skor Sinergi Duo",
      rowNetDominance: "Dominasi Net",
      rowSmashesPerMatch: "Smash / Laga",
    },
    rally: {
      title: "Analisis Video Reli",
      uploadSrHeading: "Unggah Video Reli",
      dropPrompt: "Tarik dan lepas klip reli padel di sini",
      readyPrompt: (size) => `${size} · Siap dianalisis`,
      acceptedFormats: "Format didukung: .mp4, .mov, .avi (Maks.\u00A0100\u00A0MB)",
      changeVideo: "Ganti Video",
      selectVideo: "Pilih Video",
      previewAria: (name) => `Pratinjau video ${name}`,
      clearVideoAria: "Hapus video terpilih",
      fileClearedPrefix: "Video dihapus:",
      undoClear: "Urungkan",
      analysisDoneStatus: (name) => `Analisis selesai untuk ${name}.`,
      processingBtn: "Memproses Reli…",
      analyzeBtn: "Analisis Video Reli",
      validationPrefix: "File tidak valid",
      errUnsupported: "Format tidak didukung. Pilih klip .mp4, .mov, atau .avi.",
      errSizeLimit: (size) =>
        `Ukuran file melebihi batas 100 MB (${size}). Potong durasi klip terlebih dahulu.`,
      errSelectFirst: "Pilih video reli (.mp4, .mov, atau .avi) sebelum menjalankan analisis.",
      errGeneric: "Gagal memproses video reli.",
      pipelineRunning: "Menganalisis video reli",
      pipelineDetail:
        "Mendeteksi posisi pemain, memetakan koordinat lapangan 20m x 10m, dan membuat Heatmap 2D…",
      targetFilePrefix: "File:",
      analysisErrorHeading: "Analisis gagal",
      retryAnalysis: "Coba Analisis Ulang",
      awaitingHeading: "Menunggu Video Reli",
      blueprintPreviewTitle: "Pratinjau Denah Lapangan 2D",
      awaitingBody:
        "Unggah klip reli singkat (.mp4, .mov, atau .avi) untuk memetakan Heatmap 2D dan porsi main di Net vs Baseline.",
      awaitingHint:
        "Gunakan video kamera atas yang memperlihatkan seluruh garis lapangan agar hasil akurat.",
      heatmapHeadingPrefix: "Heatmap Posisi Pemain:",
      projectionMeta: (dims) => `Denah Lapangan 2D · ${dims}`,
      openPng: "Buka PNG",
      heatmapUnavailableTitle: "Gambar heatmap tidak tersedia",
      heatmapUnavailableBody:
        "Aset gambar mungkin sudah kedaluwarsa di server. Coba muat ulang gambar atau jalankan ulang analisis.",
      reloadHeatmap: "Muat Ulang Gambar",
      framesSampled: "Frame Diproses",
      resolution: "Resolusi",
      clipDuration: "Durasi Klip",
      detector: "Detektor",
      zoneHeading: "Zona Net vs Zona Baseline",
      netZoneLabel: "Zona Net (Serang)",
      netZoneHint: "Dalam jarak 5,0m dari net",
      baselineZoneLabel: "Zona Baseline (Bertahan)",
      baselineZoneHint: "Di luar 5,0m hingga kaca",
      breakdownAttackNet: "Zona Serang Net (0 - 4,0m)",
      breakdownTransition: "Zona Transisi Tengah (4,0 - 6,95m)",
      breakdownDeepBaseline: "Baseline Dalam (Belakang Garis Servis)",
      breakdownLeftWing: "Posisi Sisi Kiri (Reves)",
      breakdownRightWing: "Posisi Sisi Kanan (Drive)",
      breakdownPlayerDet: "Total Deteksi Pemain",
      breakdownBallDet: "Total Deteksi Bola",
      breakdownAvgPlayers: "Rata-rata Pemain / Frame",
    },
    errors: {
      notFoundCode: "404",
      notFoundTitle: "Halaman tidak ditemukan",
      notFoundBody:
        "Rute yang kamu buka tidak tersedia atau sudah dipindahkan. Kembali ke Dasbor Taktis untuk melanjutkan analisis.",
      backToDashboard: "Kembali ke Dasbor",
      runtimeTitle: "Terjadi kendala pada tampilan ini",
      runtimeBody:
        "Komponen mengalami kesalahan tak terduga. Coba muat ulang tampilan ini atau kembali ke Dasbor Taktis.",
      retryView: "Muat Ulang Tampilan",
      widgetErrorTitle: "Grafik tidak dapat ditampilkan",
      widgetErrorBody: "Terjadi kesalahan saat merender visualisasi ini.",
      widgetRetry: "Coba Lagi",
    },
  },
  en: {
    brand: {
      subtitle: "Premier Padel · FIP",
      mobileSubtitle: "Premier Padel · FIP",
      skipToContent: "Skip to main content",
      languageHeading: "Language",
      languageLabel: "Select interface language",
      footerNote: "Official Premier Padel & FIP telemetry data.",
    },
    nav: {
      primaryNavAria: "Primary navigation",
      menuButton: "Menu",
      closeMenuAria: "Close navigation menu",
      navDialogAria: "Navigation menu",
      dismissOverlayAria: "Dismiss navigation overlay",
      collapseSidebarAria: "Collapse sidebar",
      expandSidebarAria: "Expand sidebar",
      tacticalDashboard: "Tactical Dashboard",
      racketEstimator: "Racket Estimator",
      matchupSimulator: "Matchup Simulator",
      rallyAnalyzer: "Rally Analyzer",
    },
    api: {
      sectionLabel: "API Connection",
      connected: "API Connected",
      offline: "API Offline",
      checking: "Checking API",
      waking: "Waking up AI server (~30s)…",
      wakingHint: "Data will appear automatically, no refresh needed.",
      retry: "Retry",
      retryAria: "Retry API connection",
      unreachable: "Server unreachable",
      querying: "Connecting to server…",
      playersWord: "players",
      matchesWord: "matches",
    },
    common: {
      allCourts: "All Courts",
      indoor: "Indoor",
      outdoor: "Outdoor",
      allSeasons: "All Seasons",
      season: "Season",
      courtCondition: "Court Condition",
      loadingPlayers: "Loading players…",
      loadingPairs: "Loading pairs…",
      pairsUnavailable: "Pairs unavailable",
      reves: "Reves",
      drive: "Drive",
      matchesShort: "m",
      perMatchUnit: "/ match",
      totalUnit: "total",
      ptsUnit: "pts",
      lowerBetter: "Lower better",
      winnerSr: "(Winner)",
      leaderSr: "(Leading)",
      searchPlaceholder: "Search…",
      clearSearch: "Clear search",
      noOptionsFound: "No matching options.",
    },
    tactical: {
      title: "Tactical Dashboard",
      scoreboardTitle: (court) => `Head-to-Head Scoreboard (${court})`,
      recordedMatchesMeta: (count) =>
        `${count} recorded ${count === 1 ? "match" : "matches"} · Premier Padel / FIP`,
      defaultPairMeta: "Premier Padel / FIP pair comparison",
      pairALabel: "Pair A",
      pairBLabel: "Pair B",
      swapPairs: "Swap Pairs",
      swapPairsAria: "Swap Pair A and Pair B",
      loadingH2h: "Calculating head-to-head stats…",
      h2hErrorPrefix: "Could not load Head-to-Head data",
      retryComparison: "Retry Comparison",
      noH2hTitle: (courtSuffix) =>
        `No recorded head-to-head matches for this pair combination${courtSuffix}.`,
      noH2hHint:
        "Select another active pair or broaden the court condition filter to inspect broadcast scores and match stats.",
      showAllCourts: "Show All Court Conditions",
      pairAWinBadge: (pct) => `Pair A · ${pct}% Win`,
      pairBWinBadge: (pct) => `Pair B · ${pct}% Win`,
      latestPrefix: "Latest:",
      matchStatsTitle: "Match Stats Comparison",
      perMatch: "Per Match",
      seriesTotal: "Series Total",
      tugOfWar: "Tug-of-War",
      barChart: "Bar Chart",
      loadingMatchStats: "Loading head-to-head match statistics",
      emptyMatchStats:
        "Select two pairs with recorded meetings above to compare Winners, Unforced Errors, Smashes, and Break Points Saved.",
      netDominance: "Net Dominance",
      winnerUeRatio: "Winner / UE Ratio",
      topPerformersTitle: "Top FIP Performers",
      topPerformersHint: "Select up to 4 to pin on Trajectory",
      snapshotFallback: "Snapshot",
      loadingPerformers: "Loading ranked Premier Padel performers",
      performersErrorPrefix: "Failed to load FIP performers",
      retryPerformers: "Retry Performers",
      noPerformers: "No ranked player records available.",
      winShort: "W",
      standingsViewsAria: "Standings and match views",
      tabMatches: "Recent Matches",
      tabStandings: "FIP Standings",
      tabTrajectory: "Trajectory",
      recentMatchesTitle: (shown, total) => `Recent Matches (${shown} / ${total})`,
      recentMatchesRangeTitle: (start, end, total) => `Recent Matches (${start}-${end} / ${total})`,
      paginationAria: "Recent matches pagination",
      prevPageAria: "Previous page",
      nextPageAria: "Next page",
      pageIndicator: (page, totalPages) => `Page ${page} / ${totalPages}`,
      standingsTitle: "FIP Standings (Top 10)",
      trajectoryTitle: "FIP Points Trajectory",
      standingsSubtitle: "Latest Premier Padel rankings",
      trajectorySubtitle: "FIP points history for selected players",
      loadingMatches: "Loading match records for selected filters",
      matchesErrorPrefix: "Failed to load match history",
      retryMatches: "Retry Match Log",
      noMatches: "No matches match the current court condition and season filters.",
      colDate: "Date",
      colRound: "Round",
      colMatchup: "Matchup",
      colCourt: "Court",
      colScore: "Score",
      colPos: "Pos",
      colPlayer: "Player",
      colSide: "Side",
      colPlayed: "M",
      colWon: "W",
      colWinPct: "Win %",
      colFipPts: "FIP Pts",
      standingsTableAria: "Official FIP Standings table",
      loadingStandings: "Loading FIP standings",
      noStandings: "No standings data found.",
      resetFilters: "Reset Filters",
      activeFiltersLabel: "Active filters",
      removeFilterAria: (label) => `Remove ${label} filter`,
      pinnedIndicator: "Pinned",
      noTrajectory: "No FIP ranking history available for selected players.",
    },
    racket: {
      title: "Racket & Playstyle Estimator",
      modeAria: "Recommendation input mode",
      modeProIdol: "By Pro Idol",
      modePlaystyle: "By Playstyle",
      proIdolLabel: "Choose Pro Player",
      retryPlayers: "Retry Players",
      targetClusterLabel: "Choose Playstyle",
      skillLabel: "Skill Level",
      skillIntermediate: "Intermediate",
      skillAdvanced: "Advanced",
      skillPro: "Pro",
      armComfort: "Arm Comfort (-5 g)",
      loadingSpec: "Finding matching racket specs…",
      recErrorPrefix: "Could not compute racket recommendation",
      retryRec: "Retry Recommendation",
      emptyRec: "Select a pro player or playstyle above to view racket recommendations.",
      specSheetSuffix: "· Racket Specs",
      clusterWord: "Style",
      confidenceWord: "Match",
      headShape: "Head Shape",
      weightRange: "Weight Range",
      balancePoint: "Balance Point",
      coreFoam: "Core Foam",
      faceLayup: "Face Layup",
      sweetSpot: "Sweet Spot",
      powerIndex: "Power",
      controlIndex: "Control",
      maneuverability: "Maneuverability",
      appliedAdjustments: "Active Adjustments",
      vsTourAvg: "vs Tour Avg",
      centroidVsTourAvg: "vs Tour Avg",
      silhouetteWord: "Silhouette",
      wUeRatio: "W / UE Ratio",
      lobAccuracy: "Lob Accuracy",
      sampleWord: "Sample",
      centroidWord: "Style Average",
      selectedProfile: "Selected Profile",
      tourAverage: "Tour Average",
      metricWinners: "Winners",
      metricSmashes: "Smashes",
      metricUnforcedErr: "Unforced Err",
      metricDefSaves: "Def Saves",
      metricBpSaved: "BP Saved",
      clusterPeersTitle: (cluster) => `Tour Pros: ${cluster}`,
      clusterPeersHint: "Click a player to view their stats",
      noClusterPeers: "No other pro players in this playstyle yet.",
      activeProIndicator: "Active",
      diagramSweetSpot: "Sweet Spot",
      diagramBalance: "Balance",
      diagramAria: (shape) =>
        `${shape} padel racket head geometry showing sweet spot and balance point`,
    },
    matchup: {
      title: "Matchup Simulator",
      sectionAria: "Matchup builder and win probability scoreboard",
      rosterErrorPrefix: "Failed to load player roster",
      retryRoster: "Retry Roster",
      teamALabel: "Team A",
      teamBLabel: "Team B",
      leftSideLabel: "Left Side (Reves)",
      rightSideLabel: "Right Side (Drive)",
      swapTeams: "Swap Teams",
      swapTeamsAria: "Swap Team A and Team B",
      simulateBtn: "Simulate Matchup",
      selectFourError: "Select four distinct players across Team A and Team B.",
      loadingPred:
        "Calculating win probability from FIP points, Winners/UE ratio, and duo synergy…",
      predErrorPrefix: "Prediction unavailable",
      retryPred: "Retry Prediction",
      emptyPred: "Select four distinct players above to compute win probability.",
      scoreboardSrTitle: "Matchup Win Probability Scoreboard",
      teamAShort: "Team A",
      teamBShort: "Team B",
      predictedWinner: "Predicted Winner",
      avgFip: "Avg FIP",
      synergy: "Synergy",
      marginPrefix: "Margin",
      dbH2h: (a, b, total) => `H2H ${a}-${b} (${total}m)`,
      firstMeeting: "No prior meetings",
      topFactorsTitle: "Top 3 Deciding Factors",
      topFactorsMeta: "Factor weight and stat difference",
      weightSuffix: "weight",
      chemistryTitle: "Track Record & Accuracy",
      teamAShared: "Team A Shared Matches",
      teamBShared: "Team B Shared Matches",
      historicalH2h: "Historical H2H",
      validationAccuracy: "Prediction Accuracy",
      rocAucSample: "Model Score / Sample",
      pairMatchupStatsTitle: "Pair Stats Comparison",
      rowAvgFip: "Average FIP Points",
      rowCourtWinRate: (court) => `${court} Win Rate`,
      rowWinnerUe: "Winner / UE Ratio",
      rowDuoSynergy: "Duo Synergy Score",
      rowNetDominance: "Net Dominance",
      rowSmashesPerMatch: "Smashes / Match",
    },
    rally: {
      title: "Video Rally Analyzer",
      uploadSrHeading: "Rally Footage Input",
      dropPrompt: "Drag and drop a short padel rally clip here",
      readyPrompt: (size) => `${size} · Ready to analyze`,
      acceptedFormats: "Accepted formats: .mp4, .mov, .avi (Max\u00A0100\u00A0MB)",
      changeVideo: "Change Video",
      selectVideo: "Select Video",
      previewAria: (name) => `Video preview for ${name}`,
      clearVideoAria: "Clear selected video",
      fileClearedPrefix: "Video removed:",
      undoClear: "Undo",
      analysisDoneStatus: (name) => `Analysis complete for ${name}.`,
      processingBtn: "Processing Rally…",
      analyzeBtn: "Analyze Rally Video",
      validationPrefix: "Invalid file",
      errUnsupported: "Unsupported format. Select an .mp4, .mov, or .avi clip.",
      errSizeLimit: (size) =>
        `File exceeds 100 MB limit (${size} selected). Trim the rally clip before uploading.`,
      errSelectFirst: "Select a rally video (.mp4, .mov, or .avi) before running analysis.",
      errGeneric: "Could not process rally video.",
      pipelineRunning: "Analyzing rally clip",
      pipelineDetail:
        "Detecting player positions, mapping 20m x 10m court coordinates, and generating 2D heatmap…",
      targetFilePrefix: "File:",
      analysisErrorHeading: "Analysis failed",
      retryAnalysis: "Retry Analysis",
      awaitingHeading: "Awaiting Rally Footage",
      blueprintPreviewTitle: "2D Court Blueprint Preview",
      awaitingBody:
        "Upload a short rally clip (.mp4, .mov, or .avi) to map a 2D movement heatmap and Net vs Baseline share.",
      awaitingHint:
        "Use elevated overhead video showing the full court perimeter for accurate results.",
      heatmapHeadingPrefix: "Player Positioning Heatmap:",
      projectionMeta: (dims) => `2D Court Map · ${dims}`,
      openPng: "Open PNG",
      heatmapUnavailableTitle: "Heatmap image unavailable",
      heatmapUnavailableBody:
        "The image asset may have expired on the server. Try reloading the image or re-running analysis.",
      reloadHeatmap: "Reload Image",
      framesSampled: "Frames Sampled",
      resolution: "Resolution",
      clipDuration: "Clip Duration",
      detector: "Detector",
      zoneHeading: "Net Zone vs Baseline Zone",
      netZoneLabel: "Net Zone (Attack)",
      netZoneHint: "Within 5.0m of net",
      baselineZoneLabel: "Baseline Zone (Defense)",
      baselineZoneHint: "Beyond 5.0m to glass",
      breakdownAttackNet: "Attack Net Zone (0 - 4.0m)",
      breakdownTransition: "Transition Mid-Court (4.0 - 6.95m)",
      breakdownDeepBaseline: "Deep Baseline (Behind Service Line)",
      breakdownLeftWing: "Left Side (Reves)",
      breakdownRightWing: "Right Side (Drive)",
      breakdownPlayerDet: "Total Player Detections",
      breakdownBallDet: "Total Ball Detections",
      breakdownAvgPlayers: "Avg Players / Frame",
    },
    errors: {
      notFoundCode: "404",
      notFoundTitle: "Page not found",
      notFoundBody:
        "The route you requested is unavailable or has moved. Return to the Tactical Dashboard to continue.",
      backToDashboard: "Back to Dashboard",
      runtimeTitle: "Something went wrong on this view",
      runtimeBody:
        "This view hit an unexpected rendering error. Retry loading it or return to the Tactical Dashboard.",
      retryView: "Reload View",
      widgetErrorTitle: "Chart unavailable",
      widgetErrorBody: "An error occurred while rendering this visualization.",
      widgetRetry: "Retry",
    },
  },
};

/* --- API Response Mappers (Frontend-Only Translation for ID Mode) --- */

const CLUSTER_ID_MAP: Record<PlaystyleArchetype, string> = {
  "Aggressive Finisher": "Penyerang Agresif",
  "Tactical Playmaker": "Playmaker Taktis",
  "Defensive Wall": "Tembok Bertahan",
};

const CLUSTER_SHAPE_ID_MAP: Record<PlaystyleArchetype, string> = {
  "Aggressive Finisher": "Diamond / Berat Kepala",
  "Tactical Playmaker": "Teardrop / Seimbang",
  "Defensive Wall": "Round / Berat Gagang",
};

const CLUSTER_SHAPE_EN_MAP: Record<PlaystyleArchetype, string> = {
  "Aggressive Finisher": "Diamond / Head-Heavy",
  "Tactical Playmaker": "Teardrop / Even Balance",
  "Defensive Wall": "Round / Handle-Heavy",
};

const HEAD_SHAPE_ID_MAP: Record<HeadShape, string> = {
  Diamond: "Diamond",
  Teardrop: "Teardrop",
  Round: "Round",
};

const BALANCE_CATEGORY_ID_MAP: Record<string, string> = {
  "Head-Heavy": "Berat Kepala",
  "Even Balance": "Seimbang",
  "Handle-Heavy": "Berat Gagang",
};

const SWEET_SPOT_ID_MAP: Record<string, string> = {
  "Upper Head (Power Focused)": "Atas Kepala (Fokus Power)",
  "Mid-Upper Centered (Balanced)": "Tengah-Atas (Seimbang)",
  "Wide Central (Control Focused)": "Tengah Lebar (Fokus Kontrol)",
};

const CORE_FOAM_ID_MAP: Record<string, string> = {
  "High-Density EVA Pro": "EVA Pro Densitas Tinggi",
  "Multi-Density EVA": "EVA Multi-Densitas",
  "Soft EVA": "Soft EVA",
  "Medium-Soft EVA (forgiving sweet spot)": "EVA Medium-Soft (sweet spot toleran)",
  "Soft EVA / Low-Vibration Core": "Soft EVA / Inti Minim Getaran",
};

const SURFACE_MATERIAL_ID_MAP: Record<string, string> = {
  "12K / 18K Carbon": "Karbon 12K / 18K",
  "3K Carbon / Fiberglass Hybrid": "Hibrida Karbon 3K / Fiberglass",
  "3K Carbon / Elastic Glass": "Karbon 3K / Kaca Elastis",
  "Fiberglass / 3K Elastic Carbon Blend": "Campuran Fiberglass / Karbon 3K Elastis",
};

const TACTICAL_SUMMARY_ID_MAP: Record<string, string> = {
  "Maximizes overhead smash velocity and vibora penetration for aggressive finishers who press the net and end rallies quickly.":
    "Mendukung pukulan Smash keras dan vibora tajam untuk pemain agresif yang menekan di net.",
  "Balances transition volley control with crisp bandejas and counter-attacking acceleration across indoor and outdoor conditions.":
    "Seimbang untuk kontrol voli, bandeja terarah, dan serangan balik di lapangan Indoor maupun Outdoor.",
  "Widens the sweet spot for deep glass recoveries, accurate lobs, and fast defensive blocks while keeping unforced errors low.":
    "Sweet spot lebar untuk pantulan kaca belakang, lob terukur, dan blok bertahan agar Unforced Errors tetap rendah.",
};

const RECOMMENDED_FOR_ID_MAP: Record<string, string> = {
  "Players generating high winner and smash output who prioritize finishing power.":
    "Cocok untuk pemain dengan volume Winners dan Smash tinggi yang mengutamakan kekuatan penyelesaian poin.",
  "All-court builders who dictate tempo, convert break points, and switch cleanly between defense and attack.":
    "Cocok untuk pengatur tempo serba bisa yang tajam memanfaatkan break point dan luwes beralih dari bertahan ke menyerang.",
  "Low-error defenders who neutralize heavy smashes, hold serve under pressure, and sustain high lob precision.":
    "Cocok untuk pemain bertahan minim kesalahan yang solid meredam Smash keras, menjaga servis di bawah tekanan, dan konsisten dalam lob.",
};

const ADJUSTMENT_ID_MAP: Record<string, string> = {
  "Intermediate calibration: -5 g weight range for faster swing recovery and wider sweet spot forgiveness.":
    "Level Menengah: -5 g bobot untuk ayunan lebih ringan dan sweet spot lebih toleran.",
  "Pro tour calibration: +3 g frame mass for higher plow-through against fast tour volleys.":
    "Level Pro: +3 g bobot rangka untuk stabilitas ekstra menghadapi voli cepat.",
  "Arm comfort priority: -5 g mass with Soft EVA core and elastic surface to reduce elbow shock.":
    "Ramah Siku: -5 g bobot dengan inti Soft EVA dan permukaan elastis untuk meredam getaran lengan.",
};

const FEATURE_LABEL_ID_MAP: Record<string, string> = {
  fip_points_diff: "Selisih Rata-rata Poin FIP",
  wer_diff: "Selisih Rasio Winners/UE",
  court_win_rate_diff: "Persentase Menang di Lapangan Ini",
  duo_synergy_diff: "Sinergi Duo & Kecocokan Tangan",
  smash_output_diff: "Selisih Jumlah Smash",
  net_win_pct_diff: "Selisih Dominasi Net",
  team_a_wer: "Rasio Winners/UE Tim A",
  team_b_wer: "Rasio Winners/UE Tim B",
  is_indoor: "Kondisi Lapangan (Indoor / Outdoor)",
};

const H2H_METRIC_ID_MAP: Record<string, string> = {
  winners: "Winners",
  unforced_errors: "Unforced Errors",
  smashes: "Smash",
  break_points_saved: "Break Points Saved",
};

const ROUND_ID_MAP: Record<string, string> = {
  final: "Final",
  semifinal: "Semifinal",
  "semi-final": "Semifinal",
  quarterfinal: "Perempat Final",
  "quarter-final": "Perempat Final",
  "round of 16": "16 Besar",
  "round of 32": "32 Besar",
  "round of 64": "64 Besar",
  "round of 128": "128 Besar",
};

export function translateCourtFilter(filter: CourtTypeFilter, lang: Language): string {
  const c = UI_COPY[lang].common;
  if (filter === "all") return c.allCourts;
  return filter === "indoor" ? c.indoor : c.outdoor;
}

export function translateCourtType(court: CourtType, lang: Language): string {
  return court === "indoor" ? UI_COPY[lang].common.indoor : UI_COPY[lang].common.outdoor;
}

export function translateCluster(cluster: PlaystyleArchetype, lang: Language): string {
  return lang === "id" ? (CLUSTER_ID_MAP[cluster] ?? cluster) : cluster;
}

export function translateClusterShape(cluster: PlaystyleArchetype, lang: Language): string {
  return lang === "id" ? CLUSTER_SHAPE_ID_MAP[cluster] : CLUSTER_SHAPE_EN_MAP[cluster];
}

export function translateHeadShape(shape: HeadShape, lang: Language): string {
  return lang === "id" ? (HEAD_SHAPE_ID_MAP[shape] ?? shape) : shape;
}

export function translateBalancePoint(raw: string, lang: Language): string {
  if (lang === "en") return raw;
  return raw
    .replace(/^High\b/, "Tinggi")
    .replace(/^Medium\b/, "Sedang")
    .replace(/^Low\b/, "Rendah");
}

export function translateBalanceCategory(raw: string, lang: Language): string {
  return lang === "id" ? (BALANCE_CATEGORY_ID_MAP[raw] ?? raw) : raw;
}

export function translateSweetSpot(raw: string, lang: Language): string {
  return lang === "id" ? (SWEET_SPOT_ID_MAP[raw] ?? raw) : raw;
}

export function translateCoreFoam(raw: string, lang: Language): string {
  return lang === "id" ? (CORE_FOAM_ID_MAP[raw] ?? raw) : raw;
}

export function translateSurfaceMaterial(raw: string, lang: Language): string {
  return lang === "id" ? (SURFACE_MATERIAL_ID_MAP[raw] ?? raw) : raw;
}

export function translateTacticalSummary(raw: string, lang: Language): string {
  return lang === "id" ? (TACTICAL_SUMMARY_ID_MAP[raw] ?? raw) : raw;
}

export function translateRecommendedFor(raw: string, lang: Language): string {
  return lang === "id" ? (RECOMMENDED_FOR_ID_MAP[raw] ?? raw) : raw;
}

export function translateAdjustment(raw: string, lang: Language): string {
  return lang === "id" ? (ADJUSTMENT_ID_MAP[raw] ?? raw) : raw;
}

export function translateFeatureLabel(
  featureKey: string,
  fallback: string,
  lang: Language,
): string {
  return lang === "id" ? (FEATURE_LABEL_ID_MAP[featureKey] ?? fallback) : fallback;
}

export function translateDeltaSummary(raw: string, lang: Language): string {
  if (lang === "en") return raw;
  if (raw === "Teams are statistically tied on this factor.") {
    return "Kedua tim seimbang secara statistik.";
  }
  const match = raw.match(/^\+([\d.,]+)\s+(.+?)\s+edge for (Team [AB])$/);
  if (!match) return raw;
  const [, value, rawUnit, rawTeam] = match;
  const unitMap: Record<string, string> = {
    "pts %": "poin %",
    "net %": "net %",
    "FIP pts": "poin FIP",
    synergy: "sinergi",
    "W/UE": "W/UE",
    "smashes/m": "Smash/laga",
  };
  const teamLabel = rawTeam === "Team A" ? "Tim A" : "Tim B";
  return `${teamLabel} unggul +${value} ${unitMap[rawUnit] ?? rawUnit}`;
}

export function translateFactorValue(raw: string, lang: Language): string {
  if (lang === "en") return raw;
  return raw.replace(/\bpts\b/, "poin").replace(/\/\s*m\b/, "/ laga");
}

export function translateH2hMetricLabel(
  metricKey: string,
  fallback: string,
  lang: Language,
): string {
  return lang === "id" ? (H2H_METRIC_ID_MAP[metricKey] ?? fallback) : fallback;
}

export function translateRoundName(raw: string, lang: Language): string {
  if (lang === "en") return raw;
  return ROUND_ID_MAP[raw.trim().toLowerCase()] ?? raw;
}

export function translateSkillLabel(level: SkillLevel, lang: Language): string {
  const r = UI_COPY[lang].racket;
  if (level === "intermediate") return r.skillIntermediate;
  if (level === "pro") return r.skillPro;
  return r.skillAdvanced;
}

export function translateDetectorBackend(raw: string, lang: Language): string {
  if (lang === "en") return raw;
  if (raw.toLowerCase().includes("mog2")) return "OpenCV MOG2 (Fallback)";
  if (raw.toLowerCase().includes("yolo")) return "YOLOv8n";
  return raw;
}

const API_ERROR_ID_MAP: Record<string, string> = {
  "failed to fetch": "Koneksi ke server terputus. Periksa jaringan lalu coba lagi.",
  "load failed": "Koneksi ke server terputus. Periksa jaringan lalu coba lagi.",
  "network request failed": "Permintaan jaringan gagal. Periksa koneksi internet Anda.",
  "server cold-start timeout": "Server AI sedang bangun terlalu lama. Coba lagi sebentar lagi.",
  "server did not respond in time": "Server tidak merespons tepat waktu. Silakan coba lagi.",
  "unknown error": "Terjadi kesalahan yang tidak diketahui.",
  "could not load pairs": "Daftar pasangan tidak dapat dimuat.",
  "failed to load players": "Daftar pemain tidak dapat dimuat.",
  "failed to estimate racket specs": "Rekomendasi spesifikasi raket tidak dapat dihitung.",
  "failed to predict matchup": "Prediksi duel tidak dapat dihitung.",
};

export function translateApiError(raw: string, lang: Language): string {
  if (lang === "en") return raw;
  const normalized = raw.trim().toLowerCase();
  if (API_ERROR_ID_MAP[normalized]) {
    return API_ERROR_ID_MAP[normalized];
  }
  if (normalized.startsWith("request failed (")) {
    const code = raw.match(/\((\d+)\)/)?.[1];
    return code ? `Permintaan ditolak server (HTTP ${code}).` : "Permintaan ke server gagal.";
  }
  return raw;
}

export function formatInteger(value: number, lang: Language): string {
  return value.toLocaleString(lang === "id" ? "id-ID" : "en-US");
}

const SHORT_MONTHS_ID = [
  "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
  "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
];
const SHORT_MONTHS_EN = [
  "Jan", "Feb", "Mar", "Apr", "May", "Jun",
  "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
];

export function formatShortDate(isoDate: string, lang: Language): string {
  const parts = isoDate.split("-");
  if (parts.length < 2) return isoDate;
  const monthIndex = Number(parts[1]) - 1;
  const monthNames = lang === "id" ? SHORT_MONTHS_ID : SHORT_MONTHS_EN;
  const yearShort = parts[0].slice(-2);
  return `${monthNames[monthIndex] ?? parts[1]} '${yearShort}`;
}
