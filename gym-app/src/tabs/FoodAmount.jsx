// 이미 기록한 음식의 양 바꾸기 — 오늘 탭에서 펼친 음식과 캘린더 하루 창이 같이 쓴다.
// 누르는 대로 바로 기록이 바뀐다. 국물·부위처럼 고를 게 더 있는 음식은 음식 탭과 같은 창을 연다.
import { useState, useMemo } from "react";
import { C, num } from "../shared.jsx";
import { PickSheet, Stepper } from "./FoodPick.jsx";
import { foodIndex, reopen, toFood, pickResult, countWord, unitOf, isGram, optionNames } from "../foodPick.js";

const sign = (f) => [f.name, f.kcal, f.protein, f.carbs, f.sugar, f.fat, f.liquidMl].join("|");
const round2 = (v) => Math.round(v * 100) / 100;

export function FoodAmount({ food, customFoods, onChange, eaten, kcalGoal, proteinGoal }) {
  const index = useMemo(()=>foodIndex(customFoods), [customFoods]);
  const read = ()=>{ const { e, p } = reopen(food, index, true); return { e, p, sig:sign(food) }; };
  const [st, setSt] = useState(read);
  // 어느 단위로 고칠지 — 무게로 적은 음식은 무게, 개수로 적은 음식은 개수
  const [unit, setUnit] = useState(()=> isGram(st.e) || String(st.p.g).trim() !== "" ? "g" : "n");
  const [text, setText] = useState(null);   // 직접 치는 중인 글자. 지우고 다시 치는 동안 기록이 0이 되지 않게 따로 둔다
  const [more, setMore] = useState(false);
  // 수치 수정처럼 밖에서 기록이 바뀌었으면 다시 읽는다. 우리가 바꾼 거면 처음 읽은 값으로 계속 계산해서 반올림이 쌓이지 않는다
  let cur = st;
  if (st.sig !== sign(food)) { cur = read(); setSt(cur); }
  const { e, p } = cur, r = pickResult(e, p), byG = unit==="g" && r.per>0;

  const apply = (np, ne=e)=>{
    const { id:_, ...next } = toFood(ne, np, food.id);
    setSt({ e:ne, p:np, sig:sign(next) });
    onChange({ sel:undefined, ...next });
  };
  const at = (v)=> byG ? { ...p, g:String(v) } : { ...p, g:"", n:String(v) };
  const step = (d)=>{
    setText(null);
    if (byG) { const c = r.grams, s = r.per<=60 || c<60 || (c===60 && d<0) ? 5 : 10; apply(at(Math.max(5, (d>0 ? Math.floor(c/s) : Math.ceil(c/s))*s + d*s))); }
    else { const c = round2(r.m), s = (d>0 ? c<1 : c<=1) ? 0.25 : 0.5; apply(at(Math.max(0.25, round2(c + d*s)))); }
  };
  const type = (v)=>{ setText(v); if (num(v)>0) apply(at(v)); };
  const gWord = e.plain ? e.plainUnit || "g" : unitOf(e), nWord = e.plain ? e.plainWord || "배" : countWord(e);
  const canSwitch = r.per>0 && !isGram(e) && !e.plain, names = optionNames(e);
  return (
    <div style={{ marginTop:12 }}>
      <div style={{ display:"flex", gap:8 }}>
        <Stepper name="먹은 양" value={text ?? String(byG ? r.grams : round2(r.m))} unit={byG ? gWord : nWord} onType={type} onStep={step} onDone={()=>setText(null)} />
        {canSwitch && <button onClick={()=>{ setText(null); setUnit(byG?"n":"g"); }} style={{ flexShrink:0, height:52, padding:"0 13px", border:"none", borderRadius:8, background:C.surface2, color:C.text, fontSize:14, fontWeight:600, cursor:"pointer", whiteSpace:"nowrap" }}>{byG ? nWord : gWord} 단위로</button>}
      </div>
      {names.length>0 && <button onClick={()=>setMore(true)} style={{ minHeight:44, padding:"0 2px", border:"none", background:"none", color:C.accent, fontSize:14, fontWeight:600, cursor:"pointer" }}>{names.slice(0,3).join(", ")} 바꾸기</button>}
      {more && <PickSheet replace start={{ e, p }} eaten={eaten || { kcal:0, protein:0 }} kcalGoal={kcalGoal ?? null} proteinGoal={proteinGoal ?? null}
        onAdd={(_, ne, np)=>{ setText(null); apply(np, ne); setUnit(isGram(ne) || String(np.g).trim() !== "" ? "g" : "n"); setMore(false); }} onClose={()=>setMore(false)} />}
    </div>
  );
}
