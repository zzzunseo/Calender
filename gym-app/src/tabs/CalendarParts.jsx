// 캘린더 탭 화면 부품 — 머리줄, 항목 고르기, 날짜 칸, 고른 날 숫자, 목록에서 여는 창 안쪽
import { useState, useEffect, useRef } from "react";
import { C, disp, tint, num, show1, WEEKDAYS, PART_GROUPS, PARTS, partBreakdown, cardioInfo, cardioItems, burnedKcal, didWorkout, keyOf, todayKey, sheet, grip, SheetLayer, primary } from "../shared.jsx";

export const comma = (n) => Math.round(num(n)).toLocaleString("en-US");
export const RED_DAY = "#FF9C95", BLUE_DAY = "#A5C6FF", SOFT = "#D5D9E0";
// 달력 칸 색. 통계 탭과 같은 뜻(초록 맞음, 노랑 모자람, 빨강 넘침)이되, 넘친 날만 눈에 띄게 나머지는 어둡게 깐다
export const CELL = { met:"#2F6B4A", short:"#64562A", over:C.danger, plain:"#5A606B" };

const PART_SHORT = { "가슴안쪽":"안쪽", "후면어깨":"후면" };
export const shortPart = (p) => PART_SHORT[p] || p;
export const kcalOf = (e) => (e?.foods||[]).reduce((s,f)=>s+num(f.kcal),0);
export const dayKeyAt = (d) => keyOf(d.getFullYear(), d.getMonth(), d.getDate());
export const dateOf = (k) => new Date(k+"T00:00:00");
export const dayDiff = (a, b) => Math.round((dateOf(a)-dateOf(b))/86400000);   // a가 b보다 며칠 뒤인지
export const agoLabel = (k) => { const d = dayDiff(k, todayKey()); return d===0?"오늘":d===-1?"어제":d===1?"내일":d<0?`${-d}일 전`:`${d}일 뒤`; };
export const dayTitle = (k, withMonth) => `${withMonth?`${+k.slice(5,7)}월 `:""}${+k.slice(8)}일 ${WEEKDAYS[dateOf(k).getDay()]}요일`;

// 종류를 모르는 옛 기록은 "기타" 대신 "유산소"라고 부른다
const cardioName = (c) => { const i = cardioInfo(c.type); return i.label==="기타" ? "유산소" : i.label; };
// 두 가지를 한 날은 각각 몇 분인지까지: "천국의 계단 10분, 트레드밀 15분"
export const cardioNames = (c) => { const l = cardioItems(c).filter(x=>num(x.min)>0); return l.length===1 ? cardioName(l[0]) : l.map(x=>`${cardioInfo(x.type).label} ${num(x.min)}분`).join(", "); };

const TYPE_SHORT = { push:"밀기", pull:"당기기", legs:"하체", upper:"상체", lower:"하체", rest:"휴식" };
// 그날 운동을 한 단어로 (칸이 좁아 세 글자까지)
export const workName = (e) => {
  if (!e) return "";
  const top = partBreakdown(e.partSets).entries[0];
  if (top) return shortPart(top.part);
  if (e.type==="custom" && e.parts?.length) return shortPart(e.parts[0]);
  if (e.type && TYPE_SHORT[e.type]) return TYPE_SHORT[e.type];
  const name = e.mainLift?.name || (e.lifts||[]).find(l=>(l.sets||[]).length)?.name;
  return name ? name.trim().split(" ")[0].slice(0,3) : "운동";
};

const Arrow = ({ left, size=20, color=SOFT }) => <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.200"><path d={left?"M15 5l-7 7 7 7":"M9 5l7 7-7 7"} /></svg>;
const iconBtn = { width:40, height:44, padding:0, border:"none", background:"none", color:C.text, display:"grid", placeItems:"center", cursor:"pointer", flexShrink:0 };

