// ===== 음식 옵션 칩 (밥 양 · 토핑/사리 · 버거 세트 · 술 양 · 과일 크기 · 먹은 양) =====
// 치킨 부위·기름 뺌·곱빼기·국물 칩과 같은 방식: 음식 카드에서 고르면 영양값이 바뀌고,
// 글로 적을 때도("순대국밥 밥 반", "라면 계란 추가", "싸이버거 라지세트", "소주 1병") 같은 계산을 한다.
// 수치는 모두 어림값.
import { canSplit } from "./foodDB.js";

const M = (g, protein, carbs, sugar, fat, kcal) => ({ g, protein, carbs, sugar, fat, kcal });
const NUT = ["protein", "carbs", "sugar", "fat", "kcal"];

// ---- 공통 재료 1단위
const RICE = M(210, 5, 66, 0, 0.5, 300);          // 공깃밥 1공기
const TANG_SAUCE = M(80, 0.3, 31, 23, 0, 126);   // 탕수육 1인분에 든 소스 약 80g
const T = {
  egg:      { label:"계란",     m:M(50, 6.3, 0.6, 0.2, 5.3, 78) },
  cheese:   { label:"치즈",     m:M(20, 3.5, 1, 0.5, 4.5, 60) },
  mandu:    { label:"만두 3개", m:M(75, 6, 18, 1.5, 6, 150) },
  tteok:    { label:"떡사리",   m:M(50, 2, 26, 0, 0.3, 115) },
  riceHalf: { label:"밥 ½",     m:M(105, 2.5, 33, 0, 0.3, 150) },
  ramenS:   { label:"라면사리", m:M(110, 8, 60, 1, 14, 400) },
  jjolS:    { label:"쫄면사리", m:M(100, 8, 62, 1, 1.5, 293) },
  dangmyun: { label:"당면",     m:M(30, 0, 26, 0, 0, 105) },
  fishcake: { label:"어묵",     m:M(30, 5, 10, 2, 2, 78) },
  twigim:   { label:"튀김 1개", m:M(30, 1, 7, 0.5, 3, 59) },
  wideDang: { label:"넓은당면", m:M(50, 0.1, 43, 0, 0.1, 175) },
  bunmoja:  { label:"분모자",   m:M(30, 0, 16, 0, 0, 65) },
  beef:     { label:"소고기",   m:M(50, 9, 0, 0, 10, 126) },
  tofuSkin: { label:"두부피",   m:M(50, 12, 3, 0, 6, 114) },
};
// 감자튀김 (일반 버거집 기준) / 맘스터치 케이준양념감자
const FRIES = { S:M(80, 3, 29, 0.2, 11.5, 231), M:M(115, 4, 42, 0.3, 16.5, 332), L:M(150, 5, 55, 0.4, 21.5, 433) };
const CAJUN = { R:M(150, 7, 62.3, 1, 24, 493), M:M(180, 8, 74.4, 6, 25.6, 560) };

// ---- 어떤 음식에 어떤 옵션을 붙일지
const RICE_DISH_RE = /덮밥|비빔밥|볶음밥|잡채밥|카레라이스|오므라이스|쌈밥|정식|컵밥|중화비빔밥|규동|가츠동|텐동|포케|도시락/;
const GUKBAP_KEYS = new Set(["국밥", "돼지국밥", "순댓국", "콩나물국밥", "설렁탕", "곰탕", "닭곰탕"]);
const SOUP_NO_RICE = new Set(["뼈해장국", "감자탕", "갈비탕", "김치찌개", "참치김치찌개", "된장찌개", "순두부찌개",
  "고추장찌개", "부대찌개", "미역국", "북엇국", "콩나물국", "김치콩나물국", "된장국", "육개장", "추어탕",
  "매운탕", "동태탕", "해물탕", "알탕", "짬뽕순두부", "즉석국", "어묵탕",
  // 밥이랑 먹는 요리 (값에 밥이 안 들어 있음)
  "그린커리", "마사만커리", "커리(인도)", "제육볶음", "닭볶음탕", "낙지볶음", "쭈꾸미볶음", "오징어볶음",
  "삼겹살김치볶음", "곱창볶음", "닭갈비", "찜닭", "불고기", "소불고기", "돼지불고기", "고등어구이", "생선구이", "계란찜", "두부조림"]);
