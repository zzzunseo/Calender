// ===== 영양성분표 사진 인식 — 이미지 정리 + 글자 해석 (DOM 없이 순수 계산) =====
// 브라우저(캔버스)와 Node 테스트에서 똑같이 쓰려고 회색조 배열만 다룬다.
//
// 흐름: 회색조 → 대비 늘리기 → 흑백(오츠) → 기울기 바로잡기 → 표 선 지우기 → 잡티 지우기
//      → 글자 줄(띠) 찾기 → 줄마다 [한글 인식] + [숫자만 인식] → 항목 이름 옆 숫자 읽기
//
// 숫자를 따로 읽는 이유: 한글 모델은 "27g"의 g를 8로 자주 읽는다(→ "278").
// 숫자·단위 글자만 허용한 영어 모델로 같은 줄을 한 번 더 읽으면 "27g"이 정확히 나온다.

// ---------- 이미지 정리 ----------

// 오츠 임계값 (밝기 히스토그램을 두 무리로 가장 잘 가르는 값)
export function otsu(gray) {
  const h = new Array(256).fill(0);
  for (let i = 0; i < gray.length; i++) h[gray[i]]++;
  const tot = gray.length;
  let sum = 0; for (let t = 0; t < 256; t++) sum += t * h[t];
  let sb = 0, wb = 0, best = -1, th = 128;
  for (let t = 0; t < 256; t++) {
    wb += h[t]; if (!wb) continue;
    const wf = tot - wb; if (!wf) break;
    sb += t * h[t];
    const mb = sb / wb, mf = (sum - sb) / wf;
    const v = wb * wf * (mb - mf) * (mb - mf);
    if (v > best) { best = v; th = t; }
  }
  return th;
}

// 밝기 1%~99% 구간을 0~255로 늘린다 (누렇거나 어두운 사진 대비)
function stretch(gray) {
  const h = new Array(256).fill(0);
  for (let i = 0; i < gray.length; i++) h[gray[i]]++;
  const cut = gray.length * 0.01;
  let lo = 0, hi = 255, acc = 0;
  for (; lo < 255; lo++) { acc += h[lo]; if (acc > cut) break; }
  acc = 0;
  for (; hi > 0; hi--) { acc += h[hi]; if (acc > cut) break; }
  if (hi - lo < 20) return gray;
  const out = new Uint8ClampedArray(gray.length);
  const k = 255 / (hi - lo);
  for (let i = 0; i < gray.length; i++) out[i] = (gray[i] - lo) * k;
  return out;
}

// 흑백 배열: 1 = 글자(어두움), 0 = 바탕. 글자가 밝은(반전된) 라벨이면 뒤집는다.
function binarize(gray) {
  const th = otsu(gray);
  const bin = new Uint8Array(gray.length);
  let dark = 0;
  for (let i = 0; i < gray.length; i++) { if (gray[i] <= th) { bin[i] = 1; dark++; } }
  if (dark > gray.length * 0.5) for (let i = 0; i < bin.length; i++) bin[i] ^= 1;
  return bin;
}

// 지역 흑백(브래들리 방식): 주변 평균보다 확실히 어두우면 글자.
// 그림자·조명 차이가 있어도 동네마다 기준이 달라서 표가 통째로 날아가지 않는다.
export function adaptiveBinarize(gray, w, h) {
  const S = Math.max(15, Math.round(Math.min(w, h) / 16)) | 1, r = S >> 1;
  const T = 0.16;
  const ii = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) { row += gray[y * w + x]; ii[(y + 1) * (w + 1) + x + 1] = ii[y * (w + 1) + x + 1] + row; }
  }
  const bin = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r), y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r), x1 = Math.min(w, x + r + 1);
      const sum = ii[y1 * (w + 1) + x1] - ii[y0 * (w + 1) + x1] - ii[y1 * (w + 1) + x0] + ii[y0 * (w + 1) + x0];
      const mean = sum / ((x1 - x0) * (y1 - y0));
      if (gray[y * w + x] < mean * (1 - T) && mean - gray[y * w + x] > 12) bin[y * w + x] = 1;
    }
  }
  return bin;
}

// 사진에서 영양정보 표 자리 찾기 (자르기 상자 기본값용).
// 표는 보통 흰/연한 바탕 + 검은 글자 → "채도 낮고 밝은" 큰 덩어리 중 글자가 많은 곳.
// rgba: 작게 줄인 사진(가로 200~300px). 반환: {x,y,w,h} 0~1 비율 또는 null
export function findLabelBox(rgba, w, h) {
  const n = w * h, lum = new Uint8Array(n), sat = new Uint8Array(n);
  for (let i = 0, j = 0; i < n; i++, j += 4) {
    const R = rgba[j], G = rgba[j + 1], B = rgba[j + 2];
    const mx = Math.max(R, G, B), mn = Math.min(R, G, B);
    lum[i] = (R * 299 + G * 587 + B * 114) / 1000; sat[i] = mx - mn;
  }
  const sorted = Array.from(lum).sort((a, b) => a - b);
  const p40 = sorted[Math.floor(n * 0.4)];
  // 밝고(사진의 하위 40% 밝기보다 밝음) 무채색에 가까운 점
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) if (lum[i] > Math.max(70, p40) && sat[i] < 60) mask[i] = 1;
  // 글자·선 때문에 구멍이 숭숭 → 넓게 메운다(가로세로 최대값 필터 = 팽창 후 침식)
  const k = Math.max(2, Math.round(w / 60));
  const dil = (src, rad) => {
    const tmp = new Uint8Array(n), out = new Uint8Array(n);
    for (let y = 0; y < h; y++) { let run = -1e9; for (let x = 0; x < w; x++) { if (src[y * w + x]) run = x; tmp[y * w + x] = x - run <= rad ? 1 : 0; }
      run = 1e9; for (let x = w - 1; x >= 0; x--) { if (src[y * w + x]) run = x; if (run - x <= rad) tmp[y * w + x] = 1; } }
    for (let x = 0; x < w; x++) { let run = -1e9; for (let y = 0; y < h; y++) { if (tmp[y * w + x]) run = y; out[y * w + x] = y - run <= rad ? 1 : 0; }
      run = 1e9; for (let y = h - 1; y >= 0; y--) { if (tmp[y * w + x]) run = y; if (run - y <= rad) out[y * w + x] = 1; } }
    return out;
  };
  const inv = (a) => a.map((v) => (v ? 0 : 1));
  const closed = inv(dil(inv(dil(mask, k)), k));          // 닫기: 글자 구멍 메우기
  const opened = dil(inv(dil(inv(closed), k)), k);        // 열기: 가는 연결 끊기
  // 가장 큰 덩어리 (화면의 6% 이상)
  const seen = new Uint8Array(n), stack = new Int32Array(n);
  let best = null;
  for (let i = 0; i < n; i++) {
    if (!opened[i] || seen[i]) continue;
    let sp = 0; stack[sp++] = i; seen[i] = 1;
    let area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    while (sp) {
      const j = stack[--sp]; area++;
      const x = j % w, y = (j - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      if (x > 0 && opened[j - 1] && !seen[j - 1]) { seen[j - 1] = 1; stack[sp++] = j - 1; }
      if (x < w - 1 && opened[j + 1] && !seen[j + 1]) { seen[j + 1] = 1; stack[sp++] = j + 1; }
      if (y > 0 && opened[j - w] && !seen[j - w]) { seen[j - w] = 1; stack[sp++] = j - w; }
      if (y < h - 1 && opened[j + w] && !seen[j + w]) { seen[j + w] = 1; stack[sp++] = j + w; }
    }
    if (area < n * 0.06) continue;
    // 상자 안에 어두운 글자 점이 적당히 있어야 표 (빈 흰 벽·하늘 제외)
    // 어두움은 상자 안 밝기 기준으로 (흐리고 회색빛 사진에서도 글자가 잡히게)
    const vals = [];
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (opened[y * w + x]) vals.push(lum[y * w + x]);
    vals.sort((a, b) => a - b);
    const bgL = vals[Math.floor(vals.length * 0.7)] || 200;
    let dark = 0, tot = 0;
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { tot++; if (lum[y * w + x] < bgL - Math.max(18, bgL * 0.18)) dark++; }
    const ink = dark / tot;
    if (ink < 0.03 || ink > 0.5) continue;
    const score = area * (0.5 + Math.min(ink, 0.25));
    if (!best || score > best.score) best = { score, x0, y0, x1, y1 };
  }
  if (!best) return null;
  const m = 0.015;
  const x = Math.max(0, best.x0 / w - m), y = Math.max(0, best.y0 / h - m);
  const X = Math.min(1, (best.x1 + 1) / w + m), Y = Math.min(1, (best.y1 + 1) / h + m);
  if ((X - x) * (Y - y) > 0.92) return null;   // 거의 전체면 굳이 안 자름
  return { x, y, w: X - x, h: Y - y };
}

// 작은 각도 기울기 추정: 세로 기울임(shear)으로 바로 세웠을 때 줄별 글자량이 가장 "뾰족"한 각도
function estimateSkew(bin, w, h) {
  const step = Math.max(1, Math.floor(w / 400));     // 계산량 줄이기
  let bestA = 0, bestS = -1;
  for (let a = -7; a <= 7.001; a += 0.5) {
    const t = Math.tan(a * Math.PI / 180);
    // 표본 간격(step)으로 줄 번호도 나눠야 빈 줄이 끼지 않는다 (안 나누면 0°가 항상 이김)
    const off = Math.ceil((Math.abs(t) * w) / step) + 1;
    const rows = new Float64Array(Math.ceil(h / step) + 2 * off + 2);
    for (let y = 0; y < h; y += step) {
      const row = y * w;
      for (let x = 0; x < w; x += step) if (bin[row + x]) rows[Math.round((y - x * t) / step) + off]++;
    }
    let s = 0; for (let i = 1; i < rows.length; i++) { const d = rows[i] - rows[i - 1]; s += d * d; }
    if (s > bestS) { bestS = s; bestA = a; }
  }
  return bestA;
}