// ================= 머리줄 =================
export function CalHead({ title, year, size=32, onTitle, titleLabel, onPrev, onNext, prevLabel, nextLabel, mode, setMode }) {
  const t = <span style={{ textAlign:"left", whiteSpace:"nowrap" }}>
    {year && <span style={{ display:"block", fontSize:12, fontWeight:600, color:C.muted, lineHeight:1.1 }}>{year}</span>}
    <span style={{ ...disp, display:"block", fontSize:year?26:size, lineHeight:1.15 }}>{title}</span></span>;
  return (
    <header style={{ display:"flex", alignItems:"center", padding:"18px 16px 0 20px" }}>
      {onTitle
        ? <button onClick={onTitle} aria-label={titleLabel} style={{ display:"flex", alignItems:"center", gap:6, minHeight:44, padding:0, border:"none", background:"none", color:C.text, cursor:"pointer" }}>{t}
            <svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={C.muted} strokeWidth="3"><path d="M5 9l7 7 7-7" /></svg></button>
        : <h1 style={{ margin:0, fontWeight:400, minHeight:44, display:"flex", alignItems:"center" }}>{t}</h1>}
      <button onClick={onPrev} aria-label={prevLabel} style={{ ...iconBtn, marginLeft:4 }}><Arrow left /></button>
      <button onClick={onNext} aria-label={nextLabel} style={iconBtn}><Arrow /></button>
      <div style={{ display:"flex", marginLeft:"auto", background:C.surface, borderRadius:8, flexShrink:0 }}>
        {[["log","기록"],["plan","계획"]].map(([k,l])=>{ const on = mode===k; return (
          <button key={k} onClick={()=>setMode(k)} aria-pressed={on} style={{ width:50, height:44, padding:0, border:"none", borderRadius:8, cursor:"pointer", fontSize:14, fontWeight:on?700:400,
            background:on?C.accent:"none", color:on?C.ink:C.muted }}>{l}</button>); })}
      </div>
    </header>
  );
}

// 달 고르기 창
export function MonthSheet({ view, setView, onClose }) {
  const [y, setY] = useState(view.y);
  const now = new Date();
  const go = (v) => { setView(v); onClose(); };
  return (
    <SheetLayer onClose={onClose}>
      <div role="dialog" aria-label="달 고르기" onClick={(e)=>e.stopPropagation()} style={{ ...sheet, minHeight:"auto", paddingBottom:"calc(18px + env(safe-area-inset-bottom))" }}>
        <div style={grip} />
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
          <button onClick={()=>setY(y-1)} aria-label="지난해" style={iconBtn}><Arrow left /></button>
          <span style={{ ...disp, fontSize:24 }}>{y}년</span>
          <button onClick={()=>setY(y+1)} aria-label="다음 해" style={iconBtn}><Arrow /></button>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:8 }}>
          {[...Array(12)].map((_,m)=>{ const on = view.y===y && view.m===m, cur = now.getFullYear()===y && now.getMonth()===m; return (
            <button key={m} onClick={()=>go({ y, m })} aria-pressed={on} style={{ height:48, border:"none", borderRadius:8, cursor:"pointer", fontSize:16, fontWeight:on||cur?700:600,
              background:on?C.accent:C.surface2, color:on?C.ink:cur?C.accent:C.text }}>{m+1}월</button>); })}
        </div>
        <button onClick={()=>go({ y:now.getFullYear(), m:now.getMonth() })} style={{ ...primary("#FFFFFF"), width:"100%", height:50, marginTop:14, borderRadius:8, fontSize:16, color:C.ink }}>이번 달로 가기</button>
      </div>
    </SheetLayer>
  );
}

// ================= 항목 고르기 + 날짜 칸 =================
export function MetricTabs({ items, sel, onSel }) {
  return (
    <div style={{ display:"grid", gridTemplateColumns:`repeat(${items.length}, minmax(0, 1fr))`, padding:"18px 12px 0" }}>
      {items.map(({ key, v, name })=>{ const on = key===sel; return (
        <button key={key} onClick={()=>onSel(key)} aria-pressed={on} aria-label={`${name} ${v}`} style={{ height:70, padding:0, border:"none", borderRadius:"8px 8px 0 0", cursor:"pointer", background:on?C.surface:"none", color:on?C.text:C.muted,
          display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:5 }}>
          <span style={{ ...disp, fontSize:"min(23px, 6.400vw)", lineHeight:1, whiteSpace:"nowrap" }}>{v}</span>
          <span style={{ fontSize:14, fontWeight:600 }}>{name}</span>
        </button>); })}
    </div>
  );
}

