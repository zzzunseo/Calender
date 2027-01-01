// 먹은 양 고르기 창 — 음식을 누르면 열린다.
// 위에는 지금 고른 양의 영양성분, 가운데는 부위·국물·밥 양·인분·g, 아래에는 먹고 나면 얼마가 남는지와 넣기 버튼.
import { useState } from "react";
import { C, disp, uid, num, SheetLayer, ConfirmX, sheet, grip } from "../shared.jsx";
import { Icon } from "../icons.jsx";
import { CHICKEN_PARTS, isChicken, DRAIN_OPTIONS, canDrain, drainFraction, PORTION_OPTIONS, canPortion, BROTH_OPTIONS, canSplit, splitCfg, portionHint, displayCat } from "../foodDB.js";
import { modGroups } from "../foodMods.js";
import { pickResult, toFood, optionText, amountText, unpackSel, startPick, countWord, servingText, isGram, unitOf } from "../foodPick.js";
import { DBFoodEdit } from "./FoodForms.jsx";

export const comma = (n) => Math.round(num(n)).toLocaleString("ko-KR");
const RED = "#FF9C95";

// 하루 목표에서 이미 먹은 만큼(회색)과 이번에 더할 만큼(노랑)
export function DayBar({ label, had, add = 0, goal, met }) {
  const room = Math.max(0, goal - had), over = !met && add > room;
  const a = Math.min(100, had / goal * 100), b = Math.min(100 - a, Math.min(add, over ? goal : room) / goal * 100);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:10, marginTop:8 }}>
      <span style={{ width:46, flexShrink:0, fontSize:14, color:C.muted }}>{label}</span>
      <div style={{ flex:1, display:"flex", height:20, borderRadius:4, overflow:"hidden", background:C.surface2 }}>
        <span style={{ width:`${a}%`, background: !met && had > goal ? "#FF7B72" : met && had >= goal ? C.good : C.steel }} />
        <span style={{ width:`${b}%`, background: over ? "#FF7B72" : met && had + add >= goal ? C.good : C.accent, transition:"width .2s" }} />
      </div>
    </div>
  );
}

const Opts = ({ label, hint, children }) => (
  <div style={{ marginTop:18 }}>
    <div style={{ fontSize:15, fontWeight:600, marginBottom:8 }}>{label}{hint && <span style={{ fontWeight:400, fontSize:14, color:C.muted, marginLeft:8 }}>{hint}</span>}</div>
    <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>{children}</div>
  </div>
);
const Opt = ({ on, children, ...r }) => (
  <button aria-pressed={on} {...r} style={{ flex:"1 1 auto", minHeight:44, padding:"0 10px", border:"none", borderRadius:8, cursor:"pointer", whiteSpace:"nowrap",
    fontSize:15, fontWeight:on?700:600, background:on?C.accent:C.surface2, color:on?C.ink:C.text }}>{children}</button>
);

export function Stepper({ name, value, unit, onType, onStep, onDone }) {
  const btn = { width:46, height:52, border:"none", background:"none", color:C.text, fontSize:24, fontWeight:700, cursor:"pointer", flexShrink:0, padding:0 };
  return (
    <div style={{ flex:1, minWidth:0, display:"flex", alignItems:"center", background:C.surface2, borderRadius:8 }}>
      <button aria-label={`${name} 줄이기`} onClick={()=>onStep(-1)} style={btn}>−</button>
      <label style={{ flex:1, minWidth:0, display:"flex", alignItems:"baseline", justifyContent:"center", cursor:"text" }}>
        <input aria-label={name} value={value} inputMode="decimal" onFocus={(e)=>e.target.select()} onChange={(e)=>onType(e.target.value.replace(/[^0-9.]/g,""))} onBlur={onDone} onKeyDown={(e)=>{ if (e.key==="Enter") e.target.blur(); }}
          size={Math.max(1, String(value).length)} style={{ ...disp, width:`${Math.max(1, String(value).length) * 0.64 + 0.2}em`, minWidth:0, padding:0, border:"none", outline:"none", background:"none", color:C.text, fontSize:22, textAlign:"right" }} />
        <span style={{ fontSize:14, color:C.muted, marginLeft:3, whiteSpace:"nowrap" }}>{unit}</span>
      </label>
      <button aria-label={`${name} 늘리기`} onClick={()=>onStep(1)} style={btn}>+</button>
    </div>
  );
}