// 각도만큼 되돌려 세운다 (가장 가까운 픽셀)
function rotateBin(bin, w, h, deg) {
  if (!deg) return { bin, w, h };
  const r = -deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r);
  const W = Math.ceil(Math.abs(w * c) + Math.abs(h * s)), H = Math.ceil(Math.abs(w * s) + Math.abs(h * c));
  const out = new Uint8Array(W * H);
  const cx = w / 2, cy = h / 2, CX = W / 2, CY = H / 2;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const dx = X - CX, dy = Y - CY;
    const x = Math.round(dx * c + dy * s + cx), y = Math.round(-dx * s + dy * c + cy);
    if (x >= 0 && y >= 0 && x < w && y < h) out[Y * W + X] = bin[y * w + x];
  }
  return { bin: out, w: W, h: H };
}

// 표 선 지우기: 가로로 아주 긴 줄, 세로로 아주 긴 줄은 글자가 아니다.
// 사진을 바로 세우면 선이 계단처럼 끊기므로, 작은 틈(gap)은 이어진 것으로 보고 길이를 잰다.
// 선은 점선이어도 빽빽하다(검은 비율 높음). 글자 획을 가로지르는 줄은 듬성듬성해서 걸러진다.
function eraseRuns(bin, len, count, get, set, minLen, gap) {
  for (let line = 0; line < count; line++) {
    let i = 0;
    while (i < len) {
      if (!get(line, i)) { i++; continue; }
      let e = i, last = i, holes = 0, on = 0;
      while (e < len) {
        if (get(line, e)) { last = e; holes = 0; on++; }
        else if (++holes > gap) break;
        e++;
      }
      const span = last - i + 1;
      if (span >= minLen && on / span >= 0.72) for (let k = i; k <= last; k++) set(line, k);
      i = last + 1;
    }
  }
}
function removeRules(bin, w, h) {
  const gap = Math.max(3, Math.round(w / 140));
  const mark = (i) => { if (bin[i] === 1) bin[i] = 2; };
  // 가로 선 (글자 한 획은 길어야 글자 높이 정도라 가로폭 12%면 충분히 길다)
  eraseRuns(bin, w, h, (y, x) => bin[y * w + x] !== 0, (y, x) => mark(y * w + x), Math.max(40, Math.round(w * 0.12)), gap);
  // 세로 선 (세로획보다 훨씬 긴 것 — 이미지 높이 15% 또는 글자 줄 3개 높이)
  eraseRuns(bin, h, w, (x, y) => bin[y * w + x] !== 0, (x, y) => mark(y * w + x), Math.max(40, Math.round(h * 0.15)), gap);
  for (let i = 0; i < bin.length; i++) if (bin[i] === 2) bin[i] = 0;
  // 끊긴 점선처럼 남은 선: 한 줄(가로) 전체에서 검은 점이 45% 넘으면 글자 줄이 아니라 선
  // (글자 줄은 이름·숫자·% 사이 빈칸이 많아 많아야 20~30%)
  const rowMax = w * 0.45, colMax = h * 0.45;
  for (let y = 0; y < h; y++) {
    let n = 0; const row = y * w; for (let x = 0; x < w; x++) n += bin[row + x];
    if (n >= rowMax) for (let x = 0; x < w; x++) bin[row + x] = 0;
  }
  for (let x = 0; x < w; x++) {
    let n = 0; for (let y = 0; y < h; y++) n += bin[y * w + x];
    if (n >= colMax) for (let y = 0; y < h; y++) bin[y * w + x] = 0;
  }
  return bin;
}

// 잡티: 아주 작은 덩어리(연결된 점 묶음) 지우기 — 소수점(.)보다 작은 것만
function despeckle(bin, w, h) {
  const minArea = Math.max(6, Math.round((w / 1400) * (w / 1400) * 14));
  const seen = new Uint8Array(bin.length);
  const stack = new Int32Array(bin.length);
  const comp = [];
  for (let i = 0; i < bin.length; i++) {
    if (!bin[i] || seen[i]) continue;
    let sp = 0; stack[sp++] = i; seen[i] = 1; comp.length = 0;
    while (sp) {
      const j = stack[--sp]; comp.push(j);
      const x = j % w, y = (j - x) / w;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        if (!dx && !dy) continue;
        const X = x + dx, Y = y + dy;
        if (X < 0 || Y < 0 || X >= w || Y >= h) continue;
        const k = Y * w + X;
        if (bin[k] && !seen[k]) { seen[k] = 1; stack[sp++] = k; }
      }
    }
    if (comp.length <= minArea) for (const j of comp) bin[j] = 0;
  }
  return bin;
}

// 덩어리 정리: 글자 크기를 기준으로 글자가 아닌 것(남은 선 조각, 큰 그림, 세로줄) 지우기.
// 반환: 줄 찾기용 마스크 — 아주 작은 점·얇은 조각은 줄 판정에서 뺀다(소수점은 이미지엔 남김)
function cleanComponents(bin, w, h) {
  const n = w * h, lab = new Int32Array(n).fill(-1), stack = new Int32Array(n);
  const comps = [];
  for (let i = 0; i < n; i++) {
    if (!bin[i] || lab[i] >= 0) continue;
    const id = comps.length; let sp = 0; stack[sp++] = i; lab[i] = id;
    let area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    while (sp) {
      const j = stack[--sp]; area++;
      const x = j % w, y = (j - x) / w;
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const X = x + dx, Y = y + dy;
        if ((dx || dy) && X >= 0 && Y >= 0 && X < w && Y < h) { const k = Y * w + X; if (bin[k] && lab[k] < 0) { lab[k] = id; stack[sp++] = k; } }
      }
    }
    comps.push({ area, bw: x1 - x0 + 1, bh: y1 - y0 + 1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
  }
  const hs = comps.filter((c) => c.area >= 20 && c.bh >= 6 && c.bh <= h * 0.2 && c.bw <= w * 0.2).map((c) => c.bh).sort((a, b) => a - b);
  const med = hs.length ? hs[Math.floor(hs.length * 0.6)] : 30;   // 글자 높이 대표값 (60% 지점 — 작은 획 조각에 덜 끌려가게)
  const kill = comps.map((c) =>
    (c.bh <= Math.max(3, med * 0.15) && c.bw >= med * 1.5) ||   // 얇고 긴 조각 = 선
    c.bw >= med * 7 ||                                         // 아주 긴 것 = 선·테두리
    c.bh >= med * 2.4 ||                                       // 글자보다 훨씬 큰 것 = 세로줄·그림
    (c.bh >= med * 1.5 && c.bw <= Math.max(4, med * 0.25)));   // 가늘고 긴 막대 = 표 세로줄 조각
  const tiny = comps.map((c) => c.bh < med * 0.3);
  const mask = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const id = lab[i]; if (id < 0) continue;
    if (kill[id]) bin[i] = 0; else if (!tiny[id]) mask[i] = 1;
  }
  return { mask, med, comps: comps.filter((c, i) => !kill[i] && !tiny[i]) };
}

// 글자 줄(띠) 찾기: 줄마다 글자 점 개수 → 연속 구간
export function findBands(bin, w, h, mask = bin) {
  const prof = new Uint32Array(h);
  for (let y = 0; y < h; y++) { let n = 0; const row = y * w; for (let x = 0; x < w; x++) n += mask[row + x]; prof[y] = n; }
  const th = Math.max(4, Math.round(w * 0.006));
  const raw = [];
  let s = -1;
  for (let y = 0; y <= h; y++) {
    const on = y < h && prof[y] >= th;
    if (on && s < 0) s = y;
    if (!on && s >= 0) { raw.push([s, y]); s = -1; }
  }
  // 한글 받침·점 때문에 쪼개진 띠 합치기 (간격이 작으면)
  const heights = raw.map(([a, b]) => b - a).sort((a, b) => a - b);
  const med = heights.length ? heights[Math.floor(heights.length / 2)] : 20;
  const merged = [];
  for (const b of raw) {
    const last = merged[merged.length - 1];
    if (last && b[0] - last[1] < Math.max(3, med * 0.25)) last[1] = b[1];
    else merged.push([...b]);
  }
  // 띠 위·아래 끝에 붙은 얇은 조각(남은 밑줄·점선)은 잘라낸다 — 글자 몸통과 빈 줄로 떨어져 있고 높이가 아주 낮다
  for (const m of merged) {
    const segs = []; let st = -1;
    for (let y = m[0]; y <= m[1]; y++) {
      const on = y < m[1] && prof[y] >= th;
      if (on && st < 0) st = y;
      if (!on && st >= 0) { segs.push([st, y]); st = -1; }
    }
    if (segs.length < 2) continue;
    const tall = Math.max(...segs.map(([a, b]) => b - a));
    const thin = (sg) => sg[1] - sg[0] <= Math.max(4, tall * 0.15);
    while (segs.length > 1 && thin(segs[segs.length - 1])) segs.pop();
    while (segs.length > 1 && thin(segs[0])) segs.shift();
    m[0] = segs[0][0]; m[1] = segs[segs.length - 1][1];
  }
  // 사진이 비스듬하면(원근) 위아래 두 줄이 한 띠로 붙는다 → 보통 줄의 1.7배가 넘는 띠는 가장 옅은 행에서 나눈다
  const hs2 = merged.map(([a, b]) => b - a).sort((a, b) => a - b);
  const med2 = hs2.length ? hs2[Math.floor(hs2.length / 2)] : med;
  for (let i = 0; i < merged.length; i++) {
    const [a, b] = merged[i];
    if (b - a < med2 * 1.7 || med2 < 8) continue;
    let peak = 0; for (let y = a; y < b; y++) peak = Math.max(peak, prof[y]);
    const lo = a + Math.round(med2 * 0.6), hi = b - Math.round(med2 * 0.6);
    let best = -1, bv = Infinity;
    for (let y = lo; y < hi; y++) {
      const v = prof[y - 1] + prof[y] + prof[y + 1];
      if (v < bv) { bv = v; best = y; }
    }
    if (best > 0 && bv / 3 < peak * 0.3) { merged.splice(i, 1, [a, best], [best + 1, b]); i--; }
  }
  // 너무 얇은 띠(남은 선·잡티)는 버리고, 위아래 여유를 준다
  const minH = Math.max(8, med * 0.35);
  return merged.filter(([a, b]) => b - a >= minH).map(([a, b]) => {
    const pad = Math.round(Math.max(4, (b - a) * 0.25));
    // 가로 범위: 글자가 있는 첫 열~마지막 열
    let x0 = w, x1 = 0;
    for (let y = a; y < b; y++) { const row = y * w; for (let x = 0; x < w; x++) if (mask[row + x]) { if (x < x0) x0 = x; if (x > x1) x1 = x; } }
    return { top: Math.max(0, a - pad), bottom: Math.min(h, b + pad), left: Math.max(0, x0 - pad), right: Math.min(w, x1 + pad + 1), coreTop: a, coreBottom: b };
  });
}