const RAMEN_RE = /라면|사발면|너구리|탕면|컵누들|왕뚜껑|큰사발|진짬뽕/;
const TTEOK_RE = /떡볶이/;
const MALA_RE = /마라탕|마라샹궈/;
const BURGER_SIDE_RE = /감자|너겟|순살|어니언|핫윙|맥머핀|치즈스틱/;
const WHOLE_FRUIT = new Set(["사과", "바나나", "오렌지", "귤", "키위", "배", "복숭아", "망고", "자두", "감", "자몽", "레몬", "참외", "석류"]);
// 술: 기본 단위(1잔·1캔 등)에 대한 배수
const ALCOHOL = {
  "소주":     [["1잔", 1], ["반병", 3.6], ["1병", 7.2], ["2병", 14.4]],
  "맥주":     [["355ml", 0.71], ["500ml", 1], ["1000cc", 2], ["1.6L 페트", 3.2]],
  "막걸리":   [["1잔", 1], ["반병", 1.88], ["1병", 3.75]],
  "와인":     [["1잔", 1], ["반병", 2.5], ["1병", 5]],
  "사케":     [["1잔", 0.33], ["1도쿠리", 1], ["1병", 4]],
  "과일소주": [["1잔", 0.14], ["반병", 0.5], ["1병", 1]],
  "하이볼":   [["1잔", 1], ["2잔", 2], ["3잔", 3]],
};
// 병 단위 ml (글로 "소주 2병", "맥주 500cc" 적을 때)
const BOTTLE_ML = { "소주":360, "막걸리":750, "와인":750, "과일소주":360, "사케":720, "맥주":355, "생맥주":500, "위스키":700 };

// 브랜드 술은 병·캔·잔 용량(vol)에서 양 칩을 만든다
function volChips(e) {
  const g = Number(e.gramsPerServing) || 1, v = e.vol, r = (ml) => Math.round(ml / g * 1000) / 1000;
  if (v["병"] === 700) return [["1잔", 1], ["2잔", 2], ["3잔", 3], ["반병", r(350)], ["1병", r(700)]];
  if (v["캔"] === 500) return [["355ml", r(355)], ["500ml", 1], ["2캔", 2], ["1.6L 페트", r(1600)]];
  if (v["병"] === g) return [...(v["잔"] ? [["1잔", r(v["잔"])]] : []), ["반병", 0.5], ["1병", 1], ["2병", 2]];
  const u = Object.keys(v).find((k) => v[k] === g);
  if (!u) return [...Object.entries(v).map(([k, ml]) => [`1${k.split("|")[0]}`, r(ml)]), [`${g}ml`, 1], [`${g * 2}ml`, 2]];
  const n = u.split("|")[0];
  return [[`1${n}`, 1], [`2${n}`, 2], [`3${n}`, 3]];
}

const opt = (k, label, x = {}) => ({ k, label, ...x });

