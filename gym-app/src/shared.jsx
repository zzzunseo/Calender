import { useState, useEffect, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import { lookupLocalFoods, searchAllFoods } from "./foodDB.js";
import { Icon } from "./icons.jsx";
import { useBackClose } from "./back.js";

export const C = {
  bg:"#2A2C32", surface:"#35383F", surface2:"#434750", line:"#4C515B", text:"#FFFFFF", muted:"#BFC3CB",
  accent:"#F7C325", amber:"#F7C325", danger:"#FF7B72", good:"#4FC27E", info:"#6FB9F2", steel:"#8D939E", ink:"#1D1F24",
};
// 바벨 원판 색 — 실제 역도 원판처럼 무거울수록 빨강
export const PLATE = { red:"#E03C3C", blue:"#3B78EC", yellow:"#F7C325", green:"#35AE63" };
// 제목·큰 숫자용 글꼴. 굵기는 글꼴 자체에 들어 있어 400으로 둔다
export const disp = { fontFamily:"'Black Han Sans', Pretendard, sans-serif", fontWeight:400, letterSpacing:0 };

export const TYPES = {
  push:  { label: "PUSH",  sub: "가슴·어깨·삼두", color: "#FF9A5C" },
  pull:  { label: "PULL",  sub: "등·이두",       color: "#6FB9F2" },
  legs:  { label: "LEGS",  sub: "하체·복근",     color: "#4FC27E" },
  upper: { label: "상체",  sub: "가슴·등·어깨",   color: "#B9A2FF" },
  lower: { label: "하체+팔", sub: "하체·팔 보완", color: "#FF9BB8" },
  custom:{ label: "직접선택", sub: "",            color: "#FFFFFF" },
  rest:  { label: "휴식",  sub: "",              color: "#8D939E" },
};

export const PARTS = ["가슴", "가슴안쪽", "등", "어깨", "후면어깨", "하체", "둔근", "이두", "삼두", "복근"];
// 부위를 큰 갈래로 묶어 색으로 구분한다. 캘린더에서 "등·삼두" 같은 조합도 색으로 한눈에 보이게.

export const PART_GROUPS = [
  { key:"당기기", parts:["등","후면어깨","이두"],           color:"#6FB9F2" },
  { key:"밀기",   parts:["가슴","가슴안쪽","어깨","삼두"], color:"#FF9A5C" },
  { key:"하체",   parts:["하체","둔근"],                   color:"#4FC27E" },
  { key:"코어",   parts:["복근"],                          color:"#F7C325" },
];

export const partBreakdown = (partSets) => {
  const entries = Object.entries(partSets||{}).map(([p,v])=>({ part:p, sets:num(v) })).filter(x=>x.sets>0);
  entries.sort((a,b)=> b.sets-a.sets);
  const total = entries.reduce((s,x)=>s+x.sets,0);
  // 그룹별로 합쳐 색 막대용 데이터 생성
  const groups = PART_GROUPS.map((g)=>({
    key:g.key, color:g.color,
    sets: entries.filter(x=>g.parts.includes(x.part)).reduce((s,x)=>s+x.sets,0),
  })).filter(g=>g.sets>0);
  return { entries, total, groups };
};

export const CARDIO = {
  // met: 운동 세기 (2024 Compendium of Physical Activities — 빠르게 걷기 4.8, 스텝밀 9.3, 시속 8km 달리기 8.5).
  // 기타는 종류를 몰라서 자전거·수영·등산의 중간쯤인 6으로 둔다. pace: 어떤 세기로 계산했는지 화면에 알려 줄 말
  treadmill: { label: "트레드밀", color: "#F7C325", met: 4.8, pace: "빠르게 걷기" },
  stairs:    { label: "천국의 계단", color: "#FF9A5C", met: 9.3, pace: "보통 속도" },
  running:   { label: "런닝머신", color: "#4FC27E", met: 8.5, pace: "가볍게 뛰기" },
  etc:       { label: "기타", color: "#BFC3CB", met: 6, pace: "보통 세기" },   // 사이클·수영·등산 등
};
// 저장된 기록의 유산소 종류가 위 목록에 없을 수도 있다(예전 데이터·백업 복원 등).
// 그때 CARDIO[없는키].color 를 읽으면 화면 전체가 죽으므로 항상 이 함수로 조회한다.
export const cardioInfo = (k)=> CARDIO[k] || CARDIO.etc;
const cardioKey = (k)=> CARDIO[k] ? k : "etc";

// 하루에 여러 종류를 할 수 있다. 첫 번째는 예전처럼 { type, min, kcal }로 두고 나머지를 more에 담는다.
// 그래서 예전 기록·백업을 고칠 필요가 없고, 아직 업데이트 안 된 기기에서 열어도 첫 번째는 그대로 보인다.
export const cardioItems = (c)=> !c ? [] : [c, ...(Array.isArray(c.more) ? c.more : [])].map(({ more:_, ...one })=>one);
const packCardio = (list)=> !list.length ? null : list.length===1 ? { ...list[0] } : { ...list[0], more:list.slice(1) };
export const cardioMin = (c)=> cardioItems(c).reduce((s,x)=>s+num(x.min), 0);

// 유산소를 한 날인지 / 일주일 목표 횟수(기본 3번, 통계 탭 유산소에서 바꾼다). 두 종류를 해도 하루면 한 번으로 센다.
export const didCardio = (e)=> !!e && cardioItems(e.cardio).some((c)=> num(c.min)>0 || num(c.kcal)>0);
export const CARDIO_GOAL = 3;
export const cardioGoalOf = (data)=> num(data.weekGoals && data.weekGoals.cardio) || CARDIO_GOAL;

// 칼로리를 안 적은 유산소 — 몸무게와 시간으로 계산한다. 쉬고 있어도 쓰는 1 MET는 유지 칼로리에 이미 들어 있어서 뺀다.
export const estCardioKcal = (c, weight)=> c ? Math.round((cardioInfo(c.type).met - 1) * (num(weight) || 70) * num(c.min) / 60) : 0;
// 유산소로 태운 칼로리 — 적은 값이 있으면 그대로, 비었으면 계산값. cardioKcal은 그날 한 걸 모두 더한다.
export const cardioOneKcal = (c, weight)=> num(c.kcal)>0 ? num(c.kcal) : estCardioKcal(c, weight);
export const cardioKcal = (c, weight)=> cardioItems(c).reduce((s,x)=>s+cardioOneKcal(x, weight), 0);

// 같은 종류의 지난번 기록. 그날보다 앞선 것 중 가장 최근, 없으면(지난날을 채우는 중) 그 뒤에서 가장 가까운 날
export const lastCardio = (schedule, type, dateKey)=>{
  const of = (k)=> cardioItems(schedule[k] && schedule[k].cardio).find((c)=> num(c.min)>0 && cardioKey(c.type)===cardioKey(type));
  const keys = Object.keys(schedule || {}).filter((k)=> k!==dateKey && k<=todayKey() && of(k)).sort();
  const k = keys.filter((x)=>x<dateKey).pop() || keys[0], c = k && of(k);
  return c ? { date:k, min:num(c.min), kcal:num(c.kcal) } : null;
};
const cardioAt = (last, min)=> last && last.kcal>0 ? Math.min(5000, Math.round(last.kcal / last.min * num(min))) : 0;
// 지금 칼로리가 지난번 기록에서 나온 값인지. 직접 적은 숫자면 시간을 바꿔도 건드리지 않는다.
const fromLast = (v, last)=> !!last && last.kcal>0 && num(v.kcal)===cardioAt(last, v.min);

// 종류를 눌렀을 때: 지난번 시간·칼로리로 채워서 더한다. 다시 누르면 그 종류만 뺀다.
export const toggleCardio = (cardio, type, schedule, dateKey)=>{
  const list = cardioItems(cardio);
  if (list.some((c)=>cardioKey(c.type)===type)) return packCardio(list.filter((c)=>cardioKey(c.type)!==type));
  const last = lastCardio(schedule, type, dateKey);
  return packCardio([...list, { type, min: last ? last.min : 20, kcal: last ? last.kcal : 0 }]);
};
export const putCardio = (cardio, i, item)=> packCardio(cardioItems(cardio).map((c, n)=> n===i ? item : c));
// 시간을 바꿨을 때: 지난번 기록으로 채운 칼로리면 시간에 맞춰 같이 바꾼다.
export const setCardioMin = (v, raw, schedule, dateKey)=>{
  const min = Math.max(0, Math.min(600, Math.round(num(raw)))), last = lastCardio(schedule, v.type, dateKey);
  return { ...v, min, kcal: fromLast(v, last) ? cardioAt(last, min) : num(v.kcal) };
};

export const WEEKDAYS = ["일","월","화","수","목","금","토"];

export const VOCAB_TYPES = [
  { k:"word",    label:"단어",  icon:"📝", color:"#7FAEFF" },
  { k:"idiom",   label:"숙어",  icon:"🔗", color:"#B9A2FF" },
  { k:"grammar", label:"문법",  icon:"📐", color:"#4FC27E" },
];

export const vocabTypeInfo = (k)=> VOCAB_TYPES.find(t=>t.k===k) || VOCAB_TYPES[0];
// 품사 — 토익 Part 5에서 품사 구분이 자주 나오므로 단어마다 표시

export const POS_LIST = [
  { k:"n",    label:"명사",   short:"n.",    color:"#7FAEFF" },
  { k:"v",    label:"동사",   short:"v.",    color:"#FF9A5C" },
  { k:"adj",  label:"형용사", short:"adj.",  color:"#4FC27E" },
  { k:"adv",  label:"부사",   short:"adv.",  color:"#B9A2FF" },
  { k:"prep", label:"전치사", short:"prep.", color:"#F7C325" },
  { k:"conj", label:"접속사", short:"conj.", color:"#FF9BB8" },
];

export const posInfo = (k)=> POS_LIST.find(p=>p.k===k) || null;
// 한 단어가 여러 품사를 가질 수 있다(예: prompt = 형용사·동사).
// pos는 "adj,v"처럼 쉼표로 이어 저장하고, 읽을 때 이 함수로 풀어 쓴다.
// 기존에 하나만 저장된 데이터도 그대로 동작한다.
export const posList = (pos)=> String(pos||"")
  .split(",").map(x=>x.trim()).filter(Boolean)
  .map(k=>posInfo(k)).filter(Boolean);
export const hasPos = (pos, k)=> String(pos||"").split(",").map(x=>x.trim()).includes(k);
export const togglePos = (pos, k)=> {
  const cur = String(pos||"").split(",").map(x=>x.trim()).filter(Boolean);
  const next = cur.includes(k) ? cur.filter(x=>x!==k) : [...cur, k];
  // POS_LIST 순서대로 정렬해 표시가 늘 일정하게
  return POS_LIST.filter(p=>next.includes(p.k)).map(p=>p.k).join(",");
};
// 여러 표기를 내부 코드로 정규화 (adj / a / 형용사 → adj)

export const MASTER_LEVEL = 4;   // 이 이상이면 외운 것으로 본다

export const isMastered = (v)=> num(v.level) >= MASTER_LEVEL;
// 몇 번 이상 틀리면 "자주 틀림"으로 자동 표시

export const OFTEN_WRONG = 3;

export const isOftenWrong = (v)=> num(v.wrong) >= OFTEN_WRONG;
// ===== 간격 반복 =====
// 숙련도가 오를수록 복습 간격을 늘린다. "오늘 볼 것"만 추려서 끝이 보이게 한다.

export const REVIEW_GAP = [1, 2, 4, 7, 14, 30];   // level 0~5 → 며칠 뒤 다시

export const daysSince = (dateStr) => dateStr
  ? Math.max(0, Math.floor((Date.now() - new Date(dateStr+"T00:00:00").getTime())/86400000))
  : null;
// 이 단어를 오늘 봐야 하나?

export const isDueToday = (v) => {
  if (isMastered(v) && num(v.level) >= 5) {
    const d = daysSince(v.lastReview);
    return d == null || d >= REVIEW_GAP[5];   // 다 외운 것도 한 달에 한 번은 확인
  }
  const d = daysSince(v.lastReview);
  if (d == null) return true;                 // 한 번도 안 본 새 단어
  return d >= REVIEW_GAP[Math.min(5, num(v.level))];
};
// 며칠 뒤에 다시 나오는지 (안내용)

export const dueList = (vocab, limit) => {
  const due = (vocab||[]).filter(isDueToday)
    .sort((a,b)=> reviewScore(b) - reviewScore(a));
  return limit > 0 ? due.slice(0, limit) : due;
};

// 발음 듣기 — 브라우저 내장 음성합성이라 API·비용이 필요 없다.
// 다만 그냥 speak()만 부르면 잘 안 들리는 경우가 많아 세 가지를 보정한다.
//  ① 음성 목록(getVoices)이 비동기로 채워져서, 앱을 켜자마자 부르면 목록이 비어 기본 음성(한국어)으로 읽어버린다
//  ② lang만 지정하면 브라우저가 무시하는 경우가 있어 영어 음성 객체를 직접 골라 넣는다
//  ③ iOS는 speak() 직후 paused 상태로 시작하는 버그가 있어 resume()으로 깨워야 한다
let _voices = [];
const loadVoices = () => { try { const v = window.speechSynthesis.getVoices() || []; if (v.length) _voices = v; } catch(e) { /* 무시 */ } };
if (typeof window !== "undefined" && window.speechSynthesis) {
  loadVoices();
  window.speechSynthesis.addEventListener?.("voiceschanged", loadVoices);
}


// ================= 강조 표기 =================
// 문법은 "어디가 핵심인지"가 절반이다. 그래서 본문 안에 표시를 남길 수 있게 했다.
//   *텍스트*  → 강조색 + 굵게
//   _텍스트_  → 밑줄
//   !텍스트!  → 주의(빨강)
// 마크다운을 그대로 쓰지 않고 한 글자 기호만 쓴 이유: 폰에서 치기 쉽고,
// 문법 노트에 흔한 +, (), ~, / 와 겹치지 않기 때문이다.
// 실제 입력은 기호를 직접 치는 대신 글자를 선택하고 버튼을 누르면 감싸진다.

const MARK_RE = /(\*[^*\n]+\*|_[^_\n]+_|![^!\n]+!)/g;

// 표시 기호를 걷어낸 순수 텍스트. 퀴즈 보기·검색·읽어주기처럼
// 서식이 의미 없는 곳에서 기호가 그대로 노출되면 안 되므로 반드시 거쳐야 한다.
export function stripMarkup(str) {
  return String(str || "").replace(MARK_RE, (m) => m.slice(1, -1));
}

export function hasMarkup(str) {
  MARK_RE.lastIndex = 0;
  return MARK_RE.test(String(str || ""));
}

// 표기를 실제 스타일로 바꿔 그린다
export function Marked({ text, color }) {
  const t = String(text || "");
  if (!t) return null;
  const acc = color || STUDY_ACCENT;
  const parts = t.split(MARK_RE).filter((x) => x !== "" && x != null);
  return (
    <>
      {parts.map((seg, i) => {
        if (/^\*[^*\n]+\*$/.test(seg))
          return <b key={i} style={{ color:acc, fontWeight:700 }}>{seg.slice(1,-1)}</b>;
        if (/^_[^_\n]+_$/.test(seg))
          return <u key={i} style={{ textDecorationColor:acc, textUnderlineOffset:3,
            textDecorationThickness:2 }}>{seg.slice(1,-1)}</u>;
        if (/^![^!\n]+!$/.test(seg))
          return <b key={i} style={{ color:C.danger, fontWeight:700 }}>{seg.slice(1,-1)}</b>;
        return <span key={i}>{seg}</span>;
      })}
    </>
  );
}

// 선택 영역을 기호로 감싼다. 선택이 없으면 커서 자리에 기호만 넣고 그 사이로 커서를 옮긴다.
export function wrapSelection(el, mark) {
  if (!el) return null;
  const v = el.value || "";
  const a = el.selectionStart ?? v.length;
  const b = el.selectionEnd ?? v.length;
  const picked = v.slice(a, b);
  // 이미 같은 기호로 감싸져 있으면 해제 (토글)
  if (picked.length >= 2 && picked[0] === mark && picked[picked.length-1] === mark) {
    const inner = picked.slice(1, -1);
    return { value: v.slice(0,a) + inner + v.slice(b), start: a, end: a + inner.length };
  }
  const body = picked || "";
  return {
    value: v.slice(0,a) + mark + body + mark + v.slice(b),
    start: a + 1,
    end: a + 1 + body.length,
  };
}


// "2형식 동사(be,become,seem,remain,stay,appear)" 처럼
// 제목 끝 괄호에 목록을 함께 적는 입력 습관을 살려, 제목과 목록을 분리해 보여준다.
// 다만 "허(락)기(대)장(려)" 같은 암기용 표기까지 쪼개면 안 되므로
// "끝에 붙은 괄호 하나 + 안에 구분자로 나뉜 항목 2개 이상"일 때만 분리한다.
export function splitTermList(term) {
  const t = String(term || "").trim();
  const m = t.match(/^([^()]+)\(([^()]+)\)$/);
  if (!m) return { head: t, items: [] };
  const items = m[2].split(/[,/·]/).map(x => x.trim()).filter(Boolean);
  if (items.length < 2) return { head: t, items: [] };
  return { head: m[1].trim(), items };
}


// ================= 순서대로 읽어주기 =================
// 화면을 안 보고 듣기만 하려면 "영어 → 한글 뜻 → 다음 단어"로 이어서 재생돼야 한다.
// speakWord는 한 번에 하나만 읽고 끝을 알려주지 않아서, 끝나는 시점을 받아 다음으로
// 넘기는 재생기를 따로 뒀다.
//
// 언어를 항목마다 지정하는 게 핵심이다. 한글 뜻을 영어 음성으로 읽히면 못 알아들으므로
// 영어는 en-US, 뜻은 ko-KR 음성을 각각 골라 쓴다.

export function makeSpeaker() {
  let stopped = false;
  let timer = null;
  let wake = null;   // 대기 중인 promise를 깨우는 함수

  // 항목 사이 간격을 기다리는 도중에 멈추면, 타이머만 지워서는 대기가 영영 안 풀린다.
  // 재생 루프가 그 자리에 매달려 끝나지 않으므로 대기도 함께 깨워 줘야 한다.
  const clear = () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (wake) { const w = wake; wake = null; w(); }
  };

  const say = (text, lang, rate) => new Promise((resolve) => {
    const synth = window.speechSynthesis;
    const str = String(text || "").trim();
    if (!synth || !str) { resolve(); return; }
    let done = false;
    const finish = () => { if (!done) { done = true; resolve(); } };
    try {
      const u = new SpeechSynthesisUtterance(str);
      u.lang = lang; u.rate = rate;
      const v = pickVoice(lang);
      if (v) u.voice = v;
      u.onend = finish;
      u.onerror = finish;
      synth.speak(u);
      setTimeout(()=>{ try { if (synth.paused) synth.resume(); } catch(e) { /* 무시 */ } }, 60);
      // 안전장치: onend가 안 오는 브라우저가 있어 글자 수 기준으로 최대 대기시간을 둔다.
      // 이게 없으면 재생이 한 항목에서 영영 멈춰버린다.
      setTimeout(finish, Math.min(20000, 1800 + str.length * 130 / Math.max(0.5, rate)));
    } catch(e) { finish(); }
  });

  const wait = (ms) => new Promise((r)=>{
    wake = r;
    timer = setTimeout(()=>{ wake = null; timer = null; r(); }, ms);
  });

  return {
    // steps: [{ text, lang }] — 한 항목이 여러 단계(단어→뜻)로 이뤄진다
    async play(steps, { rate = 0.95, gap = 350 } = {}) {
      for (const st of steps) {
        if (stopped) return false;
        await say(st.text, st.lang || "en-US", rate);
        if (stopped) return false;
        await wait(gap);
      }
      return !stopped;
    },
    stop() {
      stopped = true;
      clear();
      try { window.speechSynthesis.cancel(); } catch(e) { /* 무시 */ }
    },
    get dead() { return stopped; },
  };
}

