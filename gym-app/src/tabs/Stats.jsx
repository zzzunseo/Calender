import { useState, useMemo } from "react";
import { C, disp, TYPES, PARTS, PART_GROUPS, partBreakdown, CARDIO, cardioInfo, WEEKDAYS, dowOf, MOODS, STUDY_ACCENT, isMastered, isOftenWrong, isStudying, keyOf, todayKey, num, show1, rd1, fmtMin,
  lastNDays, didWorkout, burnedKcal, cardioItems, cardioMin, cardioKcal, cardioOneKcal, didCardio, cardioGoalOf, macroTargets, proteinRangeKg, weekStreak, weekGoalFor, mondayOf, addDaysKey, busyUsage, busyStatus, LineChart, lbl, chip, inp, ghost, primary, ConfirmX } from "../shared.jsx";
import { Ico } from "../icons.jsx";
import { ListRows, InfoSheet } from "./ListSheet.jsx";
import { MetricPicker, MetricPanel, BodyMap } from "./StatsParts.jsx";
import { coachReport } from "../coach.js";
import { findPatterns } from "../patterns.js";

// 운동 연속은 주 단위 — 월~일 한 주에 그 주 목표(바쁜 주간이면 낮춘 목표)를 채우면 1주
const weekStreakInfo = (data) => {
  const current = weekStreak(data).streak;
  const keys = Object.keys(data.schedule||{}).sort();
  if (!keys.length) return { current, best: current };
  const thisMon = mondayOf(todayKey());
  let best = 0, run = 0;
  for (let mon = mondayOf(keys[0]); mon < thisMon; mon = addDaysKey(mon, 7)) {
    let c = 0; for (let i=0;i<7;i++) if (didWorkout(data.schedule[addDaysKey(mon,i)])) c++;
    if (c >= weekGoalFor(data, mon).goal) { run++; if (run>best) best=run; } else run = 0;
  }
  return { current, best: Math.max(best, current) };
};

const streakInfo = (schedule, checkFn) => {
  let current = 0;
  const base = new Date();
  if (checkFn(todayKey())) current++;
  for (let i=1;i<400;i++){ const dd=new Date(); dd.setDate(base.getDate()-i); const kk=keyOf(dd.getFullYear(),dd.getMonth(),dd.getDate()); if(checkFn(kk)) current++; else break; }
  const keys = Object.keys(schedule||{});
  if (!keys.length) return { current, best: current };
  const start = new Date(keys.sort()[0]+"T00:00:00");
  const end = new Date();
  let best=0, run=0;
  for (let d=new Date(start); d<=end; d.setDate(d.getDate()+1)) {
    const kk = keyOf(d.getFullYear(), d.getMonth(), d.getDate());
    if (checkFn(kk)) { run++; if(run>best) best=run; } else run=0;
  }
  return { current, best: Math.max(best, current) };
};
// 기간 프리셋: 일간=오늘, 주간=최근7일, 월간=최근30일

const rangeDays = (range) => range==="day" ? [todayKey()] : range==="week" ? lastNDays(7) : lastNDays(30);

const rangeLabel = (range) => range==="day" ? "오늘" : range==="week" ? "최근 7일" : "최근 30일";
// 직전 동일 길이 기간 (주간이면 그 전 7일, 월간이면 그 전 30일, 일간이면 어제)

const prevRangeDays = (range) => {
  const n = range==="day" ? 1 : range==="week" ? 7 : 30;
  return [...Array(n)].map((_,i)=>{ const d=new Date(); d.setDate(d.getDate()-(2*n-1-i)); return keyOf(d.getFullYear(),d.getMonth(),d.getDate()); });
};

const est1RM = (w, r) => {
  const W = num(w), R = num(r);
  if (W<=0 || R<=0) return null;
  if (R === 1) return rd1(W);
  return rd1(W * (1 + R/30));
};
// 종목별 기록 모음 — 최고 중량·최고 1RM·최근값·PR 날짜

const liftStats = (schedule) => {
  const byName = {};
  for (const kk of Object.keys(schedule||{})) {
    const ml = schedule[kk]?.mainLift;
    if (!ml || !ml.name || num(ml.w) <= 0) continue;
    const name = String(ml.name).trim();
    const w = num(ml.w), r = num(ml.r) || 1;
    const e1 = est1RM(w, r);
    byName[name] = byName[name] || { name, sessions: [] };
    byName[name].sessions.push({ date: kk, w, r, e1 });
  }
  const t = new Date(); t.setHours(0,0,0,0);
  return Object.values(byName).map((g)=>{
    g.sessions.sort((a,b)=> a.date.localeCompare(b.date));
    const last = g.sessions[g.sessions.length-1];
    const bestW  = g.sessions.reduce((m,x)=> x.w  > m.w  ? x : m, g.sessions[0]);
    const best1  = g.sessions.reduce((m,x)=> (x.e1||0) > (m.e1||0) ? x : m, g.sessions[0]);
    const first = g.sessions[0];
    const daysAgo = Math.round((t - new Date(last.date+"T00:00:00"))/86400000);
    // 최고 중량이 갱신된 순간만 뽑아 성장 이력을 만든다
    const prs = [];
    let peak = 0;
    for (const x of g.sessions) {
      if (x.w > peak) { prs.push({ date:x.date, w:x.w, r:x.r, e1:x.e1, gain: peak>0 ? rd1(x.w-peak) : null }); peak = x.w; }
    }
    return {
      name: g.name, count: g.sessions.length, sessions: g.sessions, prs,
      last, bestW, best1, first, daysAgo,
      gain: rd1(last.w - first.w),                  // 처음 대비 중량 변화
      isPR: last.w >= bestW.w && g.sessions.length >= 2,  // 최근이 최고 중량인가
    };
  }).sort((a,b)=> a.daysAgo - b.daysAgo || b.count - a.count);
};

