/**
 * Головний контролер CutCraft
 */
const STORAGE_KEY = "cutcraft_projects_v1";

let state = {
  projects: [],
  activeId: null,
};

function defaultProject(name = "Шафа 2200×1200") {
  const cfg = {
    type: "wardrobe",
    height: 2200,
    width: 1200,
    depth: 600,
    thick: 18,
    sections: 2,
    shelves: 5,
    doors: 2,
    plinth: 80,
    backPanel: true,
  };
  const gen = FurnitureGenerator.generate(cfg);
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now()),
    name,
    builder: cfg,
    parts: gen.parts,
    backPanel: gen.backPanel,
    sheet: {
      length: 2800,
      width: 2070,
      kerf: 4,
      trim: 10,
      priceSheet: 1800,
      priceEdge05: 15,
      priceEdge20: 35,
      currency: "₴",
    },
  };
}

function activeProject() {
  return state.projects.find((p) => p.id === state.activeId) || state.projects[0];
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed.projects?.length) {
        state = parsed;
        return;
      }
    }
  } catch (e) {}
  const p = defaultProject();
  state = { projects: [p], activeId: p.id };
  saveState();
}

function showToast(msg) {
  const el = document.getElementById("toast");
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => el.classList.remove("show"), 2600);
}

/* ---------- UI SYNC ---------- */
function renderProjectSelector() {
  const sel = document.getElementById("projectSelect");
  sel.innerHTML = state.projects
    .map((p) => `<option value="${p.id}" ${p.id === state.activeId ? "selected" : ""}>${p.name}</option>`)
    .join("");
}

function syncBuilderInputs() {
  const b = activeProject().builder;
  document.getElementById("bType").value = b.type;
  document.getElementById("bHeight").value = b.height;
  document.getElementById("bWidth").value = b.width;
  document.getElementById("bDepth").value = b.depth;
  document.getElementById("bThick").value = b.thick;
  document.getElementById("bSections").value = b.sections;
  document.getElementById("bShelves").value = b.shelves;
  document.getElementById("bDoors").value = b.doors;
  document.getElementById("bPlinth").value = b.plinth;
  document.getElementById("bBackPanel").checked = !!b.backPanel;
  updateBlueprintPreview();
}

function readBuilderInputs() {
  const b = {
    type: document.getElementById("bType").value,
    height: Number(document.getElementById("bHeight").value) || 2000,
    width: Number(document.getElementById("bWidth").value) || 1000,
    depth: Number(document.getElementById("bDepth").value) || 600,
    thick: Number(document.getElementById("bThick").value) || 18,
    sections: Number(document.getElementById("bSections").value) || 1,
    shelves: Number(document.getElementById("bShelves").value) || 0,
    doors: Number(document.getElementById("bDoors").value) || 0,
    plinth: Number(document.getElementById("bPlinth").value) || 0,
    backPanel: document.getElementById("bBackPanel").checked,
  };
  activeProject().builder = b;
  saveState();
  return b;
}

function updateBlueprintPreview() {
  const cfg = activeProject().builder;
  document.getElementById("blueprintPreview").innerHTML = FurnitureGenerator.renderPreviewSVG(cfg);
  const preview = FurnitureGenerator.generate(cfg);
  const totalPieces = preview.parts.reduce((acc, p) => acc + p.qty, 0);
  document.getElementById("blueprintSummary").innerHTML = `
    <span>Деталей ДСП: <strong>${totalPieces} шт</strong></span>
    <span>Позицій: <strong>${preview.parts.length}</strong></span>
    ${preview.backPanel ? `<span>Задня стінка ХДФ: <strong>${preview.backPanel.length}×${preview.backPanel.width} мм (${preview.backPanel.area} м²)</strong></span>` : ""}
  `;
}

/* ---------- PARTS TABLE & INTERACTIVE EDGE BANDING ---------- */
function nextEdgeVal(cur) {
  if (cur === 0) return 0.5;
  if (cur === 0.5) return 2;
  return 0;
}

function edgeClass(val) {
  if (val === 0.5) return "val-05";
  if (val === 2) return "val-20";
  return "val-0";
}

function edgeTitle(val) {
  if (val === 0.5) return "Кромка 0.5 мм (клікніть щоб змінити)";
  if (val === 2) return "Кромка 2.0 мм (клікніть щоб змінити)";
  return "Без кромки (клікніть щоб додати)";
}