// 언어에 맞는 음성 고르기 (speakWord와 같은 규칙)
function pickVoice(lang) {
  loadVoicesPublic();
  const want = String(lang || "en-US").slice(0,2).toLowerCase();
  return _voices.find(v=>v.lang && v.lang.toLowerCase().replace("_","-") === String(lang).toLowerCase())
    || _voices.find(v=>v.lang && v.lang.toLowerCase().replace("_","-").startsWith(want))
    || null;
}
function loadVoicesPublic() {
  try { const v = window.speechSynthesis.getVoices() || []; if (v.length) _voices = v; } catch(e) { /* 무시 */ }
}

// 한국어 음성이 아예 없는 기기도 있어서, 뜻 읽어주기를 켤지 판단할 때 쓴다
export const hasKoreanVoice = () => { loadVoicesPublic(); return _voices.some(v=>/^ko/i.test(v.lang||"")); };

export const speechReady = () => {
  try { return !!(window.speechSynthesis && window.SpeechSynthesisUtterance); } catch(e) { return false; }
};

// iOS는 "사용자가 누른 직후"에만 첫 소리를 허용한다.
// 퀴즈 시작 버튼처럼 확실한 터치 시점에 무음으로 한 번 깨워두면 이후 자동 재생이 막히지 않는다.
export const primeSpeech = () => {
  try {
    const s = window.speechSynthesis; if (!s) return;
    const u = new SpeechSynthesisUtterance(" ");
    u.volume = 0; s.speak(u);
  } catch(e) { /* 지원 안 하는 브라우저는 그냥 넘어간다 */ }
};

export const speakWord = (text, lang="en-US") => {
  try {
    const s = window.speechSynthesis;
    if (!s) return false;
    const str = String(text||"").trim();
    if (!str) return false;
    s.cancel();
    const u = new SpeechSynthesisUtterance(str);
    u.lang = lang; u.rate = 0.9;
    loadVoices();   // 음성 목록은 늦게 채워지기도 하고 중간에 바뀌기도 해서 매번 갱신
    const want = lang.slice(0,2).toLowerCase();
    const pick = _voices.find(v=>v.lang && v.lang.toLowerCase().replace("_","-") === lang.toLowerCase())
      || _voices.find(v=>v.lang && v.lang.toLowerCase().replace("_","-").startsWith(want));
    if (pick) u.voice = pick;
    s.speak(u);
    setTimeout(()=>{ try { if (s.paused) s.resume(); } catch(e) { /* 무시 */ } }, 60);
    return true;
  } catch(e) { return false; }
};

// 복습 우선순위: 숙련도 낮을수록, 마지막 복습이 오래됐을수록 먼저

export const reviewScore = (v) => {
  const lvl = num(v.level);
  const days = v.lastReview ? Math.max(0, Math.floor((Date.now()-new Date(v.lastReview+"T00:00:00").getTime())/86400000)) : 999;
  return (5-lvl)*10 + Math.min(days, 60);
};

export const STUDY_ACCENT = "#7FAEFF";

export const SLEEP_ACCENT = "#6FB9F2";

export const MOODS = [
  { v:1, emoji:"😞", label:"별로", color:"#FF7B72" },
  { v:2, emoji:"😐", label:"그냥", color:"#FF9A5C" },
  { v:3, emoji:"🙂", label:"괜찮음", color:"#F7C325" },
  { v:4, emoji:"😊", label:"좋음", color:"#6FB9F2" },
  { v:5, emoji:"🤩", label:"최고", color:"#4FC27E" },
];



// ================= 유틸 =================

export const pad = (n) => String(n).padStart(2, "0");

export const keyOf = (y,m,d) => `${y}-${pad(m+1)}-${pad(d)}`;

export const todayKey = () => { const t = new Date(); return keyOf(t.getFullYear(), t.getMonth(), t.getDate()); };
// 화면이 붙잡고 있는 "오늘"을 날짜가 바뀔 때 새 날짜로 옮긴다. 켜 둔 채 자정이 지나면 App이 다시 그려 주고,
// 그때 fn(새 날짜, 옛 날짜)가 한 번 불린다
export function useDayChange(fn) {
  const day = todayKey(), last = useRef(day);
  useEffect(() => { if (last.current !== day) { const old = last.current; last.current = day; fn(day, old); } }, [day]);
}

export const uid = () => Math.random().toString(36).slice(2, 9);
// 음식 항목들 중 liquidMl(수분량)을 합산해 "잔"(250ml) 단위로 환산. 술은 liquidMl 자체가 없어서 자동 제외됨.

export const extraWater = (items) => {
  const ml = (items||[]).reduce((s,it)=> s + num(it.liquidMl), 0);
  return Math.round((ml/250)*10)/10;
};

// 기록한 음식의 양을 바꾼다. 마실 것이면 물도 늘거나 준 만큼 같이 맞춘다. → { foods, water }
export const changeFoodAmount = (day, id, next) => {
  const old = (day.foods||[]).find((f)=>f.id===id), water = num(day.water);
  const diff = old ? extraWater([next]) - extraWater([old]) : 0;
  return { foods:(day.foods||[]).map((f)=> f.id===id ? { ...f, ...next } : f), water: Math.max(0, Math.round((water + diff)*100)/100) };
};

export const tint = (hex,a) => { const n=parseInt(hex.slice(1),16); return `rgba(${(n>>16)&255},${(n>>8)&255},${n&255},${a})`; };

export const num = (v) => { const n = parseFloat(v); return isNaN(n) ? 0 : n; };
// 화면에 숫자를 찍을 때 쓰는 반올림. 0.1+0.2=0.30000000000000004 같은 부동소수점 잔재를 없앤다.

export const show1 = (v) => { const n = Math.round(num(v)*10)/10; return Number.isInteger(n) ? String(n) : n.toFixed(1); };

export const extractJSON = (raw) => {
  let s = String(raw).replace(/```json|```/g, "").trim();
  const a = s.indexOf("{"), b = s.lastIndexOf("}");
  if (a !== -1 && b !== -1 && b > a) s = s.slice(a, b + 1);
  return JSON.parse(s);
};

// API 원본 에러(JSON 덩어리)를 사람이 읽을 수 있는 문구로 변환. 사용량 한도 초과를 특별히 인식.

