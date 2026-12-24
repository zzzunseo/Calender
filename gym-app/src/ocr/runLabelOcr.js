// ===== 영양성분표 사진 인식 — 브라우저 실행부 =====
// 엔진(onnxruntime-web)과 모델(PP-OCR 한국어)은 앱과 같은 주소에서 처음 쓸 때 한 번만 받고, 이후엔 서비스워커 캐시를 쓴다.
import { makeDict } from "./paddleOcr.js";
import { readLabelImage } from "./labelRead.js";
import detUrl from "./models/det.onnx?url";
import recUrl from "./models/rec_ko.onnx?url";
import dictUrl from "./models/dict_ko.txt?url";
import wasmUrl from "onnxruntime-web/ort-wasm-simd-threaded.wasm?url";

let engineP = null;   // { run, dict, release }

async function fetchBuf(url, onBytes) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to fetch (${res.status})`);
  if (!res.body?.getReader) { const b = new Uint8Array(await res.arrayBuffer()); onBytes(b.length); return b; }
  const rd = res.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const out = new Uint8Array(n); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out;
}

async function getEngine(onProgress) {
  if (!engineP) {
    engineP = (async () => {
      const TOTAL = 30.8e6; let got = 0;
      const tick = (n) => { got += n; onProgress?.({ stage: "engine", ratio: Math.min(0.99, got / TOTAL) }); };
      const [ort, wasm, det, rec, dict] = await Promise.all([
        import("onnxruntime-web/wasm"), fetchBuf(wasmUrl, tick), fetchBuf(detUrl, tick), fetchBuf(recUrl, tick), fetchBuf(dictUrl, tick),
      ]);
      ort.env.wasm.numThreads = 1;          // GitHub Pages에서는 여러 스레드를 못 쓴다
      ort.env.wasm.wasmBinary = wasm.buffer;
      const S = { det: await ort.InferenceSession.create(det), rec: await ort.InferenceSession.create(rec) };
      const run = async (k, x, dims) => {
        const s = S[k], t = new ort.Tensor("float32", x, dims);
        const o = (await s.run({ [s.inputNames[0]]: t }))[s.outputNames[0]];
        return { data: o.data, dims: o.dims };
      };
      return { run, dict: makeDict(new TextDecoder().decode(dict)), release: () => Promise.all([S.det.release(), S.rec.release()]) };
    })().catch((e) => { engineP = null; throw e; });
  }
  return engineP;
}

export async function disposeLabelOcr() {
  if (!engineP) return;
  const p = engineP; engineP = null;
  try { await (await p).release(); } catch { /* 이미 끝남 */ }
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

// crop: {x,y,w,h} 0~1 비율 → RGBA. 아주 큰 사진은 긴 쪽 3000px로 줄임(글자 읽기엔 충분, 메모리 절약)
function toRGBA(img, crop) {
  const iw = img.naturalWidth, ih = img.naturalHeight, c = crop || { x: 0, y: 0, w: 1, h: 1 };
  const sx = Math.round(c.x * iw), sy = Math.round(c.y * ih);
  const sw = Math.max(20, Math.round(c.w * iw)), sh = Math.max(20, Math.round(c.h * ih));
  const sc = Math.min(1, 3000 / Math.max(sw, sh)), w = Math.round(sw * sc), h = Math.round(sh * sc);
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
  const ctx = cv.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingQuality = "high"; ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
  return { d: ctx.getImageData(0, 0, w, h).data, w, h };
}

// 읽은 자리를 표시한 미리보기
function preview(im, boxes) {
  const cv = document.createElement("canvas"); cv.width = im.w; cv.height = im.h;
  const ctx = cv.getContext("2d");
  ctx.putImageData(new ImageData(im.d, im.w, im.h), 0, 0);
  ctx.strokeStyle = "#2fb4ff"; ctx.lineWidth = Math.max(2, im.w / 500);
  for (const b of boxes) if (b.text) { ctx.save(); ctx.translate(b.cx, b.cy); ctx.rotate(b.a); ctx.strokeRect(-b.w / 2, -b.h / 2, b.w, b.h); ctx.restore(); }
  const s = Math.min(1, 900 / Math.max(im.w, im.h)), o = document.createElement("canvas");
  o.width = Math.round(im.w * s); o.height = Math.round(im.h * s);
  o.getContext("2d").drawImage(cv, 0, 0, o.width, o.height);
  return o.toDataURL("image/jpeg", 0.75);
}

// 사진 → 영양값. onProgress({stage:"engine"|"find"|"read"|"zoom", ratio, done, total})
export async function readNutritionLabel(img, crop, onProgress) {
  onProgress?.({ stage: "engine", ratio: 0 });
  const { run, dict } = await getEngine(onProgress);
  const paint = () => new Promise((r) => setTimeout(r, 0));   // 계산 사이사이 화면(진행 막대)이 그려지게
  onProgress?.({ stage: "find" }); await new Promise((r) => setTimeout(r, 30));
  const runP = async (...a) => { const o = await run(...a); await paint(); return o; };
  const r = await readLabelImage(toRGBA(img, crop), runP, dict, onProgress);
  r.preview = preview(r.view, r.boxes);
  delete r.view; delete r.boxes;
  return r;
}
