// 오늘 탭 화면 부품 — 바벨(단백질), 음식 목록, 칼로리·물, 할 일, 기록 타일, 하단 입력칸
import { useState, useEffect, useMemo, useRef, Fragment } from "react";
import { createPortal } from "react-dom";
import { C, PLATE, disp, num, show1, uid, sheet, grip, SheetLayer, ConfirmX, FoodAI, FoodEditRow } from "../shared.jsx";
import { Icon } from "../icons.jsx";
import { FoodAmount } from "./FoodAmount.jsx";

// ================= 원판 규칙 =================
// 색은 음식 하나의 단백질 양으로 정한다 (실제 역도 원판처럼 빨강이 가장 무겁다)
const grams = (f) => Math.round(num(f.protein));
export const plateOf = (g) =>
  g >= 20 ? { k:"red",    bg:PLATE.red,    edge:"#B92C2C", ink:"#FFFFFF", h:208 } :
  g >= 10 ? { k:"blue",   bg:PLATE.blue,   edge:"#2C5FC4", ink:"#FFFFFF", h:164 } :
  g >= 5  ? { k:"yellow", bg:PLATE.yellow, edge:"#CDA010", ink:C.ink,     h:132 } :
  g >= 1  ? { k:"green",  bg:PLATE.green,  edge:"#26874B", ink:"#0F2A19", h:104 } :
            { k:"none",   bg:C.surface2,   edge:C.surface2, ink:C.muted,  h:0 };

// 무거운 것부터. 5g 미만은 초록 원판 하나로 합쳐 바벨이 복잡해지지 않게 한다. 0g은 원판 없이 목록에만.
export function buildPlates(foods) {
  const big = [], small = [];
  for (const f of foods) {
    const g = grams(f);
    if (g >= 5) big.push({ id:f.id, ids:[f.id], name:f.name, p:num(f.protein) });
    else if (g >= 1) small.push(f);
  }
  big.sort((a, b) => b.p - a.p);
  if (small.length) big.push({ id:"small", ids:small.map(f=>f.id), name: small.length===1 ? small[0].name : `작은 것 ${small.length}개`,
    p: small.reduce((s, f)=>s + num(f.protein), 0), small:true });
  return big;
}

function useContentWidth() {
  const get = () => Math.min(typeof window === "undefined" ? 390 : window.innerWidth, 460);
  const [w, setW] = useState(get);
  useEffect(()=>{
    const f = () => setW(get());
    window.addEventListener("resize", f);
    return () => window.removeEventListener("resize", f);
  }, []);
  return w;
}

const H = 220, MID = H / 2, SLEEVE_L = 66, SLEEVE_R = 40;