// 시트 안에 들어가는 내용
function LiftProgress({ schedule, mutate }) {
  const stats = liftStats(schedule);
  const [pick, setPick] = useState(null);
  const [renaming, setRenaming] = useState(false);
  const [newName, setNewName] = useState("");
  const [renameMsg, setRenameMsg] = useState("");

  // 기록에 남은 종목 이름을 한꺼번에 바꾼다.
  // 같은 운동을 "벤치"·"벤치프레스"처럼 다르게 적어 따로 잡힌 경우, 같은 이름으로 맞추면 하나로 합쳐진다.
  const doRename = () => {
    const from = sel.name;
    const to = newName.trim();
    if (!to) { setRenameMsg("새 이름을 입력해주세요."); return; }
    if (to === from) { setRenaming(false); return; }
    mutate((prev)=>{
      const next = { ...prev.schedule };
      for (const kk of Object.keys(next)) {
        const ml = next[kk]?.mainLift;
        if (ml && String(ml.name).trim() === from) {
          next[kk] = { ...next[kk], mainLift: { ...ml, name: to } };
        }
      }
      return { ...prev, schedule: next };
    }, `"${from}" → "${to}" 이름 변경`);
    setPick(to);          // 바뀐 이름으로 계속 보고 있게
    setRenaming(false);
  };

  // 종목 삭제 — 그 종목으로 남긴 대표운동 기록만 지운다.
  // 그날의 부위 세트수·식단 같은 나머지 기록은 그대로 둔다.
  const doDelete = () => {
    const from = sel.name;
    mutate((prev)=>{
      const next = { ...prev.schedule };
      for (const kk of Object.keys(next)) {
        const ml = next[kk]?.mainLift;
        if (ml && String(ml.name).trim() === from) {
          next[kk] = { ...next[kk], mainLift: null };
        }
      }
      return { ...prev, schedule: next };
    }, `"${from}" 기록 ${sel.count}건`);
    setPick(null);        // 첫 종목으로 돌아가기
    setRenaming(false);
  };
  if (stats.length === 0) return <div style={{ fontSize:14, color:C.muted, marginTop:12, lineHeight:1.6 }}>오늘 탭 운동 기록의 "오늘의 대표운동"에 종목, 무게, 횟수를 남기면 무게가 늘어나는 그래프가 나와요.</div>;
  const sel = stats.find(x=>x.name===pick) || stats[0];
  const hist = sel.sessions.slice(-10).map(x=>({ label:x.date.slice(5).replace("-","."), value:x.w }));
  const prs = stats.filter(x=>x.isPR && x.daysAgo<=14);

  return (
    <div>
      {/* 최근 최고 기록 갱신 */}
      {prs.length>0 && (
        <div style={{ marginTop:12, fontSize:15, fontWeight:700, color:C.good, lineHeight:1.5 }}>
          최근 최고 기록 {prs.slice(0,3).map(x=>`${x.name} ${x.bestW.w}kg`).join(", ")}{prs.length>3?` 외 ${prs.length-3}개`:""}
        </div>
      )}

      {/* 종목 선택 */}
      {stats.length>1 && (
        <div style={{ display:"flex", gap:5, marginTop:11, overflowX:"auto" }}>
          {stats.map((x)=>(
            <button key={x.name} onClick={()=>{ setPick(x.name); setRenaming(false); }}
              style={{...chip(sel.name===x.name, C.accent), padding:"5px 11px", fontSize:12, whiteSpace:"nowrap", flexShrink:0}}>
              {x.name}
            </button>
          ))}
        </div>
      )}

      {/* 종목 이름 바꾸기 — 같은 운동을 다른 이름으로 적어 따로 잡힌 걸 합칠 때 쓴다 */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:10 }}>
        <span style={{ fontSize:13, fontWeight:700 }}>{sel.name}</span>
        <span style={{ display:"flex", alignItems:"center", gap:10 }}>
          <button onClick={()=>{ setRenaming(v=>!v); setNewName(sel.name); setRenameMsg(""); }}
            style={{ background:"none", border:"none", color:C.accent, fontSize:12,
              fontWeight:700, cursor:"pointer", padding:0 }}>
            {renaming ? "닫기" : "이름 바꾸기"}
          </button>
          <ConfirmX onConfirm={doDelete} label={`${sel.count}건 삭제`} />
        </span>
      </div>

      {renaming && (
        <div style={{ marginTop:9, padding:"12px", background:C.surface2, borderRadius:6 }}>
          <input value={newName} onChange={(e)=>{ setNewName(e.target.value); setRenameMsg(""); }}
            placeholder="새 종목 이름"
            style={{...inp, width:"100%", boxSizing:"border-box"}} />
          {/* 이미 있는 이름을 고르면 두 기록이 하나로 합쳐진다 */}
          {(()=>{
            const t = newName.trim();
            const merge = t && stats.find(x=>x.name!==sel.name && x.name.toLowerCase()===t.toLowerCase());
            return merge ? (
              <div style={{ fontSize:12, color:C.amber, marginTop:7, lineHeight:1.55 }}>
                "{merge.name}" 과 합쳐져요. 두 기록({sel.count}회 + {merge.count}회)이 한 종목이 돼요.
              </div>
            ) : (
              <div style={{ fontSize:11, color:C.muted, marginTop:7, lineHeight:1.55 }}>
                지금까지 이 이름으로 남긴 기록 {sel.count}건이 모두 새 이름으로 바뀌어요.
              </div>
            );
          })()}
          {stats.length>1 && (
            <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginTop:8 }}>
              {stats.filter(x=>x.name!==sel.name).map(x=>(
                <button key={x.name} onClick={()=>setNewName(x.name)}
                  style={{...chip(false, C.amber), padding:"4px 9px", fontSize:11}}>
                  {x.name}에 합치기
                </button>
              ))}
            </div>
          )}
          {renameMsg && <div style={{ fontSize:12, color:C.danger, marginTop:7 }}>{renameMsg}</div>}
          <div style={{ display:"flex", gap:7, marginTop:10 }}>
            <button onClick={()=>setRenaming(false)} style={{...ghost, flex:1}}>취소</button>
            <button onClick={doRename} style={{...primary(C.accent), flex:2}}>이름 바꾸기</button>
          </div>
        </div>
      )}

      {/* 선택 종목 요약 */}
      <div style={{ display:"flex", gap:6, marginTop:12 }}>
        {[["최근", `${sel.last.w}`, `kg×${sel.last.r||1}`, C.text],
          ["최고 중량", `${sel.bestW.w}`, "kg", C.accent],
          ["추정 1RM", sel.best1.e1!=null?`${sel.best1.e1}`:"—", "kg", C.info]].map(([label,v,unit,col])=>(
          <div key={label} style={{ flex:1, minWidth:0, background:C.surface2, borderRadius:6, padding:"9px 6px", textAlign:"center" }}>
            <div style={{ fontSize:11, color:C.muted, fontWeight:600 }}>{label}</div>
            <div style={{ fontSize:16, fontWeight:700, color:col, marginTop:2 }}>{v}<span style={{ fontSize:10, color:C.muted }}>{unit}</span></div>
          </div>
        ))}
      </div>

      {sel.count>=2 && (
        <div style={{ fontSize:12, color:C.muted, marginTop:8, lineHeight:1.55 }}>
          처음 기록({sel.first.date.slice(5).replace("-",".")} {sel.first.w}kg) 대비{" "}
          <b style={{ color: sel.gain>0?C.good : sel.gain<0?C.danger:C.muted }}>
            {sel.gain>0?"+":""}{sel.gain}kg
          </b>
          {" · "}{sel.count}회 기록 · 마지막 {sel.daysAgo===0?"오늘":`${sel.daysAgo}일 전`}
        </div>
      )}

      {hist.length>=2 ? (
        <div style={{ marginTop:10 }}>
          <LineChart points={hist} color={C.accent} unit="kg" />
        </div>
      ) : (
        <div style={{ fontSize:12, color:C.muted, marginTop:10 }}>
          같은 종목을 2회 이상 기록하면 추이 그래프가 나와요.
        </div>
      )}

      {/* 최고 기록 갱신 이력 (7번) */}
      {sel.prs.length>1 && (
        <div style={{ marginTop:14 }}>
          <div style={{ fontSize:12, color:C.muted, fontWeight:600, marginBottom:8 }}>
            최고 기록 갱신 {sel.prs.length}회
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
            {[...sel.prs].reverse().slice(0,6).map((pr,i,arr)=>{
              const newest = i===0;
              return (
                <div key={pr.date} style={{ display:"flex", alignItems:"center", gap:9 }}>
                  <span style={{ width:6, height:6, borderRadius:"50%", flexShrink:0,
                    background: newest?C.accent:C.line }} />
                  <span style={{ fontSize:11, color:C.muted, width:48, flexShrink:0 }}>
                    {pr.date.slice(2).replace(/-/g,".")}
                  </span>
                  <span style={{ fontSize:13, fontWeight:700, color: newest?C.accent:C.text }}>
                    {pr.w}kg<span style={{ fontSize:11, color:C.muted, fontWeight:600 }}>×{pr.r}</span>
                  </span>
                  {pr.gain!=null && (
                    <span style={{ fontSize:11, fontWeight:700, color:C.good }}>+{pr.gain}kg</span>
                  )}
                  {newest && <span style={{ fontSize:11, color:C.accent, fontWeight:700, marginLeft:"auto" }}>최고</span>}
                </div>
              );
            })}
          </div>
          {sel.prs.length>1 && (
            <div style={{ fontSize:11, color:C.muted, marginTop:8, lineHeight:1.5 }}>
              {sel.prs[0].date.slice(5).replace("-",".")} {sel.prs[0].w}kg에서 시작해
              <b style={{ color:C.good }}> +{rd1(sel.bestW.w - sel.prs[0].w)}kg</b> 늘었어요.
            </div>
          )}
        </div>
      )}

      <div style={{ fontSize:12, color:C.muted, marginTop:12, lineHeight:1.5 }}>추정 1RM은 한 번에 들 수 있는 최대 무게예요. 8회 이하로 한 기록일 때 잘 맞아요.</div>
    </div>
  );
}

