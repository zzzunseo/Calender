// ===== 사진 글자 인식(PP-OCR) — 순수 계산부 =====
// 1) 찾기 모델: 사진 어디에 글자가 있는지 (배경색·기울기·휘어짐·흰 글씨에 강함)
// 2) 읽기 모델: 찾은 글자 조각을 한글·숫자로
// run(name, Float32Array, dims) → { data, dims } 만 밖에서 넣어 주면 브라우저·node 어디서나 돈다.
// 이미지는 {d: Uint8ClampedArray(RGBA), w, h}

const MEAN = [0.485, 0.456, 0.406], STD = [0.229, 0.224, 0.225];

export function resizeRGBA(im, W, H) {
  const { d, w, h } = im, out = new Uint8ClampedArray(W * H * 4);
  const sx = w / W, sy = h / H;
  const nx = Math.max(1, Math.round(sx)), ny = Math.max(1, Math.round(sy));   // 줄일 땐 칸 평균
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0, n = 0;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const fx = Math.min(w - 1, Math.max(0, (x + (i + 0.5) / nx) * sx - 0.5)), fy = Math.min(h - 1, Math.max(0, (y + (j + 0.5) / ny) * sy - 0.5));
      const x0 = fx | 0, y0 = fy | 0, x1 = Math.min(w - 1, x0 + 1), y1 = Math.min(h - 1, y0 + 1), ax = fx - x0, ay = fy - y0;
      const p = (y0 * w + x0) * 4, q = (y0 * w + x1) * 4, s = (y1 * w + x0) * 4, t = (y1 * w + x1) * 4;
      const a = (1 - ax) * (1 - ay), bb = ax * (1 - ay), c = (1 - ax) * ay, e = ax * ay;
      r += d[p] * a + d[q] * bb + d[s] * c + d[t] * e;
      g += d[p + 1] * a + d[q + 1] * bb + d[s + 1] * c + d[t + 1] * e;
      b += d[p + 2] * a + d[q + 2] * bb + d[s + 2] * c + d[t + 2] * e; n++;
    }
    const o = (y * W + x) * 4; out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n; out[o + 3] = 255;
  }
  return { d: out, w: W, h: H };
}

// 90도 단위 회전 (시계 방향)
export function rotateRGBA(im, deg) {
  const { d, w, h } = im; if (!deg) return im;
  const W = deg === 180 ? w : h, H = deg === 180 ? h : w;
  const s = new Uint32Array(d.buffer, d.byteOffset, w * h), o = new Uint32Array(W * H);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const X = deg === 90 ? h - 1 - y : deg === 180 ? w - 1 - x : y;
    const Y = deg === 90 ? x : deg === 180 ? h - 1 - y : w - 1 - x;
    o[Y * W + X] = s[y * w + x];
  }
  return { d: new Uint8ClampedArray(o.buffer), w: W, h: H };
}

// 아무 각도 회전(라디안). 많이 기울어진 사진을 똑바로 세울 때
export function rotateFree(im, a) {
  const { d, w, h } = im, c = Math.cos(a), s = Math.sin(a), W = Math.ceil(Math.abs(w * c) + Math.abs(h * s)), H = Math.ceil(Math.abs(w * s) + Math.abs(h * c)), o = new Uint8ClampedArray(W * H * 4).fill(128);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const X = x - W / 2, Y = y - H / 2, fx = X * c - Y * s + w / 2, fy = X * s + Y * c + h / 2, i = (y * W + x) * 4; if (fx < 0 || fy < 0 || fx >= w - 1.01 || fy >= h - 1.01) continue;
    const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, p = (y0 * w + x0) * 4, q = p + w * 4;
    for (let k = 0; k < 3; k++) o[i + k] = (d[p + k] * (1 - ax) + d[p + 4 + k] * ax) * (1 - ay) + (d[q + k] * (1 - ax) + d[q + 4 + k] * ax) * ay;
  }
  return { d: o, w: W, h: H };
}