// 회색조 입력 → 정리된 흑백(0/255, 흰 바탕 검은 글자) + 글자 줄 목록
// 검은 띠에 흰 글씨(요즘 성분표 머리말): 가로로 어두운 줄이 이어지는 띠를 찾아, 그 안은 '밝은 것 = 글자'로 다시 나눈다.
// 띠가 표 테두리와 붙어 있어 덩어리로는 못 찾으니 줄(행) 단위로 본다.
function fixInverted(bin, gray, w, h) {
  const th = otsu(gray);
  const rowDark = new Float32Array(h);
  for (let y = 0; y < h; y++) { let n = 0; const row = y * w; for (let x = 0; x < w; x++) if (gray[row + x] <= th) n++; rowDark[y] = n / w; }
  let y = 0;
  while (y < h) {
    if (rowDark[y] < 0.55) { y++; continue; }
    let e = y; while (e < h && rowDark[e] >= 0.45) e++;
    const bh = e - y;
    if (bh >= 14 && bh <= h * 0.45) {
      // 띠의 가로 범위: 열마다 어두운 비율이 높은 구간
      let x0 = w, x1 = -1;
      for (let x = 0; x < w; x++) { let n = 0; for (let yy = y; yy < e; yy++) if (gray[yy * w + x] <= th) n++; if (n / bh > 0.5) { if (x < x0) x0 = x; x1 = x; } }
      if (x1 - x0 > w * 0.3) {
        const vals = [];
        for (let yy = y; yy < e; yy++) for (let x = x0; x <= x1; x++) vals.push(gray[yy * w + x]);
        const t2 = otsu(Uint8ClampedArray.from(vals));
        const pad = 3;
        for (let yy = y; yy < e; yy++) for (let x = x0; x <= x1; x++) {
          const k = yy * w + x;
          bin[k] = (x - x0 < pad || x1 - x < pad || yy - y < pad || e - 1 - yy < pad) ? 0 : (gray[k] > t2 ? 1 : 0);
        }
      }
    }
    y = e;
  }
  return bin;
}

export function prepareLabel(grayIn, w, h, mode = "adaptive") {
  const gray = stretch(grayIn);
  let bin = mode === "global" ? binarize(gray) : adaptiveBinarize(gray, w, h);   // "gray"도 줄 찾기는 지역 흑백
  bin = fixInverted(bin, gray, w, h);
  const angle = estimateSkew(bin, w, h);
  let r = rotateBin(bin, w, h, angle);
  bin = removeRules(r.bin, r.w, r.h);
  bin = despeckle(bin, r.w, r.h);
  const { mask } = cleanComponents(bin, r.w, r.h);
  const bands = findBands(bin, r.w, r.h, mask);
  let img;
  if (mode === "gray") {
    // 흔들리거나 아주 흐린 사진: 흑백으로 나누면 획이 사라진다 → 줄 찾기만 흑백으로 하고,
    // 인식에는 대비만 늘린 회색조를 그대로 넘긴다(인식 엔진이 스스로 나눔)
    img = rotateGrayFree(gray, w, h, angle);
    // 흑백에서 사라진 숫자 쪽도 들어오게 줄은 표 전체 폭으로
    if (bands.length) {
      const L = Math.min(...bands.map((b) => b.left)), R = Math.max(...bands.map((b) => b.right));
      const pad = Math.round(r.w * 0.02);
      for (const b of bands) { b.left = Math.max(0, Math.min(L, b.left) - pad); b.right = Math.min(r.w, Math.max(R, r.w - pad)); }
    }
  } else {
    img = new Uint8ClampedArray(bin.length);
    for (let i = 0; i < bin.length; i++) img[i] = bin[i] ? 0 : 255;
  }
  return { img, w: r.w, h: r.h, angle, bands };
}

// 회색조를 rotateBin과 같은 크기·방식으로 돌린다 (바깥은 흰색)
function rotateGrayFree(g, w, h, deg) {
  if (!deg) return Uint8ClampedArray.from(g);
  const rr = -deg * Math.PI / 180, c = Math.cos(rr), s = Math.sin(rr);
  const W = Math.ceil(Math.abs(w * c) + Math.abs(h * s)), H = Math.ceil(Math.abs(w * s) + Math.abs(h * c));
  const out = new Uint8ClampedArray(W * H).fill(255);
  const cx = w / 2, cy = h / 2, CX = W / 2, CY = H / 2;
  for (let Y = 0; Y < H; Y++) for (let X = 0; X < W; X++) {
    const dx = X - CX, dy = Y - CY;
    const x = Math.round(dx * c + dy * s + cx), y = Math.round(-dx * s + dy * c + cy);
    if (x >= 0 && y >= 0 && x < w && y < h) out[Y * W + X] = g[y * w + x];
  }
  return out;
}

// ---------- 글자 해석 ----------

// 한글 모델이 자주 틀리는 글자 보정 (항목 이름 찾기용)
const KEYS = [
  { k: "kcal",    re: /열\s*량|칼\s*로\s*리|에너지|kcal/i },
  { k: "sodium",  re: /나\s*트|트\s*륨/ },
  { k: "carbs",   re: /탄\s*수|수\s*화\s*물|탄.{0,2}화물/ },
  { k: "sugar",   re: /당\s*[류뮤루듀]|딩\s*류|당\s*분/ },
  { k: "trans",   re: /트\s*랜\s*스|트\s*렌\s*스/ },
  { k: "sat",     re: /포\s*[화하]|[포]\s*화\s*지/ },
  { k: "fat",     re: /지\s*방|지방/ },
  { k: "chol",    re: /콜\s*레|레\s*스\s*테|스\s*테\s*롤/ },
  { k: "protein", re: /단\s*[백박벡벽뱩]|[백박벡]\s*[질짐칠]/ },
  { k: "total",   re: /총\s*내\s*용\s*량|내\s*용\s*량|총\s*중\s*량|중\s*량/ },
  { k: "serving", re: /1\s*회\s*제\s*공\s*량|제\s*공\s*량|1회\s*분/ },
];

// 숫자 줄에서 값 뽑기: [{v, unit}] — 단위가 없으면 unit ""
export function numTokens(t) {
  const s = String(t || "")
    .replace(/[Oo](?=\s*(?:mg|g|kcal|ml)\b)/g, "0")   // "Omg" → "0mg"
    .replace(/(\d),(\d{3})(?![\d.])/g, "$1$2")            // "1,250kcal" → "1250kcal" (천 단위 쉼표)
    .replace(/(\d),(\d)/g, "$1.$2")                    // "4,1g" → "4.1g"
    .replace(/(\d+\.\d)8(?![\d.]|\s*(?:g|mg|kcal|ml))/g, "$1g")  // "3.58" → "3.5g" (표의 소수는 한 자리, 끝 8은 g)
    .replace(/(\d)\s+(?=\.\d)/g, "$1")
    .replace(/k\s*c\s*a\s*[l1I|]?/gi, "kcal")
    .replace(/(\d{2,4})\s*[kK](?:[a-zA-Z]{0,3})\b/g, "$1kcal")       // "290ka", "250Kc" → kcal
    .replace(/m\s*[l1I|]\b/g, "ml");
  const out = [];
  const re = /(\d+(?:\.\d+)?)\s*(kcal|mg|ml|g|%)?/gi;
  let m;
  while ((m = re.exec(s))) out.push({ v: Number(m[1]), unit: (m[2] || "").toLowerCase(), at: m.index });
  return out;
}

// 한글 줄에서 "278" 같은 값 → g를 8로 읽었을 가능성 (뒤가 8이고 숫자 줄 값이 없을 때만 씀)
function korFallback(t) {
  // 숫자 자리의 흔한 오인식: T→7, O→0, l/I/|→1, S→5 (단위 g 앞이나 숫자 옆일 때만)
  const fixed = String(t || "")
    .replace(/[Tt](?=\s*\d*\s*m?g)/g, "7").replace(/[Oo](?=\s*\d|\s*m?g)/g, "0")
    .replace(/[lI|](?=\d)/g, "1").replace(/S(?=\d|\s*m?g)/g, "5");
  const m = fixed.match(/(\d+(?:\.\d+)?)\s*(mg|g|kcal)?/i);
  if (!m) return null;
  let v = m[1], unit = (m[2] || "").toLowerCase();
  if (!unit && /8$/.test(v) && v.length >= 2) { v = v.slice(0, -1); unit = "g?"; }
  return { v: Number(v), unit };
}

// 1일 영양성분 기준치 (식약처) — 표의 % 로 값을 검산·복구하는 데 쓴다
const DV = { carbs: 324, sugar: 100, fat: 54, protein: 55, sodium: 2000 };

