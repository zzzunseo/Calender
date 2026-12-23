// 영양성분표 사진 → 숫자 채우기 시트
// 1) 사진 고르기 → 2) 표 부분 맞추기(자르기) → 3) 인식 → 4) 확인·수정 → "내 음식 등록" 칸에 채움
import { useState, useEffect, useRef } from "react";
import { C, TYPES, tint, num, SheetLayer, sheet, grip, inp, primary, ghost, chip } from "../shared.jsx";
import { basisOptions, scaleNutri } from "./labelOcr.js";

const ACC = "#6BC5F0";
const FIELDS = [
  ["kcal", "열량", "kcal"], ["carbs", "탄수화물", "g"], ["sugar", "당류", "g"], ["protein", "단백질", "g"], ["fat", "지방", "g"],
];

// 자르기 상자 — 네 모서리를 끌어서 표 부분만 남긴다 (0~1 비율)
function CropBox({ src, crop, setCrop }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const onDown = (corner) => (e) => {
    e.preventDefault(); e.stopPropagation();
    drag.current = corner;
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };
  const onMove = (e) => {
    if (!drag.current || !ref.current) return;
    const b = ref.current.getBoundingClientRect();
    const px = Math.min(1, Math.max(0, (e.clientX - b.left) / b.width));
    const py = Math.min(1, Math.max(0, (e.clientY - b.top) / b.height));
    setCrop((c) => {
      let x0 = c.x, y0 = c.y, x1 = c.x + c.w, y1 = c.y + c.h;
      if (drag.current.includes("l")) x0 = Math.min(px, x1 - 0.08);
      if (drag.current.includes("r")) x1 = Math.max(px, x0 + 0.08);
      if (drag.current.includes("t")) y0 = Math.min(py, y1 - 0.08);
      if (drag.current.includes("b")) y1 = Math.max(py, y0 + 0.08);
      return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
    });
  };
  const onUp = () => { drag.current = null; };
  const H = 30;
  const handle = (k, style) => (
    <div onPointerDown={onDown(k)} style={{ position:"absolute", width:H, height:H, margin:-H/2, touchAction:"none", cursor:"grab", ...style,
      display:"flex", alignItems:"center", justifyContent:"center" }}>
      <div style={{ width:16, height:16, borderRadius:"50%", background:ACC, border:"2px solid #fff", boxShadow:"0 1px 4px rgba(0,0,0,.5)" }} />
    </div>
  );
  return (
    <div style={{ textAlign:"center", background:"#000", borderRadius:10, overflow:"hidden" }}>
    <div ref={ref} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
      style={{ position:"relative", display:"inline-block", verticalAlign:"top", userSelect:"none", touchAction:"none", overflow:"hidden" }}>
      {/* 상자 크기 = 사진 크기 (비율 좌표가 사진과 정확히 맞도록 여백 없이) */}
      <img src={src} alt="" draggable={false} style={{ maxWidth:"100%", maxHeight:"52dvh", display:"block" }} />
      {/* 바깥 어둡게 */}
      <div style={{ position:"absolute", inset:0, pointerEvents:"none",
        boxShadow:"0 0 0 9999px rgba(0,0,0,.5)", left:`${crop.x*100}%`, top:`${crop.y*100}%`, width:`${crop.w*100}%`, height:`${crop.h*100}%`,
        border:`2px solid ${ACC}`, boxSizing:"border-box" }} />
      <div style={{ position:"absolute", left:`${crop.x*100}%`, top:`${crop.y*100}%`, width:`${crop.w*100}%`, height:`${crop.h*100}%`, pointerEvents:"none" }}>
        <div style={{ position:"relative", width:"100%", height:"100%", pointerEvents:"none" }}>
          <div style={{ pointerEvents:"auto" }}>
            {handle("tl", { left:0, top:0 })}{handle("tr", { left:"100%", top:0 })}
            {handle("bl", { left:0, top:"100%" })}{handle("br", { left:"100%", top:"100%" })}
          </div>
        </div>
      </div>
    </div>
    </div>
  );
}

