(() => {
  const canvas = document.getElementById("office-canvas");
  const ctx = canvas.getContext("2d");
  const W = canvas.width;   // 960
  const H = canvas.height;  // 540

  // UI elements
  const themeToggle = document.getElementById("theme-toggle");
  const statusSummary = document.getElementById("status-summary");
  const clockDisplay = document.getElementById("clock-display");

  const modal = document.getElementById("agent-modal");
  const modalClose = document.getElementById("modal-close");
  const avatarCanvas = document.getElementById("avatar-preview");
  const avatarCtx = avatarCanvas.getContext("2d");
  const modalName = document.getElementById("modal-name");
  const modalRole = document.getElementById("modal-role");
  const modalStatusBadge = document.getElementById("modal-status-badge");
  const modalQuote = document.getElementById("modal-quote");
  const taskInput = document.getElementById("task-input");
  const assignBtn = document.getElementById("assign-btn");
  const activeTaskBox = document.getElementById("active-task-box");
  const activeTaskText = document.getElementById("active-task-text");
  const completeBtn = document.getElementById("complete-btn");

  const STORAGE_KEY = "pejabat_maya_ejen_v1";

  let isNight = false;
  let selectedAgentId = null;
  let hoveredAgentId = null;
  let tick = 0;

  // Titik menarik (POI) untuk ejen berjalan-jalan bila tidak sibuk
  const POIS = [
    { name: "kopi", x: 112, y: 458, bubble: "☕ Ambil kopi kejap..." },
    { name: "papan", x: 480, y: 158, bubble: "📋 Semak papan idea..." },
    { name: "sofa", x: 825, y: 455, bubble: "🛋️ Rehat 2 minit..." }
  ];

  // Data 5 ejen peribadi
  const agents = [
    {
      id: "anas",
      name: "Anas",
      role: "Pakar Pengkeranian",
      shirt: "#3b82f6",
      hair: "#2b1d14",
      skin: "#f1c27d",
      glasses: false,
      desk: { x: 150, y: 230 },
      prop: "docs",
      quotes: [
        "Surat, memo & minit mesyuarat semua tersusun rapi!",
        "Tunggu sekejap, saya semak format surat rasmi.",
        "Fail minggu ini sudah dikemaskini."
      ],
      busyIcon: "📄",
      placeholder: "Contoh: Draf surat rasmi jemputan..."
    },
    {
      id: "adam",
      name: "Adam",
      role: "Pakar Penyelidikan Open Source",
      shirt: "#10b981",
      hair: "#1f2937",
      skin: "#e0ac69",
      glasses: true,
      desk: { x: 480, y: 230 },
      prop: "research",
      quotes: [
        "Sedang cari research gap dari jurnal terkini.",
        "Menarik! Ada dataset open source baharu.",
        "Analisis literatur hampir siap disintesis."
      ],
      busyIcon: "🔬",
      placeholder: "Contoh: Analisis research gap bab 2..."
    },
    {
      id: "naufal",
      name: "Naufal",
      role: "Pakar Media Sosial & Reach",
      shirt: "#f59e0b",
      hair: "#3b2314",
      skin: "#f1c27d",
      glasses: false,
      desk: { x: 800, y: 230 },
      prop: "social",
      quotes: [
        "Algoritma hari ini suka video pendek 15 saat!",
        "Jom naikkan reach & engagement minggu ini.",
        "Jadual posting dah sedia untuk esok."
      ],
      busyIcon: "📈",
      placeholder: "Contoh: Rancang jadual posting IG & TikTok..."
    },
    {
      id: "lokman",
      name: "Lokman",
      role: "Pakar Aplikasi & Website",
      shirt: "#8b5cf6",
      hair: "#18181b",
      skin: "#e8b88a",
      glasses: true,
      desk: { x: 290, y: 390 },
      prop: "code",
      quotes: [
        "Prinsip ponytail: ringkas, bersih, tiada bloat!",
        "Peta minda siap, sekarang masa untuk kod.",
        "Git push berjaya — zero error!"
      ],
      busyIcon: "⚡",
      placeholder: "Contoh: Bina landing page ringkas..."
    },
    {
      id: "fahim",
      name: "Fahim",
      role: "Pakar Penghasilan Video",
      shirt: "#ef4444",
      hair: "#291b14",
      skin: "#e0ac69",
      glasses: false,
      desk: { x: 650, y: 390 },
      prop: "video",
      quotes: [
        "Cut yang kemas + hook 3 saat pertama = mantap!",
        "Sedang render klip ikut trend semasa.",
        "Warna & audio dah seimbang, sedia eksport!"
      ],
      busyIcon: "🎬",
      placeholder: "Contoh: Sunting video reels 30 saat..."
    }
  ].map((a, idx) => ({
    ...a,
    x: a.desk.x,
    y: a.desk.y + 30,
    state: "working", // working | walking | resting | busy
    target: null,
    waitTimer: 120 + idx * 70,
    bubbleText: "",
    bubbleTimer: 0,
    task: "",
    blinkOffset: idx * 37,
    walkFrame: 0
  }));

  // Bintang untuk langit malam
  const stars = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 73) % 960,
    y: 18 + ((i * 29) % 58),
    phase: i * 0.7
  }));

  // --- Simpan & Muat State ---
  function saveState() {
    const data = {
      isNight,
      tasks: Object.fromEntries(agents.map(a => [a.id, a.task]))
    };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (_) {
      // Abaikan jika storage disekat
    }
  }

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const data = JSON.parse(raw);
      if (typeof data.isNight === "boolean") {
        isNight = data.isNight;
      }
      if (data.tasks) {
        agents.forEach(a => {
          if (data.tasks[a.id]) {
            a.task = data.tasks[a.id];
            a.state = "busy";
            a.x = a.desk.x;
            a.y = a.desk.y + 30;
          }
        });
      }
    } catch (_) {
      // Abaikan data rosak
    }
  }

  // --- UI Helpers ---
  function applyThemeUI() {
    document.body.classList.toggle("night", isNight);
    themeToggle.textContent = isNight ? "☀️ Mod Siang" : "🌙 Mod Malam";
    clockDisplay.textContent = isNight ? "09:30 MLM" : "10:15 PG";
  }

  function renderStatusPills() {
    statusSummary.innerHTML = "";
    agents.forEach(agent => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "agent-pill";
      btn.innerHTML = `<span class="pill-dot ${agent.state === "busy" ? "busy" : "idle"}"></span>${agent.name}`;
      btn.title = agent.task ? `${agent.name}: ${agent.task}` : `${agent.name} (${agent.role})`;
      btn.addEventListener("click", () => openModal(agent.id));
      statusSummary.appendChild(btn);
    });
  }

  function openModal(agentId) {
    selectedAgentId = agentId;
    const agent = agents.find(a => a.id === agentId);
    if (!agent) return;

    modalName.textContent = agent.name;
    modalRole.textContent = agent.role;
    modalQuote.textContent = `"${agent.quotes[Math.floor(Math.random() * agent.quotes.length)]}"`;
    taskInput.placeholder = agent.placeholder;
    taskInput.value = "";

    updateModalTaskUI(agent);
    drawAvatarPreview(agent);
    modal.classList.remove("hidden");
    taskInput.focus();
  }

  function updateModalTaskUI(agent) {
    const isBusy = agent.state === "busy" && agent.task;
    modalStatusBadge.textContent = isBusy ? `${agent.busyIcon} Sedang Sibuk` : "● Sedia / Santai";
    modalStatusBadge.classList.toggle("busy", Boolean(isBusy));

    if (isBusy) {
      activeTaskBox.classList.remove("hidden");
      activeTaskText.textContent = agent.task;
    } else {
      activeTaskBox.classList.add("hidden");
    }
  }

  function closeModal() {
    modal.classList.add("hidden");
    selectedAgentId = null;
  }

  function assignTask() {
    const agent = agents.find(a => a.id === selectedAgentId);
    if (!agent) return;
    const text = taskInput.value.trim();
    if (!text) {
      taskInput.focus();
      return;
    }
    agent.task = text;
    agent.state = "busy";
    agent.target = { x: agent.desk.x, y: agent.desk.y + 30 };
    agent.bubbleText = `${agent.busyIcon} ${text}`;
    agent.bubbleTimer = 260;
    taskInput.value = "";

    updateModalTaskUI(agent);
    renderStatusPills();
    saveState();
  }

  function completeTask() {
    const agent = agents.find(a => a.id === selectedAgentId);
    if (!agent) return;
    agent.task = "";
    agent.state = "working";
    agent.bubbleText = "✅ Tugasan selesai!";
    agent.bubbleTimer = 180;
    agent.waitTimer = 240;

    updateModalTaskUI(agent);
    renderStatusPills();
    saveState();
  }

  // --- Lukisan Pixel Art Helpers ---
  function px(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  function drawAvatarPreview(agent) {
    avatarCtx.clearRect(0, 0, 72, 72);
    px(avatarCtx, 0, 0, 72, 72, isNight ? "#24304a" : "#efe4d2");
    drawCharacter(avatarCtx, 36, 56, agent, 2.2, false, true);
  }

  // --- Lukis Persekitaran Pejabat ---
  function drawBackground() {
    // Dinding atas
    px(ctx, 0, 0, W, 118, isNight ? "#222b42" : "#dfd3be");
    px(ctx, 0, 114, W, 6, isNight ? "#141a2b" : "#8c745c");

    // 3 Tingkap besar (kiri, kanan) + Papan Putih (tengah)
    drawWindow(70, 18, 220, 78);
    drawWhiteboard(370, 18, 220, 84);
    drawWindow(670, 18, 220, 78);

    // Lantai kayu pixel berpetak
    const floorBase = isNight ? "#2d2a38" : "#c79f72";
    const floorAlt = isNight ? "#272432" : "#bc9365";
    const plankLine = isNight ? "#1f1d29" : "#a87e52";

    px(ctx, 0, 120, W, H - 120, floorBase);
    for (let y = 120; y < H; y += 24) {
      if (((y - 120) / 24) % 2 === 0) {
        px(ctx, 0, y, W, 24, floorAlt);
      }
      px(ctx, 0, y, W, 2, plankLine);
      for (let x = ((y / 24) % 2) * 40; x < W; x += 80) {
        px(ctx, x, y, 2, 24, plankLine);
      }
    }

    // Karpet tengah pejabat
    px(ctx, 365, 292, 230, 68, isNight ? "#2c3d59" : "#d96b43");
    px(ctx, 373, 300, 214, 52, isNight ? "#364b6e" : "#e58962");
    px(ctx, 381, 308, 198, 36, isNight ? "#2c3d59" : "#d96b43");

    // Sudut Mesin Kopi (kiri bawah)
    drawCoffeeStation(46, 420);

    // Sudut Sofa Rehat (kanan bawah)
    drawSofa(775, 430);

    // Pokok hiasan
    drawPlant(22, 130);
    drawPlant(904, 130);
    drawPlant(22, 480);
  }

  function drawWindow(x, y, w, h) {
    // Bingkai luar
    px(ctx, x - 4, y - 4, w + 8, h + 8, isNight ? "#121726" : "#5e4633");

    if (isNight) {
      // Langit malam
      px(ctx, x, y, w, h, "#0f172a");
      px(ctx, x, y + h - 22, w, 22, "#1e293b");

      // Bintang berkelip
      stars.forEach(s => {
        if (s.x > x + 4 && s.x < x + w - 4 && s.y > y + 4 && s.y < y + h - 24) {
          const bright = Math.sin(tick * 0.06 + s.phase) > 0;
          px(ctx, s.x, s.y, 3, 3, bright ? "#fef08a" : "#64748b");
        }
      });

      // Bulan sabit
      px(ctx, x + w - 34, y + 12, 16, 16, "#fde68a");
      px(ctx, x + w - 28, y + 10, 12, 12, "#0f172a");

      // Siluet bangunan & lampu tingkap kecil
      const buildings = [12, 48, 92, 138, 174];
      buildings.forEach((bx, i) => {
        const bh = 22 + (i % 3) * 10;
        px(ctx, x + bx, y + h - bh, 26, bh, "#0b1120");
        px(ctx, x + bx + 6, y + h - bh + 6, 4, 4, "#fbbf24");
        px(ctx, x + bx + 16, y + h - bh + 12, 4, 4, i % 2 === 0 ? "#fbbf24" : "#38bdf8");
      });
    } else {
      // Langit siang
      px(ctx, x, y, w, h, "#7dd3fc");
      px(ctx, x, y + h - 20, w, 20, "#bae6fd");

      // Matahari
      px(ctx, x + 22, y + 12, 18, 18, "#fde047");
      px(ctx, x + 25, y + 15, 12, 12, "#fef9c3");

      // Awan bergerak perlahan
      const drift = Math.floor((tick * 0.25) % (w + 60)) - 30;
      const cx1 = x + ((drift + 40) % (w - 30));
      const cx2 = x + ((drift + 130) % (w - 30));
      px(ctx, cx1, y + 22, 30, 10, "#ffffff");
      px(ctx, cx1 + 6, y + 16, 18, 8, "#ffffff");
      px(ctx, cx2, y + 36, 26, 8, "#ffffff");
      px(ctx, cx2 + 5, y + 31, 14, 6, "#ffffff");
    }

    // Palang tingkap
    px(ctx, x + w / 2 - 2, y, 4, h, isNight ? "#121726" : "#5e4633");
    px(ctx, x, y + h / 2 - 2, w, 4, isNight ? "#121726" : "#5e4633");
  }

  function drawWhiteboard(x, y, w, h) {
    px(ctx, x - 4, y - 4, w + 8, h + 8, "#52525b");
    px(ctx, x, y, w, h, isNight ? "#cbd5e1" : "#f8fafc");
    // Nota & carta pixel
    px(ctx, x + 14, y + 14, 34, 24, "#fde047");
    px(ctx, x + 56, y + 14, 34, 24, "#93c5fd");
    px(ctx, x + 14, y + 46, 76, 6, "#94a3b8");
    px(ctx, x + 14, y + 58, 52, 6, "#94a3b8");

    // Graf bar kecil di sebelah kanan papan
    px(ctx, x + 124, y + 52, 12, 18, "#34d399");
    px(ctx, x + 142, y + 40, 12, 30, "#60a5fa");
    px(ctx, x + 160, y + 26, 12, 44, "#f97316");
    px(ctx, x + 178, y + 18, 12, 52, "#ec4899");
  }

  function drawCoffeeStation(x, y) {
    // Meja kopi
    px(ctx, x, y + 26, 76, 36, isNight ? "#3f2e25" : "#7c5338");
    px(ctx, x + 4, y + 30, 68, 28, isNight ? "#4f3a2e" : "#996847");
    // Mesin kopi
    px(ctx, x + 12, y + 4, 28, 30, "#334155");
    px(ctx, x + 16, y + 8, 20, 10, "#1e293b");
    px(ctx, x + 18, y + 20, 14, 12, "#0f172a");
    // Lampu kuasa merah/hijau
    px(ctx, x + 32, y + 10, 4, 4, tick % 60 < 30 ? "#22c55e" : "#86efac");
    // Cawan & wap
    px(ctx, x + 48, y + 22, 12, 10, "#f8fafc");
    if (tick % 40 < 20) {
      px(ctx, x + 52, y + 14, 3, 5, "rgba(255,255,255,0.6)");
    } else {
      px(ctx, x + 54, y + 11, 3, 5, "rgba(255,255,255,0.45)");
    }
  }

  function drawSofa(x, y) {
    px(ctx, x, y, 120, 44, isNight ? "#312e81" : "#4f46e5");
    px(ctx, x + 8, y + 8, 104, 28, isNight ? "#4338ca" : "#6366f1");
    px(ctx, x + 14, y + 12, 44, 20, isNight ? "#4f46e5" : "#818cf8");
    px(ctx, x + 62, y + 12, 44, 20, isNight ? "#4f46e5" : "#818cf8");
  }

  function drawPlant(x, y) {
    px(ctx, x + 8, y + 24, 18, 16, "#b45309");
    px(ctx, x + 5, y + 20, 24, 6, "#d97706");
    px(ctx, x + 4, y + 6, 26, 16, isNight ? "#166534" : "#22c55e");
    px(ctx, x + 10, y, 14, 12, isNight ? "#15803d" : "#4ade80");
  }

  // --- Lukis Meja Kerja & Prop Ejen ---
  function drawDesk(agent) {
    const x = agent.desk.x - 56;
    const y = agent.desk.y - 24;

    // Bayang meja
    px(ctx, x + 4, y + 48, 112, 8, "rgba(0,0,0,0.22)");

    // Permukaan meja
    px(ctx, x, y, 112, 46, isNight ? "#47372c" : "#8d5d3c");
    px(ctx, x + 4, y + 4, 104, 36, isNight ? "#5c4738" : "#a8734d");
    // Kaki meja
    px(ctx, x + 6, y + 44, 8, 10, "#3b281c");
    px(ctx, x + 98, y + 44, 8, 10, "#3b281c");

    // Monitor utama
    const screenColor = agent.state === "busy"
      ? (tick % 16 < 8 ? "#38bdf8" : "#818cf8")
      : (isNight ? "#0ea5e9" : "#60a5fa");

    px(ctx, x + 38, y - 6, 36, 24, "#1e293b");
    px(ctx, x + 41, y - 3, 30, 18, screenColor);
    px(ctx, x + 52, y + 18, 8, 5, "#334155");
    // Papan kekunci
    px(ctx, x + 40, y + 26, 32, 8, "#334155");

    // Prop unik mengikut ejen
    if (agent.prop === "docs") {
      // Timbunan fail kertas (Anas)
      px(ctx, x + 10, y + 10, 20, 16, "#f8fafc");
      px(ctx, x + 12, y + 14, 14, 2, "#94a3b8");
      px(ctx, x + 12, y + 19, 12, 2, "#94a3b8");
      px(ctx, x + 82, y + 14, 18, 12, "#ef4444");
    } else if (agent.prop === "research") {
      // Buku kajian tebal (Adam)
      px(ctx, x + 10, y + 12, 20, 14, "#10b981");
      px(ctx, x + 12, y + 8, 18, 12, "#f59e0b");
      px(ctx, x + 82, y + 10, 18, 18, "#f8fafc");
    } else if (agent.prop === "social") {
      // Telefon & ring light (Naufal)
      px(ctx, x + 14, y + 12, 10, 16, "#0f172a");
      px(ctx, x + 16, y + 14, 6, 12, "#f472b6");
      px(ctx, x + 86, y + 4, 14, 14, "#fef08a");
      px(ctx, x + 89, y + 7, 8, 8, isNight ? "#5c4738" : "#a8734d");
    } else if (agent.prop === "code") {
      // Dual monitor (Lokman)
      px(ctx, x + 76, y - 4, 28, 22, "#1e293b");
      px(ctx, x + 79, y - 1, 22, 16, "#10b981");
      px(ctx, x + 12, y + 18, 12, 10, "#f8fafc"); // mug kopi
    } else if (agent.prop === "video") {
      // Lampu studio & timeline (Fahim)
      px(ctx, x + 10, y + 6, 18, 16, "#111827");
      px(ctx, x + 13, y + 9, 12, 10, "#ef4444");
      px(ctx, x + 82, y + 14, 20, 12, "#38bdf8");
    }

    // Lampu meja kecil (menyala waktu malam)
    px(ctx, x + 96, y + 26, 8, 10, "#475569");
    px(ctx, x + 94, y + 22, 12, 6, isNight ? "#fde047" : "#94a3b8");

    // Papan nama kecil di depan meja
    px(ctx, x + 28, y + 40, 56, 12, isNight ? "#1e293b" : "#3a2e25");
    ctx.fillStyle = "#fff";
    ctx.font = "bold 9px monospace";
    ctx.textAlign = "center";
    ctx.fillText(agent.name.toUpperCase(), x + 56, y + 49);
  }

  // --- Lukis Watak Pixel Art ---
  function drawCharacter(c, cx, cy, agent, scale = 1, isHovered = false, isPortrait = false) {
    const s = scale;
    const isBusy = agent.state === "busy" && !isPortrait;
    const isWalking = agent.state === "walking" && !isPortrait;
    const bob = isWalking
      ? Math.sin(agent.walkFrame * 0.35) * 2.5 * s
      : (isBusy ? Math.sin(tick * 0.45) * 1.5 * s : Math.sin(tick * 0.08 + agent.blinkOffset) * 0.8 * s);

    const x = cx;
    const y = cy + bob;

    // Aura sibuk / hover highlight
    if (!isPortrait) {
      if (isHovered) {
        px(c, cx - 18, cy - 36, 36, 44, "rgba(255, 255, 255, 0.16)");
      }
      if (isBusy) {
        const pulse = 0.22 + Math.abs(Math.sin(tick * 0.12)) * 0.25;
        c.fillStyle = `rgba(255, 89, 94, ${pulse})`;
        c.beginPath();
        c.arc(cx, cy - 14, 24, 0, Math.PI * 2);
        c.fill();
      }
      // Bayang lantai
      px(c, cx - 10, cy + 4, 20, 5, "rgba(0,0,0,0.28)");
    }

    // Kaki (animasi melangkah bila berjalan)
    const legShift = isWalking ? Math.sin(agent.walkFrame * 0.35) * 3 * s : 0;
    px(c, x - 7 * s, y - 2 * s + legShift, 5 * s, 8 * s, "#1f2937");
    px(c, x + 2 * s, y - 2 * s - legShift, 5 * s, 8 * s, "#1f2937");

    // Badan / Baju
    px(c, x - 10 * s, y - 16 * s, 20 * s, 15 * s, agent.shirt);
    // Kolar putih kecil
    px(c, x - 3 * s, y - 16 * s, 6 * s, 3 * s, "#f8fafc");

    // Tangan (animasi menaip bila bekerja/sibuk)
    const handSpeed = isBusy ? 0.55 : 0.22;
    const typingOffset = (agent.state === "working" || isBusy) && !isPortrait
      ? Math.sin(tick * handSpeed + agent.blinkOffset) * 2.2 * s
      : 0;
    px(c, x - 13 * s, y - 14 * s + typingOffset, 4 * s, 9 * s, agent.skin);
    px(c, x + 9 * s, y - 14 * s - typingOffset, 4 * s, 9 * s, agent.skin);

    // Kepala
    px(c, x - 9 * s, y - 31 * s, 18 * s, 16 * s, agent.skin);
    // Rambut
    px(c, x - 10 * s, y - 34 * s, 20 * s, 7 * s, agent.hair);
    px(c, x - 10 * s, y - 29 * s, 3 * s, 5 * s, agent.hair);
    px(c, x + 7 * s, y - 29 * s, 3 * s, 5 * s, agent.hair);

    // Mata (berkelip berkala)
    const blinking = ((tick + agent.blinkOffset) % 150) > 143;
    if (blinking && !isPortrait) {
      px(c, x - 5 * s, y - 23 * s, 3 * s, 1.5 * s, "#111827");
      px(c, x + 2 * s, y - 23 * s, 3 * s, 1.5 * s, "#111827");
    } else {
      px(c, x - 5 * s, y - 24 * s, 3 * s, 3 * s, "#111827");
      px(c, x + 2 * s, y - 24 * s, 3 * s, 3 * s, "#111827");
    }

    // Cermin mata untuk Adam & Lokman
    if (agent.glasses) {
      px(c, x - 6 * s, y - 25 * s, 5 * s, 5 * s, "rgba(15,23,42,0.35)");
      px(c, x + 1 * s, y - 25 * s, 5 * s, 5 * s, "rgba(15,23,42,0.35)");
      px(c, x - 1 * s, y - 23 * s, 2 * s, 1.5 * s, "#111827");
    }

    // Mulut
    px(c, x - 2 * s, y - 19 * s, 4 * s, 1.5 * s, "#7c2d12");

    // Ikon sibuk terapung di atas kepala
    if (isBusy) {
      const floatY = Math.sin(tick * 0.14) * 3;
      c.font = "14px sans-serif";
      c.textAlign = "center";
      c.fillText(agent.busyIcon, x, y - 40 + floatY);
    }
  }

  // --- Buih Ucapan (Speech Bubble) ---
  function drawSpeechBubble(agent) {
    const text = agent.state === "busy" && agent.task
      ? `${agent.busyIcon} ${agent.task}`
      : agent.bubbleText;

    if (!text) return;
    if (agent.state !== "busy" && agent.bubbleTimer <= 0) return;

    ctx.font = "bold 11px monospace";
    const clipped = text.length > 28 ? text.slice(0, 27) + "…" : text;
    const textW = ctx.measureText(clipped).width;
    const bw = textW + 16;
    const bh = 22;
    let bx = Math.round(agent.x - bw / 2);
    const by = Math.round(agent.y - 68);

    // Pastikan tidak terkeluar dari kanvas
    bx = Math.max(8, Math.min(W - bw - 8, bx));

    px(ctx, bx - 2, by - 2, bw + 4, bh + 4, "#1e293b");
    px(ctx, bx, by, bw, bh, agent.state === "busy" ? "#fff1f2" : "#ffffff");
    // Ekor buih
    px(ctx, agent.x - 3, by + bh, 6, 4, "#1e293b");
    px(ctx, agent.x - 2, by + bh, 4, 3, agent.state === "busy" ? "#fff1f2" : "#ffffff");

    ctx.fillStyle = agent.state === "busy" ? "#be123c" : "#1e293b";
    ctx.textAlign = "left";
    ctx.fillText(clipped, bx + 8, by + 15);
  }

  // --- Pencahayaan Mod Malam ---
  function drawNightLighting() {
    if (!isNight) return;

    // Lapisan suasana malam lembut
    ctx.fillStyle = "rgba(10, 18, 40, 0.36)";
    ctx.fillRect(0, 0, W, H);

    // Cahaya lampu meja setiap ejen
    agents.forEach(agent => {
      const lx = agent.desk.x + 42;
      const ly = agent.desk.y + 2;
      const grad = ctx.createRadialGradient(lx, ly, 6, lx, ly, 92);
      grad.addColorStop(0, "rgba(253, 224, 71, 0.32)");
      grad.addColorStop(1, "rgba(253, 224, 71, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(lx - 92, ly - 92, 184, 184);
    });
  }

  // --- Kemas Kini AI & Pergerakan Ejen ---
  function updateAgents() {
    agents.forEach(agent => {
      if (agent.bubbleTimer > 0) {
        agent.bubbleTimer--;
      }

      // Jika sibuk dengan tugasan, terus balik ke meja
      if (agent.state === "busy") {
        const dx = agent.desk.x - agent.x;
        const dy = (agent.desk.y + 30) - agent.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2) {
          agent.x += (dx / dist) * 2.2;
          agent.y += (dy / dist) * 2.2;
          agent.walkFrame++;
        } else {
          agent.x = agent.desk.x;
          agent.y = agent.desk.y + 30;
        }
        return;
      }

      // Pergerakan bila berjalan
      if (agent.state === "walking" && agent.target) {
        const dx = agent.target.x - agent.x;
        const dy = agent.target.y - agent.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2.5) {
          agent.x += (dx / dist) * 1.45;
          agent.y += (dy / dist) * 1.45;
          agent.walkFrame++;
        } else {
          agent.x = agent.target.x;
          agent.y = agent.target.y;
          if (agent.target.isDesk) {
            agent.state = "working";
            agent.waitTimer = 260 + Math.floor(Math.random() * 240);
          } else {
            agent.state = "resting";
            agent.bubbleText = agent.target.bubble || "Rehat sebentar...";
            agent.bubbleTimer = 140;
            agent.waitTimer = 140 + Math.floor(Math.random() * 100);
          }
          agent.target = null;
        }
        return;
      }

      // Kira undur untuk tukar aktiviti
      agent.waitTimer--;
      if (agent.waitTimer <= 0) {
        if (agent.state === "working") {
          // 45% peluang berjalan ke POI, 55% kekal di meja & keluarkan dialog
          if (Math.random() < 0.45) {
            const poi = POIS[Math.floor(Math.random() * POIS.length)];
            agent.state = "walking";
            agent.target = {
              x: poi.x + (Math.random() * 24 - 12),
              y: poi.y + (Math.random() * 14 - 7),
              bubble: poi.bubble,
              isDesk: false
            };
          } else {
            agent.bubbleText = agent.quotes[Math.floor(Math.random() * agent.quotes.length)];
            agent.bubbleTimer = 150;
            agent.waitTimer = 220 + Math.floor(Math.random() * 200);
          }
        } else if (agent.state === "resting") {
          agent.state = "walking";
          agent.target = { x: agent.desk.x, y: agent.desk.y + 30, isDesk: true };
        }
      }
    });
  }

  // --- Loop Utama ---
  function loop() {
    tick++;
    updateAgents();

    ctx.clearRect(0, 0, W, H);
    drawBackground();

    // Susun lukisan ikut kedalaman Y supaya nampak 2.5D kemas
    const renderList = [
      ...agents.map(a => ({ type: "desk", y: a.desk.y + 18, agent: a })),
      ...agents.map(a => ({ type: "agent", y: a.y, agent: a }))
    ].sort((a, b) => a.y - b.y);

    renderList.forEach(item => {
      if (item.type === "desk") {
        drawDesk(item.agent);
      } else {
        drawCharacter(ctx, item.agent.x, item.agent.y, item.agent, 1, hoveredAgentId === item.agent.id);
      }
    });

    drawNightLighting();

    // Buih ucapan dilukis paling atas supaya sentiasa jelas dibaca
    agents.forEach(drawSpeechBubble);

    requestAnimationFrame(loop);
  }

  // --- Interaksi Tetikus ---
  function getCanvasPos(e) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H
    };
  }

  function findAgentAt(x, y) {
    for (let i = agents.length - 1; i >= 0; i--) {
      const a = agents[i];
      if (Math.abs(x - a.x) <= 24 && y >= a.y - 40 && y <= a.y + 12) {
        return a;
      }
    }
    return null;
  }

  canvas.addEventListener("mousemove", e => {
    const pos = getCanvasPos(e);
    const hit = findAgentAt(pos.x, pos.y);
    hoveredAgentId = hit ? hit.id : null;
    canvas.style.cursor = hit ? "pointer" : "default";
  });

  canvas.addEventListener("click", e => {
    const pos = getCanvasPos(e);
    const hit = findAgentAt(pos.x, pos.y);
    if (hit) openModal(hit.id);
  });

  // Event Listeners UI
  themeToggle.addEventListener("click", () => {
    isNight = !isNight;
    applyThemeUI();
    saveState();
    if (selectedAgentId) {
      const agent = agents.find(a => a.id === selectedAgentId);
      if (agent) drawAvatarPreview(agent);
    }
  });

  modalClose.addEventListener("click", closeModal);
  modal.addEventListener("click", e => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) closeModal();
  });

  assignBtn.addEventListener("click", assignTask);
  taskInput.addEventListener("keydown", e => {
    if (e.key === "Enter") assignTask();
  });
  completeBtn.addEventListener("click", completeTask);

  // Mula!
  loadState();
  applyThemeUI();
  renderStatusPills();
  loop();
})();