// 한 값의 그럴듯한 다른 해석들: 소수점 빠짐(3.5g→35), g를 8로(27g→278)
function variantsOf(v, unit) {
  const out = [v];
  const str = String(v);
  if (Number.isInteger(v) && v >= 10 && unit !== "mg") out.push(v / 10);
  if (/8$/.test(str) && str.length >= 2 && !str.includes(".")) out.push(Number(str.slice(0, -1)));
  // g를 9·6으로 읽는 경우도 드물게 있음 (3g → 39) — % 검산에서만 쓰이고 우선순위는 낮다
  if (/[96]$/.test(str) && str.length >= 2 && !str.includes(".")) out.push(Number(str.slice(0, -1)));
  return out;
}

// 한 줄의 값 고르기. nums: [{v,unit,src}] (src L=숫자 줄 전체, W=숫자 단어별), korFb: 한글 인식에서 읽은 값
// 1) 서로 다른 방식으로 읽은 값이 같으면(한글 vs 숫자) 그 값
// 2) 아니면 줄 끝 %(1일 기준치 비율)에 가장 맞는 해석
// 3) 그것도 없으면 단위가 제대로 붙은 첫 값
export function pickValue(key, nums, korFb) {
  const want = key === "sodium" ? "mg" : "g";
  const pcts = nums.filter((t) => t.unit === "%");
  // % 값: 줄 끝 쪽(가장 오른쪽)에 있는 걸 기준치 비율로 본다. 숫자 단어별 인식 쪽을 우선
  const pctTok = [...pcts].reverse().find((t) => t.src === "W") || pcts[pcts.length - 1] || null;
  const exp = pctTok && DV[key] ? (pctTok.v * DV[key]) / 100 : null;
  const tol = exp != null ? Math.max(1.5, exp * 0.35 + DV[key] * 0.006) : null;
  const fitsPct = (v) => exp == null || Math.abs(v - exp) <= tol;
  const cands = nums.filter((t) => t.unit !== "%" && (t.unit === want || t.unit === "" || (want === "mg" && t.unit === "g")));
  // 값을 % 로 잘못 읽은 경우(9g→9%): 한 줄에 % 가 둘 이상이면 앞의 것도 후보
  if (pcts.length >= 2) for (const t of pcts) if (t !== pctTok && t.v !== pctTok.v) cands.push({ ...t, unit: "", pctAsVal: true });
  const kv = korFb && korFb.v != null && !Number.isNaN(korFb.v) ? korFb : null;

  // 1) 한글 인식값(또는 그 다른 해석)과 숫자 인식값이 일치
  if (kv) {
    const kset = variantsOf(kv.v, kv.unit);
    const hits = cands.filter((c) => !c.pctAsVal && kset.includes(c.v));
    const good = hits.find((c) => fitsPct(c.v));
    if (good) return { v: good.v, note: null };
    // 둘이 같게 읽었는데 % 와 안 맞으면 → 같은 잘못(소수점 빠짐 등)일 수 있으니 다른 해석 중 % 에 맞는 걸 찾는다
    // 단위까지 제대로 붙어 두 번 똑같이 읽혔으면 %(이것도 잘못 읽힐 수 있음)보다 이 값을 믿는다
    const solidHit = hits.find((c) => c.unit === want);
    if (solidHit) return { v: solidHit.v, note: "% 와 안 맞음" };
    for (const c of hits) for (const v of variantsOf(c.v, c.unit)) if (v !== c.v && fitsPct(v)) return { v, note: "보정함" };
    if (hits.length && exp == null) return { v: hits[0].v, note: null };
  }
  // 숫자 줄(L)과 숫자 단어(W)가 같은 값 + % 와도 맞으면
  const byV = new Map();
  for (const c of cands) if (!c.pctAsVal) { const e = byV.get(c.v) || new Set(); e.add(c.src); byV.set(c.v, e); }
  for (const [v, srcs] of byV) if (srcs.size >= 2 && fitsPct(v) && (exp != null || cands.find((c) => c.v === v)?.unit === want)) return { v, note: null };
  // 줄 전체·단어별로 둘 다 단위까지 똑같이 읽었으면(6g, 6g) % 가 안 맞아도 이 값 (% 쪽이 잘못 읽혔을 가능성)
  for (const [v, srcs] of byV) if (srcs.size >= 2 && cands.some((c) => c.v === v && c.unit === want)) return { v, note: fitsPct(v) ? null : "% 와 안 맞음" };

  const all = cands.map((c) => ({ ...c, how: c.pctAsVal ? "%→값" : "" }));
  if (kv) all.push({ v: kv.v, unit: kv.unit === "g?" ? "" : kv.unit, src: "K", how: "" });
  if (!all.length) return exp != null ? { v: Math.round(exp * 10) / 10, note: "% 로 추정" } : null;

  // 2) % 로 가장 맞는 해석
  if (exp != null) {
    let best = null, bd = Infinity;
    for (const c of all) for (const v of variantsOf(c.v, c.unit)) {
      const alt = v !== c.v;
      const d = Math.abs(v - exp) + (alt ? 0.4 : 0) + (c.src === "K" ? 0.2 : 0) + (c.unit === want ? 0 : 0.1) + (c.how ? 0.3 : 0);
      if (d < bd) { bd = d; best = { v, alt, c }; }
    }
    if (best && Math.abs(best.v - exp) <= tol) return { v: best.v, note: best.alt || best.c.src === "K" || best.c.how ? "보정함" : null };
    // 읽은 숫자가 % 와 하나도 안 맞으면, 단위까지 제대로 읽힌 값이 아닌 한 % 로 계산한 값이 더 믿을 만하다
    const solid = all.find((c) => c.unit === want && c.src !== "K");
    if (solid) return { v: solid.v, note: "% 와 안 맞음" };
    return { v: Math.round(exp * 10) / 10, note: "% 로 추정" };
  }
  // 3) 단위가 붙은 첫 값
  const first = all.find((c) => c.unit === want && c.src !== "K") || all.find((c) => c.src !== "K") || all[0];
  return { v: first.v, note: first.unit === want && first.src !== "K" ? null : first.src === "K" ? "한글 인식값" : "단위 없음" };
}

// 한 줄에 항목이 둘 이상(2단 표: "탄수화물 19g 6%   당류 9g 9%") 이면 항목 이름 위치로 쪼갠다.
// 숫자 단어는 x 위치로 왼쪽에 가장 가까운 항목에 붙인다. 위치 정보가 없으면 그대로 둔다.
const ITEM_KEYS = ["sodium", "carbs", "sugar", "fat", "trans", "sat", "chol", "protein"];
export function splitMultiItem(ln) {
  const kw = ln.korWords || [];
  if (kw.length < 2) return [ln];
  const heads = [];
  kw.forEach((wd, i) => {
    const k = KEYS.find((x) => ITEM_KEYS.includes(x.k) && x.re.test(wd.text));
    if (k && !/^\d/.test(wd.text)) heads.push({ i, x0: wd.x0, k: k.k });
  });
  if (heads.length < 2) return [ln];
  const out = [];
  heads.forEach((h, j) => {
    const x1 = j + 1 < heads.length ? heads[j + 1].x0 : Infinity;
    const words = kw.slice(h.i, j + 1 < heads.length ? heads[j + 1].i : kw.length);
    const numWords = (ln.numWordsPos || []).filter((wd) => wd.x0 >= h.x0 - 5 && wd.x0 < x1 - 5).map((wd) => wd.text);
    out.push({ kor: words.map((wd) => wd.text).join(" "), numLine: "", numWords });
  });
  return out;
}

