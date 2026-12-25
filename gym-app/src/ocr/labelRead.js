// ===== 영양성분표 읽기 순서 =====
// 사진에서 글자 상자 찾기 → 방향 맞추기 → 표 근처 글자부터 읽기 → 같은 줄끼리 잇기 → parseLabel로 해석
// (표 선·배경색·흰 글씨·휘어진 봉지에 영향받지 않게, 줄은 '상자 위치와 기울기'로 잇는다)
import { detect, recognize, rotateRGBA, rotateFree, bend, flipBox } from "./paddleOcr.js";
import { parseLabel, scoreResult, finalize } from "./labelOcr.js";
import { readTable, readHead } from "./labelTable.js";

const ITEM = /트\s*[랜렌]\s*스\s*지?\s*방?|포\s*화\s*지?\s*방?|[가-힣]{1,3}지\s*방|콜\s*레\s*스?\s*테?\s*롤?|탄\s*수\s*화?\s*물?|당\s*류(?!\s*가\s*공)|나\s*트\s*[륨룸룹]|단?\s*백\s*질|지\s*방/g;
const NEAR = /영양\s*[정성]|나트[륨룸룹]|탄수화|당류|지방|콜레스|단백질|kcal|내용량|제공량|protein|carbohydr|\bfat\b|sugars|sodium|nutrition|calorie|kohlenhydr|glucides|eiwei/i;
const KEYOF = [["trans", /^트/], ["sat", /^포/], ["chol", /^콜/], ["carbs", /^탄/], ["sugar", /^당/], ["sodium", /^나/], ["protein", /^[단백]/], ["fat", /^지\s*방/]];
const keyOf = (s) => { for (const [k, re] of KEYOF) if (re.test(s)) return k; return null; };

// 같은 줄 잇기: 상자마다 '그 자리의 기울기'를 따라 오른쪽으로 가장 가까운 상자를 찾는다
export function buildRows(boxes) {
  const bs = boxes.filter((b) => b.text.trim());
  const slope = (x, y, sc) => {   // 가까운 긴 상자들의 기울기 가중 평균 (짧은 상자 각도는 못 믿음)
    let s = 0, w = 0;
    for (const b of bs) {
      const L = b.w - b.h; if (L <= 0) continue;
      const d2 = ((b.cx - x) ** 2 / 9 + (b.cy - y) ** 2) / (sc * sc * 9);
      const q = L * L * Math.exp(-d2 / 2) + L * 1e-6; s += Math.tan(b.a) * q; w += q;
    }
    return w ? s / w : 0;
  };
  const ends = bs.map((b) => { const c = Math.cos(b.a) * b.w / 2, s = Math.sin(b.a) * b.w / 2; const q = bend(b, -b.w / 2), z = bend(b, b.w / 2); return { lx: b.cx - c, ly: b.cy - s + q * Math.cos(b.a), rx: b.cx + c, ry: b.cy + s + z * Math.cos(b.a) }; });
  const links = [];
  for (let i = 0; i < bs.length; i++) for (let j = 0; j < bs.length; j++) {
    if (i === j) continue;
    const dx = ends[j].lx - ends[i].rx, H = Math.min(bs[i].h, bs[j].h);
    if (bs[j].cx <= bs[i].cx || dx < -H * 0.8) continue;
    const m = slope((ends[i].rx + ends[j].lx) / 2, (ends[i].ry + ends[j].ly) / 2, H);
    const off = Math.abs(ends[j].ly - ends[i].ry - m * dx);
    if (off > H * 0.55) continue;
    links.push({ i, j, c: Math.max(0, dx) + off * 6 });
  }
  links.sort((a, b) => a.c - b.c);
  const nx = new Array(bs.length).fill(-1), pv = new Array(bs.length).fill(-1);
  for (const { i, j } of links) if (nx[i] < 0 && pv[j] < 0) { nx[i] = j; pv[j] = i; }
  const rows = [];
  for (let i = 0; i < bs.length; i++) if (pv[i] < 0) { const r = []; for (let k = i; k >= 0; k = nx[k]) r.push(bs[k]); rows.push(r); }
  return rows.sort((a, b) => a[0].cy - b[0].cy);
}

