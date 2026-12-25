// ===== 영양성분표 글자 → 영양값 해석 (순수 계산) =====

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
      if (v >= 0) { r[k] = v >= 4.7 ? Math.round(v) : Math.round(v * 10) / 10; r.unsure[k] = "열량으로 추정"; }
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
