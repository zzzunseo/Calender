import { bend } from "./paddleOcr.js";

// ===== 표 해석: 글자 상자 → 영양값 =====
// 표 모양이 제각각이라 한 가지 규칙으로는 못 읽는다. 여러 방식으로 읽어 보고(가설),
// 1일 기준치 %와 열량(4·4·9) 검산에 가장 잘 맞는 해석을 고른다.
//   A 가로줄: 이름 | 값 | %          B 줄맞춤: 휘거나 구겨진 표 — 이름 순서와 값 순서를 위→아래로 짝지음
//   C 위아래: 이름 아래에 값          D 문장: "탄수화물 30g(9%), 당류 5g…" 줄바꿈까지 이어 읽음
//   어느 방식이든 값 칸이 둘이면(총 내용량당 / 100g당) 칸별로 나눠 각각 해석

const DV_KR = { sodium: 2000, carbs: 324, sugar: 100, fat: 54, sat: 15, chol: 300, protein: 55, fiber: 25 };
const DV_US = { sodium: 2300, carbs: 275, fat: 78, sat: 20, chol: 300, protein: 50, fiber: 28 };
const DV_EU = { carbs: 260, sugar: 90, fat: 70, sat: 20, protein: 50 };
let DV = DV_KR;
const MAIN = ["kcal", "carbs", "sugar", "protein", "fat"];
// 순서 중요: 긴 이름·하위 항목 먼저
const NAMES = [
  ["trans", /트\s*[랜렌]\s*스\s*(?:지\s*방)?|trans\s*fat\w*/], ["unsat", /불\s*포\s*화\s*지\s*방|(?:poly|mono)\s*-?\s*un\w*(?:\s*fats?)?|unsaturat\w*/],
  ["sat", /[포푸]\s*[화하]\s*(?:지\s*방)?|(?:acides\s*gras\s*|acizi\s*gra[sș]i\s*|(?:di\s*cui\s*)?acidi\s*grassi\s*|of\s*which\s*|de\s*las\s*cuales\s*)?satur[^\s\d/]+(?:\s*fat\w*)?|ges[^\s\d]{1,2}ttigte\S*(?:\s*Fetts\S*)?|verzadigde\s*vetzuren/],
  ["chol", /콜\s*[레래]\s*스?\s*[테태]?\s*[롤를]?|cholest\w*/],
  ["skip", /알\s*룰\s*로\s*오?\s*스|당\s*알\s*[코콜]\s*[올을]?|에\s*리\s*스\s*리\s*톨|말\s*티\s*톨|첨\s*가\s*당|유\s*당|칼\s*슘|철\s*분|칼\s*륨|아\s*연|비\s*타\s*민|류\s*신|엽\s*산|마\s*그\s*네\s*슘|타\s*우\s*린|카\s*페\s*인|added\s*sugars?|includes|calcium|potassium|vitamin|\biron\b|\bsal[tz]\b|\bsel\b|polyols?/],
  ["fiber", /식\s*이\s*섬\s*유|(?:dietary\s*)?fib(?:er|re)s?|ballaststoffe/], ["carbs", /탄\s*수\s*화?\s*물?|수\s*화\s*물|(?:total\s*)?carb(?:ohydrates?|\.)|ko[hl]+[ei]nhydrate|gluci\w+|carbo\s*[hi]+drat\w+|hidratos\s*de\s*carbono|koolhydraten/],
  ["sugar", /당\s*류(?!\s*가\s*공)|당\s*분|(?:total\s*|of\s*which\s*)?sugars?|zucker\b|sucres\b|az\Scares|zuccheri|zaharuri|suikers/], ["sodium", /나\s*트\s*[륨룸룹류]|sodium/],
  ["protein", /단\s*[백벡박]\s*질?|[백벡]\s*질|prot[eéè][ií]n\w*|eiwei\S{1,2}|eiwitten/], ["fat", /지\s*[방밤]|총\s*지\s*방|(?:total\s*)?\bfats?\b|\bfett\b|graisses|mati\Sres\s*grasses|gras[ai]s?\b|gr[aăáã]simi|l[ií]pid\w+|vetten/],
  ["kcal", /열\s*량|칼\s*로\s*리|에\s*너\s*지|calories(?!\s*from)|\benerg(?:y|ie)\b/],
];
const NAME_G = new RegExp(NAMES.map(([, re]) => `(${re.source})`).join("|"), "gi");
const keyOfMatch = (m) => { for (let i = 0; i < NAMES.length; i++) if (m[i + 1] != null) return NAMES[i][0]; return null; };
const FULL = { carbs: "탄수화물", sodium: "나트륨", chol: "콜레스테롤", trans: "트랜스지방", sat: "포화지방", protein: "단백질", sugar: "당류", fat: "지방" };

