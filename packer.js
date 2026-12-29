/**
 * 2D Bin Packing (MaxRects Best Short Side Fit) для розкрою листових матеріалів
 */
const SheetPacker = {
  pack(parts, sheetCfg) {
    const sheetL = Number(sheetCfg.length) || 2800;
    const sheetW = Number(sheetCfg.width) || 2070;
    const kerf = Number(sheetCfg.kerf) || 4;
    const trim = Number(sheetCfg.trim) || 10;

    const usableL = sheetL - 2 * trim;
    const usableW = sheetW - 2 * trim;

    // Розгортаємо деталі по кількості
    const items = [];
    parts.forEach((p, idx) => {
      for (let q = 0; q < Number(p.qty); q++) {
        items.push({
          ...p,
          code: `D${idx + 1}`,
          w: Number(p.length),
          h: Number(p.width),
        });
      }
    });

    // Сортуємо від найбільших до найменших (за максимальною стороною, потім за площею)
    items.sort((a, b) => Math.max(b.w, b.h) - Math.max(a.w, a.h) || b.w * b.h - a.w * a.h);

    const sheets = [];
    const unplaced = [];

    const createSheet = () => ({
      length: sheetL,
      width: sheetW,
      trim,
      freeRects: [{ x: trim, y: trim, w: usableL, h: usableW }],
      placed: [],
    });

    for (const item of items) {
      let placed = false;

      for (const sheet of sheets) {
        if (this.tryPlace(sheet, item, kerf)) {
          placed = true;
          break;
        }
      }

      if (!placed) {
        const newSheet = createSheet();
        if (this.tryPlace(newSheet, item, kerf)) {
          sheets.push(newSheet);
        } else {
          unplaced.push(item);
        }
      }
    }

    // Статистика по кожному листу
    const totalSheetArea = (sheetL * sheetW) / 1_000_000;
    sheets.forEach((s) => {
      const usedArea = s.placed.reduce((acc, r) => acc + (r.w * r.h) / 1_000_000, 0);
      s.usedArea = usedArea;
      s.efficiency = Math.min(100, (usedArea / totalSheetArea) * 100);
      s.waste = Math.max(0, 100 - s.efficiency);
    });

    return { sheets, unplaced, sheetArea: totalSheetArea };
  },

  tryPlace(sheet, item, kerf) {
    let bestScore = Infinity;
    let bestRect = null;
    let bestRotated = false;

    const pw = item.w;
    const ph = item.h;

    for (const fr of sheet.freeRects) {
      // Без повороту
      if (pw <= fr.w && ph <= fr.h) {
        const score = Math.min(fr.w - pw, fr.h - ph);
        if (score < bestScore) {
          bestScore = score;
          bestRect = { x: fr.x, y: fr.y, w: pw, h: ph };
          bestRotated = false;
        }
      }
      // З поворотом на 90°, якщо дозволено
      if (item.rotate && ph <= fr.w && pw <= fr.h) {
        const score = Math.min(fr.w - ph, fr.h - pw);
        if (score < bestScore) {
          bestScore = score;
          bestRect = { x: fr.x, y: fr.y, w: ph, h: pw };
          bestRotated = true;
        }
      }
    }

    if (!bestRect) return false;

    // Зберігаємо розміщену деталь (з урахуванням повороту кромки)
    let edges = { ...item.edges };
    if (bestRotated) {
      edges = {
        top: item.edges.left,
        right: item.edges.top,
        bottom: item.edges.right,
        left: item.edges.bottom,
      };
    }

    sheet.placed.push({
      ...bestRect,
      name: item.name,
      code: item.code,
      origL: item.w,
      origW: item.h,
      rotated: bestRotated,
      edges,
    });

    // Оновлюємо вільні прямокутники з урахуванням пропилу
    const cutBox = {
      x: bestRect.x,
      y: bestRect.y,
      w: bestRect.w + kerf,
      h: bestRect.h + kerf,
    };

    const nextFree = [];
    for (const fr of sheet.freeRects) {
      if (!this.intersects(fr, cutBox)) {
        nextFree.push(fr);
        continue;
      }
      // Розбиваємо вільний прямокутник навколо вставленої деталі
      if (cutBox.x > fr.x) {
        nextFree.push({ x: fr.x, y: fr.y, w: cutBox.x - fr.x, h: fr.h });
      }
      if (cutBox.x + cutBox.w < fr.x + fr.w) {
        nextFree.push({
          x: cutBox.x + cutBox.w,
          y: fr.y,
          w: fr.x + fr.w - (cutBox.x + cutBox.w),
          h: fr.h,
        });
      }
      if (cutBox.y > fr.y) {
        nextFree.push({ x: fr.x, y: fr.y, w: fr.w, h: cutBox.y - fr.y });
      }
      if (cutBox.y + cutBox.h < fr.y + fr.h) {
        nextFree.push({
          x: fr.x,
          y: cutBox.y + cutBox.h,
          w: fr.w,
          h: fr.y + fr.h - (cutBox.y + cutBox.h),
        });
      }
    }

    // Прибираємо вкладені прямокутники
    sheet.freeRects = this.pruneFreeRects(nextFree);
    return true;
  },

  intersects(a, b) {
    return !(b.x >= a.x + a.w || b.x + b.w <= a.x || b.y >= a.y + a.h || b.y + b.h <= a.y);
  },

  pruneFreeRects(rects) {
    const res = [];
    for (let i = 0; i < rects.length; i++) {
      const a = rects[i];
      if (a.w <= 10 || a.h <= 10) continue;
      let contained = false;
      for (let j = 0; j < rects.length; j++) {
        if (i === j) continue;
        const b = rects[j];
        if (a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h) {
          contained = true;
          break;
        }
      }
      if (!contained) res.push(a);
    }
    return res;
  },

  renderSheetSVG(sheet, index) {
    const L = sheet.length;
    const W = sheet.width;
    const t = sheet.trim;

    let partsSVG = "";
    sheet.placed.forEach((p) => {
      const fontSize = Math.max(24, Math.min(48, Math.min(p.w, p.h) * 0.14));
      const label = `${p.code} (${p.origL}×${p.origW})${p.rotated ? " ↻" : ""}`;

      // Прямокутник деталі
      partsSVG += `
        <g>
          <rect x="${p.x}" y="${p.y}" width="${p.w}" height="${p.h}"
                fill="#1e3a5f" stroke="#60a5fa" stroke-width="3" />
      `;

      // Відображення кромки на карті розкрою
      const drawEdge = (val, x1, y1, x2, y2) => {
        if (!val) return "";
        const col = val === 2 ? "#ef4444" : "#f59e0b";
        return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="10" stroke-linecap="butt"/>`;
      };
      partsSVG += drawEdge(p.edges.top, p.x, p.y + 5, p.x + p.w, p.y + 5);
      partsSVG += drawEdge(p.edges.bottom, p.x, p.y + p.h - 5, p.x + p.w, p.y + p.h - 5);
      partsSVG += drawEdge(p.edges.left, p.x + 5, p.y, p.x + 5, p.y + p.h);
      partsSVG += drawEdge(p.edges.right, p.x + p.w - 5, p.y, p.x + p.w - 5, p.y + p.h);

      // Текст
      partsSVG += `
          <text x="${p.x + p.w / 2}" y="${p.y + p.h / 2 - fontSize * 0.2}"
                fill="#ffffff" font-size="${fontSize}" font-weight="700" text-anchor="middle" dominant-baseline="middle">
            ${label}
          </text>
          <text x="${p.x + p.w / 2}" y="${p.y + p.h / 2 + fontSize * 0.9}"
                fill="#cbd5e1" font-size="${fontSize * 0.72}" text-anchor="middle" dominant-baseline="middle">
            ${p.name.slice(0, 22)}
          </text>
        </g>
      `;
    });

    return `
      <svg viewBox="0 0 ${L} ${W}" xmlns="http://www.w3.org/2000/svg">
        <rect x="0" y="0" width="${L}" height="${W}" fill="#171b24" stroke="#475569" stroke-width="6"/>
        <rect x="${t}" y="${t}" width="${L - 2 * t}" height="${W - 2 * t}" fill="none" stroke="#334155" stroke-width="3" stroke-dasharray="16 12"/>
        ${partsSVG}
      </svg>
    `;
  },
};
