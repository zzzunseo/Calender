import React, { useState, useEffect } from "react";
import { disp, TYPES, PARTS, partBreakdown, CARDIO, WEEKDAYS, STUDY_ACCENT, MOODS, C, keyOf, todayKey, uid, extraWater, tint, num, didWorkout, emptyDay, stepsToKcal, burnedKcal, planDate, QuickWorkoutBlock, SleepBlock, FoodSection, LineChart, SheetLayer, ConfirmX, inp, primary, ghost, stepBtn, chip, sheet, grip, busyPeriodOn, PLAN_CATS, planCat, planTimeLabel, sortPlans, show1, isStudying } from "../shared.jsx";
import { Ico, Icon } from "../icons.jsx";
import { ListRows, InfoSheet } from "./ListSheet.jsx";
import { CalHead, MonthSheet, MetricTabs, DayGrid, DayHead, Figs, WeekHead, WeekLog, PartLast, HalfYear, PlanRow, CELL, SOFT, RED_DAY, bigWhite, bigGray, comma, shortPart, workName, kcalOf, cardioName, partLast, halfYear, sundayOf, weekKeys, dayKeyAt, dateOf, agoLabel, dayTitle } from "./CalendarParts.jsx";

const PRESET = { 1:"legs", 2:"push", 3:"pull", 4:"upper", 5:"legs", 6:"rest", 0:"rest" };

const MONTHS = ["1월","2월","3월","4월","5월","6월","7월","8월","9월","10월","11월","12월"];

const ALARM_OPTIONS = [
  { v:0,  label:"정시" }, { v:5, label:"5분 전" }, { v:10, label:"10분 전" },
  { v:30, label:"30분 전" }, { v:60, label:"1시간 전" }, { v:-1, label:"알림 없음" },
];
// "HH:MM" + 날짜키 → Date

const pad2 = (n)=>String(n).padStart(2,"0");
// 로컬시간 기준 iCal/구글 형식: YYYYMMDDTHHMMSS

const fmtLocalStamp = (dt) =>
  `${dt.getFullYear()}${pad2(dt.getMonth()+1)}${pad2(dt.getDate())}T${pad2(dt.getHours())}${pad2(dt.getMinutes())}00`;

const fmtUtcStamp = (dt) =>
  `${dt.getUTCFullYear()}${pad2(dt.getUTCMonth()+1)}${pad2(dt.getUTCDate())}T${pad2(dt.getUTCHours())}${pad2(dt.getUTCMinutes())}${pad2(dt.getUTCSeconds())}Z`;

const planEndDate = (dateKey, p) => {
  const st = planDate(dateKey, p.start);
  if (p.end && p.end > p.start) return planDate(dateKey, p.end);
  return new Date(st.getTime() + 60*60*1000); // 종료 없으면 1시간
};

const icsEscape = (t)=> String(t||"").replace(/\\/g,"\\\\").replace(/;/g,"\\;").replace(/,/g,"\\,").replace(/\n/g,"\\n");

// 여러 일정을 하나의 .ics 파일 텍스트로. VALARM으로 기기 알림 시각을 지정한다.

