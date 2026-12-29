/**
 * Модуль для завантаження фото/наброска, малювання на полотні та AI-аналізу через Gemini API
 */
const SketchModule = {
  canvas: null,
  ctx: null,
  drawing: false,
  bgImage: null,

  init(onPartsExtracted) {
    this.canvas = document.getElementById("sketchCanvas");
    this.ctx = this.canvas.getContext("2d");
    this.onPartsExtracted = onPartsExtracted;

    this.clearCanvas();

    const dropZone = document.getElementById("dropZone");
    const fileInput = document.getElementById("sketchInput");

    dropZone.addEventListener("click", () => fileInput.click());
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      if (e.dataTransfer.files[0]) this.loadFile(e.dataTransfer.files[0]);
    });
    fileInput.addEventListener("change", (e) => {
      if (e.target.files[0]) this.loadFile(e.target.files[0]);
    });

    // Малювання мишкою / пальцем
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const clientX = e.touches ? e.touches[0].clientX : e.clientX;
      const clientY = e.touches ? e.touches[0].clientY : e.clientY;
      return {
        x: ((clientX - rect.left) / rect.width) * this.canvas.width,
        y: ((clientY - rect.top) / rect.height) * this.canvas.height,
      };
    };

    const start = (e) => {
      this.drawing = true;
      const p = getPos(e);
      this.ctx.beginPath();
      this.ctx.moveTo(p.x, p.y);
      this.ctx.strokeStyle = "#1d4ed8";
      this.ctx.lineWidth = 3;
      this.ctx.lineCap = "round";
    };
    const move = (e) => {
      if (!this.drawing) return;
      e.preventDefault();
      const p = getPos(e);
      this.ctx.lineTo(p.x, p.y);
      this.ctx.stroke();
    };
    const stop = () => {
      this.drawing = false;
    };

    this.canvas.addEventListener("mousedown", start);
    this.canvas.addEventListener("mousemove", move);
    window.addEventListener("mouseup", stop);

    this.canvas.addEventListener("touchstart", start, { passive: false });
    this.canvas.addEventListener("touchmove", move, { passive: false });
    window.addEventListener("touchend", stop);

    document.getElementById("btnClearSketch").addEventListener("click", () => {
      this.bgImage = null;
      this.clearCanvas();
    });

    document.getElementById("btnAnalyzeSketch").addEventListener("click", () => this.analyzeWithAI());
  },

  clearCanvas() {
    this.ctx.fillStyle = "#ffffff";
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    // Легка сітка
    this.ctx.strokeStyle = "#e2e8f0";
    this.ctx.lineWidth = 1;
    for (let x = 0; x < this.canvas.width; x += 35) {
      this.ctx.beginPath();
      this.ctx.moveTo(x, 0);
      this.ctx.lineTo(x, this.canvas.height);
      this.ctx.stroke();
    }
    for (let y = 0; y < this.canvas.height; y += 35) {
      this.ctx.beginPath();
      this.ctx.moveTo(0, y);
      this.ctx.lineTo(this.canvas.width, y);
      this.ctx.stroke();
    }
  },

  loadFile(file) {
    const reader = new FileReader();
    reader.onload = (ev) => {
      const img = new Image();
      img.onload = () => {
        this.clearCanvas();
        const scale = Math.min(this.canvas.width / img.width, this.canvas.height / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const x = (this.canvas.width - w) / 2;
        const y = (this.canvas.height - h) / 2;
        this.ctx.drawImage(img, x, y, w, h);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  },

  async analyzeWithAI() {
    const status = document.getElementById("aiStatus");
    const extraNote = document.getElementById("sketchPrompt").value.trim();

    status.style.color = "#60a5fa";
    status.textContent = "⏳ Аналізую ескіз та розраховую деталі...";

    const base64Data = this.canvas.toDataURL("image/jpeg", 0.85).split(",")[1];

    const prompt = `Ти досвідчений конструктор корпусних меблів. Проаналізуй цей ескіз/набросок меблів${
      extraNote ? ` (додатково: ${extraNote})` : ""
    }.
Видай ТІЛЬКИ валідний JSON масив деталей для розкрою ДСП (18 мм за замовчуванням, якщо не вказано інше), враховуючи віднімання товщини плит.
Формат кожного об'єкта:
{
  "name": "Назва деталі українською",
  "length": число в мм,
  "width": число в мм,
  "qty": кількість (ціле число),
  "rotate": true або false,
  "edges": { "top": 0 | 0.5 | 2, "bottom": 0 | 0.5 | 2, "left": 0 | 0.5 | 2, "right": 0 | 0.5 | 2 }
}
Без жодного тексту до або після JSON.`;

    try {
      const resp = await fetch("/.netlify/functions/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt, image: base64Data }),
      });

      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${errText.slice(0, 120)}`);
      }

      const data = await resp.json();
      let text = "";
      if (Array.isArray(data.outputs)) {
        text = data.outputs
          .map((o) => o.text || (Array.isArray(o.parts) ? o.parts.map((p) => p.text || "").join("") : ""))
          .join("\n");
      } else if (data.candidates) {
        text = data.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("\n") || "";
      }

      const match = text.match(/\[[\s\S]*\]/);
      if (!match) {
        throw new Error("AI не повернув список деталей. Відповідь: " + (text.slice(0, 100) || "порожньо"));
      }
      const parsed = JSON.parse(match[0]);

      if (!Array.isArray(parsed) || parsed.length === 0) {
        throw new Error("Не вдалося розпізнати деталі.");
      }

      const normalized = parsed.map((p) => ({
        id: crypto.randomUUID ? crypto.randomUUID() : String(Math.random()),
        name: String(p.name || "Деталь"),
        length: Math.max(50, Math.round(Number(p.length) || 500)),
        width: Math.max(50, Math.round(Number(p.width) || 300)),
        qty: Math.max(1, Math.round(Number(p.qty) || 1)),
        rotate: p.rotate !== false,
        edges: {
          top: Number(p.edges?.top) || 0,
          bottom: Number(p.edges?.bottom) || 0,
          left: Number(p.edges?.left) || 0,
          right: Number(p.edges?.right) || 0,
        },
      }));

      status.style.color = "#34d399";
      status.textContent = `✅ Розпізнано ${normalized.length} позицій! Переходжу до таблиці...`;
      this.onPartsExtracted(normalized);
    } catch (err) {
      status.style.color = "#f87171";
      status.textContent = `Помилка AI: ${err.message}. Перевір ключ або спробуй чіткіший ескіз.`;
    }
  },
};