function editDist(a, b) {
  let p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); p = c; }
  return p[b.length];
}
// 자모로 풀어서 비교 — "지빵"·"담류"·"단수화를"처럼 획 하나 틀린 이름
const jamo = (t) => { let o = ""; for (const ch of t) { const c = ch.charCodeAt(0) - 0xac00; if (c < 0 || c > 11171) continue; const l = (c / 588) | 0, v = ((c % 588) / 28) | 0, f = c % 28; o += String.fromCharCode(0x1100 + l, 0x1161 + v) + (f ? String.fromCharCode(0x11a7 + f) : ""); } return o; };
const FJ = Object.fromEntries(Object.entries({ ...FULL, kcal: "열량", fiber: "식이섬유" }).map(([k, n]) => [k, jamo(n)]));
export const nameSim = (t, k) => { const a = jamo(t), b = FJ[k]; return a && b ? 1 - editDist(a, b) / Math.max(a.length, b.length) : 0; };
export function fuzzyKey(s) {
  const t = s.replace(/[^가-힣]/g, ""); if (t.length < 2 || t.length > 7) return null;
  let best = null, bs = 0; for (const k of Object.keys(FULL)) { const v = nameSim(t, k); if (v > bs) { bs = v; best = k; } }
  return bs >= (t.length >= 4 ? 0.6 : 0.72) ? best : null;
}
// 이름 칸을 통째로 보고, 못 알아본 이름을 표준 순서로 채운다
const ORDERS = [["kcal", "sodium", "carbs", "sugar", "fat", "trans", "sat", "chol", "protein"], ["kcal", "carbs", "sugar", "protein", "fat", "sat", "trans", "chol", "sodium"], ["kcal", "carbs", "sugar", "fat", "sat", "trans", "protein", "chol", "sodium"]];
function inferNames(boxes) {
  const kn = boxes.flatMap((b) => b.toks.filter((t) => t.t === "name" && !t.fuzzy && t.i <= 1 && b.text.length < 14).slice(0, 1).map((t) => ({ b, t }))); if (kn.length < 3) return;
  const X0 = (b) => b.cx - (Math.cos(b.a) * b.w) / 2, h = med(kn.map((q) => q.b.h)), xs = kn.map((q) => X0(q.b)).sort((a, b) => a - b), lo = xs[0] - h * 1.5, hi = xs[xs.length - 1] + h * 1.5; if (hi - lo > h * 9) return;
  const col = boxes.filter((b) => X0(b) > lo && X0(b) < hi && b.h < h * 1.7 && b.h > h * 0.5).map((b) => { const n = b.toks.find((t) => t.t === "name"), lead = (b.text.match(/^[^\d(（]*/) || [""])[0].trim(); return { b, n, lead, han: lead.replace(/[^가-힣]/g, "") }; }).filter((c) => (c.n && c.b.text.length < 24) || (c.lead.length >= 1 && c.lead.length <= 9)).sort((a, b) => a.b.cy - b.b.cy);
  const y0 = Math.min(...kn.map((q) => q.b.cy)) - h * 2.2, y1 = Math.max(...kn.map((q) => q.b.cy)) + h * 2.2, C = col.filter((c) => c.b.cy > y0 && c.b.cy < y1); if (!C.some((c) => !c.n || c.n.fuzzy)) return;
  let best = null;
  for (const O of ORDERS) {
    const n = C.length, m = O.length, D = Array.from({ length: n + 1 }, () => new Float64Array(m + 1).fill(-1e9)), B = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0)); for (let j = 0; j <= m; j++) D[0][j] = -0.12 * j * (j > 1 ? 1 : 0);
    for (let i = 1; i <= n; i++) for (let j = 0; j <= m; j++) {
      const c = C[i - 1]; let v = D[i - 1][j] + (c.n && !c.n.fuzzy && c.n.k !== "skip" && c.n.k !== "fiber" ? -1 : 0), w = 1; if (j) { const s = c.n && !c.n.fuzzy ? (c.n.k === O[j - 1] ? 1.2 : -2) : nameSim(c.han, O[j - 1]) - 0.22; if (D[i - 1][j - 1] + s > v) { v = D[i - 1][j - 1] + s; w = 2; } if (D[i][j - 1] - 0.12 > v) { v = D[i][j - 1] - 0.12; w = 3; } }
      D[i][j] = v; B[i][j] = w;
    }
    let j = m, i = n; const as = []; while (i > 0) { const w = B[i][j]; if (w === 2) { as.push([C[i - 1], O[j - 1]]); i--; j--; } else if (w === 3) j--; else i--; }
    if (!best || D[n][m] > best.v) best = { v: D[n][m], as };
  }
  for (const [c, k] of best.as) { if (c.n && !c.n.fuzzy) continue; if (c.n) { c.n.k = k; continue; } const L = Math.max(1, c.lead.length), f = L / c.b.text.length, cs = Math.cos(c.b.a), sn = Math.sin(c.b.a), u0 = -c.b.w / 2, u1 = (f - 0.5) * c.b.w, u = (u0 + u1) / 2; c.b.toks.unshift({ t: "name", k, fuzzy: true, i: 0, s: c.lead, x: c.b.cx + u * cs, y: c.b.cy + u * sn, x0: c.b.cx + u0 * cs, y0: c.b.cy + u0 * sn, x1: c.b.cx + u1 * cs, y1: c.b.cy + u1 * sn, h: c.b.h, a: c.b.a, p: 0.5, box: c.b }); }
}