export const friendlyApiError = (rawText, fallbackMsg) => {
  if (/exceeded_limit/i.test(rawText)) {
    const m = rawText.match(/"resets_?[Aa]t"\s*:\s*(\d+)/);
    let when = "";
    if (m) { const d = new Date(parseInt(m[1], 10) * 1000); when = ` 대략 ${d.getHours()}시 ${String(d.getMinutes()).padStart(2, "0")}분쯤 다시 가능해요.`; }
    return `Claude 사용량 한도에 도달했어요.${when} 잠시 후 다시 시도해주세요.`;
  }
  return fallbackMsg;
};

export const fmtMin = (m) => { m=Math.round(m); const h=Math.floor(m/60), mm=m%60; if(!m) return "0분"; return `${h?`${h}시간`:""}${h&&mm?" ":""}${mm?`${mm}분`:""}`; };

export const dowOf = (dk) => { const [y,m,d]=dk.split("-").map(Number); return new Date(y,m-1,d).getDay(); };

export const last7 = () => [...Array(7)].map((_,i)=>{ const d=new Date(); d.setDate(d.getDate()-(6-i)); return keyOf(d.getFullYear(),d.getMonth(),d.getDate()); });
// 오늘 기준 최근 n일의 날짜키 배열 (과거→오늘 순)

export const lastNDays = (n) => [...Array(n)].map((_,i)=>{ const d=new Date(); d.setDate(d.getDate()-(n-1-i)); return keyOf(d.getFullYear(),d.getMonth(),d.getDate()); });
// 운동한 날 판정: 운동 타입(밀기/당기기 등)을 안 골라도, 부위 세트·종목·대표운동 중 하나라도 있으면 운동한 날로 본다

export const didWorkout = (e) => {
  if (!e) return false;
  if (e.type && e.type !== "rest") return true;
  if (e.partSets && Object.keys(e.partSets).some((p)=>num(e.partSets[p])>0)) return true;
  if (e.lifts && e.lifts.some((l)=>(l.sets||[]).length>0)) return true;
  if (e.mainLift && e.mainLift.name) return true;
  return false;
};
// 조건을 만족하는 날의 연속 기록: 현재 진행 중 연속(current)과 역대 최고(best)

export const emptyDay = () => ({ type:null, parts:[], cardio:null, foods:[], lifts:[], note:"", sleep:null, water:0, partSets:{}, mainLift:null, creatine:false, mood:null, diary:"", habitLog:{}, steps:0 });


// 크레아틴 전용 기능을 걷어내면서, 그동안 체크해둔 기록이 사라지지 않게
// 일반 습관 항목으로 옮긴다. 한 번만 실행되고(migratedCreatine 플래그) 원본 필드는 건드리지 않는다.
// 습관 자체가 필요 없으면 오늘 탭 습관 → 편집에서 지우면 되고, 그때 과거 기록도 같이 정리된다.
export const migrateCreatine = (d) => {
  if (!d || d.migratedCreatine) return d;
  const days = Object.keys(d.schedule || {}).filter((k) => d.schedule[k] && d.schedule[k].creatine);
  if (!days.length) return { ...d, migratedCreatine: true };   // 복용 기록이 없으면 습관도 만들지 않는다

  const habits = d.habits || [];
  let habit = habits.find((h) => h && h.name === "크레아틴");
  const nextHabits = habit ? habits : [...habits, (habit = { id: uid(), name: "크레아틴", emoji: "💊" })];

  const schedule = { ...d.schedule };
  days.forEach((k) => {
    const e = schedule[k];
    const log = e.habitLog || {};
    if (log[habit.id]) return;   // 이미 옮겨둔 날은 건드리지 않는다
    schedule[k] = { ...e, habitLog: { ...log, [habit.id]: true } };
  });

  return { ...d, habits: nextHabits, schedule, migratedCreatine: true };
};

export const normalize = (d) => ({
  // 모르는 필드도 그대로 넘긴다. 캐시된 구버전 코드가 돌더라도
  // 자기가 모르는 새 데이터(계획·단어장 등)를 지워버리지 않게 하는 안전장치.
  ...d,
  schedule: d.schedule || {},
  profile: { height:"", age:"", sex:"", activity:1.375, surplus:0, goalWeight:"", goalFat:"", apiKey:"", macroGoal:"lean", ...(d.profile||{}) },
  measurements: d.measurements || [],
  study: d.study || [],
  scores: d.scores || [],
  exams: d.exams || [],
  favorites: d.favorites || [],
  studyGoals: d.studyGoals || {},
  customFoods: d.customFoods || [],
  routines: d.routines || [],
  habits: d.habits || [],
  updatedAt: d.updatedAt || 0,
  lastBackupAt: d.lastBackupAt || 0,
  plans: d.plans || {},   // { "YYYY-MM-DD": [{id,title,start,end,alarm,note,done,cat,allDay}] }
  vocab: d.vocab || [],   // 단어장: [{id,type,term,meaning,note,tag,level,lastReview,reviewCount,created}]
  targetScore: d.targetScore || {},  // { "토익": 800 }
  weekGoals: d.weekGoals || {},      // { workouts: 4, sets: 80, cardio: 3 }
  mealSets: d.mealSets || [],        // 식단 세트: [{id,name,icon,items:[{name,protein,...}]}]
  vocabGoal: d.vocabGoal || 20,      // 하루 복습 목표 개수
  shelf: { list: (d.shelf && d.shelf.list) || [], done: (d.shelf && d.shelf.done) || {} },   // 공부 책장: list 직접 꽂은 과목, done { 과목: { at, result } } 다 본 책
  results: Array.isArray(d.results) ? d.results : [],      // 실제 시험 결과 { id, name, date, pass:"합격"|"불합격"|"", score, note, examId }
  resultSkip: Array.isArray(d.resultSkip) ? d.resultSkip : [],   // 결과를 안 적겠다고 한 지난 시험 id
  showToeic: d.showToeic === true,   // 토익·단어장을 화면에 보일지. 쉬는 동안엔 숨기기만 하고 기록은 그대로 둔다
  migratedCreatine: !!d.migratedCreatine,   // 크레아틴 → 습관 이관 완료 여부 (1회성)
  todayLayout: d.todayLayout || null,   // 오늘 탭 카드 순서·숨김 (사용자가 정한 값)
  barcodes: d.barcodes || {},        // 내 바코드 사전: { "8801234567890": {name,protein,carbs,sugar,fat,kcal,liquidMl,count,lastUsed} }
  foodPrefs: d.foodPrefs || {},      // 음식 탭 설정: { expandAll:bool, drain:{ 음식키:"raw"|"drained" } }
  busyWeeks: d.busyWeeks || [],      // 바쁜 주간: [{id,start,end,reason,sessions,kcalCut,zeroSurplus}]
});

export const NUTRI_PROMPT = `아래는 사용자가 먹은 음식/보충제(프로틴 쉐이크 등) 설명이야.
각 항목의 단백질(g)과 칼로리(kcal)를 한국 일반 식품 기준으로 대략 추정해줘.
반드시 순수 JSON만 출력하고, 마크다운·코드블록·설명은 절대 넣지 마.
형식: {"items":[{"name":"항목명","protein":숫자,"carbs":숫자,"sugar":숫자,"fat":숫자,"kcal":숫자}]}
규칙: protein/carbs/sugar/fat 단위는 g, 모두 정수. sugar(당류)는 carbs(총 탄수화물)에 포함되므로 carbs보다 클 수 없음. 항목은 말한 단위/개수대로 분리, 양이 없으면 1인분 기준.
중요: 브랜드·프랜차이즈·특정 제품명(예: 교촌 허니콤보, 맘스터치 싸이버거, 스타벅스 라떼)이면 web_search로 공식/실제 영양정보를 먼저 찾아 반영해. 검색해도 없으면 그때만 추정. 검색 후에도 최종 답변은 JSON만 출력.
설명:
`;

// 공식 유지 칼로리 (Mifflin-St Jeor × 활동량)
export const formulaTDEE = (profile, weight) => {
  const h = num(profile.height), a = num(profile.age);
  if (!weight || !h || !a || !profile.sex) return null;
  const bmr = 10*weight + 6.25*h - 5*a + (profile.sex === "m" ? 5 : -161);
  return Math.round(bmr * (profile.activity || 1.375));
};
// 앱 전체가 쓰는 유지 칼로리 = 공식 + 실측 보정값(몸 탭에서 '실측값 반영'을 누르면 생긴다)
export const computeTDEE = (profile, weight) => {
  const f = formulaTDEE(profile, weight);
  return f == null ? null : Math.round(f + num(profile.tdeeAdjust));
};

// 독립 배포 버전: Claude.ai 아티팩트 안에서만 되던 "키 없이 호출"이 아니라,
// 사용자 본인의 Anthropic API 키로 브라우저에서 직접 호출한다 (bring-your-own-key 방식).
// 몸 탭 > API 키 설정에 키를 넣어야 이 함수가 동작함.
export async function callClaudeAPI(apiKey, prompt, opts = {}) {
  if (!apiKey || !apiKey.trim()) {
    throw new Error("API 키가 설정되지 않았어요. 몸 탭 > API 키 설정에서 Anthropic API 키를 입력해주세요.");
  }
  const res = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": apiKey.trim(),
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: opts.maxTokens || 1000,
      messages: [{ role: "user", content: prompt }],
      // 단어 뜻 채우기처럼 검색이 필요 없는 작업은 도구를 빼서 더 빠르게
      ...(opts.noTools ? {} : { tools: [{ type: "web_search_20250305", name: "web_search" }] }),
    }),
  });
  const rawText = await res.text();
  let data = null; try { data = JSON.parse(rawText); } catch(e) {}
  if (!res.ok || (data && data.error) || /exceeded_limit/i.test(rawText)) {
    throw new Error(friendlyApiError(rawText, data?.error?.message || `요청 실패 (${res.status})`));
  }
  return (data?.content||[]).map((i)=>i.type==="text"?i.text:"").join("");
}

// 목표 칼로리 기준 탄수 적정량 + 당류 상한(자유당 10% 에너지)
// 걸음수 → 소모 칼로리. 체중 1kg·1걸음당 약 0.00057kcal (70kg 기준 1만보 ≈ 400kcal)

export const stepsToKcal = (steps, weight) => {
  const st = num(steps), w = num(weight) || 70;
  if (st <= 0) return 0;
  return Math.round(st * w * 0.00057);
};
// 하루 총 소모(유산소 + 걸음수)

export const burnedKcal = (entry, weight) => {
  if (!entry) return 0;
  return cardioKcal(entry.cardio, weight) + stepsToKcal(entry.steps, weight);
};

// 목표별 권장 탄단지 비율 (칼로리 기준 %)

// 목표별 권장치 — 단백질·지방은 체중 1kg당 g, 칼로리는 유지 칼로리 대비 잉여/적자(kcal),
// 체중 변화는 주당 체중 대비 %. 탄수화물은 남는 칼로리로 채운다.
// (단백질은 체중 1kg당 1.6g 근처에서 근성장 효과가 대부분 나오고 2.2g 위로는 거의 차이가 없다는 메타분석 기준.
//  감량기엔 근손실을 막으려고 범위 위쪽을 쓴다. 지방은 총열량 20% 이상)
// carb/protein/fat(%)는 체중·유지 칼로리를 아직 모를 때만 쓰는 예비 비율이다.
export const MACRO_GOALS = {
  lean:   { key:"lean",   label:"린매스업", desc:"근육 위주로 천천히", color:"#4FC27E",
            proteinKg:[1.6, 2.0], fatKg:0.9, surplus:[150, 300],  surplusDefault:200,  rate:{ lo:0.10, hi:0.30 },
            carb:45, protein:30, fat:25 },
  bulk:   { key:"bulk",   label:"벌크업",   desc:"체중부터 늘리기",    color:"#FF9A5C",
            proteinKg:[1.6, 2.0], fatKg:1.0, surplus:[300, 500],  surplusDefault:400,  rate:{ lo:0.30, hi:0.70 },
            carb:50, protein:25, fat:25 },
  recomp: { key:"recomp", label:"리컴프",   desc:"체중 그대로, 지방만", color:"#B9A2FF",
            proteinKg:[1.6, 2.2], fatKg:0.9, surplus:[-100, 100], surplusDefault:0,    rate:{ lo:-0.15, hi:0.15 },
            carb:40, protein:35, fat:25 },
  cut:    { key:"cut",    label:"다이어트", desc:"체지방 빼기",        color:"#6FB9F2",
            proteinKg:[1.6, 2.2], fatKg:0.7, surplus:[-600, -300], surplusDefault:-400, rate:{ lo:-1.00, hi:-0.40 },
            carb:35, protein:40, fat:25 },
};
export const goalOf = (key) => MACRO_GOALS[key] || MACRO_GOALS.lean;

// 단백질 범위 (g/kg) — 목표별 기본값. 근성장 이득은 대략 1.6g/kg에서 평평해지고(Morton 2018),
// 하한은 모든 목표 1.6. 적자·유지 칼로리인 리컴프·다이어트는 근손실 대비로 상한만 2.2까지 둔다.
export const proteinRangeKg = (profile) => goalOf(profile && profile.macroGoal).proteinKg;

