// ================= 고른 양 계산 =================
// 음식 하나를 얼마나 먹었는지(부위·기름·면 양·조각·국물·옵션·인분·g)를 한곳에서 계산한다.
// 화면(고르기 창)과 목록의 + 버튼이 같은 계산을 쓰고, 고른 값은 기록에 같이 남겨(sel)
// 다음에 같은 음식을 누르면 지난번 양 그대로 열린다.
import { num } from "./shared.jsx";
import { FOOD_DB, CHICKEN_PARTS, isChicken, applyChickenPart, canDrain, applyDrain, canPortion, applyPortion, portionLabel,
  canSplit, applySplit, splitLabel, splitDefault, gramsPerServing, servingLabel, isDrinkEntry } from "./foodDB.js";
import { modGroups, modDefaults, applyMods, modsLabel } from "./foodMods.js";

const r1 = (v) => Math.round(v * 10) / 10;
export const isGram = (e) => e.unit === "gram";
export const unitOf = (e) => (isDrinkEntry(e) && !isGram(e) ? "ml" : "g");

// 세는 말: "1조각(80g) 기준" → "조각"
export const countWord = (e) => {
  if (e.plain) return "번";
  if (isGram(e)) return unitOf(e);
  const m = servingLabel(e).match(/^1([^\s\d(·][^\s(·]*)/);
  return m ? m[1] : "인분";
};
export const servingText = (e) => e.plain ? "전에 기록한 그대로" : servingLabel(e).replace(/\s*기준$/, "").replace(/\((≈?)([^)]+)\)/, (_, a, b) => ` ${a ? "약 " : ""}${b}`);

// 처음 상태. drain 은 그 고기를 지난번에 넣을 때 고른 값
export const startPick = (e, drain) => ({ n:"1", g: isGram(e) ? String(e.baseQty || 100) : "", part:"all", drain:drain || "raw", portion:"normal", split:splitDefault(e), mods:modDefaults(e) });

// 부위·국물 같은 선택까지 반영한 "1인분"
export function adjusted(e, p) {
  if (e.plain) return e;
  return applyMods(applySplit(applyPortion(applyDrain(applyChickenPart(e, p.part), p.drain), p.portion), p.split.pieces, p.split.broth), p.mods, e);
}
export const servingGrams = (e, a) => e.plain ? (e.plainGrams || 0) : gramsPerServing(a);

// 몇 배인지 — g를 직접 넣었으면 g가 우선
export function multOf(e, p, a = adjusted(e, p)) {
  const per = servingGrams(e, a);
  if (String(p.g).trim() !== "" && per > 0) return Math.max(0, num(p.g)) / per;
  return Math.max(0, num(p.n));
}

export function pickResult(e, p) {
  const a = adjusted(e, p), m = multOf(e, p, a), per = servingGrams(e, a);
  // 술 "1병", 먹은 양 "½"처럼 양 자체가 바뀌는 옵션이면 수분도 같이 바뀐다
  const liqRate = !e.plain && isDrinkEntry(e) && gramsPerServing(e) > 0 ? gramsPerServing(a) / gramsPerServing(e) : 1;
  return { m, per, grams: Math.round(per * m), protein: r1(num(a.protein) * m), carbs: r1(num(a.carbs) * m), sugar: r1(num(a.sugar) * m), fat: r1(num(a.fat) * m),
    kcal: Math.round(num(a.kcal) * m), liquidMl: e.liquidMl ? (e.fixedLiquid ? num(e.liquidMl) : Math.round(num(e.liquidMl) * m * liqRate)) : 0 };
}

export function optionText(e, p) {
  if (e.plain) return "";
  return (isChicken(e) && p.part !== "all" ? ` ${(CHICKEN_PARTS.find((x) => x.k === p.part) || {}).label}` : "")
    + (canDrain(e) && p.drain === "drained" ? " (기름 뺌)" : "")
    + (canPortion(e) ? portionLabel(p.portion) : "")
    + (canSplit(e) ? splitLabel(e, p.split.pieces, p.split.broth) : "")
    + modsLabel(e, p.mods);
}
export function amountText(e, p) {
  if (String(p.g).trim() !== "" && servingGrams(e, adjusted(e, p)) > 0) return `${num(p.g)}${e.plain ? "g" : unitOf(e)}`;
  const n = Math.round(num(p.n) * 100) / 100;
  if (Math.abs(n - 1) < 0.001) return "";
  // 술을 "1병"으로 골라 두고 2를 넣으면 "2잔"이 아니라 두 배다
  const dg = e.plain ? null : modGroups(e).find((g) => g.id === "drink");
  return e.plain || (dg && p.mods.drink !== dg.def) ? `×${n}` : `${n}${countWord(e)}`;
}

// 기본값과 다른 것만 줄여서 남긴다
function packSel(e, p) {
  if (e.plain) return null;
  const s = { k:e.key };
  if (String(p.g).trim() !== "") s.g = num(p.g); else if (num(p.n) !== 1) s.n = num(p.n);
  if (isChicken(e) && p.part !== "all") s.part = p.part;
  if (canDrain(e) && p.drain !== "raw") s.drain = p.drain;
  if (canPortion(e) && p.portion !== "normal") s.portion = p.portion;
  if (canSplit(e)) { const d = splitDefault(e); if (p.split.pieces !== d.pieces) s.pieces = p.split.pieces; if (p.split.broth !== d.broth) s.broth = p.split.broth; }
  const def = modDefaults(e), md = {};
  for (const [id, v] of Object.entries(p.mods || {})) {
    if (typeof v === "object") { const on = Object.fromEntries(Object.entries(v).filter(([, c]) => c > 0)); if (Object.keys(on).length) md[id] = on; }
    else if (v !== def[id]) md[id] = v;
  }
  if (Object.keys(md).length) s.mods = md;
  return s;
}
export function unpackSel(e, s) {
  const p = startPick(e, s.drain);
  if (s.g != null) p.g = String(s.g); else if (!isGram(e)) p.n = String(s.n ?? 1);
  if (s.part) p.part = s.part;
  if (s.portion) p.portion = s.portion;
  p.split = { pieces: s.pieces ?? p.split.pieces, broth: s.broth ?? p.split.broth };
  p.mods = { ...p.mods, ...(s.mods || {}) };
  return p;
}

// 기록에 들어가는 모양
export function toFood(e, p, id) {
  const r = pickResult(e, p), amt = amountText(e, p), sel = packSel(e, p);
  return { id, name:`${e.key}${optionText(e, p)}${amt ? ` ${amt}` : ""}`, protein:r.protein, carbs:r.carbs, sugar:r.sugar, fat:r.fat, kcal:r.kcal, liquidMl:r.liquidMl, ...(sel ? { sel } : {}) };
}

// 이름 → 음식 (내 음식이 먼저)
export const foodIndex = (customs) => { const m = new Map(); for (const e of FOOD_DB) m.set(e.key, e); for (const e of customs || []) m.set(e.key, e); return m; };

const near = (a, b) => Math.abs(num(a) - num(b)) <= Math.max(1.5, Math.abs(num(b)) * 0.02);
const same = (r, it) => near(r.kcal, it.kcal) && near(r.protein, it.protein) && near(r.carbs, it.carbs) && near(r.fat, it.fat);

// 전에 기록한 음식을 다시 누르면: 고른 값이 남아 있으면 그대로 열고, 예전 기록이면 이름에서 찾아본다.
// 계산해 본 값이 기록과 다르면(고친 음식 등) 기록한 숫자 그대로 몇 배만 정하게 한다.
export function reopen(item, index) {
  const name = String(item.name || "").trim();
  if (item.sel) {
    const e = index.get(item.sel.k);
    if (e) { const p = unpackSel(e, item.sel); if (same(pickResult(e, p), item)) return { e, p }; }
  }
  let base = null;
  for (let i = name.length; i > 0; i--) {
    if (i < name.length && !/[\s(]/.test(name[i])) continue;
    const e = index.get(name.slice(0, i).trim());
    if (e) { base = { e, rest:name.slice(i).trim() }; break; }
  }
  if (base) {
    const g = base.rest.match(/^([\d.]+)\s*(?:g|ml)$/), n = base.rest.match(/^([\d.]+)\s*(?:인분|개|잔|조각|장|줄|봉|캔|병|마리)$/);
    if (!base.rest || g || n) {
      const p = startPick(base.e);
      if (g) p.g = g[1]; else if (n) { if (isGram(base.e)) p.g = String(num(n[1]) * base.e.baseQty); else p.n = n[1]; }
      if (same(pickResult(base.e, p), item)) return { e:base.e, p };
    }
  }
  // "닭가슴살 200g"처럼 무게로 끝나면 그 무게를 기준으로 g을 고칠 수 있다
  const wg = name.match(/^(.+?)\s*([\d.]+)\s*g$/), grams = wg ? num(wg[2]) : 0;
  const e = { plain:true, key: grams ? wg[1] : name, unit:"count", protein:num(item.protein), carbs:num(item.carbs), sugar:num(item.sugar), fat:num(item.fat), kcal:num(item.kcal), liquidMl:num(item.liquidMl) || 0, plainGrams:grams };
  return { e, p:{ n:"1", g: grams ? String(grams) : "", part:"all", drain:"raw", portion:"normal", split:{}, mods:{} }, base: base ? base.e : null };
}
