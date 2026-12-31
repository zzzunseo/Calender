// 공부 탭에서 여는 창들 — 기록 넣기·고치기, 과목 넣기, 주간 목표, 다 본 책, 시험, 점수, 지난 기록
import { useState } from "react";
import { C, disp, num, uid, WEEKDAYS, fmtMin, last7, todayKey, isToeicName, useDayChange, ConfirmX, sortPlans } from "../shared.jsx";
import { InfoSheet } from "../tabs/ListSheet.jsx";
import { dayTitle, agoLabel } from "../tabs/CalendarParts.jsx";
import { TOEIC_PARTS, partInfo } from "./vocabLogic.js";
import { visible, examsOf, scoresOf, resultsOf, bookFor, bareName } from "./shelfLogic.js";

const BLUE = "#7FAEFF";
export const inkBtn = { height:52, padding:"0 18px", border:"none", borderRadius:8, background:"#FFFFFF", color:C.ink, fontSize:16, fontWeight:700, cursor:"pointer" };
export const softBtn = { ...inkBtn, background:C.surface2, color:C.text, fontWeight:600 };
const field = { width:"100%", minWidth:0, boxSizing:"border-box", height:52, border:"none", borderRadius:8, outline:"none", background:C.surface2, color:C.text, fontSize:16, padding:"0 14px", colorScheme:"dark" };
export const pill = (on) => ({ minHeight:46, padding:"0 14px", border:"none", borderRadius:8, cursor:"pointer", fontSize:15, fontWeight:on?700:600, whiteSpace:"nowrap", background:on?C.accent:C.surface2, color:on?C.ink:C.text });
const head = { fontSize:15, fontWeight:600, margin:"22px 0 8px" };
const off = (ok) => ({ opacity: ok ? 1 : 0.45 });

export function PartPick({ value, onPick }) {
  return <div role="group" aria-label="영역" style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:6 }}>{TOEIC_PARTS.map((p)=><button key={p.k} aria-pressed={value===p.k} onClick={()=>onPick(p.k)} style={{ ...pill(value===p.k), padding:0 }}>{p.label}</button>)}</div>;
}

// ================= 공부 시간 넣기·고치기 =================
export function LogSheet({ log, subject, onSave, onRemove, onClose }) {
  const [min, setMin] = useState(log ? String(log.minutes) : "60");
  const [date, setDate] = useState(log ? log.date : todayKey());
  const [note, setNote] = useState(log?.note || "");
  useDayChange((now, old)=>{ if (!log && date===old) setDate(now); });   // 창을 연 채 자정이 지나도 "오늘"로
  const [part, setPart] = useState(log?.part || "lc");
  const toeic = isToeicName(subject), m = Math.round(num(min)), ok = m>0 && m<=1440 && date;
  const step = (d)=> setMin(String(Math.max(5, m + d*(m + d*10 <= 30 ? 5 : 10))));
  return (
    <InfoSheet title={log ? "기록 고치기" : `${subject}`} onClose={onClose}>
      {toeic && <div style={{ marginTop:10 }}><PartPick value={part} onPick={setPart} /></div>}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:18 }}>
        <button onClick={()=>step(-1)} aria-label="줄이기" style={{ ...softBtn, width:58, height:58, padding:0, fontSize:26 }}>−</button>
        <label style={{ ...disp, display:"flex", alignItems:"baseline", fontSize:52, lineHeight:1 }}>
          <input aria-label="공부한 분" value={min} inputMode="numeric" onFocus={(e)=>e.target.select()} onChange={(e)=>setMin(e.target.value.replace(/[^0-9]/g,"").slice(0,4))}
            style={{ ...disp, width:`${Math.max(1, min.length)*0.66+0.1}em`, border:"none", outline:"none", background:"none", color:C.text, fontSize:52, lineHeight:1, textAlign:"right", padding:0 }} /><span style={{ fontSize:24 }}>분</span>
        </label>
        <button onClick={()=>step(1)} aria-label="늘리기" style={{ ...softBtn, width:58, height:58, padding:0, fontSize:26 }}>+</button>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:6, marginTop:18 }}>{[30,60,90,120].map((q)=><button key={q} aria-pressed={m===q} onClick={()=>setMin(String(q))} style={{ ...pill(m===q), padding:0 }}>{q}분</button>)}</div>
      <input value={note} onChange={(e)=>setNote(e.target.value)} aria-label="뭘 공부했는지" placeholder="뭘 공부했는지 (안 써도 돼요)" style={{ ...field, marginTop:18 }} />
      <input type="date" aria-label="공부한 날" value={date} max={todayKey()} onChange={(e)=>setDate(e.target.value)} style={{ ...field, marginTop:8 }} />
      <button disabled={!ok} onClick={()=>onSave({ minutes:m, date, note:note.trim(), ...(toeic ? { part } : {}) })} style={{ ...inkBtn, width:"100%", marginTop:14, ...off(ok) }}>{log ? "저장" : `${fmtMin(m)} 넣기`}</button>
      {log && <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", minHeight:56, marginTop:10, fontSize:16, fontWeight:600 }}>이 기록 지우기<ConfirmX onConfirm={onRemove} label="지우기" /></div>}
    </InfoSheet>
  );
}

