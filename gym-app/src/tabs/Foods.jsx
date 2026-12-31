// 음식 탭 — 오늘 남은 칼로리·단백질을 보면서 음식을 고른다.
// 검색창과 성분표 버튼은 늘 위에 있고, 음식을 누르면 먹은 양을 정하는 창(FoodPick)이 열린다.
import React, { useState, useEffect, useMemo, useRef } from "react";
import { C, disp, WEEKDAYS, keyOf, todayKey, useDayChange, uid, num, burnedKcal, cardioKcal, stepsToKcal } from "../shared.jsx";
import { useBackClose } from "../back.js";
import { Icon } from "../icons.jsx";
import { BarcodeSheet } from "../BarcodeSheet.jsx";
import { ListRows } from "./ListSheet.jsx";
import { PickSheet, DayBar, comma } from "./FoodPick.jsx";
import { AddFoodSheet, MealSetSheet, FoodFilterSheet, PortionGuideSheet } from "./FoodForms.jsx";
import { foodIndex, reopen, startPick, toFood, servingText } from "../foodPick.js";
import { FOOD_DB, searchAllFoods, displayCat, CATEGORY_GROUPS, categoryCounts, categoryUsage, NUTRI_FILTERS, proteinPer100kcal, canDrain } from "../foodDB.js";
// 영양성분표 인식 시트 — 누를 때만 불러온다 (인식 엔진 포함 덩치가 커서)
const LabelScanSheet = React.lazy(()=>import("../ocr/LabelScanSheet.jsx"));

const PICK_KEY = "gymapp_food_tab";
const readPick = ()=>{ try { return localStorage.getItem(PICK_KEY); } catch { return null; } };
const savePick = (v)=>{ try { localStorage.setItem(PICK_KEY, v); } catch { /* 저장이 막힌 브라우저 */ } };
const squash = (s)=> String(s||"").toLowerCase().replace(/\s+/g, "");

// n일 전 날짜 키 (로컬 기준)
const daysAgoKey = (n)=>{ const d=new Date(); d.setDate(d.getDate()-n); return keyOf(d.getFullYear(), d.getMonth(), d.getDate()); };
const logDayLabel = (kk)=>{
  for (const [n,l] of [[0,"오늘"],[1,"어제"],[2,"그저께"]]) if (kk===daysAgoKey(n)) return l;
  return `${Number(kk.slice(5,7))}월 ${Number(kk.slice(8))}일`;
};
const fullDay = (kk)=> `${Number(kk.slice(5,7))}월 ${Number(kk.slice(8))}일 ${WEEKDAYS[new Date(kk+"T00:00:00").getDay()]}요일`;