// 줄 목록 [{kor, numLine, numWords[], korWords?, numWordsPos?}] → 영양값
export function parseLabel(linesIn) {
  const lines = linesIn.flatMap(splitMultiItem);
  const r = { kcal: null, carbs: null, sugar: null, protein: null, fat: null, sodium: null,
              totalAmt: null, totalUnit: null, servingAmt: null, pieceAmt: null, pieceCount: null, pieceUnit: null, basis: null, unsure: {}, raw: [], pctExp: {} };
  const itemRows = [];
  const kcalCands = [];
  for (const ln of lines) {
    const kor = String(ln.kor || "");
    const numLine = ln.numLine != null ? ln.numLine : (ln.num || "");
    const nums = [
      ...numTokens(numLine).map((t) => ({ ...t, src: "L" })),
      ...(ln.numWords || []).flatMap((wd) => numTokens(wd).map((t) => ({ ...t, src: "W" }))),
    ];
    const korNums = numTokens(kor).map((t) => ({ ...t, src: "K" }));
    r.raw.push(kor.replace(/\s+/g, " ").trim() + "  |  " + [numLine, ...(ln.numWords || [])].join(" ").replace(/\s+/g, " ").trim());
    const all = kor + " " + numLine + " " + (ln.numWords || []).join(" ");
    // 머리말: 기준·내용량·열량
    // 낱개 정보는 머리줄에서만 (항목 줄의 깨진 글자 '08 포' 같은 걸 개수로 오해하지 않게)
    const footerLine = /기\s*준|비\s*율|필\s*요|2[.,]?000\s*k/i.test(kor + " " + numLine);
    if (!footerLine && !KEYS.some((x) => !["kcal", "total", "serving"].includes(x.k) && x.re.test(kor))) readPieces(kor + " " + numLine, r);
    if (/100\s*(g|ml|그램|8|9)?\s*[당딩낭]/i.test(all)) r.basis = r.basis || "per100";   // "1008당" = 100g당 (g를 8로 읽음)
    if (/제\s*공\s*량\s*당|1\s*회\s*분\s*당/.test(all)) r.basis = r.basis || "serving";
    if (/총\s*내\s*용\s*량\s*당|내용량당/.test(all)) r.basis = r.basis || "total";
    // "1일 영양성분 기준치(2,000kcal 기준)" 같은 안내 문구의 kcal는 제품 열량이 아님
    const footer = /기\s*준|비\s*율|필\s*요|2[.,]?000\s*kcal/.test(all);
    if (!footer) for (const t of [...nums, ...korNums]) if (t.unit === "kcal" && t.v >= 5 && t.v <= 5000) kcalCands.push(t);
    const isTotal = KEYS.find((x) => x.k === "total").re.test(kor);
    const isServing = KEYS.find((x) => x.k === "serving").re.test(kor);
    if (isTotal && r.totalAmt == null) {
      // 한글 인식값(608 → 60)과 맞는 값 > 숫자 단어별 > 숫자 줄 순서로 믿는다
      const gs = nums.filter((x) => (x.unit === "g" || x.unit === "ml") && x.v > 1);
      const kset = korNums.filter((x) => x.v > 1).flatMap((x) => variantsOf(x.v, x.unit));
      const t = gs.find((x) => kset.includes(x.v)) || gs.find((x) => x.src === "W") || gs[0]
        || korNums.find((x) => x.unit === "g" || x.unit === "ml");
      if (t) { r.totalAmt = t.v; r.totalUnit = t.unit === "ml" ? "ml" : "g"; }
    }
    if (isServing && r.servingAmt == null) {
      // 한글 인식값(308 → 30)과 맞는 값 > 숫자 단어별 > 숫자 줄 순서로 믿는다
      const gs = nums.filter((x) => (x.unit === "g" || x.unit === "ml") && x.v > 1);
      const kset = korNums.filter((x) => x.v > 1).flatMap((x) => variantsOf(x.v, x.unit));
      const t = gs.find((x) => kset.includes(x.v)) || gs.find((x) => x.src === "W") || gs[0];
      if (t) r.servingAmt = t.v;
    }
    // "100g 330kcal" 처럼 머리줄에 100g가 있고 '총 내용량'이 아니면 100g당 표시
    if (!isTotal && !isServing && nums.some((x) => x.unit === "kcal") && nums.some((x) => x.v === 100 && (x.unit === "g" || x.unit === "ml" || x.unit === "%")))
      r.basis = r.basis || "per100";
    // 항목 줄: 이름이 걸린 첫 키
    let key = null;
    for (const x of KEYS) if (x.re.test(kor)) { key = x.k; break; }
    if (key === "kcal" || key === "total" || key === "serving") continue;
    // 이름을 못 읽었지만 숫자·%가 있는 줄 → 나중에 표 순서로 채워 넣기
    if (!key) {
      if (nums.some((t) => t.unit === "%") && nums.some((t) => t.unit !== "%")) itemRows.push({ key: null, nums, kor });
      continue;
    }
    itemRows.push({ key, nums, kor });
    if (key === "trans" || key === "sat" || key === "chol") continue;   // 쓰지 않는 하위 항목 (지방과 헷갈림 방지)
    if (r[key] != null) continue;
    const pick = pickValue(key, nums, korFallback(kor.replace(/^[^\dA-Za-z|]*/, "")));
    if (pick) { r[key] = pick.v; if (pick.note) r.unsure[key] = pick.note; }
    const pt = [...nums].reverse().find((t) => t.unit === "%");
    if (pt && DV[key]) r.pctExp[key] = (pt.v * DV[key]) / 100;
  }
  // 표 순서(나트륨→탄수화물→당류→지방→트랜스→포화→콜레스테롤→단백질)로 이름 못 읽은 줄 채우기:
  // 앞뒤 줄의 항목 사이에 빠진 항목이 딱 하나면 그것으로 본다
  const ORDER = ["sodium", "carbs", "sugar", "fat", "trans", "sat", "chol", "protein"];
  for (let i = 0; i < itemRows.length; i++) {
    if (itemRows[i].key) continue;
    let pIdx = -1; for (let j = i - 1; j >= 0; j--) if (itemRows[j].key) { pIdx = j; break; }
    let nIdx = -1; for (let j = i + 1; j < itemRows.length; j++) if (itemRows[j].key) { nIdx = j; break; }
    const pi = pIdx >= 0 ? ORDER.indexOf(itemRows[pIdx].key) : -1;
    const ni = nIdx >= 0 ? ORDER.indexOf(itemRows[nIdx].key) : ORDER.length;
    const gapKeys = ORDER.slice(pi + 1, ni);
    const unknownBetween = itemRows.slice(pIdx + 1, nIdx >= 0 ? nIdx : itemRows.length).filter((x) => !x.key).length;
    if (gapKeys.length === 1 && unknownBetween === 1) {
      const k = gapKeys[0];
      itemRows[i].key = k;
      if (DV[k] && r[k] == null) {
        const pick = pickValue(k, itemRows[i].nums, korFallback(itemRows[i].kor.replace(/^[^\dA-Za-z|]*/, "")));
        if (pick) { r[k] = pick.v; r.unsure[k] = "항목 이름 추정"; }
      }
    }
  }
  // 열량: 여러 번 읽힌 값 중 탄단지 계산과 가장 맞는 것 (9를 5로 읽는 실수 등)
  if (kcalCands.length) {
    const est = r.carbs != null && r.protein != null && r.fat != null ? r.carbs * 4 + r.protein * 4 + r.fat * 9 : null;
    const pool = [];
    for (const t of kcalCands) for (const v of variantsOf(t.v, "kcal")) if (v >= 5) pool.push({ v, alt: v !== t.v, src: t.src });
    const cnt = (v) => pool.filter((p) => p.v === v && !p.alt).length;
    let best;
    if (est != null) best = pool.reduce((a, b) => (Math.abs(b.v - est) + (b.alt ? 30 : 0) - cnt(b.v) * 5 < Math.abs(a.v - est) + (a.alt ? 30 : 0) - cnt(a.v) * 5 ? b : a));
    else best = pool.filter((p) => !p.alt).sort((a, b) => cnt(b.v) - cnt(a.v))[0] || pool[0];
    r.kcal = best.v;
    if (best.alt) r.unsure.kcal = "보정함";
  }
  fixPieces(r);
  if (!r.basis) r.basis = r.servingAmt != null && r.totalAmt == null ? "serving" : r.totalAmt != null ? "total" : r.servingAmt != null ? "serving" : "total";
  return finalize(r);
}

// 서로 맞는지 확인: 당류 ≤ 탄수, 탄단지로 계산한 열량 ≈ 표시 열량
export function finalize(r) {
  const n = (v) => (v == null || Number.isNaN(v) ? null : v);
  for (const k of ["kcal", "carbs", "sugar", "protein", "fat"]) r[k] = n(r[k]);
  // 당류가 탄수보다 큰데 끝자리가 8/9면 'g'를 숫자로 읽은 것 → 끝자리를 떼면 맞는 경우 고친다(확인 표시)
  if (r.sugar != null && r.carbs != null && r.sugar > r.carbs + 0.5 && Number.isInteger(r.sugar) && r.sugar >= 10 && /[89]$/.test(String(r.sugar))) {
    const v = Math.floor(r.sugar / 10);
    if (v <= r.carbs + 0.5) { r.sugar = v; r.unsure.sugar = "g를 숫자로 읽었을 수 있음"; }
  }
  // 당류가 탄수보다 크면 둘 중 하나가 틀림 → 둘 다 확인 표시
  if (r.sugar != null && r.carbs != null && r.sugar > r.carbs + 0.5) { r.unsure.sugar = "탄수보다 큼"; r.unsure.carbs = r.unsure.carbs || "당류보다 작음"; }
  // 탄·단·지 중 하나만 못 읽었고 열량이 있으면 열량에서 거꾸로 계산 (확인 표시)
  if (r.kcal != null) {
    const miss = ["carbs", "protein", "fat"].filter((k) => r[k] == null);
    if (miss.length === 1) {
      const k = miss[0];
      const rest = (r.carbs ?? 0) * 4 + (r.protein ?? 0) * 4 + (r.fat ?? 0) * 9;
      const v = (r.kcal - rest) / (k === "fat" ? 9 : 4);
      if (v >= 0) { r[k] = Math.round(v * 10) / 10; r.unsure[k] = "열량으로 추정"; }
    }
  }
  const est = (r.carbs ?? 0) * 4 + (r.protein ?? 0) * 4 + (r.fat ?? 0) * 9;
  r.estKcal = Math.round(est);
  if (r.kcal == null && r.carbs != null && r.protein != null && r.fat != null) { r.kcal = Math.round(est); r.unsure.kcal = "탄단지로 계산"; }
  else if (r.kcal != null && r.carbs != null && r.protein != null && r.fat != null) {
    const diff = Math.abs(est - r.kcal);
    if (diff > Math.max(25, r.kcal * 0.15)) r.mismatch = { est: Math.round(est), shown: r.kcal };
  }
  for (const k of ["kcal", "carbs", "protein", "fat"]) if (r[k] == null) r.unsure[k] = "못 읽음";
  if (r.sugar == null) r.unsure.sugar = "못 읽음";
  return r;
}

// 띠 하나를 따로 잘라 흰 여백을 붙인 회색조 이미지로 (전체 이미지+영역 지정보다 인식이 안정적)
export function cropBand(P, b, margin = 16) {
  const bw = b.right - b.left, bh = b.bottom - b.top;
  const w = bw + margin * 2, h = bh + margin * 2;
  const img = new Uint8ClampedArray(w * h).fill(255);
  const c0 = b.coreTop ?? b.top, c1 = b.coreBottom ?? b.bottom;   // 글자 몸통 줄만 옮기고 나머지는 흰색 (밑줄 조각 제외)
  for (let y = 0; y < bh; y++) {
    if (b.top + y < c0 || b.top + y >= c1) continue;
    const src = (b.top + y) * P.w + b.left, dst = (y + margin) * w + margin;
    for (let x = 0; x < bw; x++) img[dst + x] = P.img[src + x];
  }
  return { img, w, h };
}