// cells: { k, n, t, bg, ink, say } — k가 없으면 빈 칸
export function DayGrid({ cells, sel, onPick, legend }) {
  const today = todayKey();
  const cols = { display:"grid", gridTemplateColumns:"repeat(7, minmax(0, 1fr))", gap:4 };
  return (
    <section style={{ background:C.surface, padding:"16px 12px" }}>
      <div aria-hidden="true" style={{ ...cols, paddingBottom:8, fontSize:13, textAlign:"center", color:C.muted }}>
        {WEEKDAYS.map((w,i)=><span key={w} style={{ color:i===0?RED_DAY:i===6?BLUE_DAY:undefined }}>{w}</span>)}
      </div>
      <div style={cols}>
        {cells.map((c,i)=> !c ? <span key={i} /> : (
          <button key={c.k} onClick={()=>onPick(c.k)} aria-pressed={c.k===sel} aria-label={c.say} style={{ height:52, minWidth:0, padding:0, border:"none", borderRadius:8, cursor:"pointer", overflow:"hidden",
            background:c.bg||"none", color:c.ink, boxShadow: c.k===sel ? `inset 0 0 0 2.500px #FFFFFF, inset 0 0 0 4px ${C.ink}` : c.k===today ? `inset 0 0 0 2px ${C.accent}` : "none",
            display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:3 }}>
            <span style={{ fontSize:16, lineHeight:1.1, fontWeight:600 }}>{c.n}</span>
            {c.t && <span style={{ fontSize:"min(12px, 3.300vw)", lineHeight:1.1, fontWeight:700, whiteSpace:"nowrap", textDecoration:c.off?"line-through":"none" }}>{c.t}</span>}
          </button>
        ))}
      </div>
      {legend?.length>0 && (
        <div style={{ display:"flex", justifyContent:"center", gap:18, paddingTop:14, fontSize:13, color:SOFT }}>
          {legend.map(([c,t])=><span key={t} style={{ display:"flex", alignItems:"center", gap:6 }}><i style={{ width:14, height:14, borderRadius:3, background:c }} />{t}</span>)}
        </div>
      )}
    </section>
  );
}

// ================= 고른 날 =================
export function DayHead({ title, sub, tag }) {
  return (
    <div style={{ display:"flex", alignItems:"baseline", flexWrap:"wrap", gap:"2px 10px" }}>
      <h2 style={{ ...disp, margin:0, fontSize:28, lineHeight:1.2 }}>{title}</h2>
      {sub && <span style={{ fontSize:15, color:C.muted }}>{sub}</span>}
      {tag && <span style={{ fontSize:15, color:C.accent }}>{tag}</span>}
    </div>
  );
}

export function Figs({ items }) {
  return (
    <div style={{ display:"grid", gridTemplateColumns:"repeat(2, minmax(0, 1fr))", gap:"18px 12px", marginTop:18 }}>
      {items.map((f)=>(
        <div key={f.key} style={{ minWidth:0 }}>
          <div style={{ ...disp, fontSize:26, lineHeight:1.1, whiteSpace:"nowrap" }}>{f.v}<span style={{ fontSize:17 }}>{f.u}</span></div>
          <div style={{ marginTop:5, fontSize:14, lineHeight:1.35, color:f.c||C.muted }}>{f.l}</div>
        </div>
      ))}
    </div>
  );
}

export const bigWhite = { height:50, border:"none", borderRadius:8, background:"#FFFFFF", color:C.ink, fontSize:16, fontWeight:700, cursor:"pointer" };
export const bigGray = { height:50, border:"none", borderRadius:8, background:C.surface2, color:C.text, fontSize:16, fontWeight:600, cursor:"pointer" };

