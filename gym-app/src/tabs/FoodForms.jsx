// 음식 탭에서 여는 창들 — 직접 등록(성분표로 채우기), 영양성분 고치기, 종류로 찾기, 식단 세트, 양 재는 법
import { useState } from "react";
import { C, disp, tint, num, uid, SheetLayer, ConfirmX, sheet, grip, inp, primary, ghost, chip } from "../shared.jsx";
import { Icon } from "../icons.jsx";
import { InfoSheet } from "./ListSheet.jsx";
import { makeCustomEntry, gramsPerServing, guessCatFromName, CATEGORIES, HAND_GUIDE, CONTAINER_GUIDE, CAT_PORTION_HINT, NUTRI_FILTERS, catIcon } from "../foodDB.js";
import { servingText } from "../foodPick.js";

// ================= 내 음식 등록 =================
// init: 성분표에서 읽은 값이나 검색하던 이름. 저장하면 바로 먹은 양을 고를 수 있다.
export function AddFoodSheet({ init, fromLabel, dayLabel, onSave, onScan, onGuide, onClose }) {
  const [cf, setCf] = useState({ name:"", cat:"", protein:"", carbs:"", sugar:"", fat:"", kcal:"", liquidMl:"", fixedLiquid:false, gramsPerServing:"", ...init });
  const [more, setMore] = useState(false);
  const guess = guessCatFromName(cf.name), cat = cf.cat || (CATEGORIES.includes(guess) ? guess : "기타");
  const ok = cf.name.trim() && (num(cf.kcal)>0 || num(cf.protein)>0);
  const field = (k, label, unit) => (
    <label key={k} style={{ display:"block", background:C.surface2, borderRadius:8, padding:"8px 12px 6px" }}>
      <span style={{ display:"flex", justifyContent:"space-between", fontSize:13, color:C.muted }}><span>{label}</span><span>{unit}</span></span>
      <input value={cf[k]} inputMode="decimal" placeholder="0" onChange={(e)=>setCf({ ...cf, [k]:e.target.value.replace(/[^0-9.]/g,"") })}
        style={{ ...disp, display:"block", width:"100%", boxSizing:"border-box", border:"none", outline:"none", background:"none", color:C.text, fontSize:22, padding:"2px 0 0" }} />
    </label>
  );
  const save = (eat) => onSave(makeCustomEntry({ name:cf.name.trim(), cat, protein:num(cf.protein), carbs:num(cf.carbs), sugar:num(cf.sugar), fat:num(cf.fat), kcal:num(cf.kcal), liquidMl:num(cf.liquidMl), fixedLiquid:cf.fixedLiquid, gramsPerServing:num(cf.gramsPerServing) }), eat);
  const small = { fontSize:14, color:C.muted, lineHeight:1.5, wordBreak:"keep-all" };
  return (
    <SheetLayer onClose={onClose}>
      <div role="dialog" aria-label="내 음식 등록" onClick={(e)=>e.stopPropagation()} style={{ ...sheet, maxHeight:"94dvh" }}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ ...disp, fontSize:24 }}>내 음식 등록</span>
            <button onClick={onClose} aria-label="닫기" style={{ width:44, height:44, marginRight:-10, border:"none", background:"none", color:C.muted, fontSize:22, cursor:"pointer" }}>×</button>
          </div>
        </div>
        <div style={{ overflowY:"auto", flex:1, minHeight:0, overscrollBehavior:"contain", paddingBottom:20 }}>
          {fromLabel ? <p style={{ ...small, color:C.text, margin:"4px 0 0" }}>성분표에서 읽은 값을 채웠어요. 이름만 적으면 돼요.</p>
            : <button onClick={()=>onScan(cf)} style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:8, width:"100%", height:50, marginTop:8, border:"none", borderRadius:8, background:C.surface2, color:C.text, fontSize:16, fontWeight:600, cursor:"pointer" }}><Icon name="camera" size={20} stroke={2} /> 성분표 찍어서 채우기</button>}
          <input value={cf.name} autoFocus={!!fromLabel} onChange={(e)=>setCf({ ...cf, name:e.target.value })} aria-label="음식 이름" className="on-white" placeholder="음식 이름 (엄마표 닭갈비)"
            style={{ width:"100%", boxSizing:"border-box", height:52, marginTop:14, border:"none", borderRadius:8, outline:"none", background:"#FFFFFF", color:C.ink, fontSize:17, fontWeight:600, padding:"0 14px" }} />
          <div style={{ fontSize:15, fontWeight:600, margin:"20px 0 8px" }}>영양성분 <span style={{ fontWeight:400, fontSize:14, color:C.muted }}>1인분 기준</span></div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
            {field("kcal","칼로리","kcal")}{field("protein","단백질","g")}{field("carbs","탄수","g")}{field("sugar","당","g")}{field("fat","지방","g")}{field("gramsPerServing","1인분 무게","g")}
          </div>
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, marginTop:6 }}>
            <span style={small}>무게를 적으면 나중에 g으로도 넣을 수 있어요.</span>
            <button onClick={onGuide} style={{ minHeight:44, border:"none", background:"none", color:C.accent, fontSize:14, fontWeight:600, cursor:"pointer", padding:0, flexShrink:0 }}>양 재는 법</button>
          </div>

          <button onClick={()=>setMore(v=>!v)} aria-expanded={more} style={{ display:"flex", alignItems:"center", gap:8, width:"100%", minHeight:52, marginTop:8, padding:"6px 2px", border:"none", borderTop:`1px solid ${C.line}`, background:"none", color:C.text, fontSize:16, textAlign:"left", cursor:"pointer" }}>
            <span style={{ flex:1, fontWeight:600 }}>종류, 음료 수분</span><span style={{ fontSize:15, color:C.muted }}>{cat}{num(cf.liquidMl)>0?`, ${num(cf.liquidMl)}ml`:""}</span><span aria-hidden="true" style={{ color:C.steel }}>{more?"▴":"▾"}</span>
          </button>
          {more && (<>
            <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:6 }}>
              {CATEGORIES.map((c)=><button key={c} aria-pressed={cat===c} onClick={()=>setCf({ ...cf, cat:c })} style={{ ...chip(cat===c, C.accent), minHeight:42, fontSize:14 }}>{c}</button>)}
            </div>
            {CAT_PORTION_HINT[cat] && <p style={{ ...small, margin:"10px 0 0" }}>{cat} 1인분은 보통 {CAT_PORTION_HINT[cat]}</p>}
            <div style={{ fontSize:15, fontWeight:600, margin:"18px 0 8px" }}>음료일 때 수분 <span style={{ fontWeight:400, fontSize:14, color:C.muted }}>물 기록에 같이 들어가요</span></div>
            <div style={{ display:"grid", gridTemplateColumns:"1.4fr repeat(3, 1fr)", gap:6, alignItems:"stretch" }}>
              {field("liquidMl","수분","ml")}
              {[250,355,500].map((ml)=><button key={ml} onClick={()=>setCf({ ...cf, liquidMl:String(ml) })} style={{ ...chip(String(ml)===String(cf.liquidMl), C.info), padding:0, fontSize:15 }}>{ml}</button>)}
            </div>
            {num(cf.liquidMl)>0 && (
              <label style={{ display:"flex", alignItems:"center", gap:10, minHeight:48, marginTop:6, fontSize:15, cursor:"pointer" }}>
                <input type="checkbox" checked={!!cf.fixedLiquid} onChange={(e)=>setCf({ ...cf, fixedLiquid:e.target.checked })} style={{ width:20, height:20, margin:0, accentColor:C.info }} />
                양이 늘어도 물은 {num(cf.liquidMl)}ml 그대로
              </label>
            )}
          </>)}
        </div>
        <div style={{ flexShrink:0, display:"flex", gap:8, borderTop:`1px solid ${C.line}`, padding:"12px 0 calc(14px + env(safe-area-inset-bottom))" }}>
          <button disabled={!ok} onClick={()=>save(false)} style={{ ...ghost, height:54, padding:"0 16px", fontSize:16, opacity:ok?1:0.45 }}>저장만</button>
          <button disabled={!ok} onClick={()=>save(true)} style={{ flex:1, height:54, border:"none", borderRadius:8, background:"#FFFFFF", color:C.ink, fontSize:16, fontWeight:700, cursor:"pointer", opacity:ok?1:0.45 }}>저장하고 {dayLabel} 먹은 양 고르기</button>
        </div>
      </div>
    </SheetLayer>
  );
}

