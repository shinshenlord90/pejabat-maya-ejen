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

  const STORAGE_KEY = "pejabat_maya_ejen_v2";
  const isLiveServer = window.location.protocol.startsWith("http");

  let isNight = false;
  let selectedAgentId = null;
  let hoveredAgentId = null;
  let tick = 0;

  // 5 Spot Aktiviti di Ruang Rehat (Lounge)
  const LOUNGE_SPOTS = [
    { id: "coffee", x: 105, y: 468, activity: "coffee", label: "☕ Minum kopi" },
    { id: "eat",    x: 205, y: 468, activity: "eat",    label: "🍩 Makan snek" },
    { id: "game",   x: 420, y: 476, activity: "game",   label: "🎮 Main game" },
    { id: "tv",     x: 530, y: 476, activity: "tv",     label: "📺 Tonton TV" },
    { id: "sleep",  x: 800, y: 454, activity: "sleep",  label: "💤 Sedang tidur" }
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
      desk: { x: 155, y: 185 },
      prop: "docs",
      quotes: [
        "Surat, memo & minit mesyuarat semua tersusun rapi!",
        "Belum ada surat baru — rehat dulu di ruang rehat.",
        "Kalau perlukan draf surat, beri sahaja tugasan!"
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
      desk: { x: 480, y: 185 },
      prop: "research",
      quotes: [
        "Otak pun perlukan rehat sebelum cari research gap!",
        "Sedia untuk analisis jurnal & disertasi bila-bila masa.",
        "Jom semak kajian open source kalau ada tugasan."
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
      desk: { x: 805, y: 185 },
      prop: "social",
      quotes: [
        "Sambil rehat pun tetap pantau trend semasa!",
        "Beri tugasan bila nak rancang jadual posting.",
        "Algoritma hari ini suka konten santai & padu!"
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
      desk: { x: 315, y: 275 },
      prop: "code",
      quotes: [
        "Prinsip ponytail: ringkas, bersih, tiada bloat!",
        "Tiada bug? Masa untuk main game kejap!",
        "Beri tugasan kalau nak bina aplikasi atau web."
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
      desk: { x: 645, y: 275 },
      prop: "video",
      quotes: [
        "Tengok TV pun boleh dapat ilham suntingan video!",
        "Render dah siap, sekarang masa santai.",
        "Klik Beri Tugasan kalau nak buat video trend!"
      ],
      busyIcon: "🎬",
      placeholder: "Contoh: Sunting video reels 30 saat..."
    }
  ].map((a, idx) => {
    const spot = LOUNGE_SPOTS[idx];
    return {
      ...a,
      x: spot.x,
      y: spot.y,
      state: "lounge", // lounge | walking_to_lounge | walking_to_desk | busy
      spotId: spot.id,
      activity: spot.activity,
      target: null,
      waitTimer: 180 + idx * 75,
      bubbleText: spot.label,
      bubbleTimer: 120 + idx * 25,
      task: "",
      blinkOffset: idx * 37,
      walkFrame: 0
    };
  });

  // Bintang untuk langit malam
  const stars = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 73) % 960,
    y: 18 + ((i * 29) % 58),
    phase: i * 0.7
  }));

  // --- Cari Spot Ruang Rehat Kosong ---
  function pickFreeLoungeSpot(excludeAgentId, preferDifferentFrom = null) {
    const occupied = new Set(
      agents
        .filter(a => a.id !== excludeAgentId && (a.state === "lounge" || a.state === "walking_to_lounge"))
        .map(a => a.spotId)
    );
    const free = LOUNGE_SPOTS.filter(s => !occupied.has(s.id) && s.id !== preferDifferentFrom);
    if (free.length > 0) {
      return free[Math.floor(Math.random() * free.length)];
    }
    const anyFree = LOUNGE_SPOTS.filter(s => !occupied.has(s.id));
    if (anyFree.length > 0) {
      return anyFree[0];
    }
    return LOUNGE_SPOTS[Math.floor(Math.random() * LOUNGE_SPOTS.length)];
  }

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
            a.spotId = null;
            a.activity = "work";
            a.x = a.desk.x;
            a.y = a.desk.y + 28;
          }
        });
      }
    } catch (_) {
      // Abaikan data rosak
    }
  }

  function updateRealClock() {
    const now = new Date();
    const h24 = now.getHours();
    const m = String(now.getMinutes()).padStart(2, "0");
    const s = String(now.getSeconds()).padStart(2, "0");
    const h12 = String(h24 % 12 || 12).padStart(2, "0");
    const period = h24 < 12 ? "PG" : (h24 < 19 ? "PTG" : "MLM");
    clockDisplay.textContent = `${h12}:${m}:${s} ${period}`;
  }

  // --- UI Helpers ---
  function applyThemeUI() {
    document.body.classList.toggle("night", isNight);
    themeToggle.textContent = isNight ? "☀️ Mod Siang" : "🌙 Mod Malam";
    updateRealClock();
  }

  updateRealClock();
  setInterval(updateRealClock, 1000);

  function isAgentBusy(agent) {
    return Boolean(agent.task) && (agent.state === "busy" || agent.state === "walking_to_desk");
  }

  function renderStatusPills() {
    statusSummary.innerHTML = "";
    agents.forEach(agent => {
      const busy = isAgentBusy(agent);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "agent-pill";
      btn.innerHTML = `<span class="pill-dot ${busy ? "busy" : "idle"}"></span>${agent.name}`;
      btn.title = busy ? `${agent.name}: ${agent.task}` : `${agent.name} (Di Ruang Rehat)`;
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
    const busy = isAgentBusy(agent);
    const spot = LOUNGE_SPOTS.find(s => s.id === agent.spotId);
    modalStatusBadge.textContent = busy
      ? `${agent.busyIcon} Sedang Bekerja`
      : (spot ? `${spot.label} (Ruang Rehat)` : "🛋️ Di Ruang Rehat");
    modalStatusBadge.classList.toggle("busy", busy);

    if (busy) {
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

  // --- Selaras LIVE dengan server.js (jika dibuka via http://) ---
  function postStatusToServer(agentId, status, task = "") {
    if (!isLiveServer) return;
    fetch("/api/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ agent: agentId, status, task })
    }).catch(() => {});
  }

  function applyRemoteStatus(remote) {
    let changed = false;
    agents.forEach(agent => {
      const entry = remote[agent.id];
      if (!entry) return;
      const wantBusy = entry.status === "busy";
      const remoteTask = wantBusy ? (entry.task || "Sedang bertugas...") : "";
      const currentlyBusy = isAgentBusy(agent);

      if (wantBusy && (!currentlyBusy || agent.task !== remoteTask)) {
        agent.task = remoteTask;
        agent.spotId = null;
        agent.activity = "work";
        if (agent.state !== "busy") {
          agent.state = "walking_to_desk";
          agent.target = { x: agent.desk.x, y: agent.desk.y + 28 };
          agent.bubbleText = `${agent.busyIcon} OTW ke meja!`;
          agent.bubbleTimer = 120;
        }
        changed = true;
      } else if (!wantBusy && currentlyBusy) {
        agent.task = "";
        const spot = pickFreeLoungeSpot(agent.id);
        agent.spotId = spot.id;
        agent.activity = spot.activity;
        agent.state = "walking_to_lounge";
        agent.target = { x: spot.x, y: spot.y };
        agent.bubbleText = "✅ Siap! Jom rehat~";
        agent.bubbleTimer = 140;
        changed = true;
      }
    });

    if (changed) {
      renderStatusPills();
      if (selectedAgentId) {
        const active = agents.find(a => a.id === selectedAgentId);
        if (active) updateModalTaskUI(active);
      }
    }
  }

  function pollServerStatus() {
    if (!isLiveServer) return;
    fetch("/api/status", { cache: "no-store" })
      .then(res => (res.ok ? res.json() : null))
      .then(data => {
        if (data) applyRemoteStatus(data);
      })
      .catch(() => {});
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
    agent.spotId = null;
    agent.activity = "work";
    agent.state = "walking_to_desk";
    agent.target = { x: agent.desk.x, y: agent.desk.y + 28 };
    agent.bubbleText = `${agent.busyIcon} OTW ke meja!`;
    agent.bubbleTimer = 140;
    taskInput.value = "";

    updateModalTaskUI(agent);
    renderStatusPills();
    saveState();
    postStatusToServer(agent.id, "busy", text);
  }

  function completeTask() {
    const agent = agents.find(a => a.id === selectedAgentId);
    if (!agent) return;
    agent.task = "";
    const spot = pickFreeLoungeSpot(agent.id);
    agent.spotId = spot.id;
    agent.activity = spot.activity;
    agent.state = "walking_to_lounge";
    agent.target = { x: spot.x, y: spot.y };
    agent.bubbleText = "✅ Siap! Jom rehat~";
    agent.bubbleTimer = 160;

    updateModalTaskUI(agent);
    renderStatusPills();
    saveState();
    postStatusToServer(agent.id, "idle", "");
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

  // --- Lukis Persekitaran Pejabat & Ruang Rehat ---
  function drawBackground() {
    // Dinding atas
    px(ctx, 0, 0, W, 114, isNight ? "#222b42" : "#dfd3be");
    px(ctx, 0, 110, W, 6, isNight ? "#141a2b" : "#8c745c");

    // 2 Tingkap besar + Papan Putih di tengah
    drawWindow(70, 16, 220, 76);
    drawWhiteboard(370, 16, 220, 82);
    drawWindow(670, 16, 220, 76);

    // Lantai kayu Zon Kerja (atas: y 116..348)
    const floorBase = isNight ? "#2d2a38" : "#c79f72";
    const floorAlt = isNight ? "#272432" : "#bc9365";
    const plankLine = isNight ? "#1f1d29" : "#a87e52";

    px(ctx, 0, 116, W, 232, floorBase);
    for (let y = 116; y < 348; y += 24) {
      if (((y - 116) / 24) % 2 === 0) {
        px(ctx, 0, y, W, 24, floorAlt);
      }
      px(ctx, 0, y, W, 2, plankLine);
      for (let x = ((y / 24) % 2) * 40; x < W; x += 80) {
        px(ctx, x, y, 2, 24, plankLine);
      }
    }

    // Sempadan & Lantai Ruang Rehat (bawah: y 348..540)
    px(ctx, 0, 344, W, 6, isNight ? "#475569" : "#7c5c43");
    px(ctx, 0, 350, W, H - 350, isNight ? "#1e273a" : "#d8c7b0");

    // Corak lantai lembut Ruang Rehat
    for (let y = 350; y < H; y += 20) {
      for (let x = 0; x < W; x += 20) {
        if (((x + y) / 20) % 2 === 0) {
          px(ctx, x, y, 20, 20, isNight ? "rgba(255,255,255,0.03)" : "rgba(120,90,60,0.06)");
        }
      }
    }

    // Label zon kecil
    px(ctx, 14, 356, 118, 18, isNight ? "#0f172a" : "#5e4633");
    ctx.fillStyle = "#fef3c7";
    ctx.font = "bold 10px monospace";
    ctx.textAlign = "left";
    ctx.fillText("🛋️ RUANG REHAT", 22, 369);

    // Perabot Ruang Rehat
    drawCoffeeAndSnackZone(44, 390);
    drawTvAndGameZone(340, 362);
    drawLoungeSofa(720, 412);

    // Pokok hiasan
    drawPlant(18, 126);
    drawPlant(906, 126);
    drawPlant(910, 480);
  }

  function drawWindow(x, y, w, h) {
    px(ctx, x - 4, y - 4, w + 8, h + 8, isNight ? "#121726" : "#5e4633");

    if (isNight) {
      px(ctx, x, y, w, h, "#0f172a");
      px(ctx, x, y + h - 22, w, 22, "#1e293b");

      stars.forEach(s => {
        if (s.x > x + 4 && s.x < x + w - 4 && s.y > y + 4 && s.y < y + h - 24) {
          const bright = Math.sin(tick * 0.06 + s.phase) > 0;
          px(ctx, s.x, s.y, 3, 3, bright ? "#fef08a" : "#64748b");
        }
      });

      px(ctx, x + w - 34, y + 12, 16, 16, "#fde68a");
      px(ctx, x + w - 28, y + 10, 12, 12, "#0f172a");

      const buildings = [12, 48, 92, 138, 174];
      buildings.forEach((bx, i) => {
        const bh = 22 + (i % 3) * 10;
        px(ctx, x + bx, y + h - bh, 26, bh, "#0b1120");
        px(ctx, x + bx + 6, y + h - bh + 6, 4, 4, "#fbbf24");
        px(ctx, x + bx + 16, y + h - bh + 12, 4, 4, i % 2 === 0 ? "#fbbf24" : "#38bdf8");
      });
    } else {
      px(ctx, x, y, w, h, "#7dd3fc");
      px(ctx, x, y + h - 20, w, 20, "#bae6fd");
      px(ctx, x + 22, y + 12, 18, 18, "#fde047");
      px(ctx, x + 25, y + 15, 12, 12, "#fef9c3");

      const drift = Math.floor((tick * 0.25) % (w + 60)) - 30;
      const cx1 = x + ((drift + 40) % (w - 30));
      const cx2 = x + ((drift + 130) % (w - 30));
      px(ctx, cx1, y + 22, 30, 10, "#ffffff");
      px(ctx, cx1 + 6, y + 16, 18, 8, "#ffffff");
      px(ctx, cx2, y + 36, 26, 8, "#ffffff");
      px(ctx, cx2 + 5, y + 31, 14, 6, "#ffffff");
    }

    px(ctx, x + w / 2 - 2, y, 4, h, isNight ? "#121726" : "#5e4633");
    px(ctx, x, y + h / 2 - 2, w, 4, isNight ? "#121726" : "#5e4633");
  }

  function drawWhiteboard(x, y, w, h) {
    px(ctx, x - 4, y - 4, w + 8, h + 8, "#52525b");
    px(ctx, x, y, w, h, isNight ? "#cbd5e1" : "#f8fafc");
    px(ctx, x + 14, y + 14, 34, 24, "#fde047");
    px(ctx, x + 56, y + 14, 34, 24, "#93c5fd");
    px(ctx, x + 14, y + 46, 76, 6, "#94a3b8");
    px(ctx, x + 14, y + 58, 52, 6, "#94a3b8");
    px(ctx, x + 124, y + 50, 12, 18, "#34d399");
    px(ctx, x + 142, y + 38, 12, 30, "#60a5fa");
    px(ctx, x + 160, y + 24, 12, 44, "#f97316");
    px(ctx, x + 178, y + 16, 12, 52, "#ec4899");
  }

  // --- Perabot Ruang Rehat ---
  function drawCoffeeAndSnackZone(x, y) {
    // Meja kopi & snek panjang
    px(ctx, x, y + 26, 210, 44, isNight ? "#3f2e25" : "#7c5338");
    px(ctx, x + 4, y + 30, 202, 36, isNight ? "#4f3a2e" : "#996847");

    // Mesin kopi di kiri meja
    px(ctx, x + 14, y + 4, 30, 32, "#334155");
    px(ctx, x + 18, y + 8, 22, 10, "#1e293b");
    px(ctx, x + 20, y + 20, 16, 12, "#0f172a");
    px(ctx, x + 36, y + 10, 4, 4, tick % 60 < 30 ? "#22c55e" : "#86efac");

    // Cawan kopi & wap
    px(ctx, x + 54, y + 24, 12, 10, "#f8fafc");
    px(ctx, x + 58, y + (tick % 40 < 20 ? 15 : 12), 3, 5, "rgba(255,255,255,0.65)");

    // Pinggan donat & snek di kanan meja
    px(ctx, x + 115, y + 36, 36, 20, "#f8fafc");
    px(ctx, x + 121, y + 40, 10, 10, "#f472b6"); // donat pink
    px(ctx, x + 124, y + 43, 4, 4, "#f8fafc");
    px(ctx, x + 136, y + 40, 10, 10, "#d97706"); // donat coklat
    px(ctx, x + 139, y + 43, 4, 4, "#f8fafc");

    // Kotak pizza / snek
    px(ctx, x + 162, y + 34, 32, 24, "#fde68a");
    px(ctx, x + 166, y + 38, 24, 16, "#f59e0b");
    px(ctx, x + 172, y + 42, 5, 5, "#ef4444");
    px(ctx, x + 181, y + 46, 5, 5, "#ef4444");
  }

  function drawTvAndGameZone(x, y) {
    // Karpet zon game
    px(ctx, x - 18, y + 66, 306, 94, isNight ? "#26334d" : "#c05638");
    px(ctx, x - 10, y + 74, 290, 78, isNight ? "#324466" : "#db7553");

    // Kabinet TV
    px(ctx, x + 42, y + 24, 186, 30, isNight ? "#1e293b" : "#4a3728");
    px(ctx, x + 46, y + 28, 178, 22, isNight ? "#334155" : "#6b4f3a");

    // TV Besar Beranimasi
    px(ctx, x + 66, y - 6, 138, 42, "#0f172a");
    px(ctx, x + 70, y - 2, 130, 34, "#1e1b4b");

    // Animasi mini-game / warna bergerak pada skrin TV
    const ballX = x + 78 + Math.abs(((tick * 2) % 210) - 105);
    const ballY = y + 4 + Math.abs(((tick * 1.4) % 44) - 22);
    px(ctx, x + 74, y + 4 + Math.sin(tick * 0.1) * 8 + 8, 5, 12, "#38bdf8");
    px(ctx, x + 190, y + 4 + Math.cos(tick * 0.12) * 8 + 8, 5, 12, "#f472b6");
    px(ctx, ballX, ballY, 6, 6, "#fde047");

    // Konsol game di atas kabinet
    px(ctx, x + 52, y + 34, 26, 10, "#f8fafc");
    px(ctx, x + 56, y + 36, 18, 4, "#0f172a");
    px(ctx, x + 74, y + 36, 3, 3, "#38bdf8");

    // 2 Kusyen / Beanbag di depan TV (untuk spot game & tv)
    px(ctx, x + 58, y + 102, 44, 30, isNight ? "#4c1d95" : "#7c3aed");
    px(ctx, x + 64, y + 106, 32, 20, isNight ? "#6d28d9" : "#8b5cf6");

    px(ctx, x + 168, y + 102, 44, 30, isNight ? "#155e75" : "#0891b2");
    px(ctx, x + 174, y + 106, 32, 20, isNight ? "#0e7490" : "#06b6d4");
  }

  function drawLoungeSofa(x, y) {
    // Sofa empuk untuk tidur / rehat
    px(ctx, x, y, 165, 58, isNight ? "#312e81" : "#4f46e5");
    px(ctx, x + 10, y + 10, 145, 38, isNight ? "#4338ca" : "#6366f1");
    // Bantal tidur di sebelah kiri sofa
    px(ctx, x + 16, y + 16, 28, 22, "#fef3c7");
    px(ctx, x + 20, y + 20, 20, 14, "#fde68a");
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
    const active = agent.state === "busy";

    px(ctx, x + 4, y + 48, 112, 8, "rgba(0,0,0,0.22)");
    px(ctx, x, y, 112, 46, isNight ? "#47372c" : "#8d5d3c");
    px(ctx, x + 4, y + 4, 104, 36, isNight ? "#5c4738" : "#a8734d");
    px(ctx, x + 6, y + 44, 8, 10, "#3b281c");
    px(ctx, x + 98, y + 44, 8, 10, "#3b281c");

    // Monitor (malap bila tiada orang, menyala terang bila bekerja)
    const screenColor = active
      ? (tick % 16 < 8 ? "#38bdf8" : "#818cf8")
      : (isNight ? "#0f172a" : "#334155");

    px(ctx, x + 38, y - 6, 36, 24, "#1e293b");
    px(ctx, x + 41, y - 3, 30, 18, screenColor);
    px(ctx, x + 52, y + 18, 8, 5, "#334155");
    px(ctx, x + 40, y + 26, 32, 8, "#334155");

    if (agent.prop === "docs") {
      px(ctx, x + 10, y + 10, 20, 16, "#f8fafc");
      px(ctx, x + 12, y + 14, 14, 2, "#94a3b8");
      px(ctx, x + 82, y + 14, 18, 12, "#ef4444");
    } else if (agent.prop === "research") {
      px(ctx, x + 10, y + 12, 20, 14, "#10b981");
      px(ctx, x + 12, y + 8, 18, 12, "#f59e0b");
      px(ctx, x + 82, y + 10, 18, 18, "#f8fafc");
    } else if (agent.prop === "social") {
      px(ctx, x + 14, y + 12, 10, 16, "#0f172a");
      px(ctx, x + 16, y + 14, 6, 12, "#f472b6");
      px(ctx, x + 86, y + 4, 14, 14, "#fef08a");
    } else if (agent.prop === "code") {
      px(ctx, x + 76, y - 4, 28, 22, "#1e293b");
      px(ctx, x + 79, y - 1, 22, 16, active ? "#10b981" : "#1e293b");
      px(ctx, x + 12, y + 18, 12, 10, "#f8fafc");
    } else if (agent.prop === "video") {
      px(ctx, x + 10, y + 6, 18, 16, "#111827");
      px(ctx, x + 13, y + 9, 12, 10, active ? "#ef4444" : "#450a0a");
      px(ctx, x + 82, y + 14, 20, 12, "#38bdf8");
    }

    // Lampu meja
    px(ctx, x + 96, y + 26, 8, 10, "#475569");
    px(ctx, x + 94, y + 22, 12, 6, isNight && active ? "#fde047" : "#94a3b8");

    // Papan nama meja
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
    const isWalking = (agent.state === "walking_to_desk" || agent.state === "walking_to_lounge") && !isPortrait;
    const isSleeping = agent.state === "lounge" && agent.activity === "sleep" && !isPortrait;

    const bob = isWalking
      ? Math.sin(agent.walkFrame * 0.35) * 2.5 * s
      : (isBusy ? Math.sin(tick * 0.45) * 1.5 * s : (isSleeping ? Math.sin(tick * 0.05) * 0.6 * s : Math.sin(tick * 0.08 + agent.blinkOffset) * 0.8 * s));

    const x = cx;
    const y = cy + bob;

    if (!isPortrait) {
      if (isHovered) {
        px(c, cx - 18, cy - 36, 36, 44, "rgba(255, 255, 255, 0.18)");
      }
      if (isBusy) {
        const pulse = 0.22 + Math.abs(Math.sin(tick * 0.12)) * 0.25;
        c.fillStyle = `rgba(255, 89, 94, ${pulse})`;
        c.beginPath();
        c.arc(cx, cy - 14, 24, 0, Math.PI * 2);
        c.fill();
      }
      px(c, cx - 10, cy + 4, 20, 5, "rgba(0,0,0,0.28)");
    }

    // Kaki
    const legShift = isWalking ? Math.sin(agent.walkFrame * 0.35) * 3 * s : 0;
    px(c, x - 7 * s, y - 2 * s + legShift, 5 * s, 8 * s, "#1f2937");
    px(c, x + 2 * s, y - 2 * s - legShift, 5 * s, 8 * s, "#1f2937");

    // Badan / Baju
    px(c, x - 10 * s, y - 16 * s, 20 * s, 15 * s, agent.shirt);
    px(c, x - 3 * s, y - 16 * s, 6 * s, 3 * s, "#f8fafc");

    // Tangan (ikut aktiviti)
    let leftHandY = 0;
    let rightHandY = 0;
    if (isBusy) {
      leftHandY = Math.sin(tick * 0.55 + agent.blinkOffset) * 2.5 * s;
      rightHandY = -leftHandY;
    } else if (agent.state === "lounge" && !isPortrait) {
      if (agent.activity === "game") {
        leftHandY = Math.sin(tick * 0.4) * 1.5 * s;
        rightHandY = -leftHandY;
      } else if (agent.activity === "eat" || agent.activity === "coffee") {
        rightHandY = Math.sin(tick * 0.18) * 3 * s - 2 * s;
      }
    }

    px(c, x - 13 * s, y - 14 * s + leftHandY, 4 * s, 9 * s, agent.skin);
    px(c, x + 9 * s, y - 14 * s + rightHandY, 4 * s, 9 * s, agent.skin);

    // Prop kecil di tangan semasa di Ruang Rehat
    if (agent.state === "lounge" && !isPortrait) {
      if (agent.activity === "game") {
        px(c, x - 7, y - 10, 14, 6, "#1e293b");
        px(c, x - 5, y - 8, 3, 2, "#38bdf8");
        px(c, x + 2, y - 8, 3, 2, "#ef4444");
      } else if (agent.activity === "coffee") {
        px(c, x + 10, y - 12 + rightHandY, 7, 7, "#f8fafc");
      } else if (agent.activity === "eat") {
        px(c, x + 10, y - 12 + rightHandY, 7, 7, "#f472b6");
      }
    }

    // Kepala & Rambut
    px(c, x - 9 * s, y - 31 * s, 18 * s, 16 * s, agent.skin);
    px(c, x - 10 * s, y - 34 * s, 20 * s, 7 * s, agent.hair);
    px(c, x - 10 * s, y - 29 * s, 3 * s, 5 * s, agent.hair);
    px(c, x + 7 * s, y - 29 * s, 3 * s, 5 * s, agent.hair);

    // Mata (tertutup bila tidur atau berkelip)
    const blinking = ((tick + agent.blinkOffset) % 150) > 143;
    if ((blinking || isSleeping) && !isPortrait) {
      px(c, x - 5 * s, y - 23 * s, 3 * s, 1.5 * s, "#111827");
      px(c, x + 2 * s, y - 23 * s, 3 * s, 1.5 * s, "#111827");
    } else {
      px(c, x - 5 * s, y - 24 * s, 3 * s, 3 * s, "#111827");
      px(c, x + 2 * s, y - 24 * s, 3 * s, 3 * s, "#111827");
    }

    if (agent.glasses) {
      px(c, x - 6 * s, y - 25 * s, 5 * s, 5 * s, "rgba(15,23,42,0.35)");
      px(c, x + 1 * s, y - 25 * s, 5 * s, 5 * s, "rgba(15,23,42,0.35)");
      px(c, x - 1 * s, y - 23 * s, 2 * s, 1.5 * s, "#111827");
    }

    px(c, x - 2 * s, y - 19 * s, 4 * s, 1.5 * s, "#7c2d12");

    // Animasi Zzz bila tidur, atau ikon sibuk bila bekerja
    if (isSleeping) {
      const zFloat = (tick % 60) * 0.3;
      c.fillStyle = "#fef08a";
      c.font = "bold 12px monospace";
      c.textAlign = "center";
      c.fillText("Zzz", x + 14, y - 34 - zFloat);
    } else if (isBusy) {
      const floatY = Math.sin(tick * 0.14) * 3;
      c.font = "14px sans-serif";
      c.textAlign = "center";
      c.fillText(agent.busyIcon, x, y - 40 + floatY);
    }
  }

  // --- Buih Ucapan (Speech Bubble) ---
  function drawSpeechBubble(agent) {
    const busy = isAgentBusy(agent);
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

    bx = Math.max(8, Math.min(W - bw - 8, bx));

    px(ctx, bx - 2, by - 2, bw + 4, bh + 4, "#1e293b");
    px(ctx, bx, by, bw, bh, busy ? "#fff1f2" : "#ffffff");
    px(ctx, agent.x - 3, by + bh, 6, 4, "#1e293b");
    px(ctx, agent.x - 2, by + bh, 4, 3, busy ? "#fff1f2" : "#ffffff");

    ctx.fillStyle = busy ? "#be123c" : "#1e293b";
    ctx.textAlign = "left";
    ctx.fillText(clipped, bx + 8, by + 15);
  }

  // --- Pencahayaan Mod Malam ---
  function drawNightLighting() {
    if (!isNight) return;

    ctx.fillStyle = "rgba(10, 18, 40, 0.38)";
    ctx.fillRect(0, 0, W, H);

    // Cahaya TV di Ruang Rehat waktu malam
    const tvGrad = ctx.createRadialGradient(475, 390, 10, 475, 420, 140);
    tvGrad.addColorStop(0, "rgba(56, 189, 248, 0.25)");
    tvGrad.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = tvGrad;
    ctx.fillRect(335, 280, 280, 280);

    // Cahaya lampu meja untuk ejen yang sedang bekerja
    agents.forEach(agent => {
      if (agent.state !== "busy") return;
      const lx = agent.desk.x + 42;
      const ly = agent.desk.y + 2;
      const grad = ctx.createRadialGradient(lx, ly, 6, lx, ly, 92);
      grad.addColorStop(0, "rgba(253, 224, 71, 0.34)");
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

      // Berjalan ke meja kerja (apabila diberi tugasan)
      if (agent.state === "walking_to_desk" && agent.target) {
        const dx = agent.target.x - agent.x;
        const dy = agent.target.y - agent.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2.5) {
          agent.x += (dx / dist) * 2.3;
          agent.y += (dy / dist) * 2.3;
          agent.walkFrame++;
        } else {
          agent.x = agent.target.x;
          agent.y = agent.target.y;
          agent.state = "busy";
          agent.target = null;
        }
        return;
      }

      // Sedang bekerja di meja
      if (agent.state === "busy") {
        return;
      }

      // Berjalan ke spot Ruang Rehat
      if (agent.state === "walking_to_lounge" && agent.target) {
        const dx = agent.target.x - agent.x;
        const dy = agent.target.y - agent.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 2.5) {
          agent.x += (dx / dist) * 1.65;
          agent.y += (dy / dist) * 1.65;
          agent.walkFrame++;
        } else {
          agent.x = agent.target.x;
          agent.y = agent.target.y;
          agent.state = "lounge";
          agent.target = null;
          const spot = LOUNGE_SPOTS.find(s => s.id === agent.spotId);
          agent.bubbleText = spot ? spot.label : "🛋️ Rehat...";
          agent.bubbleTimer = 130;
          agent.waitTimer = 260 + Math.floor(Math.random() * 240);
        }
        return;
      }

      // Di Ruang Rehat: sesekali tukar aktiviti atau keluarkan dialog santai
      if (agent.state === "lounge") {
        agent.waitTimer--;
        if (agent.waitTimer <= 0) {
          if (Math.random() < 0.5) {
            const nextSpot = pickFreeLoungeSpot(agent.id, agent.spotId);
            if (nextSpot && nextSpot.id !== agent.spotId) {
              agent.spotId = nextSpot.id;
              agent.activity = nextSpot.activity;
              agent.state = "walking_to_lounge";
              agent.target = { x: nextSpot.x, y: nextSpot.y };
              return;
            }
          }
          const spot = LOUNGE_SPOTS.find(s => s.id === agent.spotId);
          agent.bubbleText = spot ? spot.label : agent.quotes[0];
          agent.bubbleTimer = 120;
          agent.waitTimer = 220 + Math.floor(Math.random() * 220);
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
  if (!isLiveServer) {
    loadState();
  } else {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
      if (typeof saved.isNight === "boolean") isNight = saved.isNight;
    } catch (_) {}
    pollServerStatus();
    setInterval(pollServerStatus, 1000);
  }
  applyThemeUI();
  renderStatusPills();
  loop();
})();