export function Barbell({ foods, target, selected, onSelect, onAdd }) {
  const W = useContentWidth() - SLEEVE_L - SLEEVE_R;
  const plates = buildPlates(foods);
  const total = plates.reduce((s, p)=>s + p.p, 0);
  const goal = target ? target.low : 130;
  const scale = Math.max(goal, total);
  const px = (g) => g / scale * W;
  // 새로 추가된 원판만 옆에서 밀려 들어온다 (탭을 옮길 때마다 전부 움직이면 어수선하다)
  const seen = useRef(null);
  const fresh = new Set(seen.current ? plates.filter(p=>!seen.current.has(p.id)).map(p=>p.id) : []);
  useEffect(()=>{ seen.current = new Set(plates.map(p=>p.id)); });

  let x = 0;
  const placed = plates.map((p)=>{
    const g = Math.round(p.p), st = p.small ? plateOf(1) : plateOf(g);
    const w = Math.max(6, px(p.p));
    const out = { ...p, g, st, x, w };
    x += w;
    return out;
  });
  const used = Math.min(x, W);
  const left = Math.max(0, goal - total);
  const ghostW = W - used;
  const chicken = Math.ceil(left / 23 * 10) * 10;   // 닭가슴살 100g = 단백질 23g

  return (
    <div style={{ position:"relative", height:H, marginTop:14, overflow:"hidden" }}>
      <div style={{ position:"absolute", left:0, top:MID-6, width:54, height:12, background:"#8D939E" }} />
      <div style={{ position:"absolute", left:SLEEVE_L, right:SLEEVE_R-6, top:MID-13, height:26, background:"#A9AFBA" }} />
      <div style={{ position:"absolute", right:SLEEVE_R-12, top:MID-17, width:8, height:34, borderRadius:3, background:"#D5D9E0" }} />
      <div style={{ position:"absolute", left:SLEEVE_L-16, top:MID-40, width:16, height:80, borderRadius:4, background:"#D5D9E0" }} />

      {left > 0 && ghostW > 8 && (
        <button onClick={onAdd} aria-label={`단백질 ${Math.ceil(left)}g 남음, 음식 기록하기`} style={{ position:"absolute", left:SLEEVE_L+used+3, width:Math.max(0, ghostW-3), top:MID-90, height:180,
          boxSizing:"border-box", border:"2px dashed #8D939E", borderRadius:10, background:"none", padding:0, cursor:"pointer", color:"#FFFFFF", transition:"left .4s, width .4s" }}>
          {ghostW >= 46 && <span style={{ ...disp, position:"absolute", left:0, right:0, top:34, fontSize:ghostW>=80?32:22, lineHeight:1 }}>{Math.ceil(left)}</span>}
          {ghostW >= 106 && (
            <span style={{ position:"absolute", left:0, right:0, top:116, fontSize:13, lineHeight:1.4, color:"#D5D9E0" }}>닭가슴살<br/>{chicken}g이면 꽉 차요</span>
          )}
        </button>
      )}

      {placed.map((p)=>{
        const on = p.ids.includes(selected);
        const fs = p.w >= 72 ? 42 : p.w >= 46 ? 30 : p.w >= 34 ? 22 : p.w >= 24 ? 17 : p.w >= 16 ? 14 : 0;
        const rim = p.w >= 46 ? 12 : p.w >= 24 ? 4 : 0;
        return (
          <button key={p.id} onClick={()=>onSelect(p.ids[0])} className={fresh.has(p.id)?"plate-in":undefined}
            aria-label={`${p.name} 단백질 ${p.g}g`}
            style={{ position:"absolute", left:SLEEVE_L+p.x+1, width:Math.max(4, p.w-2), top:MID-p.st.h/2, height:p.st.h, padding:0, border:"none", cursor:"pointer",
              borderRadius: p.w>=46?10:p.w>=16?6:4, overflow:"hidden", background:p.st.bg, color:p.st.ink,
              boxShadow: on ? "inset 0 0 0 3px #FFFFFF" : `inset ${rim}px 0 0 ${p.st.edge}, inset -${rim}px 0 0 ${p.st.edge}`,
              transition:"left .4s cubic-bezier(.22,1,.36,1), width .4s cubic-bezier(.22,1,.36,1), box-shadow .15s" }}>
            {fs > 0 && <span style={{ ...disp, fontSize:fs, lineHeight:1 }}>{p.g}</span>}
          </button>
        );
      })}

      {/* 목표를 채우면 고정 클립이 잠긴다 */}
      {left <= 0 && total > 0 && (
        <div className="plate-in" aria-hidden="true" style={{ position:"absolute", left:SLEEVE_L+used+2, top:MID-26, width:12, height:52, borderRadius:4, background:C.accent }} />
      )}
    </div>
  );
}