// 한 줄 인식 결과 합치기: 한글 줄 글자 + 숫자 전용 인식(줄 전체 + 숫자 단어별)
// korWords: [{text, x0}] 한글 인식 단어 위치, numWordsPos: [{text, x0}] 숫자 단어별 인식 결과
export function mergeLine(kor, numLine, numWordsPos, korWords) {
  const nw = (numWordsPos || []).filter((w) => w && w.text);
  return { kor: kor || "", numLine: numLine || "", numWords: nw.map((w) => w.text), numWordsPos: nw, korWords: korWords || [] };
}


// ---------- 여러 개 든 제품 (3개입, 40g×3봉, 1봉(40g)당) ----------
const PU = "개입|개|봉지|봉|팩|조각|줄|병|캔|포|컵|스틱|바|장|알|입";
// 'g'를 8·9로 읽는 실수까지 받는 무게 (예: 408 = 40g)
const AMT = "(\\d+(?:[.,]\\d+)?)\\s*(g|ml|mL|그램|8|9)?";
function amtOf(v, u) {
  let x = parseFloat(String(v).replace(",", "."));
  const unit = /ml/i.test(u || "") ? "ml" : "g";
  if ((u === "8" || u === "9")) return { v: x, unit, glyph: true };
  return { v: x, unit, glyph: false };
}
export function readPieces(text, r) {
  const t = text.replace(/\s+/g, " ");
  const unitName = (w) => (w === "개입" || w === "입" ? "개" : w === "봉지" ? "봉" : w);
  // 1봉(40g)당 / 1개 40g당 / 1개당
  let m = t.match(new RegExp(`(?:^|[^\\d])1\\s*(${PU})\\s*\\(?\\s*${AMT}\\s*\\)?\\s*[당딩낭]`));
  if (m && !/회/.test(m[0])) {
    r.basis = r.basis || "piece"; r.pieceUnit = r.pieceUnit || unitName(m[1]);
    const a = amtOf(m[2], m[3]); if (a.v > 0 && r.pieceAmt == null) { r.pieceAmt = a.v; r.pieceGlyph = a.glyph || (!m[3] && a.v >= 18 && /[89]$/.test(m[2])); if (a.unit === "ml") r.totalUnit = r.totalUnit || "ml"; }
  } else if ((m = t.match(new RegExp(`(?:^|[^\\d])1\\s*(${PU})\\s*[당딩낭]`)))) {
    r.basis = r.basis || "piece"; r.pieceUnit = r.pieceUnit || unitName(m[1]);
  }
  // 40g × 3개 / 40g x 3봉
  m = t.match(new RegExp(`${AMT}\\s*[xX×*ㅅ]\\s*(\\d{1,2})\\s*(${PU})?`));
  if (m) {
    const a = amtOf(m[1], m[2]), c = +m[3];
    if (c >= 2 && c <= 60 && a.v > 0) {
      if (r.pieceAmt == null) { r.pieceAmt = a.v; r.pieceGlyph = a.glyph; }
      r.pieceCount = r.pieceCount || c; if (m[4]) r.pieceUnit = r.pieceUnit || unitName(m[4]);
    }
  }
  // 단위 글자를 못 읽어도 숫자 모양으로: "125g(25g x 5)" (x를 %로 읽는 일이 많음)
  m = t.match(/(\d+(?:\.\d+)?)\s*(?:g|ml|8)?\s*[(（]\s*(\d+(?:\.\d+)?)\s*(?:g|ml|8|9|¢)?\s*[xX×*%ㅅ]\s*(\d{1,2})(?!\d)/);
  if (m) {
    let T0 = +m[1], P0 = +m[2]; const n0 = +m[3];
    const near = (a, b) => Math.abs(a - b) <= Math.max(1, b * 0.03);
    if (!near(P0 * n0, T0) && P0 >= 10 && near(Math.floor(P0 / 10) * n0, T0)) P0 = Math.floor(P0 / 10);
    if (!near(P0 * n0, T0) && T0 >= 100 && near(P0 * n0, Math.floor(T0 / 10))) T0 = Math.floor(T0 / 10);
    if (n0 >= 2 && n0 <= 60 && near(P0 * n0, T0)) {
      r.pieceAmt = r.pieceAmt ?? P0; r.pieceCount = r.pieceCount ?? n0; r.totalPieces = T0;
    }
  }
  // "1봉(25g)당"이 "13(25¢)"처럼 읽혀도: 괄호 안에 무게 하나만 있으면 낱개 무게 후보 (전체와 맞는지는 나중에 확인)
  for (const mm of t.matchAll(/[(（]\s*(\d+(?:\.\d+)?)\s*(g|ml|8|9|¢|9)?\s*[)）]/g)) {
    const q = +mm[1];
    if (q >= 5 && q <= 1000) { (r.parenAmts = r.parenAmts || []).push({ v: q, unit: mm[2] || "" }); }
  }
  // "(3봉)" "(5개입)"의 글자를 잘못 읽어도 괄호 속 작은 수 + 글자 → 개수 후보
  for (const mm of t.matchAll(/[(（]\s*(\d{1,2})\s*([^\d\sg).,%]{1,3})\s*[)）]/g)) {
    const c = +mm[1];
    if (c >= 2 && c <= 60 && r.pieceCount == null) { r.pieceCountGuess = c; r.pieceUnit = r.pieceUnit || (new RegExp(`^(${PU})$`).test(mm[2]) ? unitName(mm[2]) : null); }
  }
  // "x 2)" 처럼 곱하기 뒤 개수만 읽힌 경우
  if (r.pieceCount == null) { const mx = t.match(/[xX×*%ㅅ]\s*(\d{1,2})\s*[^\d\s]{0,2}\s*[)）]/); if (mx && +mx[1] >= 2) r.pieceCountGuess = r.pieceCountGuess ?? +mx[1]; }
  // "1봉(40g)당 93kcal" 이 "18{40g 1 93keal"처럼 깨져도: 괄호(또는 {) 속 g 무게 바로 뒤에 열량이 오면 낱개 기준
  const mp = t.match(/[({（]\s*(\d+(?:\.\d+)?)\s*(?:g|8|¢)\s*[)}）]?\s*[당딩낭]?\s*\S{0,2}\s*\d[\d,]*\s*k/);
  if (mp) (r.parenAmts = r.parenAmts || []).push({ v: +mp[1], unit: "g", strong: true });
  // 3개입 / (3봉) / 총 3개
  if (r.pieceCount == null) {
    const re = new RegExp(`(?:^|[(（]\\s*|총\\s*|[^\\d.,]\\s)(\\d{1,2})\\s*(${PU})(?![가-힣]*\\s*\\(?\\s*\\d+[^)]*\\)?\\s*[당딩낭])`, "g");
    for (const mm of t.matchAll(re)) {
      const c = +mm[1];
      const strong = /개입|입/.test(mm[2]) || /[(（총]/.test(mm[0]);
      if (c >= 2 && c <= 60 && strong) { r.pieceCount = c; r.pieceUnit = r.pieceUnit || unitName(mm[2]); break; }
    }
  }
}
// 낱개 무게·개수·전체 무게가 서로 맞게 (408 → 40g 같은 오독도 여기서 바로잡음)
export function fixPieces(r) {
  if (r.totalAmt == null && r.totalPieces) r.totalAmt = r.totalPieces;
  if (r.pieceCount == null && r.pieceCountGuess && r.totalAmt) r.pieceCount = r.pieceCountGuess;
  // 괄호 속 무게가 전체를 정수 개로 나누면 '1개(무게)당' 표시로 본다
  if (r.totalAmt && r.parenAmts && (r.basis == null || r.basis === "piece")) {
    const Tt = r.totalAmt;
    for (const { v, unit } of r.parenAmts) {
      const cands = [v]; if (v >= 10 && (unit === "" || unit === "8" || unit === "9") && /[89]$/.test(String(v))) cands.push(Math.floor(v / 10));
      const q = cands.find((x) => { const c = Tt / x; return x < Tt && c >= 1.9 && c <= 60 && Math.abs(c - Math.round(c)) < 0.04 && (!r.pieceCount || Math.round(c) === r.pieceCount); });
      if (q) { r.basis = "piece"; r.pieceAmt = r.pieceAmt ?? q; r.pieceCount = r.pieceCount ?? Math.round(Tt / q); break; }
    }
  }
  if (r.basis == null && !r.totalAmt && r.parenAmts?.some((x) => x.strong) && (r.pieceCountGuess || r.pieceCount)) {
    const q = r.parenAmts.find((x) => x.strong).v;
    r.basis = "piece"; r.pieceAmt = r.pieceAmt ?? q; r.pieceCount = r.pieceCount ?? r.pieceCountGuess;
  }
  delete r.parenAmts; delete r.pieceCountGuess; delete r.totalPieces;
  const T = r.totalAmt; let n = r.pieceCount;
  let P = r.pieceAmt;
  if (P != null && T && n) {
    const near = (a, b) => Math.abs(a - b) <= Math.max(1, b * 0.03);
    if (!near(P * n, T) && P >= 10 && near(Math.floor(P / 10) * n, T)) P = Math.floor(P / 10);
    // 개수를 잘못 읽었으면(6 → 61) 전체÷낱개로 다시 센다
    if (!near(P * n, T)) { const c = T / P; if (c >= 1.9 && c <= 60 && Math.abs(c - Math.round(c)) < 0.04) r.pieceCount = Math.round(c); }
  } else if (P != null && r.pieceGlyph && P >= 10 && /[89]$/.test(String(P))) {
    P = Math.floor(P / 10);
  }
  if (P != null && T && P >= T && r.pieceCount) P = Math.round((T / r.pieceCount) * 10) / 10;
  n = r.pieceCount;
  r.pieceAmt = P;
  if (P != null && n && !T) r.totalAmt = Math.round(P * n * 10) / 10;
  if (P == null && n && r.totalAmt) r.pieceAmt = Math.round((r.totalAmt / n) * 10) / 10;
  if (r.pieceAmt != null && r.totalAmt && !n) {
    const c = r.totalAmt / r.pieceAmt;
    if (c >= 1.9 && Math.abs(c - Math.round(c)) < 0.05) r.pieceCount = Math.round(c);
  }
  delete r.pieceGlyph;
  if (r.pieceCount === 1) r.pieceCount = null;
  if (!r.pieceUnit) r.pieceUnit = "개";
}