// ================= 창 안쪽: 한 주 자세히 =================
export function WeekHead({ start, onMove, onToday, thisWeek }) {
  const end = new Date(start); end.setDate(start.getDate()+6);
  const f = (d)=>`${d.getMonth()+1}.${d.getDate()}`;
  return (
    <div style={{ display:"flex", alignItems:"center", margin:"6px 0 12px" }}>
      <span style={{ fontSize:18, fontWeight:700, flex:1 }}>{f(start)} ~ {f(end)}</span>
      {!thisWeek && <button onClick={onToday} style={{ height:44, padding:"0 12px", border:"none", background:"none", color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>이번 주</button>}
      <button onClick={()=>onMove(-1)} aria-label="지난주" style={iconBtn}><Arrow left /></button>
      <button onClick={()=>onMove(1)} aria-label="다음 주" style={iconBtn}><Arrow /></button>
    </div>
  );
}
export const sundayOf = (d) => { const s = new Date(d); s.setHours(0,0,0,0); s.setDate(s.getDate()-s.getDay()); return s; };
export const weekKeys = (sun) => [...Array(7)].map((_,i)=>{ const d = new Date(sun); d.setDate(sun.getDate()+i); return dayKeyAt(d); });

export function WeekLog({ schedule, studyMin, weight, onOpen }) {
  const [sun, setSun] = useState(()=>sundayOf(new Date()));
  const keys = weekKeys(sun), today = todayKey();
  const total = keys.reduce((s,k)=>s+partBreakdown(schedule[k]?.partSets).total,0);
  const days = keys.filter(k=>k<=today && didWorkout(schedule[k])).length;
  const groups = PART_GROUPS.map(g=>({ ...g, sets:keys.reduce((s,k)=>s+g.parts.reduce((a,p)=>a+num(schedule[k]?.partSets?.[p]),0),0) })).filter(g=>g.sets>0);
  return (
    <div>
      <WeekHead start={sun} thisWeek={keys.includes(today)} onToday={()=>setSun(sundayOf(new Date()))} onMove={(n)=>{ const d = new Date(sun); d.setDate(sun.getDate()+n*7); setSun(d); }} />
      {total>0 && (
        <div style={{ paddingBottom:16 }}>
          <div style={{ ...disp, fontSize:24, lineHeight:1.2 }}>{total}세트, 운동 {days}일</div>
          <div aria-hidden="true" style={{ display:"flex", gap:3, height:12, marginTop:12 }}>{groups.map(g=><span key={g.key} style={{ flex:g.sets, borderRadius:3, background:g.color }} />)}</div>
          <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 16px", marginTop:10, fontSize:14, color:SOFT }}>
            {groups.map(g=><span key={g.key} style={{ display:"flex", alignItems:"center", gap:6 }}><i style={{ width:12, height:12, borderRadius:3, background:g.color }} />{g.key} {g.sets}</span>)}
          </div>
        </div>
      )}
      {keys.map((k,i)=>{
        const e = schedule[k], bd = partBreakdown(e?.partSets), eat = kcalOf(e), burn = burnedKcal(e, weight), m = e?.mainLift;
        const head = bd.total ? bd.entries.map(x=>`${shortPart(x.part)} ${x.sets}`).join(", ") : didWorkout(e) ? workName(e) : e?.type==="rest" ? "휴식" : "";
        const sub = [m?.name && `${m.name}${m.w?` ${m.w}kg`:""}${m.r?` ${m.r}회`:""}`, eat>0 && `${comma(eat)}kcal`, num(e?.water)>0 && `물 ${show1(e.water)}잔`, ...cardioItems(e?.cardio).map(c=>num(c.min)>0 && `${cardioName(c)} ${num(c.min)}분`), burn>0 && `태움 ${comma(burn)}kcal`, studyMin(k)>0 && `공부 ${studyMin(k)}분`].filter(Boolean);
        return (
          <button key={k} onClick={()=>onOpen(k)} style={{ display:"flex", gap:14, width:"100%", minHeight:62, padding:"12px 0", border:"none", borderTop:`1px solid ${C.line}`, background:"none", color:C.text, textAlign:"left", cursor:"pointer", alignItems:"center" }}>
            <span style={{ width:34, flexShrink:0, textAlign:"center" }}>
              <span style={{ display:"block", fontSize:13, color:i===0?RED_DAY:i===6?BLUE_DAY:C.muted }}>{WEEKDAYS[i]}</span>
              <span style={{ ...disp, display:"block", fontSize:20, lineHeight:1.2, color:k===today?C.accent:C.text }}>{+k.slice(8)}</span>
            </span>
            <span style={{ flex:1, minWidth:0 }}>
              {head && <span style={{ display:"block", fontSize:16, fontWeight:600, lineHeight:1.4 }}>{head}</span>}
              {sub.length>0 && <span style={{ display:"flex", flexWrap:"wrap", gap:"2px 12px", fontSize:14, lineHeight:1.45, color:SOFT }}>{sub.map(s=><span key={s}>{s}</span>)}</span>}
              {!head && !sub.length && <span style={{ fontSize:15, color:C.muted }}>기록 없음</span>}
            </span>
            {bd.total>0 && <span style={{ ...disp, fontSize:18, flexShrink:0 }}>{bd.total}<span style={{ fontSize:13 }}>세트</span></span>}
          </button>
        );
      })}
    </div>
  );
}

// ================= 창 안쪽: 부위별 마지막 운동 =================
export const partLast = (schedule) => {
  const map = {};
  for (const [k, e] of Object.entries(schedule||{})) for (const [p, v] of Object.entries(e?.partSets||{})) if (num(v)>0 && (!map[p] || k>map[p])) map[p] = k;
  const t = todayKey();
  return PARTS.map(p=>({ part:p, days: map[p] ? Math.max(0, dayDiff(t, map[p])) : null, color:PART_GROUPS.find(g=>g.parts.includes(p))?.color || C.steel }));
};
export function PartLast({ schedule }) {
  const all = partLast(schedule), done = all.filter(r=>r.days!=null).sort((a,b)=>b.days-a.days), never = all.filter(r=>r.days==null);
  const max = Math.max(7, ...done.map(r=>r.days));
  if (!done.length) return <p style={{ fontSize:16, lineHeight:1.6, color:SOFT }}>부위별 세트를 적으면 며칠 쉬었는지 나와요.</p>;
  return (
    <div style={{ paddingTop:6 }}>
      {done.map(r=>(
        <div key={r.part} style={{ display:"flex", alignItems:"center", gap:12, height:44 }}>
          <span style={{ width:44, flexShrink:0, fontSize:16, fontWeight:600 }}>{shortPart(r.part)}</span>
          <span aria-hidden="true" style={{ flex:1, height:12, borderRadius:3, background:C.surface2, overflow:"hidden" }}><span style={{ display:"block", width:`${Math.max(3, r.days/max*100)}%`, height:"100%", borderRadius:3, background:r.days>=7?C.danger:r.days>=4?C.accent:C.good }} /></span>
          <span style={{ width:64, flexShrink:0, textAlign:"right", fontSize:15, fontWeight:600 }}>{r.days===0?"오늘":r.days===1?"어제":`${r.days}일 전`}</span>
        </div>
      ))}
      <p style={{ margin:"12px 0 0", fontSize:14, lineHeight:1.6, color:C.muted }}>일주일 넘게 쉰 부위는 빨간색이에요.{never.length>0 && ` 아직 안 한 부위는 ${never.map(r=>shortPart(r.part)).join(", ")}예요.`}</p>
    </div>
  );
}

// ================= 창 안쪽: 최근 6개월 =================
const WEEKS = 26, BOX = 15, GAP = 3;
export const halfYear = (schedule) => {
  const last = sundayOf(new Date()), cols = [];
  for (let w=WEEKS-1; w>=0; w--) { const s = new Date(last); s.setDate(last.getDate()-w*7); cols.push(weekKeys(s)); }
  const t = todayKey(), past = cols.flat().filter(k=>k<=t);
  const worked = past.filter(k=>didWorkout(schedule[k])).length;
  return { cols, past, worked, perWeek: past.length ? worked/past.length*7 : 0, sets: past.reduce((s,k)=>s+partBreakdown(schedule[k]?.partSets).total,0) };
};
export function HalfYear({ schedule, onOpen }) {
  const { cols, past, worked, perWeek, sets } = halfYear(schedule);
  const box = useRef(null), today = todayKey();
  useEffect(()=>{ if (box.current) box.current.scrollLeft = box.current.scrollWidth; }, []);   // 최근 주가 바로 보이게
  const setsOf = (k)=>partBreakdown(schedule[k]?.partSets).total;
  const max = Math.max(1, ...past.map(setsOf));
  const shade = (k)=>{ const v = setsOf(k); return !v ? (didWorkout(schedule[k]) ? tint(C.accent, 0.4) : C.surface2) : tint(C.accent, 0.4+0.6*Math.min(1, v/max)); };
  const month = (w)=>{ const f = cols[w].find(k=>+k.slice(8)<=7 && k<=today); return f && (w===0 || !cols[w-1].some(k=>k.slice(0,7)===f.slice(0,7) && +k.slice(8)<=7)) ? `${+f.slice(5,7)}월` : ""; };
  return (
    <div style={{ paddingTop:4 }}>
      <div style={{ ...disp, fontSize:24, lineHeight:1.25 }}>일주일에 {show1(perWeek)}번 했어요</div>
      <div style={{ marginTop:4, fontSize:15, color:C.muted }}>모두 {worked}번, {comma(sets)}세트</div>
      <div ref={box} style={{ overflowX:"auto", margin:"18px -18px 0", padding:"0 18px 6px" }}>
        <div style={{ width:WEEKS*(BOX+GAP)-GAP }}>
          <div aria-hidden="true" style={{ display:"flex", gap:GAP, height:20, fontSize:12, color:C.muted }}>{cols.map((_,w)=><span key={w} style={{ width:BOX, flexShrink:0, whiteSpace:"nowrap" }}>{month(w)}</span>)}</div>
          <div style={{ display:"flex", gap:GAP }}>
            {cols.map((col,w)=>(
              <div key={w} style={{ display:"flex", flexDirection:"column", gap:GAP }}>
                {col.map(k=> k>today ? <span key={k} style={{ width:BOX, height:BOX }} /> : (
                  <button key={k} onClick={()=>onOpen(k)} aria-label={`${+k.slice(5,7)}월 ${+k.slice(8)}일 ${setsOf(k)}세트`} style={{ width:BOX, height:BOX, padding:0, border:"none", borderRadius:3, cursor:"pointer", background:shade(k), boxShadow:k===today?"inset 0 0 0 2px #FFFFFF":"none" }} />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p style={{ margin:"12px 0 0", fontSize:14, lineHeight:1.6, color:C.muted }}>한 칸이 하루예요. 밝을수록 세트를 많이 한 날이에요.</p>
    </div>
  );
}

// ================= 계획: 할 일 한 줄 =================
export function PlanRow({ plan, color, time, onToggle, onOpen }) {
  const done = !!plan.done;
  return (
    <div style={{ display:"flex", alignItems:"center", minHeight:52 }}>
      <button onClick={onToggle} aria-pressed={done} aria-label={`${plan.title} ${done?"완료 취소":"완료"}`} style={{ width:44, height:52, marginLeft:-9, padding:0, border:"none", background:"none", cursor:"pointer", display:"grid", placeItems:"center", flexShrink:0 }}>
        <span style={{ width:26, height:26, boxSizing:"border-box", borderRadius:6, border:`2px solid ${color}`, background:done?color:"none", color:C.ink, display:"grid", placeItems:"center" }}>
          {done && <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.600"><path d="M5 12.500l5 5L19 7" /></svg>}
        </span>
      </button>
      <button onClick={onOpen} aria-label={`${plan.title} 고치기`} style={{ flex:1, minWidth:0, minHeight:52, padding:"6px 0 6px 5px", border:"none", background:"none", color:C.text, textAlign:"left", cursor:"pointer", display:"flex", alignItems:"center", gap:12 }}>
        <span style={{ flex:1, minWidth:0 }}>
          <span style={{ display:"block", fontSize:17, fontWeight:600, lineHeight:1.35, overflowWrap:"anywhere", color:done?C.muted:C.text, textDecoration:done?"line-through":"none" }}>{plan.title}</span>
          {plan.note && <span style={{ display:"block", marginTop:2, fontSize:14, lineHeight:1.4, color:C.muted, overflowWrap:"anywhere" }}>{plan.note}</span>}
        </span>
        {time && <span style={{ flexShrink:0, fontSize:15, color:C.muted }}>{time}</span>}
      </button>
    </div>
  );
}