// "13g 24%"가 "13924%"·"13 9 24%"처럼 g가 9로 붙어 읽힌 것 → 1일 기준치 %와 맞아떨어질 때만 g로 되돌린다
const DV = { carbs: 324, sugar: 100, fat: 54, protein: 55, sat: 15 };
export function unglueG(seg, key) {
  const dvs = key ? [DV[key]].filter(Boolean) : Object.values(DV);   // 이름을 못 읽은 줄은 어느 항목이든 맞으면
  if (!dvs.length || /\d\s*m?g/i.test(seg)) return seg;
  const m = seg.match(/(\d[\d.]*(?:\s+9)?\s*\d*)\s*%/); if (!m) return seg;
  const s = m[1];
  for (let i = 1; i < s.length; i++) {
    if (!/[986q]/.test(s[i])) continue;
    const a = s.slice(0, i).trim(), b = s.slice(i + 1).trim();
    if (!/^\d+(\.\d+)?$/.test(a) || !/^\d{1,3}$/.test(b)) continue;
    if (dvs.some((dv) => Math.abs((+a / dv) * 100 - +b) <= 1.2 + 50 / dv)) return seg.replace(m[0], `${a}g ${b}%`);
  }
  return seg;
}

// 줄 → 항목 이름 자리에서 잘라 parseLabel 입력으로
export function rowsToLines(rows) {
  const lines = [];
  for (const row of rows) {
    let text = "", ps = [];
    for (const b of row) { if (text) { text += " "; ps.push(1); } for (const c of b.chars) { text += c.c; for (let i = 0; i < c.c.length; i++) ps.push(c.p); } }
    const cuts = [...text.matchAll(ITEM)].map((m) => m.index);
    if (!cuts.length || cuts[0] > 0) cuts.unshift(0);
    cuts.forEach((a, i) => {
      const cut = text.slice(a, cuts[i + 1] ?? text.length); if (!cut.trim()) return;
      const key = keyOf(cut), seg = unglueG(cut, key);
      let low = 1; const m = cut.match(/\d[\d.,]*/); if (m) for (let k = 0; k < m[0].length; k++) low = Math.min(low, ps[a + m.index + k] ?? 1);
      lines.push({ kor: seg, numLine: seg, numWords: [], low, key });
    });
  }
  return lines;
}

// 머리줄(총 내용량·기준·개수)은 parseLabel, 표 숫자는 readTable 이 맡는다
export function readLayout(boxes) {
  const rows = buildRows(boxes), lines = rowsToLines(rows);
  const old = parseLabel(lines), T = readTable(boxes.filter((b) => b.text.trim()), rows), b = T.best;
  const r = { ...old, unsure: {} }; for (const k of ["kcal", "carbs", "sugar", "protein", "fat", "sodium"]) r[k] = b?.[k] ?? null;
  delete r.mismatch; Object.assign(r.unsure, b?.unsure || {}); r.how = b?.how; r.q = b?.q ?? 0;
  const H = readHead(rows); if (H.total) { r.totalAmt = H.total.v; r.totalUnit = H.total.u; } else if (r.totalAmt === 0) r.totalAmt = null;
  if (H.serving) { r.servingAmt = H.serving.v; r.totalUnit = H.serving.u; }
  if (H.serving && H.serving.v < (H.total?.v ?? Infinity) && lines.some((l) => /1\s*회\s*제\s*공\s*량?\s*당/.test(l.kor))) r.basis = "serving";
  if (H.en) r.basis = "serving";
  if (/(?:per|pro|pour|[/ø])\s*100\s*(?:g|ml)/i.test(T.text) && !/[가-힣]/.test(T.names)) r.basis = "per100";
  // 칸 하나짜리 표에서 "100ml당 40kcal"처럼 머리줄에만 기준이 적힌 경우
  if (!b?.other && rows.some((q) => /(?:^|\D)100\s*(?:g|m\S?|[98&])?\s*[당딩]/.test(q.map((x) => x.text).join(" ")))) r.basis = "per100";
  // 두 칸인데 칸 제목을 못 읽었으면 두 칸의 비율(총 내용량/100, 개수)로 알아낸다
  if (b?.other) {
    const rt = ["carbs", "kcal", "fat", "protein", "sodium"].filter((k) => b[k] > 3 && b.other[k] > 3).map((k) => b[k] / b.other[k]).sort((x, y) => x - y), m = rt[rt.length >> 1], is = (v) => m && v && Math.abs(m / v - 1) < 0.12;
    if (r.totalAmt && r.totalAmt !== 100 && (!b.basis || !b.other.basis || b.basis === b.other.basis || !(is(r.totalAmt / 100) || is(100 / r.totalAmt)) === false)) { if (is(r.totalAmt / 100)) { b.basis = "total"; b.other.basis = "per100"; } else if (is(100 / r.totalAmt)) { b.basis = "per100"; b.other.basis = "total"; } }
    if (!b.basis && r.pieceCount) b.basis = is(r.pieceCount) ? "total" : is(1 / r.pieceCount) ? "piece" : null;
    if (!b.basis && b.other.basis === "total" && m < 0.8) b.basis = r.pieceCount || r.pieceAmt ? "piece" : r.servingAmt ? "serving" : "per100";
  }
  if (b?.basis) r.basis = b.basis;
  // 내용량보다 많은 탄·당·단·지는 있을 수 없다 → 잘못 읽은 것이므로 비운다
  const cap = r.basis === "per100" ? 100 : r.basis === "piece" ? r.pieceAmt : r.basis === "serving" ? r.servingAmt : r.totalAmt;
  if (b?.balanced !== true) { for (const k of FIELDS) if (k !== "kcal" && cap && r[k] > cap + 0.5) { r[k] = null; delete r.unsure[k]; } if (r.kcal === 0 && (r.carbs > 1 || r.fat > 1 || r.protein > 1)) r.kcal = null; }
  if ((b?.q ?? 0) < 48) for (const k of FIELDS) if (r[k] != null) r.unsure[k] = r.unsure[k] || "흐리게 읽힘";   // 거의 못 읽은 사진은 전부 확인 표시
  finalize(r);
  r.raw = rows.map((q) => q.map((x) => x.text).join(" "));
  return r;
}

