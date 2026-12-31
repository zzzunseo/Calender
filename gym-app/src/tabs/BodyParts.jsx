// 몸 탭 화면 부품 — 원판으로 그린 몸무게, 지난번 비교, 변화 그래프, 측정 입력
import { useState, useEffect, useRef } from "react";
import { C, disp, num, rd1, inp, primary, todayKey } from "../shared.jsx";
import { InfoSheet } from "./ListSheet.jsx";

export const LEAN = "#6FB9F2", FAT = "#FF9A5C";
const EMPTY = "#434750";

// ================= 원판 하나 = 1kg =================
// slots: { c:색, solid:채운 비율(0~1), cut:빼거나 더할 부분인가 }
// 소수점은 원판을 아래에서부터 그만큼만 채워서 보여준다.
export function buildDiscs({ weight, fatKg, lbm, delta, showGoal }) {
  const slots = [];
  const put = (kg, c) => { const n = Math.ceil(kg - 0.049); for (let i=0; i<n; i++) slots.push({ c, solid: Math.min(1, rd1(kg-i)), cut:0 }); };
  if (lbm!=null) { put(lbm, LEAN); put(fatKg, FAT); } else put(weight, "#A9AFBA");
  if (delta < 0) {
    // 뺄 만큼을 뒤(지방)에서부터 점선으로 바꾼다
    let left = -delta;
    for (let i=slots.length-1; i>=0 && left>0.04; i--) {
      const take = Math.min(slots[i].solid, left);
      slots[i].solid = rd1(slots[i].solid - take); slots[i].cut = rd1(take); left = rd1(left - take);
    }
  } else if (delta > 0) {
    let left = delta;
    while (left > 0.04) { const t = Math.min(1, left); slots.push(showGoal ? { c:C.good, solid:rd1(t), cut:0 } : { c:C.good, solid:0, cut:rd1(t) }); left = rd1(left - t); }
  }
  return slots;
}

export function PlateGrid({ slots, showGoal, losing, label }) {
  return (
    <div role="img" aria-label={label} style={{ display:"grid", gridTemplateColumns:"repeat(12, minmax(0, 1fr))", gap:4 }}>
      {slots.map((d, i)=>{
        const gone = d.cut>0 && losing && showGoal;           // 목표 보기에서는 뺀 자리만 빈 점선으로
        const p = Math.round(d.solid*100);
        const rest = d.cut>0 ? (gone ? "transparent" : `${d.c}38`) : EMPTY;
        const bg = p>=100 ? d.c : `linear-gradient(to top, ${d.c} ${p}%, ${rest} ${p}%)`;
        return (
          <span key={i} style={{ aspectRatio:"1", boxSizing:"border-box", borderRadius:"50%", background:bg, backgroundOrigin:"border-box", border: d.cut>0 ? `2px dashed ${gone?"#6F7580":d.c}` : "none", display:"grid", placeItems:"center" }}>
            <span style={{ width:"25%", height:"25%", borderRadius:"50%", background: gone && p<50 ? "transparent" : d.cut>0 && p<50 ? d.c : C.bg }} />
          </span>
        );
      })}
    </div>
  );
}

// ================= 지난번과 비교 =================
export const NOISE = 0.5;   // 체성분계는 이 정도는 잴 때마다 흔들린다
export function CompareBars({ rows }) {
  const HALF = 80, scale = Math.max(0.8, ...rows.map(r=>Math.abs(r.v)));
  const px = (v) => Math.min(HALF, Math.abs(v)/scale*HALF);
  const band = px(NOISE);
  return (<>
    <div style={{ position:"relative", display:"grid", gridTemplateColumns:"84px 160px minmax(0, 1fr)", marginTop:12 }}>
      <span aria-hidden="true" style={{ position:"absolute", left:84+HALF-band, width:band*2, top:0, bottom:0, background:EMPTY, borderRadius:4 }} />
      <span aria-hidden="true" style={{ position:"absolute", left:84+HALF-1, width:2, top:0, bottom:0, background:"#FFFFFF" }} />
      {rows.map((r)=>[
        <span key={r.label+"l"} style={{ height:44, display:"flex", alignItems:"center", fontSize:15, fontWeight:600 }}>{r.label}</span>,
        <span key={r.label+"b"} style={{ position:"relative" }}>
          <span style={{ position:"absolute", top:11, height:22, width:px(r.v), left: r.v>0 ? HALF : HALF-px(r.v), background:r.color, borderRadius: r.v>0?"0 4px 4px 0":"4px 0 0 4px" }} />
        </span>,
        <span key={r.label+"v"} style={{ position:"relative", display:"flex", alignItems:"center", justifyContent:"flex-end", fontSize:16, fontWeight:700, whiteSpace:"nowrap" }}>{r.v>0?"+":""}{r.v}{r.unit}</span>,
      ])}
    </div>
    <div style={{ display:"flex", alignItems:"center", gap:8, fontSize:13, color:C.muted, marginTop:10 }}><i style={{ width:22, height:12, borderRadius:3, background:EMPTY }} />이 안이면 측정 오차일 수 있어요</div>
  </>);
}

