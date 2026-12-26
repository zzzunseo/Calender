import { useState, useEffect, useRef, Fragment } from "react";
import { searchAll, searchFmtDate } from "../search.js";
import { TYPES, partBreakdown, CARDIO, WEEKDAYS, vocabTypeInfo, posInfo, REVIEW_GAP, dueList, speakWord, speechReady, primeSpeech, ListenPlayer, stripMarkup, splitTermList, STUDY_ACCENT, SLEEP_ACCENT, MOODS, C, keyOf, todayKey, uid, extraWater, tint, num, show1, fmtMin, last7, lastNDays, didWorkout, emptyDay, stepsToKcal, burnedKcal, MACRO_GOALS, MEASURE_INTERVAL, isStudying, rd1, macroTargets, planDate, QuickWorkoutBlock, CONDITION_LABELS, SleepBlock, FoodSection, LineChart, Bars7, SheetLayer, sheet, grip, Card, GlassCard, useCountUp, Row, ConfirmX, lbl, inp, primary, ghost, stepBtn, chip, cardioInfo, posList, busyStatus, weekStreak, normalSessions, busyKcalCut, sessionKcal, busyUsage, mondayOf, addDaysKey, BUSY_MAX_WEEKS, proteinRangeKg, busyPeriodOn, sortPlans, upcomingExams, activeDues, dDayLabel, planCat, planTimeLabel } from "../shared.jsx";