// ================= 과목 넣기 =================
export function AddBookSheet({ taken, suggest, onAdd, onClose }) {
  const [name, setName] = useState("");
  const [goal, setGoal] = useState(0);
  const n = name.trim(), dup = taken.includes(n), ok = n && !dup;
  return (
    <InfoSheet title="과목 넣기" onClose={onClose}>
      <input value={name} autoFocus onChange={(e)=>setName(e.target.value)} aria-label="과목 이름" placeholder="컴활 실기" maxLength={24} style={{ ...field, marginTop:10 }} />
      {dup && <p style={{ margin:"8px 2px 0", fontSize:14, color:C.accent }}>이미 책장에 있는 과목이에요.</p>}
      {suggest.length>0 && <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:10 }}>{suggest.map((s)=><button key={s} onClick={()=>setName(s)} style={pill(n===s)}>{s}</button>)}</div>}
      <div style={head}>일주일에 몇 시간 할까요</div>
      <GoalPick value={goal} onPick={setGoal} />
      <button disabled={!ok} onClick={()=>onAdd(n, goal)} style={{ ...inkBtn, width:"100%", marginTop:22, ...off(ok) }}>책장에 꽂기</button>
    </InfoSheet>
  );
}

function GoalPick({ value, onPick }) {
  const h = value/60;
  return (<>
    <div style={{ display:"grid", gridTemplateColumns:"1.250fr repeat(4, 1fr)", gap:6 }}>{[0,2,4,6,10].map((x)=><button key={x} aria-pressed={h===x} onClick={()=>onPick(x*60)} style={{ ...pill(h===x), padding:0 }}>{x ? `${x}시간` : "안 정함"}</button>)}</div>
    <div style={{ display:"flex", alignItems:"center", background:C.surface2, borderRadius:8, marginTop:8 }}>
      <button aria-label="목표 줄이기" onClick={()=>onPick(Math.max(0, value-30))} style={{ ...softBtn, width:58, padding:0, fontSize:24 }}>−</button>
      <span style={{ ...disp, flex:1, textAlign:"center", fontSize:22 }}>{value ? fmtMin(value) : "안 정함"}</span>
      <button aria-label="목표 늘리기" onClick={()=>onPick(Math.min(6000, value+30))} style={{ ...softBtn, width:58, padding:0, fontSize:24 }}>+</button>
    </div>
  </>);
}
export function GoalSheet({ name, goal, onSave, onClose }) {
  const [v, setV] = useState(goal);
  return (
    <InfoSheet title="주간 목표" onClose={onClose}>
      <p style={{ margin:"2px 0 16px", fontSize:15, lineHeight:1.5, color:C.muted, wordBreak:"keep-all" }}>{name}. 일요일부터 토요일까지 세고, 채울수록 책이 차올라요.</p>
      <GoalPick value={v} onPick={setV} />
      <button onClick={()=>onSave(v)} style={{ ...inkBtn, width:"100%", marginTop:20 }}>저장</button>
    </InfoSheet>
  );
}