export default function Foods({ addFoodsToday, customFoods, mutate, schedule, favorites, mealSets, target, tdee, surplus, weight, addFavorite, removeFavorite, barcodes, foodPrefs, focus, onFocusDone }) {
  const customs = useMemo(()=>customFoods||[], [customFoods]), favs = useMemo(()=>favorites||[], [favorites]);
  // 넣을 날 — 기본 오늘. 어제 깜빡한 음식을 넣을 때만 바꾼다 (탭을 떠나면 다시 오늘로)
  const [logKey, setLogKey] = useState(()=>daysAgoKey(0));
  useDayChange((now, old)=>{ if (logKey===old) setLogKey(now); });
  const isToday = logKey===daysAgoKey(0), dayLabel = logDayLabel(logKey);
  const dayEntry = schedule?.[logKey], dayFoods = dayEntry?.foods || [];
  const eaten = { kcal:dayFoods.reduce((s,f)=>s+num(f.kcal),0), protein:Math.round(dayFoods.reduce((s,f)=>s+num(f.protein),0)*10)/10 };
  // 유산소·걸음으로 태운 만큼 더 먹어도 된다. 오늘·캘린더·통계 탭과 같은 계산이어야 남은 양이 똑같이 나온다
  const burned = burnedKcal(dayEntry, weight);
  const burnedBy = [cardioKcal(dayEntry?.cardio, weight)>0 && "유산소", stepsToKcal(dayEntry?.steps, weight)>0 && "걸음"].filter(Boolean).join("와 ");
  const kcalGoal = tdee!=null ? Math.round(tdee + num(surplus) + burned) : null, proteinGoal = target ? target.low : null;
  const left = kcalGoal!=null ? kcalGoal - Math.round(eaten.kcal) : null, needP = proteinGoal ? Math.round((proteinGoal - eaten.protein)*10)/10 : null;

  const [q, setQ] = useState("");
  const [cat, setCat] = useState(null);
  const [group, setGroup] = useState(null);
  const [nutri, setNutri] = useState(null);
  const [favOnly, setFavOnly] = useState(false);
  const [sortBy, setSortBy] = useState("default");
  const [shown, setShown] = useState(30);
  const [tabPick, setTabPick] = useState(readPick);
  const [open, setOpen] = useState(null);      // scan | barcode | add | sets | filter
  const [guide, setGuide] = useState(false);   // 다른 창 위에도 열린다
  const [pick, setPick] = useState(null);      // 양을 고르는 중인 음식 { e, p, base }
  const [form, setForm] = useState(null);      // 직접 등록 창에 미리 채울 값
  const [done, setDone] = useState(null);      // 방금 + 로 넣은 줄
  const box = useRef(null);
  // 오늘 탭의 카메라 버튼으로 들어왔으면 촬영 창을 바로 연다
  useEffect(()=>{ if (focus==="label") { setOpen("scan"); onFocusDone?.(); } }, [focus, onFocusDone]);
  useEffect(()=>{ setShown(30); }, [q, cat, group, nutri, favOnly, sortBy, tabPick]);

  const filtered = !!(cat || group || nutri || favOnly), searching = !!q.trim() || filtered;
  const clearFilters = ()=>{ setCat(null); setGroup(null); setNutri(null); setFavOnly(false); };
  const clearAll = ()=>{ setQ(""); clearFilters(); };
  useEffect(()=>{ window.scrollTo(0, 0); }, [q, cat, group, nutri, favOnly]);   // 찾는 게 바뀌면 결과 맨 위부터
  useBackClose(clearAll, searching && open!=="filter");   // 검색 중 뒤로가기는 앱을 나가지 않고 처음 화면으로

  const index = useMemo(()=>foodIndex(customs), [customs]);
  const drains = foodPrefs?.drain || {}, showAll = !!foodPrefs?.expandAll;

  // 전에 먹은 음식 — 최근 순. 양만 다른 건(닭가슴살 200g·150g) 마지막에 먹은 것 하나만
  const recent = useMemo(()=>{
    const map = new Map();
    for (const dk of Object.keys(schedule||{}).sort().reverse()) {
      const list = schedule[dk]?.foods || [];
      for (let i=list.length-1; i>=0; i--) { const f = list[i]; if (!f || !f.name) continue; const k = f.sel ? f.sel.k : f.name.replace(/\s*[\d.]+\s*(?:g|ml|인분)$/, ""); if (!map.has(k)) map.set(k, f); }
    }
    return [...map.values()];
  }, [schedule]);
  // 음식별로 지난번에 고른 양 ("지난번처럼" 버튼)
  const lastSel = useMemo(()=>{ const m = new Map(); for (const f of recent) if (f.sel && !m.has(f.sel.k)) m.set(f.sel.k, f); return m; }, [recent]);

  const fromLog = (f)=>({ key:`r:${f.name}`, name:f.name, f, open:()=>setPick(reopen(f, index)), food:()=>({ id:uid(), name:f.name, protein:num(f.protein), carbs:num(f.carbs), sugar:num(f.sugar), fat:num(f.fat), kcal:num(f.kcal), liquidMl:num(f.liquidMl)||0, ...(f.sel?{ sel:f.sel }:{}) }) });
  const fromDB = (e)=>({ key:`${e.custom?"c":"d"}:${e.key}`, name:e.key, f:e, sub:servingText(e), mine:e.custom, open:()=>setPick({ e, p:startPick(e, drains[e.key]) }), food:()=>toFood(e, startPick(e, drains[e.key]), uid()) });

  const add = (items, name, rowKey)=>{
    addFoodsToday(items, logKey, { text:`${isToday?"":`${dayLabel}에 `}${name} 넣었어요` });
    if (rowKey) { setDone(rowKey); setTimeout(()=>setDone((k)=>k===rowKey?null:k), 1300); }
  };
  const addPicked = (food, e, p)=>{
    // 고른 기름 옵션을 기억해 둔다 (바뀌었을 때만)
    if (!e.plain && canDrain(e) && (drains[e.key]||"raw")!==p.drain) mutate((prev)=>({ ...prev, foodPrefs:{ ...(prev.foodPrefs||{}), drain:{ ...((prev.foodPrefs||{}).drain||{}), [e.key]:p.drain } } }));
    add([food], food.name); setPick(null);
  };
  const isFav = (name)=> favs.some(f=>f.name===name);
  const star = (e)=>{ const f = favs.find(x=>x.name===e.key); if (f) removeFavorite(f.id); else addFavorite({ name:e.key, protein:e.protein, carbs:e.carbs, sugar:e.sugar, fat:e.fat, kcal:e.kcal, liquidMl:e.liquidMl }); };
  const saveCustom = (entry, oldKey)=> mutate((prev)=>({ ...prev, customFoods:[...prev.customFoods.filter(x=>x.key!==oldKey && x.key!==entry.key), entry] }));
  const editFood = (orig, patch)=>{
    const entry = { ...orig, ...patch, custom:true, aliases:Array.from(new Set([patch.key||orig.key, ...(orig.aliases||[])])) };
    if (!(patch.liquidMl>0)) delete entry.liquidMl;
    if (!(patch.liquidMl>0) || !patch.fixedLiquid) delete entry.fixedLiquid; else entry.fixedLiquid = true;
    if (patch.gramsPerServing>0) entry.gramsPerServing = patch.gramsPerServing; else delete entry.gramsPerServing;
    saveCustom(entry, orig.key);
    return entry;
  };
  const removeCustom = (e)=>{ mutate((prev)=>({ ...prev, customFoods:prev.customFoods.filter(x=>x.key!==e.key) }), `"${e.key}"`); setPick(null); };

  // ---- 처음 화면 목록 ----
  const fit = useMemo(()=>{
    if (!(left>0)) return null;
    const seen = new Set(), pool = [...recent.slice(0, 80), ...favs].filter(f=>{ if (seen.has(f.name)) return false; seen.add(f.name); return num(f.kcal)>=30 && num(f.kcal)<=left; });
    // 단백질이 모자라면 많이 채워 주는 순(비슷하면 칼로리가 적은 순), 다 채웠으면 최근 순 그대로
    return needP>0 ? pool.map(f=>({ f, s:Math.min(num(f.protein), needP) - num(f.kcal)/400 })).sort((a,b)=>b.s-a.s).map(x=>x.f) : pool;
  }, [recent, favs, left, needP]);
  const tabs = [fit && ["fit","딱 맞는 것"], ["recent","최근"], ["star","별표"], ["mine","내 음식"]].filter(Boolean);
  const tab = tabs.some(([k])=>k===tabPick) ? tabPick : tabs[0][0];
  const homeList = tab==="fit" ? fit.map(fromLog) : tab==="recent" ? recent.map(fromLog) : tab==="star" ? favs.map(fromLog) : [...customs].reverse().map(fromDB);
  const homeNote = { fit: needP>0 ? "남은 칼로리 안에서 단백질이 많은 순이에요" : "남은 칼로리 안에 들어오는 음식이에요" }[tab];
  const homeEmpty = { fit:"기록이 쌓이면 남은 칼로리에 맞는 음식을 골라 줘요.", recent:"아직 기록한 음식이 없어요. 위에서 검색해 보세요.", star:"음식을 누르고 별표를 달면 여기에 모여요.", mine:"성분표를 찍거나 직접 등록하면 여기에 모여요." }[tab];

  // ---- 검색 결과 ----
  const catCounts = useMemo(()=>categoryCounts(customs), [customs]);
  const catUse = useMemo(()=> open==="filter" ? categoryUsage(schedule, customs) : {}, [open, schedule, customs]);
  const sum = (g, m)=> g.cats.reduce((n,c)=>n+(m[c]||0), 0);
  const sortedGroups = useMemo(()=> CATEGORY_GROUPS.filter(g=>sum(g, catCounts)>0).sort((a,b)=>sum(b, catUse)-sum(a, catUse)), [catCounts, catUse]);
  const sortedCatsOf = (gk)=> (CATEGORY_GROUPS.find(g=>g.key===gk)?.cats || []).filter(c=>(catCounts[c]||0)>0).sort((a,b)=>(catUse[b]||0)-(catUse[a]||0));
  const results = useMemo(()=>{
    if (!searching && open!=="filter") return [];
    let list = searchAllFoods(q, customs, cat);
    if (!cat && group) { const gc = CATEGORY_GROUPS.find(g=>g.key===group)?.cats || []; list = list.filter(e=>gc.includes(displayCat(e))); }
    if (nutri) { const f = NUTRI_FILTERS.find(x=>x.key===nutri); if (f) list = list.filter(f.test); }
    if (favOnly) { const s = new Set(favs.map(f=>f.name)); list = list.filter(e=>s.has(e.key)); }
    if (sortBy==="protein") list = [...list].sort((a,b)=> proteinPer100kcal(b)-proteinPer100kcal(a) || b.protein-a.protein);
    else if (sortBy==="kcal") list = [...list].sort((a,b)=> a.kcal-b.kcal);
    return list;
  }, [searching, open, q, customs, cat, group, nutri, favOnly, favs, sortBy]);
  // 목록엔 없지만 전에 기록한 적 있는 음식(바코드·직접 적은 것)도 검색에 나오게
  const past = useMemo(()=>{
    const s = squash(q);
    if (!s || filtered) return [];
    return recent.filter(f=>squash(f.name).includes(s) && !f.sel).map(f=>({ f, r:reopen(f, index) })).filter(x=>x.r.e.plain && !x.r.base).slice(0, 5).map(x=>x.f);
  }, [q, filtered, recent, index]);
  const list = searching ? [...past.map((f)=>({ ...fromLog(f), sub:"전에 먹은 것" })), ...results.map(fromDB)] : homeList;
  const total = list.length;
  const tags = [cat && [cat, ()=>setCat(null)], !cat && group && [group, ()=>setGroup(null)], nutri && [NUTRI_FILTERS.find(x=>x.key===nutri)?.label, ()=>setNutri(null)], favOnly && ["별표", ()=>setFavOnly(false)]].filter(Boolean);

  const row = (it)=>{
    const k = Math.round(num(it.f.kcal)), over = left!=null && left>0 && k>left;
    return (
      <div key={it.key} style={{ display:"flex", alignItems:"center", minHeight:76 }}>
        <button onClick={it.open} style={{ flex:1, minWidth:0, display:"flex", alignItems:"center", gap:14, minHeight:76, padding:"8px 0 8px 4px", border:"none", background:"none", color:C.text, textAlign:"left", cursor:"pointer" }}>
          {left>0 && (
            <span aria-hidden="true" style={{ position:"relative", width:26, height:46, borderRadius:4, background:C.surface2, overflow:"hidden", flexShrink:0 }}>
              <span style={{ position:"absolute", left:0, right:0, bottom:0, height:`${Math.min(100, k/left*100)}%`, background:over?"#FF7B72":C.accent }} />
            </span>
          )}
          <span style={{ flex:1, minWidth:0 }}>
            <span style={{ display:"block", fontSize:16, fontWeight:600, lineHeight:1.35, wordBreak:"keep-all", overflowWrap:"anywhere" }}>{it.name}</span>
            <span style={{ display:"flex", flexWrap:"wrap", columnGap:9, marginTop:3, fontSize:14, lineHeight:1.4, color:C.muted }}>
              {it.mine && <span style={{ color:C.good }}>내 음식</span>}{it.sub && <span>{it.sub}</span>}
              <span>단백질 {num(it.f.protein)}g</span><span>당 {num(it.f.sugar)}g</span>{showAll && <><span>탄수 {num(it.f.carbs)}g</span><span>지방 {num(it.f.fat)}g</span></>}
            </span>
          </span>
          <span style={{ textAlign:"right", flexShrink:0 }}>
            <span style={{ ...disp, display:"block", fontSize:19, lineHeight:1.2 }}>{comma(k)}</span>
            <span style={{ display:"block", fontSize:13, color:over?"#FF9C95":C.muted }}>{over ? `${comma(k-left)} 넘어요` : "kcal"}</span>
          </span>
        </button>
        <button onClick={()=>add([it.food()], it.name, it.key)} aria-label={`${it.name} 바로 넣기`} style={{ width:44, height:56, flexShrink:0, marginLeft:4, marginRight:-8, border:"none", background:"none", color:done===it.key?C.good:C.text, cursor:"pointer", display:"grid", placeItems:"center", padding:0 }}>
          {done===it.key ? <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M5 12.500l5 5L19 7" /></svg> : <Icon name="plus" size={21} />}
        </button>
      </div>
    );
  };
  const more = total>shown && <button onClick={()=>setShown(n=>n+30)} style={{ width:"100%", height:52, border:"none", background:"none", color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>{comma(total-shown)}개 더 보기</button>;
  const seg = (on)=>({ height:44, padding:"0 13px", border:"none", borderRadius:8, cursor:"pointer", fontSize:14, whiteSpace:"nowrap", fontWeight:on?700:400, background:on?C.accent:"none", color:on?C.ink:C.muted });
  const bigBtn = { flex:1, height:52, border:"none", borderRadius:8, fontSize:16, fontWeight:700, cursor:"pointer" };

  return (
    <div style={{ paddingBottom:24 }}>
      <header style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"18px 16px 0 20px" }}>
        <h1 style={{ ...disp, margin:0, fontSize:26, lineHeight:1.2 }}>음식</h1>
        <div style={{ display:"flex", background:C.surface, borderRadius:8 }}>
          {[1,0].map(n=>{ const kk = daysAgoKey(n), on = logKey===kk; return <button key={n} aria-pressed={on} onClick={()=>setLogKey(kk)} style={seg(on)}>{logDayLabel(kk)}</button>; })}
          <label style={{ ...seg(logKey<daysAgoKey(1)), position:"relative", display:"flex", alignItems:"center" }}>
            {logKey<daysAgoKey(1) ? dayLabel : <Icon name="calendar" size={19} />}
            <input type="date" aria-label="다른 날에 넣기" value={logKey} max={daysAgoKey(0)} onChange={(e)=>{ if (e.target.value && e.target.value<=daysAgoKey(0)) setLogKey(e.target.value); }}
              onClick={(e)=>{ try { e.target.showPicker?.(); } catch { /* 이미 열림 */ } }} style={{ position:"absolute", inset:0, width:"100%", height:"100%", opacity:0, cursor:"pointer", colorScheme:"dark" }} />
          </label>
        </div>
      </header>

      {/* 검색 + 성분표: 제일 자주 쓰는 두 가지라 내려도 위에 붙어 있다 */}
      <div style={{ position:"sticky", top:0, zIndex:6, background:C.bg, display:"flex", gap:8, padding:"12px 16px 10px" }}>
        <label style={{ flex:1, minWidth:0, display:"flex", alignItems:"center", height:52, borderRadius:8, background:"#FFFFFF", color:"#5A606B", paddingLeft:13 }}>
          <Icon name="search" size={20} stroke={2.200} />
          <input ref={box} type="text" enterKeyHint="search" autoComplete="off" value={q} onChange={(e)=>setQ(e.target.value)} onFocus={(e)=>e.target.select()} onKeyDown={(e)=>{ if (e.key==="Enter") e.target.blur(); }}
            aria-label="음식 찾기" placeholder={cat ? `${cat}에서 찾기` : "음식 이름"} className="on-white"
            style={{ flex:1, minWidth:0, height:52, marginLeft:9, border:"none", outline:"none", background:"none", color:C.ink, fontSize:17, fontWeight:500, padding:0 }} />
          {q && <button onClick={()=>{ setQ(""); box.current?.focus(); }} aria-label="검색어 지우기" style={{ width:44, height:52, border:"none", background:"none", color:"#5A606B", fontSize:22, cursor:"pointer", padding:0 }}>×</button>}
        </label>
        <button onClick={()=>{ setForm(null); setOpen("scan"); }} style={{ flexShrink:0, width:66, height:52, border:"none", borderRadius:8, background:C.accent, color:C.ink, cursor:"pointer", padding:0, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", gap:2 }}>
          <Icon name="camera" size={21} stroke={2} /><span style={{ fontSize:13, fontWeight:700, lineHeight:1.1 }}>성분표</span>
        </button>
      </div>

      {searching ? (
        <>
          <section style={{ padding:"4px 20px 0" }}>
            {left!=null && <div style={{ fontSize:14, color:C.muted, paddingBottom:8 }}>{isToday?"":`${dayLabel} `}{left>=0 ? <><b style={{ color:C.text }}>{comma(left)}kcal</b> 남았어요</> : <><b style={{ color:"#FF9C95" }}>{comma(-left)}kcal</b> 넘었어요</>}{needP!=null && (needP>0 ? <>, 단백질은 <b style={{ color:C.text }}>{needP}g</b> 더</> : ", 단백질은 다 채웠어요")}</div>}
            <div style={{ display:"flex", alignItems:"center", gap:8, minHeight:48 }}>
              <h2 style={{ ...disp, flex:1, minWidth:0, margin:0, fontSize:20, lineHeight:1.25, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{q.trim() || tags[0]?.[0]} {comma(total)}개</h2>
              {total>1 && <select value={sortBy} onChange={(e)=>setSortBy(e.target.value)} aria-label="정렬" style={{ height:44, border:"none", borderRadius:8, background:C.surface, color:C.text, fontSize:14, padding:"0 8px", outline:"none" }}>
                <option value="default">기본 순</option><option value="protein">단백질 많은 순</option><option value="kcal">칼로리 낮은 순</option>
              </select>}
              <button onClick={()=>setOpen("filter")} style={{ height:44, padding:"0 13px", border:"none", borderRadius:8, background:C.surface, color:C.text, fontSize:14, cursor:"pointer" }}>종류</button>
            </div>
            {tags.length>0 && <div style={{ display:"flex", flexWrap:"wrap", gap:6, padding:"2px 0 6px" }}>{tags.map(([t, off])=><button key={t} onClick={off} aria-label={`${t} 빼기`} style={{ height:40, padding:"0 12px", border:"none", borderRadius:8, background:C.surface2, color:C.text, fontSize:14, cursor:"pointer" }}>{t} <span style={{ color:C.muted, marginLeft:4 }}>×</span></button>)}</div>}
          </section>
          <section style={{ padding:"0 16px" }}>
            {total===0 ? (
              <div style={{ padding:"26px 4px 0" }}>
                <p style={{ margin:0, fontSize:16, lineHeight:1.5 }}>찾는 음식이 없어요. 성분표를 찍거나 직접 등록하면 다음부터 검색에 나와요.</p>
                <div style={{ display:"flex", gap:8, marginTop:16 }}>
                  <button onClick={()=>{ setForm({ name:q.trim() }); setOpen("add"); }} style={{ ...bigBtn, background:C.surface2, color:C.text }}>직접 등록</button>
                  <button onClick={()=>{ setForm({ name:q.trim() }); setOpen("scan"); }} style={{ ...bigBtn, background:"#FFFFFF", color:C.ink }}>성분표 찍기</button>
                </div>
              </div>
            ) : list.slice(0, shown).map(row)}
            {more}
          </section>
        </>
      ) : (
        <>
          <section style={{ padding:"12px 20px 0" }}>
            {!isToday && <div style={{ fontSize:14, color:C.accent, fontWeight:600, marginBottom:8 }}>{fullDay(logKey)}에 넣는 중이에요</div>}
            {left!=null ? (<>
              <div style={{ ...disp, fontSize:46, lineHeight:1.05, color:left<0?"#FF7B72":C.text }}>{comma(Math.abs(left))}<span style={{ fontSize:24 }}>kcal</span></div>
              <p style={{ margin:"6px 0 14px", fontSize:16, lineHeight:1.45, color:"#D5D9E0", wordBreak:"keep-all" }}>{left>=0?"남았어요":"넘었어요"}. {needP==null ? "" : needP>0 ? `단백질은 ${needP}g 더 필요해요` : "단백질은 다 채웠어요"}</p>
              <DayBar label="칼로리" had={eaten.kcal} goal={kcalGoal} />
              {proteinGoal>0 && <DayBar label="단백질" had={eaten.protein} goal={proteinGoal} met />}
              {burned>0 && <p style={{ margin:"10px 0 0", fontSize:14, lineHeight:1.45, color:C.muted, wordBreak:"keep-all" }}>{burnedBy}{burnedBy.endsWith("소")?"로":"으로"} 태운 {comma(burned)}kcal까지 더한 양이에요</p>}
            </>) : (<>
              <div style={{ ...disp, fontSize:46, lineHeight:1.05 }}>{comma(eaten.kcal)}<span style={{ fontSize:24 }}>kcal</span></div>
              <p style={{ margin:"6px 0 0", fontSize:16, lineHeight:1.45, color:"#D5D9E0", wordBreak:"keep-all" }}>먹었어요. 몸 탭에서 키랑 몸무게를 넣으면 얼마나 남았는지 보여요</p>
            </>)}
          </section>

          <section style={{ padding:"28px 16px 0" }}>
            <div role="tablist" style={{ display:"grid", gridTemplateColumns:`repeat(${tabs.length}, minmax(0, 1fr))`, background:C.surface, borderRadius:8 }}>
              {tabs.map(([k, l])=><button key={k} role="tab" aria-selected={tab===k} onClick={()=>{ setTabPick(k); savePick(k); }} style={{ ...seg(tab===k), padding:0 }}>{l}</button>)}
            </div>
            {homeNote && total>0 && <p style={{ margin:"12px 4px 0", fontSize:14, color:C.muted }}>{homeNote}</p>}
            <div style={{ marginTop:6 }}>
              {total===0 ? <p style={{ margin:"18px 4px 6px", fontSize:15, lineHeight:1.5, color:C.muted }}>{homeEmpty}</p> : list.slice(0, shown===30 ? 7 : shown-23).map(row)}
              {total>7 && (shown===30 ? total>7 : total>shown-23) && <button onClick={()=>setShown(n=>n+23)} style={{ width:"100%", height:52, border:"none", background:"none", color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>더 보기</button>}
            </div>
          </section>

          <ListRows style={{ marginTop:18 }} rows={[
            { key:"cat", label:"종류로 찾기", value:`${comma(FOOD_DB.length + customs.length)}개`, onClick:()=>setOpen("filter") },
            { key:"bar", label:"바코드로 기록", value:Object.keys(barcodes||{}).length ? `등록 ${Object.keys(barcodes).length}개` : "", onClick:()=>setOpen("barcode") },
            { key:"add", label:"직접 등록", value:"", onClick:()=>{ setForm({}); setOpen("add"); } },
            { key:"set", label:"식단 세트", value:(mealSets||[]).length ? `${mealSets.length}개` : "", onClick:()=>setOpen("sets") },
            { key:"guide", label:"양 재는 법", value:"", onClick:()=>setGuide(true) },
          ]} />
        </>
      )}

      {pick && <PickSheet key={`${pick.e.key}|${!!pick.e.plain}`} start={pick} last={lastSel.get(pick.e.key)} eaten={eaten} kcalGoal={kcalGoal} proteinGoal={proteinGoal} dayLabel={dayLabel} isFav={isFav} onStar={star}
        onAdd={addPicked} onEdit={editFood} onDelete={removeCustom} onBase={pick.base ? ()=>setPick({ e:pick.base, p:startPick(pick.base, drains[pick.base.key]) }) : null} onGuide={()=>setGuide(true)} onClose={()=>setPick(null)} />}
      {open==="scan" && <React.Suspense fallback={null}><LabelScanSheet onClose={()=>setOpen((o)=>o==="scan"?null:o)} onFill={(v)=>{ setForm({ ...(form||{}), ...Object.fromEntries(Object.entries(v).map(([k,x])=>[k, x==null?"":String(x)])), name:(form&&form.name)||"", scanned:true }); setOpen("add"); }} /></React.Suspense>}
      {open==="add" && <AddFoodSheet init={form} fromLabel={!!form?.scanned} dayLabel={dayLabel} onScan={(cf)=>{ setForm(cf); setOpen("scan"); }} onGuide={()=>setGuide(true)} onClose={()=>{ setOpen(null); setForm(null); }}
        onSave={(entry, eat)=>{ saveCustom(entry, entry.key); setOpen(null); setForm(null); if (eat) setPick({ e:entry, p:startPick(entry) }); }} />}
      {open==="barcode" && <BarcodeSheet barcodes={barcodes||{}} mutate={mutate} customFoods={customs} addFoodsToday={(items)=>addFoodsToday(items, logKey)} onClose={()=>setOpen(null)} />}
      {open==="sets" && <MealSetSheet sets={mealSets||[]} foods={dayFoods} dayLabel={dayLabel} onClose={()=>setOpen(null)} onApply={(items, name)=>{ add(items, `${name} 세트`); setOpen(null); }}
        onMake={(name, items)=>mutate((prev)=>({ ...prev, mealSets:[...(prev.mealSets||[]), { id:uid(), name, items }] }))} onRemove={(st)=>mutate((prev)=>({ ...prev, mealSets:(prev.mealSets||[]).filter(x=>x.id!==st.id) }), `"${st.name}" 세트`)} />}
      {open==="filter" && <FoodFilterSheet catCounts={catCounts} sortedGroups={sortedGroups} sortedCatsOf={sortedCatsOf} group={group} setGroup={setGroup} cat={cat} setCat={setCat} nutri={nutri} setNutri={setNutri} favOnly={favOnly} setFavOnly={setFavOnly}
        favCount={favs.length} customCount={customs.length} resultCount={results.length} onClose={()=>setOpen(null)} onClear={clearFilters} showAll={showAll} setShowAll={(v)=>mutate((prev)=>({ ...prev, foodPrefs:{ ...(prev.foodPrefs||{}), expandAll:v } }))} />}
      {guide && <PortionGuideSheet onClose={()=>setGuide(false)} />}
    </div>
  );
}
