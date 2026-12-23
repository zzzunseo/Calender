// ===== 영양성분표 사진 인식 — 브라우저 실행부 =====
// 인식 엔진(tesseract.js)은 처음 쓸 때만 불러온다(앱 첫 화면 용량에 영향 없음).
// 엔진·한국어 데이터는 jsDelivr에서 처음 한 번 내려받고 이후엔 브라우저에 저장된 것을 쓴다.
import { findLabelBox, runPipeline, readBandsWith, readKorWith } from "./labelOcr.js";

const TARGET_W = 1400;          // 정리할 때 맞추는 가로 크기 (글자 높이가 인식하기 좋은 30~60px 정도가 됨)
let workersP = null;            // { kor, num } — 시트를 여는 동안 재사용

async function getWorkers(onProgress) {
  if (!workersP) {
    workersP = (async () => {
      const { createWorker } = await import("tesseract.js");
      const logger = (m) => {
        if (m && m.status && /load|initializ|download/i.test(m.status)) onProgress?.({ stage: "engine", ratio: m.progress || 0 });
      };
      const kor = await createWorker(["kor", "eng"], 1, { logger });
      await kor.setParameters({ tessedit_pageseg_mode: "7", preserve_interword_spaces: "1" });
      const num = await createWorker(["eng"], 1, { logger });
      // 숫자·단위 글자만 — "27g"의 g를 8로 읽는 실수를 막는다
      await num.setParameters({ tessedit_pageseg_mode: "7", tessedit_char_whitelist: "0123456789.,gmkcalKL%() " });
      return { kor, num };
    })().catch((e) => { workersP = null; throw e; });
  }
  return workersP;
}

export async function disposeLabelOcr() {
  if (!workersP) return;
  try { const w = await workersP; await Promise.all([w.kor.terminate(), w.num.terminate()]); } catch { /* 이미 끝남 */ }
  workersP = null;
}

// 파일 → <img> (EXIF 회전은 브라우저가 반영)
export function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("사진을 열 수 없어요")); };
    img.src = url;
  });
}

// 사진에서 영양정보 표 자리 자동 찾기 → 자르기 상자 기본값 (못 찾으면 null)
export function guessLabelBox(img) {
  try {
    const iw = img.naturalWidth, ih = img.naturalHeight;
    const W = 240, H = Math.max(1, Math.round(ih * (W / iw)));
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
    const ctx = cv.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, W, H);
    return findLabelBox(ctx.getImageData(0, 0, W, H).data, W, H);
  } catch { return null; }
}

// crop: {x,y,w,h} 0~1 비율 (없으면 전체), scale: 잘린 영역에 곱할 배율
function toGray(img, crop, scale) {
  const iw = img.naturalWidth, ih = img.naturalHeight;
  const c = crop || { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.round(c.x * iw), sy = Math.round(c.y * ih);
  const sw = Math.max(20, Math.round(c.w * iw)), sh = Math.max(20, Math.round(c.h * ih));
  const sc = scale ?? Math.min(2.5, TARGET_W / sw);      // 작은 사진은 키우되 너무 늘리진 않음
  const w = Math.max(20, Math.round(sw * sc)), h = Math.max(20, Math.round(sh * sc));
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Uint8ClampedArray(w * h);
  for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
  return { g, w, h, sc };
}

function grayCanvas({ img, w, h }) {
  const cv = document.createElement("canvas");
  cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d");
  const id = ctx.createImageData(w, h);
  for (let i = 0, j = 0; i < img.length; i++, j += 4) { id.data[j] = id.data[j + 1] = id.data[j + 2] = img[i]; id.data[j + 3] = 255; }
  ctx.putImageData(id, 0, 0);
  return cv;
}

// 사진 → 영양값. onProgress({stage:"engine"|"prep"|"orient"|"read", ratio, done, total, pass})
// 실제 순서(방향 맞추기 → 글자 크기 맞추기 → 두 방식으로 읽고 합치기 → 필요하면 뒤집기)는 labelOcr.runPipeline
export async function readNutritionLabel(img, crop, onProgress) {
  onProgress?.({ stage: "engine", ratio: 0 });
  const { kor, num } = await getWorkers(onProgress);
  onProgress?.({ stage: "prep", ratio: 0 });
  await new Promise((r) => setTimeout(r, 30));          // 진행 표시가 먼저 그려지게
  const first = toGray(img, crop);
  const regray = (f) => { const r = toGray(img, crop, first.sc * f); return { g: r.g, w: r.w, h: r.h }; };
  // 같은 조각을 여러 번 읽으므로 캔버스는 한 번만 만든다
  const cvCache = new WeakMap();
  const cvOf = (c) => { let cv = cvCache.get(c); if (!cv) { cv = grayCanvas(c); cvCache.set(c, cv); } return cv; };
  const ocr = {
    async kor(c) {
      const r = await kor.recognize(cvOf(c), {}, { blocks: true });
      const words = (r.data.blocks || []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines.flatMap((l) => l.words)))
        .map((wd) => ({ text: wd.text, x0: wd.bbox.x0, x1: wd.bbox.x1 }));
      return { text: r.data.text, words };
    },
    async num(c, rect) { return (await num.recognize(cvOf(c), rect ? { rectangle: rect } : {})).data.text; },
  };
  let pass = 1;
  const rec = {
    readBands: (P, ps) => { pass = ps; return readBandsWith(P, ocr, (i, total) =>
      onProgress?.({ stage: "read", pass: ps, done: i, total, ratio: (ps - 1) * 0.5 + (i / Math.max(1, total)) * 0.5 })); },
    readKor: (P, idxs) => readKorWith(P, idxs, ocr),
  };
  const result = await runPipeline(first.g, first.w, first.h, rec,
    (st) => onProgress?.({ ...st, pass: st.pass || pass, ratio: st.stage === "read" ? 0 : 0.1 }), regray);
  onProgress?.({ stage: "read", done: 1, total: 1, ratio: 1 });
  const P = result.prepared;
  result.preview = P ? grayCanvas({ img: P.img, w: P.w, h: P.h }).toDataURL("image/jpeg", 0.7) : null;
  result.bandCount = P ? P.bands.length : 0;
  delete result.prepared;
  return result;
}