// 목표·체중·유지 칼로리로 하루 목표를 g 단위로 낸다. 탄단지 비율(%)도 여기서 나온 값을 쓴다.
//   단백질: 체중 × 목표 g/kg (범위 가운데값)
//   지방:   체중 × 목표 g/kg, 단 총열량의 20%보다 적지 않게
//   탄수:   남은 칼로리
//   당류:   총열량의 10% 이하 (상한)
export const goalPlan = (goalKey, tdee, surplus, weight, pKg) => {
  const g = goalOf(goalKey);
  const pk = pKg || g.proteinKg;
  const w = num(weight);
  if (!tdee || !w) return null;
  const kcal = Math.round(tdee + num(surplus));
  const proteinLow = Math.round(w * pk[0]), proteinHigh = Math.round(w * pk[1]);
  const protein = Math.round((proteinLow + proteinHigh) / 2);
  const fat = Math.round(Math.max(w * g.fatKg, kcal * 0.20 / 9));
  const carb = Math.max(0, Math.round((kcal - protein * 4 - fat * 9) / 4));
  const sugar = Math.round(kcal * 0.10 / 4);
  const tot = protein * 4 + fat * 9 + carb * 4 || 1;
  const pct = { protein: Math.round(protein * 4 / tot * 100), fat: Math.round(fat * 9 / tot * 100) };
  pct.carb = 100 - pct.protein - pct.fat;
  return { goal: g, kcal, protein, proteinLow, proteinHigh, fat, carb, sugar, pct,
           weekLo: Math.round(w * g.rate.lo) / 100, weekHi: Math.round(w * g.rate.hi) / 100 };
};
// 토익 관련 이름인지 — 토익·단어장을 숨긴 동안 과목·점수·시험 목록에서 걸러낼 때 쓴다.
export const isToeicName = (s) => /토익|toeic/i.test(String(s || ""));

// 공부를 쉬는 중인지 — 최근 14일 동안 공부 기록도, 단어 복습도 없으면 쉬는 중으로 본다.
// 쉬는 동안엔 오늘·통계 탭에서 공부 칸을 숨겨 화면을 가볍게 한다(공부 탭은 그대로).
export const isStudying = (data, days = 14) => {
  const since = new Date(); since.setDate(since.getDate() - days);
  const sk = keyOf(since.getFullYear(), since.getMonth(), since.getDate());
  if ((data.study || []).some((x) => x.date >= sk && num(x.minutes) > 0)) return true;
  return !!data.showToeic && (data.vocab || []).some((v) => v.lastReview && v.lastReview >= sk);
};

// 인바디(체성분) 측정 권장 주기 — 2주. 2~3주 간격이어도 계산은 다 되게 만든다.
export const MEASURE_INTERVAL = 14;
const _dayDiff = (a, b) => Math.round((new Date(b+"T00:00:00") - new Date(a+"T00:00:00")) / 86400000);

// 실측 유지 칼로리 — 두 번의 측정 사이에 먹은 양과 체중 변화로 거꾸로 계산한다.
//   실제 소모 = 하루 평균 섭취 − (체중 변화 × 7700 ÷ 일수)
// 공식(키·나이·활동량)은 사람마다 ±10~15% 틀릴 수 있어서, 기록이 쌓이면 이 값이 더 정확하다.
// 조건: 측정 간격 14~56일, 그 사이 식단 기록이 7일 이상이면서 전체의 60% 이상.
export function adaptiveTDEE(data, formula) {
  const ms = [...(data.measurements || [])].filter((m) => num(m.weight) > 0).sort((a, b) => a.date.localeCompare(b.date));
  if (ms.length < 2) return { need: "measure", count: ms.length };
  const end = ms[ms.length - 1];
  const cands = ms.slice(0, -1).filter((m) => { const d = _dayDiff(m.date, end.date); return d >= 14 && d <= 56; });
  if (!cands.length) return { need: "span", days: _dayDiff(ms[ms.length - 2].date, end.date) };
  const start = cands[0];
  const span = _dayDiff(start.date, end.date);
  const w = num(end.weight);
  let logged = 0, inSum = 0, outSum = 0, busyDays = 0;
  for (let i = 0; i < span; i++) {
    const d = new Date(start.date + "T00:00:00"); d.setDate(d.getDate() + i);
    const dk = keyOf(d.getFullYear(), d.getMonth(), d.getDate());
    if ((data.busyWeeks || []).some((p) => dk >= p.start && dk <= p.end)) busyDays++;
    const e = (data.schedule || {})[dk];
    if (!e || !(e.foods && e.foods.length)) continue;
    logged++;
    inSum += e.foods.reduce((s, f) => s + num(f.kcal), 0);
    outSum += burnedKcal(e, w);
  }
  const needLogged = Math.max(7, Math.ceil(span * 0.6));
  if (logged < needLogged) return { need: "food", logged, needLogged, span, start, end };
  const avgIn = inSum / logged, avgOut = outSum / logged;
  const dW = num(end.weight) - num(start.weight);
  const real = Math.round(avgIn - dW * 7700 / span);
  const formulaTotal = formula != null ? Math.round(formula + avgOut) : null;
  const diff = formulaTotal != null ? real - formulaTotal : null;
  return { ok: true, real, formulaTotal, diff, span, logged, start, end, dW: Math.round(dW * 10) / 10,
           avgIn: Math.round(avgIn), avgOut: Math.round(avgOut), busyDays };
}

// ===== 바쁜 주간 =====
// 시험·과제 등으로 운동을 주 2~3회로 줄이는 기간. 면제가 아니라 '기준을 낮추는' 기간이다.
//  - 기간은 월요일~일요일 단위(1주 또는 2주)로 맞춘다. 주간 연속 기록과 경계가 어긋나지 않게.
//  - 한 번에 최대 2주, 한 학기(3~8월 / 9~2월)에 합계 4주까지.
//  - 끝난 다음 7일은 '복귀 주간'.
// 저장: data.busyWeeks = [{ id, start, end, reason, sessions, kcalCut, zeroSurplus }]
export const BUSY_MAX_WEEKS = 2;
export const BUSY_TERM_WEEKS = 4;
const _kd = (k) => new Date(k + "T00:00:00");
const _dk = (d) => keyOf(d.getFullYear(), d.getMonth(), d.getDate());
export const addDaysKey = (k, n) => { const d = _kd(k); d.setDate(d.getDate() + n); return _dk(d); };
export const mondayOf = (k) => { const d = _kd(k); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return _dk(d); };
// 학기 구분: 3~8월 = 1학기(+여름), 9~2월 = 2학기(+겨울)
export const termOf = (k) => { const [y, m] = k.split("-").map(Number); return m >= 3 && m <= 8 ? `${y}-1` : m >= 9 ? `${y}-2` : `${y - 1}-2`; };
export const busyWeeksOf = (p) => Math.max(1, Math.ceil((_dayDiff(p.start, p.end) + 1) / 7));
export const RECOVERY_DAYS = 7;

export function busyStatus(data, k = todayKey()) {
  const list = [...(data.busyWeeks || [])].filter((p) => p.start && p.end).sort((a, b) => a.start.localeCompare(b.start));
  const active = list.find((p) => k >= p.start && k <= p.end) || null;
  const upcoming = !active ? (list.find((p) => p.start > k) || null) : null;
  const recovery = !active ? ([...list].reverse().find((p) => k > p.end && k <= addDaysKey(p.end, RECOVERY_DAYS)) || null) : null;
  const term = termOf(k);
  const usedWeeks = list.filter((p) => termOf(p.start) === term).reduce((a, p) => a + busyWeeksOf(p), 0);
  return { active, upcoming, recovery, list, usedWeeks, leftWeeks: Math.max(0, BUSY_TERM_WEEKS - usedWeeks),
           daysLeft: active ? _dayDiff(k, active.end) + 1 : null };
}
export const busyPeriodOn = (data, k) => (data.busyWeeks || []).find((p) => k >= p.start && k <= p.end) || null;

// 평소 주당 운동 횟수 — 최근 8주(이번 주 제외) 중 바쁜/복귀 주간이 아니고 운동이 1회 이상 있던 주의 평균.
// 기록이 2주 미만이면 주간 목표, 그것도 없으면 4회로 본다.
export function normalSessions(data) {
  const thisMon = mondayOf(todayKey());
  const per = [];
  for (let w = 1; w <= 8; w++) {
    const mon = addDaysKey(thisMon, -7 * w), mid = addDaysKey(mon, 3);
    const inBusy = (data.busyWeeks || []).some((p) => mid >= p.start && mid <= addDaysKey(p.end, RECOVERY_DAYS));
    if (inBusy) continue;
    let c = 0; for (let i = 0; i < 7; i++) if (didWorkout((data.schedule || {})[addDaysKey(mon, i)])) c++;
    if (c > 0) per.push(c);
  }
  if (per.length >= 2) return { n: Math.round(per.reduce((a, b) => a + b, 0) / per.length * 10) / 10, from: "log", weeks: per.length };
  return { n: num(data.weekGoals && data.weekGoals.workouts) || 4, from: num(data.weekGoals && data.weekGoals.workouts) ? "goal" : "default" };
}

// 웨이트 1회(약 1시간)가 쉬는 것보다 더 쓰는 열량 ≈ 체중 × 3.5kcal
//   (웨이트 평균 약 4.5 MET − 휴식 1 MET = 3.5 MET × 1시간. 세트 사이 휴식이 길어서 생각보다 작다)
// 줄인 횟수만큼 주간 소모가 줄고, 그걸 7일로 나눈 만큼 하루 유지 칼로리를 낮춘다.
// 걸음 수·유산소는 기록하면 따로 더해지므로 여기선 웨이트만 본다.
export const sessionKcal = (weight) => Math.round((num(weight) || 70) * 3.5);
export const busyKcalCut = (normal, sessions, weight) =>
  Math.max(0, Math.round((num(normal) - num(sessions)) * sessionKcal(weight) / 7 / 10) * 10);

// 주간 연속 기록 — 월~일 한 주에 그 주 목표 횟수를 채우면 1주.
// 바쁜 주간은 그 기간 목표(주 2~3회), 복귀 주간은 평소의 3/4. 이번 주는 이미 채웠을 때만 센다.
export function weekGoalFor(data, mon) {
  const base = num(data.weekGoals && data.weekGoals.workouts) || 3;
  const mid = addDaysKey(mon, 3);
  const list = data.busyWeeks || [];
  const p = list.find((x) => mid >= x.start && mid <= x.end);
  if (p) return { goal: num(p.sessions) || 2, kind: "busy" };
  const r = list.find((x) => mid > x.end && mid <= addDaysKey(x.end, RECOVERY_DAYS));
  if (r) return { goal: Math.max(1, Math.ceil(base * 0.75)), kind: "recovery" };
  return { goal: base, kind: "normal" };
}
export function weekStreak(data) {
  const thisMon = mondayOf(todayKey());
  const count = (mon) => { let c = 0; for (let i = 0; i < 7; i++) if (didWorkout((data.schedule || {})[addDaysKey(mon, i)])) c++; return c; };
  const cur = { done: count(thisMon), ...weekGoalFor(data, thisMon) };
  cur.hit = cur.done >= cur.goal;
  let streak = cur.hit ? 1 : 0;
  for (let w = 1; w <= 104; w++) {
    const mon = addDaysKey(thisMon, -7 * w);
    if (count(mon) >= weekGoalFor(data, mon).goal) streak++; else break;
  }
  return { streak, cur };
}

// 바쁜 주간을 얼마나 자주 쓰는지 — 최근 8주(이번 주 포함) 기준.
export function busyUsage(data) {
  const thisMon = mondayOf(todayKey());
  let busy = 0, total = 0;
  for (let w = 0; w < 8; w++) {
    const mon = addDaysKey(thisMon, -7 * w), mid = addDaysKey(mon, 3);
    if ((data.busyWeeks || []).some((p) => mid >= p.start && mid <= p.end)) busy++;
    for (let i = 0; i < 7; i++) { const kk = addDaysKey(mon, i); if (kk <= todayKey() && didWorkout((data.schedule || {})[kk])) total++; }
  }
  const weeksElapsed = 7 + ((_kd(todayKey()).getDay() + 6) % 7 + 1) / 7;
  return { busy, avg: Math.round(total / weeksElapsed * 10) / 10 };
}

export const fmtSurplusRange = (g) => g.surplus.map((v)=> (v>0?"+":v<0?"−":"") + Math.abs(v)).join(" ~ ");

// ===== 체성분 분석 (전부 로컬 공식 — API 불필요) =====

export const rd1 = (v)=> Math.round(num(v)*10)/10;
// 측정 한 건에서 체지방량·제지방량 계산

// 하루 탄수·지방·당류 목표 (g). 목표를 넘기면 그 목표의 g/kg 기준으로 계산한다.
export const macroTargets = (tdee, surplus, weight, proteinG, goalKey, pKg) => {
  if (!tdee || !weight) return null;
  if (goalKey) {
    const p = goalPlan(goalKey, tdee, surplus, weight, pKg);
    if (p) return { carb: p.carb, sugar: p.sugar, fat: p.fat, protein: p.protein, kcal: p.kcal, pct: p.pct };
  }
  const cal = tdee + num(surplus);
  const pCal = (proteinG || weight * 2) * 4;
  const fCal = cal * 0.25;
  const cCal = Math.max(0, cal - pCal - fCal);
  return { carb: Math.round(cCal / 4), sugar: Math.round(cal * 0.10 / 4), fat: Math.round(fCal / 9) };
};