// ---------- 글자 상자 → 조각(이름·값·%·그 밖) ----------
const NUM = "(?:\\d[lI|](?=\\s*(?:m?g|%))|\\d{1,3}(?:[,.]\\s?\\d{3})(?=\\s*(?:mg|kcal))|\\d+(?:[.,]\\s?\\d+)?|[OoQ](?=\\s*(?:m?g|&|kcal|%)))";
const TOK = new RegExp(`(<)?\\s*(${NUM}(?:\\s?[OoQ](?=\\s*(?:k|m?g|%)))?)\\s*(k\\s?[jJ]|k\\s?c\\s?a\\s?[l1I|i]?|k[a-z]{2,3}|Kcal|mg|m[g9q]|ml|mL|㎖|㎎|g|&|q|%)?(?=(.?))`, "g");
export function tokenize(b) {
  const text = b.text, out = [], used = new Uint8Array(text.length); if (!text.trim()) return out;
  // 글자 위치(0~1): chars 하나가 여러 글자일 수도 있어 펼친다
  const pos = []; for (const c of b.chars || []) for (let i = 0; i < c.c.length; i++) pos.push(c);
  const at = (i) => (pos[i] ? pos[i].t : (i + 0.5) / text.length), pr = (i, j) => { let m = 1; for (let k = i; k < j; k++) if (pos[k]) m = Math.min(m, pos[k].p); return m; };
  const cs = Math.cos(b.a), sn = Math.sin(b.a);
  const add = (o, i, j) => { const t0 = at(i), t1 = at(Math.max(i, j - 1)), pad = 0.4 / text.length, u0 = (t0 - pad - 0.5) * b.w, u1 = (t1 + pad - 0.5) * b.w, u = (u0 + u1) / 2, B = bend(b, u); out.push({ ...o, i, s: text.slice(i, j), x: b.cx + u * cs - B * sn, y: b.cy + u * sn + B * cs, x0: b.cx + u0 * cs - B * sn, y0: b.cy + u0 * sn + B * cs, x1: b.cx + u1 * cs - B * sn, y1: b.cy + u1 * sn + B * cs, h: b.h, a: b.a, p: pr(i, j), box: b }); for (let k = i; k < j; k++) used[k] = 1; };
  for (const m of text.matchAll(NAME_G)) add({ t: "name", k: keyOfMatch(m) }, m.index, m.index + m[0].length);
  for (const m of text.matchAll(TOK)) {
    if (used[m.index]) continue; const s = m[2], st = m.index + m[0].indexOf(s); let u = (m[3] || "").replace(/\s/g, "").toLowerCase(), e = m.index + m[0].length;
    if (u === "kj") { for (let k = st; k < e; k++) used[k] = 1; continue; }
    if (/^\s*[당딩]/.test(text.slice(e)) || (/^100$/.test(s) && /(?:per|pro|pour|je)\s*$/i.test(text.slice(0, st)))) continue;     // "100g당" 은 값이 아님
    if (/^k/.test(u)) u = "kcal"; else if (/^m[g9q]$|㎎/.test(u)) u = "mg"; else if (/ml|㎖/.test(u)) u = "ml"; else if (/^[g&q]$/.test(u)) u = "g";
    const n = s.replace(/\s/g, "").replace(/[OoQ]/g, "0").replace(/[lI|]/g, "1");
    add({ t: u === "%" ? "pct" : "val", n, u }, st, e);
  }
  out.sort((a, c) => a.i - c.i);
  if (!out.some((o) => o.t === "name")) { const k = fuzzyKey(text.replace(/[\d(（].*$/, "")); if (k) add({ t: "name", k, fuzzy: true }, 0, Math.max(1, (text.match(/^[^\d(（]*/) || [""])[0].length)); }
  return out.sort((a, c) => a.i - c.i);
}

// ---------- 값 하나 정하기 ----------
// 숫자 글자 그대로와, g를 9·6·8로 읽었을 때의 값. want: 단위
function alts(tok) {
  let s = tok.n; if (/,\d{3}$/.test(s) || (/\.\d{3}$/.test(s) && (tok.u === "mg" || tok.u === "kcal"))) s = s.replace(/[,.](?=\d{3}$)/, ""); s = s.replace(",", ".");
  const v = parseFloat(s), out = [{ v, c: 0 }];
  if (tok.u === "" || tok.u === "%") {
    if (/[9]$/.test(s) && s.length >= 2) out.push({ v: parseFloat(s.slice(0, -1)), c: /\.\d9$/.test(s) ? -0.5 : 0.15 });
    else if (/[683q]$/.test(s) && s.length >= 2) out.push({ v: parseFloat(s.slice(0, -1)), c: 0.5 });
    out[0].c += 0.25;                                       // 단위가 없으면 그대로인 값도 덜 믿음
  }
  if (tok.u !== "kcal" && /^\d{2,3}$/.test(s) && tok.u === "g") out.push({ v: v / 10, c: 1.6 });   // 소수점 빠짐
  return out.filter((o) => Number.isFinite(o.v) && o.v <= (tok.u === "mg" || tok.u === "kcal" ? 20000 : 999));
}
// 표시 규칙: 5g 이상은 정수, 그 아래는 소수 첫째 자리까지
const roundLabel = (v) => (v >= 4.7 ? Math.round(v) : Math.round(v * 10) / 10);
const pctFit = (key, v, pct) => { const d = DV[key]; if (!d || pct == null) return null; const u = v >= 5 && Number.isInteger(v) ? 0.5 : Number.isInteger(v) ? 0.5 : 0.05; const e = Math.abs((v / d) * 100 - pct); return e <= 0.55 + (u / d) * 100 ? 1 : e <= 1.6 + (u / d) * 160 ? 0.4 : 0; };

// items: {key: {val: tok, pct: tok}} → 결과. 후보값 조합 중 % 와 열량 검산이 가장 맞는 것
export function solve(items, kcalToks) {
  const r = { unsure: {} }, C = {};
  for (const k of ["sodium", "carbs", "sugar", "fat", "protein"]) {
    const it0 = items[k]; if (!it0) continue; let cs = [];
    [it0, ...(it0.more || [])].forEach((it, qi) => { const pct = it.pct ? parseFloat(it.pct.n.replace(",", ".")) : null;
    if (it.val) for (const a of alts(it.val)) { const f = pctFit(k, a.v, pct); cs.push({ v: a.v, c: qi * 0.5 + (it.val.u === "g" || k === "sodium" ? 0 : 0.1) + a.c + (f === null ? 0 : f === 1 ? -0.9 : f ? -0.3 : 0.9), f, tok: it.val }); }
    if (!it.val && pct != null && DV[k]) cs.push({ v: roundLabel((pct * DV[k]) / 100), c: 1.5 + qi, f: 1, est: true });
    });
    cs.sort((a, b) => a.c - b.c); C[k] = cs.slice(0, 4);
  }
  const ks = ["carbs", "sugar", "fat", "protein"].filter((k) => C[k]?.length), kc = [];
  for (const t of kcalToks || []) for (const a of alts(t)) if (a.v >= 0 && a.v <= 6000) kc.push({ v: a.v, c: a.c + (t.w || 0) + (a.v > 0 && a.v < 5 ? 1 : 0) });
  if (!kc.length) kc.push(null);
  let best = null;
  const walk = (i, cur, cost) => {
    if (i === ks.length) {
      const has = cur.carbs && cur.protein && cur.fat, est = has ? cur.carbs.v * 4 + cur.protein.v * 4 + cur.fat.v * 9 : null;
      for (const q of kc) {
        let c = cost + (q ? q.c : 0.5); let ok = null;
        if (q && est != null) { const d = Math.abs(est - q.v), rel = d / Math.max(20, q.v); ok = d <= Math.max(12, q.v * 0.08); c += ok ? -1.2 + rel * 3 : Math.min(3, 0.5 + rel * 5); }
        if (cur.sugar && cur.carbs && cur.sugar.v > cur.carbs.v + 0.5) c += 1.5;
        if (!best || c < best.c) best = { c, cur: { ...cur }, q, ok };
      }
      return;
    }
    for (const o of C[ks[i]]) { cur[ks[i]] = o; walk(i + 1, cur, cost + o.c); }
    delete cur[ks[i]];
  };
  walk(0, {}, 0);
  let q = 0;
  for (const k of ks) {
    const o = best.cur[k]; r[k] = o.v; q += 10 - (o.est ? 7 : 0) + (o.f === 1 ? 5 : o.f === 0 ? -7 : 0);
    if (o.est) r.unsure[k] = "% 로 추정"; else if (o.f === 0) r.unsure[k] = "% 와 안 맞음"; else if (o.tok.p < (o.f === 1 ? 0.4 : 0.55)) r.unsure[k] = "흐리게 읽힘"; else if (o.tok.u !== "g" && o.f !== 1 && !best.ok) r.unsure[k] = "단위 없음";
    if (best.ok !== true && o.f !== 1 && !r.unsure[k]) r.unsure[k] = "검산 안 됨";
    if (items[k].weak && o.f !== 1 && !best.ok) r.unsure[k] = r.unsure[k] || "줄이 어긋났을 수 있음";
  }
  if (C.sodium?.length) { r.sodium = C.sodium[0].v; q += C.sodium[0].f === 1 ? 4 : C.sodium[0].f === 0 ? -2 : 1; }
  for (const k of ["sat", "chol"]) if (items[k]?.val && items[k].pct) { const pc = parseFloat(items[k].pct.n), f = Math.max(...alts(items[k].val).map((a) => pctFit(k, a.v, pc))); q += f === 1 ? 3 : f === 0 ? -3 : 0; }
  if (best.q) { r.kcal = best.q.v; q += 10 + (best.ok ? 18 : best.ok === false ? -14 : 0); if (best.ok === false) r.kcalOff = true; if (best.ok === false || (best.q.v < 5 && best.ok !== true && ks.some((k) => best.cur[k].v > 1))) r.unsure.kcal = "검산 안 됨"; }
  if (r.sugar != null && r.carbs != null && r.sugar > r.carbs + 0.5) q -= 12;
  r.q = q; r.balanced = best.ok; return r;
}

// ---------- 가설별 줄 만들기 ----------
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };

// 이어진 한 줄(조각 배열) → 항목별 {vals, pcts}. 이름이 하나뿐이면 왼쪽 값도 포함(이름이 가운데인 표)
function rowItems(toks) {
  toks = toks.filter((t, i) => !(t.t === "name" && i > 0 && toks[i - 1].t === "name" && toks[i - 1].k === t.k));   // 한글+영문 이름
  const ns = toks.filter((t) => t.t === "name"); if (!ns.length) return [];
  if (ns.length === 1) return [{ name: ns[0], cells: toks.filter((t) => t.t !== "name") }];
  return ns.map((n, i) => { const a = toks.indexOf(n), b = i + 1 < ns.length ? toks.indexOf(ns[i + 1]) : toks.length; return { name: n, cells: toks.slice(a + 1, b) }; });
}
// 값 → 뒤따르는 % 짝짓기
// "13924%" = 13g 24% : g가 9·6으로 붙어 읽힌 것 → 1일 기준치와 맞아떨어지는 자리에서 나눈다
function unglue(c, key) {
  const d = DV[key], s = c.n; if (!d || !/^\d{3,7}$/.test(s)) return null; const mg = d >= 300 && key !== "carbs";
  for (let i = 1; i < s.length - (c.t === "pct" ? 1 : 0); i++) {
    if (!/[968]/.test(s[i])) continue; const a = s.slice(0, i), b = s.slice(i + 1); if (!b || (a.length > 1 && a[0] === "0") || (b.length > 1 && b[0] === "0") || +b > 300) continue;
    const va = +a, e = Math.abs((va / d) * 100 - +b); if (!mg && e <= 0.6 + 50 / d) return [{ ...c, t: "val", n: a, u: "g" }, { ...c, t: "pct", n: b, u: "%" }];
  }
  return null;
}
function pairs(cells0, key) {
  const cells = cells0.flatMap((c, i) => ((c.t === "pct" && +c.n > 100 && !(cells0[i - 1]?.t === "val")) || (c.t === "val" && !c.u && c.n.length >= 3 && !(cells0[i + 1]?.t === "pct"))) ? unglue(c, key) || [c] : [c]);
  const out = []; for (const c of cells) {
    if (c.t === "val") { if (c.u === "kcal" ? key !== "kcal" : key === "kcal" && c.u && c.u !== "%") continue; out.push({ val: c, pct: null }); }
    else if (out.length && !out[out.length - 1].pct) out[out.length - 1].pct = c; else if (!out.length) out.push({ val: null, pct: c });
  }
  // "44 9 14%" : 떨어져 읽힌 9는 g → 값에 붙이지 않고 버림
  for (let i = 1; i < out.length; i++) { const p = out[i - 1], o = out[i]; if (p.val && o.val && !p.pct && /^[96q8]$/.test(o.val.n) && o.val.u === "" && p.val.box === o.val.box && o.val.i - p.val.i <= p.val.s.length + 2 && p.val.u === "") { p.val = { ...p.val, u: key === "sodium" || key === "chol" ? "mg" : "g" }; p.pct = o.pct; out.splice(i, 1); i--; } }
  return out;
}

const HEAD = [["per100", /100\s*(?:g|ml|m|&|9|8)?\s*[당]|(?:per|pro|pour|je|ø)\s*\/?\s*100\s*(?:g|ml)|^\s*[ø/]*\s*100\s*(?:g|ml)\s*\*?$/i], ["piece", /(?:^|[^\d])1\s*(?:개입|개|봉지|봉|팩|조각|줄|병|캔|포|컵|스틱|바)\s*\(?[^()]{0,8}\)?\s*당|단위\s*내\s*용\s*량\s*당/], ["serving", /제\s*공\s*량\s*(?:당|\()?|1\s*회\s*분?\s*당|per\s*(?:serving|portion)|amount\s*(?:per|\/)\s*serving/i], ["total", /내\s*용\s*량\s*당|총\s*내\s*용\s*량(?!\s*[\d(])/]];
export function colHeads(boxes) {
  const out = [];
  for (const b of boxes) for (const [k, re] of [...HEAD, ...(boxes.some((q) => /나트륨|탄수화물|단백질/.test(q.text)) ? [] : [["serving", /^\s*(?!100\D)\d{2,3}\s*(?:g|ml)\s*\*?$|\d{2,3}\s*(?:g|ml)\)\s*$/]])]) { const m = b.text.match(re); if (!m) continue; if (k === "total" && /\d/.test(b.text.slice(m.index + m[0].length, m.index + m[0].length + 3))) continue; const t = (m.index + m[0].length / 2) / b.text.length - 0.5; out.push({ k, x: b.cx + t * b.w * Math.cos(b.a), y: b.cy + t * b.w * Math.sin(b.a), h: b.h }); }
  return out;
}

// 항목 목록 [{name, cells, weak}] → 칸별 결과들
function toResults(list, ctx, how) {
  const rows = []; const seen = new Set();
  for (const it of list) { const k = it.name.k; if (k === "skip" || k === "unsat" || k === "fiber" || k === "trans") continue; const ps = pairs(it.cells, k); if (!ps.length) continue; rows.push({ k, ps, weak: it.weak, name: it.name }); }
  const main = rows.filter((r) => r.k !== "kcal"), two = main.filter((r) => r.ps.filter((p) => p.val).length >= 2).length;
  if (!main.length) return [];
  const build = (pickP) => {
    const items = {}, kt = [];
    for (const r of rows) { const p = pickP(r); if (!p) continue; if (r.k === "kcal") { if (p.val && !seen.has(p.val)) kt.push({ ...p.val, w: -0.4 }); continue; } if (p.val && p.val.u === "ml") continue; const o = { val: p.val, pct: p.pct, weak: r.weak || r.name.fuzzy };
      if (!items[r.k] || (!items[r.k].val && p.val)) items[r.k] = { ...o, more: [] }; else if (p.val && items[r.k].more.length < 2) items[r.k].more.push(o); }
    return { items, kt };
  };
  const out = [];
  if (two >= 3 && two >= main.length * 0.5) {
    // 칸 자리: 줄 방향으로 잰 x
    const a = ctx.ang, px = (t) => t.x * Math.cos(a) + t.y * Math.sin(a), full = rows.filter((r) => r.ps.filter((p) => p.val).length === 2);
    const c0 = med(full.map((r) => px(r.ps.filter((p) => p.val)[0].val))), c1 = med(full.map((r) => px(r.ps.filter((p) => p.val)[1].val)));
    const res = [c0, c1].map((c, j) => {
      const { items, kt } = build((r) => { const vs = r.ps.filter((p) => p.val); if (vs.length >= 2) return vs[j]; return vs[0] && Math.abs(px(vs[0].val) - c) < Math.abs(px(vs[0].val) - (j ? c0 : c1)) ? vs[0] : null; });
      let head = null, hd = Infinity; for (const h of ctx.heads) { const d = Math.abs(px(h) - c); if (d < hd) { hd = d; head = h.k; } }
      const s = solve(items, kt.length ? kt : ctx.kcal.map((t) => ({ ...t, w: 0.6 }))); s.basis = head; s.hx = hd; return s;
    });
    const ks = ctx.heads.map((h) => h.k);
    if (res[0].basis === res[1].basis) { const o = ks.find((k) => k !== res[0].basis); if (res[0].hx <= res[1].hx) res[1].basis = o || null; else res[0].basis = o || null; }
    const [A, B] = res; A.other = B; B.other = A; const q = (A.q + B.q) / 2;
    // 두 칸은 서로 일정한 배수여야 한다
    const rt = MAIN.filter((k) => A[k] > 3 && B[k] > 3).map((k) => B[k] / A[k]), m = rt.length ? med(rt) : 1; const good = rt.filter((x) => Math.abs(x / m - 1) < 0.2).length;
    for (const x of [A, B]) { x.q = q + (rt.length >= 3 ? (good / rt.length) * 12 - 2 : 0) + (x === A ? 0.5 : 0) + (x.q - q) * 0.3; x.how = how + "2"; out.push(x); }
  }
  const { items, kt } = build((r) => r.ps[0]); const s = solve(items, kt.length ? [...kt, ...ctx.kcal] : ctx.kcal); s.how = how; if (two >= 3) s.q -= 16;
  if (ctx.kr && new Set(ctx.heads.map((h) => h.k)).size >= 2) {       // 칸 제목이 둘 이상인데 한 칸만 읽힌 경우 → 고른 값 위의 제목
    const a = ctx.ang, px = (t) => t.x * Math.cos(a) + t.y * Math.sin(a), xs = Object.values(items).filter((q) => q.val).map((q) => px(q.val)); if (xs.length >= 3) { const x = med(xs); let hd = Infinity; for (const h of ctx.heads) { const d = Math.abs(px(h) - x); if (d < hd) { hd = d; s.basis = h.k; } } }
  } out.push(s);
  return out;
}

// B: 이름 칸과 값 칸을 위→아래 순서로 짝짓기. 어긋남(dy)은 부드럽게만 변한다
function alignRows(names, cells, ang, off = 0, mate = new Map()) {
  const c = Math.cos(ang), s = Math.sin(ang), Y = (t) => -t.x * s + t.y * c, X = (t) => t.x * c + t.y * s;
  const N = names.filter((t) => !(t.i > 0 && t.box.toks.some((q) => q !== t && q.t === "name" && q.k === t.k && q.i < t.i))).map((t) => ({ t, x: X(t), y: Y(t) })).sort((a, b) => a.y - b.y);   // 한글+영문 이름은 하나로 if (N.length < 4) return [];
  const dyN = []; for (let i = 1; i < N.length; i++) dyN.push(N[i].y - N[i - 1].y); const P = med(dyN.filter((d) => d > 3)) || 30;
  const mx = med(N.map((n) => n.x)), col = N.filter((n) => Math.abs(n.x - mx) < P * 4); if (col.length < 3) return [];
  // 값을 x로 묶어 칸으로
  const V = cells.map((t) => ({ t, x: X(t), y: Y(t) })).filter((v) => v.y > col[0].y - P * (1.3 - off) && v.y < col[col.length - 1].y + P * (1.3 + off)), cols = [];
  for (const v of [...V].sort((a, b) => a.x - b.x)) { const g = cols.find((q) => q.kind === v.t.t && Math.abs(q.x - v.x) < P * 1.3); if (g) { g.v.push(v); g.x = med(g.v.map((q) => q.x)); } else cols.push({ kind: v.t.t, x: v.x, v: [v] }); }
  const got = new Map(col.map((n) => [n, []]));
  for (const g of cols) {
    if (g.v.length < 3 || Math.abs(g.x - mx) < P * 0.8) continue; const vs = g.v.sort((a, b) => a.y - b.y), n = col.length, m = vs.length;
    // D[i][j] = 이름 i ↔ 값 j 를 짝지었을 때 최소 비용
    const D = col.map(() => new Float64Array(m).fill(1e9)), B = col.map(() => new Array(m).fill(null)); let end = null, be = 1e9;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const dy = (vs[j].y - col[i].y) / P; if (Math.abs(dy - off) > 1.3) continue;
      let u = Math.abs(dy - off) * 0.25; const k = col[i].t.k, un = vs[j].t.u; if (vs[j].t.t === "val") { if (un === "mg" && !/sodium|chol|skip/.test(k)) u += 1.2; if (un === "g" && /sodium|chol/.test(k)) u += 1.2; if ((un === "kcal") !== (k === "kcal")) u += 1.2; }
      let b = u + 0.9 * (i + j); let bp = null;
      for (let ii = Math.max(0, i - 3); ii < i; ii++) for (let jj = Math.max(0, j - 3); jj < j; jj++) { if (D[ii][jj] > 1e8) continue; const d0 = (vs[jj].y - col[ii].y) / P, w = D[ii][jj] + u + Math.abs(dy - d0) * 2.2 + 0.9 * (i - ii - 1 + j - jj - 1); if (w < b) { b = w; bp = [ii, jj]; } }
      D[i][j] = b; B[i][j] = bp; const e = b + 0.9 * (n - 1 - i + m - 1 - j); if (e < be) { be = e; end = [i, j]; }
    }
    for (let q = end; q; q = B[q[0]][q[1]]) got.get(col[q[0]]).push(vs[q[1]]);
  }
  // 값과 %는 같은 줄에서 이미 짝지어져 있으면 그 짝을 따른다 (%만 한 줄 어긋나는 일 방지)
  return [...got].map(([n, v]) => {
    const vs = v.filter((q) => q.t.t === "val").sort((a, b) => a.x - b.x), out = []; let used = false;
    for (const q of vs) { out.push(q.t); if (mate.has(q.t)) { out.push(mate.get(q.t)); used = true; } }
    if (!used) return { name: n.t, cells: v.sort((a, b) => a.x - b.x).map((q) => q.t).filter((t) => t.t === "val" || ![...mate.values()].includes(t)), weak: true };
    return { name: n.t, cells: out, weak: true };
  });
}

// C: 이름 바로 아래의 값
function belowItems(names, cells, ang) {
  const c = Math.cos(ang), s = Math.sin(ang), Y = (t) => -t.x * s + t.y * c, X = (t) => t.x * c + t.y * s, X0 = (t) => t.x0 * c + t.y0 * s, X1 = (t) => t.x1 * c + t.y1 * s, L = [];
  names.forEach((n, i) => cells.forEach((v, j) => {
    const dy = (Y(v) - Y(n)) / n.h; if (dy < 0.45 || dy > 3.4) return; const gap = Math.max(0, Math.max(X0(n), X0(v)) - Math.min(X1(n), X1(v))) / n.h, dx = Math.min(Math.abs(X(v) - X(n)), Math.abs(X0(v) - X0(n))) / n.h;
    if (gap > (v.t === "pct" ? 3 : 0.6) || dx > (v.t === "pct" ? 4.5 : 2.2)) return; L.push({ i, j, c: dy * 0.6 + dx + gap * 2 });
  }));
  L.sort((a, b) => a.c - b.c); const uv = new Set(), nv = new Set(), np = new Set(), got = names.map(() => []);
  for (const l of L) { const v = cells[l.j], set = v.t === "pct" ? np : nv; if (uv.has(l.j) || set.has(l.i)) continue; uv.add(l.j); set.add(l.i); got[l.i].push(v); }
  return names.map((n, i) => ({ name: n, cells: got[i].sort((a) => (a.t === "val" ? -1 : 1)) }));
}

// D: 문장처럼 이어 읽기. rows 를 큰 틈에서 끊어 이름이 많은 덩어리만
function streamItems(rows) {
  const segs = [];
  for (const row of rows) { let cur = [row[0]]; for (let i = 1; i < row.length; i++) { const p = row[i - 1], b = row[i], gap = Math.hypot(b.cx - Math.cos(b.a) * b.w / 2 - (p.cx + Math.cos(p.a) * p.w / 2), 0); if (gap > Math.min(p.h, b.h) * 0.75) { segs.push(cur); cur = []; } cur.push(b); } segs.push(cur); }
  const S = segs.map((b) => ({ b, x0: Math.min(...b.map((q) => q.cx - q.w / 2)), x1: Math.max(...b.map((q) => q.cx + q.w / 2)), y: b.reduce((s, q) => s + q.cy, 0) / b.length, h: med(b.map((q) => q.h)), n: b.reduce((s, q) => s + (q.toks || []).filter((t) => t.t === "name").length, 0) }));
  const root = [...S].sort((a, b) => b.n - a.n)[0]; if (!root) return [];
  const grp = [root]; for (let ch = true; ch;) { ch = false; for (const q of S) if (!grp.includes(q) && grp.some((g) => Math.abs(g.y - q.y) < g.h * 2 && Math.abs(g.y - q.y) > g.h * 0.4 && Math.min(g.x1, q.x1) - Math.max(g.x0, q.x0) > 0.5 * Math.min(g.x1 - g.x0, q.x1 - q.x0) && q.h < g.h * 1.6 && q.h > g.h * 0.6)) { grp.push(q); ch = true; } }
  grp.sort((a, b) => a.y - b.y); const chars = []; for (const g of grp) for (const b of g.b) { const cs = []; for (const c of b.chars) for (const ch of c.c) cs.push({ c: ch, p: c.p }); chars.push(...cs, { c: " ", p: 1, soft: true }); }
  const text = chars.map((c) => c.c).join(""), box = { text, chars: chars.map((c, i) => ({ c: c.c, t: (i + 0.5) / chars.length, p: c.p })), cx: 0, cy: 0, w: text.length, h: 1, a: 0 };
  const ts = tokenize(box), ns = ts.map((t, i) => (t.t === "name" ? i : -1)).filter((i) => i >= 0);
  return ns.map((i, j) => ({ name: ts[i], cells: ts.slice(i + 1, ns[j + 1] ?? ts.length).filter((t, q) => q < 3) }));
}

// boxes: 읽은 상자들, rows: buildRows 결과. 가장 그럴듯한 해석을 돌려준다
export function readTable(boxes, rows) {
  for (const b of boxes) b.toks = tokenize(b);
  try { inferNames(boxes); } catch { /* 이름 추론은 없어도 됨 */ }
  const long = boxes.filter((b) => b.w > b.h * 4), W = long.reduce((s, b) => s + b.w, 0), ang = W ? long.reduce((s, b) => s + b.a * b.w, 0) / W : 0;
  const toks = boxes.flatMap((b) => b.toks), foot = /기\s*준\s*치|비\s*율|필\s*요|2[.,\s]*0[0Oo]{2}\s*k/;
  const cells = toks.filter((t) => t.t !== "name" && !foot.test(t.box.text)), names = toks.filter((t) => t.t === "name" && !(/[가-힣]/.test(t.s) && t.box.text.length > 18 && t.box.toks.filter((q) => q.t === "val" && /g/.test(q.u)).length === 0));
  const kcal = toks.filter((t) => t.t === "val" && t.u === "kcal" && !/^2[.,]?000$/.test(t.n) && !(foot.test(t.box.text) && !/내\s*용\s*량|영양정보/.test(t.box.text)));
  const rowT = rows.map((r) => r.flatMap((b) => b.toks).filter((t) => t.t === "name" ? names.includes(t) : true));
  // "145" "kcal" 이 두 상자로 끊긴 경우
  for (const r of rows) for (let i = 1; i < r.length; i++) if (/^\s*k\s*c?\s*a/i.test(r[i].text)) { const q = r[i - 1].toks[r[i - 1].toks.length - 1]; if (q?.t === "val" && !q.u) q.u = "kcal"; }
  const mate = new Map(); for (const r of rowT) for (let i = 1; i < r.length; i++) if (r[i].t === "pct" && r[i - 1].t === "val") mate.set(r[i - 1], r[i]);
  const ctx = { ang, heads: colHeads(boxes), kcal }; const safe = (f) => { try { return f(); } catch { return []; } };   // 해석 하나가 실패해도 나머지로 계속
  const hyp = () => { const R = [];
  R.push(...safe(() => toResults(rowT.flatMap(rowItems), ctx, "A")));
  for (const off of [0, 0.7, -0.7, 1.4, -1.4]) R.push(...safe(() => toResults(alignRows(names, cells, ang, off, mate), ctx, "B")).map((r) => ({ ...r, q: r.q - 2 - Math.abs(off) * 2 })));
  R.push(...safe(() => toResults(belowItems(names, cells, ang), ctx, "C")).map((r) => ({ ...r, q: r.q - 3 })));
  R.push(...safe(() => toResults(streamItems(rows), ctx, "D")).map((r) => ({ ...r, q: r.q - 3 })));
  return R;
  };
  ctx.kr = names.filter((n) => /[가-힣]/.test(n.s)).length >= 3; let R = [];
  for (const d of ctx.kr ? [DV_KR] : [DV_US, DV_EU, DV_KR]) { DV = d; R.push(...hyp()); }
  DV = DV_KR; R.sort((a, b) => b.q - a.q); return { best: R[0] || null, all: R, ctx, names: names.map((n) => n.s).join(" "), text: boxes.map((q) => q.text).join(" ") };
}

// ---------- 머리줄: 총 내용량 · 1회 제공량 ----------
// 무게 글자 → 숫자. 단위 g를 9로 읽었거나(509 = 50g) ml의 l이 빠진(200m) 경우까지
function amount(n, u) {
  let s = n.replace(/\s/g, "").replace(/[OoQ]/g, "0"); s = /[.,]\d{3}$/.test(s) ? s.replace(/[.,]/, "") : s.replace(",", ".");
  const ul = (u || "").toLowerCase(); let v = parseFloat(s); if (!ul && /[96]$/.test(s) && s.length >= 2) v = parseFloat(s.slice(0, -1));
  if (ul === "kg" || ul === "l") v *= 1000; return v > 1 ? { v, u: /^m|^l$/.test(ul) ? "ml" : "g" } : null;
}
export const EN_SERV = /serving\s*size\s*[:]?\s*[^(\d]*(?:[^(]*\()?\s*(\d+(?:[.,]\d+)?)\s*(g|ml)/i;
const NA = "(\\d[\\dOoQ]*(?:[.,]\\d+)?)\\s*(kg|㎏|g|ml|mL|㎖|m|L|&|q|9(?!\\d))?";
export function readHead(rows) {
  const L = rows.map((r) => r.map((b) => b.text).join(" ")), out = { total: null, serving: null, count: null };
  for (let i = 0; i < L.length; i++) {
    const t = L[i]; let m = t.match(new RegExp("제\\s*공\\s*[량활황]\\s*[:(]?\\s*" + NA));
    if (m && !out.serving && /1\s*[회월호]?\s*제\s*공|^\s*제\s*공|1\s*회/.test(t.slice(0, m.index + 6))) out.serving = amount(m[1], m[2]);
    m = t.match(/총\s*(\d{1,2})\s*[회체]/); if (m) out.count ??= +m[1];
    m = t.match(new RegExp("(?:총\\s*)?내\\s*용\\s*[량랑]\\s*[:(]?\\s*" + NA)) || (/총\s*내\s*용\s*[량랑]\s*$/.test(t) && L[i + 1] ? L[i + 1].match(new RegExp("^\\s*" + NA)) : null);
    if (m && !out.total && !/^\s*kcal/i.test(t.slice(m.index + m[0].length))) out.total = amount(m[1], m[2]);
  }
  for (const t of L) { const m = t.match(EN_SERV); if (m && !out.serving) { out.serving = amount(m[1], m[2]); out.en = true; } }
  if (out.serving && out.count && !out.total) out.total = { v: out.serving.v * out.count, u: out.serving.u };
  return out;
}