export function modGroups(e) {
  if (!e) return [];
  const key = e.key || "", groups = [];
  // 밥 양
  if (GUKBAP_KEYS.has(key)) {
    groups.push({ id:"rice", label:"밥", type:"single", def:"1",
      opts:[opt("0","안 먹음",{ add:{ m:RICE, n:-1 } }), opt("0.5","반",{ add:{ m:RICE, n:-0.5 } }), opt("1","1공기"), opt("1.5","1.5공기",{ add:{ m:RICE, n:0.5 } })] });
  } else if (SOUP_NO_RICE.has(key)) {
    groups.push({ id:"rice", label:"밥", type:"single", def:"0",
      opts:[opt("0","없음"), opt("0.5","반 공기",{ add:{ m:RICE, n:0.5 } }), opt("1","1공기",{ add:{ m:RICE, n:1 } }), opt("1.5","1.5공기",{ add:{ m:RICE, n:1.5 } })] });
  } else if (RICE_DISH_RE.test(key)) {
    groups.push({ id:"rice", label:"밥 양", type:"single", def:"1",
      opts:[opt("0.7","적게",{ add:{ m:RICE, n:-0.3 } }), opt("1","보통"), opt("1.3","많이",{ add:{ m:RICE, n:0.3 } }), opt("1.6","곱빼기",{ add:{ m:RICE, n:0.6 } })] });
  }
  // 토핑·사리
  const tops = (ks) => ({ id:"top", label:"추가", type:"multi", opts: ks.map((k) => opt(k, T[k].label, { add:{ m:T[k].m, n:1 } })) });
  if (RAMEN_RE.test(key) && canSplit(e) && !/볶음|비빔|짜장|짜파/.test(key)) groups.push(tops(["egg", "cheese", "mandu", "tteok", "riceHalf"]));
  else if (TTEOK_RE.test(key)) groups.push(tops(["ramenS", "jjolS", "cheese", "dangmyun", "egg", "fishcake", "twigim"]));
  else if (MALA_RE.test(key)) groups.push(tops(["wideDang", "bunmoja", "beef", "tofuSkin", "fishcake"]));
  // 버거 세트 (감자 사이즈)
  if (e.cat === "버거" && !BURGER_SIDE_RE.test(key)) {
    if (/맘스터치/.test(key)) groups.push({ id:"set", label:"세트", type:"single", def:"none",
      opts:[opt("none","단품"), opt("R","세트 (케이준)",{ add:{ m:CAJUN.R, n:1 } }), opt("M","세트 (케이준 중)",{ add:{ m:CAJUN.M, n:1 } })] });
    else groups.push({ id:"set", label:"세트", type:"single", def:"none",
      opts:[opt("none","단품"), opt("S","감자 S",{ add:{ m:FRIES.S, n:1 } }), opt("M","세트 (감자 M)",{ add:{ m:FRIES.M, n:1 } }), opt("L","라지 (감자 L)",{ add:{ m:FRIES.L, n:1 } })] });
  }
  // 술 양
  const drinks = ALCOHOL[key] || (e.vol ? volChips(e) : null);
  if (drinks) groups.push({ id:"drink", label:"양", type:"single", def: drinks.find(([, x]) => x === 1)?.[0] || drinks[0][0],
    opts: drinks.map(([l, x]) => opt(l, l, { mult:x })) });
  // 과일 크기
  if (WHOLE_FRUIT.has(key)) groups.push({ id:"size", label:"크기", type:"single", def:"M",
    opts:[opt("S","작은 것",{ mult:0.75 }), opt("M","보통"), opt("L","큰 것",{ mult:1.3 })] });
  // 잡채: 반찬으로 몇 젓가락인지, 한 접시를 먹었는지에 따라 차이가 크다
  if (key === "잡채") groups.push({ id:"dish", label:"양", type:"single", def:"M",
    opts:[opt("S","2젓가락 50g",{ mult:0.417 }), opt("M","반찬 120g"), opt("L","1인분 200g",{ mult:1.667 }), opt("XL","많이 300g",{ mult:2.5 })] });
  // 탕수육: 기본값에는 소스 약 80g이 들어 있다. 덜 찍으면 그만큼 뺀다
  if (key === "탕수육" || key === "꿔바로우") groups.push({ id:"sauce", label:"소스", type:"single", def:"1",
    opts:[opt("0","소스 없이",{ add:{ m:TANG_SAUCE, n:-0.95 } }), opt("0.5","찍먹(적게)",{ add:{ m:TANG_SAUCE, n:-0.5 } }), opt("1","부먹(보통)"), opt("1.5","소스 듬뿍",{ add:{ m:TANG_SAUCE, n:0.5 } })] });
  // 먹은 양 (모든 음식)
  groups.push({ id:"ate", label:"먹은 양", type:"single", def:"1",
    opts:[opt("1","다 먹음"), opt("0.75","¾",{ mult:0.75 }), opt("0.5","½",{ mult:0.5 }), opt("0.25","¼",{ mult:0.25 })] });
  return groups;
}

export const modDefaults = (e) => Object.fromEntries(modGroups(e).map((g) => [g.id, g.type === "multi" ? {} : g.def]));