// ================= 계획 → 휴대폰 캘린더 연동 =================
// 웹앱은 스스로 예약 알림을 띄울 수 없다(Notification Triggers API는 개발 중단, Push는 서버 필요).
// 대신 휴대폰의 기본 캘린더에 일정을 넘겨서 OS가 알람을 울리게 한다.

// ===== 계획 종류 · 하루 종일 · 시험 D-day =====
// 종류가 없는 예전 계획은 "공부"로 본다 (예전 색이 STUDY_ACCENT였음)
export const PLAN_CATS = [
  { k:"study", label:"공부", icon:"📚", color:STUDY_ACCENT },
  { k:"class", label:"수업", icon:"🏫", color:"#7FAEFF" },
  { k:"exam",  label:"시험", icon:"📝", color:"#FF7B72" },
  { k:"meet",  label:"약속", icon:"🤝", color:"#F7C325" },
  { k:"due",   label:"기한", icon:"🎟️", color:"#B9A2FF" },   // 쿠폰·마감: 날짜 = 마지막 날. 체크할 때까지 오늘 탭에 매일 뜬다
  { k:"etc",   label:"기타", icon:"📌", color:"#BFC3CB" },
];
export const planCat = (p) => PLAN_CATS.find((c) => c.k === p?.cat) || PLAN_CATS[0];
export const planTimeLabel = (p) => p?.cat === "due" ? "이 날까지" : p?.allDay ? "하루 종일" : `${p?.start || ""}${p?.end ? `~${p.end}` : ""}`;
// 하루 종일 일정을 앞에, 나머지는 시작 시각 순
export const sortPlans = (list) => [...(list || [])].sort((a, b) =>
  (b.allDay ? 1 : 0) - (a.allDay ? 1 : 0) || String(a.start || "").localeCompare(String(b.start || "")));
// 오늘부터 within일 안의 시험 (가까운 순). d = 남은 날 수(0이면 오늘)
export const upcomingExams = (data, fromKey, within = 60) => {
  const out = [];
  const base = new Date(fromKey + "T00:00:00");
  for (const [kk, list] of Object.entries(data.plans || {})) {
    if (kk < fromKey) continue;
    const d = Math.round((new Date(kk + "T00:00:00") - base) / 86400000);
    if (d > within) continue;
    for (const p of list || []) if (p.cat === "exam" && !p.done) out.push({ dateKey: kk, plan: p, d });
  }
  return out.sort((a, b) => a.d - b.d || String(a.plan.start || "").localeCompare(String(b.plan.start || "")));
};
// 아직 체크 안 한 기한 항목 중 마감일이 안 지난 것 (급한 순). 오늘 탭에 매일 띄운다
export const activeDues = (data, fromKey) => {
  const out = [], base = new Date(fromKey + "T00:00:00");
  for (const [kk, list] of Object.entries(data.plans || {})) {
    if (kk < fromKey) continue;
    for (const p of list || []) if (p.cat === "due" && !p.done) out.push({ dateKey: kk, plan: p, d: Math.round((new Date(kk + "T00:00:00") - base) / 86400000) });
  }
  return out.sort((a, b) => a.d - b.d);
};
export const dDayLabel = (d) => d === 0 ? "D-DAY" : `D-${d}`;

export const planDate = (dateKey, hhmm) => {
  const [y,m,d] = dateKey.split("-").map(Number);
  const [hh,mi] = (hhmm||"09:00").split(":").map(Number);
  return new Date(y, m-1, d, hh||0, mi||0, 0, 0);
};