// 저장 기준 고르기: 표가 어떤 기준(총 내용량/1회 제공량/100g)으로 적혀 있는지에 따라
// "1인분"으로 저장할 수 있는 선택지와 환산 배율. amt = 그 기준의 무게(g 또는 ml)
export function basisOptions(r) {
  const T = r.totalAmt, S = r.servingAmt, u = r.totalUnit || "g";
  const P = r.pieceAmt, n = r.pieceCount, pu = r.pieceUnit || "개";
  const opts = [];
  const add = (k, label, amt, factor) => { if (factor > 0 && Number.isFinite(factor) && !opts.some((o) => o.k === k)) opts.push({ k, label, amt, factor }); };
  const pieceLabel = `1${pu}${P ? ` ${P}${u}` : ""}`;
  const totalLabel = `전체${n ? ` ${n}${pu}` : ""}${T ? ` ${T}${u}` : ""}`;
  if (r.basis === "piece") {
    // 표가 낱개 기준 → 1개가 기본, 전체는 개수만큼 곱하기
    add("piece", pieceLabel, P || null, 1);
    if (n) add("total", totalLabel, T || (P ? P * n : null), n);
    if (P) add("per100", `100${u}`, 100, 100 / P);
  } else if (r.basis === "per100") {
    if (P) add("piece", pieceLabel, P, P / 100);
    add("per100", `100${u}`, 100, 1);
    if (T) add("total", totalLabel, T, T / 100);
    if (S) add("serving", `1회 ${S}${u}`, S, S / 100);
  } else if (r.basis === "serving") {
    add("serving", S ? `1회 제공량 ${S}${u}` : "1회 제공량", S || null, 1);
    if (S && P && P !== S) add("piece", pieceLabel, P, P / S);
    if (S && T && T !== S) add("total", totalLabel, T, T / S);
    if (S) add("per100", `100${u}`, 100, 100 / S);
  } else {
    // 표가 전체(여러 개 합친 양) 기준 → 개수를 알면 1개(나누기)를 먼저 보여준다
    if (n) add("piece", `${pieceLabel} (전체÷${n})`, P || (T ? Math.round((T / n) * 10) / 10 : null), 1 / n);
    add("total", T || n ? totalLabel : "전체(1개)", T || null, 1);
    if (T) add("per100", `100${u}`, 100, 100 / T);
  }
  return opts;
}

// 배율 적용 (소수 첫째 자리, 열량은 정수)
export function scaleNutri(r, f) {
  const s = (v, d = 1) => (v == null ? null : Math.round(v * f * 10 ** d) / 10 ** d);
  return { kcal: r.kcal == null ? null : Math.round(r.kcal * f), carbs: s(r.carbs), sugar: s(r.sugar), protein: s(r.protein), fat: s(r.fat) };
}

// 결과 믿을 만한 정도: 읽은 칸 수, 확인 필요 칸, 열량 검산 일치
export function scoreResult(r) {
  if (!r) return -1;
  const ks = ["kcal", "carbs", "sugar", "protein", "fat"];
  let s = 0;
  for (const k of ks) if (r[k] != null) s += r.unsure[k] ? 4 : 10;
  if (r.mismatch) s -= 8;
  if (r.kcal != null && r.carbs != null && r.protein != null && r.fat != null && !r.mismatch && !r.unsure.kcal) s += 6;
  if (r.sugar != null && r.carbs != null && r.sugar > r.carbs + 0.5) s -= 6;
  return s;
}

// 두 번 시도한 결과 합치기: 점수 높은 쪽을 기본으로, 그쪽이 못 읽었거나 '확인 필요'인 칸은
// 다른 쪽이 확실히 읽었으면 가져온다. 그 뒤 검산을 다시 한다.
export function mergeResults(a, b) {
  if (!a) return b; if (!b) return a;
  const [p, q] = scoreResult(a) >= scoreResult(b) ? [a, b] : [b, a];
  const out = { ...p, unsure: { ...p.unsure }, raw: [...p.raw, "— 다른 방식으로 읽은 글자 —", ...q.raw] };
  const derived = (x, k) => /열량으로|탄단지로/.test(x.unsure[k] || "");
  for (const k of ["kcal", "carbs", "sugar", "protein", "fat"]) {
    const pv = derived(p, k) ? null : p[k], qv = derived(q, k) ? null : q[k];
    if (pv != null && qv != null && pv === qv) { out[k] = pv; delete out.unsure[k]; continue; }   // 두 방식이 같게 읽음 → 확실
    if (pv == null && qv != null) { out[k] = qv; if (q.unsure[k]) out.unsure[k] = q.unsure[k]; else delete out.unsure[k]; continue; }
    if (pv != null && qv != null) {
      const pw = !!p.unsure[k], qw = !!q.unsure[k];
      let pick = pw && !qw ? "q" : !pw && qw ? "p" : null;
      if (!pick) {   // 둘 다 확실하거나 둘 다 애매 → 열량은 탄단지 계산에, 나머지는 % 기준치에 더 가까운 쪽
        let e = p.pctExp?.[k] ?? q.pctExp?.[k];
        if (k === "kcal") {
          const v = (kk) => (p[kk] != null && !derived(p, kk) ? p[kk] : q[kk]);
          if (v("carbs") != null && v("protein") != null && v("fat") != null) e = v("carbs") * 4 + v("protein") * 4 + v("fat") * 9;
        }
        pick = e != null && Math.abs(qv - e) < Math.abs(pv - e) ? "q" : "p";
      }
      out[k] = pick === "q" ? qv : pv;
      out.unsure[k] = "두 방식 결과 다름";
    }
  }
  for (const k of ["totalAmt", "totalUnit", "servingAmt", "pieceAmt", "pieceCount"]) if (out[k] == null && q[k] != null) out[k] = q[k];
  if (q.pieceCount && (!p.pieceCount || p.pieceUnit === "개") && q.pieceUnit) out.pieceUnit = q.pieceUnit;
  // 한쪽에서만 '1개당' 표시를 읽었으면 그쪽을 믿는다 (전체 기준은 아무 표시가 없을 때 기본값이라)
  if (q.basis === "piece" && (p.basis === "total" || !p.basis)) out.basis = "piece";
  fixPieces(out);
  // 다시 검산 (열량·탄단지로 거꾸로 계산한 값은 지우고 새로 계산)
  for (const k of ["carbs", "protein", "fat", "kcal"]) if (/열량으로|탄단지로/.test(out.unsure[k] || "")) { out[k] = null; delete out.unsure[k]; }
  for (const k of Object.keys(out.unsure)) if (out.unsure[k] === "못 읽음") delete out.unsure[k];
  delete out.mismatch;
  return finalize(out);
}

// ---------- 방향·글자 크기 맞추기 + 전체 실행 순서 ----------

// 회색조 회전 (90 = 시계 방향)
export function rotateGray(g, w, h, deg) {
  const d = ((deg % 360) + 360) % 360;
  if (!d) return { g, w, h };
  if (d === 180) { const o = new Uint8ClampedArray(g.length); for (let i = 0; i < g.length; i++) o[i] = g[g.length - 1 - i]; return { g: o, w, h }; }
  const o = new Uint8ClampedArray(g.length), W = h, H = w;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = g[y * w + x];
    if (d === 90) o[x * W + (h - 1 - y)] = v; else o[(w - 1 - x) * W + y] = v;
  }
  return { g: o, w: W, h: H };
}

// 양선형 크기 바꾸기
export function resizeGray(g, w, h, W, H) {
  const o = new Uint8ClampedArray(W * H), sx = w / W, sy = h / H;
  if (sx > 1.2 || sy > 1.2) {
    // 줄일 때는 칸 평균 (그냥 점을 고르면 가는 획이 끊긴다)
    for (let y = 0; y < H; y++) {
      const ya = Math.floor(y * sy), yb = Math.max(ya + 1, Math.min(h, Math.floor((y + 1) * sy)));
      for (let x = 0; x < W; x++) {
        const xa = Math.floor(x * sx), xb = Math.max(xa + 1, Math.min(w, Math.floor((x + 1) * sx)));
        let sum = 0; for (let yy = ya; yy < yb; yy++) { const row = yy * w; for (let xx = xa; xx < xb; xx++) sum += g[row + xx]; }
        o[y * W + x] = sum / ((yb - ya) * (xb - xa));
      }
    }
    return o;
  }
  for (let y = 0; y < H; y++) {
    const fy = Math.min(h - 1, (y + 0.5) * sy - 0.5), y0 = Math.max(0, Math.floor(fy)), y1 = Math.min(h - 1, y0 + 1), ay = Math.max(0, fy - y0);
    for (let x = 0; x < W; x++) {
      const fx = Math.min(w - 1, (x + 0.5) * sx - 0.5), x0 = Math.max(0, Math.floor(fx)), x1 = Math.min(w - 1, x0 + 1), ax = Math.max(0, fx - x0);
      o[y * W + x] = (g[y0 * w + x0] * (1 - ax) + g[y0 * w + x1] * ax) * (1 - ay) + (g[y1 * w + x0] * (1 - ax) + g[y1 * w + x1] * ax) * ay;
    }
  }
  return o;
}