// sel: { groupId: optionKey | 숫자배수(글 입력) | {topKey:count} }
export function applyMods(e, sel, e0 = e) {
  const groups = modGroups(e0);
  if (!sel || !groups.length) return e;
  const out = { ...e };
  let g = Number(e.gramsPerServing || 0);
  const addM = (m, n) => { for (const k of NUT) out[k] = Number(out[k] || 0) + m[k] * n; g += m.g * n; };
  const mulAll = (x) => { for (const k of NUT) out[k] = Number(out[k] || 0) * x; g *= x; };
  // 더하기 먼저(밥·토핑·세트), 곱하기는 나중(술 양·과일 크기·먹은 양)
  for (const gr of groups) {
    const v = sel[gr.id];
    if (v == null) continue;
    if (gr.type === "multi") { for (const o of gr.opts) if (v[o.k]) addM(o.add.m, o.add.n * v[o.k]); }
    else if (typeof v !== "number") { const o = gr.opts.find((x) => x.k === v); if (o?.add) addM(o.add.m, o.add.n); }
  }
  for (const gr of groups) {
    const v = sel[gr.id];
    if (v == null || gr.type === "multi") continue;
    if (typeof v === "number") mulAll(v);
    else { const o = gr.opts.find((x) => x.k === v); if (o?.mult) mulAll(o.mult); }
  }
  for (const k of NUT) out[k] = k === "kcal" ? Math.max(0, Math.round(out[k])) : Math.max(0, Math.round(out[k] * 10) / 10);
  if (e.gramsPerServing) out.gramsPerServing = Math.max(1, Math.round(g));
  return out;
}

export function modsLabel(e0, sel) {
  if (!sel) return "";
  const parts = [];
  for (const gr of modGroups(e0)) {
    const v = sel[gr.id];
    if (v == null) continue;
    if (gr.type === "multi") {
      for (const o of gr.opts) if (v[o.k]) parts.push(`+${o.label}${v[o.k] > 1 ? `×${v[o.k]}` : ""}`);
    } else if (typeof v === "number") {
      if (v !== 1) parts.push(gr.id === "drink" ? `${Math.round(v * 100) / 100}배` : `×${v}`);
    } else if (v !== gr.def) {
      const o = gr.opts.find((x) => x.k === v);
      if (o) parts.push(gr.id === "rice" ? `밥 ${o.label}` : gr.id === "ate" ? `${o.label}만 먹음` : o.label);
    }
  }
  return parts.length ? ` (${parts.join("·")})` : "";
}