function hull(pts) {
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (ps) => { const s = []; for (const p of ps) { while (s.length > 1 && cr(s[s.length - 2], s[s.length - 1], p) <= 0) s.pop(); s.push(p); } s.pop(); return s; };
  return [...half(pts), ...half([...pts].reverse())];
}
// 가장 작은 기울어진 상자 → { cx, cy, w(글 방향 길이), h, a(라디안) }
function minRect(H) {
  let best = null;
  for (let i = 0; i < H.length; i++) {
    const p = H[i], q = H[(i + 1) % H.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (!L) continue;
    const ux = (q[0] - p[0]) / L, uy = (q[1] - p[1]) / L;
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of H) { const a = x * ux + y * uy, b = -x * uy + y * ux; if (a < a0) a0 = a; if (a > a1) a1 = a; if (b < b0) b0 = b; if (b > b1) b1 = b; }
    const area = (a1 - a0) * (b1 - b0);
    if (!best || area < best.area) { const ca = (a0 + a1) / 2, cb = (b0 + b1) / 2; best = { area, cx: ca * ux - cb * uy, cy: ca * uy + cb * ux, w: a1 - a0, h: b1 - b0, a: Math.atan2(uy, ux) }; }
  }
  if (!best) return null;
  // 각도를 -45~45도로 (글은 대체로 가로)
  while (best.a > Math.PI / 4) { best.a -= Math.PI / 2; [best.w, best.h] = [best.h, best.w]; }
  while (best.a <= -Math.PI / 4) { best.a += Math.PI / 2; [best.w, best.h] = [best.h, best.w]; }
  return best;
}

// 글자 자리 찾기. 결과 좌표는 원본(im) 기준
export async function detect(im, run, maxSide = 1280) {
  const sc = Math.min(1.5, maxSide / Math.max(im.w, im.h));
  const W = Math.max(32, Math.round(im.w * sc / 32) * 32), H = Math.max(32, Math.round(im.h * sc / 32) * 32);
  const s = resizeRGBA(im, W, H), N = W * H, x = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) x[c * N + i] = (s.d[i * 4 + 2 - c] / 255 - MEAN[c]) / STD[c];
  const prob = (await run("det", x, [1, 3, H, W])).data;
  const seen = new Uint8Array(N), out = [], st = [];
  for (let i0 = 0; i0 < N; i0++) {
    if (seen[i0] || prob[i0] <= 0.3) continue;
    st.push(i0); seen[i0] = 1; let sum = 0, n = 0; const edge = [], all = [];
    while (st.length) {
      const i = st.pop(), px = i % W, py = (i / W) | 0; sum += prob[i]; n++; all.push(i);
      let e = false;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const X = px + dx, Y = py + dy; if (X < 0 || Y < 0 || X >= W || Y >= H) { e = true; continue; }
        const j = Y * W + X; if (prob[j] <= 0.3) { e = true; continue; }
        if (!seen[j]) { seen[j] = 1; st.push(j); }
      }
      if (e) edge.push([px, py]);
    }
    if (n < 12 || sum / n < 0.5) continue;
    const r = minRect(hull(edge)); if (!r) continue;
    r.w++; r.h++; if (Math.min(r.w, r.h) < 3) continue;
    // 캔·병처럼 휜 줄: 가운데 선을 따라 펴서 자를 수 있게 휜 모양(curve)을 기록한다
    let curve = null; const th = n / r.w;
    if (r.w > th * 4 && r.h > th * 1.45) {
      const K = Math.max(5, Math.min(25, Math.round(r.w / (th * 1.2)) | 1)), cs = Math.cos(r.a), sn = Math.sin(r.a), sB = new Float64Array(K), cn = new Float64Array(K);
      for (const i of all) { const dx = (i % W) - r.cx, dy = ((i / W) | 0) - r.cy, A = dx * cs + dy * sn, q = Math.min(K - 1, Math.max(0, ((A / r.w + 0.5) * K) | 0)); sB[q] += -dx * sn + dy * cs; cn[q]++; }
      const m = Array.from(sB, (v, q) => (cn[q] ? v / cn[q] : null)); for (let q = 0; q < K; q++) if (m[q] === null) m[q] = m[q - 1] ?? 0;
      const sm = m.map((v, q) => (m[Math.max(0, q - 1)] + v * 2 + m[Math.min(K - 1, q + 1)]) / 4), hs = Array.from(cn, (c) => c / (r.w / K)).sort((a, b) => a - b), t2 = hs[(K * 0.6) | 0];
      let rough = 0; for (let q = 1; q < K; q++) rough = Math.max(rough, Math.abs(sm[q] - sm[q - 1]));
      if (Math.max(...sm) - Math.min(...sm) > t2 * 0.35 && rough < t2 * 0.9) { curve = sm; r.h = t2 + 1; }
    }
    const D = (r.w * r.h * 1.6) / (2 * (r.w + r.h));
    const fx = im.w / W, fy = im.h / H, f = (fx + fy) / 2;
    out.push({ cx: (r.cx + 0.5) * fx, cy: (r.cy + 0.5) * fy, w: (r.w + 2 * D) * f, h: (r.h + 2 * D) * f, a: r.a, p: sum / n, ...(curve ? { curve: curve.map((v) => v * f), cw: r.w * f } : {}) });
  }
  return out;
}