const FIELDS = ["kcal", "carbs", "sugar", "protein", "fat"];
const complete = (r) => r && FIELDS.every((k) => r[k] != null && !r.unsure[k]) && !r.mismatch;

// im: {d,w,h}. run(name,x,dims), dict, onStage({stage,done,total,ratio})
export async function readLabelImage(im0, run, dict, onStage) {
  let im = im0, rotation = 0;
  onStage?.({ stage: "find" });
  let boxes = await detect(im, run);
  // 글자 상자가 대부분 세로로 길면 옆으로 돌아간 사진
  const vert = boxes.reduce((s, b) => s + (b.h > b.w * 1.5 ? b.w * b.h : b.w > b.h * 1.5 ? -b.w * b.h : 0), 0);
  if (vert > 0) { rotation = 90; im = rotateRGBA(im0, 90); boxes = await detect(im, run); }
  // 많이 기울었으면 먼저 똑바로 세운다 (기운 채로는 한 줄이 여러 조각으로 끊긴다)
  { const L = boxes.filter((b) => b.w > b.h * 3.5).sort((a, b) => a.a - b.a), tot = L.reduce((s, b) => s + b.w, 0); let q = 0, a = 0; for (const b of L) { q += b.w; if (q >= tot / 2) { a = b.a; break; } }
    if (L.length >= 4 && Math.abs(a) > 0.17) { im = rotateFree(im, a); boxes = await detect(im, run); } }
  // 위아래: 긴 상자 몇 개를 바로·거꾸로 읽어 더 또렷한 쪽
  const test = [...boxes].filter((b) => !b.curve && b.w > b.h * 2 && b.w < b.h * 9).sort((a, b) => b.w * b.h - a.w * a.h).slice(0, 8);
  let up = 0, dn = 0;
  for (const b of test) { up += (await recognize(im, b, run, dict)).conf; dn += (await recognize(im, { ...b, a: b.a + Math.PI }, run, dict)).conf; }
  if (dn > up) {
    rotation += 180; im = rotateRGBA(im, 180);
    boxes = boxes.map((b) => flipBox(b, im));
  }
  let { r, read } = await readBoxes(im, boxes, run, dict, onStage, 0);
  // 표가 작게 찍혔거나 덜 읽혔으면 표 둘레만 크게 잘라 한 번 더
  if (!complete(r)) {
    const near = read.filter((b) => NEAR.test(b.text));
    if (near.length >= 2) {
      const mh = near.map((b) => b.h).sort((a, b) => a - b)[near.length >> 1];
      const x0 = Math.max(0, Math.min(...near.map((b) => b.cx - b.w / 2)) - mh * 2), y0 = Math.max(0, Math.min(...near.map((b) => b.cy)) - mh * 4);
      const x1 = Math.min(im.w, Math.max(...near.map((b) => b.cx + b.w / 2)) + mh * 14), y1 = Math.min(im.h, Math.max(...near.map((b) => b.cy)) + mh * 4);
      const sub = cropRGBA(im, x0 | 0, y0 | 0, (x1 - x0) | 0, (y1 - y0) | 0);
      if (Math.max(sub.w, sub.h) < Math.max(im.w, im.h) * 0.9) {
        onStage?.({ stage: "zoom" });
        const b2 = await readBoxes(sub, await detect(sub, run), run, dict, onStage, 1);
        if (scoreResult(b2.r) > scoreResult(r)) { r = keepHead(b2.r, r); read = b2.read; im = sub; }
      }
    }
  }
  if ((r.q ?? 0) < 40 && read.length < 70) {
    onStage?.({ stage: "zoom" });
    const b3 = await readBoxes(im, (await detect(im, run, 2240)).map((b) => ({ ...b, big: true })), run, dict, onStage, 2);
    if ((b3.r.q ?? 0) > (r.q ?? 0) + 4) { r = keepHead(b3.r, r); read = b3.read; }
  }
  r.rotation = rotation; r.boxes = read; r.view = im;
  return r;
}