// 글자 높이(대표값, px)와 글자 줄 방향 점수. 작게 줄여서 빠르게 계산
export function textStats(g, w, h) {
  const sc = Math.min(1, 700 / Math.max(w, h));
  const W = Math.max(1, Math.round(w * sc)), H = Math.max(1, Math.round(h * sc));
  const s = sc < 1 ? resizeGray(g, w, h, W, H) : g;
  const bin = adaptiveBinarize(stretch(s), W, H);
  const { med, comps } = cleanComponents(bin, W, H);
  // 줄 방향: 글자(덩어리)마다 가장 가까운 이웃이 옆(가로)에 있는지 위아래(세로)에 있는지 투표.
  // 가로쓰기는 같은 줄 글자 사이가 줄 간격보다 훨씬 좁아서 이웃이 대부분 옆에 있다.
  const cs = comps.filter((c) => c.bh >= med * 0.4 && c.bh <= med * 1.8 && c.bw <= med * 2.5);
  let rowScore = 0, colScore = 0;
  for (let i = 0; i < cs.length; i++) {
    let bd = Infinity, bdx = 0, bdy = 0;
    for (let j = 0; j < cs.length; j++) {
      if (i === j) continue;
      const dx = cs[j].cx - cs[i].cx, dy = cs[j].cy - cs[i].cy, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; bdx = dx; bdy = dy; }
    }
    if (bd === Infinity || bd > (med * 3) * (med * 3)) continue;
    if (Math.abs(bdx) > Math.abs(bdy) * 1.5) rowScore++; else if (Math.abs(bdy) > Math.abs(bdx) * 1.5) colScore++;
  }
  return { med: med / sc, rowScore, colScore };
}

// 한글 인식 결과에서 영양성분표 낱말이 몇 개 나오는지 (방향 고르기용)
const KW = /탄\s*수|당\s*류|단\s*백|지\s*방|나\s*트|열\s*량|영\s*양|kcal|내\s*용\s*량|제\s*공\s*량|콜\s*레|포\s*화/g;
export const keywordHits = (t) => (String(t || "").match(KW) || []).length;

// 전체 실행. rec: { readBands(P, pass) → lines[], readKor(P, idxs) → string }
// 1) 글자 줄 방향으로 90° 돌아간 사진인지 판단(애매하면 두 방향을 한글 낱말 수로 비교)
// 2) 글자 높이가 40px 안팎이 되게 크기 맞춤 (가로로 긴 표의 작은 글씨 대비)
// 3) 지역 흑백으로 읽고, 부족하면 전체 흑백으로 한 번 더 읽어 합침
// 4) 하나도 못 읽었으면 180° 뒤집어 한 번 더
// regray(f): (선택) 원본 사진에서 지금보다 f배 크기로 다시 그려 회색조를 돌려줌 — 늘리고 줄일 때 화질이 낫다
export async function runPipeline(g0, w0, h0, rec, onStage, regray) {
  const TARGET_TEXT = 40, MAX_SIDE = 2600, MAX_PIX = 5.5e6;
  // 글자 높이를 TARGET_TEXT 근처로. rot: 이미 돌린 각도(원본에서 다시 그릴 때 같은 회전 적용)
  const fitText = (g, w, h, rot = 0) => {
    const st = textStats(g, w, h);
    let f = st.med > 4 ? TARGET_TEXT / st.med : 1;
    f = Math.min(f, MAX_SIDE / Math.max(w, h), Math.sqrt(MAX_PIX / (w * h)));
    if (f > 0.8 && f < 1.25) return { g, w, h };
    if (regray) { const r = regray(f); if (r) return rot ? rotateGray(r.g, r.w, r.h, rot) : r; }
    const W = Math.max(40, Math.round(w * f)), H = Math.max(40, Math.round(h * f));
    return { g: resizeGray(g, w, h, W, H), w: W, h: H };
  };
  const score4 = (r) => (r ? ["kcal", "carbs", "protein", "fat"].filter((k) => r[k] != null && !/못 읽음/.test(r.unsure[k] || "")).length : 0);

  async function readAt(img) {
    let result = null, preview = null;
    // 1차 지역 흑백 → 부족하면 2차 전체 흑백 → 그래도 부족하면 3차 회색조 그대로(흔들림·심한 흐림)
    for (const [pass, mode] of [[1, "adaptive"], [2, "global"], [3, "gray"]]) {
      if (pass === 3 && result && score4(result) >= 4 && scoreResult(result) >= 40) break;
      if (pass >= 2 && result && scoreResult(result) >= 56 && !["kcal", "carbs", "sugar", "protein", "fat"].some((k) => result.unsure[k])) break;
      onStage?.({ stage: "prep", pass });
      const P = prepareLabel(img.g, img.w, img.h, mode);
      if (!preview) preview = P;
      const r = parseLabel(await rec.readBands(P, pass));
      const prev = result;
      result = result ? mergeResults(result, r) : r;
      // 회색조로만 읽힌 값은 흐린 사진에서 나온 것 → 앞 단계와 다르면 꼭 확인하게
      if (mode === "gray" && prev) for (const k of ["kcal", "carbs", "sugar", "protein", "fat"]) {
        if (result[k] != null && result[k] === r[k] && prev[k] !== result[k] && !result.unsure[k]) result.unsure[k] = "흐린 사진에서 읽음";
      }
    }
    return { result, P: preview };
  }

  // 1) 방향
  const st0 = textStats(g0, w0, h0);
  let orient = [0];
  if (st0.colScore > st0.rowScore * 1.25) orient = [90, 270];
  let base = { g: g0, w: w0, h: h0 };
  if (orient.length === 2) {
    onStage?.({ stage: "orient" });
    let best = null;
    for (const d of orient) {
      const r0 = rotateGray(g0, w0, h0, d);
      const rg = fitText(r0.g, r0.w, r0.h, d);
      const P = prepareLabel(rg.g, rg.w, rg.h, "adaptive");
      // 글자가 많은 줄 몇 개만 읽어 낱말 수 비교
      const idxs = P.bands.map((b, i) => [i, (b.right - b.left) * (b.coreBottom - b.coreTop)]).sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
      const hits = keywordHits(await rec.readKor(P, idxs));
      if (!best || hits > best.hits) best = { d, hits, rg };
    }
    base = best.rg; base.rot = best.d;
  } else {
    base = fitText(g0, w0, h0); base.rot = 0;
  }
  // 2~3) 읽기
  let { result, P } = await readAt(base);
  // 4) 하나도 못 읽었으면 뒤집어서
  if (score4(result) <= 1) {
    onStage?.({ stage: "orient" });
    const flipped = rotateGray(base.g, base.w, base.h, 180);
    const again = await readAt(flipped);
    if (score4(again.result) > score4(result)) { result = again.result; P = again.P; base.rot = (base.rot + 180) % 360; }
  }
  result.rotation = base.rot;
  result.prepared = P;
  return result;
}

// 한 줄(띠) 안에서 글자 사이가 아주 넓게 벌어진 곳(글자 높이 2배 이상)으로 조각 나누기.
// 가로로 긴 표("나트륨 … 탄수화물 … 당류 …")를 통째로 읽으면 앞뒤 낱말을 빠뜨리는 일이 있어
// 조각마다 따로 읽고 위치(x)를 붙여 다시 한 줄로 합친다.
export function bandSegments(P, b) {
  const y0 = b.coreTop ?? b.top, y1 = b.coreBottom ?? b.bottom, hgt = Math.max(1, y1 - y0);
  const col = new Uint16Array(P.w);
  for (let y = y0; y < y1; y++) { const row = y * P.w; for (let x = b.left; x < b.right; x++) if (P.img[row + x] === 0) col[x]++; }
  const gapMin = Math.round(hgt * 2), segs = [];
  let st = -1, lastInk = -1;
  for (let x = b.left; x < b.right; x++) {
    if (col[x]) {
      if (st < 0) st = x;
      else if (x - lastInk > gapMin) { segs.push([st, lastInk + 1]); st = x; }
      lastInk = x;
    }
  }
  if (st >= 0) segs.push([st, lastInk + 1]);
  const pad = Math.round(hgt * 0.3);
  const out = segs.filter(([a, c]) => c - a >= 4).map(([a, c]) => ({ ...b, left: Math.max(0, a - pad), right: Math.min(P.w, c + pad) }));
  return out.length ? out : [b];
}

// 띠마다 읽기 (브라우저·테스트 공용). ocr: { kor(img) → {text, words:[{text,x0,x1}]}, num(img, rect?) → text }
// img = cropBand 결과 {img,w,h}
export async function readBandsWith(P, ocr, onBand) {
  const lines = [];
  for (let i = 0; i < P.bands.length; i++) {
    onBand?.(i, P.bands.length);
    const b = P.bands[i];
    const segs = bandSegments(P, b);
    const korTexts = [], numTexts = [], korWords = [], numWords = [];
    for (const sg of segs) {
      const c = cropBand(P, sg);
      if (c.w < 12 || c.h < 12) continue;
      const off = sg.left - b.left - 16;          // cropBand 여백(16px) 보정 → 띠 기준 x
      const k = await ocr.kor(c);
      korTexts.push(k.text.trim());
      numTexts.push((await ocr.num(c)).trim());
      for (const wd of k.words) {
        korWords.push({ text: wd.text, x0: wd.x0 + off });
        const t = (wd.text || "").trim();
        if (!/[0-9]/.test(t) && !/^[A-Za-z%.,]{1,5}$/.test(t)) continue;
        const pad = Math.round(c.h * 0.15);
        const left = Math.max(0, wd.x0 - pad), right = Math.min(c.w, wd.x1 + pad);
        if (right - left < 8) continue;
        numWords.push({ text: (await ocr.num(c, { left, top: 0, width: right - left, height: c.h })).trim(), x0: wd.x0 + off });
      }
    }
    lines.push(mergeLine(korTexts.join("  "), numTexts.join("  "), numWords, korWords));
  }
  return lines;
}

export async function readKorWith(P, idxs, ocr) {
  let t = "";
  for (const i of idxs) { const c = cropBand(P, P.bands[i]); if (c.w >= 12 && c.h >= 12) t += " " + (await ocr.kor(c)).text; }
  return t;
}