// ================= 변화 그래프 =================
// 측정 간격이 들쭉날쭉해서 가로축을 실제 날짜 간격대로 그린다
const T = (k) => new Date(k+"T00:00:00").getTime();
export function BodyChart({ points, goal, unit }) {
  const [pick, setPick] = useState(null);
  useEffect(()=>{ setPick(null); }, [points.length, unit, goal]);
  const W = 352, H = 190, l = 16, r = 30, t = 30, b = 34;
  const vs = points.map(p=>p.v).concat(goal ? [goal] : []);
  let lo = Math.min(...vs), hi = Math.max(...vs); if (hi-lo < 1) { hi += 0.5; lo -= 0.5; }
  const t0 = T(points[0].date), t1 = T(points[points.length-1].date);
  const x = (k) => l + (T(k)-t0)/Math.max(1, t1-t0)*(W-l-r), y = (v) => t + (hi-v)/(hi-lo)*(H-t-b);
  const last = points.length-1, on = pick==null ? last : pick, P = points[on];
  // 달 이름은 겹치지 않게 네 개까지만
  const months = []; { const d = new Date(t0); d.setDate(1); d.setMonth(d.getMonth()+1); while (d.getTime() < t1) { months.push(new Date(d)); d.setMonth(d.getMonth()+1); } }
  const step = Math.max(1, Math.ceil(months.length/4));
  const key = (d) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-01`;
  const marks = months.filter((_, i)=>i%step===step-1).map(d=>({ x:x(key(d)), text:`${d.getMonth()+1}월` })).filter(m=>m.x>l+34 && m.x<W-r-26);
  const first = new Date(t0), px = x(P.date), py = y(P.v);
  // 숫자가 선에 겹치지 않게, 글자 폭 안을 지나는 선보다 위에 적는다
  const say = `${pick==null ? "" : `${+P.date.slice(5,7)}.${+P.date.slice(8)}  `}${P.v}${unit}`, half = pick==null ? 31 : 52;
  const right = px>W-half-20, tx = right ? W-6 : Math.max(l+half-8, px), x0 = right ? tx-half*2 : tx-half, x1 = right ? tx : tx+half;
  const lineY = (mx) => { for (let i=1; i<points.length; i++) { const a = x(points[i-1].date), c = x(points[i].date); if (mx>=a && mx<=c) return y(points[i-1].v) + (y(points[i].v)-y(points[i-1].v))*(c===a?0:(mx-a)/(c-a)); } return Infinity; };
  let ty = py; for (let mx=Math.max(l, x0); mx<=Math.min(x1, W-r); mx+=4) ty = Math.min(ty, lineY(mx));
  // 목표 글자는 선에서 더 먼 쪽 끝에 적는다
  const goalLeft = !goal || Math.abs(y(points[0].v)-y(goal)) >= Math.abs(y(points[last].v)-y(goal));
  const halo = { paintOrder:"stroke", stroke:C.bg, strokeWidth:4 };
  const near = (e) => {
    const box = e.currentTarget.getBoundingClientRect(), mx = (e.clientX-box.left)/box.width*W;
    let best = 0; points.forEach((p, i)=>{ if (Math.abs(x(p.date)-mx) < Math.abs(x(points[best].date)-mx)) best = i; });
    setPick(best===last ? null : best);
  };
  return (
    <svg role="img" aria-label={`${points[0].date} ${points[0].v}${unit}에서 ${points[last].date} ${points[last].v}${unit}까지`} viewBox={`0 0 ${W} ${H}`} onClick={near}
      style={{ display:"block", width:"100%", height:"auto", fontFamily:"Pretendard, sans-serif", cursor:"pointer" }}>
      {goal && <path d={`M${l} ${y(goal).toFixed(1)}H${W-r+14}`} stroke={C.good} strokeWidth="2" strokeDasharray="5 5" />}
      <polyline points={points.map(p=>`${x(p.date).toFixed(1)},${y(p.v).toFixed(1)}`).join(" ")} fill="none" stroke="#FFFFFF" strokeWidth="3.500" strokeLinejoin="round" strokeLinecap="round" />
      {points.map((p, i)=> i!==on && <circle key={p.date} cx={x(p.date)} cy={y(p.v)} r="3" fill={C.bg} stroke="#FFFFFF" strokeWidth="2" />)}
      <circle cx={px} cy={py} r="7" fill={C.accent} />
      <text x={tx} y={Math.max(16, ty-12)} fill={C.accent} fontSize="15" fontWeight="700" textAnchor={right?"end":"middle"} style={{ whiteSpace:"pre", ...halo }}>{say}</text>
      {on!==0 && x0>l+44 && <text x={x(points[0].date)+8} y={y(points[0].v)-10} fill="#FFFFFF" fontSize="14" fontWeight="700" style={halo}>{points[0].v}</text>}
      {goal && <text x={goalLeft?l:W-6} y={y(goal)-8} fill={C.good} fontSize="14" fontWeight="700" textAnchor={goalLeft?"start":"end"} style={halo}>목표 {goal}</text>}
      <text x={l} y={H-8} fill={C.muted} fontSize="13">{first.getMonth()+1}월</text>
      {marks.map(m=><text key={m.text+m.x} x={m.x} y={H-8} fill={C.muted} fontSize="13" textAnchor="middle">{m.text}</text>)}
      <text x={W-r+8} y={H-8} fill={C.muted} fontSize="13" textAnchor="end">지금</text>
    </svg>
  );
}

// ================= 측정 기록 =================
// 지난번 값에서 시작해 ±로 맞춘다. 체지방·골격근은 안 쟀으면 끌 수 있다 (옛 값이 새 기록으로 들어가면 안 되므로).
function useHold(fn) {
  const t = useRef(null), held = useRef(false), f = useRef(fn); f.current = fn;
  const stop = () => { clearTimeout(t.current); clearInterval(t.current); t.current = null; };
  useEffect(()=>stop, []);
  return {
    onClick: ()=>{ if (held.current) held.current = false; else f.current(); },   // 길게 눌렀다 뗄 때 한 번 더 움직이지 않게
    onPointerDown: ()=>{ stop(); held.current = false; t.current = setTimeout(()=>{ held.current = true; t.current = setInterval(()=>f.current(), 70); }, 450); },
    onPointerUp:stop, onPointerLeave:stop, onPointerCancel:stop, onContextMenu:(e)=>e.preventDefault(),
  };
}

function Stepper({ name, unit, value, prev, start, better, onChange, optional }) {
  const off = value===null;
  const v = num(value);
  const move = (d) => onChange((cur)=> String(rd1(Math.max(0, (num(cur) || start) + (num(cur) ? d : 0))).toFixed(1)));
  const down = useHold(()=>move(-0.1)), up = useHold(()=>move(0.1));
  const d = prev!=null && v ? rd1(v-prev) : null;
  const btn = { width:56, height:56, border:"none", borderRadius:8, background:C.line, color:C.text, fontSize:28, fontWeight:600, cursor:"pointer", padding:0, touchAction:"manipulation", userSelect:"none", WebkitUserSelect:"none" };
  if (off) return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", background:C.surface2, borderRadius:8, padding:"10px 14px", marginTop:8, minHeight:44 }}>
      <span style={{ fontSize:15, color:C.muted }}>{name}, 이번엔 안 쟀어요</span>
      <button onClick={()=>onChange(()=> prev!=null ? prev.toFixed(1) : "")} style={{ minHeight:44, padding:"0 12px", border:"none", background:"none", color:C.accent, fontSize:15, fontWeight:700, cursor:"pointer" }}>쟀어요</button>
    </div>
  );
  return (
    <div style={{ background:C.surface2, borderRadius:8, padding:"12px 12px 14px", marginTop:8 }}>
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", minHeight:28 }}>
        <span style={{ fontSize:15, color:"#D5D9E0" }}>{name}</span>
        {optional && <button onClick={()=>onChange(()=>null)} style={{ minHeight:32, padding:"0 4px", border:"none", background:"none", color:C.muted, fontSize:14, cursor:"pointer", textDecoration:"underline" }}>안 쟀어요</button>}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"56px minmax(0, 1fr) 56px", alignItems:"center" }}>
        <button aria-label={`${name} 0.1 줄이기`} {...down} style={btn}>−</button>
        <div style={{ textAlign:"center" }}>
          <label style={{ ...disp, display:"inline-flex", alignItems:"baseline", fontSize:42, lineHeight:1.1 }}>
            <input value={value} onChange={(e)=>onChange(()=>e.target.value.replace(/[^0-9.]/g, "").slice(0, 5))} onFocus={(e)=>e.target.select()} inputMode="decimal" placeholder="0.0" aria-label={`${name} ${unit}`}
              style={{ ...disp, width:`${Math.max(3, String(value).length)*0.52}em`, fieldSizing:"content", minWidth:"1.2em", padding:0, border:"none", background:"none", color:C.text, fontSize:"inherit", lineHeight:"inherit", textAlign:"right", outline:"none" }} />
            <span style={{ fontSize:20 }}>{unit}</span>
          </label>
          <div style={{ fontSize:14, fontWeight:700, minHeight:20, color: !d ? C.muted : better===0 ? "#D5D9E0" : d*better>0 ? C.good : FAT }}>{d==null ? "" : d===0 ? "지난번과 같음" : `지난번보다 ${d>0?"+":""}${d.toFixed(1)}`}</div>
        </div>
        <button aria-label={`${name} 0.1 늘리기`} {...up} style={btn}>+</button>
      </div>
    </div>
  );
}

export function MeasureSheet({ measurements, date:initDate, down, onSave, onClose }) {
  const [date, setDate] = useState(initDate || todayKey());
  const [other, setOther] = useState(!!initDate && initDate!==todayKey());
  const asc = [...measurements].sort((a, b)=>a.date.localeCompare(b.date));
  // 고칠 때는 그날 값, 새로 적을 때는 그 전 측정값에서 시작한다
  const fill = (dk) => {
    const same = asc.find(m=>m.date===dk), prev = asc.filter(m=>m.date<dk).pop() || null, from = same || prev;
    const s = (v) => num(v)>0 ? num(v).toFixed(1) : null;
    return { same, prev, w: s(from?.weight) || "", f: s(from?.fat), m: s(from?.muscle), note: same?.note || "" };
  };
  const [v, setV] = useState(()=>fill(initDate || todayKey()));
  const go = (dk) => { if (!dk) return; setDate(dk); setV(fill(dk)); };
  const set = (k) => (fn) => setV((p)=>({ ...p, [k]:fn(p[k]) }));
  const ok = num(v.w) > 0;
  const tab = (on) => ({ minHeight:44, padding:"0 18px", border:"none", borderRadius:8, fontSize:15, fontWeight: on?700:600, background: on?C.accent:C.surface2, color: on?C.ink:C.text, cursor:"pointer" });
  const save = () => onSave({ date, weight:num(v.w), fat: num(v.f)>0 ? num(v.f) : null, muscle: num(v.m)>0 ? num(v.m) : null, note:v.note.trim() }, v.same?.id);
  const P = v.prev;
  return (
    <InfoSheet title={v.same ? "측정 고치기" : "측정 기록하기"} onClose={onClose}>
      <div style={{ display:"flex", gap:8, marginTop:10, flexWrap:"wrap" }}>
        <button aria-pressed={!other} onClick={()=>{ setOther(false); go(todayKey()); }} style={tab(!other)}>오늘</button>
        {other
          ? <input type="date" aria-label="측정한 날" value={date} max={todayKey()} onChange={(e)=>go(e.target.value)} style={{ ...inp, flex:1, minWidth:0, minHeight:44, boxSizing:"border-box", fontSize:15, colorScheme:"dark", border:`2px solid ${C.accent}` }} />
          : <button onClick={()=>setOther(true)} style={tab(false)}>다른 날</button>}
      </div>
      <Stepper name="체중" unit="kg" value={v.w} prev={P ? num(P.weight) : null} start={70} better={down===null?0:down?-1:1} onChange={set("w")} />
      <Stepper name="체지방" unit="%" value={v.f} prev={P && num(P.fat)>0 ? num(P.fat) : null} start={20} better={-1} onChange={set("f")} optional />
      <Stepper name="골격근" unit="kg" value={v.m} prev={P && num(P.muscle)>0 ? num(P.muscle) : null} start={32} better={1} onChange={set("m")} optional />
      <input value={v.note} onChange={(e)=>{ const x = e.target.value; setV(p=>({ ...p, note:x })); }} placeholder="메모 (없어도 돼요)" style={{ ...inp, width:"100%", boxSizing:"border-box", marginTop:8, minHeight:46, fontSize:15 }} />
      <button onClick={save} disabled={!ok} style={{ ...primary("#FFFFFF"), width:"100%", minHeight:54, marginTop:12, fontSize:17, opacity:ok?1:0.4 }}>{v.same ? "고친 값 저장" : "저장"}</button>
    </InfoSheet>
  );
}
