// 통계 탭 화면 부품 — 항목 고르기, 큰 숫자와 막대, 몸 그림
import { useState, useEffect, useRef } from "react";
import { C, disp } from "../shared.jsx";
import { Icon } from "../icons.jsx";

const RING = 2 * Math.PI * 17;
const TONE = { good:C.good, warn:C.accent, bad:C.danger, none:C.steel };

// ================= 항목 고르기 =================
// 테두리 고리가 목표를 얼마나 채웠는지 보여준다. 노랑은 모자람, 초록은 채움, 빨강은 넘침(칼로리·당류)에만 쓴다.
export function MetricPicker({ metrics, sel, onSel }) {
  const box = useRef(null);
  const many = metrics.length > 7;
  useEffect(()=>{
    const el = box.current?.querySelector('[aria-pressed="true"]');
    if (many && el) box.current.scrollLeft = Math.max(0, el.offsetLeft - box.current.clientWidth/2 + el.clientWidth/2);
  }, [sel, many]);
  return (
    <div ref={box} style={{ display:"flex", marginTop:16, padding:"0 8px", overflowX: many?"auto":"visible", position:"relative" }}>
      {metrics.map((m)=>{
        const on = m.key===sel;
        return (
          <button key={m.key} onClick={()=>onSel(m.key)} aria-pressed={on} aria-label={`${m.name} ${m.v}${m.u}, ${m.gap}`} style={{ flex: many?"0 0 50px":"1 1 0", minWidth:0, display:"flex", flexDirection:"column", alignItems:"center", gap:6,
            padding:"8px 0 10px", border:"none", borderRadius:"8px 8px 0 0", background: on?C.surface:"none", color: on?C.text:C.muted, fontSize:12, fontWeight:600, whiteSpace:"nowrap", cursor:"pointer" }}>
            <span style={{ position:"relative", width:40, height:40, display:"grid", placeItems:"center" }}>
              <svg aria-hidden="true" width="40" height="40" viewBox="0 0 40 40" fill="none" strokeWidth="4" style={{ position:"absolute", inset:0 }}>
                <circle cx="20" cy="20" r="17" stroke={C.line} />
                {m.s!=="none" && m.pct>0 && <circle cx="20" cy="20" r="17" stroke={TONE[m.s]} strokeDasharray={`${(Math.min(1, m.pct)*RING).toFixed(1)} ${RING.toFixed(1)}`} transform="rotate(-90 20 20)" />}
              </svg>
              <Icon name={m.icon} size={18} stroke={2} />
            </span>
            {m.name}
          </button>
        );
      })}
    </div>
  );
}