// ================= 먹은 음식 =================
export function FoodPlateList({ foods, openId, setOpenId, updateFood, changeAmount, customFoods, kcalGoal, proteinGoal, removeFood, favorites, addFavorite, removeFavorite }) {
  const [all, setAll] = useState(false);
  const [editing, setEditing] = useState(false);
  // 단백질 많은 순. 펼쳐 둔 동안엔 순서를 붙잡아 둔다 — 안 그러면 양을 바꿀 때 누르던 버튼이 다른 줄로 도망간다
  const held = useRef(null), sorted = [...foods].sort((a, b)=> num(b.protein) - num(a.protein));
  if (!openId) held.current = null; else if (!held.current) held.current = sorted.map(f=>f.id);
  const place = (f)=>{ const i = held.current.indexOf(f.id); return i<0 ? 1e6 : i; };
  const rows = held.current ? sorted.sort((a, b)=> place(a) - place(b)) : sorted;
  const others = (f)=>{ const l = foods.filter(x=>x.id!==f.id); return { kcal:l.reduce((s,x)=>s+num(x.kcal),0), protein:Math.round(l.reduce((s,x)=>s+num(x.protein),0)*10)/10 }; };
  const LIMIT = 6;
  const hiddenOpen = openId && rows.findIndex(f=>f.id===openId) >= LIMIT;
  const shown = all || hiddenOpen || rows.length <= LIMIT + 1 ? rows : rows.slice(0, LIMIT);
  useEffect(()=>{ setEditing(false); }, [openId]);
  return (
    <section style={{ padding:"8px 22px 4px" }}>
      {shown.map((f)=>{
        const g = grams(f), st = plateOf(g), open = openId===f.id;
        const fav = (favorites||[]).find(x=>x.name===f.name);
        return (
          <div key={f.id} id={`food-${f.id}`} style={{ scrollMarginTop:80 }}>
            <button onClick={()=>setOpenId(open?null:f.id)} aria-expanded={open} style={{ display:"flex", alignItems:"center", gap:12, width:"100%", minHeight:50, padding:"4px 0",
              background:"none", border:"none", color:C.text, textAlign:"left", cursor:"pointer" }}>
              <span style={{ ...disp, width:40, height:32, borderRadius:5, background:st.bg, color:st.ink, display:"grid", placeItems:"center", fontSize:18, lineHeight:1, flexShrink:0 }}>{g}</span>
              <span style={{ flex:1, minWidth:0, fontSize:16, fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{f.name}</span>
              <span style={{ fontSize:14, color:C.muted, flexShrink:0 }}>당 {show1(f.sugar)}g</span>
              <span style={{ fontSize:14, color:C.muted, flexShrink:0, minWidth:58, textAlign:"right" }}>{Math.round(num(f.kcal))}kcal</span>
            </button>
            {open && (
              <div style={{ background:C.surface, borderRadius:8, padding:"14px 14px 12px", margin:"2px 0 10px" }}>
                <div style={{ fontSize:14, lineHeight:1.5, wordBreak:"break-word" }}>{f.name}</div>
                <div style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:8, marginTop:10 }}>
                  {[["단백질",f.protein],["탄수",f.carbs],["당류",f.sugar],["지방",f.fat]].map(([l,v])=>(
                    <div key={l}><div style={{ fontSize:12, color:C.muted }}>{l}</div><div style={{ fontSize:16, fontWeight:700, marginTop:2 }}>{show1(v)}g</div></div>
                  ))}
                </div>
                {num(f.liquidMl)>0 && <div style={{ fontSize:12, color:C.info, marginTop:8 }}>수분 {Math.round(num(f.liquidMl))}ml 포함</div>}
                {editing ? (
                  <div style={{ marginTop:12 }}>
                    <FoodEditRow food={f} onSave={(patch)=>{ updateFood(f.id, patch); setEditing(false); }} onCancel={()=>setEditing(false)} />
                  </div>
                ) : (<>
                  <FoodAmount food={f} customFoods={customFoods} onChange={(next)=>changeAmount(f.id, next)} eaten={others(f)} kcalGoal={kcalGoal} proteinGoal={proteinGoal} />
                  <div style={{ display:"flex", alignItems:"center", gap:8, marginTop:8 }}>
                    <button onClick={()=>setEditing(true)} style={smallBtn}>수치 수정</button>
                    <button onClick={()=>fav ? removeFavorite(fav.id) : addFavorite(f)} style={{ ...smallBtn, color: fav?C.accent:C.text }}>
                      <Icon name="star" size={15} fill={fav?"currentColor":undefined} /> {fav?"즐겨찾기 됨":"즐겨찾기"}</button>
                    <span style={{ marginLeft:"auto" }}><ConfirmX onConfirm={()=>{ removeFood(f.id); setOpenId(null); }} label="삭제" /></span>
                  </div>
                </>)}
              </div>
            )}
          </div>
        );
      })}
      {rows.length > shown.length && (
        <button onClick={()=>setAll(true)} style={linkBtn}>{rows.length-shown.length}개 더 보기</button>
      )}
      {all && rows.length > LIMIT + 1 && <button onClick={()=>setAll(false)} style={linkBtn}>접기</button>}
    </section>
  );
}
const smallBtn = { display:"inline-flex", alignItems:"center", gap:5, minHeight:38, padding:"0 13px", borderRadius:6, border:"none", background:C.surface2, color:C.text, fontSize:13, fontWeight:600, cursor:"pointer" };
const linkBtn = { width:"100%", minHeight:44, background:"none", border:"none", color:C.muted, fontSize:14, fontWeight:600, cursor:"pointer", textAlign:"left", padding:0 };