// ================= 주간 코칭 (시트) =================
// 통계는 "무슨 일이 있었나"까지만 보여준다. 여기는 "그래서 다음 주에 뭘 바꿀까"를 숫자로 준다.
// 기간 전환과 무관하게 항상 최근 7일 대 그 전 7일로 본다 — 조정 주기가 주 단위라서.
const block = { background:C.surface2, borderRadius:8, padding:"14px", marginTop:8 };
const small = { fontSize:14, color:C.muted, lineHeight:1.55 };

function CoachSheet({ data, rep, mutate }) {
  const [applied, setApplied] = useState(false);
  if (!rep.ok) return <div style={{ ...small, marginTop:12 }}>{rep.reason}</div>;
  const u = busyUsage(data), b = busyStatus(data);
  const showBusy = u.busy || b.active || b.recovery;
  return (<>
    {rep.actions.length===0 && <div style={{ ...block, fontSize:16, fontWeight:700, color:C.good }}>이번 주는 고칠 게 없어요</div>}
    {rep.actions.map((it)=>(
      <div key={it.key} style={block}>
        <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:16, fontWeight:700 }}>
          <Ico e={it.icon} size={18} style={{ color: it.level==="bad"?C.danger:C.accent }} />{it.title}
        </div>
        {it.action && <div style={{ fontSize:15, lineHeight:1.5, marginTop:6 }}>{it.action}</div>}
        <div style={{ ...small, marginTop:4 }}>{it.detail}</div>
        {/* 제안을 프로필 목표에 바로 반영 — 계산을 손으로 옮겨 적는 수고를 없앤다 */}
        {it.newSurplus != null && (
          <button disabled={applied} onClick={()=>{ mutate((prev)=>({ ...prev, profile:{ ...prev.profile, surplus: it.newSurplus } })); setApplied(true); }}
            style={{ ...primary(applied ? C.muted : C.accent), width:"100%", minHeight:44, marginTop:10, cursor: applied ? "default" : "pointer" }}>
            {applied ? "목표에 반영됨 ✓" : `목표를 유지 ${it.newSurplus >= 0 ? "+" : ""}${it.newSurplus}kcal로 바꾸기`}
          </button>
        )}
      </div>
    ))}
    {rep.goods.length>0 && (<>
      <div style={{ ...lbl, marginTop:22 }}>잘 되고 있어요</div>
      <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:10 }}>
        {rep.goods.map((g)=><span key={g.key} style={{ display:"inline-flex", alignItems:"center", gap:6, fontSize:14, fontWeight:600, color:C.good, background:C.surface2, borderRadius:6, padding:"8px 11px" }}><Ico e={g.icon} />{g.title}</span>)}
      </div>
    </>)}
    {(rep.infos.length>0 || showBusy) && (<>
      <div style={{ ...lbl, marginTop:22 }}>참고</div>
      {showBusy ? <div style={{ ...small, marginTop:8 }}>{b.active ? "바쁜 주간 중이에요. " : b.recovery ? "복귀 주간이에요. " : ""}최근 8주 중 {u.busy}주가 바쁜 주간이었고, 실제로는 주 {u.avg}회 했어요.{u.busy>=3 ? " 이게 평소라면 주간 목표를 낮추는 게 나아요." : ""}</div> : null}
      {rep.infos.map((i)=><div key={i.key} style={{ ...small, marginTop:8 }}><b style={{ color:C.text }}>{i.title}</b><br/>{i.detail}{i.action ? ` ${i.action}` : ""}</div>)}
    </>)}
  </>);
}

// ================= 내 패턴 (시트) =================
// 코칭이 "정해둔 기준에 내 기록을 맞춰보는" 것이라면, 여기는 기준 없이 내 기록끼리 짝지어 실제로 같이 움직이는 것만 골라낸다.
function PatternSheet({ rep }) {
  if (!rep.ok) {
    const pct = Math.min(100, Math.round(rep.recorded / (rep.recorded + rep.need) * 100));
    return (<>
      <div style={{ fontSize:16, fontWeight:600, marginTop:12 }}>{rep.need}일 더 기록하면 나와요</div>
      <div style={{ height:12, background:C.surface2, borderRadius:4, overflow:"hidden", marginTop:12 }}><div style={{ width:`${pct}%`, height:"100%", background:C.accent }} /></div>
      <div style={{ ...small, marginTop:8 }}>지금까지 {rep.recorded}일 모였어요. 수면, 식사, 운동, 컨디션이 서로 어떻게 움직이는지 찾아줘요.</div>
    </>);
  }
  if (rep.findings.length===0) return <div style={{ ...small, marginTop:12 }}>{rep.tested}가지를 살펴봤는데 뚜렷한 관계는 아직 없어요. 기록이 더 쌓이면 다시 찾아볼게요.</div>;
  return (<>
    {rep.findings.map((f)=>(
      <div key={f.key} style={block}>
        <div style={{ fontSize:16, fontWeight:700, lineHeight:1.4, color: f.good ? C.good : C.accent }}>{f.title}</div>
        <div style={{ fontSize:14, lineHeight:1.55, marginTop:5 }}>{f.detail}</div>
        <div style={{ ...small, fontSize:13, marginTop:3 }}>{f.note.split(" · ")[0]}</div>
      </div>
    ))}
    <div style={{ ...small, fontSize:13, marginTop:12 }}>같이 움직였다는 뜻이지, 원인이라는 뜻은 아니에요.</div>
  </>);
}