// ================= 큰 숫자 + 막대 =================
const CH = 172;   // 막대 최대 높이
const stepBtn = { width:44, height:44, padding:0, border:"none", background:"none", color:C.text, fontSize:20, fontWeight:700, cursor:"pointer" };
export function MetricPanel({ m, many }) {
  const [pick, setPick] = useState(null);
  useEffect(()=>{ setPick(null); }, [m.key, many]);
  const max = Math.max(1, m.goalV||0, ...m.bars.map(b=>b.v));
  const top = max * 1.02;
  const picked = pick!=null ? m.bars[pick] : null;
  return (
    <section style={{ background:C.surface, padding:"18px 20px 20px" }}>
      <div style={{ fontSize:14, color:C.muted }}>{m.scope}</div>
      <div style={{ display:"flex", alignItems:"flex-end", justifyContent:"space-between", gap:12, marginTop:6 }}>
        <div style={{ ...disp, fontSize: /[가-힣]/.test(String(m.v)) ? "min(46px, 12vw)" : "min(64px, 17vw)", lineHeight:1, whiteSpace:"nowrap" }}>{m.v}<span style={{ fontSize:"0.44em" }}>{m.u}</span></div>
        <div style={{ textAlign:"right", fontSize:15, lineHeight:1.45, minWidth:0 }}>
          {m.goal && <div style={{ color:"#D5D9E0" }}>{m.goal}</div>}
          <b style={{ fontWeight:700, color: m.s==="none" ? C.muted : TONE[m.s] }}>{m.gap}</b>
        </div>
      </div>

      <div style={{ position:"relative", display:"flex", alignItems:"flex-end", gap: many?2:8, height:CH+4, marginTop:22 }}>
        {m.bars.map((b, i)=>{
          const h = b.v>0 ? Math.max(4, Math.round(b.v/top*CH)) : 3;
          const inside = h >= 28;
          return (
            <button key={b.dk} onClick={()=>setPick(pick===i?null:i)} aria-label={`${b.full} ${b.text||"기록 없음"}`} style={{ flex:"1 1 0", minWidth:0, height:"100%", padding:0, border:"none", background:"none", cursor:"pointer",
              display:"flex", flexDirection:"column", justifyContent:"flex-end", alignItems:"stretch", opacity: b.dim ? 0.45 : pick!=null && pick!==i ? 0.55 : 1 }}>
              {!many && b.label && !inside && <span style={{ fontSize:12, color:"#D5D9E0", textAlign:"center", marginBottom:4 }}>{b.label}</span>}
              <span className="grow-bar" style={{ height:h, boxSizing:"border-box", borderRadius: many?"2px 2px 0 0":"5px 5px 0 0", background: b.v>0?b.color:C.line, color:C.ink, overflow:"hidden",
                display:"flex", alignItems:"flex-end", justifyContent:"center", paddingBottom: inside?7:0, fontSize:"min(13px, 3.500vw)", fontWeight:700, whiteSpace:"nowrap" }}>{!many && inside ? b.label : ""}</span>
            </button>
          );
        })}
        {m.goalV>0 && <span aria-hidden="true" style={{ position:"absolute", left:0, right:0, bottom:Math.round(m.goalV/top*CH), borderTop:"2px dashed #FFFFFF", pointerEvents:"none" }} />}
      </div>
      <div aria-hidden="true" style={{ display:"flex", gap: many?2:8, marginTop:7, fontSize: many?12:14, color:"#D5D9E0" }}>
        {m.bars.map((b, i)=>(
          <span key={b.dk} style={{ flex:"1 1 0", minWidth:0, textAlign:"center", whiteSpace:"nowrap", color:b.today?C.text:undefined, fontWeight:b.today?700:400, overflow:"visible" }}>
            {many ? (i%7===1 ? <span style={{ display:"inline-block", marginLeft:-20, marginRight:-20 }}>{b.short}</span> : "") : b.day}
          </span>
        ))}
      </div>

      <div style={{ ...disp, fontSize:21, lineHeight:1.4, marginTop:18, wordBreak:"keep-all" }}>{picked ? `${picked.full} ${picked.text||"기록 없음"}` : m.tip}</div>
      {m.extra && m.extra.length>0 && (
        <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 18px", marginTop:10, fontSize:14, color:C.muted }}>
          {m.extra.map(([l, v])=><span key={l} style={{ whiteSpace:"nowrap" }}>{l} <b style={{ fontWeight:700, color:C.text }}>{v}</b></span>)}
        </div>
      )}
      {m.edit && (
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:16 }}>
          <span style={{ fontSize:15, color:"#D5D9E0" }}>{m.edit.label}</span>
          <div style={{ display:"flex", alignItems:"center", height:44, background:C.surface2, borderRadius:6 }}>
            <button onClick={()=>m.edit.set(m.edit.v-1)} disabled={m.edit.v<=m.edit.lo} aria-label={`${m.edit.label} 줄이기`} style={{ ...stepBtn, opacity: m.edit.v<=m.edit.lo?0.35:1 }}>−</button>
            <span aria-live="polite" style={{ minWidth:40, textAlign:"center", fontSize:17, fontWeight:700 }}>{m.edit.v}{m.edit.u}</span>
            <button onClick={()=>m.edit.set(m.edit.v+1)} disabled={m.edit.v>=m.edit.hi} aria-label={`${m.edit.label} 늘리기`} style={{ ...stepBtn, opacity: m.edit.v>=m.edit.hi?0.35:1 }}>+</button>
          </div>
        </div>
      )}
    </section>
  );
}