function basisText(r) {
  const u = r.totalUnit || "g", pu = r.pieceUnit || "개";
  if (r.basis === "piece") return `1${pu}${r.pieceAmt ? `(${r.pieceAmt}${u})` : ""}당`;
  if (r.basis === "per100") return `100${u}당`;
  if (r.basis === "serving") return `1회 제공량${r.servingAmt ? `(${r.servingAmt}${u})` : ""}당`;
  return `총 내용량${r.pieceCount ? `(${r.pieceCount}${pu} 전부)` : ""}${r.totalAmt ? ` ${r.totalAmt}${u}` : ""}`;
}

export default function LabelScanSheet({ onClose, onFill }) {
  const [step, setStep] = useState("pick");      // pick | crop | read | check | error
  const [imgInfo, setImgInfo] = useState(null);  // { img, url }
  const [crop, setCrop] = useState({ x:0, y:0, w:1, h:1 });
  const [prog, setProg] = useState({ stage:"engine", ratio:0 });
  const [res, setRes] = useState(null);
  const [basisK, setBasisK] = useState(null);
  const [vals, setVals] = useState({});
  const [amt, setAmt] = useState("");
  const [err, setErr] = useState("");
  const [showRaw, setShowRaw] = useState(false);
  const [autoBox, setAutoBox] = useState(false);
  const [lastRes, setLastRes] = useState(null);   // 실패했을 때도 읽은 글자 보여주기
  const camRef = useRef(null), albRef = useRef(null);
  const alive = useRef(true);

  useEffect(()=>()=>{ alive.current = false; if (imgInfo?.url) URL.revokeObjectURL(imgInfo.url);
    import("./runLabelOcr.js").then(m=>m.disposeLabelOcr()).catch(()=>{}); }, []);

  const onFile = async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = "";
    if (!f) return;
    try {
      const { loadImage, guessLabelBox } = await import("./runLabelOcr.js");
      if (imgInfo?.url) URL.revokeObjectURL(imgInfo.url);
      const info = await loadImage(f);
      // 표 자리를 찾으면 자르기 상자를 거기에 맞춰 둔다
      const box = guessLabelBox(info.img);
      setAutoBox(!!box);
      setImgInfo(info); setCrop(box || { x:0, y:0, w:1, h:1 }); setStep("crop"); setErr("");
    } catch (ex) { setErr(ex.message || "사진을 열 수 없어요"); setStep("error"); }
  };

  const run = async () => {
    setStep("read"); setProg({ stage:"engine", ratio:0 });
    try {
      const { readNutritionLabel } = await import("./runLabelOcr.js");
      const r = await readNutritionLabel(imgInfo.img, crop, (p)=>{ if (alive.current) setProg(p); });
      if (!alive.current) return;
      setLastRes(r);
      const opts = basisOptions(r);
      const first = opts[0];
      setRes(r); setBasisK(first?.k || null);
      setVals(scaleNutri(r, first ? first.factor : 1));
      setAmt(first && first.amt ? String(first.amt) : "");
      const found = ["kcal","carbs","protein","fat"].filter(k=>r[k]!=null).length;
      if (found===0) { setErr("영양성분 숫자를 찾지 못했어요."); setStep("error"); return; }
      setStep("check");
    } catch (ex) {
      setErr(/fetch|network|Failed|load/i.test(String(ex?.message||ex))
        ? "인식 엔진을 내려받지 못했어요. 처음 한 번은 인터넷 연결이 필요해요."
        : `인식 중 문제가 생겼어요 (${ex?.message||ex})`);
      setStep("error");
    }
  };

  const opts = res ? basisOptions(res) : [];
  const chooseBasis = (o) => { setBasisK(o.k); setVals(scaleNutri(res, o.factor)); setAmt(o.amt ? String(o.amt) : ""); };
  const est = Math.round(num(vals.carbs)*4 + num(vals.protein)*4 + num(vals.fat)*9);
  const kcalOff = vals.kcal != null && vals.kcal !== "" && Math.abs(est - num(vals.kcal)) > Math.max(25, num(vals.kcal)*0.15);
  const sugarOff = num(vals.sugar) > num(vals.carbs) + 0.5;
  const isMl = res?.totalUnit === "ml";

  const fill = () => {
    onFill({
      protein: vals.protein ?? "", carbs: vals.carbs ?? "", sugar: vals.sugar ?? "", fat: vals.fat ?? "", kcal: vals.kcal ?? "",
      gramsPerServing: amt, liquidMl: isMl ? amt : "",
    });
    onClose();
  };

  const stageText = prog.stage==="engine" ? `인식 엔진 준비 중… ${prog.ratio?Math.round(prog.ratio*100)+"%":""}`
    : prog.stage==="prep" ? "사진 정리 중 (기울기·그림자·표 선)…"
    : prog.stage==="orient" ? "사진 방향 맞추는 중…"
    : prog.pass===2 ? `확인을 위해 다른 방식으로 한 번 더 읽는 중… ${prog.done||0}/${prog.total||0}줄`
    : `글자 읽는 중… ${prog.done||0}/${prog.total||0}줄`;

  return (
    <SheetLayer onClose={onClose}>
      <div onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", marginBottom:10 }}>
            <span style={{ fontSize:15, fontWeight:800 }}>📷 영양성분표로 채우기</span>
            <span style={{ fontSize:10.5, color:C.muted }}>{{pick:"1/4 사진", crop:"2/4 표 맞추기", read:"3/4 인식", check:"4/4 확인", error:""}[step]}</span>
          </div>
        </div>

        <div style={{ flex:"1 1 auto", minHeight:0, overflowY:"auto", overscrollBehavior:"contain", paddingRight:2 }}>
          <input ref={camRef} type="file" accept="image/*" capture="environment" onChange={onFile} style={{ display:"none" }} />
          <input ref={albRef} type="file" accept="image/*" onChange={onFile} style={{ display:"none" }} />

          {step==="pick" && (<>
            <div style={{ fontSize:12, color:C.muted, lineHeight:1.65, marginBottom:12 }}>
              포장지 뒷면 <b style={{color:C.text}}>영양정보 표</b>를 찍어주세요.<br/>
              · 표가 화면을 꽉 채우게, 정면에서, 반사 없이<br/>
              · 인식은 휴대폰 안에서만 해요 (사진이 밖으로 나가지 않아요)<br/>
              · 처음 한 번은 인식 엔진을 내려받아요 (몇 MB)
            </div>
            <button onClick={()=>camRef.current?.click()} style={{...primary(ACC), width:"100%"}}>📷 사진 찍기</button>
            <button onClick={()=>albRef.current?.click()} style={{...ghost, width:"100%", marginTop:8}}>🖼️ 앨범에서 고르기</button>
          </>)}

          {step==="crop" && imgInfo && (<>
            <div style={{ fontSize:12, color:C.muted, marginBottom:8, lineHeight:1.5 }}>
              {autoBox ? <>표 자리를 찾아서 맞춰뒀어요. 다르면 모서리를 끌어 <b style={{color:C.text}}>영양정보 표만</b> 들어오게 고쳐주세요.</>
                : <>모서리를 끌어서 <b style={{color:C.text}}>영양정보 표만</b> 들어오게 맞춰주세요. 포장지 그림이 들어가면 잘 못 읽어요.</>}
            </div>
            <CropBox src={imgInfo.url} crop={crop} setCrop={setCrop} />
            <div style={{ display:"flex", gap:7, marginTop:12 }}>
              <button onClick={()=>setStep("pick")} style={{...ghost, flex:1}}>다시 고르기</button>
              <button onClick={run} style={{...primary(ACC), flex:2}}>인식하기</button>
            </div>
          </>)}

          {step==="read" && (
            <div style={{ padding:"30px 4px" }}>
              <div style={{ fontSize:13, fontWeight:700, marginBottom:10 }}>{stageText}</div>
              <div style={{ height:8, borderRadius:99, background:C.surface2, overflow:"hidden" }}>
                <div style={{ height:"100%", width:`${Math.round((prog.stage==="read" ? 0.15 + 0.85*Math.min(1, prog.ratio||0) : prog.stage==="prep" ? 0.12 : 0.1*(prog.ratio||0))*100)}%`,
                  background:ACC, transition:"width .3s" }} />
              </div>
              <div style={{ fontSize:10.5, color:C.muted, marginTop:10, lineHeight:1.5 }}>보통 5~20초 걸려요. 처음엔 엔진을 내려받느라 조금 더 걸려요.</div>
            </div>
          )}

          {step==="error" && (<>
            <div style={{ fontSize:12.5, color:C.danger || "#FF6B6B", lineHeight:1.6, padding:"10px 0 4px", fontWeight:700 }}>{err}</div>
            <div style={{ fontSize:11.5, color:C.muted, lineHeight:1.65, marginBottom:10 }}>
              이렇게 해보세요:<br/>
              · 자르기 상자를 <b style={{color:C.text}}>표 테두리에 딱 맞게</b> (제목 "영양정보"부터 마지막 줄까지)<br/>
              · 휴대폰을 포장지와 <b style={{color:C.text}}>평행하게</b>, 가까이서 초점 맞춰 찍기<br/>
              · 비닐 반사가 생기면 각도를 살짝 바꾸기
            </div>
            {lastRes?.preview && (
              <details style={{ marginBottom:10 }}>
                <summary style={{ fontSize:11, color:C.muted, cursor:"pointer", fontWeight:700 }}>앱이 본 화면·읽은 글자</summary>
                <img src={lastRes.preview} alt="" style={{ width:"100%", borderRadius:8, border:`1px solid ${C.line}`, marginTop:6 }} />
                <pre style={{ fontSize:10, color:C.muted, whiteSpace:"pre-wrap", lineHeight:1.45, background:C.surface2, borderRadius:8, padding:8, marginTop:6 }}>{(lastRes.raw||[]).join("\n") || "(읽은 글자 없음)"}</pre>
              </details>
            )}
            <div style={{ display:"flex", gap:7 }}>
              {imgInfo && <button onClick={()=>setStep("crop")} style={{...ghost, flex:1}}>표 다시 맞추기</button>}
              <button onClick={()=>setStep("pick")} style={{...primary(ACC), flex:1}}>다시 찍기</button>
            </div>
          </>)}

          {step==="check" && res && (<>
            <div style={{ fontSize:11.5, color:C.muted, lineHeight:1.55, marginBottom:10 }}>
              읽은 값이에요. <b style={{color:"#FFC24B"}}>노란 칸</b>은 확인이 필요해요. 틀린 숫자는 바로 고쳐주세요.
            </div>
            {opts.length>1 && (<>
              <div style={{ fontSize:11, color:C.muted, fontWeight:700, marginBottom:4 }}>1인분으로 저장할 기준</div>
              <div style={{ fontSize:11, color:C.muted, lineHeight:1.5, marginBottom:6 }}>
                성분표 숫자는 <b style={{color:C.text}}>{basisText(res)}</b> 기준이에요.
                {res.pieceCount ? <> {res.pieceCount}{res.pieceUnit||"개"} 든 제품이라 1{res.pieceUnit||"개"}로 저장하면 나중에 "2{res.pieceUnit||"개"}"처럼 기록할 수 있어요.</> : null}
              </div>
              <div style={{ display:"flex", gap:5, flexWrap:"wrap", marginBottom:10 }}>
                {opts.map(o=>(
                  <button key={o.k} onClick={()=>chooseBasis(o)} style={{...chip(basisK===o.k, ACC), padding:"6px 11px", fontSize:11.5}}>{o.label}</button>
                ))}
              </div>
            </>)}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:7 }}>
              {FIELDS.map(([k,label,unit])=>{
                const why = res.unsure?.[k] && basisK ? res.unsure[k] : null;
                const bad = why || (k==="kcal" && kcalOff) || ((k==="sugar"||k==="carbs") && sugarOff);
                return (
                  <label key={k} style={{ display:"block", background: bad?tint("#FFC24B",0.12):C.surface2, border:`1px solid ${bad?"#FFC24B":C.line}`, borderRadius:10, padding:"7px 10px" }}>
                    <div style={{ display:"flex", justifyContent:"space-between", fontSize:10.5, color: bad?"#FFC24B":C.muted, fontWeight:700 }}>
                      <span>{label}</span><span>{why || (k==="kcal"&&kcalOff ? `계산 ${est}` : (k==="sugar"&&sugarOff ? "탄수보다 큼" : unit))}</span>
                    </div>
                    <input value={vals[k] ?? ""} inputMode="decimal"
                      onChange={(e)=>setVals({...vals, [k]: e.target.value.replace(/[^0-9.]/g,"")})}
                      style={{ background:"transparent", border:"none", outline:"none", color:C.text, fontSize:17, fontWeight:800, width:"100%", padding:"2px 0 0" }} />
                  </label>
                );
              })}
              <label style={{ display:"block", background:C.surface2, border:`1px solid ${C.line}`, borderRadius:10, padding:"7px 10px" }}>
                <div style={{ fontSize:10.5, color:C.muted, fontWeight:700 }}>1인분 무게 ({isMl?"ml":"g"})</div>
                <input value={amt} inputMode="decimal" placeholder="모르면 비워두기" onChange={(e)=>setAmt(e.target.value.replace(/[^0-9.]/g,""))}
                  style={{ background:"transparent", border:"none", outline:"none", color:C.text, fontSize:17, fontWeight:800, width:"100%", padding:"2px 0 0" }} />
              </label>
            </div>
            {kcalOff && (
              <div style={{ fontSize:11, color:"#FFC24B", marginTop:8, lineHeight:1.5 }}>
                탄·단·지로 계산하면 {est}kcal인데 열량은 {vals.kcal}kcal로 읽혔어요. 어느 한 칸이 틀렸을 수 있어요.
              </div>
            )}
            <button onClick={()=>setShowRaw(v=>!v)} style={{ background:"none", border:"none", color:C.muted, fontSize:11, fontWeight:700, cursor:"pointer", padding:"10px 0 0" }}>
              {showRaw?"▴ 읽은 글자 닫기":"▾ 읽은 글자 보기"}
            </button>
            {showRaw && (
              <div style={{ marginTop:6 }}>
                <img src={res.preview} alt="" style={{ width:"100%", borderRadius:8, border:`1px solid ${C.line}` }} />
                <pre style={{ fontSize:10, color:C.muted, whiteSpace:"pre-wrap", lineHeight:1.45, background:C.surface2, borderRadius:8, padding:8, marginTop:6 }}>{res.raw.join("\n")}</pre>
              </div>
            )}
          </>)}
          <div style={{ height:8 }} />
        </div>

        {step==="check" && (
          <div style={{ flexShrink:0, display:"flex", gap:8, padding:"12px 0 calc(14px + env(safe-area-inset-bottom))", borderTop:`1px solid ${C.line}`, background:C.surface }}>
            <button onClick={()=>setStep("crop")} style={{...ghost, flex:1}}>다시 인식</button>
            <button onClick={fill} style={{...primary(TYPES.legs.color), flex:2}}>이 값으로 채우기</button>
          </div>
        )}
        {step!=="check" && (
          <div style={{ flexShrink:0, padding:"10px 0 calc(14px + env(safe-area-inset-bottom))" }}>
            <button onClick={onClose} style={{...ghost, width:"100%"}}>닫기</button>
          </div>
        )}
      </div>
    </SheetLayer>
  );
}