// ================= 말 다듬기 =================
const hasBatchim = (w) => { const c = w.charCodeAt(w.length-1) - 0xAC00; return c>=0 && c<11172 && c%28>0; };
const comma = (n) => Math.round(n).toLocaleString();
const to10 = (n) => Math.max(10, Math.round(n/10)*10);
const chickenG = (g) => Math.ceil(g/0.23/5)*5;   // 닭가슴살 100g = 단백질 23g

// 안 한 부위를 큰 이름으로 묶어 한 문장으로 만든다 (이두+삼두 → 팔)
const emptyTitle = (missed) => {
  const has = (p)=>missed.includes(p), out = [];
  const push = (n)=>{ if (!out.includes(n)) out.push(n); };
  for (const p of missed) {
    if (p==="이두" || p==="삼두") push(has("이두") && has("삼두") ? "팔" : p);
    else if (p==="가슴안쪽" && has("가슴")) push("가슴");
    else push(p);
  }
  if (out.length===1) return `${out[0]}${hasBatchim(out[0])?"이":"가"} 비었어요`;
  if (out.length===2) return `${out[0]}${hasBatchim(out[0])?"과":"와"} ${out[1]}${hasBatchim(out[1])?"이":"가"} 비었어요`;
  return `${out.length}곳이 비었어요`;
};

const FIRST = { protein:"protein", kcal:"net", sleep:"sleep", water:"water", freq:"workout", volume:"workout", balance:"workout" };