// 확대본이 머리줄(총 내용량·100g당)을 놓쳤으면 처음 읽은 것에서 채움
function keepHead(a, b) {
  if (a.totalAmt == null && b.totalAmt != null) for (const k of ["totalAmt", "totalUnit", "servingAmt", "pieceAmt", "pieceCount", "pieceUnit", "basis"]) a[k] = b[k];
  return a;
}

function cropRGBA(im, x, y, w, h) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let j = 0; j < h; j++) d.set(im.d.subarray(((y + j) * im.w + x) * 4, ((y + j) * im.w + x + w) * 4), j * w * 4);
  return { d, w, h };
}

// 표 낱말이 나온 곳에서 가까운 상자부터 읽고, 다 채워지면 멈춘다
async function readBoxes(im, boxes, run, dict, onStage, pass) {
  const todo = new Set(boxes), read = [], hits = [];
  let r = null, sinceHit = 0, retry = 0;
  const total = boxes.length;
  while (todo.size) {
    let best = null, bd = Infinity;
    for (const b of todo) {
      const d = hits.length ? Math.min(...hits.map((h) => Math.abs(h.cx - b.cx) * 0.35 + Math.abs(h.cy - b.cy))) : (b.w / b.h > 12 ? 1e6 : 0) + Math.abs(b.cy - im.h / 2) * 0.5 + Math.abs(b.cx - im.w / 2) * 0.2;
      if (d < bd) { bd = d; best = b; }
    }
    todo.delete(best);
    let t = await recognize(im, best, run, dict);
    if (t.conf < 0.86 && t.conf > 0.35 && best.w < best.h * 14 && retry < 25 && (/\d/.test(t.text) || t.text.length < 8) && (!hits.length || bd < best.h * 5) && ++retry) for (const v of [{ sharp: 1 }, { sharp: 1.6, grow: 0.9 }, { grow: 1.12 }]) { const u = await recognize(im, best, run, dict, v); if (u.conf > t.conf + 0.03 && u.text.length >= t.text.length * 0.6) t = u; if (t.conf > 0.93) break; }
    const o = { ...best, ...t }; read.push(o);
    if (t.conf < 0.4) { o.text = ""; o.chars = []; }
    if (NEAR.test(o.text)) { hits.push(o); sinceHit = 0; } else sinceHit++;
    onStage?.({ stage: "read", done: read.length, total, pass });
    if (hits.length >= 4 && read.length % 6 === 0) {
      r = readLayout(read);
      // 다섯 값이 다 확실하고 머리줄(총 내용량)도 읽었고, 새 표 낱말이 한동안 없으면 끝
      if (complete(r) && r.totalAmt != null && sinceHit >= 5) break;
    }
  }
  return { r: readLayout(read), read };
}