// ================= 식단 세트 =================
// 매일 같은 조합(아침 세트 등)을 한 번에 넣는다. 그날 먹은 걸 그대로 세트로 저장할 수도 있다.
export function MealSetSheet({ sets, foods, dayLabel, onApply, onMake, onRemove, onClose }) {
  const [make, setMake] = useState(false);
  const [name, setName] = useState("");
  const sum = (items, k)=> Math.round(items.reduce((s,f)=>s+num(f[k]),0));
  const save = ()=>{ onMake(name.trim(), foods.map(f=>({ name:f.name, protein:num(f.protein), carbs:num(f.carbs), sugar:num(f.sugar), fat:num(f.fat), kcal:num(f.kcal), liquidMl:num(f.liquidMl)||0 }))); setName(""); setMake(false); };
  return (
    <InfoSheet title="식단 세트" onClose={onClose}>
      {sets.length===0 && <p style={{ fontSize:15, color:C.muted, lineHeight:1.55, margin:"6px 0 0" }}>매일 같이 먹는 것들을 묶어 두면 한 번에 넣을 수 있어요.</p>}
      {sets.map((st)=>(
        <div key={st.id} style={{ display:"flex", alignItems:"center", gap:8, padding:"14px 0", borderBottom:`1px solid ${C.line}` }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:17, fontWeight:600 }}>{st.name}</div>
            <div style={{ fontSize:14, color:C.muted, marginTop:3 }}>{sum(st.items,"kcal").toLocaleString("ko-KR")}kcal, 단백질 {sum(st.items,"protein")}g, 당 {sum(st.items,"sugar")}g</div>
            <div style={{ fontSize:14, color:C.muted, marginTop:2, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{st.items.map(f=>f.name).join(", ")}</div>
          </div>
          <button onClick={()=>onApply(st.items.map(f=>({ ...f, id:uid() })), st.name)} style={{ ...primary("#FFFFFF"), minHeight:46, padding:"0 16px", fontSize:15, flexShrink:0 }}>넣기</button>
          <ConfirmX onConfirm={()=>onRemove(st)} label="지우기" />
        </div>
      ))}
      {!foods.length ? <p style={{ fontSize:14, color:C.muted, lineHeight:1.55, margin:"16px 0 0" }}>{dayLabel} 먹은 음식을 넣으면 그대로 세트로 저장할 수 있어요.</p>
        : !make ? <button onClick={()=>setMake(true)} style={{ ...ghost, width:"100%", height:52, marginTop:18, fontSize:16 }}>{dayLabel} 먹은 {foods.length}개를 세트로 저장</button>
        : (
          <div style={{ display:"flex", gap:8, marginTop:18 }}>
            <input value={name} autoFocus onChange={(e)=>setName(e.target.value)} aria-label="세트 이름" placeholder="아침 세트" style={{ ...inp, flex:1, minWidth:0, height:52, boxSizing:"border-box", fontSize:16 }} />
            <button disabled={!name.trim()} onClick={save} style={{ ...primary("#FFFFFF"), height:52, padding:"0 20px", fontSize:16, opacity:name.trim()?1:0.45 }}>저장</button>
          </div>
        )}
    </InfoSheet>
  );
}

// ================= 영양성분 고치기 =================
// 음식 DB 항목 편집 폼 (이름·영양·수분 수정 → override 저장)

export function DBFoodEdit({ entry, onSave, onCancel }) {
  const [v, setV] = useState({
    key: entry.key, protein:String(num(entry.protein)), carbs:String(num(entry.carbs)),
    sugar:String(num(entry.sugar)), fat:String(num(entry.fat)), kcal:String(num(entry.kcal)),
    liquidMl:String(num(entry.liquidMl)), fixedLiquid: !!entry.fixedLiquid,
    gramsPerServing: entry.gramsPerServing ? String(entry.gramsPerServing) : "",
  });
  const F = (label, key, wide) => (
    <div style={{ flex:wide?"1 1 100%":1, minWidth:60 }}>
      <div style={{ fontSize:13, color:C.muted, marginBottom:4 }}>{label}</div>
      <input value={v[key]} onChange={(ev)=>setV({...v,[key]:ev.target.value})} inputMode={key==="key"?"text":"decimal"}
        style={{...inp, width:"100%", boxSizing:"border-box", padding:"8px 10px", height:46, fontSize:16}} />
    </div>
  );
  return (
    <div style={{ paddingTop:14 }}>
      <div style={{ fontSize:15, fontWeight:600, marginBottom:10 }}>영양성분 고치기 <span style={{ fontWeight:400, fontSize:14, color:C.muted }}>{servingText(entry)} 기준</span></div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>{F("이름","key",true)}</div>
      <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:7 }}>
        {F("단백질 g","protein")}{F("탄수 g","carbs")}{F("당류 g","sugar")}
      </div>
      <div style={{ display:"flex", gap:6, marginTop:7 }}>
        {F("지방 g","fat")}{F("칼로리","kcal")}{F("수분 ml","liquidMl")}
      </div>
      <div style={{ marginTop:9, padding:"9px 11px", borderRadius:6, background:C.surface2, border:"none" }}>
        <div style={{ display:"flex", alignItems:"center", gap:8 }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:15, fontWeight:700, color: num(v.gramsPerServing)>0?C.good:C.text }}>1인분 무게</div>
            <div style={{ fontSize:13, color:C.muted, marginTop:2, lineHeight:1.45 }}>
              {entry.unit==="gram" ? `"1인분"이라고 적으면 ${num(v.gramsPerServing) || entry.baseQty}g으로 계산해요` : num(v.gramsPerServing)>0
                ? `위 영양성분이 ${num(v.gramsPerServing)}g 기준이에요`
                : `미지정 — 지금은 ≈${gramsPerServing(entry)}g로 어림잡는 중`}
            </div>
          </div>
          <div style={{ width:76, flexShrink:0 }}>
            <input value={v.gramsPerServing} onChange={(ev)=>setV({...v, gramsPerServing:ev.target.value.replace(/[^0-9.]/g,"")})}
              inputMode="decimal" placeholder="예: 25"
              style={{...inp, width:"100%", boxSizing:"border-box", padding:"8px", fontSize:16, textAlign:"center", background:C.surface}} />
          </div>
        </div>
      </div>
      {num(v.liquidMl)>0 && (
        <div onClick={()=>setV({...v, fixedLiquid:!v.fixedLiquid})}
          style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, marginTop:8, padding:"9px 11px", borderRadius:6, cursor:"pointer",
            background: v.fixedLiquid?tint("#6FB9F2",0.13):C.surface2, border:`1.5px solid ${v.fixedLiquid?"#6FB9F2":"transparent"}` }}>
          <div style={{ flex:1, minWidth:0 }}>
            <div style={{ fontSize:15, fontWeight:700, color: v.fixedLiquid?"#6FB9F2":C.text }}>수분 고정</div>
            <div style={{ fontSize:13, color:C.muted, marginTop:2, lineHeight:1.45 }}>보충제처럼 인분이 늘어도 물은 {num(v.liquidMl)}ml 그대로 반영</div>
          </div>
          <div style={{ width:38, height:22, borderRadius:99, flexShrink:0, background: v.fixedLiquid?"#6FB9F2":C.line, position:"relative", transition:"background .2s" }}>
            <div style={{ width:18, height:18, borderRadius:"50%", background:"#fff", position:"absolute", top:2, left: v.fixedLiquid?18:2, transition:"left .2s" }} />
          </div>
        </div>
      )}
      <div style={{ fontSize:13, color:C.muted, marginTop:10, lineHeight:1.5 }}>
        수정하면 내 음식으로 저장돼서, 다음부터 검색·기록할 때 이 값이 쓰여요.
      </div>
      <div style={{ display:"flex", gap:8, marginTop:10 }}>
        <button onClick={onCancel} style={{...ghost, flex:1, minHeight:50, fontSize:16}}>취소</button>
        <button onClick={()=>onSave({ key:v.key.trim()||entry.key, protein:num(v.protein), carbs:num(v.carbs), sugar:num(v.sugar), fat:num(v.fat), kcal:num(v.kcal), liquidMl:num(v.liquidMl), fixedLiquid:v.fixedLiquid, gramsPerServing:num(v.gramsPerServing) })}
          style={{...primary("#FFFFFF"), flex:2, minHeight:50, fontSize:16}}>저장</button>
      </div>
    </div>
  );
}