export function UndoToast({ state, onUndo, onClose, lift=0, wide=false }) {
  if (!state) return null;
  return (
    <div style={{ position:"fixed", bottom:`calc(${76+lift}px + env(safe-area-inset-bottom))`, left:16, right:lift||wide?16:80, zIndex:65,
      background:C.surface, border:`1px solid ${tint(C.amber,0.5)}`, borderRadius:8, padding:"11px 13px",
      display:"flex", alignItems:"center", gap:10, boxShadow:"0 6px 20px rgba(0,0,0,0.45)" }}>
      <span style={{ flex:1, minWidth:0, fontSize:13, color:C.text, fontWeight:600, overflow:"hidden",
        textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{/* 지운 게 아닐 때는 { text }로 문장을 통째로 넘긴다 */}{state.label.text || `${state.label} 삭제됨`}</span>
      <button onClick={onUndo} style={{ background:tint(C.amber,0.16), border:`1px solid ${C.amber}`, color:C.amber,
        borderRadius:6, padding:"6px 13px", fontSize:12, fontWeight:700, cursor:"pointer", flexShrink:0 }}>되돌리기</button>
      <button onClick={onClose} style={{ background:"none", border:"none", color:C.muted, fontSize:16,
        cursor:"pointer", padding:"0 2px", flexShrink:0 }}>×</button>
    </div>
  );
}

// 어느 탭에서나 자주 쓰는 기록을 바로 남기는 버튼 (오늘 날짜에 반영)

// docked: 오늘·몸 탭에서는 아래 고정 버튼 옆 + 가 대신 열어 주므로 떠 있는 버튼을 숨긴다
export function QuickAdd({ day, updateToday, weight, onGoToday, onAddVocab, open, setOpen, docked }) {
  useBackClose(()=>setOpen(false), open);   // 펼친 메뉴도 뒤로가기로 닫힌다
  const [flash, setFlash] = useState("");
  const [wordOpen, setWordOpen] = useState(false);
  const [w, setW] = useState({ term:"", meaning:"" });
  const show = (msg)=>{ setFlash(msg); setTimeout(()=>setFlash(""), 1400); };

  const water = num(day.water);
  const steps = num(day.steps);
  const actions = [
    { key:"water", icon:"drop", label:"물 한 잔", color:"#6FB9F2",
      sub:`${water}잔`, run:()=>{ updateToday({ water: water+1 }); show(`물 ${water+1}잔`); } },
    { key:"steps", icon:"steps", label:"걸음 1천 보", color:"#4FC27E",
      sub: steps>0 ? `${(steps/1000).toFixed(1)}천보` : "미기록",
      run:()=>{ const n=steps+1000; updateToday({ steps:n }); show(`${(n/1000).toFixed(1)}천보 · ≈${stepsToKcal(n,weight)}kcal`); } },
    ...(onAddVocab ? [{ key:"word", icon:"book", label:"단어 추가", color:STUDY_ACCENT,
      sub:"떠오를 때", run:()=>{ setWordOpen(true); setOpen(false); } }] : []),
    { key:"go", icon:"fork", label:docked?"먹은 것 기록":"오늘 탭에서 기록", color:C.accent,
      sub:"음식", run:()=>{ onGoToday(); setOpen(false); } },
  ];
  const saveWord = () => {
    if (!w.term.trim()) return;
    onAddVocab({ term:w.term.trim(), meaning:w.meaning.trim() });
    show(`"${w.term.trim()}"`);
    setW({ term:"", meaning:"" }); setWordOpen(false);
  };

  // 아래로 스크롤하는 동안엔 + 버튼을 숨긴다. 떠 있는 버튼이 카드 오른쪽 글자·숫자를 가리던 문제.
  // 위로 조금만 올리거나 맨 아래에 닿으면 다시 나온다.
  const [fabHidden, setFabHidden] = useState(false);
  useEffect(()=>{
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      const atBottom = window.innerHeight + y >= document.documentElement.scrollHeight - 40;
      if (atBottom || y < 80) setFabHidden(false);
      else if (y > lastY + 6) setFabHidden(true);
      else if (y < lastY - 6) setFabHidden(false);
      lastY = y;
    };
    window.addEventListener("scroll", onScroll, { passive:true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <>
      {/* 방금 기록한 내용 알림 */}
      {flash && (
        <div style={{ position:"fixed", bottom:150, left:"50%", transform:"translateX(-50%)", zIndex:70,
          background:C.surface, color:C.text, fontSize:13, fontWeight:600, padding:"9px 16px",
          borderRadius:6, border:`1px solid ${tint(C.good,0.5)}`, whiteSpace:"nowrap",
          boxShadow:"0 6px 20px rgba(0,0,0,0.45)" }}>{flash} 기록됐어요</div>
      )}

      {/* 펼친 목록 */}
      {open && (
        <>
          <div onClick={()=>setOpen(false)} style={{ position:"fixed", inset:0, zIndex:55, background:"rgba(0,0,0,0.4)" }} />
          <div style={{ position:"fixed", right:16, bottom:"calc(142px + env(safe-area-inset-bottom))", zIndex:58,
            display:"flex", flexDirection:"column", gap:8, alignItems:"flex-end" }}>
            {actions.map((a)=>(
              <button key={a.key} onClick={a.run} style={{ display:"flex", alignItems:"center", gap:12, minWidth:210, minHeight:50,
                background:C.surface, border:"none", borderRadius:8, padding:"0 16px", cursor:"pointer", color:C.text, boxShadow:"0 6px 20px rgba(0,0,0,0.35)" }}>
                <span style={{ color:a.color, lineHeight:0 }}><Icon name={a.icon} size={20} stroke={2} /></span>
                <span style={{ flex:1, textAlign:"left", fontSize:16, fontWeight:600, whiteSpace:"nowrap" }}>{a.label}</span>
                <span style={{ fontSize:13, color:C.muted }}>{a.sub}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* 단어 빠른 입력 */}
      {wordOpen && onAddVocab && (
        <SheetLayer onClose={()=>setWordOpen(false)}>
          <div onClick={(e)=>e.stopPropagation()} style={{...sheet, minHeight:"auto", maxHeight:"none",
            paddingBottom:"calc(18px + env(safe-area-inset-bottom))"}}>
            <div style={grip} />
            <div style={{ fontSize:16, fontWeight:700 }}>단어 추가</div>
            <div style={{ fontSize:12, color:C.muted, marginTop:4, marginBottom:12 }}>
              떠오를 때 바로 넣어두고, 뜻은 나중에 채워도 돼요.
            </div>
            <input value={w.term} onChange={(e)=>setW({...w, term:e.target.value})} autoFocus
              placeholder="단어 또는 숙어" style={{...inp, width:"100%", boxSizing:"border-box"}} />
            <input value={w.meaning} onChange={(e)=>setW({...w, meaning:e.target.value})}
              placeholder="뜻 (선택)" style={{...inp, width:"100%", boxSizing:"border-box", marginTop:7}} />
            <div style={{ display:"flex", gap:8, marginTop:12 }}>
              <button onClick={()=>setWordOpen(false)} style={{...ghost, flex:1}}>취소</button>
              <button onClick={saveWord} disabled={!w.term.trim()}
                style={{...primary(STUDY_ACCENT), flex:2, opacity:w.term.trim()?1:0.45}}>단어장에 넣기</button>
            </div>
          </div>
        </SheetLayer>
      )}

      {/* 버튼 */}
      {!docked && <button onClick={()=>setOpen(v=>!v)} aria-label="빠른 기록" aria-expanded={open}
        style={{ position:"fixed", right:16, bottom:"calc(78px + env(safe-area-inset-bottom))", zIndex:59,
          width:52, height:52, borderRadius:8, cursor:"pointer", border:"none", padding:0,
          background: open ? C.surface2 : C.accent, color: open ? C.text : C.ink,
          boxShadow:"0 6px 20px rgba(0,0,0,0.35)", transition:"transform .22s, opacity .22s",
          transform: (!open && fabHidden) ? "translateY(140px)" : "none",
          opacity: (!open && fabHidden) ? 0 : 1, pointerEvents: (!open && fabHidden) ? "none" : "auto",
          display:"grid", placeItems:"center" }}>
        <Icon name="plus" size={24} style={{ transform: open?"rotate(45deg)":"none", transition:"transform .22s" }} />
      </button>}
    </>
  );
}

export function SaveBadge({ status, onRetry }) {
  if (status === "idle" || status === "saved") return null;
  const map = {
    pending: { text: "저장 대기…", color: C.muted, bg: C.surface2 },
    saving:  { text: "저장 중…", color: C.amber, bg: tint(C.amber, 0.15) },
    error:   { text: "저장 실패 · 자동 재시도 중 (탭하면 즉시 재시도)", color: C.danger, bg: tint(C.danger, 0.15) },
    offline: { text: "오프라인 · 연결되면 자동 저장돼요", color: C.muted, bg: C.surface2 },
  };
  const s = map[status];
  if (!s) return null;
  return (
    <div onClick={(status==="error"||status==="offline")?onRetry:undefined} style={{
      position:"fixed", top:14, left:"50%", transform:"translateX(-50%)", zIndex:60,
      background:s.bg, color:s.color, fontSize:12, fontWeight:600, padding:"6px 14px",
      borderRadius:6, border:`1px solid ${s.color}`, cursor: (status==="error"||status==="offline")?"pointer":"default",
    }}>{s.text}</div>
  );
}

// ================= 오늘 (대시보드) =================

// 지금까지 기록한 대표운동 이름 목록 (최근에 한 순서로).
// 같은 운동을 매번 다르게 적어 종목이 흩어지는 걸 막기 위해 입력할 때 제안한다.
export const pastLifts = (schedule) => {
  const map = new Map();   // 이름 → { name, date, w, r }
  for (const kk of Object.keys(schedule||{})) {
    const ml = schedule[kk]?.mainLift;
    if (!ml || !String(ml.name||"").trim()) continue;
    const name = String(ml.name).trim();
    const cur = map.get(name);
    if (!cur || kk > cur.date) map.set(name, { name, date:kk, w:ml.w, r:ml.r });
  }
  return [...map.values()].sort((a,b)=> b.date.localeCompare(a.date));
};

export function QuickWorkoutBlock({ partSets, mainLift, onChangePartSets, onChangeMainLift, schedule }) {
  const ps = partSets || {};
  const ml = mainLift || { name:"", w:"", r:"" };
  const [editSet, setEditSet] = useState({}); // 직접입력 중인 임시 문자열
  const clearEdit = (p) => setEditSet((s)=>{ const c={...s}; delete c[p]; return c; });
  const togglePart = (p) => {
    const next = { ...ps };
    if (next[p] != null) delete next[p];
    else next[p] = 3; // 기본 3세트로 시작
    clearEdit(p);
    onChangePartSets(next);
  };
  const bump = (p, d) => {
    clearEdit(p);
    onChangePartSets({ ...ps, [p]: Math.max(1, Math.min(99, (ps[p]||0) + d)) });
  };
  const typeSet = (p, raw) => {
    setEditSet((s)=>({ ...s, [p]: raw }));
    if (raw !== "") onChangePartSets({ ...ps, [p]: Math.max(1, Math.min(99, Math.round(num(raw)))) });
  };
  const blurSet = (p) => { clearEdit(p); if (!(ps[p]>=1)) onChangePartSets({ ...ps, [p]: 1 }); };
  const setMl = (patch) => {
    const next = { ...ml, ...patch };
    onChangeMainLift(next.name || next.w || next.r ? next : null);
  };
  return (
    <div>
      <div style={{ fontSize:12, color:C.muted, marginBottom:6 }}>부위 탭해서 선택 → 세트수는 직접 입력하거나 ± 로 조절</div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
        {PARTS.map((p)=>{
          const on = ps[p] != null;
          return (
            <span key={p} style={{ display:"inline-flex", alignItems:"center", gap:0, borderRadius:6, overflow:"hidden",
              border:`1px solid ${on?C.accent:"transparent"}`, background:on?tint(C.accent,0.12):C.surface2 }}>
              <button onClick={()=>togglePart(p)} style={{ background:"none", border:"none", cursor:"pointer", padding:"8px 10px",
                fontSize:13, fontWeight:700, color:on?C.accent:C.muted }}>{p}</button>
              {on && <>
                <button onClick={()=>bump(p,-1)} style={{ background:"none", border:"none", borderLeft:`1px solid ${tint(C.accent,0.35)}`, color:C.accent, fontWeight:700, padding:"8px 10px", cursor:"pointer", fontSize:14 }}>–</button>
                <input value={editSet[p] ?? String(ps[p])} onChange={(e)=>typeSet(p, e.target.value.replace(/[^0-9]/g,""))} onFocus={(e)=>e.target.select()} onBlur={()=>blurSet(p)}
                  inputMode="numeric" style={{ width:26, textAlign:"center", background:"none", border:"none", borderLeft:`1px solid ${tint(C.accent,0.35)}`,
                  color:C.accent, fontWeight:700, fontSize:14, padding:"8px 0", outline:"none" }} />
                <span style={{ fontSize:12, color:C.accent, fontWeight:600, paddingRight:2 }}>세트</span>
                <button onClick={()=>bump(p,1)} style={{ background:"none", border:"none", borderLeft:`1px solid ${tint(C.accent,0.35)}`, color:C.accent, fontWeight:700, padding:"8px 10px", cursor:"pointer", fontSize:14 }}>+</button>
              </>}
            </span>
          );
        })}
      </div>
      <div style={{ fontSize:12, color:C.muted, margin:"14px 0 6px" }}>오늘의 대표운동 <span style={{ opacity:0.7 }}>(하나만, 최고 세트 기준)</span></div>
      <div style={{ display:"flex", gap:6 }}>
        <input value={ml.name} onChange={(e)=>setMl({name:e.target.value})} placeholder="운동명" style={{...inp, flex:2, minWidth:0}} />
        <input value={ml.w} onChange={(e)=>setMl({w:e.target.value})} placeholder="kg" inputMode="decimal" style={{...inp, flex:1, minWidth:0}} />
        <input value={ml.r} onChange={(e)=>setMl({r:e.target.value})} placeholder="회" inputMode="numeric" style={{...inp, flex:1, minWidth:0}} />
      </div>

      {/* 예전에 쓴 종목 제안 — 눌러서 넣으면 이름이 흔들리지 않아 기록이 한 종목으로 모인다.
          지난번 무게·횟수도 같이 채워 넣기를 줄인다. */}
      {(()=>{
        const typed = String(ml.name||"").trim().toLowerCase();
        const all = pastLifts(schedule);
        const list = (typed
          ? all.filter(x=> x.name.toLowerCase().includes(typed) && x.name.toLowerCase()!==typed)
          : all).slice(0, 6);
        if (list.length===0) return null;
        return (
          <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginTop:7 }}>
            {list.map((x)=>(
              <button key={x.name}
                onClick={()=>onChangeMainLift({ name:x.name, w:x.w||"", r:x.r||"" })}
                style={{ background:C.surface2, border:"none", borderRadius:6,
                  padding:"6px 11px", cursor:"pointer", color:C.text, fontSize:12, fontWeight:600,
                  display:"flex", alignItems:"center", gap:5 }}>
                {x.name}
                {num(x.w)>0 && <span style={{ fontSize:11, color:C.muted, fontWeight:600 }}>{num(x.w)}kg</span>}
              </button>
            ))}
          </div>
        );
      })()}
    </div>
  );
}

// 유산소 고르기 — 오늘 탭 운동 기록과 캘린더 하루 창이 같이 쓴다. 여러 개 고를 수 있고, 고른 걸 다시 누르면 빠진다
export function CardioBlock({ value, onChange, schedule, dateKey, weight }) {
  const list = cardioItems(value), keys = list.map((c)=>cardioKey(c.type));   // 예전 데이터의 모르는 종류는 기타로 본다
  return (
    <div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(2, minmax(0, 1fr))", gap:6 }}>
        {Object.entries(CARDIO).map(([k,c])=>{ const on = keys.includes(k); return (
          <button key={k} onClick={()=>onChange(toggleCardio(value, k, schedule, dateKey))} aria-pressed={on}
            style={{ height:44, padding:0, border:"none", borderRadius:6, cursor:"pointer", fontSize:14, fontWeight:600, background:on?C.accent:C.surface2, color:on?C.ink:C.text }}>{c.label}</button>
        ); })}
      </div>
      {list.map((c, i)=><CardioRow key={keys[i]} v={c} named={list.length>1} onChange={(n)=>onChange(putCardio(value, i, n))} schedule={schedule} dateKey={dateKey} weight={weight} />)}
      {list.length>1 && <div aria-live="polite" style={{ marginTop:14, fontSize:15, fontWeight:600 }}>모두 {fmtMin(cardioMin(value))}, {list.some((c)=>!num(c.kcal))?"약 ":""}{cardioKcal(value, weight).toLocaleString("ko-KR")}kcal</div>}
    </div>
  );
}
// 고른 유산소 하나의 시간·칼로리
function CardioRow({ v, named, onChange, schedule, dateKey, weight }) {
  const info = cardioInfo(v.type), last = lastCardio(schedule, v.type, dateKey), est = estCardioKcal(v, weight), who = named ? `${info.label} ` : "";
  const setMin = (m)=> onChange(setCardioMin(v, m, schedule, dateKey));
  const hint = !num(v.min) ? "" : !num(v.kcal) ? `비워 두면 약 ${est}kcal로 넣어요 (${info.pace} 기준)`
    : !fromLast(v, last) ? "" : num(v.min)===last.min ? "지난번과 똑같이 넣었어요. 다르면 숫자만 고치세요" : "칼로리도 지난번 기준으로 같이 바꿨어요";
  const side = { width:44, height:48, padding:0, border:"none", background:"none", color:C.text, fontSize:20, fontWeight:700, cursor:"pointer", flexShrink:0 };
  const field = { width:"100%", minWidth:0, border:"none", outline:"none", background:"none", color:C.text, fontSize:17, fontWeight:700, textAlign:"center", padding:0, fontFamily:"inherit" };
  return (
    <div style={{ marginTop: named?16:12 }}>
      {named && <div style={{ fontSize:15, fontWeight:700, color:info.color, marginBottom:6 }}>{info.label}</div>}
      <div style={{ display:"grid", gridTemplateColumns:"repeat(2, minmax(0, 1fr))", gap:6 }}>
        <div>
          <div style={{ fontSize:13, color:C.muted, marginBottom:6 }}>시간</div>
          <div style={{ display:"flex", alignItems:"center", height:48, background:C.surface2, borderRadius:6 }}>
            <button onClick={()=>setMin(num(v.min)-5)} aria-label={`${who}5분 줄이기`} style={side}>−</button>
            <input value={v.min||""} onChange={(e)=>setMin(e.target.value.replace(/[^0-9]/g,""))} onFocus={(e)=>e.target.select()} inputMode="numeric" aria-label={`${who||"유산소 "}시간(분)`} placeholder="0" style={field} />
            <span style={{ fontSize:14, color:C.muted, flexShrink:0 }}>분</span>
            <button onClick={()=>setMin(num(v.min)+5)} aria-label={`${who}5분 늘리기`} style={side}>+</button>
          </div>
        </div>
        <div>
          <div style={{ fontSize:13, color:C.muted, marginBottom:6 }}>태운 칼로리, 몰라도 돼요</div>
          <div style={{ display:"flex", alignItems:"center", height:48, background:C.surface2, borderRadius:6, padding:"0 12px" }}>
            <input value={v.kcal||""} onChange={(e)=>onChange({ ...v, kcal:Math.min(5000, num(e.target.value.replace(/[^0-9]/g,""))) })} inputMode="numeric" aria-label={`${who}태운 칼로리`} placeholder={est>0 ? `약 ${est}` : "비워 두기"} style={{ ...field, textAlign:"left" }} />
            <span style={{ fontSize:14, color:C.muted, flexShrink:0 }}>kcal</span>
          </div>
        </div>
      </div>
      {hint && <div aria-live="polite" style={{ marginTop:8, fontSize:13, lineHeight:1.5, color:C.muted, wordBreak:"keep-all" }}>{hint}</div>}
    </div>
  );
}

// ================= 습관 트래커 =================

export const CONDITION_LABELS = { 1:"최악", 2:"나쁨", 3:"보통", 4:"좋음", 5:"최고" };

export function SleepBlock({ value, onChange }) {
  const v = value || { hours: 7, condition: null };
  const setHours = (h) => onChange({ ...v, hours: Math.max(0, Math.round(h * 2) / 2) });
  const setCondition = (c) => onChange({ ...v, condition: v.condition === c ? null : c });
  return (
    <div>
      <div style={{ fontSize: 12, color: C.muted, margin: "10px 0 6px" }}>수면시간 · <b style={{ color: SLEEP_ACCENT }}>{v.hours}시간</b></div>
      <div style={{ display: "flex", alignItems: "center", gap: 8, background: C.surface2, borderRadius: 6, padding: "6px 10px" }}>
        <button onClick={() => setHours(v.hours - 0.5)} style={stepBtn}>–</button>
        <span style={{ flex: 1, textAlign: "center", fontWeight: 700 }}>{v.hours}시간</span>
        <button onClick={() => setHours(v.hours + 0.5)} style={stepBtn}>+</button>
      </div>
      <div style={{ fontSize: 12, color: C.muted, margin: "12px 0 6px" }}>컨디션</div>
      <div style={{ display: "flex", gap: 6 }}>
        {[1,2,3,4,5].map((c) => (
          <button key={c} onClick={() => setCondition(c)} style={{ ...chip(v.condition===c, SLEEP_ACCENT), flex:1, textAlign:"center", padding:"9px 4px" }}>
            <div style={{ fontSize:14, fontWeight:700 }}>{c}</div>
            <div style={{ fontSize:10, color:C.muted, marginTop:1 }}>{CONDITION_LABELS[c]}</div>
          </button>
        ))}
      </div>
      {value && (
        <button onClick={()=>onChange(null)} style={{ background:"none", border:"none", color:C.muted, fontSize:12, marginTop:8, cursor:"pointer", padding:0, textDecoration:"underline" }}>지우기</button>
      )}
    </div>
  );
}

// ================= 음식 (검색 · 내 음식 · 외식추천) =================

// amount: 음식 하나를 받아 양 조절 칸을 그려 주는 함수 (이 파일이 그 화면을 직접 불러오면 서로 물려서 받아서 쓴다)
export function FoodSection({ amount, foods, addFoods, removeFood, updateFood, favorites, addFavorite, removeFavorite, compact, apiKey, customFoods }) {
  const [editId, setEditId] = useState(null);
  return (
    <div>
      {favorites.length>0 && (
        <div style={{ display:"flex", flexWrap:"wrap", gap:7, marginTop:10 }}>
          {favorites.map((f)=>(
            <span key={f.id} style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"7px 8px 7px 12px", borderRadius:6,
              border:"none", background:C.surface2, fontSize:13, fontWeight:600 }}>
              <span onClick={()=>addFoods([{ id:uid(), name:f.name, protein:f.protein, carbs:num(f.carbs), sugar:num(f.sugar), fat:num(f.fat), kcal:f.kcal, liquidMl:num(f.liquidMl) }])} style={{ cursor:"pointer" }}>+ {f.name}</span>
              <span onClick={()=>removeFavorite(f.id)} style={{ cursor:"pointer", color:C.muted }}>×</span>
            </span>
          ))}
        </div>
      )}
      {foods.map((f)=>(
        <div key={f.id} style={{ borderBottom:`1px solid ${C.line}` }}>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"9px 0" }}>
            <div style={{ flex:1, minWidth:0, cursor:"pointer" }} onClick={()=>updateFood && setEditId(editId===f.id?null:f.id)}>
              <div style={{ fontSize:14, fontWeight:600 }}>{f.name} {updateFood && <span style={{ fontSize:11, color:C.muted }}>{editId===f.id?"▲":"수정"}</span>}</div>
              <div style={{ fontSize:13, color:C.muted }}>단백질 {show1(f.protein)}g · 탄수 {show1(f.carbs)}g · 당 {show1(f.sugar)}g · 지방 {show1(f.fat)}g{num(f.kcal)>0?` · ${Math.round(num(f.kcal))}kcal`:""}{num(f.liquidMl)>0?` · 💧${Math.round(num(f.liquidMl))}ml`:""}</div>
            </div>
            <button onClick={()=>addFavorite(f)} title="즐겨찾기" style={{ ...xBtn, color:C.amber, marginRight:6 }}>★</button>
            <ConfirmX onConfirm={()=>removeFood(f.id)} label="삭제" />
          </div>
          {amount && editId===f.id && <div style={{ marginTop:-6, marginBottom:10 }}>{amount(f)}</div>}
          {updateFood && editId===f.id && (
            <FoodEditRow key={`${f.name}|${f.kcal}`} food={f} onSave={(patch)=>{ updateFood(f.id, patch); setEditId(null); }} onCancel={()=>setEditId(null)} />
          )}
        </div>
      ))}
      <FoodAI onAdd={addFoods} compact={compact} apiKey={apiKey} customFoods={customFoods} />
    </div>
  );
}

// 기름 프리셋 (구이·볶음 조리유 추가) — 티스푼/큰술 기준

export const OIL_PRESETS = [
  { label:"식용유 1작은술", kcal:40, fat:4.5 },
  { label:"식용유 1큰술", kcal:120, fat:14 },
  { label:"올리브유 1큰술", kcal:120, fat:14 },
  { label:"버터 10g", kcal:72, fat:8 },
  { label:"참기름 1큰술", kcal:120, fat:14 },
];

export function FoodEditRow({ food, onSave, onCancel }) {
  const [v, setV] = useState({
    protein:String(num(food.protein)), carbs:String(num(food.carbs)), sugar:String(num(food.sugar)),
    fat:String(num(food.fat)), kcal:String(num(food.kcal)), liquidMl:String(num(food.liquidMl)),
  });
  const addOil = (o) => setV((s)=>({ ...s, kcal:String(num(s.kcal)+o.kcal), fat:String(Math.round((num(s.fat)+o.fat)*10)/10) }));
  const F = (label, key, unit) => (
    <div style={{ flex:1, minWidth:60 }}>
      <div style={{ fontSize:11, color:C.muted, marginBottom:3 }}>{label}</div>
      <input value={v[key]} onChange={(e)=>setV({...v,[key]:e.target.value})} inputMode="decimal"
        style={{...inp, width:"100%", boxSizing:"border-box", padding:"7px 8px", fontSize:14}} />
    </div>
  );
  return (
    <div style={{ background:C.surface2, borderRadius:8, padding:"12px", marginBottom:10 }}>
      <div style={{ fontSize:12, color:C.muted, fontWeight:600, marginBottom:7 }}>영양성분 수정</div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
        {F("단백질 g","protein")}{F("탄수 g","carbs")}{F("당류 g","sugar")}
      </div>
      <div style={{ display:"flex", gap:6, marginTop:7 }}>
        {F("지방 g","fat")}{F("칼로리","kcal")}{F("수분 ml","liquidMl")}
      </div>

      <div style={{ fontSize:12, color:C.muted, fontWeight:600, margin:"12px 0 6px" }}>구이·조리 기름 추가 <span style={{opacity:0.7}}>(탭하면 칼로리·지방 더해짐)</span></div>
      <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
        {OIL_PRESETS.map((o)=>(
          <button key={o.label} onClick={()=>addOil(o)} style={{ ...chip(false, C.amber), padding:"6px 9px", fontSize:12 }}>+ {o.label}</button>
        ))}
      </div>

      <div style={{ display:"flex", gap:8, marginTop:12 }}>
        <button onClick={onCancel} style={{...ghost, flex:1}}>취소</button>
        <button onClick={()=>onSave({ protein:num(v.protein), carbs:num(v.carbs), sugar:num(v.sugar), fat:num(v.fat), kcal:num(v.kcal), liquidMl:num(v.liquidMl) })}
          style={{...primary(C.accent), flex:2}}>저장</button>
      </div>
    </div>
  );
}

// live: 적는 동안 무엇으로 인식했는지 바로 보여준다 (오늘 탭 기록 시트)
export function FoodAI({ onAdd, compact, live, apiKey, customFoods }) {
  const [text, setText] = useState("");
  const found = useMemo(()=> live && text.trim() ? lookupLocalFoods(text.trim(), customFoods) : null, [live, text, customFoods]);
  // 마지막에 적고 있는 음식과 비슷한 이름 — 누르면 그 이름으로 바꿔 준다
  const tail = live ? text.split(/[,\n·、]/).pop().trim() : "";
  const hints = useMemo(()=> tail && !/\d/.test(tail) ? searchAllFoods(tail, customFoods||[]).map(e=>e.key).filter(k=>k!==tail).slice(0, 6) : [], [tail, customFoods]);
  const pickHint = (key) => setText((t)=> t.slice(0, t.length - (t.split(/[,\n·、]/).pop().trimStart()).length) + key + " ");
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [manualOn, setManualOn] = useState(false);
  const [man, setMan] = useState({ name:"", protein:"", carbs:"", sugar:"", fat:"", kcal:"" });

  const calc = async () => {
    if(!text.trim()||loading) return; setLoading(true); setErr("");
    try {
      const { matched, unmatched } = lookupLocalFoods(text.trim(), customFoods);
      let items = matched.map((m)=>({ id:uid(), ...m }));
      if (unmatched.length) {
        if (apiKey && apiKey.trim()) {
          const raw = await callClaudeAPI(apiKey, NUTRI_PROMPT + unmatched.join(", "));
          const parsed = extractJSON(raw);
          const aiItems = (parsed.items||[]).map((it)=>({ id:uid(), name:String(it.name), protein:num(it.protein), carbs:num(it.carbs), sugar:num(it.sugar), fat:num(it.fat), kcal:num(it.kcal) }));
          items = [...items, ...aiItems];
        } else if (!items.length) {
          throw new Error(`"${unmatched.join(", ")}"는 목록에 없어요. 아래 "직접 숫자로 입력할래요"로 넣어 주세요.`);
        }
      }
      if(!items.length) throw new Error("항목을 못 읽었어요");
      onAdd(items, apiKey&&apiKey.trim() ? [] : unmatched); setText(unmatched.length && live && !(apiKey&&apiKey.trim()) ? unmatched.join(", ") : "");
      if (unmatched.length && !(apiKey&&apiKey.trim())) {
        setErr(`나머지는 기록했어요. "${unmatched.join(", ")}"는 목록에 없어서 직접 숫자로 넣어 주세요.`);
      }
    } catch(e){ setErr(e.message); } finally { setLoading(false); }
  };

  const addManual = () => {
    if (!man.name.trim()) return;
    onAdd([{ id:uid(), name:man.name.trim(), protein:num(man.protein), carbs:num(man.carbs), sugar:num(man.sugar), fat:num(man.fat), kcal:num(man.kcal) }]);
    setMan({ name:"", protein:"", carbs:"", sugar:"", fat:"", kcal:"" });
  };

  return (
    <div style={{ marginTop: compact?6:10 }}>
      <textarea value={text} onChange={(e)=>{ setText(e.target.value); setErr(""); }} rows={2} autoFocus={live} aria-label="먹은 음식"
        placeholder={"먹은 걸 편하게 적어요\n예: 닭가슴살 200g, 밥 한 공기, 프로틴 1스쿱"}
        style={{...inp, width:"100%", boxSizing:"border-box", resize:"none", lineHeight:1.5, fontSize:live?16:14}} />
      {hints.length>0 && (
        <div style={{ display:"flex", gap:6, overflowX:"auto", marginTop:8 }}>
          {hints.map((h)=> <button key={h} onClick={()=>pickHint(h)} style={{ ...chip(false, C.accent), whiteSpace:"nowrap", flexShrink:0 }}>{h}</button>)}
        </div>
      )}
      {found && (found.matched.length>0 || found.unmatched.length>0) && (
        <div style={{ marginTop:10 }}>
          {found.matched.map((m,i)=>(
            <div key={i} style={{ display:"flex", alignItems:"baseline", gap:10, padding:"7px 0", fontSize:14 }}>
              <span style={{ flex:1, minWidth:0, fontSize:16, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{m.name}</span>
              <span style={{ color:C.muted, flexShrink:0 }}>단백질 <b style={{ color:C.text }}>{show1(m.protein)}g</b></span>
              <span style={{ color:C.muted, flexShrink:0 }}>당 {show1(m.sugar)}g</span>
              <span style={{ color:C.muted, flexShrink:0 }}>{Math.round(num(m.kcal))}kcal</span>
            </div>
          ))}
          {found.unmatched.map((u,i)=>(
            <div key={"u"+i} style={{ padding:"7px 0", fontSize:14, color:C.amber }}>{u}: 목록에 없는 음식이에요</div>
          ))}
        </div>
      )}
      <button onClick={calc} disabled={loading || (live && !text.trim())} style={{...primary(C.accent), width:"100%", marginTop:10, minHeight:live?50:undefined, fontSize:live?16:14, opacity:loading||(live && !text.trim())?0.5:1}}>
        {loading ? "계산 중…" : live ? (found?.matched.length ? `${found.matched.length}개 기록하기` : "기록하기") : "단백질·칼로리 계산"}</button>
      {err && <div style={{ fontSize:13, color:C.danger, marginTop:8, lineHeight:1.5 }}>{err}</div>}
      <button onClick={()=>setManualOn(v=>!v)} style={{ background:"none", border:"none", color:C.muted, fontSize:12, fontWeight:600, marginTop:10, cursor:"pointer", padding:0, textDecoration:"underline" }}>
        {manualOn?"직접 입력 닫기":"직접 숫자로 입력할래요"}
      </button>
      {manualOn && (
        <div style={{ marginTop:8, background:C.surface2, borderRadius:8, padding:"10px 12px" }}>
          <input value={man.name} onChange={(e)=>setMan({...man,name:e.target.value})} placeholder="음식 이름" style={{...inp, width:"100%", boxSizing:"border-box"}} />
          <div style={{ display:"flex", gap:6, marginTop:6, flexWrap:"wrap" }}>
            <input value={man.protein} onChange={(e)=>setMan({...man,protein:e.target.value})} placeholder="단백질g" inputMode="decimal" style={{...inp, flex:1, minWidth:70}} />
            <input value={man.carbs} onChange={(e)=>setMan({...man,carbs:e.target.value})} placeholder="탄수g" inputMode="decimal" style={{...inp, flex:1, minWidth:70}} />
            <input value={man.sugar} onChange={(e)=>setMan({...man,sugar:e.target.value})} placeholder="당류g" inputMode="decimal" style={{...inp, flex:1, minWidth:70}} />
          </div>
          <div style={{ display:"flex", gap:6, marginTop:6 }}>
            <input value={man.fat} onChange={(e)=>setMan({...man,fat:e.target.value})} placeholder="지방g" inputMode="decimal" style={{...inp, flex:1, minWidth:0}} />
            <input value={man.kcal} onChange={(e)=>setMan({...man,kcal:e.target.value})} placeholder="kcal" inputMode="numeric" style={{...inp, flex:1, minWidth:0}} />
          </div>
          <button onClick={addManual} style={{...primary(C.accent), width:"100%", marginTop:8}}>직접 입력으로 추가</button>
        </div>
      )}
    </div>
  );
}

// ================= 공용: 차트 =================

export function LineChart({ points, color, unit, empty }) {
  if (!points || points.length<2) return <div style={{ color:C.muted, fontSize:14, padding:"14px 0" }}>{empty||"데이터를 2개 이상 기록하면 그래프가 나와요."}</div>;
  const W=320,H=128,pT=24,pB=22,pL=6,pR=6;
  const vs=points.map(p=>p.value); let min=Math.min(...vs),max=Math.max(...vs); if(min===max){min-=1;max+=1;}
  const x=(i)=>pL+(i/(points.length-1))*(W-pL-pR);
  const y=(v)=>pT+(1-(v-min)/(max-min))*(H-pT-pB);
  const path=points.map((p,i)=>`${x(i)},${y(p.value)}`).join(" ");
  const every=Math.ceil(points.length/6);   // 날짜가 많으면 띄엄띄엄 적어 겹치지 않게
  return (
    <svg viewBox={`0 0 ${W} ${H}`} style={{ width:"100%", marginTop:8 }}>
      <polyline points={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {points.map((p,i)=>(
        <g key={i}>
          <circle cx={x(i)} cy={y(p.value)} r="3.5" fill={C.bg} stroke={color} strokeWidth="2" />
          {(i===0||i===points.length-1) && <text x={x(i)} y={y(p.value)-8} fill={C.text} fontSize="11" fontWeight="700" stroke={C.surface} strokeWidth="4" style={{ paintOrder:"stroke" }} textAnchor={i===0?"start":"end"}>{p.value}{unit||""}</text>}
          {(i===0 || i===points.length-1 || (i%every===0 && points.length-1-i>=every)) && <text x={x(i)} y={H-6} fill={C.muted} fontSize="10" textAnchor={i===0?"start":i===points.length-1?"end":"middle"}>{p.label}</text>}
        </g>
      ))}
    </svg>
  );
}

export function Bars7({ values, color, target, suffix, hoursLabel }) {
  const days = last7();
  const max = Math.max(target||0, 1, ...values);
  return (
    <div style={{ display:"flex", alignItems:"flex-end", gap:6, minHeight:110, position:"relative" }}>
      {values.map((v,i)=>{ const hgt=Math.max(3,(v/max)*74); const isToday=i===6;
        return (
          <div key={i} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:5 }}>
            <div style={{ fontSize:10, color:C.muted, height:11 }}>{v?(hoursLabel?Math.round(v/6)/10+"h":show1(v)):""}</div>
            <div style={{ width:"72%", height:hgt, borderRadius:4, background:v?color:C.surface2, opacity:isToday?1:0.7 }} />
            <div style={{ fontSize:11, fontWeight:600, color:isToday?C.text:C.muted }}>{WEEKDAYS[dowOf(days[i])]}</div>
          </div>
        ); })}
    </div>
  );
}

// ================= 통계 =================

export function TabBar({ tab, setTab }) {
  const items = [["today","오늘","barbell"],["calendar","캘린더","calendar"],["foods","음식","fork"],["study","공부","book"],["stats","통계","chart"],["body","몸","person"]];
  return (
    <nav aria-label="메뉴" style={{ position:"fixed", bottom:0, left:0, right:0, maxWidth:460, margin:"0 auto", display:"flex", boxSizing:"border-box", background:C.bg,
      height:"calc(64px + env(safe-area-inset-bottom))", paddingBottom:"env(safe-area-inset-bottom)", zIndex:41, borderTop:tab==="today"?"none":`1px solid ${C.line}` }}>
      {items.map(([k,label,icon])=>(
        <button key={k} onClick={()=>setTab(k)} aria-current={tab===k?"page":undefined} style={{ flex:1, minWidth:0, background:"transparent", border:"none", cursor:"pointer",
          display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:5, padding:0,
          color:tab===k?C.accent:C.muted, fontSize:12, fontWeight:tab===k?700:400 }}>
          <Icon name={icon} size={22} />
          {label}
        </button>
      ))}
    </nav>
  );
}

// ================= 재사용 UI =================

export const Card = ({children}) => <div style={{ background:C.surface, borderRadius:8, padding:"16px", marginTop:10 }}>{children}</div>;

export const Row = ({children}) => <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>{children}</div>;

// 음식 카드의 영양성분 셀 (라벨 위 / 값 아래)

// 지금 적용된 필터를 보여주는 태그 (탭하면 해제)

export function SheetLayer({ onClose, children }) {
  useBackClose(onClose);
  useEffect(()=>{ window.dispatchEvent(new Event("sheet-open")); }, []);
  if (typeof document === "undefined" || !document.body) return null;
  return createPortal(
    <div onClick={onClose} style={sheetBg}>{children}</div>,
    document.body
  );
}

// 실수로 지우는 걸 막는 2단계 삭제 버튼 — 한 번 누르면 확인 상태, 3초 뒤 자동 취소

export function ConfirmX({ onConfirm, label="삭제", size=15 }) {
  const [armed, setArmed] = useState(false);
  useEffect(()=>{
    if (!armed) return;
    const t = setTimeout(()=>setArmed(false), 3000);
    return ()=>clearTimeout(t);
  }, [armed]);
  if (armed) {
    return (
      <button onClick={(e)=>{ e.stopPropagation(); setArmed(false); onConfirm(); }}
        style={{ background:tint(C.danger,0.16), border:`1px solid ${C.danger}`, color:C.danger,
          borderRadius:6, padding:"8px 11px", minHeight:34, cursor:"pointer", fontSize:12, fontWeight:700,
          whiteSpace:"nowrap", flexShrink:0 }}>
        {label}?
      </button>
    );
  }
  return (
    <button onClick={(e)=>{ e.stopPropagation(); setArmed(true); }} title={label}
      style={{ background:"none", border:"none", color:C.muted, fontSize:size, cursor:"pointer",
        width:34, height:34, display:"inline-flex", alignItems:"center", justifyContent:"center",
        padding:0, flexShrink:0, lineHeight:1 }}>×</button>
  );
}

export const lbl = { fontSize:16, fontWeight:700, color:C.text };

export const inp = { padding:"11px 12px", background:C.surface2, border:"1px solid transparent", borderRadius:6, color:C.text, fontSize:14, outline:"none" };

export const primary = (color) => ({ padding:"12px", borderRadius:8, cursor:"pointer", border:"none", background:color, color:"#1D1F24", fontSize:14, fontWeight:700 });

export const ghost = { padding:"12px 18px", borderRadius:8, cursor:"pointer", background:C.surface2, border:"none", color:C.text, fontSize:14, fontWeight:600 };

export const stepBtn = { width:28, height:28, borderRadius:6, cursor:"pointer", background:C.surface2, border:"none", color:C.text, fontSize:16, fontWeight:600, lineHeight:1 };

// 삭제 버튼. 26px였을 때 옆 버튼과 붙어 있어 잘못 누르기 쉬웠다.
// 손가락 접촉면(약 9mm)을 감안해 34px로 넓히고, 글리프는 가운데 정렬한다.
export const xBtn = { width:34, height:34, borderRadius:6, cursor:"pointer", background:C.surface2,
  border:"none", color:C.muted, fontSize:16, lineHeight:1, flexShrink:0,
  display:"inline-flex", alignItems:"center", justifyContent:"center", padding:0 };

export const chip = (on,color) => ({ padding:"9px 12px", borderRadius:6, cursor:"pointer", fontSize:13, fontWeight:600, border:"none", background:on?color:C.surface2, color:on?C.ink:C.text });

export const sheetBg = { position:"fixed", inset:0, background:"rgba(0,0,0,0.55)", display:"flex", alignItems:"flex-end", justifyContent:"center", zIndex:61 };   // 떠 있는 + 버튼(59)보다 위 — 시트 아래쪽 버튼을 가리지 않게
// 모바일 주소창을 감안해 dvh 사용. 헤더/푸터는 고정하고 가운데만 스크롤되도록 flex 컬럼 구성

export const sheet = { background:C.surface, width:"100%", maxWidth:460, borderTopLeftRadius:12, borderTopRightRadius:12,
  padding:"14px 18px 0", border:"none", borderBottom:"none",
  // 높이를 내용에 맡기면 안쪽 스크롤 영역이 0으로 찌그러져 내용이 안 보이는 일이 생긴다.
  // 최소 높이를 정해 두면 어떤 브라우저에서도 시트가 확실히 펼쳐진다.
  minHeight:"55dvh", maxHeight:"92dvh", display:"flex", flexDirection:"column", boxSizing:"border-box" };

export const grip = { width:38, height:4, borderRadius:2, background:C.line, margin:"0 auto 16px" };

// ================= 듣기 모드 화면 =================
// 걷거나 이동할 때 화면을 안 보고 듣기만 하는 용도.
// 항목마다 "영어(en-US) → 뜻(ko-KR)"을 순서대로 읽고 자동으로 다음으로 넘어간다.
export function ListenPlayer({ rows, accent, onClose, getSteps, renderItem }) {
  const [idx, setIdx] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [rate, setRate] = useState(0.95);
  const [withMeaning, setWithMeaning] = useState(true);
  const [loop, setLoop] = useState(true);
  const spk = useRef(null);
  const idxRef = useRef(0);
  const acc = accent || "#6FB9F2";

  useEffect(()=>{ idxRef.current = idx; }, [idx]);

  const stop = () => {
    if (spk.current) { spk.current.stop(); spk.current = null; }
    setPlaying(false);
  };
  // 화면을 벗어나면 반드시 멈춘다. 안 그러면 다른 탭으로 가도 계속 읽는다.
  useEffect(()=>()=>stop(), []);

  const run = async (from) => {
    stop();
    const me = makeSpeaker();
    spk.current = me;
    setPlaying(true);
    let i = from;
    while (!me.dead) {
      if (i >= rows.length) {
        if (!loop) break;
        i = 0;
      }
      setIdx(i);
      const ok = await me.play(getSteps(rows[i], withMeaning), { rate });
      if (!ok) return;
      i += 1;
    }
    if (spk.current === me) { spk.current = null; setPlaying(false); }
  };

  const jump = (d) => {
    const n = ((idxRef.current + d) % rows.length + rows.length) % rows.length;
    setIdx(n);
    if (playing) run(n); else setIdx(n);
  };

  const cur = rows[Math.min(idx, rows.length-1)];
  if (!cur) return null;

  return (
    <div style={{ marginTop:11, padding:"14px", borderRadius:8, background:C.surface2,
      border:`1px solid ${tint(acc,0.4)}` }}>
      <div style={{ display:"flex", alignItems:"center", gap:8, marginBottom:10 }}>
        <span style={{ fontSize:12, fontWeight:700, color:acc }}>듣기 모드</span>
        <div style={{ flex:1 }} />
        <span style={{ fontSize:12, color:C.muted, fontWeight:600 }}>{idx+1} / {rows.length}</span>
        <button onClick={()=>{ stop(); onClose(); }} style={{ background:"none", border:"none",
          color:C.muted, fontSize:16, cursor:"pointer", padding:"0 2px", lineHeight:1 }}>×</button>
      </div>

      <div style={{ height:3, background:C.surface, borderRadius:3, overflow:"hidden", marginBottom:12 }}>
        <div style={{ width:`${((idx+1)/rows.length)*100}%`, height:"100%", background:acc, transition:"width .25s" }} />
      </div>

      <div style={{ minHeight:64, display:"flex", flexDirection:"column", justifyContent:"center", gap:6 }}>
        {renderItem(cur)}
      </div>

      <div style={{ display:"flex", gap:7, marginTop:13 }}>
        <button onClick={()=>jump(-1)} style={{...ghost, flex:1, fontSize:16, padding:"11px 0"}}>⏮</button>
        <button onClick={()=> playing ? stop() : run(idx)}
          style={{...primary(acc), flex:2, fontSize:14, padding:"11px 0"}}>
          {playing ? "일시정지" : "▶ 재생"}
        </button>
        <button onClick={()=>jump(1)} style={{...ghost, flex:1, fontSize:16, padding:"11px 0"}}>⏭</button>
      </div>

      <div style={{ display:"flex", gap:6, marginTop:9, flexWrap:"wrap" }}>
        <button onClick={()=>setWithMeaning(v=>!v)}
          style={{...chip(withMeaning, acc), padding:"5px 10px", fontSize:12}}>
          뜻도 읽기 {withMeaning?"✓":""}
        </button>
        <button onClick={()=>setLoop(v=>!v)}
          style={{...chip(loop, acc), padding:"5px 10px", fontSize:12}}>
          반복 {loop?"✓":""}
        </button>
        {[0.75, 0.95, 1.2].map(r=>(
          <button key={r} onClick={()=>{ setRate(r); if (playing) { setTimeout(()=>run(idxRef.current), 0); } }}
            style={{...chip(Math.abs(rate-r)<0.01, acc), padding:"5px 10px", fontSize:12}}>
            {r}x
          </button>
        ))}
      </div>

      <div style={{ fontSize:11, color:C.muted, marginTop:9, lineHeight:1.5 }}>
        화면을 꺼도 소리는 이어지지만, 브라우저가 절전으로 들어가면 멈출 수 있어요.
        {!hasKoreanVoice() && " 이 기기에 한국어 음성이 없어 뜻이 어색하게 읽힐 수 있어요."}
      </div>
    </div>
  );
}

