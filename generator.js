/**
 * Параметричний генератор деталей меблів та 2D SVG прев'ю
 */
const FurnitureGenerator = {
  generate(cfg) {
    const H = Number(cfg.height);
    const W = Number(cfg.width);
    const D = Number(cfg.depth);
    const T = Number(cfg.thick);
    const sections = Math.max(1, Number(cfg.sections));
    const shelves = Math.max(0, Number(cfg.shelves));
    const doors = Math.max(0, Number(cfg.doors));
    const plinth = Math.max(0, Number(cfg.plinth));
    const type = cfg.type;

    const parts = [];
    const add = (name, length, width, qty, edges, rotate = true) => {
      if (length <= 0 || width <= 0 || qty <= 0) return;
      parts.push({
        id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
        name,
        length: Math.round(length),
        width: Math.round(width),
        qty: Math.round(qty),
        rotate,
        edges: {
          top: edges[0] || 0,
          bottom: edges[1] || 0,
          left: edges[2] || 0,
          right: edges[3] || 0,
        },
      });
    };

    if (type === "desk") {
      // Стіл письмовий
      add("Стільниця", W, D, 1, [2, 2, 2, 2], false);
      add("Опора бокова", H - T, D - 40, 2, [0.5, 2, 2, 0.5], false);
      add("Царга (задня планка)", W - 2 * T, Math.min(350, Math.round(H * 0.45)), 1, [0.5, 0.5, 0, 0], true);
      if (shelves > 0) {
        const shelfW = Math.min(400, Math.round((W - 2 * T) * 0.35));
        add("Полиця під столом", shelfW, D - 80, shelves, [2, 0, 0, 0], true);
      }
      return { parts, backPanel: null };
    }

    // Шафа, тумба, стелаж
    const innerW = W - 2 * T;
    const bodyH = H;
    const sideDepth = doors > 0 ? D - T - 2 : D; // запас на накладні фасади

    // Боковини (лицьова сторона - 2мм, низ/верх - 0.5мм)
    add("Боковина", bodyH, sideDepth, 2, [2, 0, 0.5, 0.5], false);

    // Верх і низ (вкладні між боковинами)
    add("Дах (верх)", innerW, sideDepth, 1, [2, 0, 0, 0], false);
    add("Дно (низ)", innerW, sideDepth, 1, [2, 0, 0, 0], false);

    // Цоколь
    if (plinth > 0) {
      add("Цоколь передній", innerW, plinth, 1, [0.5, 0.5, 0, 0], true);
      add("Цоколь задній (ребро)", innerW, plinth, 1, [0.5, 0, 0, 0], true);
    }

    // Вертикальні перегородки
    const dividers = Math.max(0, sections - 1);
    const innerH = bodyH - plinth - 2 * T;
    if (dividers > 0) {
      add("Перегородка вертикальна", innerH, sideDepth - 10, dividers, [2, 0, 0, 0], false);
    }

    // Полиці
    if (shelves > 0) {
      const secW = (innerW - dividers * T) / sections;
      add("Полиця", secW, sideDepth - 20, shelves, [2, 0, 0, 0], true);
    }

    // Фасади (дверцята) — кромка 2 мм по периметру
    if (doors > 0) {
      const doorH = bodyH - plinth - 4;
      const doorW = (W - (doors + 1) * 3) / doors;
      add("Фасад (дверцята)", doorH, doorW, doors, [2, 2, 2, 2], false);
    }

    // Задня стінка (ХДФ 4мм)
    const backPanel = cfg.backPanel
      ? {
          name: "Задня стінка (ДВП/ХДФ 4 мм)",
          length: Math.round(bodyH - plinth - 4),
          width: Math.round(W - 4),
          area: (((bodyH - plinth - 4) * (W - 4)) / 1_000_000).toFixed(2),
        }
      : null;

    return { parts, backPanel };
  },

  renderPreviewSVG(cfg) {
    const H = Number(cfg.height) || 2000;
    const W = Number(cfg.width) || 1000;
    const D = Number(cfg.depth) || 600;
    const T = Number(cfg.thick) || 18;
    const sections = Math.max(1, Number(cfg.sections) || 1);
    const shelves = Math.max(0, Number(cfg.shelves) || 0);
    const doors = Math.max(0, Number(cfg.doors) || 0);
    const plinth = cfg.type === "desk" ? 0 : Math.max(0, Number(cfg.plinth) || 0);

    const pad = 55;
    const maxDraw = 320;
    const scale = Math.min(maxDraw / W, maxDraw / H);
    const sw = W * scale;
    const sh = H * scale;
    const tPx = Math.max(3, T * scale);
    const plPx = plinth * scale;

    const svgW = sw + pad * 2;
    const svgH = sh + pad * 2;
    const x0 = pad;
    const y0 = pad;

    let inner = "";

    if (cfg.type === "desk") {
      // Стільниця
      inner += `<rect x="${x0}" y="${y0}" width="${sw}" height="${tPx * 1.4}" fill="#3b82f6" fill-opacity="0.35" stroke="#60a5fa" stroke-width="1.5"/>`;
      // Ніжки
      inner += `<rect x="${x0 + 6}" y="${y0 + tPx * 1.4}" width="${tPx}" height="${sh - tPx * 1.4}" fill="#1e293b" stroke="#60a5fa" stroke-width="1.5"/>`;
      inner += `<rect x="${x0 + sw - tPx - 6}" y="${y0 + tPx * 1.4}" width="${tPx}" height="${sh - tPx * 1.4}" fill="#1e293b" stroke="#60a5fa" stroke-width="1.5"/>`;
      // Царга
      inner += `<rect x="${x0 + 6 + tPx}" y="${y0 + tPx * 1.4}" width="${sw - 12 - 2 * tPx}" height="${sh * 0.35}" fill="#1e293b" fill-opacity="0.5" stroke="#475569" stroke-dasharray="4 3"/>`;
    } else {
      // Корпус
      inner += `<rect x="${x0}" y="${y0}" width="${sw}" height="${sh}" fill="#1e293b" stroke="#60a5fa" stroke-width="2"/>`;
      // Цоколь
      if (plPx > 0) {
        inner += `<rect x="${x0 + tPx}" y="${y0 + sh - plPx}" width="${sw - 2 * tPx}" height="${plPx}" fill="#0f172a" stroke="#475569" stroke-width="1"/>`;
      }
      // Перегородки
      const innerW = sw - 2 * tPx;
      const innerH = sh - plPx - 2 * tPx;
      const secW = innerW / sections;
      for (let i = 1; i < sections; i++) {
        const dx = x0 + tPx + i * secW;
        inner += `<line x1="${dx}" y1="${y0 + tPx}" x2="${dx}" y2="${y0 + sh - plPx - tPx}" stroke="#60a5fa" stroke-width="${tPx}"/>`;
      }
      // Полиці (розподіляємо по секціях)
      for (let s = 0; s < shelves; s++) {
        const secIdx = s % sections;
        const countInSec = Math.ceil((shelves - secIdx) / sections);
        const posInSec = Math.floor(s / sections) + 1;
        const sy = y0 + tPx + (innerH / (countInSec + 1)) * posInSec;
        const sx1 = x0 + tPx + secIdx * secW + 2;
        const sx2 = x0 + tPx + (secIdx + 1) * secW - 2;
        inner += `<line x1="${sx1}" y1="${sy}" x2="${sx2}" y2="${sy}" stroke="#94a3b8" stroke-width="${Math.max(2, tPx * 0.8)}"/>`;
      }
      // Дверцята (напівпрозорі з ручками)
      if (doors > 0) {
        const dW = sw / doors;
        for (let d = 0; d < doors; d++) {
          const dx = x0 + d * dW + 2;
          inner += `<rect x="${dx}" y="${y0 + 2}" width="${dW - 4}" height="${sh - plPx - 4}" fill="#3b82f6" fill-opacity="0.14" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="6 3"/>`;
          const hx = d % 2 === 0 ? dx + dW - 14 : dx + 10;
          inner += `<line x1="${hx}" y1="${y0 + (sh - plPx) * 0.42}" x2="${hx}" y2="${y0 + (sh - plPx) * 0.56}" stroke="#fbbf24" stroke-width="2.5" stroke-linecap="round"/>`;
        }
      }
    }

    // Розмірні лінії
    const dims = `
      <line x1="${x0}" y1="${y0 - 18}" x2="${x0 + sw}" y2="${y0 - 18}" stroke="#94a3b8" stroke-width="1"/>
      <text x="${x0 + sw / 2}" y="${y0 - 24}" fill="#eef1f6" font-size="12" text-anchor="middle">${W} мм</text>

      <line x1="${x0 - 18}" y1="${y0}" x2="${x0 - 18}" y2="${y0 + sh}" stroke="#94a3b8" stroke-width="1"/>
      <text x="${x0 - 24}" y="${y0 + sh / 2}" fill="#eef1f6" font-size="12" text-anchor="middle" transform="rotate(-90 ${x0 - 24} ${y0 + sh / 2})">${H} мм</text>

      <text x="${x0 + sw / 2}" y="${y0 + sh + 28}" fill="#94a3b8" font-size="12" text-anchor="middle">Глибина: ${D} мм • ДСП: ${T} мм</text>
    `;

    return `<svg viewBox="0 0 ${svgW} ${svgH}" xmlns="http://www.w3.org/2000/svg">${inner}${dims}</svg>`;
  },
};