// ================= 칼로리 + 물 =================
export function EnergyPanel({ showKcal, showWater, tdee, net, surplus, kcalIn, kcalOut, macros, cups, onWater, goBody }) {
  if (!showKcal && !showWater) return null;
  const goal = tdee!=null ? Math.round(tdee + kcalOut + surplus) : null;
  const left = goal!=null ? Math.round(surplus - net) : null;
  const over = left!=null && left < 0;
  return (
    <section style={{ display:"grid", gridTemplateColumns: showKcal && showWater ? "minmax(0, 1fr) 128px" : "1fr", background:C.surface, marginTop:12 }}>
      {showKcal && (
        <div style={{ padding:"24px 18px 24px 22px", minWidth:0 }}>
          {goal==null ? (<>
            <div style={{ ...disp, fontSize:30, lineHeight:1.1 }}>{Math.round(kcalIn).toLocaleString()}kcal</div>
            <button onClick={goBody} style={{ ...linkBtn, color:C.accent, lineHeight:1.5 }}>키와 나이를 넣으면 목표 칼로리가 나와요</button>
          </>) : (<>
            <div style={{ ...disp, fontSize:"min(32px, 8.2vw)", lineHeight:1 }}>{Math.abs(left).toLocaleString()}kcal</div>
            <div style={{ fontSize:14, color:C.muted, marginTop:8, lineHeight:1.45 }}>{over ? "목표보다 더 먹었어요" : "더 먹을 수 있어요"} (목표 {goal.toLocaleString()})</div>
            <div role="img" aria-label={`목표의 ${Math.round(kcalIn/goal*100)}퍼센트 먹음`} style={{ height:10, borderRadius:3, background:"#4A4E57", marginTop:14, overflow:"hidden" }}>
              <div style={{ width:`${Math.max(0, Math.min(100, kcalIn/goal*100))}%`, height:10, background: over ? C.accent : "#FFFFFF", transition:"width .4s" }} />
            </div>
          </>)}
          <div style={{ display:"flex", flexWrap:"wrap", gap:"6px 16px", marginTop:16, fontSize:14, color:C.muted }}>
            {macros.map(([l, v, t, warn])=>{
              const hit = t!=null && v > t;
              return <span key={l} style={{ whiteSpace:"nowrap" }}>{l} <b style={{ fontWeight:700, color: hit && warn ? C.danger : C.text }}>{Math.round(v)}</b>{t!=null && <span style={{ fontSize:12 }}>/{Math.round(t)}</span>}</span>;
            })}
          </div>
        </div>
      )}
      {showWater && <Shaker cups={cups} onWater={onWater} divider={showKcal} />}
    </section>
  );
}

function Shaker({ cups, onWater, divider }) {
  const fill = Math.max(0, Math.min(1, cups / 8));
  const L = (cups*0.25).toFixed(2).replace(/\.?0+$/, "") || "0";
  const inner = 66, h = Math.round(inner * fill);
  return (
    <div style={{ borderLeft: divider ? `2px solid ${C.bg}` : "none", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:8, padding:"16px 0" }}>
      <button onClick={()=>onWater(cups+1)} aria-label={`물 한 잔 추가, 지금 ${show1(cups)}잔`} style={{ border:"none", background:"none", padding:0, cursor:"pointer", lineHeight:0 }}>
        <svg aria-hidden="true" width="62" height="96" viewBox="0 0 62 96">
          <defs><clipPath id="shaker"><path d="M8 26h46l-5 62a5 5 0 0 1-5 5H18a5 5 0 0 1-5-5z" /></clipPath></defs>
          <g clipPath="url(#shaker)">
            <rect x="0" y="26" width="62" height="70" fill="#4A4E57" />
            <g style={{ transform:`translateY(${inner-h}px)`, transition:"transform .5s cubic-bezier(.22,1,.36,1)" }}><rect x="0" y="27" width="62" height="70" fill={C.info} /></g>
          </g>
          <path d="M44 38h6M43.500 48h6M42.500 58h6M42 68h6M41 78h6" stroke="#FFFFFF" strokeWidth="1.500" opacity="0.7" />
          <rect x="5" y="14" width="52" height="13" rx="4" fill="#D5D9E0" /><rect x="33" y="3" width="17" height="13" rx="4" fill="#D5D9E0" />
        </svg>
      </button>
      <span style={{ fontSize:14, fontWeight:600 }}>물 {show1(cups)}잔, {L}L</span>
      <div style={{ display:"flex", gap:6 }}>
        <button aria-label="물 한 잔 빼기" disabled={cups<=0} onClick={()=>onWater(Math.max(0, cups-1))} style={{ ...smallBtn, width:44, padding:0, justifyContent:"center", fontSize:18, opacity:cups<=0?0.4:1 }}>−</button>
        <button aria-label="물 한 잔 더하기" onClick={()=>onWater(cups+1)} style={{ ...smallBtn, width:44, padding:0, justifyContent:"center", fontSize:18, background:C.info, color:C.ink }}>+</button>
      </div>
    </div>
  );
}