// ================= 종류로 찾기 =================
export function FoodFilterSheet({ catCounts, sortedGroups, sortedCatsOf, group, setGroup, cat, setCat,
  nutri, setNutri, favOnly, setFavOnly, favCount, customCount, resultCount, onClose, onClear, showAll, setShowAll }) {
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:12 }}>
            <span style={{ ...disp, fontSize:22 }}>종류로 찾기</span>
            <span style={{ fontSize:12, color:C.muted }}>{resultCount}개 표시 중</span>
          </div>
        </div>

        <div style={{ flex:"1 1 auto", minHeight:0, overflowY:"auto", paddingRight:2, overscrollBehavior:"contain" }}>
          {/* 내 목록 */}
          {(favCount>0 || customCount>0) && (<>
            <div style={{ fontSize:12, fontWeight:700, color:C.muted, marginBottom:7 }}>내 목록</div>
            <div style={{ display:"flex", gap:6, marginBottom:16 }}>
              {favCount>0 && (
                <button onClick={()=>{ setFavOnly(!favOnly); setNutri(null); }}
                  style={{...chip(favOnly, "#F7C325"), flex:1, padding:"9px 0", fontSize:13}}>★ 즐겨찾기 {favCount}</button>
              )}
              {customCount>0 && (
                <button onClick={()=>{ setCat(cat==="내 음식"?null:"내 음식"); setGroup(null); }}
                  style={{...chip(cat==="내 음식", C.good), flex:1, padding:"9px 0", fontSize:13}}>내 음식 {customCount}</button>
              )}
            </div>
          </>)}

          {/* 영양 기준 */}
          <div style={{ fontSize:12, fontWeight:700, color:C.muted, marginBottom:7 }}>영양 기준</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
            {NUTRI_FILTERS.map((f)=>{
              const on = nutri===f.key;
              return (
                <button key={f.key} onClick={()=>{ setNutri(on?null:f.key); setFavOnly(false); }}
                  style={{ padding:"10px 9px", borderRadius:6, cursor:"pointer", textAlign:"left",
                    border:`1.5px solid ${on?f.color:"transparent"}`, background:on?tint(f.color,0.14):C.surface2,
                    color: on?f.color:C.text }}>
                  <div style={{ fontSize:13, fontWeight:700 }}>{f.icon} {f.label}</div>
                  <div style={{ fontSize:11, color:C.muted, marginTop:2, lineHeight:1.4 }}>{f.desc}</div>
                </button>
              );
            })}
          </div>

          {/* 분류 */}
          <div style={{ fontSize:12, fontWeight:700, color:C.muted, margin:"18px 0 7px" }}>
            분류 <span style={{ fontWeight:600, opacity:0.75 }}>· 자주 쓰는 순</span>
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
            {sortedGroups.map((g)=>{
              const open = group===g.key;
              const total = g.cats.reduce((n,c)=>n+(catCounts[c]||0),0);
              return (
                <div key={g.key}>
                  <button onClick={()=>{ setGroup(open?null:g.key); setCat(null); }}
                    style={{ width:"100%", display:"flex", alignItems:"center", gap:9, padding:"11px 12px",
                      borderRadius:6, cursor:"pointer", textAlign:"left",
                      border:`1.5px solid ${open?g.color:"transparent"}`,
                      background: open?tint(g.color,0.13):C.surface2 }}>
                    <span style={{ fontSize:18, flexShrink:0 }}>{g.icon}</span>
                    <span style={{ flex:1, fontSize:14, fontWeight:700, color:open?g.color:C.text }}>{g.key}</span>
                    <span style={{ fontSize:11, color:C.muted }}>{total}</span>
                    <span style={{ fontSize:11, color:C.muted }}>{open?"▴":"▾"}</span>
                  </button>
                  {open && (
                    <div style={{ display:"flex", gap:5, flexWrap:"wrap", padding:"8px 4px 2px" }}>
                      {sortedCatsOf(g.key).map((c)=>(
                        <button key={c} onClick={()=>setCat(cat===c?null:c)}
                          style={{...chip(cat===c, g.color), padding:"6px 11px", fontSize:12}}>
                          {catIcon(c)} {c} <span style={{ opacity:0.6 }}>{catCounts[c]}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <label style={{ display:"flex", alignItems:"center", gap:10, minHeight:48, marginTop:10, fontSize:15, cursor:"pointer" }}>
            <input type="checkbox" checked={showAll} onChange={(e)=>setShowAll(e.target.checked)} style={{ width:20, height:20, margin:0, accentColor:C.accent }} />
            목록에 탄수·지방도 보기
          </label>
          <div style={{ height:8 }} />
        </div>

        <div style={{ flexShrink:0, display:"flex", gap:8, padding:"12px 0 calc(14px + env(safe-area-inset-bottom))",
          borderTop:`1px solid ${C.line}`, background:C.surface }}>
          <button onClick={onClear} style={{...ghost, flex:1}}>초기화</button>
          <button onClick={onClose} style={{...primary(C.accent), flex:2}}>{resultCount}개 보기</button>
        </div>
      </div>
    </SheetLayer>
  );
}

// ================= 양 재는 법 =================
export function PortionGuideSheet({ onClose }) {
  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ fontSize:16, fontWeight:700 }}>얼마나 먹었는지 재는 법</div>
          <div style={{ fontSize:12, color:C.muted, marginTop:4, marginBottom:12 }}>
            저울이 없어도 손과 그릇으로 꽤 정확하게 어림할 수 있어요.
          </div>
        </div>

        <div style={{ flex:"1 1 auto", minHeight:0, overflowY:"auto", paddingRight:2, overscrollBehavior:"contain" }}>
          {/* 손 기준 */}
          <div style={{ fontSize:13, fontWeight:700, color:C.accent, marginBottom:8 }}>손으로 재기</div>
          <div style={{ fontSize:11, color:C.muted, marginBottom:9, lineHeight:1.5 }}>
            손은 항상 가지고 다니고 체격에 비례해서, 개인 기준으로 쓰기 좋아요.
          </div>
          <div style={{ display:"flex", flexDirection:"column", gap:7 }}>
            {HAND_GUIDE.map((h)=>(
              <div key={h.name} style={{ display:"flex", gap:11, alignItems:"flex-start",
                background:C.surface2, borderRadius:6, padding:"11px 12px" }}>
                <span style={{ fontSize:22, lineHeight:1.1, flexShrink:0 }}>{h.icon}</span>
                <div style={{ minWidth:0 }}>
                  <div style={{ fontSize:13, fontWeight:700 }}>{h.name} = {h.amount}</div>
                  <div style={{ fontSize:11, color:C.muted, marginTop:3, lineHeight:1.5 }}>{h.note}</div>
                </div>
              </div>
            ))}
          </div>

          {/* 그릇 기준 */}
          <div style={{ fontSize:13, fontWeight:700, color:C.info, margin:"18px 0 8px" }}>집에 있는 그릇으로 재기</div>
          <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7 }}>
            {CONTAINER_GUIDE.map((c)=>(
              <div key={c.name} style={{ background:C.surface2, borderRadius:6, padding:"10px 11px" }}>
                <div style={{ fontSize:12, fontWeight:600 }}>{c.name}</div>
                <div style={{ fontSize:12, color:C.info, fontWeight:700, marginTop:3 }}>{c.amount}</div>
              </div>
            ))}
          </div>

          {/* 카테고리별 1인분 */}
          <div style={{ fontSize:13, fontWeight:700, color:C.good, margin:"18px 0 8px" }}>보통 1인분은 이 정도</div>
          <div style={{ display:"flex", flexDirection:"column", gap:5 }}>
            {Object.entries(CAT_PORTION_HINT).map(([cat,hint])=>(
              <div key={cat} style={{ display:"flex", gap:9, alignItems:"baseline", padding:"7px 0",
                borderBottom:`1px solid ${C.line}` }}>
                <span style={{ fontSize:12, fontWeight:600, width:82, flexShrink:0 }}>{cat}</span>
                <span style={{ fontSize:12, color:C.muted, lineHeight:1.5 }}>{hint}</span>
              </div>
            ))}
          </div>

          <div style={{ marginTop:16, padding:"12px 13px", borderRadius:6, background:tint(C.accent,0.09),
            border:`1px solid ${tint(C.accent,0.3)}` }}>
            <div style={{ fontSize:12, fontWeight:700, color:C.accent, marginBottom:5 }}>정확도보다 꾸준함</div>
            <div style={{ fontSize:12, color:C.muted, lineHeight:1.65 }}>
              매번 정확히 재려다 지쳐서 기록을 놓치는 게 더 손해예요.
              같은 기준으로 꾸준히 어림잡으면, 오차가 일정해서 <b style={{color:C.text}}>추세는 정확하게</b> 나와요.
              자주 먹는 음식만 한 번 저울로 재서 등록해두면 그다음부터는 편해져요.
            </div>
          </div>
          <div style={{ height:8 }} />
        </div>

        <div style={{ flexShrink:0, padding:"12px 0 calc(14px + env(safe-area-inset-bottom))",
          borderTop:`1px solid ${C.line}`, background:C.surface }}>
          <button onClick={onClose} style={{...primary(C.accent), width:"100%"}}>닫기</button>
        </div>
      </div>
    </SheetLayer>
  );
}