// 기울어진 상자를 똑바로 펴서 높이 48로
// 상자 가운데에서 글 방향으로 u 만큼 간 곳의 휨(글에 수직 방향)
export function bend(b, u) {
  if (!b.curve) return 0; const K = b.curve.length, q = Math.min(K - 1, Math.max(0, (u / b.cw + 0.5) * K - 0.5)), i = Math.min(K - 2, q | 0); return b.curve[i] + (b.curve[i + 1] - b.curve[i]) * (q - i);
}
export const flipBox = (b, im) => ({ ...b, cx: im.w - b.cx, cy: im.h - b.cy, ...(b.curve ? { curve: b.curve.map((v) => -v).reverse() } : {}) });
function cropBox(im, b0, opt) {
  const b = opt?.grow ? { ...b0, h: b0.h * opt.grow, w: b0.w + b0.h * (opt.grow - 1) } : b0;
  const H = 48, W = Math.max(16, Math.min(1600, Math.round((b.w / b.h) * H)));
  const ux = Math.cos(b.a), uy = Math.sin(b.a), sx = b.w / W, sy = b.h / H, k = Math.max(1, Math.round(Math.max(sx, sy)));
  const { d, w, h } = im, o = new Float32Array(3 * H * W);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let r = 0, g = 0, bl = 0;
    for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) {
      const A = (x + (i + 0.5) / k) * sx - b.w / 2, B = (y + (j + 0.5) / k) * sy - b.h / 2 + bend(b, A);
      const fx = Math.min(w - 1.001, Math.max(0, b.cx + A * ux - B * uy - 0.5)), fy = Math.min(h - 1.001, Math.max(0, b.cy + A * uy + B * ux - 0.5));
      const x0 = fx | 0, y0 = fy | 0, ax = fx - x0, ay = fy - y0, p = (y0 * w + x0) * 4, q = p + w * 4;
      const c0 = (1 - ax) * (1 - ay), c1 = ax * (1 - ay), c2 = (1 - ax) * ay, c3 = ax * ay;
      r += d[p] * c0 + d[p + 4] * c1 + d[q] * c2 + d[q + 4] * c3;
      g += d[p + 1] * c0 + d[p + 5] * c1 + d[q + 1] * c2 + d[q + 5] * c3;
      bl += d[p + 2] * c0 + d[p + 6] * c1 + d[q + 2] * c2 + d[q + 6] * c3;
    }
    const n = k * k * 127.5, i = y * W + x, S = H * W;
    o[i] = bl / n - 1; o[S + i] = g / n - 1; o[2 * S + i] = r / n - 1;
  }
  if (opt?.sharp) {                       // 흐린 글자: 가장자리를 살리고 대비를 편다
    const S = H * W, t = new Float32Array(S);
    for (let c = 0; c < 3; c++) {
      const q = o.subarray(c * S, c * S + S); let lo = 9, hi = -9;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0, n = 0; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const X = x + i, Y = y + j; if (X < 0 || Y < 0 || X >= W || Y >= H) continue; s += q[Y * W + X]; n++; } const v = q[y * W + x] + opt.sharp * (q[y * W + x] - s / n); t[y * W + x] = v; }
      const z = Float32Array.from(t).sort(); lo = z[(S * 0.02) | 0]; hi = z[(S * 0.98) | 0]; const k = 1.8 / Math.max(0.25, hi - lo);
      for (let i = 0; i < S; i++) q[i] = Math.max(-1, Math.min(1, (t[i] - lo) * k - 0.9));
    }
  }
  return { x: o, W, H };
}

// 글자표: 0번은 '빈칸 없음(blank)', 파일의 줄 순서가 1번부터, 맨 끝은 띄어쓰기
export function makeDict(txt) { return ["", ...txt.replace(/\r/g, "").split("\n").filter((l) => l !== ""), " "]; }

// 상자 하나 읽기 → { text, conf, chars:[{c, t(0~1 가로 위치), p}] }
export async function recognize(im, b, run, dict, opt) {
  const { x, W, H } = cropBox(im, b, opt);
  const { data, dims } = await run("rec", x, [1, 3, H, W]);
  const T = dims[1], C = dims[2], chars = []; let last = 0, ps = 0;
  for (let t = 0; t < T; t++) {
    let m = 0, mv = -1; for (let c = 0; c < C; c++) { const v = data[t * C + c]; if (v > mv) { mv = v; m = c; } }
    if (m && m !== last) { chars.push({ c: dict[m] ?? "", t: (t + 0.5) / T, p: mv }); ps += mv; }
    last = m;
  }
  return { text: chars.map((c) => c.c).join(""), conf: chars.length ? ps / chars.length : 0, chars };
}
