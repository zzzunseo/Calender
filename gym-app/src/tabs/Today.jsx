import { useState, useEffect, useRef, Fragment } from "react";
import { searchAll, searchFmtDate } from "../search.js";
import { disp, TYPES, partBreakdown, CARDIO, WEEKDAYS, vocabTypeInfo, posInfo, REVIEW_GAP, dueList, speakWord, speechReady, primeSpeech, ListenPlayer, stripMarkup, splitTermList, STUDY_ACCENT, SLEEP_ACCENT, MOODS, C, keyOf, todayKey, uid, extraWater, tint, num, show1, fmtMin, last7, lastNDays, didWorkout, emptyDay, changeFoodAmount, stepsToKcal, burnedKcal, MACRO_GOALS, MEASURE_INTERVAL, isStudying, rd1, macroTargets, planDate, QuickWorkoutBlock, CardioBlock, cardioItems, cardioMin, cardioOneKcal, didCardio, cardioGoalOf, CONDITION_LABELS, SleepBlock, FoodSection, LineChart, Bars7, SheetLayer, sheet, grip, Card, Row, ConfirmX, lbl, inp, primary, ghost, stepBtn, chip, cardioInfo, posList, busyStatus, weekStreak, normalSessions, busyKcalCut, sessionKcal, busyUsage, mondayOf, addDaysKey, BUSY_MAX_WEEKS, proteinRangeKg, busyPeriodOn, sortPlans, upcomingExams, activeDues, dDayLabel, planCat, planTimeLabel } from "../shared.jsx";
import { Icon, Ico } from "../icons.jsx";
import { Barbell, FoodPlateList, EnergyPanel, TodoRow, Tiles, Composer, COMPOSER_H, FoodSheet } from "./TodayParts.jsx";


// ================= 오늘 탭 화면 구성 =================
// (단어 복습 카드 두 개는 공부를 쉬는 동안 오늘 탭을 가볍게 하려고 공부 탭으로 옮겼다 — 공부 탭에 같은 복습·듣기 기능이 있다)
// 기능을 더할 때마다 카드가 아래로만 쌓여서 18개가 됐다.
// 사람마다 자주 보는 카드가 달라서 순서를 고정해두는 게 맞지 않는다.
// 그래서 순서와 표시 여부를 직접 정하게 하고, 정한 값은 기기에 저장한다.
// 숨기는 건 사용자가 직접 고른 것이라 "있는 줄도 모르는" 문제와는 다르다.
export const TODAY_SECTIONS = [
  { k:"macro",    label:"단백질 바벨",       desc:"오늘 채운 단백질" },
  { k:"food",     label:"먹은 음식",         desc:"원판별 음식 목록" },
  { k:"kcal",     label:"칼로리",            desc:"남은 칼로리, 탄수·지방·당류" },
  { k:"water",    label:"물",                desc:"칼로리 옆에 함께 나와요" },
  { k:"plan",     label:"오늘 할 일",        desc:"계획과 시험 (기한 있는 것은 항상 보여요)" },
  { k:"quick",    label:"운동 기록",         desc:"부위별 세트수, 대표운동" },
  { k:"recovery", label:"회복과 주간 목표",   desc:"" },
  { k:"mind",     label:"컨디션과 수면",      desc:"수면·기분·습관·일기" },
  { k:"steps",    label:"걸음수",            desc:"걸음수와 이번 주 누적 칼로리" },
  { k:"report",   label:"이번 주 리포트",     desc:"" },
  { k:"week",     label:"최근 7일",          desc:"단백질·물 그래프, 탄단지 비율" },
];
// 두 칸 타일로 묶여 나오는 것들
const TILE_KEYS = ["quick", "recovery", "mind", "steps", "report", "week"];
// 바벨 디자인으로 바꾸면서 카드 구성이 달라졌다. 그 전에 저장한 순서는 쓰지 않는다 (숨김은 그대로).
const LAYOUT_V = 2;
const DEFAULT_ORDER = TODAY_SECTIONS.map(s=>s.k);

// 저장된 순서에 새 카드가 빠져 있을 수 있다(업데이트로 카드가 늘어난 경우).
// 빠진 건 원래 자리 근처에 되돌려 넣어야 조용히 사라지지 않는다.
export function resolveOrder(saved) {
  const arr = Array.isArray(saved) ? saved.filter(k=>DEFAULT_ORDER.includes(k)) : [];
  const missing = DEFAULT_ORDER.filter(k=>!arr.includes(k));
  if (!arr.length) return [...DEFAULT_ORDER];
  const out = [...arr];
  missing.forEach((k)=>{
    const at = DEFAULT_ORDER.indexOf(k);
    // 기본 순서에서 바로 앞에 있던 카드 뒤에 끼워 넣는다
    let pos = -1;
    for (let i = at-1; i >= 0 && pos < 0; i--) {
      const p = out.indexOf(DEFAULT_ORDER[i]);
      if (p >= 0) pos = p + 1;
    }
    // 앞쪽에 아무것도 없으면(기본 순서상 맨 앞 카드였던 경우) 뒤쪽 이웃 앞에 넣는다.
    // 이걸 빼먹으면 위에 있어야 할 카드가 목록 맨 끝으로 밀린다.
    if (pos < 0) {
      for (let i = at+1; i < DEFAULT_ORDER.length && pos < 0; i++) {
        const p = out.indexOf(DEFAULT_ORDER[i]);
        if (p >= 0) pos = p;
      }
    }
    out.splice(pos < 0 ? out.length : pos, 0, k);
  });
  return out;
}

function LayoutSheet({ order, hidden, onChange, onClose }) {
  const move = (i, d) => {
    const next = [...order];
    const j = i + d;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next, hidden);
  };
  const toggle = (k) => {
    const next = hidden.includes(k) ? hidden.filter(x=>x!==k) : [...hidden, k];
    onChange(order, next);
  };
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:6 }}>
            <span style={{ fontSize:16, fontWeight:700 }}>화면 정리</span>
            <button onClick={()=>onChange([...DEFAULT_ORDER], [])}
              style={{ background:"none", border:"none", color:C.muted, fontSize:12,
                cursor:"pointer", textDecoration:"underline" }}>기본으로</button>
          </div>
          <div style={{ fontSize:12, color:C.muted, marginBottom:10, lineHeight:1.55 }}>
            자주 쓰는 카드를 위로 올리고, 안 쓰는 건 숨기세요. 숨겨도 기록은 그대로 남아요.
          </div>
        </div>
        <div style={{ overflowY:"auto", flex:1, minHeight:0 }}>
          {order.map((k, i)=>{
            const s = TODAY_SECTIONS.find(x=>x.k===k);
            if (!s) return null;
            const off = hidden.includes(k);
            return (
              <div key={k} style={{ display:"flex", alignItems:"center", gap:8, padding:"9px 0",
                borderBottom:`1px solid ${C.line}`, opacity: off?0.45:1 }}>
                <div style={{ flex:1, minWidth:0 }}>
                  <div style={{ fontSize:14, fontWeight:600 }}>{s.label}</div>
                  {s.desc && <div style={{ fontSize:11, color:C.muted, marginTop:2 }}>{s.desc}</div>}
                </div>
                <button onClick={()=>toggle(k)}
                  style={{ flexShrink:0, padding:"6px 10px", borderRadius:6, cursor:"pointer", fontSize:12, fontWeight:700,
                    background: off?"transparent":tint(C.good,0.14),
                    border:`1px solid ${off?C.line:tint(C.good,0.4)}`,
                    color: off?C.muted:C.good }}>
                  {off?"숨김":"표시"}
                </button>
                <button onClick={()=>move(i,-1)} disabled={i===0}
                  style={{ flexShrink:0, width:34, height:34, borderRadius:6, cursor:"pointer",
                    background:C.surface2, border:"none", color:C.muted,
                    fontSize:14, opacity:i===0?0.3:1 }}>↑</button>
                <button onClick={()=>move(i,1)} disabled={i===order.length-1}
                  style={{ flexShrink:0, width:34, height:34, borderRadius:6, cursor:"pointer",
                    background:C.surface2, border:"none", color:C.muted,
                    fontSize:14, opacity:i===order.length-1?0.3:1 }}>↓</button>
              </div>
            );
          })}
        </div>
      </div>
    </SheetLayer>
  );
}


// ================= 설정 허브 =================
// 프로필·목표는 몸 탭 위쪽, 백업·동기화는 아래쪽, API 키는 접힌 채 맨 끝,
// 화면 정리는 오늘 탭 — 이렇게 흩어져 있어서 "어디서 바꾸더라"를 매번 헤맸다.
// 한 곳에 목록으로 모으고, 고르면 해당 카드까지 데려다준다.
function SettingsSheet({ onClose, onLayout, goToTab, hiddenCount, toeic, setToeic }) {
  const go = (focus) => { onClose(); goToTab("body", focus); };
  const Item = ({ icon, label, desc, right, onClick }) => (
    <button onClick={onClick} style={{ display:"flex", alignItems:"center", gap:11, width:"100%",
      padding:"13px 2px", background:"none", border:"none", borderBottom:`1px solid ${C.line}`,
      cursor:"pointer", textAlign:"left", color:C.text }}>
      <Ico e={icon} size={20} style={{ color:C.accent }} />
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:14, fontWeight:600 }}>{label}</div>
        {desc && <div style={{ fontSize:11, color:C.muted, marginTop:2, lineHeight:1.45 }}>{desc}</div>}
      </div>
      {right && <span style={{ fontSize:11, color:C.muted, flexShrink:0 }}>{right}</span>}
      <span style={{ fontSize:14, color:C.muted, flexShrink:0 }}>›</span>
    </button>
  );
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ fontSize:16, fontWeight:700, marginBottom:12 }}>설정</div>
        </div>
        <div style={{ overflowY:"auto", flex:1, minHeight:0 }}>
          <Item icon="🎛" label="화면 정리" desc="오늘 탭 카드 순서·표시"
            right={hiddenCount>0 ? `${hiddenCount}개 숨김` : ""}
            onClick={()=>{ onClose(); onLayout(); }} />
          <Item icon="📖" label="토익 · 단어장" desc={toeic ? "누르면 숨겨요. 기록은 안 지워져요" : "누르면 다시 보여요. 기록은 그대로 있어요"}
            right={toeic ? "보임" : "숨김"} onClick={()=>setToeic(!toeic)} />
          <Item icon="👤" label="프로필 · 목표" desc="키·나이·활동량·목표 잉여 칼로리"
            onClick={()=>go("profile")} />
          <Item icon="☁️" label="기기 간 동기화" desc="폰과 PC의 기록 맞추기"
            onClick={()=>go("cloud")} />
          <Item icon="💾" label="백업 · 복원" desc="파일로 내보내고 되돌리기"
            onClick={()=>go("backup")} />
          <Item icon="🤖" label="AI 기능 · API 키" desc={`음식${toeic ? "·단어" : ""} 자동 채우기 (선택)`}
            onClick={()=>go("api")} />
        </div>
        <div style={{ flexShrink:0, fontSize:11, color:C.muted, paddingTop:11, lineHeight:1.55 }}>
          고르면 해당 화면까지 데려다줘요.
        </div>
      </div>
    </SheetLayer>
  );
}