// replace: 이미 기록한 음식의 양을 바꾸는 중 (오늘 탭·캘린더). 양과 상관없는 별표·영양성분 고치기는 뺀다
export function PickSheet({ replace, start, last, eaten, kcalGoal, proteinGoal, dayLabel, isFav, onStar, onAdd, onEdit, onDelete, onBase, onGuide, onClose }) {
  const [e, setE] = useState(start.e);
  const [p, setP] = useState(start.p);
  const [edit, setEdit] = useState(false);
  const set = (patch) => setP((x)=>({ ...x, ...patch }));
  const r = pickResult(e, p), word = countWord(e), u = e.plain ? e.plainUnit || "g" : unitOf(e), gramFood = isGram(e);
  const cfg = canSplit(e) && !e.plain ? splitCfg(e) : null;
  const all = e.plain ? [] : modGroups(e), groups = all.filter(g=>g.id!=="ate"), ate = !gramFood && all.find(g=>g.id==="ate");   // 무게로 넣는 음식은 먹은 만큼 g을 적으면 된다
  const round2 = (v)=> Math.round(v*100)/100;
  const shownN = String(p.g).trim() !== "" ? String(round2(r.m)) : p.n;
  const shownG = String(p.g).trim() !== "" ? p.g : r.per ? String(r.grams) : "";
  const stepN = (d)=>{ const c = round2(r.m), s = d>0 ? (c<1?0.25:0.5) : (c<=1?0.25:0.5); set({ g:"", n:String(Math.max(0.25, round2(c + d*s))) }); };
  const stepG = (d)=>{ const c = r.grams, s = r.per<=60 ? 5 : 10; set({ g:String(Math.max(s, (d>0 ? Math.floor(c/s) : Math.ceil(c/s))*s + d*s)) }); };
  const typeN = (v)=> set({ g:"", n:v }), typeG = (v)=> set({ g:v, ...(v==="" ? { n:"0" } : {}) });
  const lastP = last && !e.plain && last.sel.k===e.key ? unpackSel(e, last.sel) : null;
  const lastText = lastP ? [optionText(e, lastP).trim().replace(/^\(|\)$/g,"").replace(/\) \(/g,", "), amountText(e, lastP) || (gramFood ? "" : `1${word}`)].filter(Boolean).join(", ") : "";
  const isLast = lastP && toFood(e, lastP).name === toFood(e, p).name;
  const hint = !e.plain && r.grams>0 ? portionHint(r.grams, u==="ml" && displayCat(e)!=="카페" ? "음료" : displayCat(e), e) : null;
  const left = kcalGoal!=null ? Math.round(kcalGoal - eaten.kcal - r.kcal) : null;
  const needP = proteinGoal ? Math.round((proteinGoal - eaten.protein - r.protein)*10)/10 : null;
  const empty = !(r.m>0);
  const counts = gramFood ? [50,100,150,200,300] : [0.5,1,1.5,2,3];

  return (
    <SheetLayer onClose={onClose}>
      <div role="dialog" aria-label={`${e.key} 양 고르기`} onClick={(ev)=>ev.stopPropagation()} style={{ ...sheet, minHeight:"auto", maxHeight:"94dvh" }}>
        <div style={{ flexShrink:0 }}>
          <div style={{ ...grip, marginBottom:8 }} />
          <div style={{ display:"flex", alignItems:"flex-start" }}>
            <div style={{ flex:1, minWidth:0, paddingTop:6 }}>
              <div style={{ ...disp, fontSize:24, lineHeight:1.25, wordBreak:"keep-all", overflowWrap:"anywhere" }}>{e.key}</div>
              <div style={{ fontSize:14, color:C.muted, marginTop:3 }}>{servingText(e)}</div>
            </div>
            {!replace && <button onClick={()=>onStar(e)} aria-label={isFav(e.key)?"별표 빼기":"별표 달기"} aria-pressed={isFav(e.key)} style={{ width:44, height:44, border:"none", background:"none", cursor:"pointer", padding:0, display:"grid", placeItems:"center" }}>
              <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill={isFav(e.key)?C.accent:"none"} stroke={C.accent} strokeWidth="1.800"><path d="M12 4l2.400 5 5.500.7-4 3.800 1 5.500-4.900-2.700L7.100 19l1-5.500-4-3.800 5.500-.7z" /></svg>
            </button>}
            <button onClick={onClose} aria-label="닫기" style={{ width:44, height:44, marginRight:-10, border:"none", background:"none", color:C.muted, fontSize:22, cursor:"pointer" }}>×</button>
          </div>
          {!edit && (
            <div style={{ display:"flex", alignItems:"flex-end", gap:14, padding:"8px 0 14px", borderBottom:`1px solid ${C.line}` }}>
              <div style={{ ...disp, fontSize:38, lineHeight:1, whiteSpace:"nowrap" }}>{comma(r.kcal)}<span style={{ fontSize:18 }}>kcal</span></div>
              <div style={{ flex:1, display:"flex", justifyContent:"flex-end", gap:12 }}>
                {[["단백질", r.protein],["탄수", r.carbs],["당", r.sugar],["지방", r.fat]].map(([l,v])=>(
                  <div key={l} style={{ textAlign:"right" }}><div style={{ ...disp, fontSize:17, lineHeight:1.1, whiteSpace:"nowrap", color:l==="단백질"?C.accent:C.text }}>{v}g</div><div style={{ fontSize:13, color:C.muted, marginTop:3 }}>{l}</div></div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div style={{ overflowY:"auto", flex:"1 1 auto", minHeight:0, overscrollBehavior:"contain", paddingBottom:18 }}>
          {edit ? <DBFoodEdit entry={e} onCancel={()=>setEdit(false)} onSave={(patch)=>{ const n = onEdit(e, patch); setE(n); setP(startPick(n, p.drain)); setEdit(false); }} /> : (<>
            {lastP && !isLast && (
              <button onClick={()=>setP(lastP)} style={{ display:"flex", alignItems:"center", gap:10, width:"100%", minHeight:48, marginTop:14, padding:"6px 14px", border:"none", borderRadius:8, background:C.surface2, color:C.text, textAlign:"left", cursor:"pointer" }}>
                <span style={{ flexShrink:0, fontSize:14, fontWeight:700, color:C.accent }}>지난번처럼</span>
                <span style={{ flex:1, minWidth:0, fontSize:15 }}>{lastText}</span>
              </button>
            )}

            {!e.plain && isChicken(e) && <Opts label="부위">{CHICKEN_PARTS.map(o=><Opt key={o.k} on={p.part===o.k} onClick={()=>set({ part:o.k })}>{o.label}</Opt>)}</Opts>}
            {!e.plain && canDrain(e) && <Opts label="구울 때 나온 기름" hint={p.drain==="drained" ? `지방 약 ${Math.round(drainFraction(e)*100)}% 빠져요` : ""}>{DRAIN_OPTIONS.map(o=><Opt key={o.k} on={p.drain===o.k} onClick={()=>set({ drain:o.k })}>{o.label}</Opt>)}</Opts>}
            {!e.plain && canPortion(e) && <Opts label="면 양">{PORTION_OPTIONS.map(o=><Opt key={o.k} on={p.portion===o.k} onClick={()=>set({ portion:o.k })}>{o.label}</Opt>)}</Opts>}
            {cfg?.piece && <Opts label={cfg.piece.unit==="대" ? "갈빗대" : cfg.piece.name.split("|")[0]} hint={`${cfg.piece.unit==="대"?"1대":"1조각"}에 약 ${cfg.piece.m.kcal}kcal`}>{cfg.piece.opts.map(n=><Opt key={n} on={p.split.pieces===n} onClick={()=>set({ split:{ ...p.split, pieces:n } })}>{n}{cfg.piece.unit}</Opt>)}</Opts>}
            {cfg && <Opts label="국물">{BROTH_OPTIONS.map(o=><Opt key={o.k} on={p.split.broth===o.k} onClick={()=>set({ split:{ ...p.split, broth:o.k } })}>{o.label}</Opt>)}</Opts>}
            {groups.map(g=>(
              <Opts key={g.id} label={g.label} hint={g.type==="multi" ? "누를 때마다 1개씩, 네 번째엔 빠져요" : ""}>
                {g.opts.map(o=>{
                  if (g.type!=="multi") return <Opt key={o.k} on={p.mods[g.id]===o.k} onClick={()=>set({ mods:{ ...p.mods, [g.id]:o.k } })}>{o.label}</Opt>;
                  const n = (p.mods[g.id]||{})[o.k] || 0;
                  return <Opt key={o.k} on={n>0} onClick={()=>set({ mods:{ ...p.mods, [g.id]:{ ...(p.mods[g.id]||{}), [o.k]:(n+1)%4 } } })}>{o.label}{n>1?` ×${n}`:""}</Opt>;
                })}
              </Opts>
            ))}

            <Opts label="양" hint={hint ? `약 ${comma(r.grams)}${u}, ${hint.replace(/^약 /,"")}` : ""}>
              {counts.map(n=><Opt key={n} on={gramFood ? num(p.g)===n : Math.abs(r.m-n)<0.001} aria-label={gramFood ? `${n}${u}` : `${n}${word}`} onClick={()=>set(gramFood ? { g:String(n) } : { g:"", n:String(n) })}>{n===0.5?"½":n===1.5?"1½":n}</Opt>)}
            </Opts>
            <div style={{ display:"flex", gap:8, marginTop:8 }}>
              {!gramFood && <Stepper name="몇 개" value={shownN} unit={e.plain ? "배" : word} onType={typeN} onStep={stepN} />}
              {r.per>0 && <Stepper name="무게" value={shownG} unit={u} onType={typeG} onStep={stepG} />}
            </div>
            {ate && <Opts label="다 먹었나요">{ate.opts.map(o=><Opt key={o.k} on={p.mods.ate===o.k} onClick={()=>set({ mods:{ ...p.mods, ate:o.k } })}>{o.label}</Opt>)}</Opts>}
            {!e.plain && !replace && <button onClick={onGuide} style={{ minHeight:44, padding:"0 2px", border:"none", background:"none", color:C.accent, fontSize:14, fontWeight:600, cursor:"pointer" }}>얼마나인지 모르겠어요</button>}

            {onBase && <button onClick={onBase} style={rowBtn}><span style={{ flex:1 }}>{start.base.key} 양을 새로 고르기</span><svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.steel} strokeWidth="2.200"><path d="M9 5l7 7-7 7" /></svg></button>}
            {!e.plain && !replace && <button onClick={()=>setEdit(true)} style={rowBtn}><span style={{ flex:1 }}>영양성분 고치기</span><Icon name="note" size={17} /></button>}
            {e.custom && !replace && <div style={{ ...rowBtn, cursor:"default" }}><span style={{ flex:1 }}>내 음식에서 지우기</span><ConfirmX onConfirm={()=>onDelete(e)} label="지우기" /></div>}
          </>)}
        </div>

        {!edit && (
          <div style={{ flexShrink:0, borderTop:`1px solid ${C.line}`, padding:"8px 0 calc(14px + env(safe-area-inset-bottom))" }}>
            {kcalGoal>0 && <DayBar label="칼로리" had={eaten.kcal} add={r.kcal} goal={kcalGoal} />}
            {proteinGoal>0 && <DayBar label="단백질" had={eaten.protein} add={r.protein} goal={proteinGoal} met />}
            {left!=null && (
              <div aria-live="polite" style={{ fontSize:15, lineHeight:1.45, marginTop:9, wordBreak:"keep-all" }}>
                {left>=0 ? <>{replace?"바꾸면":"먹고 나면"} <b>{comma(left)}kcal</b> 남아요.</> : <>{replace?"바꾸면":"먹으면"} <b style={{ color:RED }}>{comma(-left)}kcal</b> 넘어요.</>}
                {needP!=null && (needP>0 ? ` 단백질은 ${needP}g 더 필요해요.` : " 단백질은 다 채워요.")}
              </div>
            )}
            <button disabled={empty} onClick={()=>onAdd(toFood(e, p, uid()), e, p)} style={{ width:"100%", height:54, marginTop:11, border:"none", borderRadius:8, background:"#FFFFFF", color:C.ink, fontSize:17, fontWeight:700, cursor:"pointer", opacity:empty?0.45:1 }}>{replace ? "이 양으로 바꾸기" : `${dayLabel}에 넣기`}</button>
          </div>
        )}
      </div>
    </SheetLayer>
  );
}
const rowBtn = { display:"flex", alignItems:"center", gap:8, width:"100%", minHeight:54, padding:"6px 2px", boxSizing:"border-box", border:"none", borderTop:`1px solid ${C.line}`, background:"none", color:C.text, fontSize:16, fontWeight:600, textAlign:"left", cursor:"pointer" };