// ---- 글 입력 해석 (매칭된 음식 기준). 읽은 표현은 지워서 수량 해석에 안 섞이게 한다.
const TOP_WORDS = [
  ["egg", /계란|달걀/], ["cheese", /치즈/], ["mandu", /만두/], ["tteok", /떡\s*사리|떡/], ["riceHalf", /밥/],
  ["ramenS", /라면\s*사리|라면/], ["jjolS", /쫄면\s*사리|쫄면/], ["dangmyun", /당면/], ["fishcake", /어묵|오뎅/],
  ["twigim", /튀김|김말이/], ["wideDang", /넓은\s*당면|당면/], ["bunmoja", /분모자/], ["beef", /소고기|고기/], ["tofuSkin", /두부피|푸주/],
];
export function parseMods(seg, e0) {
  const groups = modGroups(e0);
  const sel = {};
  let rest = ` ${seg} `;
  const has = (id) => groups.find((g) => g.id === id);
  const cut = (re) => { rest = rest.replace(re, " "); };
  // 토핑: "계란 추가", "치즈추가", "+라면사리 2"
  const top = has("top");
  if (top) {
    const ks = new Set(top.opts.map((o) => o.k));
    const cnt = {};
    const re = /\+?\s*([가-힣]+?)\s*(?:사리)?\s*(\d+)?\s*(?:개)?\s*추가|\+\s*([가-힣]+)\s*(\d+)?/g;
    rest = rest.replace(re, (m, a, n1, b, n2) => {
      const word = a || b;
      const hit = TOP_WORDS.find(([k, r]) => ks.has(k) && r.test(word));
      if (!hit) return m;
      cnt[hit[0]] = (cnt[hit[0]] || 0) + Number(n1 || n2 || 1);
      return " ";
    });
    if (Object.keys(cnt).length) sel.top = cnt;
  }
  // 밥: "밥 반", "밥 안먹음", "밥X", "밥 많이", "공기밥 1", "밥 추가"
  const rice = has("rice");
  if (rice) {
    const m = rest.match(/(?:^|\s)(?:공기\s*밥|공깃밥|밥)\s*(반\s*공기|반|조금|적게|많이|곱빼기|추가|1\.5\s*공기|1\s*공기|한\s*공기|안\s*먹음|안먹|x|X|빼고|없이)/);
    if (m) {
      const w = m[1].replace(/\s/g, "");
      const ks = rice.opts.map((o) => o.k);
      let k = null;
      if (/안먹|x|X|빼고|없이/.test(w)) k = ks.includes("0") ? "0" : "0.7";
      else if (/1\.5/.test(w)) k = ks.includes("1.5") ? "1.5" : "1.6";
      else if (/반|조금|적게/.test(w)) k = ks.includes("0.5") ? "0.5" : "0.7";
      else if (/곱빼기/.test(w)) k = ks.includes("1.6") ? "1.6" : "1.5";
      else if (/많이/.test(w)) k = ks.includes("1.3") ? "1.3" : "1.5";
      else if (/추가|1공기|한공기/.test(w)) k = rice.def === "0" ? "1" : (ks.includes("1.5") ? "1.5" : "1.3");
      if (k) { sel.rice = k; cut(m[0]); }
    }
  }
  // 버거 세트
  const set = has("set");
  if (set) {
    const mam = set.opts.some((o) => o.k === "R");
    let k = null;
    if (/라지\s*세트|감자\s*(?:L|라지)/i.test(rest)) k = mam ? "M" : "L";
    else if (/감자\s*S/i.test(rest)) k = mam ? "R" : "S";
    else if (/케이준\s*중|감자\s*중/.test(rest) && mam) k = "M";
    else if (/세트/.test(rest)) k = mam ? "R" : "M";
    else if (/단품/.test(rest)) k = "none";
    if (k) { sel.set = k; cut(/라지\s*세트|감자\s*(?:L|S|라지|중)|케이준\s*중|세트|단품/gi); }
  }
  // 탕수육 소스: "찍먹", "소스 없이", "소스 많이"
  if (has("sauce")) {
    const SAUCE = [["0", /소스\s*(?:없이|빼고?|안\s*먹음|안\s*찍음|x)/i], ["0.5", /찍먹|소스\s*(?:적게|조금|반)/], ["1.5", /소스\s*(?:듬뿍|많이)/], ["1", /부먹|소스\s*보통/]];
    const hit = SAUCE.find(([, re]) => re.test(rest));
    if (hit) { sel.sauce = hit[0]; cut(hit[1]); }
  }
  // 술: "소주 1병", "반병", "맥주 500cc", "생맥 1000"
  const drink = has("drink");
  if (drink && !e0.vol) {   // vol이 있는 술은 foodDB의 volFactor가 계산한다
    const key = e0.key, base = Number(e0.gramsPerServing || 0) || 1;
    let m;
    if ((m = rest.match(/반\s*병/))) { sel.drink = (BOTTLE_ML[key] || base) * 0.5 / base; cut(m[0]); }
    else if ((m = rest.match(/(\d+(?:\.\d+)?)\s*병/))) { sel.drink = (BOTTLE_ML[key] || base) * Number(m[1]) / base; cut(m[0]); }
    else if ((m = rest.match(/(\d+(?:\.\d+)?)\s*(cc|ml|mL|ML|L)\b/))) {
      const ml = Number(m[1]) * (m[2] === "L" ? 1000 : 1); sel.drink = ml / base; cut(m[0]);
    } else if ((m = rest.match(/(\d+(?:\.\d+)?)\s*캔/))) { sel.drink = key === "맥주" ? Number(m[1]) : (355 * Number(m[1])) / base; cut(m[0]); }
  }
  // 과일 크기
  if (has("size")) {
    if (/큰\s*(?:거|것|사이즈)?|\(대\)|대\s*자/.test(rest)) { sel.size = "L"; cut(/큰\s*(?:거|것|사이즈)?|\(대\)|대\s*자/); }
    else if (/작은\s*(?:거|것|사이즈)?|\(소\)|소\s*자/.test(rest)) { sel.size = "S"; cut(/작은\s*(?:거|것|사이즈)?|\(소\)|소\s*자/); }
  }
  // 먹은 양: "반 남김", "조금 남김", "많이 남김", "¼만"
  let m2;
  if ((m2 = rest.match(/반\s*(?:정도\s*)?남김|반\s*남겼/))) { sel.ate = "0.5"; cut(m2[0]); }
  else if ((m2 = rest.match(/조금\s*남김|조금\s*남겼/))) { sel.ate = "0.75"; cut(m2[0]); }
  else if ((m2 = rest.match(/많이\s*남김|많이\s*남겼/))) { sel.ate = "0.25"; cut(m2[0]); }
  return { sel, rest: rest.replace(/\s+/g, " ").trim() };
}