const buildICS = (items) => {
  const lines = ["BEGIN:VCALENDAR","VERSION:2.0","PRODID:-//린메스업 트래커//KO","CALSCALE:GREGORIAN","METHOD:PUBLISH"];
  const stamp = fmtUtcStamp(new Date());
  for (const { dateKey, plan } of items) {
    const st = planDate(dateKey, plan.start);
    const en = planEndDate(dateKey, plan);
    lines.push("BEGIN:VEVENT");
    lines.push(`UID:${plan.id}@linmassup`);
    lines.push(`DTSTAMP:${stamp}`);
    if (plan.allDay) {
      // 하루 종일: 날짜만 (DTEND는 다음 날, 표준 규칙)
      const d0 = dateKey.replace(/-/g, "");
      const nx = new Date(dateKey+"T00:00:00"); nx.setDate(nx.getDate()+1);
      lines.push(`DTSTART;VALUE=DATE:${d0}`);
      lines.push(`DTEND;VALUE=DATE:${nx.getFullYear()}${pad2(nx.getMonth()+1)}${pad2(nx.getDate())}`);
    } else {
      lines.push(`DTSTART:${fmtLocalStamp(st)}`);
      lines.push(`DTEND:${fmtLocalStamp(en)}`);
    }
    lines.push(`SUMMARY:${icsEscape(plan.title)}`);
    if (plan.note) lines.push(`DESCRIPTION:${icsEscape(plan.note)}`);
    // 기한 항목: 3일 전·하루 전·당일 아침 9시에 휴대폰 알림
    if (plan.cat==="due") for (const tr of ["-P2DT15H","-PT15H","PT9H"])
      lines.push("BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${icsEscape(plan.title)} (${dateKey.slice(5).replace("-","/")}까지)`,`TRIGGER:${tr}`,"END:VALARM");
    const al = num(plan.alarm);
    if (!plan.allDay && plan.alarm != null && al >= 0) {
      lines.push("BEGIN:VALARM","ACTION:DISPLAY",`DESCRIPTION:${icsEscape(plan.title)}`,
        `TRIGGER:-PT${al}M`,"END:VALARM");
    }
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
};
// 구글 캘린더 미리채움 링크 (탭 한 번으로 저장 → 구글이 알림 담당)

const googleCalUrl = (dateKey, plan) => {
  const st = planDate(dateKey, plan.start), en = planEndDate(dateKey, plan);
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || "Asia/Seoul";
  // dates의 구분자 "/"는 인코딩하지 않아야 구글이 확실히 인식한다
  const parts = [
    "action=TEMPLATE",
    `text=${encodeURIComponent(plan.title || "계획")}`,
    plan.allDay
      ? (()=>{ const nx=new Date(dateKey+"T00:00:00"); nx.setDate(nx.getDate()+1);
          return `dates=${dateKey.replace(/-/g,"")}/${nx.getFullYear()}${pad2(nx.getMonth()+1)}${pad2(nx.getDate())}`; })()
      : `dates=${fmtLocalStamp(st)}/${fmtLocalStamp(en)}`,
    `ctz=${tz}`,
  ];
  if (plan.note) parts.push(`details=${encodeURIComponent(plan.note)}`);
  return `https://calendar.google.com/calendar/render?${parts.join("&")}`;
};
// .ics 내려받기 / 공유

const downloadICS = (items, filename) => {
  const text = buildICS(items);
  const blob = new Blob([text], { type:"text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename || "plan.ics"; a.click();
  setTimeout(()=>URL.revokeObjectURL(url), 1000);
};

// ================= 메인 =================

const EMPTY_DRAFT = { title:"", start:"09:00", end:"10:00", alarm:10, note:"", cat:"study", allDay:false };
const START_CHIPS = ["09:00","12:00","14:00","19:00","21:00"];
const DUR_CHIPS = [[30,"30분"],[60,"1시간"],[90,"1.5시간"],[120,"2시간"]];
const toMinHM = (t)=>{ const [h,m]=String(t||"0:00").split(":").map(Number); return (h||0)*60+(m||0); };
const fromMin = (m)=>{ m=Math.max(0,Math.min(23*60+59,m)); return `${pad2(Math.floor(m/60))}:${pad2(m%60)}`; };
const keyPlus = (n)=>{ const d=new Date(); d.setDate(d.getDate()+n); return keyOf(d.getFullYear(), d.getMonth(), d.getDate()); };

// 입력 폼 (편집 시트·빠른 추가 공용)
function PlanForm({ draft, setDraft, onSubmit, editing, onCancel, dateKey, setDateKey }) {
  const [more, setMore] = useState(!!(draft.note));
  useEffect(()=>{ if (draft.note) setMore(true); }, [editing]);
  const cat = planCat(draft);
  const valid = draft.title.trim() && (draft.allDay || draft.start);
  const dur = draft.end && draft.start ? toMinHM(draft.end) - toMinHM(draft.start) : null;
  const setStart = (st)=>{ const d = dur && dur>0 ? dur : 60; setDraft({ ...draft, start:st, end:fromMin(toMinHM(st)+d) }); };
  const setDur = (m)=> setDraft({ ...draft, end:fromMin(toMinHM(draft.start||"09:00")+m) });
  const small = { fontSize:11, color:C.muted, marginBottom:5 };
  const isDue = draft.cat==="due";
  const pickCat = (k)=> setDraft({ ...draft, cat:k,
    ...(k==="due" ? { allDay:true } : k==="exam" && !editing ? { allDay:true } : isDue ? { allDay:false, start:draft.start||"09:00", end:draft.end||"10:00" } : {}) });
  return (
    <div>
      {/* 날짜 (빠른 추가에서만) */}
      {setDateKey && (
        <div style={{ display:"flex", gap:5, alignItems:"center", marginBottom:9 }}>
          {(isDue ? [[1,"내일"],[7,"1주"],[14,"2주"],[30,"30일"]] : [[0,"오늘"],[1,"내일"],[2,"모레"]]).map(([n,l])=>{ const kk=keyPlus(n); return (
            <button key={n} onClick={()=>setDateKey(kk)} style={{...chip(dateKey===kk, cat.color), padding:isDue?"7px 9px":"7px 12px", fontSize:13, flexShrink:0}}>{l}</button>
          ); })}
          <input type="date" value={dateKey} onChange={(e)=>e.target.value && setDateKey(e.target.value)}
            style={{...inp, flex:1, minWidth:0, padding:"7px 8px", fontSize:13, colorScheme:"dark"}} />
        </div>
      )}
      {/* 종류 */}
      <div style={{ display:"flex", gap:5, marginBottom:8 }}>
        {PLAN_CATS.map((c)=>(
          <button key={c.k} onClick={()=>pickCat(c.k)}
            style={{...chip(draft.cat===c.k, c.color), flex:1, padding:"7px 0", fontSize:12, textAlign:"center", whiteSpace:"nowrap"}}><Ico e={c.icon} size={13} /> {c.label}</button>
        ))}
      </div>
      <input value={draft.title} onChange={(e)=>setDraft({...draft, title:e.target.value})}
        onKeyDown={(e)=>{ if (e.key==="Enter" && valid) onSubmit(); }}
        placeholder={draft.cat==="exam" ? "어떤 시험인가요? (예: 정보보안 기말)" : draft.cat==="class" ? "수업 이름 (예: 컴퓨터구조)" : isDue ? "언제까지 할 일 (예: 스타벅스 쿠폰 쓰기)" : "무엇을 할 건가요? (예: 토익 RC 1세트)"}
        style={{...inp, width:"100%", boxSizing:"border-box"}} />

      {/* 기한 항목은 시간이 필요 없다 */}
      {isDue && (
        <div style={{ fontSize:12, color:C.muted, lineHeight:1.55, marginTop:10, padding:"9px 11px", borderRadius:6, background:tint(cat.color,0.1) }}>
          {dateKey ? <><b style={{color:cat.color}}>{Number(dateKey.slice(5,7))}월 {Number(dateKey.slice(8))}일까지</b> </> : null}
          오늘 탭 맨 위에 매일 떠요. 거기서 체크하면 사라져요.
        </div>
      )}
      {/* 시간 — 칩으로 빠르게, 세부는 직접 */}
      {!isDue && <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", margin:"11px 0 6px" }}>
        <span style={small}>시간</span>
        <button onClick={()=>setDraft({...draft, allDay:!draft.allDay})}
          style={{ display:"flex", alignItems:"center", gap:6, background:"none", border:"none", cursor:"pointer", padding:0, color:C.text }}>
          <span style={{ fontSize:12, fontWeight:600, color:draft.allDay?cat.color:C.muted }}>하루 종일</span>
          <span style={{ width:30, height:18, borderRadius:99, position:"relative",
            background:draft.allDay?cat.color:C.surface2, border:`1px solid ${draft.allDay?cat.color:"transparent"}` }}>
            <span style={{ position:"absolute", top:2, left:draft.allDay?14:2, width:12, height:12, borderRadius:"50%",
              background:draft.allDay?"#1D1F24":C.muted, transition:"left .15s" }} />
          </span>
        </button>
      </div>}
      {isDue ? null : draft.allDay ? (
        <div style={{ fontSize:12, color:C.muted, padding:"4px 0 2px" }}>시간 없이 날짜에만 표시돼요 (마감·시험 날 등)</div>
      ) : (<>
        <div style={{ display:"flex", gap:5 }}>
          {START_CHIPS.map(t=>(
            <button key={t} onClick={()=>setStart(t)} style={{...chip(draft.start===t, cat.color), flex:1, padding:"7px 0", fontSize:12, textAlign:"center"}}>{Number(t.slice(0,2))}시</button>
          ))}
        </div>
        <div style={{ display:"flex", gap:5, marginTop:6 }}>
          {DUR_CHIPS.map(([m,l])=>(
            <button key={m} onClick={()=>setDur(m)} style={{...chip(dur===m, cat.color), flex:1, padding:"7px 0", fontSize:12, textAlign:"center"}}>{l}</button>
          ))}
        </div>
        <div style={{ display:"flex", gap:6, alignItems:"center", marginTop:8 }}>
          <input type="time" value={draft.start} onChange={(e)=>setStart(e.target.value)}
            style={{...inp, flex:1, minWidth:0, boxSizing:"border-box", padding:"8px", fontSize:14, colorScheme:"dark"}} />
          <span style={{ color:C.muted }}>~</span>
          <input type="time" value={draft.end} onChange={(e)=>setDraft({...draft, end:e.target.value})}
            style={{...inp, flex:1, minWidth:0, boxSizing:"border-box", padding:"8px", fontSize:14, colorScheme:"dark"}} />
        </div>
      </>)}

      {/* 더보기 — 알림·메모 */}
      <button onClick={()=>setMore(v=>!v)} style={{ background:"none", border:"none", color:C.muted, fontSize:12, fontWeight:600, cursor:"pointer", padding:"10px 0 0" }}>
        {more ? "▴ 접기" : `▾ 더보기 (${draft.allDay ? "메모" : `알림 ${ALARM_OPTIONS.find(a=>a.v===num(draft.alarm))?.label||""} · 메모`})`}
      </button>
      {more && (<>
        {!draft.allDay && (<>
          <div style={{...small, margin:"8px 0 6px"}}>알림 (휴대폰 캘린더로 보낼 때)</div>
          <div style={{ display:"flex", gap:5, flexWrap:"wrap" }}>
            {ALARM_OPTIONS.map((a)=>(
              <button key={a.v} onClick={()=>setDraft({...draft, alarm:a.v})}
                style={{...chip(num(draft.alarm)===a.v, cat.color), padding:"6px 10px", fontSize:12}}>{a.label}</button>
            ))}
          </div>
        </>)}
        <input value={draft.note} onChange={(e)=>setDraft({...draft, note:e.target.value})}
          placeholder={draft.cat==="exam" ? "시험 범위·장소 (선택)" : "메모 (선택)"} style={{...inp, width:"100%", boxSizing:"border-box", marginTop:9}} />
      </>)}

      <div style={{ display:"flex", gap:7, marginTop:11 }}>
        {editing && <button onClick={onCancel} style={{...ghost, flex:1, padding:"12px 0"}}>취소</button>}
        <button onClick={onSubmit} disabled={!valid}
          style={{...primary(cat.color), flex:2, opacity:valid?1:0.45}}>{editing ? "✓ 수정 완료" : "+ 계획 추가"}</button>
      </div>
    </div>
  );
}

const cleanDraft = (d)=>({ ...d, title:d.title.trim(), ...(d.allDay ? { start:"", end:"", alarm:-1 } : {}) });
const nextDraft = (d)=>({ ...EMPTY_DRAFT, cat:d.cat, allDay:d.allDay, start:d.start||"09:00", end:d.end||"10:00", alarm:d.allDay?10:d.alarm });

const toDraft = (p)=>({ ...EMPTY_DRAFT, ...p, cat:planCat(p).k, start:p.start||"09:00", end:p.end||"", alarm:p.alarm==null?-1:p.alarm, note:p.note||"" });
function PlanEditor({ dateKey, list, editFirst, onSave, onClose, onShare }) {
  const first = list.find(p=>p.id===editFirst);
  const [items, setItems] = useState(()=>list.map(p=>({...p})));
  const [draft, setDraft] = useState(first ? toDraft(first) : EMPTY_DRAFT);
  const [editId, setEditId] = useState(first ? first.id : null);       // 수정 중인 계획 id (null이면 새로 추가)
  const topRef = React.useRef(null);
  const submit = () => {
    if (!draft.title.trim()) return;
    if (editId) setItems((l)=>sortPlans(l.map(p=>p.id===editId ? { ...p, ...cleanDraft(draft) } : p)));
    else setItems((l)=>sortPlans([...l, { ...cleanDraft(draft), id:uid() }]));
    setDraft(nextDraft(draft));
    setEditId(null);
  };
  const startEdit = (p) => {
    setEditId(p.id);
    setDraft(toDraft(p));
    requestAnimationFrame(()=>topRef.current?.scrollIntoView({ behavior:"smooth", block:"start" }));
  };
  const cancelEdit = () => { setEditId(null); setDraft(nextDraft(draft)); };
  const toggleDone = (id) => setItems((l)=>l.map(p=>p.id===id ? { ...p, done:!p.done } : p));
  const remove = (id)=> { setItems((l)=>l.filter(x=>x.id!==id)); if (editId===id) cancelEdit(); };
  const save = ()=>{ onSave(items); onClose(); };
  const dow = WEEKDAYS[new Date(dateKey+"T00:00:00").getDay()];

  return (
    <SheetLayer onClose={save}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", marginBottom:12 }}>
            <span style={{ fontSize:16, fontWeight:700 }}>{dateKey.replace(/-/g,".")} ({dow})</span>
            <span style={{ fontSize:12, color:C.muted }}>계획 {items.length}개{items.length?` · 완료 ${items.filter(p=>p.done).length}`:""}</span>
          </div>
        </div>

        <div style={{ flex:"1 1 auto", minHeight:0, overflowY:"auto", paddingRight:2, overscrollBehavior:"contain" }}>
          <div ref={topRef} style={{ fontSize:12, color:editId?planCat(draft).color:C.muted, fontWeight:700, marginBottom:8 }}>{editId?"계획 수정":"새 계획"}</div>
          <PlanForm draft={draft} setDraft={setDraft} onSubmit={submit} editing={!!editId} onCancel={cancelEdit} />

          {/* 이 날 계획 — 누르면 수정 */}
          {items.length>0 && (
            <div style={{ display:"flex", flexDirection:"column", gap:7, marginTop:18 }}>
              <div style={{ fontSize:12, color:C.muted, fontWeight:700 }}>이 날 계획 · 눌러서 수정</div>
              {items.map((p)=>{
                const c = planCat(p), editing = editId===p.id;
                return (
                  <div key={p.id} style={{ display:"flex", alignItems:"center", gap:9, borderRadius:6, padding:"10px 10px 10px 12px",
                    background: editing?tint(c.color,0.14):C.surface2, border:`1px solid ${editing?tint(c.color,0.6):"transparent"}` }}>
                    <button onClick={()=>toggleDone(p.id)} title={p.done?"완료 취소":"완료"}
                      style={{ width:24, height:24, borderRadius:"50%", flexShrink:0, cursor:"pointer", padding:0,
                        display:"flex", alignItems:"center", justifyContent:"center", fontSize:13, fontWeight:700, color:"#1D1F24",
                        background:p.done?c.color:"transparent", border:`2px solid ${p.done?c.color:C.muted}` }}>{p.done?"✓":""}</button>
                    <div onClick={()=>startEdit(p)} style={{ flex:1, minWidth:0, cursor:"pointer" }}>
                      <div style={{ fontSize:14, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap",
                        color:p.done?C.muted:C.text, textDecoration:p.done?"line-through":"none" }}>
                        <span style={{ color:c.color }}><Ico e={c.icon} /></span> {p.title}
                      </div>
                      <div style={{ fontSize:11, color:C.muted, marginTop:2 }}>
                        {c.label} · {planTimeLabel(p)}
                        {!p.allDay && (p.alarm!=null && num(p.alarm)>=0 ? ` · ${ALARM_OPTIONS.find(a=>a.v===num(p.alarm))?.label||""}` : "")}
                        {editing ? " · 수정 중" : ""}
                      </div>
                      {p.note && <div style={{ fontSize:11, color:C.muted, marginTop:3 }}>{p.note}</div>}
                    </div>
                    <button onClick={()=>onShare([{dateKey, plan:p}], p.title)} title="휴대폰 캘린더에 추가"
                      style={{ background:"none", border:`1px solid ${tint(STUDY_ACCENT,0.45)}`, color:STUDY_ACCENT,
                        borderRadius:6, padding:"6px 8px", cursor:"pointer", fontSize:13, flexShrink:0 }}><Icon name="phone" size={18} /></button>
                    <ConfirmX onConfirm={()=>remove(p.id)} label="계획 삭제" size={17} />
                  </div>
                );
              })}
              <button onClick={()=>onShare(items.map(p=>({dateKey, plan:p})), `${dateKey.slice(5).replace("-",".")} 계획 ${items.length}개`)}
                style={{...ghost, width:"100%", marginTop:4}}>이 날 계획 휴대폰 캘린더에 넣기</button>
            </div>
          )}
          <div style={{ height:8 }} />
        </div>

        <div style={{ flexShrink:0, display:"flex", gap:8, padding:"12px 0 calc(14px + env(safe-area-inset-bottom))",
          borderTop:`1px solid ${C.line}`, background:C.surface }}>
          <button onClick={save} style={{...primary(C.accent), flex:1}}>저장</button>
        </div>
      </div>
    </SheetLayer>
  );
}

// 빠른 추가 시트 — 달력에서 날짜를 찾지 않고 바로 (오늘/내일/모레/날짜)
function QuickPlanSheet({ onAdd, onClose, initialKey }) {
  const [dateKey, setDateKey] = useState(initialKey || keyPlus(0));
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [flash, setFlash] = useState("");
  const submit = () => {
    if (!draft.title.trim()) return;
    onAdd(dateKey, { ...cleanDraft(draft), id:uid() });
    const dk = dateKey;
    setFlash(`${dk.slice(5).replace("-",".")} "${draft.title.trim()}" 추가됐어요`);
    setTimeout(()=>setFlash(""), 1800);
    setDraft(nextDraft(draft));
  };
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", marginBottom:12 }}>
            <span style={{ fontSize:16, fontWeight:700 }}>계획 추가</span>
            <span style={{ fontSize:12, color:C.muted }}>추가하고 이어서 더 넣을 수 있어요</span>
          </div>
        </div>
        <div style={{ flex:"1 1 auto", minHeight:0, overflowY:"auto", paddingRight:2, overscrollBehavior:"contain" }}>
          <PlanForm draft={draft} setDraft={setDraft} onSubmit={submit} editing={false} dateKey={dateKey} setDateKey={setDateKey} />
          {flash && <div style={{ fontSize:13, color:C.good, fontWeight:600, marginTop:10 }}>✓ {flash}</div>}
          <div style={{ height:8 }} />
        </div>
        <div style={{ flexShrink:0, display:"flex", gap:8, padding:"12px 0 calc(14px + env(safe-area-inset-bottom))",
          borderTop:`1px solid ${C.line}`, background:C.surface }}>
          <button onClick={onClose} style={{...ghost, flex:1}}>닫기</button>
        </div>
      </div>
    </SheetLayer>
  );
}

// 휴대폰 캘린더로 넘기기 시트

function PlanShareSheet({ target, onClose }) {
  const { items, label } = target;
  const single = items.length===1 ? items[0] : null;
  const [msg, setMsg] = useState("");
  const doDownload = () => {
    try { downloadICS(items, `linmassup-plan.ics`); setMsg("파일을 내려받았어요. 알림 창이나 '파일' 앱에서 열면 캘린더 앱으로 들어가요."); }
    catch(e){ setMsg("내려받기가 막혔어요. 아래 구글 캘린더 방법을 써보세요."); }
  };
  const doShare = async () => {
    try {
      const file = new File([buildICS(items)], "linmassup-plan.ics", { type:"text/calendar" });
      if (navigator.canShare && navigator.canShare({ files:[file] })) {
        await navigator.share({ files:[file], title:label });
        setMsg("공유 창에서 캘린더 앱을 고르면 등록돼요."); return;
      }
    } catch(e){}
    doDownload();
  };
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={{...sheet, minHeight:"auto", maxHeight:"none", paddingBottom:"calc(18px + env(safe-area-inset-bottom))"}}>
        <div style={grip} />
        <div style={{ fontSize:16, fontWeight:700 }}>휴대폰 캘린더에 넣기</div>
        <div style={{ fontSize:12, color:C.muted, marginTop:5 }}>{label}</div>

        <div style={{ marginTop:12, padding:"11px 12px", borderRadius:6, background:tint(STUDY_ACCENT,0.1), border:`1px solid ${tint(STUDY_ACCENT,0.35)}` }}>
          <div style={{ fontSize:12, color:C.muted, lineHeight:1.6 }}>
            웹앱은 직접 알람을 울릴 수 없어서, <b style={{color:C.text}}>휴대폰 기본 캘린더</b>에 일정을 넘겨요.
            그러면 앱을 꺼놔도 설정한 시간에 <b style={{color:C.text}}>휴대폰 알림</b>이 울려요.
          </div>
        </div>

        <button onClick={doShare} style={{...primary(STUDY_ACCENT), width:"100%", marginTop:12}}>
          캘린더 파일로 보내기 (알림 포함)
        </button>
        <div style={{ fontSize:11, color:C.muted, marginTop:6, lineHeight:1.5 }}>
          여러 일정을 한 번에 등록할 수 있고, 설정한 알림 시각도 같이 들어가요.
        </div>

        {single && (<>
          <a href={googleCalUrl(single.dateKey, single.plan)} target="_blank" rel="noreferrer"
            style={{...ghost, width:"100%", marginTop:10, display:"block", textAlign:"center", textDecoration:"none", boxSizing:"border-box"}}>
            구글 캘린더로 열기
          </a>
          <div style={{ fontSize:11, color:C.muted, marginTop:6, lineHeight:1.5 }}>
            구글 캘린더가 열리면서 내용이 채워져요. 저장만 누르면 되고, 알림은 구글 캘린더 기본 설정을 따라요.
          </div>
        </>)}

        {msg && <div style={{ fontSize:12, color:STUDY_ACCENT, marginTop:12, lineHeight:1.55, fontWeight:600 }}>{msg}</div>}
        <button onClick={onClose} style={{...ghost, width:"100%", marginTop:14}}>닫기</button>
      </div>
    </SheetLayer>
  );
}

// 주간 시간표 — 하루 일정이 시간대에 어떻게 놓이는지 한눈에

function PlanWeek({ weekAnchor, setWeekAnchor, dayPlans, onOpen }) {
  const HOUR_H = 34;           // 1시간 높이(px)
  const toMin = (hhmm)=>{ const [h,m]=(hhmm||"0:00").split(":").map(Number); return (h||0)*60+(m||0); };
  // 기준일이 속한 주(일요일 시작)
  const base = new Date(weekAnchor); base.setHours(0,0,0,0);
  const sun = new Date(base); sun.setDate(base.getDate()-base.getDay());
  const days = [...Array(7)].map((_,i)=>{ const d=new Date(sun); d.setDate(sun.getDate()+i); return d; });
  const keys = days.map(d=>keyOf(d.getFullYear(),d.getMonth(),d.getDate()));
  const all = keys.flatMap((kk)=>dayPlans(kk).filter(p=>!p.allDay).map(p=>({ kk, p })));
  const allDayOf = (kk)=> dayPlans(kk).filter(p=>p.allDay);
  const anyAllDay = keys.some(kk=>allDayOf(kk).length);

  // 계획이 있는 시간대만 보여줘서 세로 길이를 줄인다 (없으면 8~22시)
  const mins = all.flatMap(({p})=>[toMin(p.start), Math.max(toMin(p.end||p.start), toMin(p.start)+60)]);
  const startH = all.length ? Math.max(0, Math.floor(Math.min(...mins)/60)-1) : 8;
  const endH   = all.length ? Math.min(24, Math.ceil(Math.max(...mins)/60)+1) : 22;
  const hours = [...Array(Math.max(1,endH-startH))].map((_,i)=>startH+i);
  const todayK = todayKey();

  const moveWeek = (d)=>{ const n=new Date(sun); n.setDate(sun.getDate()+d*7); setWeekAnchor(n); };

  return (
    <div>
      <WeekHead start={sun} thisWeek={keys.includes(todayK)} onToday={()=>setWeekAnchor(new Date())} onMove={moveWeek} />

      {/* 요일 헤더 */}
      <div style={{ display:"flex", gap:3 }}>
        <div style={{ width:28, flexShrink:0 }} />
        {days.map((d,i)=>{
          const kk=keys[i], isT=kk===todayK;
          return (
            <button key={kk} onClick={()=>onOpen(kk)} style={{ flex:1, minWidth:0, background:"none", border:"none", cursor:"pointer",
              padding:"3px 0 6px", display:"flex", flexDirection:"column", alignItems:"center", gap:1 }}>
              <span style={{ fontSize:11, fontWeight:600, color:i===0?"#FF7B72":i===6?"#7FAEFF":C.muted }}>{WEEKDAYS[i]}</span>
              <span style={{ fontSize:13, fontWeight:700, color:isT?"#1D1F24":C.text,
                background:isT?STUDY_ACCENT:"transparent", borderRadius:"50%", width:21, height:21,
                display:"flex", alignItems:"center", justifyContent:"center" }}>{d.getDate()}</span>
            </button>
          );
        })}
      </div>

      {/* 하루 종일 일정 줄 */}
      {anyAllDay && (
        <div style={{ display:"flex", paddingBottom:4, gap:3 }}>
          <div style={{ width:28, flexShrink:0, fontSize:10, color:C.muted, fontWeight:600, textAlign:"right", paddingRight:4, paddingTop:3 }}>종일</div>
          {keys.map((kk)=>(
            <div key={kk} onClick={()=>onOpen(kk)} style={{ flex:1, minWidth:0, display:"flex", flexDirection:"column", gap:2, cursor:"pointer" }}>
              {allDayOf(kk).map((p)=>{ const c=planCat(p); return (
                <div key={p.id} style={{ fontSize:10, fontWeight:700, borderRadius:4, padding:"2px 3px", overflow:"hidden", whiteSpace:"nowrap", textOverflow:"ellipsis",
                  background:tint(c.color,p.done?0.15:0.35), color:C.text, textDecoration:p.done?"line-through":"none" }}>{p.title}</div>
              ); })}
            </div>
          ))}
        </div>
      )}

      {/* 시간 격자 */}
      <div style={{ display:"flex", gap:3 }}>
        {/* 시간 눈금 */}
        <div style={{ width:28, flexShrink:0, position:"relative", height:hours.length*HOUR_H }}>
          {hours.map((h,i)=>(
            <div key={h} style={{ position:"absolute", top:i*HOUR_H-5, right:4, fontSize:10, color:C.muted, fontWeight:600 }}>{h}시</div>
          ))}
        </div>
        {/* 요일 열 */}
        {days.map((d,i)=>{
          const kk=keys[i]; const list=dayPlans(kk).filter(p=>!p.allDay); const isT=kk===todayK;
          return (
            <div key={kk} onClick={()=>onOpen(kk)} style={{ flex:1, minWidth:0, position:"relative", height:hours.length*HOUR_H,
              background: isT?tint(STUDY_ACCENT,0.16):C.bg, borderRadius:6, cursor:"pointer", overflow:"hidden" }}>
              {/* 시간선 */}
              {hours.map((h,hi)=>(
                <div key={h} style={{ position:"absolute", top:hi*HOUR_H, left:0, right:0, height:1, background:C.line, opacity:0.5 }} />
              ))}
              {/* 일정 블록 */}
              {list.map((p)=>{
                const st=toMin(p.start), en=Math.max(toMin(p.end||p.start), st+30);
                const top=(st-startH*60)/60*HOUR_H;
                const h=Math.max(15,(en-st)/60*HOUR_H-2);
                if (top+h < 0 || top > hours.length*HOUR_H) return null;
                return (
                  <div key={p.id} title={`${p.start} ${p.title}`}
                    style={{ position:"absolute", top:Math.max(0,top), left:2, right:2, height:h, borderRadius:4,
                      background: tint(planCat(p).color, p.done?0.15:0.4),
                      borderLeft:`2px solid ${planCat(p).color}`, padding:"2px 3px", overflow:"hidden" }}>
                    <div style={{ fontSize:10, fontWeight:700, color:C.text, lineHeight:1.15,
                      textDecoration:p.done?"line-through":"none",
                      overflow:"hidden", display:"-webkit-box", WebkitLineClamp:2, WebkitBoxOrient:"vertical" }}>{p.title}</div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>

      {all.length===0 && !anyAllDay && <p style={{ margin:"14px 0 0", fontSize:15, color:C.muted }}>이 주에는 계획이 없어요. 날짜를 누르면 넣을 수 있어요.</p>}
    </div>
  );
}

// ================= 계획 =================
// 앞으로의 일을 보는 화면이라 달 단위로 자르지 않고 이번 주부터 다섯 주를 보여준다(월말에도 비지 않게)
const PLAN_WEEKS = 5;
const CAT_RANK = ["exam","due","meet","class","study","etc"];
const topCat = (list) => PLAN_CATS.find(c=>c.k===CAT_RANK.find(k=>list.some(p=>planCat(p).k===k)));
const planTime = (p) => p.cat==="due" ? "이날까지" : p.allDay ? "" : p.start || "";
const inPick = (p, pick) => pick==="all" || (pick==="study" ? ["study","class"].includes(planCat(p).k) : planCat(p).k===pick);

function PlanCalendar({ data, mutate, mode, setMode }) {
  const today = todayKey();
  const [off, setOff] = useState(0);            // 다섯 주씩 앞뒤로 넘긴 횟수
  const [pick, setPick] = useState("all");      // 전부 | 시험 | 기한 | 공부
  const [sel, setSel] = useState(today);
  const [edit, setEdit] = useState(null);       // { key, id } 편집 창
  const [adding, setAdding] = useState(false);
  const [open, setOpen] = useState(null);       // week | past
  const [share, setShare] = useState(null);
  const [more, setMore] = useState(false);
  const [weekAnchor, setWeekAnchor] = useState(()=>new Date());
  const plans = data.plans || {};
  const dayPlans = (k)=> sortPlans(plans[k]);

  const addPlan = (kk, plan) => { mutate((prev)=>{ const np = { ...(prev.plans||{}) }; np[kk] = sortPlans([...(np[kk]||[]), plan]); return { ...prev, plans:np }; }); show(kk); };
  const savePlans = (kk, list) => mutate((prev)=>{ const np = { ...(prev.plans||{}) }; if (list && list.length) np[kk] = list; else delete np[kk]; return { ...prev, plans:np }; });
  const toggle = (kk, id) => mutate((prev)=>({ ...prev, plans:{ ...(prev.plans||{}), [kk]:((prev.plans||{})[kk]||[]).map(p=>p.id===id ? { ...p, done:!p.done } : p) } }));

  // 이번 주 일요일에서 다섯 주씩 옮긴 자리
  const start = sundayOf(new Date()); start.setDate(start.getDate()+off*7*PLAN_WEEKS);
  const keys = [...Array(PLAN_WEEKS*7)].map((_,i)=>{ const d = new Date(start); d.setDate(start.getDate()+i); return dayKeyAt(d); });
  const offsetOf = (k)=> Math.floor(Math.round((dateOf(k)-sundayOf(new Date()))/86400000)/(7*PLAN_WEEKS));
  function show(k) { setSel(k); setOff(offsetOf(k)); }
  const move = (n)=>{ const o = off+n; setOff(o); setSel(o===0 ? today : null); };

  // 오늘부터 남은 일
  const left = Object.keys(plans).filter(k=>k>=today).sort().map(k=>({ k, list:dayPlans(k).filter(p=>!p.done) })).filter(d=>d.list.length);
  const count = (id)=> left.reduce((s,d)=>s+d.list.filter(p=>inPick(p, id)).length, 0);
  const nearest = (id)=>{ const d = left.find(x=>x.list.some(p=>inPick(p, id))); return d ? (d.k===today ? "오늘" : `D-${Math.round((dateOf(d.k)-dateOf(today))/86400000)}`) : "없음"; };
  const tabs = [{ key:"all", name:"전부", v:`${count("all")}개` }, { key:"exam", name:"시험", v:nearest("exam") }, { key:"due", name:"기한", v:nearest("due") }, { key:"study", name:"공부", v:`${count("study")}개` }];

  const cells = keys.map((k)=>{
    const list = dayPlans(k).filter(p=>inPick(p, pick)), todo = list.filter(p=>!p.done), past = k<today;
    const d = +k.slice(8), base = { k, n: d===1 ? `${+k.slice(5,7)}/1` : d, say:`${+k.slice(5,7)}월 ${d}일${list.length?` 계획 ${list.length}개`:""}`, ink: past?"#A9AFBA":C.text };
    if (!list.length) return base;
    const word = (l)=> l.length>1 ? `${l.length}개` : l[0].title.trim().split(/\s/)[0].slice(0,3);
    if (!todo.length) return { ...base, t:word(list), off:true, bg:C.surface2, ink:C.muted };
    return { ...base, t:word(todo), bg: past ? tint(topCat(todo).color, 0.35) : topCat(todo).color, ink: past ? C.text : C.ink };
  });

  const list = sel ? dayPlans(sel) : [];
  const rest = left.map(d=>({ k:d.k, list:d.list.filter(p=>inPick(p, pick)) })).filter(d=>d.list.length && d.k!==sel);
  const shown = more ? rest : rest.slice(0, 4);
  const pastDays = Object.keys(plans).filter(k=>k<today && plans[k].length).sort().reverse();
  const pastCount = pastDays.reduce((s,k)=>s+plans[k].length,0);
  const weekCount = weekKeys(sundayOf(new Date())).reduce((s,k)=>s+(plans[k]||[]).length,0);
  const md = (k)=>`${+k.slice(5,7)}.${+k.slice(8)}`;

  return (
    <div>
      <CalHead title={off===0 ? "앞으로 5주" : `${md(keys[0])}~${md(keys[keys.length-1])}`} size={off===0?"min(25px, 6.600vw)":"min(20px, 5.400vw)"} mode={mode} setMode={setMode}
        onPrev={()=>move(-1)} onNext={()=>move(1)} prevLabel="지난 5주" nextLabel="다음 5주" />
      <MetricTabs items={tabs} sel={pick} onSel={(k)=>{ setPick(k); setMore(false); }} />
      <DayGrid cells={cells} sel={sel} onPick={setSel} />

      <section style={{ padding:"26px 20px 0" }}>
        {sel ? (<>
          <DayHead title={dayTitle(sel, sel.slice(0,7)!==today.slice(0,7))} sub={agoLabel(sel)} />
          <div style={{ marginTop:10 }}>
            {list.map(p=><PlanRow key={p.id} plan={p} color={planCat(p).color} time={planTime(p)} onToggle={()=>toggle(sel, p.id)} onOpen={()=>setEdit({ key:sel, id:p.id })} />)}
            {!list.length && <p style={{ margin:"2px 0 0", fontSize:16, color:SOFT }}>계획이 없는 날이에요</p>}
          </div>
          <button onClick={()=>setAdding(true)} style={{ ...bigWhite, width:"100%", marginTop:14 }}>이날 계획 넣기</button>
        </>) : (<>
          <p style={{ margin:0, fontSize:16, lineHeight:1.5, color:SOFT }}>날짜를 누르면 그날 계획이 나와요</p>
          <button onClick={()=>show(today)} style={{ ...bigWhite, width:"100%", marginTop:14 }}>오늘로 가기</button>
        </>)}
      </section>

      {rest.length>0 && (
        <section style={{ marginTop:32, background:C.surface, padding:"20px 20px 8px" }}>
          <h2 style={{ ...disp, margin:"0 0 6px", fontSize:20 }}>{sel===today ? "그다음" : "다가오는 날"}</h2>
          {shown.map((d,i)=>(
            <button key={d.k} onClick={()=>show(d.k)} style={{ display:"flex", alignItems:"flex-start", gap:12, width:"100%", minHeight:54, padding:"16px 0 14px", border:"none", borderTop:i?`1px solid ${C.line}`:"none", background:"none", color:C.text, textAlign:"left", cursor:"pointer" }}>
              <span style={{ width:66, flexShrink:0, fontSize:15, lineHeight:"22px", color:SOFT, whiteSpace:"nowrap" }}>{md(d.k)} {WEEKDAYS[dateOf(d.k).getDay()]}</span>
              <span style={{ flex:1, minWidth:0, display:"flex", flexDirection:"column", gap:8 }}>
                {d.list.map(p=>(
                  <span key={p.id} style={{ display:"flex", alignItems:"center", gap:10, minWidth:0, lineHeight:"22px" }}>
                    <i style={{ width:10, height:10, borderRadius:3, background:planCat(p).color, flexShrink:0 }} />
                    <span style={{ minWidth:0, fontSize:16, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.title}</span>
                  </span>
                ))}
              </span>
              <span style={{ flexShrink:0, fontSize:15, lineHeight:"22px", color:C.muted }}>{agoLabel(d.k)}</span>
            </button>
          ))}
          {rest.length>4 && <button onClick={()=>setMore(v=>!v)} style={{ width:"100%", height:52, border:"none", borderTop:`1px solid ${C.line}`, background:"none", color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>{more ? "접기" : `${rest.length-4}일 더 보기`}</button>}
        </section>
      )}

      <ListRows style={{ marginTop: rest.length ? 12 : 32 }} rows={[
        { key:"week", label:"주간 시간표", value: weekCount ? `이번 주 ${weekCount}개` : "", onClick:()=>{ setWeekAnchor(sel ? dateOf(sel) : new Date()); setOpen("week"); } },
        pastCount>0 && { key:"past", label:"지난 계획", value:`${pastCount}개`, onClick:()=>setOpen("past") },
        count("all")>0 && { key:"phone", label:"휴대폰 캘린더에 넣기", value:`${count("all")}개`, onClick:()=>setShare({ label:`다가오는 계획 ${count("all")}개`, items:left.flatMap(d=>d.list.map(p=>({ dateKey:d.k, plan:p }))) }) },
      ]} />

      <div style={{ height:72 }} />{/* 떠 있는 + 버튼이 마지막 줄을 가리지 않게 */}

      {open==="week" && <InfoSheet title="주간 시간표" onClose={()=>setOpen(null)}><PlanWeek weekAnchor={weekAnchor} setWeekAnchor={setWeekAnchor} dayPlans={dayPlans} onOpen={(k)=>setEdit({ key:k })} /></InfoSheet>}
      {open==="past" && (
        <InfoSheet title="지난 계획" onClose={()=>setOpen(null)}>
          {pastDays.map(k=>(
            <div key={k} style={{ borderTop:`1px solid ${C.line}`, padding:"12px 0 4px" }}>
              <div style={{ fontSize:14, color:C.muted }}>{k.slice(0,4)!==today.slice(0,4) ? `${k.slice(0,4)}년 ` : ""}{dayTitle(k, true)}</div>
              {dayPlans(k).map(p=><PlanRow key={p.id} plan={p} color={planCat(p).color} time={planTime(p)} onToggle={()=>toggle(k, p.id)} onOpen={()=>setEdit({ key:k, id:p.id })} />)}
            </div>
          ))}
          {!pastDays.length && <p style={{ fontSize:16, color:SOFT }}>지난 계획이 없어요</p>}
        </InfoSheet>
      )}
      {edit && <PlanEditor dateKey={edit.key} list={dayPlans(edit.key)} editFirst={edit.id} onSave={(l)=>savePlans(edit.key, l)} onClose={()=>setEdit(null)} onShare={(items,label)=>setShare({ items, label })} />}
      {adding && <QuickPlanSheet initialKey={sel || today} onAdd={addPlan} onClose={()=>setAdding(false)} />}
      {share && <PlanShareSheet target={share} onClose={()=>setShare(null)} />}
    </div>
  );
}

// ================= 기록 =================
const LAST_PICK = "gymapp_cal_pick";   // 마지막에 보던 항목. 이 기기에서만 기억하면 충분하다
const readPick = () => { try { return localStorage.getItem(LAST_PICK) || "lift"; } catch(e) { return "lift"; } };

function LogCalendar({ data, persist, updateDay, favProps, apiKey, customFoods, routines, mutate, tdee, surplus, mode, setMode }) {
  const schedule = data.schedule, today = todayKey();
  // 오늘 기록이 아직 없으면 어제부터 보여준다 — 여기는 깜빡한 전날 것을 채우러 오는 때가 많다
  const [sel, setSel] = useState(()=> schedule[today] || +today.slice(8)===1 ? today : keyPlus(-1));
  const [view, setView] = useState({ y:+today.slice(0,4), m:+today.slice(5,7)-1 });
  const [metric, setMetric] = useState(readPick);
  const [edit, setEdit] = useState(null);     // { key, foodOnly }
  const [open, setOpen] = useState(null);     // month | week | parts | half | fill
  const weight = (()=>{ const ms=[...(data.measurements||[])].sort((a,b)=>b.date.localeCompare(a.date)); return ms.length?ms[0].weight:null; })();
  const studyMap = {}; for (const s of data.study||[]) studyMap[s.date] = (studyMap[s.date]||0)+num(s.minutes);
  const studyMin = (k)=> studyMap[k]||0;

  const dim = new Date(view.y, view.m+1, 0).getDate();
  const keys = [...Array(dim)].map((_,i)=>keyOf(view.y, view.m, i+1));
  const thisMonth = keys[0].slice(0,7)===today.slice(0,7);
  const goMonth = (v)=>{ setView(v); const cur = keyOf(v.y, v.m, 1).slice(0,7)===today.slice(0,7); setSel(cur ? today : null); };
  const move = (n)=>{ const d = new Date(view.y, view.m+n, 1); goMonth({ y:d.getFullYear(), m:d.getMonth() }); };

  // 통계 탭과 같은 기준: 유지 칼로리 + 목표 잉여 + 그날 태운 칼로리에서 150 넘게 벗어나면 넘침·모자람
  const gap = (e)=> tdee==null ? null : kcalOf(e) - tdee - burnedKcal(e, weight) - num(surplus);
  const judge = (e, k)=>{ const g = gap(e); return g==null ? null : g>150 ? "over" : g<-150 ? (k===today?"todo":"short") : "met"; };

  // ---------- 위쪽 항목 ----------
  const past = keys.filter(k=>k<=today);
  const mean = (f)=>{ const v = past.map(k=>f(schedule[k])).filter(x=>x>0); return v.length ? v.reduce((a,b)=>a+b,0)/v.length : null; };
  const eat = mean(kcalOf), cups = mean(e=>num(e?.water)), studied = past.filter(k=>studyMin(k)>0).length;
  const tabs = [
    { key:"lift", name:"운동", v:`${past.filter(k=>didWorkout(schedule[k])).length}번` },
    { key:"kcal", name:"칼로리", v: eat==null ? "없음" : comma(eat) },
    { key:"water", name:"물", v: cups==null ? "없음" : `${show1(cups)}잔` },
    (isStudying(data) || studied>0) && { key:"study", name:"공부", v:`${studied}일` },
  ].filter(Boolean);
  const m = tabs.some(t=>t.key===metric) ? metric : "lift";
  const pickMetric = (k)=>{ setMetric(k); try { localStorage.setItem(LAST_PICK, k); } catch(e) {} };

  // ---------- 날짜 칸 ----------
  const TONE = { over:[CELL.over, C.ink], met:[CELL.met, "#FFFFFF"], short:[CELL.short, "#FFFFFF"], todo:[CELL.plain, "#FFFFFF"] };
  const cellOf = (k)=>{
    const e = schedule[k], fut = k>today, d = +k.slice(8);
    const c = { k, n:d, ink: fut?"#A9AFBA":SOFT, t:"", bg:null };
    if (m==="lift") {
      if (didWorkout(e)) { c.t = workName(e); c.bg = fut ? tint(C.accent, 0.22) : C.accent; c.ink = fut ? "#FFFFFF" : C.ink; }
      else if (e?.cardio && num(e.cardio.min)>0) c.t = "유산소";
      else if (e?.type==="rest") c.t = "휴식";
    } else if (m==="kcal") {
      const v = kcalOf(e);
      if (v>0) { c.t = comma(v); [c.bg, c.ink] = TONE[judge(e, k)] || TONE.todo; }
    } else if (m==="water") {
      const v = num(e?.water);
      if (v>0) { c.t = `${show1(v)}잔`; [c.bg, c.ink] = TONE[v>=6 ? "met" : k===today ? "todo" : "short"]; }
    } else if (studyMin(k)>0) { c.t = `${studyMin(k)}분`; c.bg = STUDY_ACCENT; c.ink = C.ink; }
    c.say = `${view.m+1}월 ${d}일${c.t?` ${c.t}`:""}`;
    return c;
  };
  const cells = [...Array(new Date(view.y, view.m, 1).getDay()).fill(null), ...keys.map(cellOf)];
  const used = new Set(m==="kcal" ? past.filter(k=>kcalOf(schedule[k])>0).map(k=>judge(schedule[k], k)) : []);
  const legend = m==="kcal" && tdee!=null ? [["met", CELL.met, "맞음"],["over", CELL.over, "넘침"],["short", CELL.short, "모자람"]].filter(x=>x[0]!=="short" || used.has("short")).map(x=>x.slice(1))
    : m==="water" ? [[CELL.met, "6잔 채움"],[CELL.short, "모자람"]] : null;

  // ---------- 고른 날 ----------
  const e = sel ? schedule[sel] : null, fut = sel>today, figs = [];
  if (sel) {
    const bd = partBreakdown(e?.partSets), lifts = (e?.lifts||[]).filter(l=>(l.sets||[]).length), names = bd.entries.length ? bd.entries.map(x=>shortPart(x.part)) : lifts.map(l=>l.name);
    const sets = bd.total || lifts.reduce((s,l)=>s+l.sets.length,0);
    if (sets) figs.push({ key:"sets", v:sets, u:"세트", l: names.slice(0,3).join(", ")+(names.length>3?` 외 ${names.length-3}`:"") });
    else if (didWorkout(e) && !e.mainLift?.name) figs.push({ key:"type", v:workName(e), u:"", l: fut ? "하려는 운동" : "운동" });
    if (e?.mainLift?.name) figs.push(num(e.mainLift.w)>0 ? { key:"main", v:e.mainLift.w, u:"kg", l:`${e.mainLift.name}${e.mainLift.r?` ${e.mainLift.r}회`:""}` } : { key:"main", v:e.mainLift.name, u:"", l:"대표 운동" });
    const v = kcalOf(e), g = gap(e), j = judge(e, sel);
    if (v>0) figs.push({ key:"kcal", v:comma(v), u:"kcal", l: j==null ? "먹은 칼로리" : j==="over" ? `${comma(g)} 넘쳤어요` : j==="met" ? "목표에 맞았어요" : j==="short" ? `${comma(-g)} 모자랐어요` : `${comma(-g)} 더 먹을 수 있어요`, c: j==="over" ? RED_DAY : j==="met" ? "#6FD49A" : j==="short" ? C.accent : null });
    if (num(e?.water)>0) figs.push({ key:"water", v:show1(e.water), u:"잔", l:"물" });
    if (e?.cardio && num(e.cardio.min)>0) figs.push({ key:"cardio", v:num(e.cardio.min), u:"분", l:cardioName(e.cardio) });
    if (num(e?.steps)>0) figs.push({ key:"steps", v:comma(e.steps), u:"보", l:"걸음" });
    const burn = burnedKcal(e, weight);
    if (burn>0) figs.push({ key:"burn", v:comma(burn), u:"kcal", l:"태운 칼로리" });
    if (num(e?.sleep?.hours)>0) figs.push({ key:"sleep", v:show1(e.sleep.hours), u:"시간", l:"수면" });
    if (studyMin(sel)>0) figs.push({ key:"study", v:studyMin(sel), u:"분", l:"공부" });
  }
  const words = [e?.diary, e?.note].map(x=>(x||"").trim()).filter(Boolean);
  const busy = sel && busyPeriodOn(data, sel);

  // ---------- 아래 목록 ----------
  const weekSets = weekKeys(sundayOf(new Date())).reduce((s,k)=>s+partBreakdown(schedule[k]?.partSets).total,0);
  const stale = partLast(schedule).filter(r=>r.days!=null).sort((a,b)=>b.days-a.days)[0];
  const half = halfYear(schedule);
  const assigned = keys.filter(k=>schedule[k]?.type).length;

  const fillMonth = ()=>{
    const next = { ...data, schedule:{ ...schedule } };
    for (const k of keys) next.schedule[k] = { ...(next.schedule[k]||emptyDay()), type:PRESET[dateOf(k).getDay()], parts:[] };
    persist(next, { text:`${MONTHS[view.m]} 운동을 채웠어요` }); setOpen(null); pickMetric("lift");   // 채운 게 바로 보이게
  };
  // 넣어 둔 운동 종류(type/parts)만 지운다. 먹은 것·물·세트·수면·일기 같은 기록은 절대 건드리지 않는다.
  const clearMonth = ()=>{
    const next = { ...data, schedule:{ ...schedule } };
    for (const k of keys) {
      const ex = next.schedule[k];
      if (!ex || !ex.type) continue;
      const c = { ...ex, type:null, parts:[] };
      const has = (c.foods&&c.foods.length) || (c.lifts&&c.lifts.length) || c.cardio || c.note || c.sleep || c.water || (c.partSets&&Object.keys(c.partSets).length)
        || c.mainLift || c.creatine || c.mood || c.diary || c.steps || (c.habitLog&&Object.keys(c.habitLog).length);
      if (has) next.schedule[k] = c; else delete next.schedule[k];
    }
    persist(next, `${MONTHS[view.m]} 운동 종류`); setOpen(null);
  };

  return (
    <div>
      <CalHead title={MONTHS[view.m]} year={view.y!==+today.slice(0,4) ? `${view.y}년` : null} onTitle={()=>setOpen("month")} titleLabel={`${view.y}년 ${MONTHS[view.m]}, 다른 달 고르기`}
        onPrev={()=>move(-1)} onNext={()=>move(1)} prevLabel="지난달" nextLabel="다음 달" mode={mode} setMode={setMode} />
      <MetricTabs items={tabs} sel={m} onSel={pickMetric} />
      <DayGrid cells={cells} sel={sel} onPick={setSel} legend={legend} />

      <section style={{ padding:"26px 20px 0" }}>
        {sel ? (<>
          <DayHead title={dayTitle(sel)} sub={agoLabel(sel)} tag={busy ? "바쁜 주간" : null} />
          {figs.length>0 && <Figs items={figs} />}
          {!figs.length && !words.length && <p style={{ margin:"12px 0 0", fontSize:16, color:SOFT }}>{e ? (e.type==="rest" ? "쉬는 날이에요" : "숫자로 적은 건 없어요") : "아직 적은 게 없어요"}</p>}
          {words.map((w,i)=><p key={i} style={{ margin:"16px 0 0", fontSize:15, lineHeight:1.55, color:SOFT, overflowWrap:"anywhere", display:"-webkit-box", WebkitLineClamp:3, WebkitBoxOrient:"vertical", overflow:"hidden" }}>{w}</p>)}
          <div style={{ display:"flex", gap:8, marginTop:22 }}>
            {fut ? <button onClick={()=>setEdit({ key:sel })} style={{ ...bigWhite, flex:1 }}>미리 적기</button> : (<>
              <button onClick={()=>setEdit({ key:sel, foodOnly:true })} style={{ ...bigWhite, flex:1 }}>먹은 음식 넣기</button>
              <button onClick={()=>setEdit({ key:sel })} style={{ ...bigGray, width:112 }}>다 고치기</button>
            </>)}
          </div>
        </>) : (<>
          <p style={{ margin:0, fontSize:16, lineHeight:1.5, color:SOFT }}>날짜를 누르면 그날 기록이 나와요</p>
          <button onClick={()=>goMonth({ y:+today.slice(0,4), m:+today.slice(5,7)-1 })} style={{ ...bigWhite, width:"100%", marginTop:14 }}>오늘로 가기</button>
        </>)}
      </section>

      <ListRows style={{ marginTop:32 }} rows={[
        { key:"week", label:"이번 주 자세히", value: weekSets ? `${weekSets}세트` : "", onClick:()=>setOpen("week") },
        { key:"parts", label:"부위별 마지막 운동", value: stale ? `${shortPart(stale.part)} ${stale.days===0?"오늘":stale.days===1?"어제":`${stale.days}일 전`}` : "기록 없음", onClick:()=>setOpen("parts") },
        { key:"half", label:"최근 6개월", value:`주 ${show1(half.perWeek)}회`, onClick:()=>setOpen("half") },
        { key:"fill", label:"운동 미리 채우기", value: assigned ? `${assigned}일` : "", onClick:()=>setOpen("fill") },
      ]} />

      <div style={{ height:72 }} />{/* 떠 있는 + 버튼이 마지막 줄을 가리지 않게 */}

      {open==="month" && <MonthSheet view={view} setView={goMonth} onClose={()=>setOpen(null)} />}
      {open==="week" && <InfoSheet title="한 주 자세히" onClose={()=>setOpen(null)}><WeekLog schedule={schedule} studyMin={studyMin} weight={weight} onOpen={(k)=>setEdit({ key:k })} /></InfoSheet>}
      {open==="parts" && <InfoSheet title="부위별 마지막 운동" onClose={()=>setOpen(null)}><PartLast schedule={schedule} /></InfoSheet>}
      {open==="half" && <InfoSheet title="최근 6개월" onClose={()=>setOpen(null)}><HalfYear schedule={schedule} onOpen={(k)=>setEdit({ key:k })} /></InfoSheet>}
      {open==="fill" && (
        <InfoSheet title="운동 미리 채우기" onClose={()=>setOpen(null)}>
          <p style={{ margin:"6px 0 0", fontSize:16, lineHeight:1.6, color:SOFT }}>{MONTHS[view.m]} 요일마다 할 운동을 한 번에 넣어요. 토요일과 일요일은 쉬는 날이에요.</p>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(5, minmax(0, 1fr))", gap:6, marginTop:16, textAlign:"center" }}>
            {[1,2,3,4,5].map(d=><div key={d} style={{ background:C.surface2, borderRadius:8, padding:"10px 0" }}><div style={{ fontSize:13, color:C.muted }}>{WEEKDAYS[d]}</div><div style={{ marginTop:4, fontSize:15, fontWeight:700 }}>{workName({ type:PRESET[d] })}</div></div>)}
          </div>
          <button onClick={fillMonth} style={{ ...bigWhite, width:"100%", marginTop:20 }}>{MONTHS[view.m]} 채우기</button>
          {assigned>0 && <button onClick={clearMonth} style={{ ...bigGray, width:"100%", marginTop:8 }}>넣어 둔 운동 종류 {assigned}일 지우기</button>}
          <p style={{ margin:"12px 0 0", fontSize:14, lineHeight:1.6, color:C.muted }}>먹은 음식이나 세트 같은 기록은 그대로 있어요. 잘못 눌러도 바로 되돌릴 수 있어요.</p>
        </InfoSheet>
      )}
      {edit && <DayEditor foodOnly={edit.foodOnly} dateKey={edit.key} day={schedule[edit.key]||emptyDay()} schedule={schedule}
        onClose={()=>setEdit(null)} updateDay={updateDay} favProps={favProps} apiKey={apiKey} customFoods={customFoods} routines={routines} mutate={mutate} habits={data.habits} editorWeight={weight} />}
    </div>
  );
}

export default function Calendar(props) {
  const [mode, setMode] = useState("log");   // log = 지난 기록 / plan = 앞으로 할 일
  const go = (m)=>{ setMode(m); window.scrollTo(0, 0); };
  return mode==="plan" ? <PlanCalendar data={props.data} mutate={props.mutate} mode={mode} setMode={go} /> : <LogCalendar {...props} mode={mode} setMode={go} />;
}

// 지난 동일 종목 최고 세트 찾기

const lastLiftSummary = (schedule, dateKey, name) => {
  const keys = Object.keys(schedule).filter((kk)=> kk<dateKey && (schedule[kk].lifts||[]).some((l)=>l.name===name)).sort().reverse();
  if (!keys.length) return null;
  const lift = schedule[keys[0]].lifts.find((l)=>l.name===name);
  if (!lift || !lift.sets.length) return null;
  const top = lift.sets.reduce((a,s)=> num(s.w)>num(a.w)?s:a, lift.sets[0]);
  return { date: keys[0], text: `${top.w}kg × ${top.r}` };
};

// 특정 종목의 날짜별 최고 무게 추이 (그래프용, 최근 10개)

const liftHistoryPoints = (schedule, name, beforeKey) => {
  const keys = Object.keys(schedule).filter((kk)=> kk<beforeKey && (schedule[kk].lifts||[]).some((l)=>l.name===name && l.sets.length)).sort();
  return keys.slice(-10).map((kk)=>{
    const lift = schedule[kk].lifts.find((l)=>l.name===name);
    const top = lift.sets.reduce((a,s)=> num(s.w)>num(a.w)?s:a, lift.sets[0]);
    return { label: kk.slice(5).replace("-","."), value: num(top.w) };
  });
};

// 특정 종목의 역대 최고 무게 (해당 날짜 이전 기준). 없으면 0.

const allTimeMaxW = (schedule, name, beforeKey) => {
  let max = 0;
  for (const kk of Object.keys(schedule)) {
    if (kk >= beforeKey) continue;
    for (const l of (schedule[kk].lifts||[])) {
      if (l.name !== name) continue;
      for (const s of l.sets) max = Math.max(max, num(s.w));
    }
  }
  return max;
};

// 대표운동(mainLift) 이름별 날짜순 무게 추이 (최근 10개)
// ===== 디로드 · 측정 리마인더 · 칼로리 뱅킹 (전부 로컬 계산) =====
// 고강도를 몇 주 이어왔는지 — 6~8주 넘으면 볼륨을 낮추는 주(디로드)를 권한다

function DayEditor({ foodOnly, dateKey, day, schedule, onClose, updateDay, favProps, apiKey, customFoods, routines, mutate, habits, editorWeight }) {
  const [draft, setDraft] = useState({ ...day, parts:[...(day.parts||[])], foods:[...(day.foods||[])],
    lifts:(day.lifts||[]).map((l)=>({ ...l, sets:[...l.sets] })), cardio: day.cardio?{...day.cardio}:null,
    partSets: { ...(day.partSets||{}) }, mainLift: day.mainLift?{...day.mainLift}:null,
    habitLog: { ...(day.habitLog||{}) }, mood: day.mood||null, diary: day.diary||"" });
  const [exName, setExName] = useState("");
  const [setInput, setSetInput] = useState({});
  const [chartOpen, setChartOpen] = useState({});
  const [routineName, setRoutineName] = useState("");
  const [routineSaveOpen, setRoutineSaveOpen] = useState(false);

  // 현재 종목 구성(이름만)을 루틴으로 저장
  const saveRoutine = () => {
    const name = routineName.trim();
    if (!name || !draft.lifts.length) return;
    const exercises = draft.lifts.map((l)=>l.name);
    mutate((prev)=>({ ...prev, routines:[...prev.routines.filter(r=>r.name!==name), { id:uid(), name, exercises }] }));
    setRoutineName(""); setRoutineSaveOpen(false);
  };
  // 루틴 불러오기: 종목들을 빈 세트로 추가 (이미 있는 종목은 건너뜀)
  const loadRoutine = (r) => {
    setDraft((d)=>{
      const existing = new Set(d.lifts.map((l)=>l.name));
      const added = r.exercises.filter((n)=>!existing.has(n)).map((n)=>({ id:uid(), name:n, sets:[] }));
      return { ...d, lifts:[...d.lifts, ...added] };
    });
  };
  const removeRoutine = (id) => { const r=(routines||[]).find(x=>x.id===id);
    mutate((prev)=>({ ...prev, routines:prev.routines.filter(x=>x.id!==id) }), r?`루틴 "${r.name}"`:"루틴"); };

  const setCardioType = (tp)=> setDraft((d)=> d.cardio&&d.cardio.type===tp?{...d,cardio:null}:{ ...d, cardio:{ type:tp, min:d.cardio?.min||20, kcal:d.cardio?.kcal||0 } });
  const setCardioField = (f,v)=> setDraft((d)=>({ ...d, cardio:{ ...d.cardio, [f]:v } }));

  const addExercise = () => { if(!exName.trim()) return;
    setDraft((d)=>({ ...d, lifts:[...d.lifts, { id:uid(), name:exName.trim(), sets:[] }] })); setExName(""); };
  const rmExercise = (id)=> setDraft((d)=>({ ...d, lifts:d.lifts.filter(l=>l.id!==id) }));
  const addSet = (id) => { const v=setInput[id]||{}; if(!v.w||!v.r) return;
    setDraft((d)=>({ ...d, lifts:d.lifts.map(l=> l.id===id?{ ...l, sets:[...l.sets, { w:num(v.w), r:num(v.r) }] }:l) }));
    setSetInput((s)=>({ ...s, [id]:{ w:v.w, r:"" } })); };
  const rmSet = (id,idx)=> setDraft((d)=>({ ...d, lifts:d.lifts.map(l=> l.id===id?{ ...l, sets:l.sets.filter((_,i)=>i!==idx) }:l) }));

  const save = () => { const d={ ...draft }; if(d.type!=="custom") d.parts=[]; updateDay(dateKey,d); onClose(); };
  const [confirmClear, setConfirmClear] = useState(false);
  // 위쪽 버튼으로 원하는 칸까지 바로 내려가기
  const body = React.useRef(null), spots = React.useRef({});
  const spot = (k) => (el) => { spots.current[k] = el; };
  const jump = (k) => { const el = spots.current[k]; if (el && body.current) body.current.scrollTo({ top: Math.max(0, el.offsetTop-8), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); };
  // 하루 기록을 통째로 지우는 동작이라 되돌리기 라벨을 반드시 넘긴다.
  // 이게 빠져 있어서 식단·운동·수면·일기가 한 번에 사라져도 복구할 방법이 없었다.
  const clearAll = () => {
    updateDay(dateKey, emptyDay(), `${dateKey.slice(5).replace("-", ".")} 하루 기록`);
    onClose();
  };

  return (
    <SheetLayer onClose={save}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ ...disp, fontSize:24, lineHeight:1.2 }}>{+dateKey.slice(5,7)}월 {+dateKey.slice(8)}일 {WEEKDAYS[new Date(dateKey+"T00:00:00").getDay()]}요일</div>
          {!foodOnly && <div style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:6, margin:"12px 0 4px" }}>
            {[["food","음식"],["lift","운동"],["sleep","수면"],["diary","일기"]].map(([k,l])=>(
              <button key={k} onClick={()=>jump(k)} style={{ minHeight:40, border:"none", borderRadius:6, background:C.surface2, color:C.text, fontSize:14, fontWeight:600, cursor:"pointer" }}>{l}</button>
            ))}
          </div>}
        </div>
        <div ref={body} style={{ position:"relative", flex:"1 1 auto", minHeight:0, overflowY:"auto", WebkitOverflowScrolling:"touch", paddingRight:2, overscrollBehavior:"contain" }}>

          {/* 지난날은 깜빡한 음식을 채우려고 여는 때가 많아서 음식이 맨 위 */}
          <SecLabel at={spot("food")}>먹은 음식</SecLabel>
          <FoodSection foods={draft.foods}
            addFoods={(items)=>setDraft((d)=>({ ...d, foods:[...d.foods, ...items], water:(d.water||0)+extraWater(items) }))}
            removeFood={(id)=>setDraft((d)=>({ ...d, foods:d.foods.filter(f=>f.id!==id) }))}
            updateFood={(id,patch)=>setDraft((d)=>({ ...d, foods:d.foods.map(f=>f.id===id?{...f,...patch}:f) }))}
            compact apiKey={apiKey} customFoods={customFoods} {...favProps} />

          <SecLabel>물</SecLabel>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", background:C.surface2, borderRadius:6, padding:"8px 10px" }}>
            <div style={{ display:"flex", alignItems:"baseline", gap:6 }}>
              <span style={{ fontSize:22, fontWeight:700, color:"#6FB9F2" }}>{((draft.water||0)*0.25).toFixed(2).replace(/\.?0+$/,"")}L</span>
              <span style={{ fontSize:13, color:C.muted }}>{draft.water||0}잔</span>
            </div>
            <div style={{ display:"flex", gap:8 }}>
              <button onClick={()=>setDraft((d)=>({ ...d, water:Math.max(0,(d.water||0)-1) }))} style={stepBtn}>–</button>
              <button onClick={()=>setDraft((d)=>({ ...d, water:(d.water||0)+1 }))} style={{...primary("#6FB9F2"), padding:"0 16px"}}>+1잔</button>
            </div>
          </div>

          {!foodOnly && (<>
          <SecLabel at={spot("lift")}>운동 종류</SecLabel>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:8 }}>
            {Object.entries(TYPES).map(([k,t])=>{ const on=draft.type===k;
              return (<button key={k} onClick={()=>setDraft({...draft, type:on?null:k})} style={{ padding:"10px 6px", borderRadius:8, cursor:"pointer", textAlign:"left",
                border:`1.5px solid ${on?t.color:"transparent"}`, background:on?tint(t.color,0.16):C.surface2, color:on?t.color:C.text }}>
                <div style={{ fontSize:14, fontWeight:700 }}>{t.label}</div>
                {t.sub && <div style={{ fontSize:11, color:C.muted, marginTop:2 }}>{t.sub}</div>}
              </button>); })}
          </div>
          {draft.type==="custom" && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:7, marginTop:12 }}>
              {PARTS.map((p)=>{ const on=draft.parts.includes(p);
                return <button key={p} onClick={()=>setDraft({...draft, parts:on?draft.parts.filter(x=>x!==p):[...draft.parts,p]})} style={chip(on,TYPES.custom.color)}>{p}</button>; })}
            </div>
          )}

          <SecLabel>부위별 세트와 대표운동</SecLabel>
          <QuickWorkoutBlock partSets={draft.partSets} mainLift={draft.mainLift}
            onChangePartSets={(v)=>setDraft({ ...draft, partSets:v })}
            onChangeMainLift={(v)=>setDraft({ ...draft, mainLift:v })} schedule={schedule} />

          <SecLabel>세트 · 무게</SecLabel>
          {(routines.length>0 || draft.lifts.length>0) && (
            <div style={{ display:"flex", flexWrap:"wrap", gap:7, marginBottom:10, alignItems:"center" }}>
              {routines.map((r)=>(
                <span key={r.id} style={{ display:"inline-flex", alignItems:"center", gap:6, padding:"7px 8px 7px 12px", borderRadius:6,
                  border:`1px solid ${tint(C.accent,0.5)}`, background:tint(C.accent,0.1), fontSize:13, fontWeight:600 }}>
                  <span onClick={()=>loadRoutine(r)} style={{ cursor:"pointer", color:C.accent }}>▶ {r.name}</span>
                  <ConfirmX onConfirm={()=>removeRoutine(r.id)} label="루틴 삭제" />
                </span>
              ))}
              {draft.lifts.length>0 && (
                <button onClick={()=>setRoutineSaveOpen((v)=>!v)} style={{ ...chip(routineSaveOpen, C.accent), padding:"7px 12px" }}>
                  + 지금 구성을 루틴으로
                </button>
              )}
            </div>
          )}
          {routineSaveOpen && (
            <div style={{ display:"flex", gap:6, marginBottom:10 }}>
              <input value={routineName} onChange={(e)=>setRoutineName(e.target.value)} placeholder="루틴 이름 (예: 내 Push 루틴)" style={{...inp, flex:1, minWidth:0}} />
              <button onClick={saveRoutine} style={{ ...primary(C.accent), padding:"11px 14px" }}>저장</button>
            </div>
          )}
          <RestTimer />
          {draft.lifts.map((l)=>{ const last=lastLiftSummary(schedule,dateKey,l.name); const si=setInput[l.id]||{};
            const hist = liftHistoryPoints(schedule, l.name, dateKey);
            const prevMax = allTimeMaxW(schedule, l.name, dateKey);
            const isPR = prevMax>0 && l.sets.some((s)=>num(s.w)>prevMax);
            return (
              <div key={l.id} style={{ background:C.surface2, borderRadius:8, padding:"10px 12px", marginBottom:8 }}>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center" }}>
                  <span style={{ fontSize:14, fontWeight:700 }}>{l.name}{isPR && <b style={{ color:C.accent }}> 최고 기록</b>}</span>
                  <ConfirmX onConfirm={()=>rmExercise(l.id)} label="종목 삭제" />
                </div>
                {isPR && <div style={{ fontSize:12, color:C.amber, fontWeight:600, marginTop:2 }}>신기록! 이전 최고 {prevMax}kg 돌파</div>}
                {last && (
                  <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginTop:3 }}>
                    <span style={{ fontSize:12, color:C.muted }}>지난 기록 {last.date.slice(5).replace("-",".")} · {last.text}</span>
                    {hist.length>=2 && (
                      <span onClick={()=>setChartOpen((c)=>({ ...c, [l.id]:!c[l.id] }))} style={{ fontSize:11, color:C.accent, fontWeight:600, cursor:"pointer" }}>
                        {chartOpen[l.id]?"추이 닫기":"추이 보기"}
                      </span>
                    )}
                  </div>
                )}
                {chartOpen[l.id] && hist.length>=2 && <LineChart points={hist} color={C.accent} unit="kg" />}
                {l.sets.length>0 && (
                  <div style={{ display:"flex", flexWrap:"wrap", gap:6, marginTop:8 }}>
                    {l.sets.map((s,idx)=>{
                      const setPR = prevMax>0 && num(s.w)>prevMax;
                      return (
                        <span key={idx} onClick={()=>rmSet(l.id,idx)} style={{ fontSize:13, fontWeight:600, padding:"5px 9px", borderRadius:6,
                          background:setPR?tint(C.amber,0.2):tint(C.accent,0.16), color:setPR?C.amber:C.accent, cursor:"pointer" }}>
                          {setPR&&""}{s.w}kg × {s.r} ×</span>
                      );
                    })}
                  </div>
                )}
                <div style={{ display:"flex", gap:6, marginTop:8 }}>
                  <input value={si.w||""} onChange={(e)=>setSetInput((st)=>({ ...st, [l.id]:{ ...si, w:e.target.value } }))} placeholder="kg" inputMode="decimal" style={{...inp, flex:1, minWidth:0}} />
                  <input value={si.r||""} onChange={(e)=>setSetInput((st)=>({ ...st, [l.id]:{ ...si, r:e.target.value } }))} placeholder="회" inputMode="numeric" style={{...inp, flex:1, minWidth:0}} />
                  <button onClick={()=>addSet(l.id)} style={{ ...primary(C.accent), padding:"11px 14px" }}>세트</button>
                </div>
              </div>
            ); })}
          <div style={{ display:"flex", gap:6 }}>
            <input value={exName} onChange={(e)=>setExName(e.target.value)} placeholder="종목 추가 (예: 벤치프레스)" style={{...inp, flex:1, minWidth:0}} />
            <button onClick={addExercise} style={ghost}>추가</button>
          </div>

          <SecLabel>유산소</SecLabel>
          <div style={{ display:"flex", gap:7 }}>
            {Object.entries(CARDIO).map(([k,c])=>{ const on=draft.cardio?.type===k;
              return <button key={k} onClick={()=>setCardioType(k)} style={{...chip(on,c.color), flex:1, textAlign:"center"}}>{c.label}</button>; })}
          </div>
          {draft.cardio && (
            <div style={{ display:"flex", gap:10, marginTop:10 }}>
              <div style={{ flex:1 }}><div style={{ fontSize:12, color:C.muted, marginBottom:4 }}>시간(분)</div>
                <div style={{ display:"flex", alignItems:"center", gap:8, background:C.surface2, borderRadius:6, padding:"6px 8px" }}>
                  <button onClick={()=>setCardioField("min",Math.max(0,(draft.cardio.min||0)-5))} style={stepBtn}>–</button>
                  <span style={{ flex:1, textAlign:"center", fontWeight:700 }}>{draft.cardio.min}</span>
                  <button onClick={()=>setCardioField("min",(draft.cardio.min||0)+5)} style={stepBtn}>+</button>
                </div></div>
              <div style={{ flex:1 }}><div style={{ fontSize:12, color:C.muted, marginBottom:4 }}>소모 kcal</div>
                <input value={draft.cardio.kcal||""} onChange={(e)=>setCardioField("kcal",num(e.target.value))} inputMode="numeric" placeholder="예: 120" style={{...inp, width:"100%", boxSizing:"border-box", padding:"11px 10px"}} /></div>
            </div>
          )}

          <SecLabel>걸음수</SecLabel>
          <div style={{ display:"flex", gap:7, alignItems:"center" }}>
            <div style={{ flex:1, minWidth:0, display:"flex", alignItems:"center", background:C.surface2, borderRadius:6, padding:"0 12px" }}>
              <input value={draft.steps ? String(draft.steps) : ""} onChange={(e)=>setDraft((d)=>({ ...d, steps:Math.max(0,Math.min(100000,Math.round(num(e.target.value.replace(/[^0-9]/g,""))))) }))}
                inputMode="numeric" placeholder="0"
                style={{ flex:1, minWidth:0, background:"none", border:"none", outline:"none", color:C.text, fontSize:18, fontWeight:700, padding:"10px 0" }} />
              <span style={{ fontSize:13, color:C.muted, fontWeight:600 }}>보</span>
            </div>
            {num(draft.steps)>0 && <span style={{ fontSize:13, fontWeight:700, color:"#4FC27E", flexShrink:0 }}>≈{stepsToKcal(draft.steps, editorWeight)}kcal</span>}
          </div>

          <SecLabel at={spot("sleep")}>수면과 컨디션</SecLabel>
          <SleepBlock value={draft.sleep} onChange={(v)=>setDraft({ ...draft, sleep:v })} />
          <SecLabel>기분</SecLabel>
          <div style={{ display:"flex", gap:6 }}>
            {MOODS.map((m)=>(
              <button key={m.v} onClick={()=>setDraft({ ...draft, mood: draft.mood===m.v?null:m.v })} style={{
                flex:1, padding:"9px 0", borderRadius:6, cursor:"pointer",
                border:`1.5px solid ${draft.mood===m.v?m.color:"transparent"}`,
                background: draft.mood===m.v?tint(m.color,0.15):C.surface2,
                display:"flex", flexDirection:"column", alignItems:"center", gap:2 }}>
                <span style={{ fontSize:18, filter:draft.mood===m.v?"none":"grayscale(0.4)" }}>{m.emoji}</span>
                <span style={{ fontSize:10, color:draft.mood===m.v?m.color:C.muted, fontWeight:600 }}>{m.label}</span>
              </button>
            ))}
          </div>

          {habits.length>0 && (<>
            <SecLabel>습관</SecLabel>
            <div style={{ display:"flex", flexDirection:"column", gap:6 }}>
              {habits.map((h)=>{
                const done=!!(draft.habitLog||{})[h.id];
                return (
                  <div key={h.id} onClick={()=>setDraft({ ...draft, habitLog:{ ...(draft.habitLog||{}), [h.id]:!done } })}
                    style={{ display:"flex", alignItems:"center", gap:9, padding:"9px 11px", borderRadius:6, cursor:"pointer",
                    background:done?tint(C.good,0.13):C.surface2, border:`1.5px solid ${done?C.good:"transparent"}` }}>
                    <span style={{ fontSize:16 }}>{h.emoji}</span>
                    <span style={{ flex:1, fontSize:14, fontWeight:600, color:done?C.good:C.text }}>{h.name}</span>
                    <span style={{ fontSize:14, fontWeight:700, color:done?C.good:C.muted }}>{done?"✓":""}</span>
                  </div>
                );
              })}
            </div>
          </>)}

          <SecLabel at={spot("diary")}>한 줄 일기</SecLabel>
          <textarea value={draft.diary||""} onChange={(e)=>setDraft({...draft, diary:e.target.value})} rows={2}
            placeholder="이 날 하루는 어땠나요?" style={{...inp, width:"100%", boxSizing:"border-box", resize:"none", lineHeight:1.5, fontFamily:"inherit"}} />

          <SecLabel>메모</SecLabel>
          <input value={draft.note||""} onChange={(e)=>setDraft({...draft, note:e.target.value})} placeholder="예: 컨디션 좋음" style={{...inp, width:"100%", boxSizing:"border-box"}} />
          </>)}
          <div style={{ height:8 }} />
        </div>
        <div style={{ flexShrink:0, display:"flex", gap:8, padding:"12px 0 calc(14px + env(safe-area-inset-bottom))",
          borderTop:`1px solid ${C.line}`, background:C.surface }}>
          {foodOnly ? null : confirmClear ? (
            <button onClick={clearAll} style={{...ghost, color:C.danger, borderColor:tint(C.danger,0.5), whiteSpace:"nowrap"}}>정말 비울까요?</button>
          ) : (
            <button onClick={()=>setConfirmClear(true)} style={ghost}>비우기</button>
          )}
          <button onClick={save} style={{...primary(C.accent), flex:1}}>저장</button>
        </div>
      </div>
    </SheetLayer>
  );
}

// ================= 세트 휴식 타이머 =================

function RestTimer() {
  const [secs, setSecs] = useState(90);
  const [remaining, setRemaining] = useState(90);
  const [running, setRunning] = useState(false);
  const intervalRef = React.useRef(null);

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setRemaining((r) => {
          if (r <= 1) {
            clearInterval(intervalRef.current);
            setRunning(false);
            try { navigator.vibrate && navigator.vibrate(200); } catch (e) {}
            return 0;
          }
          return r - 1;
        });
      }, 1000);
    }
    return () => clearInterval(intervalRef.current);
  }, [running]);

  const start = (s) => { setSecs(s); setRemaining(s); setRunning(true); };
  const reset = () => { setRunning(false); clearInterval(intervalRef.current); setRemaining(secs); };
  const mm = Math.floor(remaining / 60), ss = String(remaining % 60).padStart(2, "0");
  const done = remaining === 0 && !running;

  return (
    <div style={{ background: C.surface2, borderRadius: 8, padding: "10px 12px", marginBottom: 10, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
      <div>
        <div style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>세트 휴식 타이머</div>
        <div style={{ fontSize: 24, fontWeight: 700, color: done ? C.good : C.text, marginTop: 2 }}>{mm}:{ss}</div>
      </div>
      <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
        {[60, 90, 120].map((s) => (
          <button key={s} onClick={() => start(s)} style={{ ...chip(running && secs === s, C.accent), padding: "7px 10px" }}>{s}s</button>
        ))}
        <button onClick={reset} style={stepBtn}>↺</button>
      </div>
    </div>
  );
}

// ================= 퀵 운동 기록 (부위별 세트수 + 대표운동) =================

const SecLabel = ({children, at}) => <div ref={at} style={{ fontSize:13, fontWeight:700, color:C.muted, margin:"18px 0 8px" }}>{children}</div>;