// ================= 오늘 할 일 =================
export function TodoRow({ title, note, right, urgent, done, onClick, label }) {
  return (
    <button onClick={onClick} aria-label={label} aria-pressed={done===undefined?undefined:!!done} style={{ display:"flex", alignItems:"center", gap:14, width:"100%", minHeight:52, padding:"6px 0", border:"none", background:"none", color:C.text, textAlign:"left", cursor:"pointer" }}>
      <span style={{ width:24, height:24, borderRadius:4, boxSizing:"border-box", flexShrink:0, display:"grid", placeItems:"center", fontSize:15, fontWeight:700, color:C.ink,
        border:`2px solid ${done?C.good:urgent?C.accent:"#8D939E"}`, background: done?C.good:"transparent" }}>{done?"✓":""}</span>
      <span style={{ flex:1, minWidth:0 }}>
        <span style={{ display:"block", fontSize:16, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", color:done?C.muted:C.text, textDecoration:done?"line-through":"none" }}>{title}</span>
        {note && <span style={{ display:"block", fontSize:13, color:C.muted, marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{note}</span>}
      </span>
      <span style={{ fontSize:14, flexShrink:0, color:urgent&&!done?C.accent:C.muted, fontWeight:urgent&&!done?700:400 }}>{right}</span>
    </button>
  );
}

// ================= 기록 타일 =================
// 두 칸씩 놓고, 누르면 그 줄 바로 아래에 내용이 펼쳐진다
export function Tiles({ tiles, openKey, setOpenKey }) {
  const rows = [];
  for (let i=0; i<tiles.length; i+=2) rows.push(tiles.slice(i, i+2));
  return (
    <section style={{ display:"flex", flexDirection:"column", gap:2, marginTop:16 }}>
      {rows.map((row)=>{
        const open = row.find(t=>t.k===openKey);
        return (
          <Fragment key={row[0].k}>
            <div style={{ display:"grid", gridTemplateColumns:`repeat(${row.length}, minmax(0, 1fr))`, gap:2 }}>
              {row.map((t)=>{
                const on = t.k===openKey;
                return (
                  <button key={t.k} id={`tile-${t.k}`} onClick={()=>setOpenKey(on?null:t.k)} aria-expanded={on} style={{ border:"none", textAlign:"left", padding:"15px 14px 15px 22px", minHeight:76, cursor:"pointer",
                    background: on ? C.surface2 : C.surface, color:C.text, scrollMarginTop:12 }}>
                    <span style={{ display:"block", fontSize:16, fontWeight:600 }}>{t.title}</span>
                    <span style={{ display:"block", fontSize:14, color:t.tone||C.muted, marginTop:4, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{t.summary}</span>
                  </button>
                );
              })}
            </div>
            {open && <div className="fade-up" style={{ padding:"0 16px 14px" }}>{open.body}</div>}
          </Fragment>
        );
      })}
    </section>
  );
}

// ================= 하단 입력칸 =================
export const BAR_H = 64;       // 하단 메뉴 높이
export const COMPOSER_H = 70;  // 입력칸 높이
export function Composer({ onOpen, onScan, onQuick }) {
  return createPortal(
    <div style={{ position:"fixed", left:0, right:0, bottom:`calc(${BAR_H}px + env(safe-area-inset-bottom))`, maxWidth:460, margin:"0 auto", height:COMPOSER_H, boxSizing:"border-box",
      padding:"10px 16px", display:"flex", gap:8, background:C.bg, zIndex:40 }}>
      <button onClick={onOpen} style={{ flex:1, minWidth:0, height:50, border:"none", borderRadius:6, background:"#FFFFFF", color:"#555A65", fontSize:16, textAlign:"left", padding:"0 16px", cursor:"pointer" }}>먹은 걸 적어요</button>
      <button onClick={onScan} aria-label="영양성분표 찍기" style={{ width:50, height:50, flexShrink:0, border:"none", borderRadius:6, background:"#4A4E57", color:"#FFFFFF", display:"grid", placeItems:"center", cursor:"pointer" }}><Icon name="camera" /></button>
      <button onClick={onQuick} aria-label="빠른 기록" style={{ width:50, height:50, flexShrink:0, border:"none", borderRadius:6, background:C.accent, color:C.ink, display:"grid", placeItems:"center", cursor:"pointer" }}><Icon name="plus" size={24} /></button>
    </div>,
    document.body
  );
}

// 최근 30일에 자주 먹은 음식 (이름이 같은 것끼리 묶어 마지막 값으로)
function frequentFoods(schedule, skip, limit = 8) {
  const from = new Date(); from.setDate(from.getDate()-30);
  const pad = (n)=>String(n).padStart(2,"0");
  const min = `${from.getFullYear()}-${pad(from.getMonth()+1)}-${pad(from.getDate())}`;
  const m = new Map();
  for (const kk of Object.keys(schedule||{}).filter(x=>x>=min).sort())
    for (const f of schedule[kk]?.foods||[]) m.set(f.name, { f, n:(m.get(f.name)?.n||0)+1 });
  return [...m.values()].filter(x=>!skip.has(x.f.name)).sort((a,b)=>b.n-a.n).slice(0, limit).map(x=>x.f);
}

export function FoodSheet({ onClose, onAdd, apiKey, customFoods, favorites, schedule, goFoods }) {
  const freq = useMemo(()=>frequentFoods(schedule, new Set((favorites||[]).map(f=>f.name))), [schedule, favorites]);
  const copy = (f)=>({ id:uid(), name:f.name, protein:num(f.protein), carbs:num(f.carbs), sugar:num(f.sugar), fat:num(f.fat), kcal:num(f.kcal), liquidMl:num(f.liquidMl) });
  const quick = (title, list) => list.length>0 && (
    <div style={{ marginTop:22 }}>
      <div style={{ fontSize:14, fontWeight:600, color:C.muted, marginBottom:8 }}>{title}</div>
      <div style={{ display:"flex", flexWrap:"wrap", gap:6 }}>
        {list.map((f)=>{
          const st = plateOf(grams(f));
          return (
            <button key={f.id||f.name} onClick={()=>{ onAdd([copy(f)]); onClose(); }} style={{ display:"flex", alignItems:"center", gap:8, minHeight:42, maxWidth:"100%", padding:"0 12px 0 6px", border:"none", borderRadius:6, background:C.surface2, color:C.text, fontSize:14, fontWeight:600, cursor:"pointer" }}>
              <span style={{ ...disp, minWidth:28, height:28, borderRadius:4, background:st.k==="none"?C.line:st.bg, color:st.ink, display:"grid", placeItems:"center", fontSize:14 }}>{grams(f)}</span>
              <span style={{ overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{f.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={{ ...sheet, minHeight:"70dvh" }}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ ...disp, fontSize:22 }}>먹은 것 기록</span>
            <button onClick={onClose} aria-label="닫기" style={{ width:44, height:44, marginRight:-10, border:"none", background:"none", color:C.muted, fontSize:22, cursor:"pointer" }}>×</button>
          </div>
        </div>
        <div style={{ overflowY:"auto", flex:1, minHeight:0, paddingBottom:"calc(24px + env(safe-area-inset-bottom))" }}>
          <FoodAI live apiKey={apiKey} customFoods={customFoods} onAdd={(items, rest)=>{ onAdd(items); if (!rest?.length) onClose(); }} />
          {quick("즐겨찾기", favorites||[])}
          {quick("자주 먹는 음식", freq)}
          <button onClick={goFoods} style={{ ...linkBtn, marginTop:14 }}>음식 탭에서 전체 목록 보기</button>
        </div>
      </div>
    </SheetLayer>
  );
}