// ================= 오늘 탭 화면 구성 =================
// (단어 복습 카드 두 개는 공부를 쉬는 동안 오늘 탭을 가볍게 하려고 공부 탭으로 옮겼다 — 공부 탭에 같은 복습·듣기 기능이 있다)
// 기능을 더할 때마다 카드가 아래로만 쌓여서 18개가 됐다.
// 사람마다 자주 보는 카드가 달라서 순서를 고정해두는 게 맞지 않는다.
// 그래서 순서와 표시 여부를 직접 정하게 하고, 정한 값은 기기에 저장한다.
// 숨기는 건 사용자가 직접 고른 것이라 "있는 줄도 모르는" 문제와는 다르다.
export const TODAY_SECTIONS = [
  { k:"plan",     label:"오늘 계획",        desc:"계획 모드에서 배정한 것" },
  { k:"kcal",     label:"칼로리",           desc:"섭취·소모·밸런스" },
  { k:"macro",    label:"영양",             desc:"탄단지 비율" },
  { k:"food",     label:"식단",             desc:"오늘 먹은 것" },
  { k:"water",    label:"물 섭취",          desc:"" },
  { k:"log",      label:"오늘 운동·공부",    desc:"" },
  { k:"quick",    label:"퀵 운동 기록",      desc:"부위별 세트수" },
  { k:"recovery", label:"회복 상태",        desc:"주간 운동 목표" },
  { k:"mind",     label:"컨디션·습관·일기",  desc:"" },
  { k:"report",   label:"이번 주 리포트",    desc:"" },
];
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
            <span style={{ fontSize:16, fontWeight:800 }}>화면 정리</span>
            <button onClick={()=>onChange([...DEFAULT_ORDER], [])}
              style={{ background:"none", border:"none", color:C.muted, fontSize:11.5,
                cursor:"pointer", textDecoration:"underline" }}>기본으로</button>
          </div>
          <div style={{ fontSize:11, color:C.muted, marginBottom:10, lineHeight:1.55 }}>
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
                  <div style={{ fontSize:13, fontWeight:700 }}>{s.label}</div>
                  {s.desc && <div style={{ fontSize:10.5, color:C.muted, marginTop:2 }}>{s.desc}</div>}
                </div>
                <button onClick={()=>toggle(k)}
                  style={{ flexShrink:0, padding:"6px 10px", borderRadius:8, cursor:"pointer", fontSize:11, fontWeight:800,
                    background: off?"transparent":tint(TYPES.legs.color,0.14),
                    border:`1px solid ${off?C.line:tint(TYPES.legs.color,0.4)}`,
                    color: off?C.muted:TYPES.legs.color }}>
                  {off?"숨김":"표시"}
                </button>
                <button onClick={()=>move(i,-1)} disabled={i===0}
                  style={{ flexShrink:0, width:34, height:34, borderRadius:8, cursor:"pointer",
                    background:C.surface2, border:`1px solid ${C.line}`, color:C.muted,
                    fontSize:14, opacity:i===0?0.3:1 }}>↑</button>
                <button onClick={()=>move(i,1)} disabled={i===order.length-1}
                  style={{ flexShrink:0, width:34, height:34, borderRadius:8, cursor:"pointer",
                    background:C.surface2, border:`1px solid ${C.line}`, color:C.muted,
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
function SettingsSheet({ onClose, onLayout, goToTab, hiddenCount }) {
  const go = (focus) => { onClose(); goToTab("body", focus); };
  const Item = ({ icon, label, desc, right, onClick }) => (
    <button onClick={onClick} style={{ display:"flex", alignItems:"center", gap:11, width:"100%",
      padding:"13px 2px", background:"none", border:"none", borderBottom:`1px solid ${C.line}`,
      cursor:"pointer", textAlign:"left", color:C.text }}>
      <span style={{ fontSize:18, flexShrink:0 }}>{icon}</span>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:13.5, fontWeight:700 }}>{label}</div>
        {desc && <div style={{ fontSize:10.5, color:C.muted, marginTop:2, lineHeight:1.45 }}>{desc}</div>}
      </div>
      {right && <span style={{ fontSize:10.5, color:C.muted, flexShrink:0 }}>{right}</span>}
      <span style={{ fontSize:14, color:C.muted, flexShrink:0 }}>›</span>
    </button>
  );
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ fontSize:16, fontWeight:800, marginBottom:12 }}>설정</div>
        </div>
        <div style={{ overflowY:"auto", flex:1, minHeight:0 }}>
          <Item icon="🎛" label="화면 정리" desc="오늘 탭 카드 순서·표시"
            right={hiddenCount>0 ? `${hiddenCount}개 숨김` : ""}
            onClick={()=>{ onClose(); onLayout(); }} />
          <Item icon="👤" label="프로필 · 목표" desc="키·나이·활동량·목표 잉여 칼로리"
            onClick={()=>go("profile")} />
          <Item icon="☁️" label="기기 간 동기화" desc="폰과 PC의 기록 맞추기"
            onClick={()=>go("cloud")} />
          <Item icon="💾" label="백업 · 복원" desc="파일로 내보내고 되돌리기"
            onClick={()=>go("backup")} />
          <Item icon="🤖" label="AI 기능 · API 키" desc="음식·단어 자동 채우기 (선택)"
            onClick={()=>go("api")} />
        </div>
        <div style={{ flexShrink:0, fontSize:10, color:C.muted, paddingTop:11, lineHeight:1.55 }}>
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
            placeholder="기록 전체 검색 — 음식·운동·단어·일기"
            style={{...inp, width:"100%", boxSizing:"border-box", fontSize:14}} />
          {res.ok && (
            <div style={{ fontSize:10.5, color:C.muted, margin:"8px 0 4px" }}>
              {res.total>0 ? `${res.total}건` : "결과가 없어요"}
            </div>
          )}
        </div>
        <div style={{ overflowY:"auto", flex:1, minHeight:0 }}>
          {!q.trim() && (
            <div style={{ fontSize:11.5, color:C.muted, lineHeight:1.75, padding:"14px 2px" }}>
              먹은 것 · 운동 종목 · 부위 · 단어 · 일기 · 메모를 한 번에 찾아요.<br/>
              같은 이름이 여러 날 나오면 <b style={{color:C.text}}>몇 번 · 마지막 언제</b>로 묶어서 보여줘요.
            </div>
          )}
          {res.groups.map((g)=>(
            <div key={g.key} style={{ marginBottom:14 }}>
              <div style={{ display:"flex", alignItems:"center", gap:7, padding:"6px 0",
                borderBottom:`1.5px solid ${C.line}`, marginBottom:2 }}>
                <span style={{ fontSize:12, fontWeight:800 }}>{g.icon} {g.label}</span>
                <span style={{ fontSize:10.5, color:C.muted }}>{g.items.length}</span>
              </div>
              {g.shown.map((it, i)=>(
                <button key={i}
                  onClick={()=>{ onClose(); goToTab(g.key==="vocab" ? "study" : g.key==="study" ? "study" : "calendar"); }}
                  style={{ display:"flex", alignItems:"center", gap:9, width:"100%", padding:"10px 2px",
                    background:"none", border:"none", borderBottom:`1px solid ${C.line}`,
                    cursor:"pointer", textAlign:"left", color:C.text }}>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontSize:13, fontWeight:700, wordBreak:"break-word" }}>{it.title}</div>
                    <div style={{ fontSize:10.5, color:C.muted, marginTop:2, lineHeight:1.45,
                      wordBreak:"break-word" }}>{it.sub}</div>
                  </div>
                  <div style={{ flexShrink:0, textAlign:"right" }}>
                    {it.count>1 && (
                      <div style={{ fontSize:10.5, fontWeight:800, color:STUDY_ACCENT }}>{it.count}회</div>
                    )}
                    {(it.last || it.date) && (
                      <div style={{ fontSize:10, color:C.muted, marginTop:1 }}>{searchFmtDate(it.last || it.date)}</div>
                    )}
                    {it.tag && !it.date && <div style={{ fontSize:10, color:C.muted }}>{it.tag}</div>}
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

const WATER = "#6BC5F0";
function WaterCard({ schedule, today, updateDay }) {
  const [back, setBack] = useState(0);              // 며칠 전을 보는지 (0 = 오늘)
  const key = back ? addDaysKey(today, -back) : today;
  const cups = num(schedule[key]?.water);
  const L = (n) => (n*0.25).toFixed(2).replace(/\.?0+$/,"");
  const [, m, d] = key.split("-").map(Number);
  const name = back===0 ? "오늘" : back===1 ? "어제" : `${m}월 ${d}일 (${WEEKDAYS[new Date(key+"T00:00:00").getDay()]})`;
  const arrow = (off) => ({ width:36, height:36, borderRadius:10, border:`1px solid ${C.line}`, background:C.surface2, color:C.text,
    fontSize:18, fontWeight:800, lineHeight:1, padding:0, cursor:off?"default":"pointer", opacity:off?0.3:1, flexShrink:0 });
  return (
    <Card>
      <div style={{ display:"flex", alignItems:"center", gap:7 }}>
        <span style={{ ...lbl, flex:1 }}>물</span>
        {back>1 && <button onClick={()=>setBack(0)} style={{ background:"none", border:"none", color:C.muted, fontSize:11.5, fontWeight:700, cursor:"pointer", padding:"8px 4px", fontFamily:"inherit" }}>오늘로</button>}
        <button aria-label="물 이전 날" onClick={()=>setBack(b=>b+1)} style={arrow(false)}>‹</button>
        <span style={{ minWidth:78, textAlign:"center", fontSize:12.5, fontWeight:800, color:back?C.amber:C.text, whiteSpace:"nowrap" }}>{name}</span>
        <button aria-label="물 다음 날" disabled={!back} onClick={()=>setBack(b=>Math.max(0,b-1))} style={arrow(!back)}>›</button>
      </div>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:9 }}>
        <div style={{ display:"flex", alignItems:"baseline", gap:7 }}>
          {cups || !back ? <>
            <span style={{ fontSize:22, fontWeight:800, color:WATER }}>{L(cups)}L</span>
            <span style={{ fontSize:13, color:C.muted }}>{show1(cups)}잔</span>
          </> : <span style={{ fontSize:13, color:C.muted }}>기록 없음</span>}
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button aria-label="물 한 잔 빼기" onClick={()=>updateDay(key,{water:Math.max(0,cups-1)})} style={{...stepBtn, width:38, height:38, fontSize:18}}>–</button>
          <button onClick={()=>updateDay(key,{water:cups+1})} style={{...primary(WATER), width:64, padding:"0"}}>+1잔</button>
        </div>
      </div>
      <div style={{ display:"flex", gap:4, marginTop:10 }}>
        {[...Array(8)].map((_,i)=>(
          <div key={i} style={{ flex:1, height:6, borderRadius:99, background:cups>i?WATER:C.surface2, transition:"background .25s" }} />
        ))}
      </div>
    </Card>
  );
}

// 매일 볼 필요 없는 카드는 한 줄로 접어 둔다. 요약은 접힌 채로도 읽히게 옆에 붙인다.
function Fold({ title, summary, tone, openSignal=0, children }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(()=>{ if (openSignal) { setOpen(true); setTimeout(()=>ref.current?.scrollIntoView({ behavior:"smooth", block:"start" }), 60); } }, [openSignal]);
  return (
    <div ref={ref} style={{ marginTop:8, scrollMarginTop:12 }}>
      <button onClick={()=>setOpen(v=>!v)} aria-expanded={open} style={{ width:"100%", display:"flex", alignItems:"center", gap:9, padding:"13px 15px",
        borderRadius:14, cursor:"pointer", background:C.surface, border:`1px solid ${C.line}`, textAlign:"left", color:C.text, fontFamily:"inherit" }}>
        <span style={{ fontSize:13, fontWeight:800, flexShrink:0 }}>{title}</span>
        <span style={{ flex:1, minWidth:0, fontSize:11.5, color:tone||C.muted, fontWeight:tone?700:500, textAlign:"right", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{open?"":summary}</span>
        <span style={{ fontSize:11, color:C.muted, flexShrink:0 }}>{open?"▴":"▾"}</span>
      </button>
      {open && <div style={{ marginBottom:4 }}>{children}</div>}
    </div>
  );
}
// 카드 안 상세 — 핵심 숫자만 보이고 나머지는 눌러서
function More({ label, children }) {
  const [open, setOpen] = useState(false);
  return (<>
    {open && children}
    <button onClick={()=>setOpen(v=>!v)} aria-expanded={open} style={{ width:"100%", display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:11, padding:"10px 0 0",
      background:"none", border:"none", borderTop:`1px solid ${C.line}`, color:C.muted, fontSize:11.5, fontWeight:700, cursor:"pointer", fontFamily:"inherit" }}>
      <span>{open?"접기":label}</span><span style={{ fontSize:11 }}>{open?"▴":"▾"}</span>
    </button>
  </>);
}

export default function Today({ data, updateDay, addFoodsToday, target, tdee, weight, favProps, apiKey, customFoods, mutate, goToTab }) {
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
  const kcalOut = (day.cardio ? num(day.cardio.kcal) : 0) + stepsKcal;
  const t = day.type ? TYPES[day.type] : null;
  const dt = new Date();

  const net = tdee!=null ? kcalIn - tdee - kcalOut : null; // + 잉여 / - 적자
  const surplus = num(data.profile.surplus);
  const mt = macroTargets(tdee, surplus, weight, target?target.high:null, data.profile.macroGoal || "lean", proteinRangeKg(data.profile));

  // 최근 7일 단백질
  const days = last7();
  const proteinByDay = days.map((dk)=> (data.schedule[dk]?.foods||[]).reduce((s,f)=>s+num(f.protein),0));
  const sleepByDay = days.map((dk)=> num(data.schedule[dk]?.sleep?.hours));

  const pct = target ? Math.min(100, Math.round(proteinSum/target.high*100)) : 0;
  const studyToday = (data.study||[]).filter((s)=>s.date===k).reduce((a,s)=>a+s.minutes,0);
  const studying = isStudying(data) || studyToday > 0;

  // 이번 주 리포트
  const workoutDays = days.filter((dk)=> didWorkout(data.schedule[dk])).length;
  const cardioSessions = days.filter((dk)=> data.schedule[dk]?.cardio).length;
  const avgProtein = Math.round(proteinByDay.reduce((a,b)=>a+b,0)/7);
  const weekNets = days.map((dk)=>{
    const e = data.schedule[dk]; if(!e || tdee==null) return null;
    const inK = (e.foods||[]).reduce((s,f)=>s+num(f.kcal),0);
    const outK = e.cardio?num(e.cardio.kcal):0;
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
  const [sleepOpen, setSleepOpen] = useState(0);   // 값이 바뀔 때 컨디션 묶음을 펼치는 신호
  const [recOpen, setRecOpen] = useState(0);       // 회복 묶음을 펼치는 신호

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

  // 오늘 달성 점수 (마스코트/게이지용): 판정 가능한 항목의 달성 비율
  const scoreParts = [];
  if (target) scoreParts.push(proteinSum >= target.low);
  if (tdee!=null && day.foods.length) scoreParts.push(Math.abs(net-surplus) <= 250);
  scoreParts.push(didWorkout(day));
  if (mt) scoreParts.push(sugarSum <= mt.sugar);
  if (data.habits.length) scoreParts.push(Object.values(day.habitLog||{}).filter(Boolean).length === data.habits.length);
  const dayScore = scoreParts.length ? Math.round(scoreParts.filter(Boolean).length/scoreParts.length*100) : 0;
  const proteinPct = target ? Math.min(100, Math.round(proteinSum/target.low*100)) : 0;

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

  const sectionNodes = {
    plan: (
        // 오늘 계획 
        (todayPlans.length>0 || examsSoon.length>0) && (
          <Card>
            {examsSoon.length>0 && (
              <div style={{ marginBottom: todayPlans.length?12:0 }}>
                <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
                  {examsSoon.slice(0,3).map(({dateKey,plan,d})=>(
                    <div key={plan.id} style={{ display:"flex", alignItems:"center", gap:6, padding:"6px 10px", borderRadius:999,
                      background:tint("#FF6B6B", d<=3?0.2:0.1), border:`1px solid ${tint("#FF6B6B", d<=3?0.6:0.35)}` }}>
                      <span style={{ fontSize:12, fontWeight:900, color:"#FF6B6B" }}>{dDayLabel(d)}</span>
                      <span style={{ fontSize:12, fontWeight:700, maxWidth:150, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{plan.title}</span>
                    </div>
                  ))}
                </div>
                {!busyOn && (
                  <button onClick={()=>setRecOpen(n=>n+1)} style={{ background:"none", border:"none", padding:"8px 0 0", color:C.muted, fontSize:11, fontWeight:600, cursor:"pointer", fontFamily:"inherit" }}>
                    운동 줄일 거면 바쁜 주간 켜기 ›</button>
                )}
              </div>
            )}
            {todayPlans.length>0 && (<>
            <Row><span style={lbl}>오늘 계획</span>
              <span style={{ fontSize:11.5, color: planDoneCount===todayPlans.length?TYPES.legs.color:C.muted, fontWeight:700 }}>
                {planDoneCount}/{todayPlans.length} 완료{planDoneCount===todayPlans.length?" 🎉":""}
              </span>
            </Row>
            <div style={{ display:"flex", flexDirection:"column", gap:6, marginTop:10 }}>
              {todayPlans.map((p)=>{
                const done = !!p.done;
                const now = new Date();
                const st = planDate(k, p.start);
                const soon = !p.allDay && !done && st>now && (st-now) < 2*60*60*1000;
                const past = !p.allDay && !done && st<now;
                const pc = planCat(p);
                return (
                  <div key={p.id} onClick={()=>togglePlanDone(p.id)}
                    style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderRadius:11, cursor:"pointer",
                      background: done?tint(TYPES.legs.color,0.1):C.surface2,
                      border:`1px solid ${done?tint(TYPES.legs.color,0.4):soon?tint(STUDY_ACCENT,0.45):C.line}`, transition:"all .2s" }}>
                    <div style={{ width:21, height:21, borderRadius:"50%", flexShrink:0, display:"flex", alignItems:"center", justifyContent:"center",
                      background: done?TYPES.legs.color:"transparent", border:`2px solid ${done?TYPES.legs.color:C.muted}`,
                      color:"#141519", fontSize:12, fontWeight:900 }}>{done?"✓":""}</div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div style={{ fontSize:13, fontWeight:800, color: done?C.muted:C.text,
                        textDecoration: done?"line-through":"none", overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.title}</div>
                      <div style={{ fontSize:10.5, color: soon?STUDY_ACCENT:C.muted, marginTop:2, fontWeight: soon?700:400 }}>
                        {pc.icon} {pc.label} · {planTimeLabel(p)}{soon?" · 곧 시작":past?" · 지난 일정":""}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
            </>)}
          </Card>
        )
    ),
    kcal: (
        // 칼로리 판정 
        <Card>
          <Row><span style={lbl}>칼로리 밸런스</span>
            {tdee!=null && <span style={{ fontSize:12, color:C.muted }}>유지 {tdee}kcal</span>}
          </Row>
          {tdee==null ? (
            <div style={{ color:C.muted, fontSize:13, marginTop:6 }}>몸 탭에서 키·나이·성별을 입력하면 잉여/적자를 계산해줘요.</div>
          ) : (
            <>
              <div style={{ display:"flex", alignItems:"baseline", gap:8, marginTop:4 }}>
                <span style={{ fontSize:30, fontWeight:800, color: net>=0?TYPES.legs.color:C.danger }}>
                  {net>=0?"+":""}<CountUp value={net} />
                </span>
                <span style={{ fontSize:15, color:C.muted }}>kcal · {net>=0?"잉여":"적자"}</span>
              </div>
              <div style={{ fontSize:12, color:C.muted, marginTop:6 }}>
                섭취 {Math.round(kcalIn)} · 소모 {Math.round(kcalOut)} · 목표 잉여 {surplus>=0?"+":""}{surplus}
                {" · "}
                <span style={{ color: net>=surplus?TYPES.legs.color:C.amber }}>
                  {net>=surplus ? "목표 달성" : `목표까지 ${surplus-net}kcal`}
                </span>
              </div>
            </>
          )}
  
          <More label={`🚶 ${day.steps>0?`${num(day.steps).toLocaleString()}보`:"걸음수 입력"} · 이번 주 누적`}>
          {/* 주간 칼로리 뱅킹 — 하루 넘겨도 주 단위로 보면 만회 가능 */}
          {(()=>{
            const bank = calorieBank(data.schedule, weight, tdee, surplus);
            if (!bank || bank.logged < 2) return null;
            const over = bank.diff > 0;
            const col = bank.onTrack ? TYPES.legs.color : over ? C.amber : "#6BA8FF";
            return (
              <div style={{ marginTop:12, padding:"10px 12px", borderRadius:10,
                background:tint(col,0.09), border:`1px solid ${tint(col,0.3)}` }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
                  <span style={{ fontSize:11, color:C.muted, fontWeight:700 }}>이번 주 누적 <span style={{ fontWeight:500 }}>(어제까지)</span></span>
                  <span style={{ fontSize:12.5, fontWeight:800, color:col }}>
                    {over?"+":""}{bank.diff}kcal
                  </span>
                </div>
                <div style={{ fontSize:11, color:C.muted, marginTop:5, lineHeight:1.6 }}>
                  {bank.onTrack
                    ? "주간 평균이 목표에 잘 맞고 있어요 👍"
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
  
          {/* 걸음수 → 소모 칼로리 */}
          <div style={{ marginTop:14, paddingTop:14, borderTop:`1px solid ${C.line}` }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:9 }}>
              <span style={{ fontSize:12, fontWeight:800, color:C.muted }}>🚶 걸음수</span>
              {stepsKcal>0 && <span style={{ fontSize:12, fontWeight:800, color:"#5AD1A0" }}>≈ {stepsKcal}kcal 소모</span>}
            </div>
            <div style={{ display:"flex", gap:7, alignItems:"center" }}>
              <div style={{ flex:1, minWidth:0, display:"flex", alignItems:"center", background:C.surface2, borderRadius:10, padding:"0 12px" }}>
                <input value={day.steps ? String(day.steps) : ""} onChange={(e)=>updateDay(k,{steps:Math.max(0,Math.min(100000,Math.round(num(e.target.value.replace(/[^0-9]/g,"")))))})}
                  inputMode="numeric" placeholder="0"
                  style={{ flex:1, minWidth:0, background:"none", border:"none", outline:"none", color:C.text, fontSize:19, fontWeight:800, padding:"11px 0" }} />
                <span style={{ fontSize:12, color:C.muted, fontWeight:700 }}>보</span>
              </div>
              <div style={{ display:"flex", gap:5 }}>
                {[1000,3000,5000].map((n)=>(
                  <button key={n} onClick={()=>updateDay(k,{steps:(num(day.steps)||0)+n})}
                    style={{...chip(false,"#5AD1A0"), padding:"9px 9px", fontSize:11.5}}>+{n/1000}천</button>
                ))}
              </div>
            </div>
            {day.steps>0 ? (
              <div style={{ fontSize:10.5, color:C.muted, marginTop:7, lineHeight:1.5 }}>
                {weight?`체중 ${weight}kg`:"체중 70kg 가정"} 기준 걷기 소모량이에요. 위 칼로리 밸런스에 이미 반영돼 있어요.
                <button onClick={()=>updateDay(k,{steps:0})} style={{ background:"none", border:"none", color:C.danger, fontSize:10.5, fontWeight:700, cursor:"pointer", padding:"0 0 0 6px" }}>지우기</button>
              </div>
            ) : (
              <div style={{ fontSize:10.5, color:C.muted, marginTop:7, lineHeight:1.5 }}>
                휴대폰 건강앱의 걸음수를 입력하면 소모 칼로리로 자동 계산돼요.
              </div>
            )}
          </div>
          </More>
        </Card>
    ),
    macro: (
        // 영양 
        <Card>
          <Row><span style={lbl}>영양</span>
            <span style={{ fontSize:13, color:C.muted }}>{target?`단백질 목표 ${target.low}~${target.high}g`:"몸무게 입력 필요"}</span>
          </Row>
          <div style={{ fontSize:30, fontWeight:800, marginTop:2 }}><CountUp value={proteinSum} /><span style={{ fontSize:15, color:C.muted }}>g 단백질</span></div>
          <div style={{ height:8, background:C.surface2, borderRadius:99, marginTop:8, overflow:"hidden" }}>
            <div style={{ width:`${pct}%`, height:"100%", background:TYPES.legs.color, borderRadius:99, transition:"width .3s" }} />
          </div>
          <div style={{ display:"flex", gap:12, marginTop:13 }}>
            <NutriMini label="탄수" value={carbsSum} target={mt?mt.carb:null} color="#5AA9FF" overColor={C.amber} />
            <NutriMini label="지방" value={fatSum} target={mt?mt.fat:null} color="#FFB74B" overColor={C.amber} />
            <NutriMini label="당류" value={sugarSum} target={mt?mt.sugar:null} color="#FF8FB0" overColor={C.danger} />
          </div>

          <More label="탄단지 비율 · 최근 7일">
          {/* 탄단지 비율 */}
          <MacroRatio carbs={carbsSum} protein={proteinSum} fat={fatSum}
            goal={(()=>{ const g = MACRO_GOALS[data.profile.macroGoal] || MACRO_GOALS.lean;
              // 체중·유지 칼로리를 알면 g/kg 목표에서 나온 실제 비율로 비교한다
              return mt && mt.pct ? { ...g, ...mt.pct } : g; })()} />
  
          <div style={{ fontSize:11, color:C.muted, margin:"16px 0 4px" }}>최근 7일 단백질</div>
          <Bars7 values={proteinByDay} color={TYPES.legs.color} target={target?target.low:null} suffix="g" />
          </More>
        </Card>
    ),
    food: (
        // 식단 
        <Card>
          <Row><span style={lbl}>먹은 음식</span>{day.foods.length>0 && <span style={{ fontSize:12, color:C.muted }}>{day.foods.length}개 · {Math.round(kcalIn)}kcal</span>}</Row>
          <FoodSection brief foods={day.foods}
            addFoods={(items)=>updateDay(k,{foods:[...day.foods, ...items], water:(day.water||0)+extraWater(items)})}
            removeFood={(id)=>{ const f=day.foods.find(x=>x.id===id);
              updateDay(k,{foods:day.foods.filter(x=>x.id!==id)}, f?`"${f.name}"`:"음식"); }}
            updateFood={(id,patch)=>updateDay(k,{foods:day.foods.map(f=>f.id===id?{...f,...patch}:f)})}
            apiKey={apiKey} customFoods={customFoods}
            {...favProps} />
        </Card>
    ),
    water: (
        // 물 섭취 — 화살표로 지난날도 보고 고친다
        <WaterCard schedule={data.schedule} today={k} updateDay={updateDay} />
    ),
    log: (
        // 오늘 한 운동·공부 — 기록이 있을 때만 한 장
        (t || studyToday>0 || day.mainLift?.name || day.cardio || day.lifts.length>0 || Object.keys(day.partSets||{}).length>0) && (
          <Card>
            <Row><span style={lbl}>오늘 운동{studyToday>0?" · 공부":""}</span>
              <span style={{ fontSize:13, fontWeight:800, color:t?t.color:C.text }}>
                {[t ? (day.type==="custom"&&day.parts.length?day.parts.join("·"):t.label) : null, studyToday>0?`공부 ${fmtMin(studyToday)}`:null].filter(Boolean).join(" · ")}</span></Row>
            <div style={{ marginTop:4 }}>
            {day.cardio && <div style={{ fontSize:13, color:cardioInfo(day.cardio.type).color, fontWeight:700 }}>
              유산소 · {cardioInfo(day.cardio.type).label} {day.cardio.min}분 {num(day.cardio.kcal)>0?`· ${num(day.cardio.kcal)}kcal`:""}</div>}
            {Object.keys(day.partSets||{}).length>0 && (
              <div style={{ fontSize:13, marginTop:day.cardio?6:0 }}>
                <b style={{ color:TYPES.push.color }}>부위</b>{" "}
                <span style={{ color:C.muted }}>{Object.entries(day.partSets).map(([p,s])=>`${p} ${s}세트`).join(" · ")}</span>
              </div>
            )}
            {day.lifts.map((l)=>(
              <div key={l.id} style={{ fontSize:13, marginTop:6 }}>
                <b>{l.name}</b> <span style={{ color:C.muted }}>{l.sets.map((s)=>`${s.w}×${s.r}`).join(", ")}</span>
              </div>
            ))}
            </div>
          </Card>
        )
    ),
    quick: (
        // 퀵 운동 기록 
        <Fold title="운동 기록하기" summary="부위 · 세트수 · 대표운동">
        <Card>
          <Row><span style={lbl}>퀵 운동 기록</span>
            {day.mainLift?.name && <span style={{ fontSize:12, color:TYPES.push.color, fontWeight:700 }}>{day.mainLift.name} {day.mainLift.w}kg×{day.mainLift.r}</span>}
          </Row>
          <div style={{ marginTop:10 }}>
            <QuickWorkoutBlock partSets={day.partSets} mainLift={day.mainLift}
              onChangePartSets={(v)=>updateDay(k,{partSets:v})}
              onChangeMainLift={(v)=>updateDay(k,{mainLift:v})} schedule={data.schedule} />
          </div>
          {day.mainLift?.name && (()=>{
            const hist = mainLiftHistory(data.schedule, day.mainLift.name);
            return hist.length>=2 ? (<>
              <div style={{ fontSize:11, color:C.muted, margin:"14px 0 2px" }}>{day.mainLift.name} 추이</div>
              <LineChart points={hist} color={TYPES.push.color} unit="kg" />
            </>) : null;
          })()}
        </Card>
        </Fold>
    ),
    recovery: (
        // 회복 상태 + 주간 운동 목표 
        <Fold title="회복 · 주간 목표" openSignal={recOpen} tone={restTone}
          summary={`최근 7일 ${workoutDays}회 · ${busy.active?"바쁜 주간":restLevel==="bad"?"휴식 필요":restLevel==="warn"?"주의":"회복 양호"}`}>
          <RecoveryCard schedule={data.schedule} weekGoals={data.weekGoals} mutate={mutate} days={days} measurements={data.measurements} data={data} weight={weight} />
        </Fold>
    ),
    mind: (
        // 컨디션 · 습관 · 일기 (접이식 묶음) — 하루 한 번만 쓰는 것들 
  <>
        <Fold title="컨디션 · 습관 · 일기" openSignal={sleepOpen}
          summary={[
            todaySleep?.hours ? `수면 ${todaySleep.hours}h` : null,
            day.mood ? MOODS.find(m=>m.v===day.mood)?.emoji : null,
            data.habits.length>0 ? `습관 ${Object.values(day.habitLog||{}).filter(Boolean).length}/${data.habits.length}` : null,
            day.diary ? "일기 ✓" : null,
          ].filter(Boolean).join(" · ") || "아직 기록 없음"}>
  
        {/* 수면 · 컨디션 */}
        <Card>
          <Row><span style={lbl}>수면 · 컨디션</span>
            {todaySleep?.condition && <span style={{ fontSize:12, color:SLEEP_ACCENT, fontWeight:700 }}>{CONDITION_LABELS[todaySleep.condition]}</span>}
          </Row>
          <SleepBlock value={todaySleep} onChange={(v)=>updateDay(k,{sleep:v})} />
          <div style={{ fontSize:11, color:C.muted, margin:"14px 0 4px" }}>최근 7일 수면</div>
          <Bars7 values={sleepByDay} color={SLEEP_ACCENT} />
        </Card>
  
        {/* 기분 */}
        <Card>
          <Row><span style={lbl}>오늘 기분</span>
            {day.mood && <span style={{ fontSize:12, color:C.muted }}>{MOODS.find(m=>m.v===day.mood)?.label}</span>}
          </Row>
          <div style={{ display:"flex", gap:6, marginTop:10 }}>
            {MOODS.map((m)=>(
              <button key={m.v} onClick={()=>updateDay(k,{mood: day.mood===m.v?null:m.v})} style={{
                flex:1, padding:"10px 0", borderRadius:12, cursor:"pointer", transition:"all .2s",
                border:`1.5px solid ${day.mood===m.v?m.color:C.line}`,
                background: day.mood===m.v?tint(m.color,0.15):C.surface2,
                display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
                <span style={{ fontSize:22, filter:day.mood===m.v?"none":"grayscale(0.4)" }}>{m.emoji}</span>
                <span style={{ fontSize:9.5, color:day.mood===m.v?m.color:C.muted, fontWeight:700 }}>{m.label}</span>
              </button>
            ))}
          </div>
        </Card>
  
        {/* 습관 트래커 */}
        <Card>
          <Row><span style={lbl}>습관</span>
            {data.habits.length>0 && <span style={{ fontSize:12, color:C.muted }}>{Object.values(day.habitLog||{}).filter(Boolean).length}/{data.habits.length} 완료</span>}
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
        </Fold>
        </>
    ),
    report: (
        // 이번 주 리포트 (접이식) 
        <Fold title="이번 주 리포트" summary={`운동 ${workoutDays}일 · 단백질 평균 ${avgProtein}g`}>
        <Card>
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:10 }}>
              <ReportItem label="운동일" value={`${workoutDays}/7`} color={TYPES.legs.color} />
              <ReportItem label="유산소" value={`${cardioSessions}회`} color={C.amber} />
              <ReportItem label="평균 단백질" value={`${avgProtein}g`} color={TYPES.legs.color} />
              <ReportItem label="평균 칼로리" value={avgNet!=null?`${avgNet>=0?"+":""}${avgNet}`:"—"} color={avgNet!=null&&avgNet>=0?TYPES.legs.color:C.danger} />
              {studying && <ReportItem label="공부시간" value={fmtMin(weekStudyMin)} color={STUDY_ACCENT} />}
              <ReportItem label="체중 변화" value={weightDiff!=null?`${weightDiff>=0?"+":""}${weightDiff.toFixed(1)}kg`:"—"} color={weightDiff!=null&&weightDiff>=0?TYPES.push.color:TYPES.pull.color} />
            </div>
        </Card>
        </Fold>
    ),
  };

  const layout = data.todayLayout || {};
  const order = resolveOrder(layout.order);
  const hidden = Array.isArray(layout.hidden) ? layout.hidden : [];
  const saveLayout = (nextOrder, nextHidden) =>
    mutate((prev)=>({ ...prev, todayLayout: { order: nextOrder, hidden: nextHidden } }));
  const [layoutOpen, setLayoutOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const renderSections = () =>
    order.filter(k=>!hidden.includes(k)).map(k=>(
      <Fragment key={k}>{sectionNodes[k]}</Fragment>
    ));

  return (
    <div style={{ padding:"22px 18px 8px" }}>
      <Confetti fire={confettiKey} />
      <div style={{ fontSize:26, fontWeight:800, letterSpacing:-1 }}>
        {dt.getMonth()+1}월 {dt.getDate()}일 <span style={{ fontSize:15, color:C.muted }}>{WEEKDAYS[dt.getDay()]}</span>
      </div>
      {/* 상태 배지 줄 — 전부 해당될 때만 붙는다 (인바디는 잴 때가 가까워지면) */}
      <div style={{ display:"flex", gap:6, marginTop:8, flexWrap:"wrap" }}>
          {proteinStreak>=2 && <span style={{ fontSize:11.5, fontWeight:800, color:TYPES.legs.color, background:tint(TYPES.legs.color,0.13), border:`1px solid ${tint(TYPES.legs.color,0.4)}`, borderRadius:999, padding:"5px 11px" }}>🔥 단백질 목표 {proteinStreak}일 연속</span>}
          {wk.streak>=2 && <span style={{ fontSize:11.5, fontWeight:800, color:TYPES.push.color, background:tint(TYPES.push.color,0.13), border:`1px solid ${tint(TYPES.push.color,0.4)}`, borderRadius:999, padding:"5px 11px" }}>💪 주간 목표 {wk.streak}주 연속</span>}
          {busy.active && <span style={{ fontSize:11.5, fontWeight:800, color:BUSY_COLOR, background:tint(BUSY_COLOR,0.13), border:`1px solid ${tint(BUSY_COLOR,0.4)}`, borderRadius:999, padding:"5px 11px" }}>🛡️ 바쁜 주간 · 주 {busy.active.sessions}회 · {busy.daysLeft<=1?"오늘까지":`D-${busy.daysLeft-1}`}</span>}
          {busy.recovery && <span style={{ fontSize:11.5, fontWeight:800, color:TYPES.legs.color, background:tint(TYPES.legs.color,0.13), border:`1px solid ${tint(TYPES.legs.color,0.4)}`, borderRadius:999, padding:"5px 11px" }}>↩️ 복귀 주간</span>}
          {/* 인바디(체성분) 측정 배지 — 2주 기준으로 남은 날 또는 지난 날을 알려준다 */}
          {(()=>{
            const mr = measureReminder(data.measurements);
            const over = mr.never || mr.due;
            if (!over && !mr.soon) return null;   // 남은 날은 몸 탭에서 볼 수 있다
            const col = over ? C.amber : mr.soon ? C.amber : C.muted;
            // 예전엔 "인바디 5일 후"처럼 앞으로 남은 날만 보여줬는데,
            // 숫자만 눈에 들어와 "5일 전에 쟀다"로 읽히는 일이 있었다.
            // 기준점(마지막으로 잰 날)을 먼저 쓰고 남은 날을 괄호로 덧붙여 오해를 없앤다.
            const ago = mr.daysAgo === 0 ? "오늘 쟀어요" : `${mr.daysAgo}일 전에 쟀어요`;
            const text = mr.never ? "인바디 기록 없음"
              : mr.daysAgo === MEASURE_INTERVAL ? `인바디 · ${ago} · 잴 때`
              : mr.due ? `인바디 · ${ago} · ${mr.daysAgo - MEASURE_INTERVAL}일 지남`
              : `인바디 · ${ago} · D-${mr.left}`;
            return (
              <button onClick={()=>goToTab && goToTab("body")}
                title={mr.lastDate ? `마지막 측정 ${mr.lastDate}` : "측정 기록 없음"}
                style={{ fontSize:11.5, fontWeight:800, color:col,
                  background: over ? tint(C.amber,0.13) : C.surface,
                  border:`1px solid ${over ? tint(C.amber,0.4) : C.line}`,
                  borderRadius:999, padding:"5px 11px", cursor:"pointer" }}>
                ⚖️ {text}
              </button>
            );
          })()}

          {/* 수면을 안 적었을 때만 뜨는 칩. 적으면 todaySleep이 채워져 자동으로 사라진다. */}
          {!todaySleep && (
            <button onClick={()=>setSleepOpen(n=>n+1)}
              style={{ fontSize:11.5, fontWeight:800, color:SLEEP_ACCENT, background:tint(SLEEP_ACCENT,0.13),
                border:`1px solid ${tint(SLEEP_ACCENT,0.4)}`, borderRadius:999, padding:"5px 11px", cursor:"pointer" }}>
              😴 수면 미기입
            </button>
          )}
      </div>

      {/* 기한 알림 — 화면 정리로 숨길 수 없게 늘 맨 위 */}
      {(dues.length>0 || dueDone) && (
        <Card>
          <Row><span style={lbl}>🎟️ 잊지 말 것</span>
            {dues.length>0 && <span style={{ fontSize:11, color:C.muted }}>했으면 체크</span>}</Row>
          <div style={{ display:"flex", flexDirection:"column", gap:0, marginTop:5 }}>
            {dues.map(({dateKey,plan,d})=>{
              const col = d<=2 ? "#FF6B6B" : "#C79BFF";
              return (
                <button key={plan.id} aria-label={`${plan.title} 완료`} onClick={()=>{ setDue(dateKey, plan.id, true); setDueDone({ dateKey, id:plan.id, title:plan.title }); }}
                  style={{ display:"flex", alignItems:"center", gap:10, padding:"9px 0", cursor:"pointer", textAlign:"left", width:"100%", color:C.text, fontFamily:"inherit", background:"none", border:"none" }}>
                  <span style={{ width:22, height:22, borderRadius:7, flexShrink:0, border:`2px solid ${col}`, boxSizing:"border-box" }} />
                  <span style={{ flex:1, minWidth:0 }}>
                    <span style={{ display:"block", fontSize:13, fontWeight:800, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{plan.title}</span>
                    <span style={{ display:"block", fontSize:10.5, color:C.muted, marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>
                      {Number(dateKey.slice(5,7))}월 {Number(dateKey.slice(8))}일까지{plan.note?` · ${plan.note}`:""}</span>
                  </span>
                  <span style={{ fontSize:13, fontWeight:900, color:col, flexShrink:0 }}>{d===0?"오늘까지":dDayLabel(d)}</span>
                </button>
              );
            })}
            {dueDone && (
              <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:12, color:C.muted, padding:"4px 2px 0" }}>
                <span style={{ flex:1, minWidth:0, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>✓ {dueDone.title} 완료</span>
                <button onClick={()=>{ setDue(dueDone.dateKey, dueDone.id, false); setDueDone(null); }}
                  style={{ background:"none", border:`1px solid ${C.line}`, color:C.text, borderRadius:999, padding:"7px 13px", fontSize:11.5, fontWeight:800, cursor:"pointer", flexShrink:0 }}>되돌리기</button>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* 첫 실행 안내 — 아직 아무것도 없을 때만 */}
      {isFirstRun && (
        <Card>
          <div style={{ fontSize:15, fontWeight:800, marginBottom:6 }}>👋 처음이시죠?</div>
          <div style={{ fontSize:12.5, color:C.muted, lineHeight:1.7 }}>
            세 가지만 해두면 나머지가 알아서 계산돼요.
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:8, marginTop:12 }}>
            {[
              ["1", "몸 탭에서 키·나이·체중 넣기", "단백질 목표와 칼로리가 자동으로 잡혀요", TYPES.pull.color],
              ["2", "아래 식단에서 먹은 것 기록", "검색하거나 AI로 한 번에 넣을 수 있어요", TYPES.legs.color],
              ["3", "운동한 부위와 세트수 남기기", "통계·캘린더가 저절로 채워져요", TYPES.push.color],
            ].map(([n,title,desc,col])=>(
              <div key={n} style={{ display:"flex", gap:10, alignItems:"flex-start", background:C.surface2,
                borderRadius:11, padding:"11px 12px" }}>
                <span style={{ width:20, height:20, borderRadius:"50%", background:tint(col,0.2), color:col,
                  fontSize:11, fontWeight:900, display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>{n}</span>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontSize:12.5, fontWeight:700 }}>{title}</div>
                  <div style={{ fontSize:11, color:C.muted, marginTop:2, lineHeight:1.5 }}>{desc}</div>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize:10.5, color:C.muted, marginTop:11, lineHeight:1.55 }}>
            기록은 이 휴대폰에 저장돼요. 몸 탭에서 <b style={{color:C.text}}>백업 파일</b>을 한 번 저장해두면 폰이 바뀌어도 안전해요.
          </div>
        </Card>
      )}

      {/* 마스코트 */}
      <GlassCard slim glow={dayScore>=80?"#7DDB8A":dayScore>=50?"#8FD3FF":dayScore>=1?"#FFC24B":null}>
        <Mascot score={dayScore} proteinPct={proteinPct} workedOut={didWorkout(day)} />
      </GlassCard>

      {renderSections()}

      {/* 설정 진입 — 카드 맨 아래. 자주 쓰는 기능이 아니라 위쪽 자리를 차지할 이유가 없다 */}
      <div style={{ display:"flex", gap:8, marginTop:14 }}>
        <button onClick={()=>setSearchOpen(true)}
          style={{ flex:1, padding:"11px 0", borderRadius:11, cursor:"pointer",
            background:"transparent", border:`1px dashed ${C.line}`, color:C.muted, fontSize:11.5, fontWeight:700 }}>
          🔍 기록 검색
        </button>
        <button onClick={()=>setSettingsOpen(true)}
          style={{ flex:1, padding:"11px 0", borderRadius:11, cursor:"pointer",
            background:"transparent", border:`1px dashed ${C.line}`, color:C.muted, fontSize:11.5, fontWeight:700 }}>
          ⚙️ 설정
          {hidden.length>0 && <span style={{ marginLeft:5, opacity:0.8 }}>({hidden.length})</span>}
        </button>
      </div>
      {searchOpen && (
        <SearchSheet data={data} onClose={()=>setSearchOpen(false)} goToTab={goToTab} />
      )}
      {settingsOpen && (
        <SettingsSheet onClose={()=>setSettingsOpen(false)} onLayout={()=>setLayoutOpen(true)}
          goToTab={goToTab} hiddenCount={hidden.length} />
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
        <div style={{ fontSize:12.5, color:C.muted, lineHeight:1.6, marginBottom:4 }}>
          매일 체크할 습관을 추가해보세요. 영양제, 스트레칭, 금주, 독서 등 뭐든지요.
        </div>
      ) : (
        <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
          {habits.map((h)=>{
            const done = !!log[h.id];
            return (
              <div key={h.id} style={{ display:"flex", alignItems:"center", gap:10, padding:"10px 12px", borderRadius:12, transition:"all .2s",
                background: done?tint(TYPES.legs.color,0.13):C.surface2, border:`1.5px solid ${done?TYPES.legs.color:C.line}`, cursor:"pointer" }}
                onClick={()=>!manage && onToggle(h.id)}>
                <span style={{ fontSize:18 }}>{h.emoji}</span>
                <span style={{ flex:1, fontSize:13.5, fontWeight:700, color:done?TYPES.legs.color:C.text, textDecoration:done&&!manage?"none":"none" }}>{h.name}</span>
                {manage ? (
                  <ConfirmX onConfirm={()=>onRemoveHabit(h.id)} label="습관 삭제" />
                ) : (
                  <div style={{ width:24, height:24, borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center",
                    background:done?TYPES.legs.color:"transparent", border:`2px solid ${done?TYPES.legs.color:C.muted}`,
                    color:"#141519", fontSize:14, fontWeight:900, transition:"all .2s" }}>{done?"✓":""}</div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ display:"flex", gap:8, marginTop:10 }}>
        <button onClick={()=>{ setAddOpen(v=>!v); setManage(false); }} style={{ ...ghost, flex:1, fontSize:12.5, padding:"9px 0" }}>+ 습관 추가</button>
        {habits.length>0 && <button onClick={()=>{ setManage(v=>!v); setAddOpen(false); }} style={{ ...ghost, flex:1, fontSize:12.5, padding:"9px 0", color:manage?C.amber:C.muted, borderColor:manage?C.amber:C.line }}>{manage?"완료":"편집"}</button>}
      </div>

      {addOpen && (
        <div style={{ marginTop:8, background:C.surface2, borderRadius:12, padding:"12px" }}>
          <div style={{ fontSize:11, color:C.muted, fontWeight:700, marginBottom:6 }}>아이콘</div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>
            {HABIT_EMOJIS.map((em)=>(
              <button key={em} onClick={()=>setEmoji(em)} style={{ fontSize:17, padding:"5px 7px", borderRadius:8, cursor:"pointer",
                border:`1.5px solid ${emoji===em?TYPES.legs.color:C.line}`, background:emoji===em?tint(TYPES.legs.color,0.15):"transparent" }}>{em}</button>
            ))}
          </div>
          <input value={name} onChange={(e)=>setName(e.target.value)} placeholder="습관 이름 (예: 아침 스트레칭)"
            style={{...inp, width:"100%", boxSizing:"border-box", marginTop:10}} />
          <button onClick={submit} disabled={!name.trim()} style={{...primary(TYPES.legs.color), width:"100%", marginTop:8, opacity:name.trim()?1:0.45}}>추가</button>
        </div>
      )}
    </div>
  );
}

// ================= 수면 · 컨디션 =================

// ================= 바쁜 주간 =================
const BUSY_COLOR = "#B892FF";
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

  const box = (col)=>({ marginTop:4, marginBottom:12, padding:"11px 12px", borderRadius:11,
    background:tint(col,0.09), border:`1px solid ${tint(col,0.35)}`, fontSize:11.5, lineHeight:1.6 });
  const smallBtn = (col)=>({ fontSize:11.5, fontWeight:800, padding:"6px 10px", borderRadius:8, cursor:"pointer",
    border:`1px solid ${tint(col,0.5)}`, background:tint(col,0.12), color:col });
  const usageLine = usage.busy >= 3 && (
    <div style={{ fontSize:11, color:C.amber, fontWeight:700, marginTop:6 }}>
      ⚠️ 최근 8주 중 {usage.busy}주가 바쁜 주간 — 실제 평균 주 {usage.avg}회예요
    </div>
  );
  const cutTable = (
    <div style={{ fontSize:10.5, color:C.muted, marginTop:4 }}>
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
          <b style={{ color:BUSY_COLOR }}>🛡️ 바쁜 주간 {fmtMD(p.start)}~{fmtMD(p.end)}</b>
          <span style={{ fontSize:10.5, color:C.muted }}>{p.reason}</span>
        </div>
        <div style={{ marginTop:3 }}>
          이번 주 <b>{wk.done}/{wk.goal}회</b> — {wk.hit ? <span style={{ color:TYPES.legs.color, fontWeight:700 }}>✓ 주간 연속 유지</span>
            : <span style={{ color:C.amber, fontWeight:700 }}>{wk.goal-wk.done}회 더 하면 연속이 이어져요</span>}
        </div>
        <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:5, flexWrap:"wrap" }}>
          <span>유지 칼로리 −</span>
          <input value={p.kcalCut} inputMode="numeric"
            onChange={(e)=>patchActive(p.id, { kcalCut: Math.min(600, num(e.target.value.replace(/[^0-9]/g,""))) })}
            style={{...inp, width:52, padding:"3px 5px", textAlign:"center", fontSize:12}} />
          <span>kcal/일</span>
          {p.kcalCut !== busyKcalCut(ns.n, p.sessions, weight) && (
            <button onClick={()=>patchActive(p.id, { kcalCut: busyKcalCut(ns.n, p.sessions, weight) })}
              style={{ fontSize:10.5, color:C.muted, background:"none", border:"none", padding:0, textDecoration:"underline", cursor:"pointer" }}>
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
        <div style={{ fontSize:10.5, color:C.muted, marginTop:4 }}>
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
        <b style={{ color:BUSY_COLOR }}>🛡️ 바쁜 주간 예약 · {fmtMD(p.start)}~{fmtMD(p.end)}</b>
        <div>주 {p.sessions}회 목표 · 유지 칼로리 −{p.kcalCut}kcal/일{p.zeroSurplus ? " · 잉여 잠시 0" : ""} · {p.reason}</div>
        <button onClick={()=>saveList((l)=>l.filter((x)=>x.id!==p.id))} style={{ ...smallBtn(C.muted), marginTop:8 }}>예약 취소</button>
        {usageLine}
      </div>
    );
  }

  const recoveryBox = bs.recovery && (
    <div style={box(TYPES.legs.color)}>
      <b style={{ color:TYPES.legs.color }}>↩️ 복귀 주간</b>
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
            🛡️ 바쁜 주간 켜기 <span style={{ fontWeight:600, opacity:0.8 }}>· 이번 학기 {bs.leftWeeks}주 남음</span>
          </button>
          {usageLine}
        </div>
      ) : (
        <div style={box(BUSY_COLOR)}>
          <b style={{ color:BUSY_COLOR }}>🛡️ 바쁜 주간</b>
          <div style={{ color:C.muted, fontSize:10.5 }}>목표를 낮출 뿐 면제는 아니에요. 그 주 목표를 못 채우면 주간 연속이 끊겨요.</div>
          {[
            ["시작", [["this",`이번 주 (${fmtMD(thisMon)}~)`],["next",`다음 주 (${fmtMD(addDaysKey(thisMon,7))}~)`]], startOpt, setStartOpt],
            ["기간", [[1,"1주"],[2,"2주"]], w, setWeeks],
            ["목표", [[2,"주 2회"],[3,"주 3회"],[4,"주 4회"]], sessions, (v)=>{ setSessions(v); setCutEdit(null); }],
            ["사유", BUSY_REASONS.map((r)=>[r,r]), reason, setReason],
          ].map(([label, opts, val, set])=>(
            <div key={label} style={{ display:"flex", alignItems:"center", gap:5, marginTop:7 }}>
              <span style={{ width:30, fontSize:11, color:C.muted, fontWeight:700 }}>{label}</span>
              {opts.map(([k,l])=>{
                const dis = label==="기간" && k > maxW;
                return (
                  <button key={k} disabled={dis} onClick={()=>set(k)}
                    style={{ ...chip(val===k, BUSY_COLOR), padding:"5px 9px", fontSize:11.5, opacity:dis?0.35:1 }}>{l}</button>
                );
              })}
            </div>
          ))}
          <div style={{ display:"flex", alignItems:"center", gap:5, marginTop:9, flexWrap:"wrap" }}>
            <span style={{ fontWeight:700 }}>유지 칼로리 −</span>
            <input value={cutEdit!=null ? cutEdit : autoCut} inputMode="numeric"
              onChange={(e)=>setCutEdit(Math.min(600, num(e.target.value.replace(/[^0-9]/g,""))))}
              style={{...inp, width:52, padding:"3px 5px", textAlign:"center", fontSize:12}} />
            <span>kcal/일</span>
            {cutEdit==null ? <span style={{ fontSize:10.5, color:BUSY_COLOR, fontWeight:700 }}>추천값</span>
              : <button onClick={()=>setCutEdit(null)} style={{ fontSize:10.5, color:C.muted, background:"none", border:"none", padding:0, textDecoration:"underline", cursor:"pointer" }}>추천값 {autoCut}으로</button>}
          </div>
          {cutTable}
          {realSurplus > 0 && (
            <label style={{ display:"flex", alignItems:"center", gap:5, marginTop:7, cursor:"pointer" }}>
              <input type="checkbox" checked={zero} onChange={(e)=>setZero(e.target.checked)} style={{ margin:0, accentColor:BUSY_COLOR }} />
              잉여 칼로리(+{realSurplus}) 기간 동안 0으로
            </label>
          )}
          {!can && (
            <div style={{ fontSize:11, color:C.amber, fontWeight:700, marginTop:6 }}>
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
  const toneColor = { good:TYPES.legs.color, warn:C.amber, bad:C.danger };

  const bars = [
    { key:"workouts", label:"운동 횟수", done:doneW, goal:goalW, unit:"회", color:TYPES.push.color,
      onSet:(v)=>setGoal({ workouts: Math.max(0, Math.min(7, Math.round(num(v)))) }) },
    { key:"sets", label:"총 세트", done:doneS, goal:goalS, unit:"세트", color:TYPES.pull.color,
      onSet:(v)=>setGoal({ sets: Math.max(0, Math.min(500, Math.round(num(v)))) }) },
  ];

  return (
    <Card>
      <Row><span style={lbl}>회복 · 주간 목표</span>
        <span style={{ fontSize:11, fontWeight:800, color:toneColor[rec.level] }}>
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
                <span style={{ fontSize:12, fontWeight:700 }}>{b.label}</span>
                <div style={{ display:"flex", alignItems:"center", gap:5, fontSize:11.5, color:C.muted }}>
                  <b style={{ color: hit?TYPES.legs.color:b.color, fontSize:14 }}>{b.done}</b>
                  <span>/</span>
                  {mode==="normal" ? (
                    <input value={b.goal||""} onChange={(e)=>b.onSet(e.target.value.replace(/[^0-9]/g,""))}
                      inputMode="numeric" placeholder="목표"
                      style={{...inp, width:44, padding:"4px 5px", textAlign:"center", fontSize:12}} />
                  ) : (
                    <b style={{ color: mode==="busy"?BUSY_COLOR:TYPES.legs.color, fontSize:13 }}>{b.goal||"—"}</b>
                  )}
                  <span>{b.unit}</span>
                </div>
              </div>
              {b.goal>0 && (
                <div style={{ height:6, background:C.surface2, borderRadius:99, overflow:"hidden" }}>
                  <div style={{ width:`${pct}%`, height:"100%", borderRadius:99,
                    background: hit?TYPES.legs.color:b.color, transition:"width .3s" }} />
                </div>
              )}
            </div>
          );
        })}
        {mode!=="normal" && (
          <div style={{ fontSize:10.5, color:C.muted, lineHeight:1.5, marginTop:-4, marginBottom:6 }}>
            {mode==="busy" ? "바쁜 주간 기준으로 낮춘 목표예요 (세트는 평소의 1/3)." : "복귀 주간 목표예요 (횟수 3/4 · 세트 2/3). 다음 주부터 평소대로."}
          </div>
        )}
        {(!goalW && !goalS) && (
          <div style={{ fontSize:10.5, color:C.muted, lineHeight:1.5, marginTop:-4 }}>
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
            <div style={{ fontSize:12, fontWeight:700, marginBottom:6 }}>최근 7일 부위별 세트</div>
            <div style={{ display:"flex", flexWrap:"wrap", gap:5 }}>
              {pb.list.map(([p,v])=>(
                <span key={p} style={{ fontSize:11, padding:"3px 8px", borderRadius:99, background:C.surface2, color:C.text }}>
                  {p} <b>{v}</b>
                </span>
              ))}
            </div>
            {pb.warns.length>0 ? (
              <div style={{ marginTop:7, display:"flex", flexDirection:"column", gap:4 }}>
                {pb.warns.map((w)=>(
                  <div key={w} style={{ fontSize:11.5, color:C.amber, fontWeight:700 }}>⚖️ {w}</div>
                ))}
              </div>
            ) : pb.total>=12 ? (
              <div style={{ fontSize:11, color:TYPES.legs.color, fontWeight:600, marginTop:6 }}>✓ 부위 균형 괜찮아요</div>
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
          <div key={label} style={{ flex:1, background:C.surface2, borderRadius:10, padding:"9px 6px", textAlign:"center" }}>
            <div style={{ fontSize:9.5, color:C.muted, fontWeight:600 }}>{label}</div>
            <div style={{ fontSize:15, fontWeight:800, color:col, marginTop:2 }}>{v}</div>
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
            <div style={{ fontSize:11.5, color:TYPES.legs.color, fontWeight:600, marginTop:11 }}>
              ✓ 회복·훈련 주기·측정 모두 괜찮아요. 지금 페이스를 유지하세요.
            </div>
          );
        }
        return (
          <div style={{ marginTop:11, display:"flex", flexDirection:"column", gap:7 }}>
            {all.map((f,i)=>(
              <div key={i} style={{ display:"flex", gap:8, alignItems:"flex-start", padding:"10px 12px", borderRadius:10,
                background:tint(toneColor[f.tone],0.09), border:`1px solid ${tint(toneColor[f.tone],0.32)}` }}>
                <span style={{ fontSize:13, lineHeight:1.35, flexShrink:0 }}>{f.tone==="bad"?"⚠️":"⚡"}</span>
                <span style={{ fontSize:11.5, color:toneColor[f.tone], fontWeight:700, lineHeight:1.6 }}>{f.msg}</span>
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
    { key:"carb",    label:"탄수", short:"탄", g:num(carbs),   pct:pctOf(cCal), goal:goal.carb,    color:"#5AA9FF" },
    { key:"protein", label:"단백", short:"단", g:num(protein), pct:pctOf(pCal), goal:goal.protein, color:TYPES.legs.color },
    { key:"fat",     label:"지방", short:"지", g:num(fat),     pct:pctOf(fCal), goal:goal.fat,     color:"#FFB74B" },
  ];
  // 권장 대비 편차가 가장 큰 항목으로 한 줄 코멘트
  const worst = has ? [...items].sort((a,b)=>Math.abs(b.pct-b.goal)-Math.abs(a.pct-a.goal))[0] : null;
  const gap = worst ? worst.pct - worst.goal : 0;
  const comment = !has ? "음식을 기록하면 비율이 표시돼요"
    : Math.abs(gap) <= 5 ? `${goal.label} 권장 비율에 잘 맞아요 👍`
    : `${worst.label}이 권장보다 ${Math.abs(gap)}%p ${gap>0?"많아요":"적어요"}`;

  return (
    <div style={{ marginTop:18 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:9 }}>
        <span style={{ fontSize:12, fontWeight:800, color:C.muted }}>탄단지 비율</span>
        <span style={{ fontSize:10.5, fontWeight:700, color:goal.color, background:tint(goal.color,0.13),
          border:`1px solid ${tint(goal.color,0.4)}`, borderRadius:999, padding:"3px 9px" }}>{goal.label} 기준</span>
      </div>

      {/* 실제 비율 통짜 바 */}
      <div style={{ display:"flex", height:22, borderRadius:8, overflow:"hidden", background:C.surface2 }}>
        {has ? items.map((it)=> it.pct>0 && (
          <div key={it.key} style={{ width:`${it.pct}%`, background:it.color, display:"flex", alignItems:"center",
            justifyContent:"center", transition:"width .35s" }}>
            {it.pct>=12 && <span style={{ fontSize:10.5, fontWeight:800, color:"#141519" }}>{it.pct}%</span>}
          </div>
        )) : <div style={{ width:"100%", display:"flex", alignItems:"center", justifyContent:"center" }}>
              <span style={{ fontSize:10.5, color:C.muted }}>기록 없음</span></div>}
      </div>

      {/* 항목별 실제 vs 권장 */}
      <div style={{ display:"flex", gap:6, marginTop:9 }}>
        {items.map((it)=>{
          const d = it.pct - it.goal;
          const ok = Math.abs(d) <= 5;
          return (
            <div key={it.key} style={{ flex:1, minWidth:0, background:C.surface2, borderRadius:9, padding:"8px 7px" }}>
              <div style={{ display:"flex", alignItems:"center", gap:4 }}>
                <span style={{ width:7, height:7, borderRadius:"50%", background:it.color, flexShrink:0 }} />
                <span style={{ fontSize:10.5, color:C.muted, fontWeight:600 }}>{it.label}</span>
              </div>
              <div style={{ fontSize:15, fontWeight:800, color:it.color, marginTop:3 }}>{it.pct}<span style={{ fontSize:10 }}>%</span></div>
              <div style={{ fontSize:9.5, color:C.muted, marginTop:1 }}>{Math.round(it.g)}g · 권장 {it.goal}%</div>
              {has && (
                <div style={{ fontSize:9.5, fontWeight:800, marginTop:2, color: ok?TYPES.legs.color:C.amber }}>
                  {ok ? "적정" : `${d>0?"▲":"▼"}${Math.abs(d)}%p`}
                </div>
              )}
            </div>
          );
        })}
      </div>
      <div style={{ fontSize:11, color: has&&Math.abs(gap)<=5?TYPES.legs.color:C.muted, marginTop:8, fontWeight:600 }}>{comment}</div>
    </div>
  );
}

function NutriMini({ label, value, target, color, overColor }) {
  const over = target != null && value > target;
  return (
    <div style={{ flex:1, minWidth:0 }}>
      <div style={{ fontSize:11, color:C.muted, whiteSpace:"nowrap" }}>{label} <b style={{ color:over?overColor:C.text, fontSize:13 }}>{Math.round(value)}</b>{target!=null?` / ${Math.round(target)}g`:"g"}</div>
      {target!=null && (
        <div style={{ height:5, background:C.surface2, borderRadius:99, marginTop:6, overflow:"hidden" }}>
          <div style={{ width:`${target?Math.min(100, value/target*100):0}%`, height:"100%", background:over?overColor:color, borderRadius:99 }} />
        </div>
      )}
    </div>
  );
}


// ================= 계량 기준 가이드 =================
// "얼마나 먹었지?"가 가장 막히는 지점이라, 손·그릇 기준을 한 곳에 모아둔다.

const CountUp = ({value, decimals=0, suffix=""}) => {
  const v = useCountUp(num(value));
  return <>{v.toFixed(decimals)}{suffix}</>;
};

// 컨페티

function Confetti({ fire }) {
  const [parts, setParts] = useState([]);
  useEffect(()=>{
    if (!fire) return;
    const colors = ["#FF6B3D","#35C4D8","#7DDB8A","#FFC24B","#C9A6FF","#FF8FB0"];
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

// 고급 원형 게이지

function Mascot({ score, proteinPct, workedOut }) {
  const mood = score>=80 ? "great" : score>=50 ? "ok" : score>=1 ? "meh" : "sleep";
  const cfg = {
    great: { body:"#7DDB8A", cheek:"#FF9BB0", msg:"오늘 완벽해요! 🔥" },
    ok:    { body:"#8FD3FF", cheek:"#FFB3C1", msg:"잘 하고 있어요 💪" },
    meh:   { body:"#FFC24B", cheek:"#FFB3C1", msg:"조금만 더 채워봐요" },
    sleep: { body:"#8A8D98", cheek:"transparent", msg:"오늘 기록을 시작해요" },
  }[mood];
  return (
    <div style={{ display:"flex", alignItems:"center", gap:12 }}>
      <div className="mascot-float" style={{ position:"relative", width:46, height:46, flexShrink:0 }}>
        <svg width="46" height="46" viewBox="0 0 74 74">
          <ellipse cx="37" cy="68" rx="20" ry="4" fill="rgba(0,0,0,0.25)" />
          <circle cx="37" cy="36" r="26" fill={cfg.body} style={{ transition:"fill .5s" }} />
          <circle cx="37" cy="36" r="26" fill="url(#mascotShine)" />
          <circle cx="24" cy="42" r="5" fill={cfg.cheek} opacity="0.6" style={{ transition:"fill .5s" }} />
          <circle cx="50" cy="42" r="5" fill={cfg.cheek} opacity="0.6" style={{ transition:"fill .5s" }} />
          {mood==="sleep" ? (
            <>
              <path d="M26 34 q4 3 8 0" stroke="#141519" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <path d="M40 34 q4 3 8 0" stroke="#141519" strokeWidth="2.5" fill="none" strokeLinecap="round" />
              <text x="53" y="25" fontSize="12" fill="#141519" fontWeight="800">z</text>
            </>
          ) : mood==="great" ? (
            <>
              <path d="M25 34 q5 -6 10 0" stroke="#141519" strokeWidth="2.8" fill="none" strokeLinecap="round" />
              <path d="M39 34 q5 -6 10 0" stroke="#141519" strokeWidth="2.8" fill="none" strokeLinecap="round" />
            </>
          ) : (
            <>
              <circle className="mascot-eye" cx="30" cy="34" r="3.2" fill="#141519" />
              <circle className="mascot-eye" cx="44" cy="34" r="3.2" fill="#141519" />
            </>
          )}
          {mood==="great" && <path d="M28 44 q9 9 18 0" stroke="#141519" strokeWidth="2.8" fill="none" strokeLinecap="round" />}
          {mood==="ok" && <path d="M31 45 q6 5 12 0" stroke="#141519" strokeWidth="2.5" fill="none" strokeLinecap="round" />}
          {mood==="meh" && <path d="M32 46 h10" stroke="#141519" strokeWidth="2.5" fill="none" strokeLinecap="round" />}
          {mood==="sleep" && <circle cx="37" cy="46" r="2" fill="#141519" />}
          <defs>
            <radialGradient id="mascotShine" cx="0.35" cy="0.3" r="0.7">
              <stop offset="0%" stopColor="rgba(255,255,255,0.45)" />
              <stop offset="45%" stopColor="rgba(255,255,255,0)" />
            </radialGradient>
          </defs>
        </svg>
      </div>
      <div style={{ flex:1, minWidth:0 }}>
        <div style={{ fontSize:15, fontWeight:800, color:cfg.body, transition:"color .5s" }}>{cfg.msg}</div>
        <div style={{ fontSize:11.5, color:C.muted, marginTop:2, lineHeight:1.4 }}>
          {mood==="sleep" ? "단백질·운동·습관을 기록하면 캐릭터가 깨어나요" :
           `오늘 달성도 ${Math.round(score)}%${workedOut?" · 운동 완료 💪":""}`}
        </div>
      </div>
    </div>
  );
}

const ReportItem = ({label,value,color}) => (  <div style={{ minWidth:0 }}>
    <div style={{ fontSize:10, color:C.muted, fontWeight:600 }}>{label}</div>
    <div style={{ fontSize:15.5, fontWeight:800, color, marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{value}</div>
  </div>
);