// ================= 통합 검색 =================
// 기록은 계속 쌓이는데 되찾을 방법이 없었다. "닭가슴살 언제 먹었지", "벤치 몇 kg까지 들었지"를
// 알려면 캘린더를 손으로 넘기거나 탭마다 따로 검색해야 했다. 한 번에 훑게 한다.
function SearchSheet({ data, onClose, goToTab }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState({ ok:false, groups:[], total:0 });
  const inputRef = useRef(null);

  useEffect(()=>{ const t = setTimeout(()=>inputRef.current && inputRef.current.focus(), 120); return ()=>clearTimeout(t); }, []);
  // 글자마다 전체 기록을 훑으면 입력이 버벅인다. 손을 멈춘 뒤에 한 번만 돌린다.
  useEffect(()=>{
    const t = setTimeout(()=>setRes(searchAll(data, q)), 180);
    return ()=>clearTimeout(t);
  }, [q, data]);

  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <input ref={inputRef} value={q} onChange={(e)=>setQ(e.target.value)}
            placeholder={`기록 전체 검색 — 음식·운동${data.showToeic ? "·단어" : ""}·일기`}
            style={{...inp, width:"100%", boxSizing:"border-box", fontSize:14}} />
          {res.ok && (
            <div style={{ fontSize:11, color:C.muted, margin:"8px 0 4px" }}>
              {res.total>0 ? `${res.total}건` : "결과가 없어요"}
            </div>
          )}
        </div>
        <div style={{ overflowY:"auto", flex:1, minHeight:0 }}>
          {!q.trim() && (
            <div style={{ fontSize:12, color:C.muted, lineHeight:1.75, padding:"14px 2px" }}>
              먹은 것 · 운동 종목 · 부위{data.showToeic ? " · 단어" : ""} · 일기 · 메모를 한 번에 찾아요.<br/>
              같은 이름이 여러 날 나오면 <b style={{color:C.text}}>몇 번 · 마지막 언제</b>로 묶어서 보여줘요.
            </div>
          )}
          {res.groups.map((g)=>(
            <div key={g.key} style={{ marginBottom:14 }}>
              <div style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 0",
                borderBottom:`1.5px solid ${C.line}`, marginBottom:2 }}>
                <span style={{ fontSize:13, fontWeight:700 }}><Ico e={g.icon} /> {g.label}</span>
                <span style={{ fontSize:11, color:C.muted }}>{g.items.length}</span>
              </div>
              {g.shown.map((it, i)=>(
                <button key={i}
                  onClick={()=>{ onClose(); goToTab(g.key==="vocab" ? "study" : g.key==="study" ? "study" : "calendar"); }}
                  style={{ display:"flex", alignItems:"center", gap:9, width:"100%", padding:"10px 2px",
                    background:"none", border:"none", borderBottom:`1px solid ${C.line}`,
                    cursor:"pointer", textAlign:"left", color:C.text }}>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:14, fontWeight:600, wordBreak:"break-word" }}>{it.title}</div>
                    <div style={{ fontSize:11, color:C.muted, marginTop:2, lineHeight:1.45,
                      wordBreak:"break-word" }}>{it.sub}</div>
                  </div>
                  <div style={{ flexShrink:0, textAlign:"right" }}>
                    {it.count>1 && (
                      <div style={{ fontSize:11, fontWeight:700, color:STUDY_ACCENT }}>{it.count}회</div>
                    )}
                    {(it.last || it.date) && (
                      <div style={{ fontSize:11, color:C.muted, marginTop:1 }}>{searchFmtDate(it.last || it.date)}</div>
                    )}
                    {it.tag && !it.date && <div style={{ fontSize:11, color:C.muted }}>{it.tag}</div>}
                  </div>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </SheetLayer>
  );
}

// "15:00" → "오후 3시", "09:30" → "오전 9시 30분"
const clockText = (hm) => { const [h, m] = String(hm||"0:0").split(":").map(Number); return `${h<12?"오전":"오후"} ${h%12||12}시${m?` ${m}분`:""}`; };

export default function Today({ synced, data, updateDay, addFoodsToday, target, tdee, weight, favProps, apiKey, customFoods, mutate, goToTab, onQuick, foodSheet, setFoodSheet }) {
  const k = todayKey();
  const day = data.schedule[k] || emptyDay();
  const proteinSum = day.foods.reduce((s,f)=>s+num(f.protein),0);
  const carbsSum = day.foods.reduce((s,f)=>s+num(f.carbs),0);
  const sugarSum = day.foods.reduce((s,f)=>s+num(f.sugar),0);
  const fatSum = day.foods.reduce((s,f)=>s+num(f.fat),0);
  const kcalIn = day.foods.reduce((s,f)=>s+num(f.kcal),0);
  // 아무 기록도 없고 프로필도 비어 있으면 첫 실행으로 본다
  const isFirstRun = Object.keys(data.schedule).length===0
    && (data.measurements||[]).length===0
    && !data.profile.height;

  // 오늘 계획 (계획 캘린더와 같은 데이터)
  const todayPlans = sortPlans((data.plans||{})[k]).filter(p=>p.cat!=="due");   // 기한 항목은 맨 위 카드에서
  // 쿠폰·마감: 체크할 때까지 마감일까지 매일 뜬다
  const dues = activeDues(data, k);
  const [dueDone, setDueDone] = useState(null);     // 방금 체크한 것 (잠깐 되돌리기)
  useEffect(()=>{ if (!dueDone) return; const id = setTimeout(()=>setDueDone(null), 7000); return ()=>clearTimeout(id); }, [dueDone]);
  const setDue = (dateKey, id, done) => mutate((prev)=>({ ...prev, plans: { ...(prev.plans||{}),
    [dateKey]: ((prev.plans||{})[dateKey]||[]).map(p=> p.id===id ? { ...p, done } : p) } }));
  // 2주 안의 시험 (오늘 시험 포함) — 계획 카드 위쪽에 D-day로
  const examsSoon = upcomingExams(data, k, 14);
  const busyOn = !!busyPeriodOn(data, k);
  const planDoneCount = todayPlans.filter(p=>p.done).length;
  const togglePlanDone = (id) => mutate((prev)=>{
    const np = { ...(prev.plans||{}) };
    const list = (np[k]||[]).map(p=> p.id===id ? { ...p, done: !p.done } : p);
    np[k] = list;
    return { ...prev, plans: np };
  });

  const stepsKcal = stepsToKcal(day.steps, weight);
  const kcalOut = burnedKcal(day, weight);
  const t = day.type ? TYPES[day.type] : null;
  const dt = new Date();

  const net = tdee!=null ? kcalIn - tdee - kcalOut : null; // + 잉여 / - 적자
  const surplus = num(data.profile.surplus);
  const mt = macroTargets(tdee, surplus, weight, target?target.high:null, data.profile.macroGoal || "lean", proteinRangeKg(data.profile));

  // 최근 7일 단백질
  const days = last7();
  const proteinByDay = days.map((dk)=> (data.schedule[dk]?.foods||[]).reduce((s,f)=>s+num(f.protein),0));
  const sleepByDay = days.map((dk)=> num(data.schedule[dk]?.sleep?.hours));
  // 적은 날만으로 평균 (분 단위)
  const slept = sleepByDay.filter(v=>v>0);
  const sleepAvg = slept.length ? Math.round(slept.reduce((a,b)=>a+b,0)/slept.length*60) : null;

  const studyToday = (data.study||[]).filter((s)=>s.date===k).reduce((a,s)=>a+s.minutes,0);
  const studying = isStudying(data) || studyToday > 0;

  // 이번 주 리포트
  const workoutDays = days.filter((dk)=> didWorkout(data.schedule[dk])).length;
  const cardioSessions = days.filter((dk)=> didCardio(data.schedule[dk])).length;
  const avgProtein = Math.round(proteinByDay.reduce((a,b)=>a+b,0)/7);
  const weekNets = days.map((dk)=>{
    const e = data.schedule[dk]; if(!e || tdee==null) return null;
    const inK = (e.foods||[]).reduce((s,f)=>s+num(f.kcal),0);
    const outK = burnedKcal(e, weight);
    return inK - tdee - outK;
  }).filter((v)=>v!=null);
  const avgNet = weekNets.length ? Math.round(weekNets.reduce((a,b)=>a+b,0)/weekNets.length) : null;
  const weekStudyMin = (data.study||[]).filter((s)=>days.includes(s.date)).reduce((a,s)=>a+s.minutes,0);
  const weekMeasures = [...data.measurements].filter((m)=>days.includes(m.date)).sort((a,b)=>a.date.localeCompare(b.date));
  // 이번 주에 잰 값이 있으면 그 직전 측정과 비교한다. 2~3주에 한 번 재도 변화가 보이게.
  const weightDiff = (()=>{
    if (!weekMeasures.length) return null;
    const lastW = weekMeasures[weekMeasures.length-1];
    const prevW = [...data.measurements].filter((m)=>m.date < lastW.date).sort((a,b)=>b.date.localeCompare(a.date))[0];
    return prevW ? lastW.weight - prevW.weight : null;
  })();

  const todaySleep = day.sleep;
  const [openTile, setOpenTile] = useState(null);
  const [openFood, setOpenFood] = useState(null);
  const showTile = (key) => { setOpenTile(key); setTimeout(()=>document.getElementById(`tile-${key}`)?.scrollIntoView({ behavior:"smooth", block:"start" }), 60); };
  const pickFood = (id) => { setOpenFood((v)=> v===id ? null : id); setTimeout(()=>document.getElementById(`food-${id}`)?.scrollIntoView({ behavior:"smooth", block:"nearest" }), 60); };

  // 스트릭: 어제부터 거슬러 올라가며 연속 달성일 계산 (오늘 달성 시 오늘 포함)
  const calcStreak = (checkFn) => {
    let streak = 0;
    const d = new Date();
    if (checkFn(todayKey())) streak++;
    for (let i=1; i<365; i++) {
      const dd = new Date(); dd.setDate(d.getDate()-i);
      const kk = keyOf(dd.getFullYear(), dd.getMonth(), dd.getDate());
      if (checkFn(kk)) streak++;
      else break;
    }
    return streak;
  };
  const proteinStreak = target ? calcStreak((kk)=>{
    const p = (data.schedule[kk]?.foods||[]).reduce((s,f)=>s+num(f.protein),0);
    return p >= target.low;
  }) : 0;
  // 운동 연속은 '주 단위' — 웨이트는 쉬는 날이 필요해서 날짜 연속은 맞지 않는다.
  // 바쁜 주간엔 그 기간 목표(주 2~3회)를 채워야 이어지고, 못 채우면 끊긴다.
  const wk = weekStreak(data);
  const busy = busyStatus(data);

  // 컨페티: 단백질 목표 첫 달성 or 모든 습관 완료 순간
  const [confettiKey, setConfettiKey] = useState(0);
  const proteinMet = target && proteinSum >= target.low;
  const allHabits = data.habits.length>0 && Object.values(day.habitLog||{}).filter(Boolean).length === data.habits.length;
  const celebrate = proteinMet || allHabits;
  const prevCelebRef = useRef(celebrate);
  useEffect(()=>{
    if (celebrate && !prevCelebRef.current) setConfettiKey((n)=>n+1);
    prevCelebRef.current = celebrate;
  }, [celebrate]);

  // 접힌 줄에서도 쉬어야 할 때는 색으로 알린다
  const restLevel = busy.active ? "good" : (deloadState(data.schedule).due ? "bad" : recoveryState(data.schedule).level);
  const restTone = restLevel==="bad" ? C.danger : restLevel==="warn" ? C.amber : null;

  // 기한 → "오늘까지 / 내일까지 / 1월 7일까지"
  const byText = (dateKey, d) => d===0 ? "오늘까지" : d===1 ? "내일까지" : `${Number(dateKey.slice(5,7))}월 ${Number(dateKey.slice(8))}일까지`;
  const leftText = (d) => d===0 ? "오늘" : d===1 ? "내일" : `${d}일 남음`;

  const layout = data.todayLayout || {};
  const order = resolveOrder(layout.v===LAYOUT_V ? layout.order : null);
  const hidden = Array.isArray(layout.hidden) ? layout.hidden.filter(x=>DEFAULT_ORDER.includes(x)) : [];
  const saveLayout = (nextOrder, nextHidden) =>
    mutate((prev)=>({ ...prev, todayLayout: { v: LAYOUT_V, order: nextOrder, hidden: nextHidden } }));
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const shown = (key) => !hidden.includes(key);

  // ----- 단백질 -----
  const p0 = Math.round(proteinSum);
  const pLeft = target ? Math.ceil(target.low - proteinSum) : null;
  const heroTitle = !target ? `단백질 ${p0}g` : pLeft > 0 ? `단백질 ${pLeft}g 남음` : "단백질 목표 달성";
  const heroSub = !target ? null
    : pLeft > 0 ? (p0 > 0 ? `목표 ${target.low}~${target.high}g 중 ${p0}g 걸었어요` : `목표 ${target.low}~${target.high}g, 첫 원판을 걸어 볼까요?`)
    : p0 > target.low ? `${p0}g, 목표보다 ${p0-target.low}g 더 걸었어요` : `${p0}g을 딱 채웠어요`;

  const addFoodsHere = (items)=>updateDay(k,{foods:[...day.foods, ...items], water:(day.water||0)+extraWater(items)});
  const removeFoodHere = (id)=>{ const f=day.foods.find(x=>x.id===id);
    updateDay(k,{foods:day.foods.filter(x=>x.id!==id)}, f?`"${f.name}"`:"음식"); };

  const macros = [["탄수", carbsSum, mt?mt.carb:null, false], ["지방", fatSum, mt?mt.fat:null, false], ["당류", sugarSum, mt?mt.sugar:null, true]];

  // ----- 할 일: 기한 있는 것(항상) + 계획(숨길 수 있음) -----
  const plansHere = shown("plan") ? todayPlans : [];
  const examsHere = shown("plan") ? examsSoon.slice(0, 3) : [];
  const todoNode = (dues.length>0 || dueDone || plansHere.length>0 || examsHere.length>0) && (
    <section style={{ padding:"28px 22px 4px" }}>
      <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", gap:12 }}>
        <h2 style={{ ...disp, fontSize:22 }}>오늘 할 일</h2>
        {examsHere.length>0 && (
          <span style={{ fontSize:14, color:C.muted, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
            {examsHere[0].plan.title} <b style={{ color:C.accent, fontWeight:700 }}>{leftText(examsHere[0].d)}</b></span>
        )}
      </div>
      {examsHere.slice(1).map(({plan,d})=>(
        <div key={plan.id} style={{ textAlign:"right", fontSize:14, color:C.muted, marginTop:4, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
          {plan.title} <b style={{ color:C.accent, fontWeight:700 }}>{leftText(d)}</b></div>
      ))}
      <div style={{ marginTop:8 }}>
        {dues.map(({dateKey,plan,d})=>(
          <TodoRow key={plan.id} label={`${plan.title} 완료`} title={plan.title} note={plan.note} right={byText(dateKey, d)} urgent={d<=2}
            onClick={()=>{ setDue(dateKey, plan.id, true); setDueDone({ dateKey, id:plan.id, title:plan.title }); }} />
        ))}
        {dueDone && (
          <div style={{ display:"flex", alignItems:"center", gap:10, fontSize:14, color:C.muted, minHeight:48 }}>
            <span style={{ flex:1, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{dueDone.title} 완료</span>
            <button onClick={()=>{ setDue(dueDone.dateKey, dueDone.id, false); setDueDone(null); }}
              style={{ background:C.surface2, border:"none", color:C.text, borderRadius:6, minHeight:38, padding:"0 14px", fontSize:13, fontWeight:600, cursor:"pointer", flexShrink:0 }}>되돌리기</button>
          </div>
        )}
        {plansHere.map((p)=>{
          const now = new Date(), st = planDate(k, p.start);
          const soon = !p.allDay && !p.done && st>now && (st-now) < 2*60*60*1000;
          const past = !p.allDay && !p.done && st<now;
          return <TodoRow key={p.id} title={p.title} note={p.note} done={!!p.done} urgent={soon} onClick={()=>togglePlanDone(p.id)}
            right={p.allDay ? "하루 종일" : `${clockText(p.start)}${past?" 지남":""}`} />;
        })}
      </div>
      {studyToday>0 && <div style={{ fontSize:14, color:C.muted, padding:"6px 0" }}>오늘 공부 <b style={{ color:STUDY_ACCENT }}>{fmtMin(studyToday)}</b></div>}
      {examsHere.length>0 && !busyOn && (
        <button onClick={()=>showTile("recovery")} style={{ background:"none", border:"none", padding:0, minHeight:44, color:C.muted, fontSize:14, cursor:"pointer", textDecoration:"underline", textUnderlineOffset:4 }}>
          운동을 줄일 거면 바쁜 주간 켜기</button>
      )}
    </section>
  );

  // ----- 타일 -----
  const partText = Object.entries(day.partSets||{}).filter(([,v])=>num(v)>0).map(([p,v])=>`${p} ${v}`).join(", ");
  const hasWorkout = !!(t || day.mainLift?.name || day.cardio || day.lifts.length>0 || partText);
  const week7Water = days.map(dk=>num(data.schedule[dk]?.water)*0.25);
  const wPast = week7Water.slice(0,-1).filter(v=>v>0);   // 오늘은 아직 마시는 중이라 뺀다
  const waterAvg = wPast.length ? wPast.reduce((a,b)=>a+b,0)/wPast.length : null;
  const avgLine = (left, right, col) => (
    <div style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:C.muted, margin:"18px 0 6px" }}>
      <span>{left}</span>{right && <span>하루 평균 <b style={{ color:col }}>{right}</b></span>}</div>
  );
  const tileDefs = {
    quick: { title:"운동 기록", summary: hasWorkout ? [t ? t.label : null, partText || day.mainLift?.name, day.cardio ? `유산소 ${cardioMin(day.cardio)}분` : null].filter(Boolean).join(", ") : "아직 없음",
      body: (<>
        {hasWorkout && (
          <Card>
            <Row><span style={lbl}>오늘 한 운동</span>
              <span style={{ fontSize:14, fontWeight:700, color:t?t.color:C.text }}>{t ? (day.type==="custom"&&day.parts.length?day.parts.join(", "):t.label) : ""}</span></Row>
            <div style={{ marginTop:4 }}>
            {cardioItems(day.cardio).map((c)=>{ const burn = cardioOneKcal(c, weight); return <div key={c.type} style={{ fontSize:14, lineHeight:1.5, color:cardioInfo(c.type).color, fontWeight:600 }}>
              유산소 · {cardioInfo(c.type).label} {num(c.min)}분 {burn>0 ? `· ${num(c.kcal)>0?"":"약 "}${burn}kcal` : ""}</div>; })}
            {Object.keys(day.partSets||{}).length>0 && (
              <div style={{ fontSize:14, marginTop:day.cardio?6:0 }}>
                <b style={{ color:C.accent }}>부위</b>{" "}
                <span style={{ color:C.muted }}>{Object.entries(day.partSets).map(([p,s])=>`${p} ${s}세트`).join(" · ")}</span>
              </div>
            )}
            {day.lifts.map((l)=>(
              <div key={l.id} style={{ fontSize:14, marginTop:6 }}>
                <b>{l.name}</b> <span style={{ color:C.muted }}>{l.sets.map((s)=>`${s.w}×${s.r}`).join(", ")}</span>
              </div>
            ))}
            </div>
          </Card>
        )}
        <Card>
          <Row><span style={lbl}>운동 기록하기</span>
            {day.mainLift?.name && <span style={{ fontSize:13, color:C.accent, fontWeight:600 }}>{day.mainLift.name} {day.mainLift.w}kg×{day.mainLift.r}</span>}
          </Row>
          <div style={{ marginTop:10 }}>
            <QuickWorkoutBlock partSets={day.partSets} mainLift={day.mainLift}
              onChangePartSets={(v)=>updateDay(k,{partSets:v})}
              onChangeMainLift={(v)=>updateDay(k,{mainLift:v})} schedule={data.schedule} />
            <div style={{ fontSize:12, color:C.muted, margin:"16px 0 6px" }}>유산소</div>
            <CardioBlock value={day.cardio} onChange={(v)=>updateDay(k,{cardio:v})} schedule={data.schedule} dateKey={k} weight={weight} />
          </div>
          {day.mainLift?.name && (()=>{
            const hist = mainLiftHistory(data.schedule, day.mainLift.name);
            return hist.length>=2 ? (<>
              <div style={{ fontSize:12, color:C.muted, margin:"14px 0 2px" }}>{day.mainLift.name} 추이</div>
              <LineChart points={hist} color={C.accent} unit="kg" />
            </>) : null;
          })()}
        </Card>
      </>) },
    recovery: { title:"회복과 목표", tone:restTone,
      summary:`7일 ${workoutDays}회, ${busy.active?"바쁜 주간":restLevel==="bad"?"휴식 필요":restLevel==="warn"?"주의":"회복 양호"}`,
      body: <RecoveryCard schedule={data.schedule} weekGoals={data.weekGoals} mutate={mutate} days={days} measurements={data.measurements} data={data} weight={weight} /> },
    mind: { title:"컨디션과 수면", tone: todaySleep ? null : C.accent,
      summary: !todaySleep ? "어젯밤 수면 적기" : [todaySleep.hours ? `수면 ${todaySleep.hours}시간` : null,
        day.mood ? MOODS.find(m=>m.v===day.mood)?.label : null,
        data.habits.length>0 ? `습관 ${Object.values(day.habitLog||{}).filter(Boolean).length}/${data.habits.length}` : null].filter(Boolean).join(", ") || "기록함",
      body: (<>
        {/* 수면 · 컨디션 */}
        <Card>
          <Row><span style={lbl}>수면 · 컨디션</span>
            {todaySleep?.condition && <span style={{ fontSize:13, color:SLEEP_ACCENT, fontWeight:600 }}>{CONDITION_LABELS[todaySleep.condition]}</span>}
          </Row>
          <SleepBlock value={todaySleep} onChange={(v)=>updateDay(k,{sleep:v})} />
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:C.muted, margin:"14px 0 4px" }}>
            <span>최근 7일 수면 (시간)</span>
            {sleepAvg!=null && <span>하루 평균 <b style={{ color:SLEEP_ACCENT }}>{Math.floor(sleepAvg/60)}시간{sleepAvg%60?` ${sleepAvg%60}분`:""}</b></span>}
          </div>
          <Bars7 values={sleepByDay} color={SLEEP_ACCENT} />
        </Card>
  
        {/* 기분 */}
        <Card>
          <Row><span style={lbl}>오늘 기분</span>
            {day.mood && <span style={{ fontSize:13, color:C.muted }}>{MOODS.find(m=>m.v===day.mood)?.label}</span>}
          </Row>
          <div style={{ display:"flex", gap:6, marginTop:10 }}>
            {MOODS.map((m)=>(
              <button key={m.v} onClick={()=>updateDay(k,{mood: day.mood===m.v?null:m.v})} style={{
                flex:1, padding:"10px 0", borderRadius:8, cursor:"pointer", transition:"all .2s",
                border:`1.5px solid ${day.mood===m.v?m.color:"transparent"}`,
                background: day.mood===m.v?tint(m.color,0.15):C.surface2,
                display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
                <span style={{ fontSize:22, filter:day.mood===m.v?"none":"grayscale(0.4)" }}>{m.emoji}</span>
                <span style={{ fontSize:11, color:day.mood===m.v?m.color:C.muted, fontWeight:600 }}>{m.label}</span>
              </button>
            ))}
          </div>
        </Card>
  
        {/* 습관 트래커 */}
        <Card>
          <Row><span style={lbl}>습관</span>
            {data.habits.length>0 && <span style={{ fontSize:13, color:C.muted }}>{Object.values(day.habitLog||{}).filter(Boolean).length}/{data.habits.length} 완료</span>}
          </Row>
          <HabitTracker habits={data.habits} log={day.habitLog||{}}
            onToggle={(id)=>updateDay(k,{ habitLog:{ ...(day.habitLog||{}), [id]: !(day.habitLog||{})[id] } })}
            onAddHabit={(name,emoji)=>mutate((prev)=>({ ...prev, habits:[...prev.habits, { id:uid(), name, emoji }] }))}
            onRemoveHabit={(id)=>{ const h=(data.habits||[]).find(x=>x.id===id);
              mutate((prev)=>({ ...prev, habits:prev.habits.filter(x=>x.id!==id) }), h?`습관 "${h.name}"`:"습관"); }} />
        </Card>
  
        {/* 한 줄 일기 */}
        <Card>
          <Row><span style={lbl}>한 줄 일기</span></Row>
          <textarea value={day.diary||""} onChange={(e)=>updateDay(k,{diary:e.target.value})} rows={2}
            placeholder="오늘 하루 어땠나요? 기록해두면 나중에 돌아보기 좋아요."
            style={{...inp, width:"100%", boxSizing:"border-box", resize:"none", lineHeight:1.5, marginTop:10, fontFamily:"inherit"}} />
        </Card>
      </>) },
    steps: { title:"걸음수", summary: day.steps>0 ? `${num(day.steps).toLocaleString()}보` : "입력하기",
      body: (
        <Card>
          {/* 걸음수 → 소모 칼로리 */}
          <div style={{ marginTop:0 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:9 }}>
              <span style={{ fontSize:13, fontWeight:700, color:C.muted }}>걸음수</span>
              {stepsKcal>0 && <span style={{ fontSize:13, fontWeight:700, color:"#4FC27E" }}>≈ {stepsKcal}kcal 소모</span>}
            </div>
            <div style={{ display:"flex", gap:7, alignItems:"center" }}>
              <div style={{ flex:1, minWidth:0, display:"flex", alignItems:"center", background:C.surface2, borderRadius:6, padding:"0 12px" }}>
                <input value={day.steps ? String(day.steps) : ""} onChange={(e)=>updateDay(k,{steps:Math.max(0,Math.min(100000,Math.round(num(e.target.value.replace(/[^0-9]/g,"")))))})}
                  inputMode="numeric" placeholder="0"
                  style={{ flex:1, minWidth:0, background:"none", border:"none", outline:"none", color:C.text, fontSize:18, fontWeight:700, padding:"11px 0" }} />
                <span style={{ fontSize:13, color:C.muted, fontWeight:600 }}>보</span>
              </div>
              <div style={{ display:"flex", gap:5 }}>
                {[1000,3000,5000].map((n)=>(
                  <button key={n} onClick={()=>updateDay(k,{steps:(num(day.steps)||0)+n})}
                    style={{...chip(false,"#4FC27E"), padding:"9px 9px", fontSize:12}}>+{n/1000}천</button>
                ))}
              </div>
            </div>
            {day.steps>0 ? (
              <div style={{ fontSize:11, color:C.muted, marginTop:7, lineHeight:1.5 }}>
                {weight?`체중 ${weight}kg`:"체중 70kg 가정"} 기준 걷기 소모량이에요. 위 칼로리에 이미 반영돼 있어요.
                <button onClick={()=>updateDay(k,{steps:0})} style={{ background:"none", border:"none", color:C.danger, fontSize:11, fontWeight:600, cursor:"pointer", padding:"0 0 0 6px" }}>지우기</button>
              </div>
            ) : (
              <div style={{ fontSize:11, color:C.muted, marginTop:7, lineHeight:1.5 }}>
                휴대폰 건강앱의 걸음수를 입력하면 소모 칼로리로 자동 계산돼요.
              </div>
            )}
          </div>
          {/* 주간 칼로리 뱅킹 — 하루 넘겨도 주 단위로 보면 만회 가능 */}
          {(()=>{
            const bank = calorieBank(data.schedule, weight, tdee, surplus);
            if (!bank || bank.logged < 2) return null;
            const over = bank.diff > 0;
            const col = bank.onTrack ? C.good : over ? C.amber : "#7FAEFF";
            return (
              <div style={{ marginTop:12, padding:"10px 12px", borderRadius:6,
                background:tint(col,0.09), border:`1px solid ${tint(col,0.3)}` }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
                  <span style={{ fontSize:12, color:C.muted, fontWeight:600 }}>이번 주 누적 <span style={{ fontWeight:400 }}>(어제까지)</span></span>
                  <span style={{ fontSize:13, fontWeight:700, color:col }}>
                    {over?"+":""}{bank.diff}kcal
                  </span>
                </div>
                <div style={{ fontSize:12, color:C.muted, marginTop:5, lineHeight:1.6 }}>
                  {bank.onTrack
                    ? "주간 평균이 목표에 잘 맞고 있어요"
                    : bank.remain > 0 && bank.unrealistic
                      ? `남은 ${bank.remain}일에 몰아서 맞추긴 무리예요. 남은 날은 평소 목표(${bank.goalPerDay}kcal)대로 드세요.`
                    : bank.remain > 0
                      ? `오늘 포함 남은 ${bank.remain}일 동안 하루 ${bank.perRemain}kcal씩 먹으면 주간 목표에 맞아요.`
                      : over ? "이번 주는 목표보다 많이 먹었어요. 다음 주에 조절해봐요."
                             : "이번 주는 목표보다 적게 먹었어요. 벌크 중이면 조금 더 채워보세요."}
                </div>
              </div>
            );
          })()}
  
        </Card>) },
    report: { title:"이번 주 리포트", summary:`운동 ${workoutDays}일`,
      body: (
        <Card>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10 }}>
              <ReportItem label="운동일" value={`${workoutDays}/7`} color={C.good} />
              <ReportItem label="유산소" value={`${cardioSessions}/${cardioGoalOf(data)}번`} color={cardioSessions>=cardioGoalOf(data)?C.good:C.amber} />
              <ReportItem label="평균 단백질" value={`${avgProtein}g`} color={C.good} />
              <ReportItem label="평균 칼로리" value={avgNet!=null?`${avgNet>=0?"+":""}${avgNet}`:"—"} color={avgNet!=null&&avgNet>=0?C.good:C.danger} />
              {studying && <ReportItem label="공부시간" value={fmtMin(weekStudyMin)} color={STUDY_ACCENT} />}
              <ReportItem label="체중 변화" value={weightDiff!=null?`${weightDiff>=0?"+":""}${weightDiff.toFixed(1)}kg`:"—"} color={weightDiff!=null&&weightDiff>=0?C.accent:C.info} />
            </div>
        </Card>) },
    week: { title:"최근 7일", summary:`단백질 평균 ${avgProtein}g`,
      body: (
        <Card>
          {avgLine("최근 7일 단백질", `${avgProtein}g`, C.good)}
          <Bars7 values={proteinByDay} color={C.good} target={target?target.low:null} suffix="g" />
          {avgLine("최근 7일 물 (L)", waterAvg!=null ? `${waterAvg.toFixed(1)}L` : null, C.info)}
          <Bars7 values={week7Water} color={C.info} />
          <MacroRatio carbs={carbsSum} protein={proteinSum} fat={fatSum}
            goal={(()=>{ const g = MACRO_GOALS[data.profile.macroGoal] || MACRO_GOALS.lean;
              // 체중·유지 칼로리를 알면 g/kg 목표에서 나온 실제 비율로 비교한다
              return mt && mt.pct ? { ...g, ...mt.pct } : g; })()} />
  
        </Card>) },
  };

  // 순서대로 그리되, 이웃한 타일은 두 칸 묶음으로 모은다
  const nodes = [];
  let run = [];
  const flush = () => { if (run.length) { nodes.push(<Tiles key={"t-"+run[0].k} tiles={run} openKey={openTile} setOpenKey={setOpenTile} />); run = []; } };
  let todoPlaced = false;
  for (const key of order) {
    if (TILE_KEYS.includes(key)) { if (shown(key)) run.push({ k:key, ...tileDefs[key] }); continue; }
    flush();
    if (key==="plan") { if (todoNode) nodes.push(<Fragment key="plan">{todoNode}</Fragment>); todoPlaced = true; }
    else if (!shown(key)) continue;
    else if (key==="macro") nodes.push(
      <Fragment key="macro">
        <section style={{ padding:"4px 22px 0" }}>
          <h1 style={{ ...disp, fontSize:"min(40px, 10.2vw)", lineHeight:1.15, wordBreak:"keep-all" }}>{heroTitle}</h1>
          {heroSub ? <p style={{ marginTop:6, fontSize:15, color:C.muted }}>{heroSub}</p>
            : <button onClick={()=>goToTab("body")} style={{ background:"none", border:"none", padding:0, minHeight:44, color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>몸 탭에서 몸무게를 넣으면 목표가 생겨요</button>}
        </section>
        <Barbell foods={day.foods} target={target} selected={openFood} onSelect={pickFood} onAdd={()=>setFoodSheet(true)} />
      </Fragment>);
    else if (key==="food") { if (day.foods.length) nodes.push(
      <FoodPlateList key="food" foods={day.foods} openId={openFood} setOpenId={setOpenFood} removeFood={removeFoodHere}
        updateFood={(id,patch)=>updateDay(k,{foods:day.foods.map(f=>f.id===id?{...f,...patch}:f)})}
        changeAmount={(id, next)=>updateDay(k, changeFoodAmount(day, id, next))} customFoods={customFoods} kcalGoal={tdee!=null ? Math.round(tdee + surplus + kcalOut) : null} proteinGoal={target ? target.low : null} {...favProps} />); }
    else if (key==="kcal" || (key==="water" && !shown("kcal"))) nodes.push(
      <EnergyPanel key={key} showKcal={key==="kcal"} showWater={shown("water")} tdee={tdee} net={net} surplus={surplus} kcalIn={kcalIn} kcalOut={kcalOut}
        macros={macros} cups={num(day.water)} onWater={(v)=>updateDay(k,{water:v})} goBody={()=>goToTab("body")} />);
  }
  flush();
  if (!todoPlaced && todoNode) nodes.push(<Fragment key="plan">{todoNode}</Fragment>);

  // 해당될 때만 뜨는 상태 한 줄
  const mr = measureReminder(data.measurements);
  // 기록은 이 폰에만 있다. 일주일 넘게 쌓였는데 백업이 없거나 2주가 지났으면 알린다 (GitHub 동기화를 켰으면 필요 없음)
  const backupAgo = data.lastBackupAt ? Math.floor((Date.now()-data.lastBackupAt)/86400000) : null;
  const needBackup = !synced && Object.keys(data.schedule).length>=7 && (backupAgo==null || backupAgo>=14);
  const status = [
    busy.active && { key:"busy", text:`바쁜 주간 주 ${busy.active.sessions}회, ${busy.daysLeft<=1?"오늘까지":`${busy.daysLeft-1}일 남음`}`, go:()=>showTile("recovery") },
    busy.recovery && { key:"recov", text:"복귀 주간", go:()=>showTile("recovery") },
    proteinStreak>=2 && { key:"p", text:`단백질 ${proteinStreak}일 연속` },
    wk.streak>=2 && { key:"w", text:`주간 운동 목표 ${wk.streak}주 연속` },
    (mr.never || mr.due || mr.soon) && { key:"inbody", hot:true, go:()=>goToTab("body","measure"),
      text: mr.never ? "인바디 기록 없음" : mr.daysAgo===MEASURE_INTERVAL ? "인바디 잴 때예요" : mr.due ? `인바디 ${mr.daysAgo}일 전에 쟀어요` : "내일 인바디 잴 때" },
    needBackup && { key:"backup", hot:true, go:()=>goToTab("body","backup"), text: backupAgo==null ? "백업한 적 없어요" : `백업한 지 ${backupAgo}일` },
  ].filter(Boolean);

  const iconBtn = { width:44, height:44, border:"none", background:"none", color:C.muted, display:"grid", placeItems:"center", cursor:"pointer", padding:0 };
  return (
    <div style={{ paddingBottom:COMPOSER_H-12 }}>
      <Confetti fire={confettiKey} />
      <header style={{ display:"flex", alignItems:"center", padding:"14px 10px 0 22px" }}>
        <span style={{ flex:1, fontSize:15, color:C.muted }}>{dt.getMonth()+1}월 {dt.getDate()}일 {WEEKDAYS[dt.getDay()]}요일</span>
        <button onClick={()=>setSearchOpen(true)} aria-label="기록 검색" style={iconBtn}><Icon name="search" /></button>
        <button onClick={()=>setSettingsOpen(true)} aria-label="설정" style={iconBtn}><Icon name="sliders" /></button>
      </header>
      {status.length>0 && (
        <div style={{ display:"flex", gap:6, flexWrap:"wrap", padding:"2px 22px 10px" }}>
          {status.map((x)=> x.go
            ? <button key={x.key} onClick={x.go} style={{ border:"none", borderRadius:5, background:C.surface, color:x.hot?C.accent:C.text, fontSize:13, fontWeight:600, minHeight:32, padding:"0 10px", cursor:"pointer" }}>{x.text}</button>
            : <span key={x.key} style={{ borderRadius:5, background:C.surface, color:C.text, fontSize:13, fontWeight:600, minHeight:32, padding:"0 10px", display:"inline-flex", alignItems:"center" }}>{x.text}</span>)}
        </div>
      )}

      {/* 첫 실행 안내 — 아직 아무것도 없을 때만 */}
      {isFirstRun && (
        <div style={{ padding:"0 16px 16px" }}><Card>
          <div style={{ fontSize:16, fontWeight:700, marginBottom:6 }}>처음이시죠?</div>
          <div style={{ fontSize:13, color:C.muted, lineHeight:1.7 }}>
            세 가지만 해두면 나머지가 알아서 계산돼요.
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8, marginTop:12 }}>
            {[
              ["1", "몸 탭에서 키·나이·체중 넣기", "단백질 목표와 칼로리가 자동으로 잡혀요", C.info],
              ["2", "아래 입력칸에 먹은 것 적기", '"닭가슴살 200g, 밥"처럼 적으면 원판이 걸려요', C.good],
              ["3", "운동한 부위와 세트수 남기기", "통계·캘린더가 저절로 채워져요", C.accent],
            ].map(([n,title,desc,col])=>(
              <div key={n} style={{ display:"flex", gap:10, alignItems:"flex-start", background:C.surface2,
                borderRadius:6, padding:"11px 12px" }}>
                <span style={{ width:20, height:20, borderRadius:"50%", background:tint(col,0.2), color:col,
                  fontSize:12, fontWeight:700, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>{n}</span>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:600 }}>{title}</div>
                  <div style={{ fontSize:12, color:C.muted, marginTop:2, lineHeight:1.5 }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize:11, color:C.muted, marginTop:11, lineHeight:1.55 }}>
            기록은 이 휴대폰에 저장돼요. 몸 탭에서 <b style={{color:C.text}}>백업 파일</b>을 한 번 저장해두면 폰이 바뀌어도 안전해요.
          </div>
        </Card></div>
      )}

      {nodes}

      <Composer onOpen={()=>setFoodSheet(true)} onScan={()=>goToTab("foods","label")} onQuick={onQuick} />
      {foodSheet && (
        <FoodSheet onClose={()=>setFoodSheet(false)} onAdd={addFoodsHere} apiKey={apiKey} customFoods={customFoods} favorites={favProps.favorites} schedule={data.schedule}
          goFoods={()=>{ setFoodSheet(false); goToTab("foods"); }} />
      )}
      {searchOpen && (
        <SearchSheet data={data} onClose={()=>setSearchOpen(false)} goToTab={goToTab} />
      )}
      {settingsOpen && (
        <SettingsSheet onClose={()=>setSettingsOpen(false)} onLayout={()=>setLayoutOpen(true)}
          goToTab={goToTab} hiddenCount={hidden.length}
          toeic={data.showToeic} setToeic={(on)=>mutate((prev)=>({ ...prev, showToeic:on }))} />
      )}
      {layoutOpen && (
        <LayoutSheet order={order} hidden={hidden}
          onChange={(o,h)=>saveLayout(o,h)} onClose={()=>setLayoutOpen(false)} />
      )}
    </div>
  );
}

// ================= 캘린더 =================
// 히트맵 — 최근 26주 운동 강도를 잔디처럼. 1년치 패턴이 한 화면에 들어온다

// 최근 7일 부위별 세트 균형 — 세트 수를 비교해 부족한 부위를 한두 줄로 알려준다.
// 기록이 적을 땐 판단하기 이르므로 7일 합계 12세트 이상일 때만 경고한다.
const partBalance = (schedule, days) => {
  const by = {};
  for (const kk of days) for (const [p, v] of Object.entries(schedule[kk]?.partSets || {})) by[p] = (by[p] || 0) + num(v);
  const g = (...ps) => ps.reduce((a, p) => a + (by[p] || 0), 0);
  const total = g(...Object.keys(by));
  const chest = g("가슴", "가슴안쪽"), back = g("등");
  const push = g("가슴", "가슴안쪽", "어깨", "삼두"), pull = g("등", "후면어깨", "이두");
  const legs = g("하체", "둔근");
  const warns = [];
  if (total >= 12) {
    let pairDone = false;
    if (Math.max(chest, back) >= 6 && Math.min(chest, back) * 1.5 <= Math.max(chest, back)) {
      warns.push(chest > back ? `가슴 ${chest}세트, 등 ${back}세트 → 등 부족` : `등 ${back}세트, 가슴 ${chest}세트 → 가슴 부족`);
      pairDone = true;
    }
    if (!pairDone && Math.max(push, pull) >= 8 && Math.min(push, pull) * 1.5 <= Math.max(push, pull))
      warns.push(push > pull ? `밀기 ${push}세트, 당기기 ${pull}세트 → 당기기(등·이두) 부족` : `당기기 ${pull}세트, 밀기 ${push}세트 → 밀기(가슴·어깨·삼두) 부족`);
    if (legs / total < 0.2) warns.push(`하체 ${legs}세트 (전체의 ${Math.round(legs / total * 100)}%) → 하체 부족`);
    if (g("어깨") >= 6 && !g("후면어깨")) warns.push(`어깨 ${g("어깨")}세트인데 후면어깨 0세트 → 후면어깨도 챙기기`);
  }
  const list = Object.entries(by).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1]);
  return { total, list, warns };
};

const deloadState = (schedule) => {
  const weeks = [];
  for (let w = 0; w < 10; w++) {
    let sets = 0, days = 0;
    for (let d = 0; d < 7; d++) {
      const dt = new Date(); dt.setDate(dt.getDate() - (w*7 + d));
      const kk = keyOf(dt.getFullYear(), dt.getMonth(), dt.getDate());
      const t = partBreakdown(schedule[kk]?.partSets).total;
      sets += t; if (didWorkout(schedule[kk])) days++;
    }
    weeks.push({ sets, days });
  }
  // 주 3회 이상 + 30세트 이상이면 "고강도 주"로 본다
  const isHard = (w)=> w.days >= 3 && w.sets >= 30;
  let streak = 0;
  for (const w of weeks) { if (isHard(w)) streak++; else break; }
  // 최근 주 볼륨이 직전 대비 크게 낮으면 이미 디로드 중
  const recentlyDeloaded = weeks.length>1 && weeks[0].sets>0 && weeks[1].sets>0
    && weeks[0].sets < weeks[1].sets * 0.6;
  return {
    hardWeeks: streak,
    recentlyDeloaded,
    due: streak >= 6 && !recentlyDeloaded,
    soon: streak === 5 && !recentlyDeloaded,
    avgSets: Math.round(weeks.slice(0,4).reduce((a,w)=>a+w.sets,0)/4),
  };
};

// 체성분 분석이 쓸모 있으려면 정기 측정이 필요하다. 2주 기준으로 알린다(2~3주 간격이어도 분석은 된다).

const measureReminder = (measurements) => {
  const list = [...(measurements||[])].sort((a,b)=>a.date.localeCompare(b.date));
  if (list.length === 0) return { never:true, daysAgo:null, due:true };
  const last = list[list.length-1];
  const t = new Date(); t.setHours(0,0,0,0);
  const daysAgo = Math.round((t - new Date(last.date+"T00:00:00")) / 86400000);
  // 2주 기준. 아직이면 며칠 남았는지, 지났으면 며칠 지났는지 알려준다.
  const left = MEASURE_INTERVAL - daysAgo;
  return { never:false, daysAgo, lastDate:last.date, due: daysAgo >= MEASURE_INTERVAL, soon: left === 1, left };
};

// 칼로리 뱅킹 — 하루 초과해도 주간 평균으로 보면 괜찮은 경우가 많다.
// 하루 망쳤다고 포기하지 않게, 남은 날에 얼마씩 먹으면 되는지 알려준다.

const calorieBank = (schedule, weight, tdee, surplus) => {
  if (tdee == null) return null;
  const goalPerDay = tdee + num(surplus);
  const t = new Date(); t.setHours(0,0,0,0);
  const dow = t.getDay();                 // 0=일
  // 오늘은 아직 다 안 먹었으니 계산에서 뺀다. 넣으면 아침마다 '수천 kcal 부족'으로 나온다.
  const elapsed = dow;                    // 어제까지 지난 일수
  const remain = 7 - elapsed;             // 오늘 포함 남은 날
  let net = 0, logged = 0;
  for (let i = 0; i < elapsed; i++) {
    const d = new Date(t); d.setDate(t.getDate() - (elapsed-1-i));
    const kk = keyOf(d.getFullYear(), d.getMonth(), d.getDate());
    const e = schedule[kk];
    const foods = e?.foods || [];
    if (foods.length === 0) continue;
    logged++;
    const inK = foods.reduce((sm,f)=>sm+num(f.kcal),0);
    const out = burnedKcal(e, weight);
    net += (inK - out) - goalPerDay;      // 목표 대비 초과(+)/부족(-)
  }
  if (logged === 0) return null;
  const perRemain = remain > 0 ? Math.round(goalPerDay - net/remain) : null;
  // 남은 날로 몰아서 맞추기엔 무리인 값(목표의 ±35% 밖)이면 숫자 대신 안내만 한다
  const unrealistic = perRemain != null && (perRemain < goalPerDay * 0.65 || perRemain > goalPerDay * 1.35);
  return {
    diff: Math.round(net), logged, remain, goalPerDay, unrealistic,
    perRemain,                            // 남은 날 하루 권장 섭취
    onTrack: Math.abs(net) <= goalPerDay * 0.15,
  };
};

// ===== 회복 상태 (로컬 판단) =====
// 벌크 중엔 과훈련이 쉬워서, 연속 운동일·수면·볼륨을 함께 본다.

const recoveryState = (schedule, weightAvgSleep) => {
  const t = new Date(); t.setHours(0,0,0,0);
  // 오늘부터 거꾸로 연속 운동일
  let streak = 0;
  for (let i=0; i<21; i++) {
    const d = new Date(t); d.setDate(t.getDate()-i);
    const kk = keyOf(d.getFullYear(), d.getMonth(), d.getDate());
    if (didWorkout(schedule[kk])) streak++;
    else break;
  }
  // 최근 7일 볼륨·수면
  const days = lastNDays(7);
  const sets = days.reduce((sm,kk)=> sm + partBreakdown(schedule[kk]?.partSets).total, 0);
  const sleeps = days.map(kk=>num(schedule[kk]?.sleep?.hours)).filter(v=>v>0);
  const avgSleep = sleeps.length ? rd1(sleeps.reduce((a,b)=>a+b,0)/sleeps.length) : null;
  const restDays = days.filter(kk=> !didWorkout(schedule[kk])).length;

  const flags = [];
  if (streak >= 6) flags.push({ tone:"bad", msg:`${streak}일 연속 운동했어요. 하루 쉬면 오히려 더 크게 성장해요.` });
  else if (streak === 5) flags.push({ tone:"warn", msg:"5일 연속이에요. 곧 하루 쉬어주는 게 좋아요." });
  if (avgSleep!=null && avgSleep < 6.5) flags.push({ tone:"bad", msg:`최근 수면이 평균 ${avgSleep}시간이에요. 근성장은 잘 때 일어나요.` });
  else if (avgSleep!=null && avgSleep < 7) flags.push({ tone:"warn", msg:`수면 평균 ${avgSleep}시간 — 7시간 이상이면 회복이 확실히 좋아져요.` });
  if (restDays === 0) flags.push({ tone:"warn", msg:"최근 7일 동안 쉬는 날이 없었어요." });
  if (sets > 0 && sets < 30 && restDays >= 5) flags.push({ tone:"warn", msg:"이번 주 볼륨이 적어요. 주 10~20세트/부위가 성장 구간이에요." });

  const level = flags.some(f=>f.tone==="bad") ? "bad" : flags.length ? "warn" : "good";
  return { streak, sets, avgSleep, restDays, flags, level };
};

// ===== 중량 성장 추적 (로컬 계산) =====
// 1RM 추정 — Epley 공식. 8회 이하에서 비교적 정확하다.

const mainLiftHistory = (schedule, name) => {
  const keys = Object.keys(schedule).filter((kk)=> schedule[kk].mainLift?.name===name && num(schedule[kk].mainLift.w)>0).sort();
  return keys.slice(-10).map((kk)=>({ label: kk.slice(5).replace("-","."), value: num(schedule[kk].mainLift.w) }));
};

// ================= 날짜 편집 =================

const HABIT_EMOJIS = ["✅","💊","🧘","📖","💧","🚭","🍺","🌙","🏃","🧴","🦷","☀️","💤","🥗"];

function HabitTracker({ habits, log, onToggle, onAddHabit, onRemoveHabit }) {
  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("✅");
  const [manage, setManage] = useState(false);
  const submit = () => { if(!name.trim()) return; onAddHabit(name.trim(), emoji); setName(""); setEmoji("✅"); setAddOpen(false); };
  return (
    <div style={{ marginTop:10 }}>
      {habits.length===0 ? (
        <div style={{ fontSize:13, color:C.muted, lineHeight:1.6, marginBottom:4 }}>
          매일 체크할 습관을 추가해보세요. 영양제, 스트레칭, 금주, 독서 등 뭐든지요.
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
          {habits.map((h)=>{
            const done = !!log[h.id];
            return (
              <div key={h.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderRadius:8, transition:"all .2s",
                background: done?tint(C.good,0.13):C.surface2, border:`1.5px solid ${done?C.good:"transparent"}`, cursor:"pointer" }}
                onClick={()=>!manage && onToggle(h.id)}>
                <span style={{ fontSize:18 }}>{h.emoji}</span>
                <span style={{ flex:1, fontSize:14, fontWeight:600, color:done?C.good:C.text, textDecoration:done&&!manage?"none":"none" }}>{h.name}</span>
                {manage ? (
                  <ConfirmX onConfirm={()=>onRemoveHabit(h.id)} label="습관 삭제" />
                ) : (
                  <div style={{ width:24, height:24, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center",
                    background:done?C.good:"transparent", border:`2px solid ${done?C.good:C.muted}`,
                    color:"#1D1F24", fontSize:14, fontWeight:700, transition:"all .2s" }}>{done?"✓":""}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display:"flex", gap:8, marginTop:10 }}>
        <button onClick={()=>{ setAddOpen(v=>!v); setManage(false); }} style={{ ...ghost, flex:1, fontSize:13, padding:"9px 0" }}>+ 습관 추가</button>
        {habits.length>0 && <button onClick={()=>{ setManage(v=>!v); setAddOpen(false); }} style={{ ...ghost, flex:1, fontSize:13, padding:"9px 0", color:manage?C.amber:C.muted, borderColor:manage?C.amber:C.line }}>{manage?"완료":"편집"}</button>}
      </div>

      {addOpen && (
        <div style={{ marginTop:8, background:C.surface2, borderRadius:8, padding:"12px" }}>
          <div style={{ fontSize:12, color:C.muted, fontWeight:600, marginBottom:6 }}>아이콘</div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>
            {HABIT_EMOJIS.map((em)=>(
              <button key={em} onClick={()=>setEmoji(em)} style={{ fontSize:18, padding:"5px 7px", borderRadius:6, cursor:"pointer",
                border:`1.5px solid ${emoji===em?C.good:"transparent"}`, background:emoji===em?tint(C.good,0.15):"transparent" }}>{em}</button>
            ))}
          </div>
          <input value={name} onChange={(e)=>setName(e.target.value)} placeholder="습관 이름 (예: 아침 스트레칭)"
            style={{...inp, width:"100%", boxSizing:"border-box", marginTop:10}} />
          <button onClick={submit} disabled={!name.trim()} style={{...primary(C.accent), width:"100%", marginTop:8, opacity:name.trim()?1:0.45}}>추가</button>
        </div>
      )}
    </div>
  );
}

// ================= 수면 · 컨디션 =================

// ================= 바쁜 주간 =================
const BUSY_COLOR = "#B9A2FF";
const BUSY_REASONS = ["시험", "과제", "기타"];
const fmtMD = (k)=> k ? `${Number(k.slice(5,7))}.${Number(k.slice(8))}` : "";

function BusyPanel({ data, mutate, weight }) {
  const bs = busyStatus(data);
  const tk = todayKey();
  const thisMon = mondayOf(tk);
  const [open, setOpen] = useState(false);
  // 금·토·일에 켜면 기본은 다음 주부터 (이번 주는 거의 지나갔으니까)
  const [startOpt, setStartOpt] = useState(()=> [0,5,6].includes(new Date().getDay()) ? "next" : "this");
  const [weeks, setWeeks] = useState(1);
  const [sessions, setSessions] = useState(2);
  const [reason, setReason] = useState("시험");
  const [cutEdit, setCutEdit] = useState(null);   // null = 자동 계산값 사용
  const [zero, setZero] = useState(true);
  const ns = normalSessions(data);
  const perSession = sessionKcal(weight);
  const autoCut = busyKcalCut(ns.n, sessions, weight);
  // 바쁜 주간 중엔 화면용 data의 잉여가 0으로 바뀌어 있으므로 원래 값(surplusReal)을 본다
  const realSurplus = num(data.profile.surplusReal ?? data.profile.surplus);
  const usage = busyUsage(data);
  const saveList = (fn)=> mutate((prev)=>({ ...prev, busyWeeks: fn(prev.busyWeeks||[]) }));
  const patchActive = (id, patch)=> saveList((l)=> l.map((p)=> p.id===id ? { ...p, ...patch } : p));

  const box = (col)=>({ marginTop:4, marginBottom:12, padding:"11px 12px", borderRadius:6,
    background:tint(col,0.09), border:`1px solid ${tint(col,0.35)}`, fontSize:12, lineHeight:1.6 });
  const smallBtn = (col)=>({ fontSize:12, fontWeight:700, padding:"6px 10px", borderRadius:6, cursor:"pointer",
    border:`1px solid ${tint(col,0.5)}`, background:tint(col,0.12), color:col });
  const usageLine = usage.busy >= 3 && (
    <div style={{ fontSize:12, color:C.amber, fontWeight:600, marginTop:6 }}>
      최근 8주 중 {usage.busy}주가 바쁜 주간 — 실제 평균 주 {usage.avg}회예요
    </div>
  );
  const cutTable = (
    <div style={{ fontSize:11, color:C.muted, marginTop:4 }}>
      평소 주 {ns.n}회{ns.from==="log" ? ` (최근 ${ns.weeks}주 기록)` : ns.from==="goal" ? " (주간 목표)" : " (기본값)"} 기준 · 웨이트 1회 ≈ {perSession}kcal
      <br />하루 유지 칼로리: {[4,3,2,1].filter((n)=>n<ns.n).map((n)=>`주 ${n}회 −${busyKcalCut(ns.n, n, weight)}`).join(" · ")}
      <br />걸음 수·유산소는 기록하면 따로 더해져요.
    </div>
  );

  // 진행 중
  if (bs.active) {
    const p = bs.active;
    const wk = weekStreak(data).cur;
    const endNow = ()=> saveList((l)=> {
      const y = addDaysKey(tk, -1);
      return y < p.start ? l.filter((x)=>x.id!==p.id) : l.map((x)=> x.id===p.id ? { ...x, end:y } : x);
    });
    return (
      <div style={box(BUSY_COLOR)}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
          <b style={{ color:BUSY_COLOR }}>바쁜 주간 {fmtMD(p.start)}~{fmtMD(p.end)}</b>
          <span style={{ fontSize:11, color:C.muted }}>{p.reason}</span>
        </div>
        <div style={{ marginTop:3 }}>
          이번 주 <b>{wk.done}/{wk.goal}회</b> — {wk.hit ? <span style={{ color:C.good, fontWeight:600 }}>✓ 주간 연속 유지</span>
            : <span style={{ color:C.amber, fontWeight:600 }}>{wk.goal-wk.done}회 더 하면 연속이 이어져요</span>}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:5, flexWrap:"wrap" }}>
          <span>유지 칼로리 −</span>
          <input value={p.kcalCut} inputMode="numeric"
            onChange={(e)=>patchActive(p.id, { kcalCut: Math.min(600, num(e.target.value.replace(/[^0-9]/g,""))) })}
            style={{...inp, width:52, padding:"3px 5px", textAlign:"center", fontSize:13}} />
          <span>kcal/일</span>
          {p.kcalCut !== busyKcalCut(ns.n, p.sessions, weight) && (
            <button onClick={()=>patchActive(p.id, { kcalCut: busyKcalCut(ns.n, p.sessions, weight) })}
              style={{ fontSize:11, color:C.muted, background:"none", border:"none", padding:0, textDecoration:"underline", cursor:"pointer" }}>
              추천값 {busyKcalCut(ns.n, p.sessions, weight)}으로
            </button>
          )}
        </div>
        {realSurplus > 0 && (
          <label style={{ display:"flex", alignItems:"center", gap:5, marginTop:4, cursor:"pointer" }}>
            <input type="checkbox" checked={!!p.zeroSurplus} onChange={(e)=>patchActive(p.id, { zeroSurplus:e.target.checked })}
              style={{ margin:0, accentColor:BUSY_COLOR }} />
            잉여 칼로리(+{realSurplus}) 잠시 0으로 — 공부하면서 지방만 붙는 걸 막아요
          </label>
        )}
        <div style={{ fontSize:11, color:C.muted, marginTop:4 }}>
          무게는 평소대로, 세트만 줄이면 1~2주는 근육·근력이 거의 그대로 유지돼요. 단백질 목표는 그대로예요.
        </div>
        <button onClick={endNow} style={{ ...smallBtn(C.muted), marginTop:8 }}>지금 끝내기</button>
        {usageLine}
      </div>
    );
  }

  // 예약됨
  if (bs.upcoming) {
    const p = bs.upcoming;
    return (
      <div style={box(BUSY_COLOR)}>
        <b style={{ color:BUSY_COLOR }}>바쁜 주간 예약 · {fmtMD(p.start)}~{fmtMD(p.end)}</b>
        <div>주 {p.sessions}회 목표 · 유지 칼로리 −{p.kcalCut}kcal/일{p.zeroSurplus ? " · 잉여 잠시 0" : ""} · {p.reason}</div>
        <button onClick={()=>saveList((l)=>l.filter((x)=>x.id!==p.id))} style={{ ...smallBtn(C.muted), marginTop:8 }}>예약 취소</button>
        {usageLine}
      </div>
    );
  }

  const recoveryBox = bs.recovery && (
    <div style={box(C.good)}>
      <b style={{ color:C.good }}>복귀 주간</b>
      <div>평소 무게의 90%, 세트는 2/3부터 시작하세요. 1~2주 쉬다 바로 풀볼륨을 하면 근육통이 크게 와요. 다음 주부터 평소 목표로 돌아가요.</div>
    </div>
  );

  // 켜기 설정
  const start = startOpt==="this" ? thisMon : addDaysKey(thisMon, 7);
  const left = busyStatus(data, start).leftWeeks;
  const maxW = Math.min(BUSY_MAX_WEEKS, left);
  const w = Math.min(weeks, Math.max(1, maxW));
  const end = addDaysKey(start, w*7-1);
  const overlap = (data.busyWeeks||[]).some((p)=> p.start <= end && p.end >= start);
  const can = maxW >= 1 && !overlap;
  const turnOn = ()=> {
    if (!can) return;
    saveList((l)=>[...l, { id:uid(), start, end, reason, sessions,
      kcalCut: cutEdit!=null ? cutEdit : autoCut, zeroSurplus: realSurplus>0 && zero }]);
    setOpen(false); setCutEdit(null);
  };
  return (
    <>
      {recoveryBox}
      {!open ? (
        <div style={{ marginBottom:12 }}>
          <button onClick={()=>setOpen(true)} style={{ ...smallBtn(BUSY_COLOR), width:"100%", padding:"8px 0" }}>
            바쁜 주간 켜기 <span style={{ fontWeight:600, opacity:0.8 }}>· 이번 학기 {bs.leftWeeks}주 남음</span>
          </button>
          {usageLine}
        </div>
      ) : (
        <div style={box(BUSY_COLOR)}>
          <b style={{ color:BUSY_COLOR }}>바쁜 주간</b>
          <div style={{ color:C.muted, fontSize:11 }}>목표를 낮출 뿐 면제는 아니에요. 그 주 목표를 못 채우면 주간 연속이 끊겨요.</div>
          {[
            ["시작", [["this",`이번 주 (${fmtMD(thisMon)}~)`],["next",`다음 주 (${fmtMD(addDaysKey(thisMon,7))}~)`]], startOpt, setStartOpt],
            ["기간", [[1,"1주"],[2,"2주"]], w, setWeeks],
            ["목표", [[2,"주 2회"],[3,"주 3회"],[4,"주 4회"]], sessions, (v)=>{ setSessions(v); setCutEdit(null); }],
            ["사유", BUSY_REASONS.map((r)=>[r,r]), reason, setReason],
          ].map(([label, opts, val, set])=>(
            <div key={label} style={{ display:"flex", alignItems:"center", gap:5, marginTop:7 }}>
              <span style={{ width:30, fontSize:12, color:C.muted, fontWeight:600 }}>{label}</span>
              {opts.map(([k,l])=>{
                const dis = label==="기간" && k > maxW;
                return (
                  <button key={k} disabled={dis} onClick={()=>set(k)}
                    style={{ ...chip(val===k, BUSY_COLOR), padding:"5px 9px", fontSize:12, opacity:dis?0.35:1 }}>{l}</button>
                );
              })}
            </div>
          ))}
          <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:9, flexWrap:"wrap" }}>
            <span style={{ fontWeight:600 }}>유지 칼로리 −</span>
            <input value={cutEdit!=null ? cutEdit : autoCut} inputMode="numeric"
              onChange={(e)=>setCutEdit(Math.min(600, num(e.target.value.replace(/[^0-9]/g,""))))}
              style={{...inp, width:52, padding:"3px 5px", textAlign:"center", fontSize:13}} />
            <span>kcal/일</span>
            {cutEdit==null ? <span style={{ fontSize:11, color:BUSY_COLOR, fontWeight:600 }}>추천값</span>
              : <button onClick={()=>setCutEdit(null)} style={{ fontSize:11, color:C.muted, background:"none", border:"none", padding:0, textDecoration:"underline", cursor:"pointer" }}>추천값 {autoCut}으로</button>}
          </div>
          {cutTable}
          {realSurplus > 0 && (
            <label style={{ display:"flex", alignItems:"center", gap:5, marginTop:7, cursor:"pointer" }}>
              <input type="checkbox" checked={zero} onChange={(e)=>setZero(e.target.checked)} style={{ margin:0, accentColor:BUSY_COLOR }} />
              잉여 칼로리(+{realSurplus}) 기간 동안 0으로
            </label>
          )}
          {!can && (
            <div style={{ fontSize:12, color:C.amber, fontWeight:600, marginTop:6 }}>
              {overlap ? "이미 잡힌 바쁜 주간과 겹쳐요." : `이번 학기 바쁜 주간을 다 썼어요 (학기당 4주).`}
            </div>
          )}
          <div style={{ display:"flex", gap:6, marginTop:9 }}>
            <button onClick={turnOn} disabled={!can} style={{ ...primary(BUSY_COLOR), flex:1, padding:"8px 0", opacity:can?1:0.45 }}>
              {fmtMD(start)}~{fmtMD(end)} 켜기
            </button>
            <button onClick={()=>{ setOpen(false); setCutEdit(null); }} style={{ ...ghost, padding:"8px 12px" }}>닫기</button>
          </div>
          {usageLine}
        </div>
      )}
    </>
  );
}

function RecoveryCard({ schedule, weekGoals, mutate, days, measurements, data, weight }) {
  const bs = busyStatus(data);
  const rec0 = recoveryState(schedule);
  // 바쁜 주간엔 '볼륨이 적다'는 경고를 내지 않는다 (줄이는 게 계획이니까)
  const rec = bs.active ? { ...rec0, flags: rec0.flags.filter((f)=>!f.msg.startsWith("이번 주 볼륨이 적어요")) } : rec0;
  if (bs.active && rec.flags.length !== rec0.flags.length) rec.level = rec.flags.some(f=>f.tone==="bad") ? "bad" : rec.flags.length ? "warn" : "good";
  const dl = deloadState(schedule);
  const mr = measureReminder(measurements);
  const rawW = num(weekGoals?.workouts), rawS = num(weekGoals?.sets);
  // 바쁜 주간: 횟수 = 그 기간 목표, 세트 = 평소의 1/3 / 복귀 주간: 횟수 3/4, 세트 2/3
  const mode = bs.active ? "busy" : bs.recovery ? "recovery" : "normal";
  const goalW = mode==="busy" ? num(bs.active.sessions)||2 : mode==="recovery" && rawW ? Math.max(1, Math.ceil(rawW*0.75)) : rawW;
  const goalS = mode==="busy" && rawS ? Math.round(rawS/3) : mode==="recovery" && rawS ? Math.round(rawS*2/3) : rawS;
  const doneW = days.filter(kk=>didWorkout(schedule[kk])).length;
  const doneS = days.reduce((sm,kk)=> sm + partBreakdown(schedule[kk]?.partSets).total, 0);
  const setGoal = (patch)=> mutate((prev)=>({ ...prev, weekGoals:{ ...(prev.weekGoals||{}), ...patch } }));
  const toneColor = { good:C.good, warn:C.amber, bad:C.danger };

  const bars = [
    { key:"workouts", label:"운동 횟수", done:doneW, goal:goalW, unit:"회", color:C.accent,
      onSet:(v)=>setGoal({ workouts: Math.max(0, Math.min(7, Math.round(num(v)))) }) },
    { key:"sets", label:"총 세트", done:doneS, goal:goalS, unit:"세트", color:C.info,
      onSet:(v)=>setGoal({ sets: Math.max(0, Math.min(500, Math.round(num(v)))) }) },
  ];

  return (
    <Card>
      <Row><span style={lbl}>회복 · 주간 목표</span>
        <span style={{ fontSize:12, fontWeight:700, color:toneColor[rec.level] }}>
          {rec.level==="good" ? "회복 양호" : rec.level==="warn" ? "주의" : "휴식 필요"}
        </span>
      </Row>

      {/* 주간 목표 진행 */}
      <div style={{ marginTop:12 }}>
        {bars.map((b)=>{
          const pct = b.goal>0 ? Math.min(100, Math.round(b.done/b.goal*100)) : 0;
          const hit = b.goal>0 && b.done>=b.goal;
          return (
            <div key={b.key} style={{ marginBottom:11 }}>
              <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:5 }}>
                <span style={{ fontSize:13, fontWeight:600 }}>{b.label}</span>
                <div style={{ display:"flex", alignItems:"center", gap:5, fontSize:12, color:C.muted }}>
                  <b style={{ color: hit?C.good:b.color, fontSize:14 }}>{b.done}</b>
                  <span>/</span>
                  {mode==="normal" ? (
                    <input value={b.goal||""} onChange={(e)=>b.onSet(e.target.value.replace(/[^0-9]/g,""))}
                      inputMode="numeric" placeholder="목표"
                      style={{...inp, width:44, padding:"4px 5px", textAlign:"center", fontSize:13}} />
                  ) : (
                    <b style={{ color: mode==="busy"?BUSY_COLOR:C.good, fontSize:14 }}>{b.goal||"—"}</b>
                  )}
                  <span>{b.unit}</span>
                </div>
              </div>
              {b.goal>0 && (
                <div style={{ height:6, background:C.surface2, borderRadius:3, overflow:"hidden" }}>
                  <div style={{ width:`${pct}%`, height:"100%", borderRadius:3,
                    background: hit?C.good:b.color, transition:"width .3s" }} />
                </div>
              )}
            </div>
          );
        })}
        {mode!=="normal" && (
          <div style={{ fontSize:11, color:C.muted, lineHeight:1.5, marginTop:-4, marginBottom:6 }}>
            {mode==="busy" ? "바쁜 주간 기준으로 낮춘 목표예요 (세트는 평소의 1/3)." : "복귀 주간 목표예요 (횟수 3/4 · 세트 2/3). 다음 주부터 평소대로."}
          </div>
        )}
        {(!goalW && !goalS) && (
          <div style={{ fontSize:11, color:C.muted, lineHeight:1.5, marginTop:-4 }}>
            목표 칸에 숫자를 넣으면 이번 주 진행률이 보여요. 린매스업이면 주 4회 · 부위당 10~20세트가 기준이에요.
          </div>
        )}
      </div>

      <BusyPanel data={data} mutate={mutate} weight={weight} />

      {/* 최근 7일 부위별 균형 — 바쁜 주간엔 줄이는 게 계획이라 숨긴다 */}
      {(()=>{
        if (bs.active) return null;
        const pb = partBalance(schedule, days);
        if (!pb.total) return null;
        return (
          <div style={{ marginTop:2 }}>
            <div style={{ fontSize:13, fontWeight:600, marginBottom:6 }}>최근 7일 부위별 세트</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>
              {pb.list.map(([p,v])=>(
                <span key={p} style={{ fontSize:12, padding:"3px 8px", borderRadius:3, background:C.surface2, color:C.text }}>
                  {p} <b>{v}</b>
                </span>
              ))}
            </div>
            {pb.warns.length>0 ? (
              <div style={{ marginTop:7, display:"flex", flexDirection:"column", gap:4 }}>
                {pb.warns.map((w)=>(
                  <div key={w} style={{ fontSize:12, color:C.amber, fontWeight:600 }}>{w}</div>
                ))}
              </div>
            ) : pb.total>=12 ? (
              <div style={{ fontSize:12, color:C.good, fontWeight:600, marginTop:6 }}>✓ 부위 균형 괜찮아요</div>
            ) : null}
          </div>
        );
      })()}

      <div style={{ height:1, background:C.line, margin:"12px 0" }} />

      {/* 회복 지표 */}
      <div style={{ display:"flex", gap:6 }}>
        {[["연속 운동", `${rec.streak}일`, rec.streak>=6?C.danger:rec.streak>=5?C.amber:C.text],
          ["7일 휴식", `${rec.restDays}일`, rec.restDays===0?C.amber:C.text],
          ["평균 수면", rec.avgSleep!=null?`${rec.avgSleep}h`:"—", rec.avgSleep!=null&&rec.avgSleep<6.5?C.danger:rec.avgSleep!=null&&rec.avgSleep<7?C.amber:C.text]].map(([label,v,col])=>(
          <div key={label} style={{ flex:1, background:C.surface2, borderRadius:6, padding:"9px 6px", textAlign:"center" }}>
            <div style={{ fontSize:11, color:C.muted, fontWeight:600 }}>{label}</div>
            <div style={{ fontSize:16, fontWeight:700, color:col, marginTop:2 }}>{v}</div>
          </div>
        ))}
      </div>

      {/* 경고 (회복 + 디로드 + 측정) */}
      {(()=>{
        const extra = [];
        if (bs.active) { /* 바쁜 주간엔 디로드 안내를 쉰다 */ }
        else if (dl.due) extra.push({ tone:"bad",
          msg:`${dl.hardWeeks}주째 고강도예요. 이번 주는 볼륨을 절반 정도로 낮추면 다음 주에 더 강해져요.` });
        else if (dl.soon) extra.push({ tone:"warn",
          msg:`${dl.hardWeeks}주 연속 고강도 — 다음 주쯤 가볍게 가는 주를 넣어보세요.` });
        if (mr.never) extra.push({ tone:"warn", msg:"체중·체지방을 한 번 재두면 몸 탭에서 방향을 잡아드려요." });
        else if (mr.due) extra.push({ tone:"warn",
          msg:`마지막 측정이 ${mr.daysAgo}일 전이에요. 시간 될 때 한 번 재주세요 — 2~3주 간격이면 충분해요.` });
        const all = [...rec.flags, ...extra];
        if (all.length === 0) {
          return (
            <div style={{ fontSize:12, color:C.good, fontWeight:600, marginTop:11 }}>
              ✓ 회복·훈련 주기·측정 모두 괜찮아요. 지금 페이스를 유지하세요.
            </div>
          );
        }
        return (
          <div style={{ marginTop:11, display:"flex", flexDirection:"column", gap:7 }}>
            {all.map((f,i)=>(
              <div key={i} style={{ display:"flex", gap:8, alignItems:"flex-start", padding:"10px 12px", borderRadius:6,
                background:tint(toneColor[f.tone],0.09), border:`1px solid ${tint(toneColor[f.tone],0.32)}` }}>
                <Icon name="warn" size={16} stroke={2} style={{ color:toneColor[f.tone], marginTop:2 }} />
                <span style={{ fontSize:12, color:toneColor[f.tone], fontWeight:600, lineHeight:1.6 }}>{f.msg}</span>
              </div>
            ))}
          </div>
        );
      })()}
    </Card>
  );
}

// ================= 중량 성장 =================
// 체중이 늘 때 그게 근육인지 판단하려면 "같은 종목을 더 무겁게 드는가"가 근거가 된다.

function MacroRatio({ carbs, protein, fat, goal }) {
  const cCal = num(carbs)*4, pCal = num(protein)*4, fCal = num(fat)*9;
  const total = cCal + pCal + fCal;
  const has = total > 0;
  const pctOf = (v)=> has ? Math.round(v/total*100) : 0;
  const items = [
    { key:"carb",    label:"탄수", short:"탄", g:num(carbs),   pct:pctOf(cCal), goal:goal.carb,    color:"#7FAEFF" },
    { key:"protein", label:"단백", short:"단", g:num(protein), pct:pctOf(pCal), goal:goal.protein, color:C.good },
    { key:"fat",     label:"지방", short:"지", g:num(fat),     pct:pctOf(fCal), goal:goal.fat,     color:"#F7C325" },
  ];
  // 권장 대비 편차가 가장 큰 항목으로 한 줄 코멘트
  const worst = has ? [...items].sort((a,b)=>Math.abs(b.pct-b.goal)-Math.abs(a.pct-a.goal))[0] : null;
  const gap = worst ? worst.pct - worst.goal : 0;
  const comment = !has ? "음식을 기록하면 비율이 표시돼요"
    : Math.abs(gap) <= 5 ? `${goal.label} 권장 비율에 잘 맞아요`
    : `${worst.label}이 권장보다 ${Math.abs(gap)}%p ${gap>0?"많아요":"적어요"}`;

  return (
    <div style={{ marginTop:18 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:9 }}>
        <span style={{ fontSize:13, fontWeight:700, color:C.muted }}>탄단지 비율</span>
        <span style={{ fontSize:11, fontWeight:600, color:goal.color, background:tint(goal.color,0.13),
          border:`1px solid ${tint(goal.color,0.4)}`, borderRadius:6, padding:"3px 9px" }}>{goal.label} 기준</span>
      </div>

      {/* 실제 비율 통짜 바 */}
      <div style={{ display:"flex", height:22, borderRadius:6, overflow:"hidden", background:C.surface2 }}>
        {has ? items.map((it)=> it.pct>0 && (
          <div key={it.key} style={{ width:`${it.pct}%`, background:it.color, display:"flex", alignItems:"center",
            justifyContent:"center", transition:"width .35s" }}>
            {it.pct>=12 && <span style={{ fontSize:11, fontWeight:700, color:"#1D1F24" }}>{it.pct}%</span>}
          </div>
        )) : <div style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <span style={{ fontSize:11, color:C.muted }}>기록 없음</span></div>}
      </div>

      {/* 항목별 실제 vs 권장 */}
      <div style={{ display:"flex", gap:6, marginTop:9 }}>
        {items.map((it)=>{
          const d = it.pct - it.goal;
          const ok = Math.abs(d) <= 5;
          return (
            <div key={it.key} style={{ flex:1, minWidth:0, background:C.surface2, borderRadius:6, padding:"8px 7px" }}>
              <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                <span style={{ width:7, height:7, borderRadius:"50%", background:it.color, flexShrink:0 }} />
                <span style={{ fontSize:11, color:C.muted, fontWeight:600 }}>{it.label}</span>
              </div>
              <div style={{ fontSize:16, fontWeight:700, color:it.color, marginTop:3 }}>{it.pct}<span style={{ fontSize:11 }}>%</span></div>
              <div style={{ fontSize:11, color:C.muted, marginTop:1 }}>{Math.round(it.g)}g · 권장 {it.goal}%</div>
              {has && (
                <div style={{ fontSize:11, fontWeight:700, marginTop:2, color: ok?C.good:C.amber }}>
                  {ok ? "적정" : `${d>0?"▲":"▼"}${Math.abs(d)}%p`}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize:12, color: has&&Math.abs(gap)<=5?C.good:C.muted, marginTop:8, fontWeight:600 }}>{comment}</div>
    </div>
  );
}

// ================= 계량 기준 가이드 =================
// "얼마나 먹었지?"가 가장 막히는 지점이라, 손·그릇 기준을 한 곳에 모아둔다.

// 컨페티

function Confetti({ fire }) {
  const [parts, setParts] = useState([]);
  useEffect(()=>{
    if (!fire) return;
    const colors = ["#FF9A5C","#6FB9F2","#4FC27E","#F7C325","#B9A2FF","#FF9BB8"];
    const arr = [...Array(40)].map((_,i)=>({
      id:i+"-"+fire, left: Math.random()*100, delay: Math.random()*0.25,
      dur: 1.4+Math.random()*0.9, color: colors[i%colors.length],
      size: 6+Math.random()*6, drift:(Math.random()-0.5)*120,
    }));
    setParts(arr);
    const t = setTimeout(()=>setParts([]), 2600);
    return ()=>clearTimeout(t);
  }, [fire]);
  if (!parts.length) return null;
  return (
    <div style={{ position:"fixed", inset:0, pointerEvents:"none", zIndex:200, overflow:"hidden" }}>
      {parts.map((p)=>(
        <div key={p.id} style={{ position:"absolute", top:-20, left:`${p.left}%`, width:p.size, height:p.size*0.6,
          background:p.color, borderRadius:2, animation:`confettiFall ${p.dur}s cubic-bezier(0.3,0.6,0.5,1) ${p.delay}s forwards`,
          "--drift":`${p.drift}px` }} />
      ))}
    </div>
  );
}

const ReportItem = ({label,value,color}) => (  <div style={{ minWidth:0 }}>
    <div style={{ fontSize:11, color:C.muted, fontWeight:600 }}>{label}</div>
    <div style={{ fontSize:16, fontWeight:700, color, marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{value}</div>
  </div>
);