export function FinishSheet({ name, onDone, onClose }) {
  return (
    <InfoSheet title="다 본 책으로 옮기기" onClose={onClose}>
      <p style={{ margin:"2px 0 18px", fontSize:15, lineHeight:1.5, color:C.muted, wordBreak:"keep-all" }}>{name} 기록은 그대로 남고, 아래 칸으로 내려가요. 언제든 다시 꽂을 수 있어요.</p>
      <div style={{ display:"flex", gap:8 }}><button onClick={()=>onDone("합격")} style={{ ...inkBtn, flex:1 }}>합격했어요</button><button onClick={()=>onDone("다 봄")} style={{ ...softBtn, flex:1 }}>그냥 다 봤어요</button></div>
    </InfoSheet>
  );
}

// ================= 실제 시험 결과 =================
const dropExam = (mutate, e)=> mutate((prev)=>{
  if (e.from==="study") return { ...prev, exams:prev.exams.filter(x=>x.id!==e.id) };
  const list = (prev.plans[e.date]||[]).filter(x=>x.id!==e.id), plans = { ...prev.plans }; if (list.length) plans[e.date] = list; else delete plans[e.date];
  return { ...prev, plans };
}, e.name);

// start: { result } 고치기 | { exam } 캘린더 시험에 적기 | { name, date, pass } 새로 적기
export function ResultSheet({ data, start, onSave, onRemove, onDropExam, onClose }) {
  const old = start.result, exam = start.exam, today = todayKey();
  const [f, setF] = useState(()=> old ? { name:old.name, date:old.date, pass:old.pass||"", score:old.score!=null ? String(old.score) : "", lc:old.lc!=null ? String(old.lc) : "", rc:old.rc!=null ? String(old.rc) : "", note:old.note||"" }
    : { name:exam ? exam.name : start.name || "", date:exam ? exam.date : start.date || today, pass:start.pass || "", score:"", lc:"", rc:"", note:"" });
  const [shelve, setShelve] = useState(true);
  const set = (patch)=> setF((x)=>({ ...x, ...patch })), digits = (v)=> v.replace(/[^0-9.]/g,"").slice(0, 6);
  const name = f.name.trim(), toeic = isToeicName(name), found = name ? bookFor(data, name) : "", book = found || bareName(name), shelved = !!data.shelf.done[book];
  const score = f.score!=="" ? num(f.score) : toeic && (num(f.lc) || num(f.rc)) ? num(f.lc)+num(f.rc) : null;
  const ok = name && f.date && f.date<=today && (f.pass || score!=null);
  const save = ()=> onSave({ name, date:f.date, pass:f.pass, score, note:f.note.trim(), ...(toeic && f.lc!=="" && f.rc!=="" ? { lc:num(f.lc), rc:num(f.rc) } : {}), ...(exam ? { examId:exam.id } : old?.examId ? { examId:old.examId } : {}) }, f.pass==="합격" && !shelved && shelve ? book : "");
  return (
    <InfoSheet title={old ? "시험 결과 고치기" : "시험 결과 적기"} onClose={onClose}>
      <input value={f.name} onChange={(e)=>set({ name:e.target.value })} aria-label="본 시험" placeholder="컴활 2급 실기" style={{ ...field, marginTop:10 }} />
      <input type="date" aria-label="시험 본 날" value={f.date} max={today} onChange={(e)=>set({ date:e.target.value })} style={{ ...field, marginTop:8 }} />
      <div role="group" aria-label="결과" style={{ display:"flex", gap:8, marginTop:16 }}>
        {["합격","불합격"].map((k)=>{ const on = f.pass===k; return <button key={k} aria-pressed={on} onClick={()=>set({ pass:on ? "" : k })} style={{ ...pill(on), flex:1, height:58, fontSize:18, fontWeight:700, ...(on ? { background:k==="합격" ? "#1F7A45" : "#6C727E", color:C.text } : {}) }}>{k}</button>; })}
      </div>
      <label style={{ ...disp, display:"flex", alignItems:"baseline", justifyContent:"center", marginTop:18, fontSize:52, lineHeight:1.1, cursor:"text" }}>
        <input aria-label="받은 점수" value={f.score} inputMode="decimal" placeholder={toeic && score!=null ? String(score) : "0"} onChange={(e)=>set({ score:digits(e.target.value) })}
          style={{ ...disp, width:`${Math.max(1, (f.score || (toeic && score!=null ? String(score) : "0")).length)*0.66+0.1}em`, border:"none", outline:"none", background:"none", color:C.text, fontSize:52, lineHeight:1.1, textAlign:"right", padding:0 }} /><span style={{ fontSize:24 }}>점</span>
      </label>
      <p style={{ margin:"4px 0 0", fontSize:14, lineHeight:1.5, color:C.muted, textAlign:"center", wordBreak:"keep-all" }}>합격 여부나 점수 중 하나만 적어도 돼요.</p>
      {toeic && <div style={{ display:"flex", gap:8, marginTop:12 }}><input value={f.lc} onChange={(e)=>set({ lc:digits(e.target.value) })} aria-label="LC" placeholder="LC" inputMode="numeric" style={{ ...field, flex:1 }} /><input value={f.rc} onChange={(e)=>set({ rc:digits(e.target.value) })} aria-label="RC" placeholder="RC" inputMode="numeric" style={{ ...field, flex:1 }} /></div>}
      <textarea value={f.note} onChange={(e)=>set({ note:e.target.value })} aria-label="메모" placeholder="과목별 점수, 헷갈린 문제 (안 써도 돼요)" rows={2} style={{ ...field, height:"auto", minHeight:76, marginTop:14, padding:"13px 14px", lineHeight:1.45, fontFamily:"inherit", resize:"none" }} />
      {f.pass==="합격" && name && (shelved ? <p style={{ margin:"12px 2px 0", fontSize:15, color:C.muted }}>{book}, 다 본 책에 꽂혀 있어요.</p>
        : <label style={{ display:"flex", alignItems:"center", gap:12, minHeight:52, marginTop:8, fontSize:16, lineHeight:1.4, cursor:"pointer", wordBreak:"keep-all" }}><input type="checkbox" checked={shelve} onChange={(e)=>setShelve(e.target.checked)} style={{ width:22, height:22, margin:0, flexShrink:0, accentColor:C.accent }} />{found ? `${book} 책을 다 본 책으로 옮기기` : `${book}, 다 본 책에 꽂기`}</label>)}
      <button disabled={!ok} onClick={save} style={{ ...inkBtn, width:"100%", marginTop:12, ...off(ok) }}>저장</button>
      {old && <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", minHeight:56, marginTop:10, fontSize:16, fontWeight:600 }}>이 결과 지우기<ConfirmX onConfirm={onRemove} label="지우기" /></div>}
      {exam && !old && <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", minHeight:56, marginTop:10, fontSize:16, fontWeight:600 }}>이 시험을 캘린더에서 지우기<ConfirmX onConfirm={onDropExam} label="지우기" /></div>}
    </InfoSheet>
  );
}

export function ResultsSheet({ data, onOpen, onClose }) {
  const { past, next } = examsOf(data), res = resultsOf(data);
  const wait = [...next.filter((e)=>e.left===0 && !e.apply), ...past.filter((e)=>!e.result)].slice(0, 20);
  const list = [...res.map((r)=>({ key:r.id, name:r.name, date:r.date, r })), ...wait.map((e)=>({ key:e.id, name:e.name, date:e.date, e }))].sort((a, b)=>b.date.localeCompare(a.date));
  return (
    <InfoSheet title="시험 결과" onClose={onClose}>
      {!list.length && <p style={{ margin:"4px 0 0", fontSize:15, lineHeight:1.5, color:C.muted, wordBreak:"keep-all" }}>실제로 본 시험의 합격 여부랑 점수를 적어 두는 곳이에요.</p>}
      {list.map((x)=>(
        <button key={x.key} onClick={()=>onOpen(x.r ? { result:x.r } : { exam:x.e })} style={{ display:"flex", alignItems:"center", gap:12, width:"100%", minHeight:70, padding:"10px 0", border:"none", borderBottom:`1px solid ${C.line}`, background:"none", color:C.text, textAlign:"left", cursor:"pointer" }}>
          <span style={{ flex:1, minWidth:0 }}><span style={{ display:"block", fontSize:16, fontWeight:600, lineHeight:1.35, wordBreak:"keep-all", overflowWrap:"anywhere" }}>{x.name}</span><span style={{ display:"block", marginTop:2, fontSize:14, lineHeight:1.45, color:C.muted, overflowWrap:"anywhere" }}>{dayTitle(x.date, true)}{x.r?.note ? <><br />{x.r.note}</> : null}</span></span>
          {x.r ? <span style={{ flexShrink:0, textAlign:"right" }}>{x.r.score!=null && <span style={{ ...disp, display:"block", fontSize:24, lineHeight:1.15 }}>{x.r.score}</span>}{x.r.pass && <span style={{ display:"block", fontSize:x.r.score!=null ? 14 : 18, fontWeight:700, color:x.r.pass==="합격" ? C.good : C.muted }}>{x.r.pass}</span>}</span>
            : <span style={{ flexShrink:0, fontSize:15, fontWeight:600, color:C.accent }}>결과 적기</span>}
        </button>
      ))}
      <button onClick={()=>onOpen({})} style={{ ...inkBtn, width:"100%", marginTop:20 }}>{list.length ? "다른 시험 결과 적기" : "시험 결과 적기"}</button>
    </InfoSheet>
  );
}

// ================= 시험 =================
export function ExamSheet({ data, mutate, onResult, onResults, onClose }) {
  const { next } = examsOf(data);
  const [name, setName] = useState(""), [date, setDate] = useState("");
  const ok = name.trim() && date;
  // 캘린더의 시험 계획으로 넣어서 달력·오늘 탭에도 같이 나오게 한다
  const add = ()=>{ if (!ok) return;
    mutate((prev)=>({ ...prev, ...(isToeicName(name) ? { showToeic:true } : {}), plans:{ ...(prev.plans||{}), [date]:sortPlans([...((prev.plans||{})[date]||[]), { id:uid(), title:name.trim(), start:"", end:"", alarm:-1, note:"", cat:"exam", allDay:true }]) } }));
    setName(""); setDate(""); };
  const row = (e)=>(
    <div key={e.id} style={{ display:"flex", alignItems:"center", gap:8, minHeight:64, borderBottom:`1px solid ${C.line}` }}>
      <span style={{ flex:1, minWidth:0 }}><span style={{ display:"block", fontSize:16, fontWeight:600, lineHeight:1.35 }}>{e.name}</span><span style={{ display:"block", marginTop:2, fontSize:14, color:C.muted }}>{dayTitle(e.date, true)}{e.note ? `, ${e.note}` : ""}</span></span>
      {e.left===0 && !e.apply ? <button onClick={()=>onResult({ exam:e })} style={{ ...pill(true), minHeight:44 }}>결과 적기</button> : <span style={{ ...disp, fontSize:21, color:e.left<=7?C.accent:C.text, whiteSpace:"nowrap" }}>{e.left===0 ? "D-DAY" : `D-${e.left}`}</span>}
      <ConfirmX onConfirm={()=>dropExam(mutate, e)} label="지우기" />
    </div>
  );
  return (
    <InfoSheet title="시험" onClose={onClose}>
      {next.length ? next.map((e)=>row(e)) : <p style={{ margin:"4px 0 0", fontSize:15, lineHeight:1.5, color:C.muted, wordBreak:"keep-all" }}>다가오는 시험이 없어요. 넣으면 캘린더에도 같이 나와요.</p>}
      <div style={head}>시험 넣기</div>
      <input value={name} onChange={(e)=>setName(e.target.value)} aria-label="시험 이름" placeholder="컴활 2급 실기" style={field} />
      <div style={{ display:"flex", gap:8, marginTop:8 }}><input type="date" aria-label="시험 날짜" value={date} onChange={(e)=>setDate(e.target.value)} style={{ ...field, flex:1 }} /><button disabled={!ok} onClick={add} style={{ ...inkBtn, ...off(ok) }}>넣기</button></div>
      <button onClick={onResults} style={{ ...softBtn, width:"100%", marginTop:20 }}>지난 시험이랑 결과 보기</button>
    </InfoSheet>
  );
}

// ================= 점수 =================
export function ScoreSheet({ data, mutate, start, onResult, onClose }) {
  const scores = scoresOf(data);   // 모의고사 + 실제 시험(real)
  const types = [...new Set([...scores].sort((a,b)=>b.date.localeCompare(a.date)).map((s)=>s.type))];
  const [pick, setPick] = useState(start && types.includes(start) ? start : types[0] || "");
  const type = types.includes(pick) ? pick : types[0] || "";
  const [f, setF] = useState({ type:type || start || "", val:"", lc:"", rc:"", date:todayKey() });
  useDayChange((now, old)=>setF((x)=> x.date===old ? { ...x, date:now } : x));
  const mine = scores.filter((s)=>s.type===type), last = mine[mine.length-1], bars = mine.slice(-6);
  const target = num((data.targetScore||{})[type]), gap = last && target ? num(last.score)-target : null;
  const top = Math.max(1, target, ...bars.map((s)=>num(s.score)))*1.08, H = 170, digits = (v)=>v.replace(/[^0-9]/g,"");
  const total = num(f.val) || num(f.lc)+num(f.rc), ok = f.type.trim() && total>0 && f.date, toeic = isToeicName(f.type);
  const add = ()=>{ if (!ok) return; const t = f.type.trim();
    mutate((prev)=>({ ...prev, ...(isToeicName(t) ? { showToeic:true } : {}), scores:[...prev.scores, { id:uid(), date:f.date, type:t, score:total, ...(toeic && num(f.lc)>0 ? { lc:num(f.lc) } : {}), ...(toeic && num(f.rc)>0 ? { rc:num(f.rc) } : {}) }] }));
    setPick(t); setF({ ...f, val:"", lc:"", rc:"" }); };
  return (
    <InfoSheet title="점수" onClose={onClose}>
      {types.length>1 && <div style={{ display:"flex", flexWrap:"wrap", gap:6, margin:"8px 0 4px" }}>{types.map((t)=><button key={t} aria-pressed={t===type} onClick={()=>{ setPick(t); setF({ ...f, type:t }); }} style={pill(t===type)}>{t}</button>)}</div>}
      {last ? (<>
        <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between", marginTop:12 }}>
          <span style={{ ...disp, fontSize:56, lineHeight:1 }}>{last.score}</span>
          <span style={{ textAlign:"right", fontSize:15, lineHeight:1.5, color:"#D5D9E0" }}>{type}{last.real ? ", 실제 시험" : ""}<br /><b style={{ color:gap==null ? C.muted : C.accent }}>{gap==null ? "목표를 정해 보세요" : gap>=0 ? (gap ? `목표보다 ${gap}점 위` : "목표에 딱 맞아요") : `목표까지 ${-gap}점`}</b></span>
        </div>
        <div style={{ position:"relative", height:H, marginTop:22, borderBottom:`1px solid ${C.steel}` }}>
          <div style={{ position:"absolute", inset:0, display:"grid", gridTemplateColumns:`repeat(${Math.max(3, bars.length)}, minmax(0, 1fr))`, gap:10, alignItems:"end" }}>
            {bars.map((s)=>{ const hit = target ? num(s.score)>=target : s===last; return <div key={s.id} style={{ ...disp, height:Math.max(34, num(s.score)/top*H), borderRadius:"6px 6px 0 0", background:s.real?"#FFFFFF":hit?BLUE:"#56657F", color:s.real||hit?C.ink:C.text, display:"flex", alignItems:"flex-end", justifyContent:"center", paddingBottom:9, boxSizing:"border-box", fontSize:19 }}>{s.score}</div>; })}
          </div>
          {target>0 && <span aria-hidden="true" style={{ position:"absolute", left:0, right:0, bottom:target/top*H, borderTop:`2px dashed ${C.accent}` }} />}
        </div>
        <div style={{ display:"grid", gridTemplateColumns:`repeat(${Math.max(3, bars.length)}, minmax(0, 1fr))`, gap:10, marginTop:7, fontSize:13, color:C.muted, textAlign:"center" }}>{bars.map((s)=><span key={s.id}>{+s.date.slice(5,7)}/{+s.date.slice(8)}{s.real && <b style={{ display:"block", color:C.text }}>실제</b>}</span>)}</div>
        {last.lc!=null && last.rc!=null && <div style={{ marginTop:16 }}>{[["LC", num(last.lc)],["RC", num(last.rc)]].map(([l, v])=>(
          <div key={l} style={{ display:"flex", alignItems:"center", gap:12, marginTop:8 }}><span style={{ width:26, fontSize:15, fontWeight:700 }}>{l}</span><div style={{ flex:1, height:20, borderRadius:4, background:C.surface2, overflow:"hidden" }}><span style={{ display:"block", width:`${Math.min(100, v/495*100)}%`, height:20, background:BLUE }} /></div><span style={{ ...disp, width:42, textAlign:"right", fontSize:18 }}>{v}</span></div>))}</div>}
        <label style={{ display:"flex", alignItems:"center", gap:10, minHeight:58, marginTop:12, borderTop:`1px solid ${C.line}`, borderBottom:`1px solid ${C.line}`, fontSize:16, fontWeight:600 }}><span style={{ flex:1 }}>목표 점수</span>
          <input aria-label="목표 점수" value={target || ""} inputMode="numeric" placeholder="70" onChange={(e)=>{ const v = num(digits(e.target.value)); mutate((prev)=>({ ...prev, targetScore:{ ...(prev.targetScore||{}), [type]:v } })); }} style={{ ...field, ...disp, width:92, height:44, textAlign:"center", fontSize:20, padding:0 }} /></label>
      </>) : <p style={{ margin:"4px 0 0", fontSize:15, lineHeight:1.5, color:C.muted, wordBreak:"keep-all" }}>모의고사 점수를 넣으면 얼마나 올랐는지 보여요. 실제 시험은 시험 결과에 적으면 여기에도 같이 나와요.</p>}
      <div style={head}>모의고사 점수 넣기</div>
      <div style={{ display:"flex", gap:8 }}><input value={f.type} onChange={(e)=>setF({ ...f, type:e.target.value })} aria-label="시험 이름" placeholder="컴활 실기" style={{ ...field, flex:1 }} /><input value={f.val} onChange={(e)=>setF({ ...f, val:digits(e.target.value) })} aria-label="점수" placeholder="75" inputMode="numeric" style={{ ...field, width:84, textAlign:"center" }} /></div>
      {toeic && <div style={{ display:"flex", gap:8, marginTop:8 }}><input value={f.lc} onChange={(e)=>setF({ ...f, lc:digits(e.target.value) })} aria-label="LC" placeholder="LC (안 써도 돼요)" inputMode="numeric" style={{ ...field, flex:1 }} /><input value={f.rc} onChange={(e)=>setF({ ...f, rc:digits(e.target.value) })} aria-label="RC" placeholder="RC" inputMode="numeric" style={{ ...field, flex:1 }} /></div>}
      <div style={{ display:"flex", gap:8, marginTop:8 }}><input type="date" aria-label="본 날" value={f.date} onChange={(e)=>setF({ ...f, date:e.target.value })} style={{ ...field, flex:1 }} /><button disabled={!ok} onClick={add} style={{ ...inkBtn, ...off(ok) }}>넣기</button></div>
      {mine.length>0 && <><div style={head}>지난 점수</div>{[...mine].reverse().map((s)=>(
        <div key={s.id} style={{ display:"flex", alignItems:"center", gap:10, minHeight:54, borderBottom:`1px solid ${C.line}` }}><span style={{ flex:1, fontSize:15, color:C.muted }}>{dayTitle(s.date, true)}{s.real && <b style={{ color:C.text }}>, 실제 시험</b>}</span><span style={{ ...disp, fontSize:20 }}>{s.score}</span>{s.real ? <button onClick={()=>onResult({ result:s.real })} style={{ minHeight:44, padding:"0 2px", border:"none", background:"none", color:C.accent, fontSize:14, fontWeight:600, cursor:"pointer" }}>고치기</button> : <ConfirmX onConfirm={()=>mutate((prev)=>({ ...prev, scores:prev.scores.filter((x)=>x.id!==s.id) }), `${s.type} ${s.score}점`)} label="지우기" />}</div>))}</>}
    </InfoSheet>
  );
}

// ================= 지난 기록 =================
export function LogRows({ logs, withName, onPick }) {
  return (
    <div style={{ background:"#F3F4F6", color:C.ink, borderRadius:8, padding:"4px 0" }}>
      {logs.map((s, i)=>{ const pi = s.part && isToeicName(s.subject) ? partInfo(s.part) : null, text = [withName ? s.subject : "", pi ? pi.label : "", s.note || ""].filter(Boolean).join(", "); return (
        <button key={s.id} onClick={()=>onPick(s)} style={{ display:"grid", gridTemplateColumns:"84px minmax(0, 1fr) auto", alignItems:"center", width:"100%", minHeight:60, padding:0, border:"none", borderTop:i?"1px solid #D5D9E0":"none", background:"none", color:C.ink, textAlign:"left", cursor:"pointer" }}>
          <span style={{ paddingLeft:16, fontSize:14, lineHeight:1.35, color:"#4C515B" }}>{agoLabel(s.date).match(/오늘|어제/) ? agoLabel(s.date) : `${+s.date.slice(5,7)}월 ${+s.date.slice(8)}일`}</span>
          <span style={{ padding:"8px 8px 8px 12px", fontSize:16, fontWeight:text?600:400, lineHeight:1.35, color:text?C.ink:"#5F6570", overflowWrap:"anywhere" }}>{text || "메모 쓰기"}</span>
          <span style={{ ...disp, paddingRight:16, fontSize:18, whiteSpace:"nowrap" }}>{s.minutes}분</span>
        </button>); })}
    </div>
  );
}
export function HistorySheet({ data, onPick, onClose }) {
  const show = visible(data), all = [...(data.study||[])].filter((s)=>show(s.subject)).reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const [name, setName] = useState(""), [n, setN] = useState(20);
  const names = [...new Set(all.map((s)=>s.subject))], list = name ? all.filter((s)=>s.subject===name) : all;
  const days = last7(), mins = days.map((k)=>list.filter((s)=>s.date===k).reduce((a, s)=>a+num(s.minutes), 0)), top = Math.max(60, ...mins);
  return (
    <InfoSheet title="지난 기록" onClose={onClose}>
      {!all.length ? <p style={{ margin:"4px 0 0", fontSize:15, color:C.muted }}>아직 공부 기록이 없어요.</p> : (<>
        <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between", marginTop:8 }}><span style={{ ...disp, fontSize:34, lineHeight:1.1 }}>{fmtMin(mins.reduce((a,b)=>a+b, 0))}</span><span style={{ fontSize:15, color:C.muted, paddingBottom:4 }}>최근 7일</span></div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(7, minmax(0, 1fr))", gap:8, marginTop:14 }}>{mins.map((v, i)=>(
          <div key={days[i]} style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"flex-end", height:136, gap:6 }}><span style={{ fontSize:13, color:"#D5D9E0", whiteSpace:"nowrap" }}>{v ? `${v}분` : ""}</span><span style={{ width:"100%", height:Math.max(3, v/top*88), borderRadius:"5px 5px 0 0", background:!v ? "#5A606B" : i===6 ? C.accent : BLUE }} /><span style={{ fontSize:14, color:i===6?C.text:C.muted }}>{i===6 ? "오늘" : WEEKDAYS[new Date(days[i]+"T00:00:00").getDay()]}</span></div>))}</div>
        {names.length>1 && <div style={{ display:"flex", gap:6, margin:"20px -18px 0", padding:"0 18px", overflowX:"auto" }}>{["", ...names].map((x)=><button key={x} aria-pressed={x===name} onClick={()=>{ setName(x); setN(20); }} style={{ ...pill(x===name), flexShrink:0 }}>{x || "전체"}</button>)}</div>}
        <div style={{ marginTop:14 }}><LogRows logs={list.slice(0, n)} withName={!name} onPick={onPick} /></div>
        {list.length>n && <button onClick={()=>setN(n+40)} style={{ width:"100%", height:52, border:"none", background:"none", color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>{list.length-n}개 더 보기</button>}
      </>)}
    </InfoSheet>
  );
}