export default function Stats({ data, target, tdee, weight, mutate, goToTab }) {
  const [range, setRange] = useState("week");
  const [open, setOpen] = useState(null);      // 열린 시트
  const [part, setPart] = useState(null);      // 몸 그림에서 고른 부위
  const coach = useMemo(()=>coachReport(data, { tdee, weight, target }), [data, tdee, weight, target?.low]);
  const patterns = useMemo(()=>findPatterns(data), [data]);
  // 처음 열면 제일 급한 항목부터 보여준다
  const [sel, setSel] = useState(()=> FIRST[(coach.actions||[]).find(a=>FIRST[a.key])?.key] || "protein");

  const days = rangeDays(range);
  const nDays = days.length;
  const weeks = nDays/7;
  const surplus = num(data.profile.surplus);
  const studying = isStudying(data);
  const mt = macroTargets(tdee, surplus, weight, target?target.high:null, data.profile.macroGoal || "lean", proteinRangeKg(data.profile));
  const today = todayKey();

  // 하루별 지표 뽑기
  const dayRow = (dk) => {
    const e = data.schedule[dk] || {};
    const foods = e.foods || [];
    const kcalIn = foods.reduce((s,f)=>s+num(f.kcal),0);
    const kcalOut = burnedKcal(e, weight);
    return {
      dk, kcalIn, kcalOut, net: tdee!=null ? kcalIn - tdee - kcalOut : null,
      protein: foods.reduce((s,f)=>s+num(f.protein),0), sugar: foods.reduce((s,f)=>s+num(f.sugar),0),
      studyMin: (data.study||[]).filter((s)=>s.date===dk).reduce((a,s)=>a+s.minutes,0),
      sleep: num(e.sleep?.hours), water: num(e.water), hasFood: foods.length>0, worked: didWorkout(e), type:e.type, partSets: e.partSets || {},
      mood: num(e.mood), cardio: didCardio(e), cardioMin: cardioMin(e.cardio), cardioKcal: cardioKcal(e.cardio, weight), cardioList: cardioItems(e.cardio), cardioEst: cardioItems(e.cardio).reduce((s,c)=>s+(num(c.kcal)>0 ? 0 : cardioOneKcal(c, weight)), 0),
      habits: data.habits.filter(h=>(e.habitLog||{})[h.id]).length,
    };
  };
  const perDay = days.map(dayRow);
  // 일간은 숫자만 오늘 것이고, 막대는 흐름이 보이게 최근 7일을 그린다
  const chart = range==="day" ? lastNDays(7).map(dayRow) : perDay;

  // 평균/합계 (식단 기록이 있는 날 기준 평균이 공정함)
  const avg = (arr, f) => arr.length ? arr.reduce((s,x)=>s+f(x),0)/arr.length : 0;
  const foodDays = perDay.filter(d=>d.hasFood);
  const avgProtein = Math.round(avg(foodDays, d=>d.protein));
  const avgSugar = Math.round(avg(foodDays, d=>d.sugar));
  const avgIn = Math.round(avg(foodDays, d=>d.kcalIn));
  const avgNet = tdee!=null && foodDays.length ? Math.round(avg(foodDays, d=>d.net)) : null;
  const sleepDays = perDay.filter(d=>d.sleep>0);
  const avgSleep = sleepDays.length ? rd1(avg(sleepDays, d=>d.sleep)) : null;
  const avgWater = rd1(avg(perDay, d=>d.water));
  const totalStudy = perDay.reduce((s,d)=>s+d.studyMin,0);
  const workoutCount = perDay.filter(d=>d.worked).length;

  // 직전 같은 길이 기간 — "지난주/지난달과 비교"용
  const prevDays = prevRangeDays(range).map(dayRow);
  const prevFood = prevDays.filter(d=>d.hasFood), prevSleepDays = prevDays.filter(d=>d.sleep>0);
  const prev = {
    protein: Math.round(avg(prevFood, d=>d.protein)),
    net: tdee!=null && prevFood.length ? Math.round(avg(prevFood, d=>d.net)) : null,
    sleep: prevSleepDays.length ? rd1(avg(prevSleepDays, d=>d.sleep)) : null,
    water: rd1(avg(prevDays, d=>d.water)),
    study: prevDays.reduce((s,d)=>s+d.studyMin,0),
    workouts: prevDays.filter(d=>d.worked).length,
    hasData: prevDays.some(d=>d.hasFood||d.worked||d.sleep>0||d.studyMin>0),
  };
  // 체중 변화: 각 기간 끝 시점 기준 가장 최근 측정값 비교
  const measuresAsc = [...data.measurements].sort((a,b)=>a.date.localeCompare(b.date));
  const weightAt = (dateKey) => { let w=null; for(const x of measuresAsc){ if(x.date<=dateKey) w=x.weight; else break; } return w; };
  const curW = weightAt(days[days.length-1]), prevW = weightAt(prevDays[prevDays.length-1].dk);

  const cmp = [
    foodDays.length && prevFood.length ? { label:"단백질", cur:`${avgProtein}g`, d:avgProtein-prev.protein, unit:"g", good:(d)=>d>0 } : null,
    avgNet!=null && prev.net!=null ? { label:"칼로리", cur:`${comma(avgIn)}`, d:avgNet-prev.net, unit:"kcal", good:()=>Math.abs(avgNet-surplus) < Math.abs(prev.net-surplus) } : null,
    { label:"운동", cur:`${workoutCount}회`, d:workoutCount-prev.workouts, unit:"회", good:(d)=>d>0 },
    avgSleep!=null && prev.sleep!=null ? { label:"수면", cur:`${avgSleep}시간`, d:rd1(avgSleep-prev.sleep), unit:"시간", good:(d)=>d>0 } : null,
    { label:"물", cur:`${avgWater}잔`, d:rd1(avgWater-prev.water), unit:"잔", good:(d)=>d>0 },
    totalStudy>0 || prev.study>0 ? { label:"공부", cur:fmtMin(totalStudy), d:totalStudy-prev.study, time:true, good:(d)=>d>0 } : null,
    curW!=null && prevW!=null ? { label:"체중", cur:`${curW}kg`, d:rd1(curW-prevW), unit:"kg", good:null } : null,
  ].filter(Boolean);
  const better = cmp.filter(c=>c.d && c.good && c.good(c.d)).length;

  // 부위별 세트 — 월간은 주 평균으로 바꿔 같은 기준(주 10세트)으로 본다
  const total = {};
  perDay.forEach((d)=>{ for (const [p,s] of Object.entries(d.partSets)) total[p]=(total[p]||0)+num(s); });
  const sets = Object.fromEntries(PARTS.map(p=>[p, range==="month" ? rd1((total[p]||0)/weeks) : (total[p]||0)]));
  const full = range==="day" ? 1 : 10;
  const totalSets = PARTS.reduce((s,p)=>s+(total[p]||0),0);
  // 한 번이라도 한 적 있는 부위만 "비었다"고 말한다. 원래 안 하는 부위까지 잔소리하면 소음이 된다.
  const ever = useMemo(()=>{ const s = new Set(); for (const e of Object.values(data.schedule||{})) for (const [p,v] of Object.entries(e?.partSets||{})) if (num(v)>0) s.add(p); return s; }, [data.schedule]);
  const missed = PARTS.filter(p=>ever.has(p) && !total[p]);
  const groupSets = (k) => PART_GROUPS.find(g=>g.key===k).parts.reduce((s,p)=>s+(total[p]||0),0);
  const pushV = groupSets("밀기"), pullV = groupSets("당기기");
  const lean = pushV>0 && pullV>0 && Math.max(pushV,pullV)/Math.min(pushV,pullV) > 1.5
    ? (pushV>pullV ? `미는 운동이 당기는 운동보다 많아요 (${pushV}:${pullV})` : `당기는 운동이 미는 운동보다 많아요 (${pullV}:${pushV})`) : null;

  // 유산소
  const perWeek = (v)=> range==="month" ? Math.round(v/weeks) : v;   // 월간은 일주일 평균으로 보여준다
  const cardioDays = perDay.filter(d=>d.cardio), cardioSessions = cardioDays.length;
  const cardioBurn = perWeek(cardioDays.reduce((s,d)=>s+d.cardioKcal,0));
  const cardioEst = perWeek(cardioDays.reduce((s,d)=>s+d.cardioEst,0));
  const cardioTypes = Object.keys(CARDIO).map(k=>[cardioInfo(k).label, perWeek(cardioDays.flatMap(d=>d.cardioList).filter(c=>cardioInfo(c.type)===CARDIO[k]).reduce((s,c)=>s+num(c.min),0))]).filter(x=>x[1]>0).sort((a,b)=>b[1]-a[1]);
  const burned = perWeek(perDay.reduce((s,d)=>s+d.kcalOut,0));

  // ---------- 항목 ----------
  const names = (list) => list.map(d=>WEEKDAYS[dowOf(d.dk)]).join(", ");
  const lead = range==="day" ? "오늘" : "하루";
  const scopeAvg = range==="day" ? "오늘" : range==="week" ? "최근 7일, 하루 평균" : "최근 30일, 하루 평균";
  const scopeSum = range==="day" ? "오늘" : range==="week" ? "최근 7일" : "최근 30일, 일주일 평균";
  // 막대 하나: 오늘은 아직 채우는 중이라 모자라도 노란색으로 다그치지 않는다
  const bars = (val, color, text, label=text) => chart.map((d)=>{
    const v = val(d), isToday = d.dk===today;
    return { dk:d.dk, v, color:color(d, v, isToday), text: v>0 ? text(v, d) : "", label: v>0 ? label(v, d) : "", today:isToday, dim: range==="day" && !isToday,
      day: isToday ? "오늘" : WEEKDAYS[dowOf(d.dk)], short:`${+d.dk.slice(5,7)}.${+d.dk.slice(8)}`, full:`${+d.dk.slice(5,7)}월 ${+d.dk.slice(8)}일` };
  });
  const min = (goal) => (d, v, isToday) => v>=goal ? C.good : isToday ? C.steel : C.accent;
  const none = { s:"none", pct:0, v:"0", gap:"기록 없음" };
  // 넘친 날이 며칠에 몰려 있으면 그 요일을 짚어 준다
  const overTip = (list, over, unit, verb) => {
    const days = list.filter(d=>over(d)>0);
    const avgOver = days.length ? days.reduce((s,d)=>s+over(d),0)/days.length : 0;
    return range==="week" && days.length>0 && days.length<=3 ? `${names(days)}에 ${to10(avgOver)}${unit}씩 ${verb}` : null;
  };

  const metrics = [];
  {
    const lo = target?.low, base = { key:"protein", icon:"meat", name:"단백질", u:"g", scope:scopeAvg, goal: lo?`목표 ${lo}g`:"", goalV:lo, bars:bars(d=>d.protein, min(lo||1), v=>`${Math.round(v)}g`, v=>Math.round(v)) };
    const need = lo ? lo-avgProtein : 0;
    metrics.push(!lo ? { ...base, ...none, gap:"몸무게가 필요해요", tip:"몸 탭에서 몸무게를 적으면 목표가 나와요" }
      : !foodDays.length ? { ...base, ...none, tip:"먹은 걸 적으면 여기에 쌓여요" }
      : need<=0 ? { ...base, s:"good", pct:1, v:avgProtein, gap:"채웠어요", tip:"지금처럼만 먹으면 돼요" }
      : { ...base, s:"warn", pct:avgProtein/lo, v:avgProtein, gap:`${need}g 모자라요`, tip: chickenG(need)<=200 ? `${lead} 닭가슴살 ${chickenG(need)}g만 더 먹기` : `${lead} 단백질 ${need}g 더 먹기` });
  }
  {
    const avgOut = foodDays.length ? avg(foodDays, d=>d.kcalOut) : 0;
    const goal = tdee!=null ? Math.round(tdee + surplus + avgOut) : null;
    const diffOf = (d)=> d.net - surplus;
    const base = { key:"net", icon:"flame", name:"칼로리", u:"", scope:scopeAvg, goal: goal?`목표 ${comma(goal)}`:"", goalV:goal||0,
      bars:bars(d=>d.kcalIn, (d, v, isToday)=> tdee==null ? C.steel : diffOf(d)>150 ? C.danger : diffOf(d)<-150 ? (isToday?C.steel:C.accent) : C.good, v=>`${comma(v)}kcal`, v=>comma(v)) };
    const diff = avgNet!=null ? avgNet - surplus : null;
    metrics.push(tdee==null ? { ...base, ...none, v: foodDays.length?comma(avgIn):"0", gap:"키와 나이가 필요해요", tip:"몸 탭 프로필을 채우면 목표가 나와요" }
      : !foodDays.length ? { ...base, ...none, tip:"먹은 걸 적으면 여기에 쌓여요" }
      : Math.abs(diff)<=150 ? { ...base, s:"good", pct:1, v:comma(avgIn), gap:"잘 맞아요", tip:"지금 먹는 양 그대로 유지하기" }
      : diff>0 ? { ...base, s:"bad", pct:1, v:comma(avgIn), gap:`${comma(diff)} 넘쳐요`, tip: overTip(foodDays, d=>diffOf(d)>150?diffOf(d):0, "kcal", "덜 먹기") || `${lead} ${to10(diff)}kcal 덜 먹기` }
      : { ...base, s:"warn", pct:avgIn/goal, v:comma(avgIn), gap:`${comma(-diff)} 모자라요`, tip:`${lead} ${to10(-diff)}kcal 더 먹기` });
  }
  {
    const cap = mt?.sugar, base = { key:"sugar", icon:"cube", name:"당류", u:"g", scope:scopeAvg, goal: cap?`${cap}g까지`:"", goalV:cap||0,
      bars:bars(d=>d.sugar, (d, v)=> cap && v>cap ? C.danger : C.good, v=>`${Math.round(v)}g`, v=>Math.round(v)) };
    // 당류를 가장 많이 준 음식 — 무엇을 줄일지 바로 알 수 있게
    const by = {}; days.forEach(dk=>(data.schedule[dk]?.foods||[]).forEach(f=>{ by[f.name]=(by[f.name]||0)+num(f.sugar); }));
    const topFood = Object.entries(by).sort((a,b)=>b[1]-a[1])[0];
    const extra = topFood && topFood[1]>=5 ? [["제일 많은 음식", `${topFood[0]} ${Math.round(topFood[1])}g`]] : [];
    metrics.push(!foodDays.length ? { ...base, ...none, tip:"먹은 걸 적으면 여기에 쌓여요" }
      : !cap ? { ...base, ...none, v:avgSugar, gap:"키와 나이가 필요해요", tip:"몸 탭 프로필을 채우면 상한이 나와요", extra }
      : avgSugar<=cap ? { ...base, s:"good", pct:1, v:avgSugar, gap:"상한 안이에요", tip:"지금처럼만 먹으면 돼요", extra }
      : { ...base, s:"bad", pct:1, v:avgSugar, gap:`${avgSugar-cap}g 넘쳐요`, tip: overTip(foodDays, d=>d.sugar-cap, "g", "줄이기") || `${lead} ${avgSugar-cap}g 줄이기`, extra });
  }
  {
    const base = { key:"water", icon:"drop", name:"물", u:"잔", scope:scopeAvg, goal:"목표 6잔", goalV:6, bars:bars(d=>d.water, min(6), v=>`${show1(v)}잔`, v=>show1(v)) };
    const need = rd1(6-avgWater);
    metrics.push(!avgWater ? { ...base, ...none, tip:"물을 마실 때마다 눌러 보세요" }
      : need<=0 ? { ...base, s:"good", pct:1, v:show1(avgWater), gap:"충분해요", tip:"지금처럼만 마시면 돼요" }
      : { ...base, s:"warn", pct:avgWater/6, v:show1(avgWater), gap:`${show1(need)}잔 모자라요`, tip:`${lead} ${Math.ceil(need)}잔 더 마시기` });
  }
  {
    const base = { key:"sleep", icon:"moon", name:"수면", u:"시간", scope:scopeAvg, goal:"목표 7시간", goalV:7, bars:bars(d=>d.sleep, (d, v)=>v>=7?C.good:C.accent, v=>`${show1(v)}시간`, v=>show1(v)) };
    metrics.push(avgSleep==null ? { ...base, ...none, tip:"오늘 탭에서 수면을 남겨 보세요" }
      : avgSleep>=7 ? { ...base, s:"good", pct:1, v:show1(avgSleep), gap:"충분해요", tip:"지금처럼만 자면 돼요" }
      : { ...base, s:"warn", pct:avgSleep/7, v:show1(avgSleep), gap:`${show1(rd1(7-avgSleep))}시간 모자라요`, tip:`${lead} ${to10((7-avgSleep)*60)}분만 더 자기` });
  }
  {
    // 목표 횟수는 오늘 탭에서 정한 주간 목표(바쁜 주간이면 낮춘 목표)를 그대로 쓴다
    const goal = weekGoalFor(data, mondayOf(today)).goal;
    const per = range==="month" ? rd1(workoutCount/weeks) : workoutCount;
    const kind = (d) => { const g = [...partBreakdown(d.partSets).groups].sort((a,b)=>b.sets-a.sets)[0]; return g ? g.key : d.type && d.type!=="custom" && TYPES[d.type] ? TYPES[d.type].label : "운동"; };
    const base = { key:"workout", icon:"barbell", name:"운동", u:"회", scope:scopeSum, goal:`주 ${goal}회 목표`, goalV:0, bars:bars(d=>d.worked?1:0, ()=>C.good, (v, d)=>kind(d), (v, d)=>kind(d)) };
    const more = Math.ceil(goal-per);
    metrics.push(range==="day"
      ? (workoutCount ? { ...base, s:"good", pct:1, v:"완료", u:"", gap:"오늘 했어요", tip:"푹 쉬고 잘 먹기" } : { ...base, ...none, v:"아직", u:"", gap:"오늘 기록 없음", tip: missed.length ? `${missed.slice(0,2).join(", ")} 하기 좋은 날이에요` : "쉬는 날도 괜찮아요" })
      : per>=goal ? { ...base, s:"good", pct:1, v:show1(per), gap:"채웠어요", tip:"지금 횟수 그대로 유지하기" }
      : { ...base, s:"warn", pct:per/goal, v:show1(per), gap:`${more}번 모자라요`, tip: range==="week" && more===1 && missed.length ? `${missed.slice(0,2).join(", ")} 하는 날 하루 추가하기` : `일주일에 ${more}번 더 하기` });
  }
  {
    // 시간 대신 횟수를 본다 — 짧고 세게 하면 시간 기준으로는 늘 모자라 보인다. 칼로리는 먹는 양과 바로 비교되게 크게.
    // 월간은 달마다 요일 수가 달라서 30일 안에 꽉 찬 횟수(주 3번이면 12번)만 채우면 채운 걸로 본다
    const goal = cardioGoalOf(data), need = Math.max(1, Math.floor(goal*nDays/7)), met = cardioSessions>=need;
    const per = range==="month" ? rd1(cardioSessions/weeks) : cardioSessions;
    const base = { key:"cardio", icon:"steps", name:"유산소", u:"kcal", scope:scopeSum, goal:`주 ${goal}번 목표`, goalV:0,
      bars:bars(d=>d.cardioKcal, ()=> range==="day" || met ? C.good : C.accent, (v, d)=>`${d.cardioEst?"약 ":""}${comma(v)}kcal${d.cardioMin>0?`, ${fmtMin(d.cardioMin)}`:""}`, v=>comma(v)),
      edit: { label:"일주일 목표", v:goal, u:"번", lo:1, hi:7, set:(n)=>mutate((prev)=>({ ...prev, weekGoals:{ ...(prev.weekGoals||{}), cardio:n } })) },
      extra: cardioSessions ? [...cardioTypes.map(([l, v])=>[l, fmtMin(v)]), cardioEst>0 && cardioEst<cardioBurn ? ["이 중 계산값", `약 ${comma(cardioEst)}kcal`] : cardioEst>0 ? ["칼로리", "몸무게로 계산"] : null, burned>cardioBurn ? ["걸음까지 더하면", `${comma(burned)}kcal`] : null].filter(Boolean) : [] };
    metrics.push(!cardioSessions ? { ...base, ...none, tip:"오늘 탭 운동 기록에서 유산소를 남겨 보세요" }
      : range==="day" ? { ...base, s:"good", pct:1, v:comma(cardioBurn), gap:"오늘 했어요", tip:"물 한 잔 더 마시기" }
      : met ? { ...base, s:"good", pct:1, v:comma(cardioBurn), gap: range==="month" ? `주 ${show1(per)}번 했어요` : `${per}번 했어요`, tip:"지금처럼만 하면 돼요" }
      : { ...base, s:"warn", pct:cardioSessions/need, v:comma(cardioBurn), gap: range==="month" ? `주 ${show1(per)}번 했어요` : `${per}번 했어요`, tip: range==="month" ? `일주일에 ${Math.max(1, Math.ceil(goal-per))}번 더 하기` : `${need-cardioSessions}번만 더 하면 채워요` });
  }
  // 공부를 쉬는 중이면 뺀다
  if (studying) {
    const per = totalStudy/nDays/60, h = (v)=>show1(v/60);
    const base = { key:"study", icon:"book", name:"공부", u:"시간", scope:scopeAvg, goal:"", goalV:0, bars:bars(d=>d.studyMin, ()=>STUDY_ACCENT, v=>fmtMin(v), v=>h(v)) };
    metrics.push(totalStudy ? { ...base, s:"good", pct:1, v:show1(per), gap:`모두 ${fmtMin(totalStudy)}`, tip: range==="day" ? "오늘도 했어요" : `${nDays}일 중 ${perDay.filter(d=>d.studyMin>0).length}일 했어요` } : { ...base, ...none, tip:"공부 탭에서 시간을 재면 쌓여요" });
  }
  const moodDays = perDay.filter(d=>d.mood>0);
  if (moodDays.length) {
    const m = avg(moodDays, d=>d.mood), word = (v)=>MOODS.find(x=>x.v===Math.round(v))?.label || "";
    metrics.push({ key:"mood", icon:"smile", name:"기분", u:"", scope:scopeAvg, goal:"5점 만점", goalV:0, bars:bars(d=>d.mood, (d, v)=>v>=4?C.good:v>=3?C.accent:"#FF9A5C", v=>word(v), v=>v), s: m>=3.5?"good":"warn", pct:m/5, v:word(m), gap:`${m.toFixed(1)}점`,
      tip: m>=3.5 ? "대체로 좋은 편이에요" : m>=2.5 ? "보통이에요" : "가라앉은 날이 많았어요" });
  }
  if (data.habits.length) {
    const n = data.habits.length, rate = Math.round(perDay.reduce((s,d)=>s+d.habits,0)/(n*nDays)*100);
    metrics.push({ key:"habits", icon:"target", name:"습관", u:"%", scope:scopeAvg, goal:`습관 ${n}개`, goalV:n, bars:bars(d=>d.habits, min(n), v=>`${n}개 중 ${v}개`, v=>v), s: rate>=80?"good":"warn", pct:rate/100, v:rate,
      gap: rate>=80 ? "잘 지켰어요" : rate>=50 ? "절반쯤 했어요" : "많이 빠졌어요", tip: rate>=80 ? "지금처럼만 하면 돼요" : "제일 쉬운 것 하나부터 챙기기" });
  }
  const cur = metrics.find(m=>m.key===sel) || metrics[0];

  // ---------- 아래 목록 ----------
  // e.creatine은 지금은 안 쓰는 옛 필드다. 빼면 예전에 크레아틴만 체크한 날이 "기록 없는 날"로 바뀌어 연속 기록이 끊겨 보이므로 그대로 둔다.
  const hasLog = (e)=> !!(e && ((e.foods&&e.foods.length)||didWorkout(e)||e.sleep||e.water||e.creatine||e.mood||e.diary));
  const streaks = [
    { key:"매일 기록", unit:"일", ...streakInfo(data.schedule, (kk)=>hasLog(data.schedule[kk])) },
    { key:"단백질 목표", unit:"일", ...(target ? streakInfo(data.schedule, (kk)=>(data.schedule[kk]?.foods||[]).reduce((s,f)=>s+num(f.protein),0) >= target.low) : {current:0,best:0}) },
    { key:"주간 운동 목표", unit:"주", ...weekStreakInfo(data) },
  ];
  const lifts = liftStats(data.schedule), prs = lifts.filter(x=>x.isPR && x.daysAgo<=14).length;
  const vocab = data.vocab||[], mastered = vocab.filter(isMastered).length;
  const cmpTitle = range==="day" ? "어제와 비교" : range==="week" ? "지난주와 비교" : "지난달과 비교";
  const rate = coach.trend && !coach.trend.tooShort ? Math.round(coach.trend.perWeek*100)/100 : null;
  const nAct = (coach.actions||[]).length;
  const rows = [
    { key:"coach", label:"이번 주 코칭", value: !coach.ok ? "기록 필요" : nAct ? `고칠 것 ${nAct}개` : "잘하고 있어요" },
    { key:"cmp", label:cmpTitle, value: !prev.hasData ? "기록 없음" : better ? `${better}개 좋아짐` : "좋아진 것 없음" },
    { key:"weight", label:"체중 추세", value: rate==null ? "측정 필요" : Math.abs(rate)<0.005 ? "그대로" : `주 ${Math.abs(rate)}kg ${rate>0?"증가":"감소"}`, onClick:()=>goToTab("body") },
    { key:"streak", label:"연속 기록", value: streaks[0].current>0 ? `${streaks[0].current}일째` : "0일" },
    { key:"lift", label:"중량 성장", value: prs ? `최고 기록 ${prs}개` : lifts.length ? `${lifts.length}종목` : "기록 없음" },
    { key:"pattern", label:"내 패턴", value: patterns.ok ? (patterns.findings.length ? `${patterns.findings.length}개 찾음` : "아직 없음") : `${patterns.need}일 더 필요` },
    data.showToeic && studying && vocab.length ? { key:"vocab", label:"단어장 진도", value:`${Math.round(mastered/vocab.length*100)}%` } : null,
  ].filter(Boolean).map(r=>({ onClick:()=>setOpen(r.key), ...r }));
  const title = rows.find(r=>r.key===open)?.label;

  return (
    <div style={{ paddingBottom:76 }}>{/* 떠 있는 + 버튼이 마지막 줄을 가리지 않게 */}
      <header style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"18px 16px 0 20px" }}>
        <h1 style={{ ...disp, margin:0, fontSize:26, lineHeight:1.2 }}>통계</h1>
        <div style={{ display:"flex", background:C.surface, borderRadius:8 }}>
          {[["day","일간"],["week","주간"],["month","월간"]].map(([k,label])=>(
            <button key={k} onClick={()=>{ setRange(k); setPart(null); }} aria-pressed={range===k} style={{ width:50, height:44, border:"none", borderRadius:8, cursor:"pointer", fontSize:14, padding:0,
              fontWeight: range===k?700:400, background: range===k?C.accent:"none", color: range===k?C.ink:C.muted }}>{label}</button>
          ))}
        </div>
      </header>

      <MetricPicker metrics={metrics} sel={cur.key} onSel={setSel} />
      <MetricPanel m={cur} many={range==="month"} />

      <section style={{ padding:"32px 20px 0" }}>
        <h2 style={{ ...disp, margin:0, fontSize:24, lineHeight:1.25 }}>
          {part ? `${part} ${sets[part]}세트` : !totalSets ? (range==="day" ? "오늘은 아직이에요" : "운동 기록이 없어요") : range!=="day" && missed.length ? emptyTitle(missed) : range==="day" ? `오늘 ${totalSets}세트 했어요` : "골고루 했어요"}
        </h2>
        <p style={{ margin:"4px 0 0", fontSize:15, color:C.muted, lineHeight:1.5 }}>
          {part ? (range==="day" ? (sets[part] ? "오늘 한 부위예요" : "오늘은 안 했어요") : sets[part]>=10 ? "충분히 했어요" : `${show1(rd1(10-sets[part]))}세트 더 하면 꽉 차요`)
            : !totalSets ? "오늘 탭 운동 기록에서 부위를 누르면 색이 채워져요"
            : lean || `${range==="day"?"오늘":range==="week"?"최근 7일":"최근 30일"} ${totalSets}세트, 부위를 누르면 자세히`}
        </p>
        <BodyMap sets={sets} full={full} pick={part} onPick={(k)=>setPart(part===k?null:k)} parts={PARTS} missed={range==="day"?[]:missed} unit={range==="month"?"주 평균":"주"} />
      </section>

      <ListRows rows={rows} style={{ marginTop:34 }} />

      {open && title && (
        <InfoSheet title={title} onClose={()=>setOpen(null)}>
          {open==="coach" && <CoachSheet data={data} rep={coach} mutate={mutate} />}
          {open==="pattern" && <PatternSheet rep={patterns} />}
          {open==="lift" && <LiftProgress schedule={data.schedule} mutate={mutate} />}
          {open==="cmp" && (!prev.hasData ? <div style={{ ...small, marginTop:12 }}>비교할 지난 기록이 아직 없어요.</div> : cmp.map((c)=>{
            const good = !c.d || !c.good ? null : c.good(c.d);
            return (
              <div key={c.label} style={{ display:"flex", alignItems:"center", minHeight:54, borderBottom:`1px solid ${C.line}`, fontSize:16 }}>
                <span style={{ flex:1, fontWeight:600 }}>{c.label}</span>
                <span style={{ ...disp, fontSize:20 }}>{c.cur}</span>
                <span style={{ width:112, textAlign:"right", fontSize:15, fontWeight:700, color: good===null?C.muted:good?C.good:"#FF9A5C" }}>{!c.d ? "그대로" : `${c.d>0?"▲":"▼"} ${c.time ? fmtMin(Math.abs(c.d)) : `${comma1(Math.abs(c.d))}${c.unit}`}`}</span>
              </div>
            );
          }))}
          {open==="streak" && streaks.map((s)=>(
            <div key={s.key} style={{ display:"flex", alignItems:"center", minHeight:64, borderBottom:`1px solid ${C.line}` }}>
              <span style={{ flex:1, fontSize:16, fontWeight:600 }}>{s.key}</span>
              <span style={{ ...disp, fontSize:30, color: s.current>0?C.accent:C.muted }}>{s.current}<span style={{ fontSize:16 }}>{s.unit}</span></span>
              <span style={{ width:92, textAlign:"right", fontSize:14, color:C.muted }}>최고 {s.best}{s.unit}</span>
            </div>
          ))}
          {open==="vocab" && (<>
            <div style={{ ...disp, fontSize:44, marginTop:12 }}>{mastered}<span style={{ fontSize:20 }}>개 외움</span></div>
            <div style={{ height:14, background:C.surface2, borderRadius:4, overflow:"hidden", marginTop:12 }}><div style={{ width:`${mastered/vocab.length*100}%`, height:"100%", background:STUDY_ACCENT }} /></div>
            {[["모두", vocab.length], ["오늘 복습", vocab.filter(x=>x.lastReview===today).length], [`${rangeLabel(range)} 복습`, vocab.filter(x=>x.lastReview && days.includes(x.lastReview)).length], ["별표", vocab.filter(x=>x.starred).length], ["자주 틀림", vocab.filter(isOftenWrong).length]]
              .filter((r, i)=>!(i===2 && range==="day")).map(([l, v])=>(
              <div key={l} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", minHeight:48, borderBottom:`1px solid ${C.line}`, fontSize:16 }}><span>{l}</span><b style={{ fontWeight:700 }}>{v}개</b></div>
            ))}
          </>)}
        </InfoSheet>
      )}
    </div>
  );
}
const comma1 = (v) => Number.isInteger(v) ? v.toLocaleString() : v;