function renderPartsTable() {
  const proj = activeProject();
  const tbody = document.getElementById("partsTableBody");
  const totalCount = proj.parts.reduce((a, p) => a + Number(p.qty), 0);
  document.getElementById("partsCountBadge").textContent = totalCount;

  if (!proj.parts.length) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align:center; padding:30px; color:var(--muted);">
      Немає деталей. Згенеруй їх у вкладці «Макет» або натисни «+ Додати деталь».
    </td></tr>`;
    return;
  }

  tbody.innerHTML = proj.parts
    .map(
      (p, i) => `
      <tr data-id="${p.id}">
        <td><strong>D${i + 1}</strong></td>
        <td><input type="text" class="p-name" value="${p.name}" /></td>
        <td><input type="number" class="p-len" value="${p.length}" min="30" max="5000" /></td>
        <td><input type="number" class="p-wid" value="${p.width}" min="30" max="3000" /></td>
        <td><input type="number" class="p-qty" value="${p.qty}" min="1" max="200" /></td>
        <td style="text-align:center;">
          <input type="checkbox" class="p-rot" ${p.rotate ? "checked" : ""} title="Дозволити поворот на 90° при розкрої" />
        </td>
        <td>
          <div class="edge-widget">
            <div class="edge-side top ${edgeClass(p.edges.top)}" data-side="top" title="${edgeTitle(p.edges.top)}"></div>
            <div class="edge-side bottom ${edgeClass(p.edges.bottom)}" data-side="bottom" title="${edgeTitle(p.edges.bottom)}"></div>
            <div class="edge-side left ${edgeClass(p.edges.left)}" data-side="left" title="${edgeTitle(p.edges.left)}"></div>
            <div class="edge-side right ${edgeClass(p.edges.right)}" data-side="right" title="${edgeTitle(p.edges.right)}"></div>
            <span>${p.length}×${p.width}</span>
          </div>
        </td>
        <td class="no-print">
          <button class="btn btn-ghost btn-del" title="Видалити">✕</button>
        </td>
      </tr>
    `
    )
    .join("");
}

/* ---------- CUTTING & MATERIALS CALC ---------- */
function syncSheetInputs() {
  const s = activeProject().sheet;
  document.getElementById("sLength").value = s.length;
  document.getElementById("sWidth").value = s.width;
  document.getElementById("sKerf").value = s.kerf;
  document.getElementById("sTrim").value = s.trim;
  document.getElementById("pSheet").value = s.priceSheet;
  document.getElementById("pEdge05").value = s.priceEdge05;
  document.getElementById("pEdge20").value = s.priceEdge20;
  document.getElementById("pCurrency").value = s.currency;
}

function readSheetInputs() {
  const s = activeProject().sheet;
  s.length = Number(document.getElementById("sLength").value) || 2800;
  s.width = Number(document.getElementById("sWidth").value) || 2070;
  s.kerf = Number(document.getElementById("sKerf").value) || 0;
  s.trim = Number(document.getElementById("sTrim").value) || 0;
  s.priceSheet = Number(document.getElementById("pSheet").value) || 0;
  s.priceEdge05 = Number(document.getElementById("pEdge05").value) || 0;
  s.priceEdge20 = Number(document.getElementById("pEdge20").value) || 0;
  s.currency = document.getElementById("pCurrency").value;
  saveState();
}

function calculateEdges(parts) {
  let e05 = 0;
  let e20 = 0;
  parts.forEach((p) => {
    const L = Number(p.length) / 1000;
    const W = Number(p.width) / 1000;
    const q = Number(p.qty);
    // top & bottom йдуть по довжині (L), left & right — по ширині (W)
    [
      [p.edges.top, L],
      [p.edges.bottom, L],
      [p.edges.left, W],
      [p.edges.right, W],
    ].forEach(([val, len]) => {
      if (val === 0.5) e05 += len * q;
      if (val === 2) e20 += len * q;
    });
  });
  return {
    e05,
    e20,
    e05WithReserve: e05 * 1.1,
    e20WithReserve: e20 * 1.1,
  };
}

function renderCutting() {
  const proj = activeProject();
  const res = SheetPacker.pack(proj.parts, proj.sheet);
  const edges = calculateEdges(proj.parts);
  const cur = proj.sheet.currency;

  document.getElementById("sheetsCountBadge").textContent = `${res.sheets.length} лист.`;

  const totalUsedArea = res.sheets.reduce((a, s) => a + s.usedArea, 0);
  const totalSheetsArea = res.sheets.length * res.sheetArea;
  const avgEff = totalSheetsArea > 0 ? (totalUsedArea / totalSheetsArea) * 100 : 0;

  const costSheets = res.sheets.length * proj.sheet.priceSheet;
  const costEdges = edges.e05WithReserve * proj.sheet.priceEdge05 + edges.e20WithReserve * proj.sheet.priceEdge20;
  const totalCost = Math.round(costSheets + costEdges);

  document.getElementById("summaryCards").innerHTML = `
    <div class="kpi-card">
      <div class="kpi-label">Потрібно листів ДСП</div>
      <div class="kpi-val">${res.sheets.length} шт</div>
      <div class="kpi-sub">${proj.sheet.length}×${proj.sheet.width} мм (${totalSheetsArea.toFixed(2)} м²)</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Корисне заповнення</div>
      <div class="kpi-val">${avgEff.toFixed(1)}%</div>
      <div class="kpi-sub">Деталі: ${totalUsedArea.toFixed(2)} м² • Відходи: ${(100 - avgEff).toFixed(1)}%</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Кромка 0.5 мм / 2.0 мм</div>
      <div class="kpi-val">${edges.e05.toFixed(1)} м / ${edges.e20.toFixed(1)} м</div>
      <div class="kpi-sub">З запасом +10%: ${edges.e05WithReserve.toFixed(1)} м / ${edges.e20WithReserve.toFixed(1)} м</div>
    </div>
    <div class="kpi-card">
      <div class="kpi-label">Орієнтовна вартість</div>
      <div class="kpi-val">${totalCost.toLocaleString("uk-UA")} ${cur}</div>
      <div class="kpi-sub">Листи: ${Math.round(costSheets)} ${cur} • Кромка: ${Math.round(costEdges)} ${cur}</div>
    </div>
  `;

  const alertEl = document.getElementById("unplacedAlert");
  if (res.unplaced.length) {
    alertEl.classList.remove("hidden");
    alertEl.innerHTML = `⚠️ <strong>Увага:</strong> ${res.unplaced.length} дет. перевищують розмір листа і не помістились: ${res.unplaced
      .map((u) => `${u.name} (${u.w}×${u.h} мм)`)
      .join(", ")}`;
  } else {
    alertEl.classList.add("hidden");
  }

  const container = document.getElementById("sheetsContainer");
  if (!res.sheets.length) {
    container.innerHTML = `<div class="card" style="text-align:center; color:var(--muted); padding:32px;">Додай деталі, щоб побачити карту розкрою.</div>`;
    return;
  }

  container.innerHTML = res.sheets
    .map(
      (s, idx) => `
      <div class="sheet-card">
        <div class="sheet-header">
          <h3>Лист #${idx + 1} (${s.length} × ${s.width} мм)</h3>
          <span class="hint">Деталей: <strong>${s.placed.length}</strong> • Заповнення: <strong>${s.efficiency.toFixed(1)}%</strong> • Відходи: <strong>${s.waste.toFixed(1)}%</strong></span>
        </div>
        <div class="sheet-svg-wrap">
          ${SheetPacker.renderSheetSVG(s, idx)}
        </div>
      </div>
    `
    )
    .join("");
}

/* ---------- EXPORT CSV ---------- */
function exportCSV() {
  const proj = activeProject();
  const rows = [
    ["Код", "Назва", "Довжина (мм)", "Ширина (мм)", "К-сть", "Поворот", "Кромка Верх", "Кромка Низ", "Кромка Ліво", "Кромка Право"],
  ];
  proj.parts.forEach((p, i) => {
    rows.push([
      `D${i + 1}`,
      `"${p.name.replace(/"/g, '""')}"`,
      p.length,
      p.width,
      p.qty,
      p.rotate ? "Так" : "Ні",
      p.edges.top || "",
      p.edges.bottom || "",
      p.edges.left || "",
      p.edges.right || "",
    ]);
  });
  const csv = "\uFEFF" + rows.map((r) => r.join(";")).join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${proj.name.replace(/\s+/g, "_")}_detali.csv`;
  a.click();
  showToast("CSV-файл завантажено");
}

/* ---------- EVENTS ---------- */
function switchTab(tabName) {
  document.querySelectorAll(".step-tab").forEach((b) => b.classList.toggle("active", b.dataset.tab === tabName));
  document.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p.id === `tab-${tabName}`));
  if (tabName === "parts") renderPartsTable();
  if (tabName === "cutting") renderCutting();
}

function initEvents() {
  // Вкладки
  document.querySelectorAll(".step-tab").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.tab));
  });

  // Режими конструктора
  document.querySelectorAll(".mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const mode = btn.dataset.mode;
      document.getElementById("mode-parametric").classList.toggle("hidden", mode !== "parametric");
      document.getElementById("mode-sketch").classList.toggle("hidden", mode !== "sketch");
    });
  });

  // Живе оновлення прев'ю конструктора
  ["bType", "bHeight", "bWidth", "bDepth", "bThick", "bSections", "bShelves", "bDoors", "bPlinth", "bBackPanel"].forEach(
    (id) => {
      document.getElementById(id).addEventListener("input", () => {
        readBuilderInputs();
        updateBlueprintPreview();
      });
    }
  );

  // Генерація деталей
  document.getElementById("btnGenerateParts").addEventListener("click", () => {
    const cfg = readBuilderInputs();
    const res = FurnitureGenerator.generate(cfg);
    activeProject().parts = res.parts;
    activeProject().backPanel = res.backPanel;
    saveState();
    renderPartsTable();
    renderCutting();
    switchTab("parts");
    showToast("Деталі та кромку згенеровано!");
  });

  document.getElementById("btnAppendParts").addEventListener("click", () => {
    const cfg = readBuilderInputs();
    const res = FurnitureGenerator.generate(cfg);
    activeProject().parts.push(...res.parts);
    saveState();
    renderPartsTable();
    renderCutting();
    switchTab("parts");
    showToast("Деталі додано до списку!");
  });

  // Таблиця деталей (делегування подій)
  const tbody = document.getElementById("partsTableBody");
  tbody.addEventListener("input", (e) => {
    const tr = e.target.closest("tr");
    if (!tr) return;
    const part = activeProject().parts.find((p) => p.id === tr.dataset.id);
    if (!part) return;
    part.name = tr.querySelector(".p-name").value;
    part.length = Math.max(10, Number(tr.querySelector(".p-len").value) || 100);
    part.width = Math.max(10, Number(tr.querySelector(".p-wid").value) || 100);
    part.qty = Math.max(1, Number(tr.querySelector(".p-qty").value) || 1);
    part.rotate = tr.querySelector(".p-rot").checked;
    tr.querySelector(".edge-widget span").textContent = `${part.length}×${part.width}`;
    saveState();
    document.getElementById("partsCountBadge").textContent = activeProject().parts.reduce((a, p) => a + p.qty, 0);
  });

  tbody.addEventListener("click", (e) => {
    const tr = e.target.closest("tr");
    if (!tr) return;
    const proj = activeProject();
    const part = proj.parts.find((p) => p.id === tr.dataset.id);
    if (!part) return;

    if (e.target.classList.contains("edge-side")) {
      const side = e.target.dataset.side;
      part.edges[side] = nextEdgeVal(part.edges[side]);
      saveState();
      renderPartsTable();
    } else if (e.target.classList.contains("btn-del")) {
      proj.parts = proj.parts.filter((p) => p.id !== part.id);
      saveState();
      renderPartsTable();
      renderCutting();
    }
  });

  document.getElementById("btnAddPart").addEventListener("click", () => {
    activeProject().parts.push({
      id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
      name: "Нова деталь",
      length: 600,
      width: 400,
      qty: 1,
      rotate: true,
      edges: { top: 2, bottom: 0, left: 0, right: 0 },
    });
    saveState();
    renderPartsTable();
  });

  document.getElementById("btnClearParts").addEventListener("click", () => {
    if (!confirm("Очистити всі деталі в цьому проєкті?")) return;
    activeProject().parts = [];
    saveState();
    renderPartsTable();
    renderCutting();
  });

  document.getElementById("btnGoToCutting").addEventListener("click", () => switchTab("cutting"));

  // Налаштування листа
  ["sLength", "sWidth", "sKerf", "sTrim", "pSheet", "pEdge05", "pEdge20", "pCurrency"].forEach((id) => {
    document.getElementById(id).addEventListener("input", () => {
      readSheetInputs();
      renderCutting();
    });
  });

  // Проєкти
  document.getElementById("projectSelect").addEventListener("change", (e) => {
    state.activeId = e.target.value;
    saveState();
    syncBuilderInputs();
    syncSheetInputs();
    renderPartsTable();
    renderCutting();
  });

  document.getElementById("btnNewProject").addEventListener("click", () => {
    const name = prompt("Назва нового проєкту:", `Проєкт #${state.projects.length + 1}`);
    if (!name) return;
    const p = defaultProject(name.trim());
    state.projects.push(p);
    state.activeId = p.id;
    saveState();
    renderProjectSelector();
    syncBuilderInputs();
    syncSheetInputs();
    renderPartsTable();
    renderCutting();
    showToast(`Створено «${p.name}»`);
  });

  document.getElementById("btnExportCSV").addEventListener("click", exportCSV);
  document.getElementById("btnPrint").addEventListener("click", () => {
    renderPartsTable();
    renderCutting();
    window.print();
  });

  // Модуль наброска + AI
  SketchModule.init((extractedParts) => {
    activeProject().parts = extractedParts;
    saveState();
    renderPartsTable();
    renderCutting();
    switchTab("parts");
    showToast("Деталі з ескізу додано!");
  });
}

// Старт
loadState();
renderProjectSelector();
syncBuilderInputs();
syncSheetInputs();
renderPartsTable();
renderCutting();
initEvents();