// ================= 몸 그림 =================
// 사람 모양을 네모 블록으로 단순하게 그린다. 어느 부위를 안 했는지가 한눈에 들어오는 게 목적.
const N = "#4C515B";
const LIMBS = [[67,35,16,12,3],[14,124,17,44,8],[119,124,17,44,8],[50,238,20,50,9],[80,238,20,50,9]];
const FRONT = {
  rest: [[52,143,46,17,6]],
  "어깨":[[22,50,24,28,11],[104,50,24,28,11]], "가슴":[[49,51,17,34,6],[84,51,17,34,6]], "가슴안쪽":[[68.5,51,13,34,5]], "이두":[[19,82,20,38,9],[111,82,20,38,9]],
  "복근":[[55,89,19,15,4],[76,89,19,15,4],[55,106,19,15,4],[76,106,19,15,4],[55,123,19,15,4],[76,123,19,15,4]], "하체":[[48,164,25,70,10],[77,164,25,70,10]],
};
const BACK = {
  rest: [[56,113,38,16,6]],
  "후면어깨":[[22,50,24,28,11],[104,50,24,28,11]], "등":[[49,51,25,58,8],[76,51,25,58,8]], "삼두":[[19,82,20,38,9],[111,82,20,38,9]],
  "둔근":[[49,133,25,29,10],[76,133,25,29,10]], "하체":[[48,166,25,68,10],[77,166,25,68,10]],
};
const MID = "#9A7D24";
export const partFill = (n, full) => n >= full ? C.accent : n > 0 ? MID : null;

function Figure({ shapes, label, sets, full, pick, onPick }) {
  const rect = (a, i, p) => <rect key={i} x={a[0]} y={a[1]} width={a[2]} height={a[3]} rx={a[4]} {...p} />;
  return (
    <svg role="img" aria-label={label} viewBox="0 0 150 290" style={{ width:"100%", maxWidth:170, height:"auto", display:"block", margin:"0 auto" }}>
      <g fill={N}><circle cx="75" cy="20" r="16" />{[...LIMBS, ...shapes.rest].map((a, i)=>rect(a, i))}</g>
      {Object.entries(shapes).filter(([k])=>k!=="rest").map(([k, list])=>{
        const f = partFill(sets[k]||0, full), on = pick===k;
        return (
          <g key={k} onClick={()=>onPick(k)} style={{ cursor:"pointer" }} fill={f||C.bg} strokeWidth="2" stroke={on?"#FFFFFF":f?"none":"#A9AFBA"} strokeDasharray={on||f?"none":"4 3"}>
            {list.map((a, i)=>rect(a, i))}
          </g>
        );
      })}
    </svg>
  );
}

export function BodyMap({ sets, full, pick, onPick, parts, missed, unit }) {
  const key = (style, text) => <span style={{ display:"flex", alignItems:"center", gap:6 }}><i style={{ width:14, height:14, borderRadius:3, boxSizing:"border-box", ...style }} />{text}</span>;
  const say = (shapes) => Object.keys(shapes).filter(k=>k!=="rest").map(k=>`${k} ${sets[k]||0}세트`).join(", ");
  return (<>
    <div style={{ display:"grid", gridTemplateColumns:"repeat(2, minmax(0, 1fr))", gap:12, marginTop:16 }}>
      <Figure shapes={FRONT} label={`앞모습: ${say(FRONT)}`} sets={sets} full={full} pick={pick} onPick={onPick} />
      <Figure shapes={BACK} label={`뒷모습: ${say(BACK)}`} sets={sets} full={full} pick={pick} onPick={onPick} />
    </div>
    <div style={{ display:"flex", justifyContent:"center", flexWrap:"wrap", gap:"6px 18px", fontSize:13, color:C.muted, marginTop:14 }}>
      {key({ border:"2px dashed #A9AFBA" }, "안 함")}
      {full>1 && key({ background:MID }, "조금")}
      {key({ background:C.accent }, full>1 ? `${unit} ${full}세트 넘음` : "했음")}
    </div>
    <div style={{ display:"grid", gridTemplateColumns:"repeat(5, minmax(0, 1fr))", gap:6, marginTop:16 }}>
      {parts.map((k)=>{
        const on = pick===k, n = sets[k]||0;
        return (
          <button key={k} onClick={()=>onPick(k)} aria-pressed={on} style={{ minHeight:44, padding:0, border:"none", borderRadius:6, cursor:"pointer", fontSize:"min(14px, 3.500vw)", fontWeight:600, whiteSpace:"nowrap",
            background: on?"#FFFFFF":C.surface, color: on?C.ink : missed.includes(k) ? "#FF9A5C" : n>0 ? C.text : C.muted }}>{k}</button>
        );
      })}
    </div>
  </>);
}
