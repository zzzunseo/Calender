import React, { useState, useEffect, useRef } from "react";
import { TYPES, STUDY_ACCENT, C, keyOf, todayKey, uid, tint, num, normalize, MACRO_GOALS, goalOf, goalPlan, fmtSurplusRange, formulaTDEE, adaptiveTDEE, busyStatus, proteinRangeKg, PROTEIN_LO_MIN, PROTEIN_LO_MAX, PROTEIN_HI_MAX, MEASURE_INTERVAL, rd1, LineChart, Card, Row, MiniCard, Collapsible, ConfirmX, lbl, inp, primary, ghost, stepBtn, chip } from "../shared.jsx";

const ACTIVITY = [
  { k: 1.2,   label: "거의 없음" },
  { k: 1.375, label: "가벼움" },
  { k: 1.55,  label: "보통" },
  { k: 1.725, label: "많음" },
];

const bodyComp = (m) => {
  if (!m || !num(m.weight)) return null;
  const w = num(m.weight);
  const bf = (m.fat!=null && num(m.fat)>0) ? num(m.fat) : null;
  const muscle = (m.muscle!=null && num(m.muscle)>0) ? num(m.muscle) : null;
  if (bf==null) return { date:m.date, weight:w, bf:null, fatKg:null, lbm:null, muscle };
  const fatKg = w*bf/100;
  return { date:m.date, weight:w, bf, fatKg:rd1(fatKg), lbm:rd1(w-fatKg), muscle };
};
// 제지방량을 유지한다고 볼 때, 목표 체지방률에서의 체중

const weightAtBF = (lbm, targetBF) => {
  const t = num(targetBF);
  if (!num(lbm) || t<=0 || t>=60) return null;
  return rd1(num(lbm) / (1 - t/100));
};
// 체지방률 구간 — 남성/여성 기준이 다르다

const BF_ZONES = {
  m: [
    { max:8,  key:"매우 낮음", color:"#6BA8FF", advice:"벌크에 아주 유리한 구간이에요. 잉여 칼로리를 조금 더 줘도 괜찮아요." },
    { max:15, key:"이상적",    color:"#B6E34B", advice:"린매스업에 가장 좋은 구간이에요. 지금 속도를 유지해보세요." },
    { max:20, key:"보통",      color:"#FFC24B", advice:"벌크를 이어가도 되지만, 여기서 더 오르면 컷이 길어져요. 잉여를 줄여보세요." },
    { max:25, key:"높음",      color:"#FF8C42", advice:"벌크보다 체지방을 먼저 줄이는 게 나아요. 유지 칼로리 근처로 낮춰보세요." },
    { max:99, key:"매우 높음", color:"#FF6B6B", advice:"먼저 감량 구간을 갖는 걸 권해요. 근육은 약간의 적자에서도 유지돼요." },
  ],
  f: [
    { max:16, key:"매우 낮음", color:"#6BA8FF", advice:"벌크에 유리하지만 너무 낮으면 호르몬·컨디션에 부담이 돼요." },
    { max:23, key:"이상적",    color:"#B6E34B", advice:"린매스업에 가장 좋은 구간이에요. 지금 속도를 유지해보세요." },
    { max:28, key:"보통",      color:"#FFC24B", advice:"벌크를 이어가도 되지만, 잉여를 조금 줄이면 더 깔끔해요." },
    { max:33, key:"높음",      color:"#FF8C42", advice:"체지방을 먼저 줄이는 편이 이후 벌크에 유리해요." },
    { max:99, key:"매우 높음", color:"#FF6B6B", advice:"먼저 감량 구간을 갖는 걸 권해요." },
  ],
};

const bfZone = (bf, sex) => {
  if (bf==null) return null;
  const table = BF_ZONES[sex==="f" ? "f" : "m"];
  return table.find(z => num(bf) <= z.max) || table[table.length-1];
};
// 린매스업 권장 증량 속도: 주당 체중의 0.25~0.5%

// 증량 목표(린매스업·벌크업)면 그 목표의 주간 속도, 아니면 린매스업 기준 — 주간 코칭과 같은 값
const leanGainRange = (weight, goalKey) => {
  const w = num(weight);
  if (!w) return null;
  const g = goalOf(goalKey);
  const r = g.rate.lo > 0 ? g.rate : goalOf("lean").rate;
  return { low: rd1(w*r.lo/100), high: rd1(w*r.hi/100) };
};
// 두 측정 사이의 변화를 나눠 본다 — 늘어난 게 근육인지 지방인지

const compTrend = (first, last) => {
  const a = bodyComp(first), b = bodyComp(last);
  if (!a || !b) return null;
  const days = (new Date(b.date+"T00:00:00") - new Date(a.date+"T00:00:00")) / 86400000;
  if (days < 7) return { tooShort:true, days };
  const dW = rd1(b.weight - a.weight);
  const perWeek = rd1(dW / days * 7);
  if (a.lbm==null || b.lbm==null) return { days, dW, perWeek, partial:true };
  const dLbm = rd1(b.lbm - a.lbm);
  const dFat = rd1(b.fatKg - a.fatKg);
  // 늘어난 체중 중 제지방 비율 (근육으로 간 비율)
  const gain = dLbm + dFat;
  const lbmShare = Math.abs(gain) > 0.2 ? Math.round(dLbm/gain*100) : null;
  return { days, dW, perWeek, dLbm, dFat, lbmShare, dBf: rd1(b.bf - a.bf) };
};
// 추세를 보고 한 줄 방향 제시

// 다이어트·리컴프용 판정 — 증량 기준 판정을 그대로 쓰면 감량 중에 "체중 정체"처럼 엉뚱한 말이 나온다
const cutVerdict = (trend, weight, goalKey) => {
  if (!trend || trend.tooShort || trend.partial) return null;
  const g = goalOf(goalKey), w = num(weight);
  const { dLbm, dFat, perWeek, dW } = trend;
  if (goalKey === "recomp") {
    if (dLbm > 0.2 && dFat < -0.2)
      return { tone:"good", title:"근육은 늘고 체지방은 줄었어요", msg:"리컴프가 잘 되고 있어요. 지금 칼로리·단백질·훈련을 그대로 유지하세요." };
    if (dFat > 0.3 && dLbm <= 0.1)
      return { tone:"bad", title:"체지방만 늘고 있어요", msg:"실제로는 유지 칼로리보다 많이 먹고 있을 수 있어요. 하루 100~200kcal 줄여보세요." };
    if (dLbm < -0.3)
      return { tone:"warn", title:"제지방(근육)이 줄었어요", msg:"단백질 목표를 채우고 있는지, 근력운동 무게가 유지되는지 먼저 점검하세요." };
    if (w && Math.abs(perWeek) > w * 0.003)
      return { tone:"warn", title:"체중이 꽤 움직이고 있어요", msg:`주 ${perWeek>0?"+":""}${perWeek}kg — 리컴프는 체중을 거의 유지하는 게 기본이에요. 섭취를 유지 칼로리 쪽으로 맞춰보세요.` };
    return { tone:"good", title:"방향은 괜찮아요", msg:"리컴프는 변화가 느려요. 4~8주 단위로 보세요." };
  }
  // 다이어트
  const fast = w ? rd1(w * g.rate.lo / 100) : -0.8;   // 이보다 빠르면 근손실 위험
  const slow = w ? rd1(w * g.rate.hi / 100) : -0.3;   // 이보다 느리면 정체
  if (dFat > 0.2)
    return { tone:"bad", title:"감량 중인데 체지방이 늘었어요", msg:"실제로는 적자가 아닐 수 있어요. 위 '실측 유지 칼로리'를 확인하고 섭취를 150~250kcal 줄여보세요." };
  if (perWeek < fast - 0.05)
    return { tone:"warn", title:"감량이 너무 빨라요", msg:`주 ${perWeek}kg — 권장(주 ${fast}~${slow}kg)보다 빨라 근손실 위험이 커요. 적자를 150~200kcal 줄이세요.` };
  if (dW < -0.3 && dLbm < -0.4 && dLbm / dW > 0.35)
    return { tone:"warn", title:"빠진 체중 중 근육 비중이 커요",
      msg:`빠진 ${Math.abs(dW)}kg 중 약 ${Math.round(dLbm/dW*100)}%가 제지방이에요. 단백질 목표를 채우고, 운동 무게를 줄이지 말고 유지하세요.` };
  if (perWeek > slow + 0.05)
    return { tone:"warn", title: perWeek > -0.05 ? "감량이 멈췄어요" : "감량이 느려요",
      msg:`주 ${perWeek>0?"+":""}${perWeek}kg — 권장은 주 ${fast}~${slow}kg이에요. 하루 100~200kcal 더 줄이거나 실측 유지 칼로리를 반영해보세요.` };
  if (dFat < -0.2 && dLbm >= -0.3)
    return { tone:"good", title:"근육은 지키면서 지방이 빠지고 있어요", msg:"지금 적자·단백질·훈련을 그대로 유지하세요." };
  return { tone:"good", title:"방향은 괜찮아요", msg:"측정이 몇 번 더 쌓이면 더 정확하게 볼 수 있어요." };
};

const bulkVerdict = (trend, weight, goalKey) => {
  if (!trend || trend.tooShort || trend.partial) return null;
  const range = leanGainRange(weight, goalKey);
  const hi = range ? range.high : 0.4, lo = range ? range.low : 0.2;
  const { dLbm, dFat, perWeek } = trend;

  // 판정 순서가 결과를 좌우하므로, 좁은 조건부터 확인한다
  // 1) 근육 늘고 지방 줄었다 — 가장 좋은 경우 (리컴프)
  if (dLbm > 0.2 && dFat < -0.2)
    return { tone:"good", title:"근육은 늘고 체지방은 줄었어요",
      msg:"가장 좋은 흐름이에요. 지금 칼로리·단백질·훈련을 그대로 유지하세요." };
  // 2) 거의 변화 없음 = 정체
  if (Math.abs(perWeek) < 0.05 && Math.abs(dLbm) < 0.3 && Math.abs(dFat) < 0.3)
    return { tone:"warn", title:"체중이 정체 중이에요",
      msg:`린매스업이라면 주 ${lo}~${hi}kg 증량이 목표예요. 잉여 칼로리를 100~200kcal 올려보세요.` };
  // 3) 지방만 늘었다
  if (dFat > 0.3 && dLbm <= 0.1)
    return { tone:"bad", title:"체지방만 늘고 있어요",
      msg:"잉여 칼로리를 200kcal 정도 줄이고, 단백질 섭취와 훈련 볼륨을 먼저 점검해보세요." };
  // 4) 제지방이 줄었다
  if (dLbm < -0.3)
    return { tone:"warn", title:"제지방(근육)이 줄었어요",
      msg:"칼로리나 단백질이 모자랄 수 있어요. 잉여를 조금 올리고 단백질을 체중×2g까지 맞춰보세요." };
  // 5) 늘긴 했지만 지방이 더 많이
  if (dLbm > 0 && dFat > dLbm)
    return { tone:"warn", title:"증량이 조금 빨라요",
      msg:`근육보다 체지방이 더 늘었어요. 주 증량을 ${hi}kg 이하로 낮추면 더 깔끔해져요.` };
  // 6) 근육 위주로 늘었다
  if (dLbm > 0.2 && dFat <= 0.2)
    return { tone:"good", title:"이상적인 린매스업이에요",
      msg:"근육은 늘고 체지방은 거의 그대로예요. 지금 페이스를 유지하세요." };
  // 7) 근육 위주로 늘되 지방도 조금 (린매스업에서 가장 흔한 정상 흐름)
  if (dLbm > 0.2 && dFat > 0.2 && dLbm > dFat) {
    const share = trend.lbmShare;
    return { tone:"good", title:"근육 위주로 늘고 있어요",
      msg: (share!=null ? `늘어난 체중의 약 ${Math.min(100,share)}%가 제지방이에요. ` : "")
        + (perWeek > hi ? `다만 주 ${perWeek}kg는 조금 빨라요 — ${hi}kg 이하로 낮추면 체지방을 덜 붙일 수 있어요.`
                        : "지금 칼로리·훈련을 그대로 유지하세요.") };
  }
  // 8) 증량 속도가 권장보다 빠름
  if (perWeek > hi)
    return { tone:"warn", title:"증량 속도가 권장보다 빨라요",
      msg:`주 ${perWeek}kg 늘고 있어요. ${lo}~${hi}kg 사이가 체지방을 덜 붙이면서 늘리는 구간이에요.` };
  return { tone:"good", title:"방향은 괜찮아요", msg:"측정을 몇 번 더 쌓으면 더 정확하게 볼 수 있어요." };
};

export default function Body({ data, persist, mutate, target, latestWeight, tdee, cloud, focus, onFocusDone }) {

  // 설정 허브에서 넘어온 경우 해당 카드로 데려간다.
  // 탭만 바꾸면 사용자가 긴 화면을 다시 훑어야 해서 통합한 의미가 없다.
  const secRefs = useRef({});
  const [openSig, setOpenSig] = useState({});
  useEffect(()=>{
    if (!focus) return;
    const el = secRefs.current[focus];
    if (el && el.scrollIntoView) {
      // 렌더가 끝난 뒤에 위치를 재야 정확하다
      requestAnimationFrame(()=>el.scrollIntoView({ behavior:"smooth", block:"start" }));
    }
    setOpenSig((p)=>({ ...p, [focus]: (p[focus]||0) + 1 }));
    if (onFocusDone) onFocusDone();
  }, [focus, onFocusDone]);
  const [m, setM] = useState({ date:todayKey(), weight:"", fat:"", muscle:"", note:"" });
  const [metric, setMetric] = useState("weight");
  const [importText, setImportText] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [copyMsg, setCopyMsg] = useState("");
  const exportTaRef = React.useRef(null);
  const profile = data.profile;

  const setProfile = (patch) => mutate((prev)=>({ ...prev, profile:{ ...prev.profile, ...patch } }));

  // ----- 목표 -----
  const goalKey = profile.macroGoal || "lean";
  const goal = goalOf(goalKey);
  const plan = goalPlan(goalKey, tdee, profile.surplus, latestWeight, proteinRangeKg(profile));
  const sNow = num(profile.surplus);
  const surplusOut = sNow < goal.surplus[0] || sNow > goal.surplus[1];
  // 목표를 바꾸면 잉여 칼로리도 그 목표 권장 범위로 맞춘다 (이미 범위 안이면 그대로 둔다)
  const chooseGoal = (g) => {
    const s0 = num(profile.surplus);
    const inRange = s0 >= g.surplus[0] && s0 <= g.surplus[1];
    // 목표를 바꾸면 단백질 범위도 그 목표 기본값으로 돌린다
    setProfile(inRange ? { macroGoal:g.key, proteinKg:null } : { macroGoal:g.key, surplus:g.surplusDefault, proteinKg:null });
  };

  const addMeasure = () => { if(!m.weight) return;
    const entry={ id:uid(), date:m.date, weight:num(m.weight), fat:m.fat?num(m.fat):null, muscle:m.muscle?num(m.muscle):null, note:m.note };
    persist({ ...data, measurements:[...data.measurements.filter(x=>x.date!==m.date), entry] });
    setM({ date:todayKey(), weight:"", fat:"", muscle:"", note:"" }); };
  const rmMeasure = (id)=> { const it=data.measurements.find(x=>x.id===id);
    persist({ ...data, measurements:data.measurements.filter(x=>x.id!==id) }, it?`${it.date.slice(5).replace("-",".")} 측정`:"측정 기록"); };

  const sorted = [...data.measurements].sort((a,b)=>a.date.localeCompare(b.date));
  const sortedDesc = [...sorted].reverse();
  const h = num(profile.height);
  const bmi = (h>0&&latestWeight)?(latestWeight/((h/100)**2)).toFixed(1):null;
  const latestFat = sortedDesc.find(x=>x.fat!=null)?.fat ?? null;
  const goalWarn = (()=>{
    const z = bfZone(latestFat, profile.sex);
    if (!z) return null;
    if ((goalKey==="bulk" || goalKey==="lean") && (z.key==="높음" || z.key==="매우 높음"))
      return `체지방 ${latestFat}%(${z.key}) — 증량보다 다이어트나 리컴프를 먼저 하면 이후 증량이 더 깔끔해요.`;
    if (goalKey==="bulk" && z.key==="보통")
      return `체지방 ${latestFat}%(보통) — 벌크업보다 린매스업이 체지방을 덜 붙여요.`;
    if (goalKey==="cut" && z.key==="매우 낮음")
      return `체지방 ${latestFat}%(매우 낮음) — 더 빼기보다 린매스업·리컴프가 컨디션에 나아요.`;
    return null;
  })();

  const metricPts = sorted.filter(x=> metric==="weight"?true: metric==="fat"?x.fat!=null: x.muscle!=null)
    .map(x=>({ label:x.date.slice(5).replace("-","."), value: metric==="weight"?x.weight: metric==="fat"?x.fat: x.muscle }));
  const metricColor = metric==="weight"?TYPES.legs.color: metric==="fat"?C.amber: TYPES.pull.color;

  // 목표 진행률
  const goalW = num(profile.goalWeight);
  const startW = sorted.length?sorted[0].weight:null;
  const goalPct = (goalW&&startW&&latestWeight&&goalW!==startW)? Math.max(0,Math.min(100, Math.round((latestWeight-startW)/(goalW-startW)*100))):null;

  // 목표 도달 예상 (최근 42일 측정 추세 기반)
  const goalETA = (()=>{
    if (!goalW || !latestWeight || sorted.length<2) return null;
    const remaining = goalW - latestWeight;
    if (Math.abs(remaining) < 0.1) return { reached:true };
    const lastDate = new Date(sorted[sorted.length-1].date+"T00:00:00");
    const wStart = new Date(lastDate); wStart.setDate(wStart.getDate()-42);
    let pts = sorted.filter(x=> new Date(x.date+"T00:00:00") >= wStart);
    if (pts.length<2) pts = sorted.slice(-4);
    const first = pts[0], last = pts[pts.length-1];
    const days = (new Date(last.date+"T00:00:00") - new Date(first.date+"T00:00:00"))/86400000;
    if (days < 3) return { tooSoon:true };
    const ratePerWeek = (last.weight - first.weight)/days*7;
    if (Math.abs(ratePerWeek) < 0.05) return { flat:true };
    if (Math.sign(ratePerWeek) !== Math.sign(remaining)) return { diverging:true, ratePerWeek };
    const weeks = remaining / ratePerWeek;
    const eta = new Date(); eta.setDate(eta.getDate()+Math.round(weeks*7));
    return { weeks, eta, ratePerWeek };
  })();
  const fmtRate = (r)=> `주 ${r>=0?"+":""}${Math.round(r*100)/100}kg`;

  const markBackedUp = () => mutate((prev)=>({ ...prev, lastBackupAt: Date.now() }));
  const exportData = () => {
    // 모바일 웹뷰에서는 파일 다운로드가 막히는 경우가 많아서, 화면에 텍스트를 띄워 복사하는 방식을 기본으로 씀
    setExportOpen(true);
    setCopyMsg("");
    try { // 가능하면 다운로드도 같이 시도 (안 되면 무시)
      const blob=new Blob([JSON.stringify(data,null,2)],{type:"application/json"}); const url=URL.createObjectURL(blob);
      const a=document.createElement("a"); a.href=url; a.download=`gym-backup-${todayKey()}.json`; a.click(); URL.revokeObjectURL(url);
    } catch(e){}
  };
  // 파일로 공유 — 드라이브·파일앱·카톡 등에 그대로 저장할 수 있어 텍스트 복사보다 안전하다
  const shareBackupFile = async () => {
    const text = JSON.stringify(data, null, 2);
    const name = `린메스업-백업-${todayKey()}.json`;
    try {
      const file = new File([text], name, { type:"application/json" });
      if (navigator.canShare && navigator.canShare({ files:[file] })) {
        await navigator.share({ files:[file], title:"린메스업 백업" });
        markBackedUp(); setCopyMsg("공유한 곳에 파일이 저장됐어요. 드라이브나 파일 앱에 두면 안전해요.");
        return;
      }
    } catch(e) {
      if (e && e.name === "AbortError") return;   // 사용자가 공유를 취소한 경우
    }
    // 공유를 못 쓰면 다운로드로
    try {
      const blob = new Blob([text], { type:"application/json" });
      const url = URL.createObjectURL(blob);
      const a2 = document.createElement("a");
      a2.href = url; a2.download = name; a2.click();
      setTimeout(()=>URL.revokeObjectURL(url), 1000);
      markBackedUp(); setCopyMsg("파일을 내려받았어요. '파일' 앱이나 다운로드 폴더에서 확인하세요.");
    } catch(e2) {
      setCopyMsg("파일 저장이 막혔어요. 아래 텍스트를 복사해서 보관해주세요.");
    }
  };
  // 백업 파일을 골라서 그대로 복원
  const loadBackupFile = (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setImportText(String(r.result||"")); setImportMsg("파일을 읽었어요. 아래 '가져오기 적용'을 눌러주세요."); };
    r.onerror = () => setImportMsg("파일을 읽지 못했어요.");
    r.readAsText(f);
    ev.target.value = "";   // 같은 파일을 다시 고를 수 있게
  };
  const copyBackup = async () => {
    const text = JSON.stringify(data, null, 2);
    const done = () => { setCopyMsg("복사됐어요! 메모장·메시지 등에 붙여넣어 보관하세요."); markBackedUp(); };
    try { await navigator.clipboard.writeText(text); done(); return; } catch(e){}
    try {
      const ta = exportTaRef.current;
      if (ta) { ta.focus(); ta.select(); const ok = document.execCommand("copy"); if(ok){ done(); } else { setCopyMsg("자동 복사가 안 돼요. 아래 텍스트를 길게 눌러 직접 선택 후 복사해주세요."); } return; }
    } catch(e){}
    setCopyMsg("자동 복사가 안 돼요. 아래 텍스트를 길게 눌러 직접 선택 후 복사해주세요.");
  };
  // 마지막 백업 경과일 + 백업할 만한 데이터가 쌓였는지
  const daysSinceBackup = data.lastBackupAt ? Math.floor((Date.now()-data.lastBackupAt)/86400000) : null;
  const hasMeaningfulData = Object.keys(data.schedule).length >= 3 || data.measurements.length >= 2;
  const backupStale = hasMeaningfulData && (daysSinceBackup===null || daysSinceBackup>=7);
  const doImport = () => { try { const parsed=normalize(JSON.parse(importText)); persist(parsed); setImportText(""); setImportMsg("가져오기 완료!"); }
    catch(e){ setImportMsg("JSON 형식이 올바르지 않아요."); } };

  return (
    <div style={{ padding:"22px 18px 8px" }}>
      <div style={{ fontSize:11, letterSpacing:3, color:TYPES.push.color, fontWeight:800 }}>BODY LOG</div>
      <div style={{ fontSize:30, fontWeight:800, letterSpacing:-1, marginTop:4 }}>내 몸 기록</div>

      <div style={{ display:"flex", gap:10 }}>
        <MiniCard label="현재 체중" value={latestWeight?`${latestWeight}`:"—"} unit="kg" color={TYPES.legs.color} />
        <MiniCard label="체지방" value={latestFat!=null?`${latestFat}`:"—"} unit="%" color={C.amber} />
        <MiniCard label="BMI" value={bmi||"—"} unit="" color={C.text} />
      </div>

      {/* 프로필 (TDEE용) */}
      <div ref={(el)=>{ secRefs.current.profile = el; }} />
      <Card>
        <Row><span style={lbl}>프로필</span>{tdee!=null && <span style={{ fontSize:12, color:C.muted }}>유지 칼로리 ≈ {tdee}kcal</span>}</Row>
        {(()=>{
          const b = busyStatus(data).active;
          if (!b || tdee==null) return null;
          return (
            <div style={{ fontSize:11, color:"#B892FF", fontWeight:700, marginTop:4 }}>
              🛡️ 바쁜 주간 중 — 오늘 탭 목표는 {tdee - num(b.kcalCut)}kcal (−{b.kcalCut}){b.zeroSurplus && num(profile.surplus)>0 ? ", 잉여 잠시 0" : ""}
            </div>
          );
        })()}
        {/* 실측 유지 칼로리 — 두 측정 사이 식단 기록과 체중 변화로 역산 */}
        {(()=>{
          const f = formulaTDEE(profile, latestWeight);
          if (f == null) return null;
          const a = adaptiveTDEE(data, f);
          const adj = num(profile.tdeeAdjust);
          const fmtD = (d)=> d ? d.slice(5).replace("-",".") : "";
          const box = { marginTop:10, padding:"10px 12px", borderRadius:10, background:C.surface2, fontSize:11.5, lineHeight:1.6 };
          const adjLine = adj!==0 && (
            <div style={{ fontSize:11, color:C.muted, marginTop:4 }}>
              공식 {f}kcal에 실측 보정 {adj>0?"+":""}{adj}kcal 적용 중 ·{" "}
              <button onClick={()=>setProfile({ tdeeAdjust:0 })} style={{ fontSize:11, color:C.muted, background:"none", border:"none", padding:0, textDecoration:"underline", cursor:"pointer" }}>공식으로 되돌리기</button>
            </div>
          );
          if (!a.ok) return (
            <div style={box}>
              <div style={{ fontWeight:800, color:C.text }}>📐 실측 유지 칼로리</div>
              <div style={{ color:C.muted }}>
                {a.need==="measure" ? "체중을 2번 이상 재면 계산을 시작해요."
                 : a.need==="span" ? `마지막 두 측정 간격이 ${a.days}일이에요. 2주 이상 간격으로 재면 계산돼요.`
                 : `${fmtD(a.start.date)}~${fmtD(a.end.date)} 사이 식단 기록이 ${a.logged}일이에요. ${a.needLogged}일 이상 기록되면 계산돼요.`}
              </div>
              {adjLine}
            </div>
          );
          const big = Math.abs(a.diff) >= 100;
          const sugg = Math.max(-600, Math.min(600, Math.round(a.diff/50)*50));
          return (
            <div style={box}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
                <span style={{ fontWeight:800, color:C.text }}>📐 실측 유지 칼로리</span>
                <span style={{ fontSize:15, fontWeight:800, color:STUDY_ACCENT }}>{a.real}<span style={{ fontSize:10.5, color:C.muted }}>kcal</span></span>
              </div>
              <div style={{ color:C.muted }}>
                {fmtD(a.start.date)}~{fmtD(a.end.date)} {a.span}일 · 식단 기록 {a.logged}일 · 하루 평균 {a.avgIn}kcal 섭취 · 체중 {a.dW>0?"+":""}{a.dW}kg
              </div>
              <div style={{ marginTop:4, color: big ? C.amber : TYPES.legs.color, fontWeight:700 }}>
                {big
                  ? `공식(${a.formulaTotal}kcal${a.avgOut?`, 운동 ${a.avgOut} 포함`:""})보다 ${Math.abs(a.diff)}kcal ${a.diff>0?"더 쓰고":"덜 쓰고"} 있어요`
                  : "공식 값과 거의 같아요 👍"}
              </div>
              {a.busyDays > 0 && (
                <div style={{ fontSize:10.5, color:"#B892FF", marginTop:3 }}>
                  이 기간에 바쁜 주간 {a.busyDays}일이 포함돼 평소보다 낮게 나올 수 있어요.
                </div>
              )}
              {big && sugg !== adj && (
                <button onClick={()=>setProfile({ tdeeAdjust:sugg })} style={{ marginTop:6, fontSize:11.5, fontWeight:800, padding:"6px 10px", borderRadius:8,
                  border:`1px solid ${tint(STUDY_ACCENT,0.5)}`, background:tint(STUDY_ACCENT,0.12), color:STUDY_ACCENT, cursor:"pointer" }}>
                  유지 칼로리에 {sugg>0?"+":""}{sugg}kcal 반영하기
                </button>
              )}
              {adjLine}
              <div style={{ fontSize:10, color:C.muted, marginTop:5, opacity:0.85 }}>
                식단을 빠짐없이 적을수록 정확해요. 수분 변화 때문에 2주 미만 간격은 계산하지 않아요.
              </div>
            </div>
          );
        })()}
        <div style={{ display:"flex", gap:6, marginTop:10 }}>
          <Field label="키 cm" v={profile.height} on={(v)=>setProfile({height:v})} />
          <Field label="나이" v={profile.age} on={(v)=>setProfile({age:v})} />
        </div>
        <div style={{ fontSize:11, color:C.muted, margin:"12px 0 6px" }}>성별</div>
        <div style={{ display:"flex", gap:7 }}>
          <button onClick={()=>setProfile({sex:"m"})} style={{...chip(profile.sex==="m",TYPES.pull.color), flex:1, textAlign:"center"}}>남성</button>
          <button onClick={()=>setProfile({sex:"f"})} style={{...chip(profile.sex==="f",TYPES.lower.color), flex:1, textAlign:"center"}}>여성</button>
        </div>
        <div style={{ fontSize:11, color:C.muted, margin:"12px 0 6px" }}>활동량</div>
        <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
          {ACTIVITY.map((a)=>(<button key={a.k} onClick={()=>setProfile({activity:a.k})} style={{...chip(profile.activity===a.k,STUDY_ACCENT), flex:1, textAlign:"center", minWidth:0}}>{a.label}</button>))}
        </div>
        <div style={{ fontSize:11, color:C.muted, margin:"12px 0 6px" }}>목표 <span style={{ opacity:0.7 }}>(고르면 단백질·지방 목표와 권장 잉여 칼로리가 같이 바뀌어요)</span></div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:6 }}>
          {Object.values(MACRO_GOALS).map((g)=>{
            const on = goalKey===g.key;
            return (
              <button key={g.key} onClick={()=>chooseGoal(g)} style={{ minWidth:0, padding:"9px 6px", borderRadius:10, cursor:"pointer",
                border:`1.5px solid ${on?g.color:C.line}`, background:on?tint(g.color,0.14):C.surface2, textAlign:"center" }}>
                <div style={{ fontSize:12.5, fontWeight:800, color:on?g.color:C.text }}>{g.label}</div>
                <div style={{ fontSize:9.5, color:C.muted, marginTop:2 }}>{g.desc}</div>
                <div style={{ fontSize:9.5, color:on?g.color:C.muted, marginTop:3, fontWeight:700 }}>
                  단백질 {g.proteinKg[0]}~{g.proteinKg[1]}g/kg · {fmtSurplusRange(g)}kcal
                </div>
              </button>
            );
          })}
        </div>

        {/* 체지방 구간과 목표가 엇갈릴 때 한 줄 안내 */}
        {goalWarn && (
          <div style={{ marginTop:8, padding:"8px 10px", borderRadius:9, fontSize:11.5, lineHeight:1.55,
            background:tint(C.amber,0.10), border:`1px solid ${tint(C.amber,0.35)}`, color:C.text }}>
            ⚠️ {goalWarn}
          </div>
        )}

        {/* 단백질 범위 — 목표 기본값에서 직접 조정 (하한 1.2~2.0, 상한 최대 2.2g/kg) */}
        {(()=>{
          const [lo, hi] = proteinRangeKg(profile);
          const custom = Array.isArray(profile.proteinKg);
          const w = num(latestWeight);
          const step = (which, d) => {
            let a = lo, b = hi;
            if (which==="lo") a = Math.round((lo+d)*10)/10; else b = Math.round((hi+d)*10)/10;
            a = Math.min(PROTEIN_LO_MAX, Math.max(PROTEIN_LO_MIN, a));
            b = Math.min(PROTEIN_HI_MAX, Math.max(Math.round((a+0.1)*10)/10, b));
            setProfile({ proteinKg:[a, b] });
          };
          const row = (label, which, v, min, max) => (
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:6 }}>
              <span style={{ fontSize:12, color:C.muted, fontWeight:700 }}>{label}</span>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <button onClick={()=>step(which,-0.1)} disabled={v<=min} style={{...stepBtn, opacity:v<=min?0.35:1}}>–</button>
                <span style={{ fontSize:13.5, fontWeight:800, minWidth:92, textAlign:"center" }}>
                  {v.toFixed(1)}<span style={{ fontSize:10.5, color:C.muted }}>g/kg</span>{w ? <span style={{ fontSize:11, color:TYPES.legs.color }}> {Math.round(w*v)}g</span> : null}
                </span>
                <button onClick={()=>step(which,0.1)} disabled={v>=max} style={{...stepBtn, opacity:v>=max?0.35:1}}>+</button>
              </div>
            </div>
          );
          return (
            <div style={{ marginTop:12, padding:"10px 12px", background:C.surface2, borderRadius:10 }}>
              <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
                <span style={{ fontSize:13, fontWeight:700 }}>단백질 범위</span>
                {w ? <span style={{ fontSize:12, fontWeight:800, color:TYPES.legs.color }}>하루 {Math.round(w*lo)}~{Math.round(w*hi)}g</span> : null}
              </div>
              {row("하한", "lo", lo, PROTEIN_LO_MIN, PROTEIN_LO_MAX)}
              {row("상한", "hi", hi, Math.round((lo+0.1)*10)/10, PROTEIN_HI_MAX)}
              <div style={{ fontSize:10.5, color:C.muted, lineHeight:1.55, marginTop:6 }}>
                근성장 이득은 1.6g/kg 근처에서 거의 멈춰요. 상한은 2.2g/kg까지 — 건강한 신장에선 문제가 보고되지 않은 범위지만 더 먹어도 이득이 없어요.
                신장 질환이 있거나 검사 수치가 걱정되면 의사와 먼저 상의하세요.
              </div>
              {custom && (
                <button onClick={()=>setProfile({ proteinKg:null })} style={{ marginTop:5, fontSize:11, color:C.muted, background:"none", border:"none", padding:0, textDecoration:"underline", cursor:"pointer" }}>
                  {goal.label} 기본값({goal.proteinKg[0]}~{goal.proteinKg[1]}g/kg)으로
                </button>
              )}
            </div>
          );
        })()}

        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginTop:12, padding:"10px 12px", background:C.surface2, borderRadius:10,
          border: surplusOut ? `1px solid ${tint(C.amber,0.45)}` : "1px solid transparent" }}>
          <div style={{ minWidth:0 }}>
            <div style={{ fontSize:13, fontWeight:700 }}>목표 잉여/적자</div>
            <div style={{ fontSize:11, color: surplusOut ? C.amber : C.muted }}>
              {goal.label} 권장 {fmtSurplusRange(goal)}kcal
              {surplusOut && (
                <button onClick={()=>setProfile({ surplus: goal.surplusDefault })}
                  style={{ marginLeft:6, fontSize:10.5, fontWeight:800, color:goal.color, background:"none", border:"none", padding:0, cursor:"pointer", textDecoration:"underline" }}>
                  권장값({goal.surplusDefault>0?"+":""}{goal.surplusDefault})으로
                </button>
              )}
            </div>
          </div>
          <div style={{ display:"flex", alignItems:"center", gap:8 }}>
            <button onClick={()=>setProfile({surplus:num(profile.surplus)-50})} style={stepBtn}>–</button>
            <span style={{ fontSize:14, fontWeight:800, minWidth:56, textAlign:"center", color: num(profile.surplus)>=0?TYPES.legs.color:C.danger }}>{num(profile.surplus)>=0?"+":""}{num(profile.surplus)}</span>
            <button onClick={()=>setProfile({surplus:num(profile.surplus)+50})} style={stepBtn}>+</button>
          </div>
        </div>

        {/* 하루 목표 — 오늘 탭의 단백질·탄수·지방·당류 목표가 이 값이에요 */}
        {plan ? (
          <div style={{ marginTop:10, padding:"11px 12px", borderRadius:10, background:tint(goal.color,0.07), border:`1px solid ${tint(goal.color,0.3)}` }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"baseline" }}>
              <span style={{ fontSize:12, fontWeight:800, color:goal.color }}>하루 목표</span>
              <span style={{ fontSize:15, fontWeight:800 }}>{plan.kcal}<span style={{ fontSize:11, color:C.muted }}>kcal</span></span>
            </div>
            <div style={{ display:"grid", gridTemplateColumns:"repeat(4, 1fr)", gap:6, marginTop:8 }}>
              {[
                { l:"단백질", v:`${plan.proteinLow}~${plan.proteinHigh}`, sub:`${plan.pct.protein}%`, c:TYPES.legs.color },
                { l:"지방",   v:plan.fat,   sub:`${plan.pct.fat}%`,  c:"#FFB74B" },
                { l:"탄수",   v:plan.carb,  sub:`${plan.pct.carb}%`, c:"#5AA9FF" },
                { l:"당류",   v:`≤${plan.sugar}`, sub:"상한", c:"#FF8FB0" },
              ].map((x)=>(
                <div key={x.l} style={{ textAlign:"center", padding:"6px 2px", borderRadius:8, background:C.surface2 }}>
                  <div style={{ fontSize:10, color:C.muted }}>{x.l}</div>
                  <div style={{ fontSize:13, fontWeight:800, color:x.c, marginTop:1 }}>{x.v}<span style={{ fontSize:9.5, color:C.muted }}>g</span></div>
                  <div style={{ fontSize:9.5, color:C.muted }}>{x.sub}</div>
                </div>
              ))}
            </div>
            <div style={{ fontSize:10.5, color:C.muted, marginTop:8, lineHeight:1.55 }}>
              체중 변화 목표 주 {plan.weekLo>0?"+":""}{plan.weekLo}~{plan.weekHi>0?"+":""}{plan.weekHi}kg
              · 지방 {goal.fatKg}g/kg(총열량 20% 이상) · 탄수는 남은 칼로리
            </div>
          </div>
        ) : (
          <div style={{ fontSize:11, color:C.muted, marginTop:10 }}>키·나이·성별과 체중을 넣으면 하루 목표(g)가 계산돼요.</div>
        )}
      </Card>

      {/* 체성분 분석 + 방향 제시 */}
      <BodyCompCard sorted={sorted} profile={profile} />

      {/* 목표 */}
      <Card>
        <Row><span style={lbl}>목표</span></Row>
        <div style={{ display:"flex", gap:6, marginTop:10 }}>
          <Field label="목표 체중 kg" v={profile.goalWeight} on={(v)=>setProfile({goalWeight:v})} />
          <Field label="목표 체지방 %" v={profile.goalFat} on={(v)=>setProfile({goalFat:v})} />
        </div>
        {goalPct!=null && (<>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, color:C.muted, margin:"14px 0 6px" }}>
            <span>{startW}kg</span><span style={{ color:TYPES.legs.color, fontWeight:700 }}>{latestWeight}kg</span><span>{goalW}kg</span>
          </div>
          <div style={{ height:8, background:C.surface2, borderRadius:99, overflow:"hidden" }}>
            <div style={{ width:`${goalPct}%`, height:"100%", background:TYPES.legs.color, borderRadius:99 }} /></div>
          <div style={{ fontSize:11, color:C.muted, marginTop:6, textAlign:"right" }}>목표까지 {(goalW-latestWeight).toFixed(1)}kg</div>
          {goalETA && (
            <div style={{ marginTop:10, padding:"11px 12px", borderRadius:10, background:C.surface2,
              border:`1px solid ${goalETA.eta?tint(TYPES.legs.color,0.4):goalETA.diverging?tint(C.danger,0.4):C.line}` }}>
              {goalETA.reached ? (
                <span style={{ fontSize:12.5, fontWeight:800, color:TYPES.legs.color }}>🎉 목표 도달! 새 목표를 세워볼까요?</span>
              ) : goalETA.eta ? (
                <div>
                  <div style={{ fontSize:13, fontWeight:800, color:TYPES.legs.color }}>🎯 약 {Math.max(1,Math.round(goalETA.weeks))}주 후 도달 예상</div>
                  <div style={{ fontSize:11, color:C.muted, marginTop:3 }}>{goalETA.eta.getFullYear()}.{goalETA.eta.getMonth()+1}.{goalETA.eta.getDate()} 즈음 · 최근 페이스 {fmtRate(goalETA.ratePerWeek)}</div>
                </div>
              ) : goalETA.diverging ? (
                <span style={{ fontSize:12, fontWeight:700, color:C.danger }}>⚠️ 최근 추세({fmtRate(goalETA.ratePerWeek)})로는 목표에서 멀어지고 있어요</span>
              ) : goalETA.flat ? (
                <span style={{ fontSize:12, fontWeight:700, color:C.muted }}>최근 체중 변화가 거의 없어 도달 시점을 예측하기 어려워요</span>
              ) : (
                <span style={{ fontSize:12, fontWeight:700, color:C.muted }}>추세를 계산하려면 체중 기록이 조금 더 필요해요</span>
              )}
            </div>
          )}
        </>)}
      </Card>

      {/* 추이 그래프 */}
      <Card>
        <Row><span style={lbl}>변화 추이</span></Row>
        <div style={{ display:"flex", gap:7, marginTop:10 }}>
          {[["weight","체중"],["fat","체지방"],["muscle","골격근"]].map(([k,label])=>(
            <button key={k} onClick={()=>setMetric(k)} style={{...chip(metric===k, k==="weight"?TYPES.legs.color:k==="fat"?C.amber:TYPES.pull.color), flex:1, textAlign:"center"}}>{label}</button>
          ))}
        </div>
        <LineChart points={metricPts} color={metricColor} unit={metric==="fat"?"%":"kg"} empty={`${metric==="weight"?"체중":metric==="fat"?"체지방":"골격근"} 측정을 2회 이상 기록하면 그래프가 나와요.`} />
      </Card>

      {/* 측정 추가 */}
      <Card>
        <Row><span style={lbl}>측정 기록 추가</span><span style={{ fontSize:11, color:C.muted }}>인바디 측정일에 입력</span></Row>
        <input type="date" value={m.date} onChange={(e)=>setM({...m,date:e.target.value})} style={{...inp, width:"100%", boxSizing:"border-box", marginTop:8, colorScheme:"dark"}} />
        <div style={{ display:"flex", gap:6, marginTop:8 }}>
          <Field label="체중kg" v={m.weight} on={(v)=>setM({...m,weight:v})} />
          <Field label="체지방%" v={m.fat} on={(v)=>setM({...m,fat:v})} />
          <Field label="골격근kg" v={m.muscle} on={(v)=>setM({...m,muscle:v})} />
        </div>
        <input value={m.note} onChange={(e)=>setM({...m,note:e.target.value})} placeholder="메모 (선택)" style={{...inp, width:"100%", boxSizing:"border-box", marginTop:8}} />
        <button onClick={addMeasure} style={{...primary(TYPES.legs.color), width:"100%", marginTop:8}}>기록 저장</button>
      </Card>

      {sortedDesc.length>0 && (
        <Card>
          <Row><span style={lbl}>측정 이력</span></Row>
          {sortedDesc.map((x)=>(
            <div key={x.id} style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 0", borderBottom:`1px solid ${C.line}` }}>
              <div><div style={{ fontSize:13, fontWeight:700 }}>{x.date.replace(/-/g,".")}</div>
                <div style={{ fontSize:12, color:C.muted, marginTop:2 }}>{x.weight}kg{x.fat!=null?` · 체지방 ${x.fat}%`:""}{x.muscle!=null?` · 골격근 ${x.muscle}kg`:""}</div>
                {x.note && <div style={{ fontSize:11, color:C.muted, marginTop:2 }}>{x.note}</div>}</div>
              <ConfirmX onConfirm={()=>rmMeasure(x.id)} label="측정 삭제" />
            </div>
          ))}
        </Card>
      )}

      {/* 기기 간 동기화 — 백업보다 위에 둔다. 자동으로 돌아가면 수동 백업 부담이 줄기 때문 */}
      <div ref={(el)=>{ secRefs.current.cloud = el; }} />
      <CloudSyncCard cloud={cloud} openSignal={openSig.cloud} />

      {/* 백업 */}
      <div ref={(el)=>{ secRefs.current.backup = el; }} />
      <Card>
        <Row><span style={lbl}>데이터 백업</span>
          <span style={{ fontSize:11.5, color: backupStale?C.amber:C.muted, fontWeight:backupStale?800:600 }}>
            {daysSinceBackup===null ? "백업 기록 없음" : daysSinceBackup===0 ? "오늘 백업함 ✓" : `${daysSinceBackup}일 전 백업`}
          </span>
        </Row>
        {backupStale && (
          <div style={{ marginTop:10, padding:"11px 12px", background:tint(C.amber,0.1), border:`1px solid ${tint(C.amber,0.4)}`, borderRadius:10, display:"flex", gap:9, alignItems:"flex-start" }}>
            <span style={{ fontSize:15, lineHeight:1.3 }}>⚠️</span>
            <span style={{ fontSize:11.5, color:C.amber, fontWeight:700, lineHeight:1.55 }}>
              {daysSinceBackup===null ? "아직 백업한 적이 없어요. 기기·브라우저 데이터가 지워지면 기록이 사라질 수 있으니 지금 한 번 백업해두세요." : "백업한 지 오래됐어요. 최근 기록을 잃지 않으려면 다시 백업해두는 게 좋아요."}
            </span>
          </div>
        )}
        {/* 파일로 저장이 가장 안전 — 드라이브·파일앱에 두면 폰이 바뀌어도 살아남는다 */}
        <button onClick={shareBackupFile} style={{...primary(backupStale?C.amber:TYPES.legs.color), width:"100%", marginTop:10, color:"#141519"}}>
          📁 백업 파일 저장 · 공유
        </button>
        <div style={{ fontSize:10.5, color:C.muted, marginTop:7, lineHeight:1.5 }}>
          드라이브·파일 앱·나에게 보내기 등에 저장하면 폰이 바뀌어도 기록을 되살릴 수 있어요.
        </div>
        {copyMsg && <div style={{ fontSize:11.5, color: copyMsg.includes("막혔")?C.amber:TYPES.legs.color, marginTop:8, lineHeight:1.55 }}>{copyMsg}</div>}

        <button onClick={exportData} style={{...ghost, width:"100%", marginTop:9, fontSize:12}}>텍스트로 복사하기</button>
        {exportOpen && (
          <div style={{ marginTop:10 }}>
            <textarea ref={exportTaRef} readOnly value={JSON.stringify(data,null,2)} rows={4}
              onFocus={(e)=>e.target.select()}
              style={{...inp, width:"100%", boxSizing:"border-box", resize:"none", fontFamily:"monospace", fontSize:11, lineHeight:1.4}} />
            <button onClick={copyBackup} style={{...primary(TYPES.legs.color), width:"100%", marginTop:8}}>복사하기</button>
          </div>
        )}

        <div style={{ height:1, background:C.line, margin:"16px 0 14px" }} />

        <div style={{ fontSize:11, color:C.muted, marginBottom:8 }}>복원하기</div>
        <label style={{...ghost, width:"100%", marginBottom:8, display:"block", textAlign:"center",
          boxSizing:"border-box", cursor:"pointer"}}>
          📂 백업 파일 불러오기
          <input type="file" accept=".json,application/json,text/plain" onChange={loadBackupFile}
            style={{ display:"none" }} />
        </label>
        <textarea value={importText} onChange={(e)=>setImportText(e.target.value)} rows={2} placeholder='또는 백업 텍스트를 붙여넣기'
          style={{...inp, width:"100%", boxSizing:"border-box", resize:"none", fontFamily:"monospace", fontSize:12}} />
        <button onClick={doImport} style={{...ghost, width:"100%", marginTop:8}}>가져오기 적용</button>
        {importMsg && <div style={{ fontSize:12, color: importMsg.includes("완료")?TYPES.legs.color:C.danger, marginTop:8, lineHeight:1.55 }}>{importMsg}</div>}
      </Card>

      {/* API 키 — 없어도 대부분 쓸 수 있으니 맨 아래에 접어둔다 */}
      <div ref={(el)=>{ secRefs.current.api = el; }} />
      <Collapsible title="AI 기능 · API 키" accent={TYPES.push.color} openSignal={openSig.api}
        summary={profile.apiKey ? "연결됨" : "선택 사항"}>
        <Card>
          <div style={{ fontSize:11.5, color:C.muted, lineHeight:1.6 }}>
            자주 먹는 음식·유명 프랜차이즈는 <b style={{color:C.text}}>키 없이도 무료로 즉시</b> 계산돼요.
            목록에 없는 음식을 자동으로 채우거나, 단어장 AI 채우기를 쓰려면 본인의 Anthropic API 키를 넣으면 돼요.
            <a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" style={{ color:TYPES.push.color, marginLeft:4 }}>여기서 발급</a>
          </div>
          <ApiKeyInput value={profile.apiKey} onSave={(v)=>setProfile({apiKey:v})} />
          <div style={{ fontSize:10.5, color:C.muted, marginTop:8, lineHeight:1.5 }}>
            키는 이 브라우저에만 저장되고, 쓴 만큼만 요금이 나가요.
          </div>
        </Card>
      </Collapsible>
    </div>
  );
}

// ================= 회복 · 주간 운동 목표 =================
// 벌크 중엔 "더 많이"보다 "회복되는 만큼"이 중요해서, 경고와 목표를 함께 둔다.

// ================= 기기 간 동기화 =================
// 서버 없이 폰↔PC를 맞추려고 GitHub의 비공개 Gist를 저장소로 빌려 쓴다.
// 토큰은 앱 데이터와 분리해서 보관하므로 백업 JSON에는 절대 안 섞인다.
const CLOUD = "#8FD3FF";

function CloudSyncCard({ cloud, openSignal }) {
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
  if (!cloud) return null;

  const { cfg, state } = cloud;
  const connected = !!(cfg && cfg.gistId);

  const run = async (fn) => { setBusy(true); setMsg(""); try { await fn(); } finally { setBusy(false); } };

  const doConnect = () => run(async () => {
    if (!token.trim()) { setMsg("토큰을 붙여넣어 주세요."); return; }
    const res = await cloud.connect(token.trim());
    if (res.ok) {
      setToken("");
      setMsg(res.created
        ? `연결됐어요 (${res.login}). 지금 기록을 클라우드에 올렸어요.`
        : `연결됐어요 (${res.login}). 기존 저장소를 찾아서 이어붙였어요.`);
    }
  });

  const statusView = () => {
    if (state.status === "syncing") return { text: "동기화 중…", color: CLOUD };
    if (state.status === "error") return { text: state.msg || "오류", color: C.danger };
    if (cfg && cfg.lastSyncAt) return { text: `${cloud.fmtAgo(cfg.lastSyncAt)} 동기화`, color: C.muted };
    return { text: "아직 올린 적 없음", color: C.muted };
  };
  const st = statusView();

  if (!connected) {
    return (
      <Collapsible title="☁️ 기기 간 동기화" accent={CLOUD} summary="꺼짐" openSignal={openSignal}>
        <Card>
          <div style={{ fontSize:11.5, color:C.muted, lineHeight:1.65 }}>
            지금 기록은 <b style={{color:C.text}}>이 브라우저 안에만</b> 있어요. 폰과 PC가 따로 놀고, 폰을 바꾸면 사라져요.
            GitHub의 <b style={{color:C.text}}>비공개 Gist</b>를 저장소로 쓰면 기기끼리 자동으로 맞춰져요. 서버도 요금도 필요 없어요.
          </div>
          <div style={{ marginTop:12, padding:"11px 12px", background:C.surface2, borderRadius:10 }}>
            <div style={{ fontSize:11, fontWeight:800, color:C.text, marginBottom:7 }}>준비 (1분)</div>
            <div style={{ fontSize:11, color:C.muted, lineHeight:1.75 }}>
              1. 아래 링크에서 <b style={{color:C.text}}>Generate new token (classic)</b><br/>
              2. Expiration은 <b style={{color:C.text}}>No expiration</b><br/>
              3. 권한은 <b style={{color:C.text}}>gist 하나만</b> 체크<br/>
              4. 만들어진 <b style={{color:C.text}}>ghp_… 토큰</b>을 복사해서 아래에 붙여넣기
            </div>
            <a href="https://github.com/settings/tokens/new?scopes=gist&description=%EB%A6%B0%EB%A9%94%EC%8A%A4%EC%97%85%20%ED%8A%B8%EB%9E%98%EC%BB%A4"
              target="_blank" rel="noreferrer"
              style={{ display:"block", marginTop:9, fontSize:12, fontWeight:800, color:CLOUD, textDecoration:"none" }}>
              → GitHub에서 토큰 만들기
            </a>
          </div>
          <input value={token} onChange={(e)=>setToken(e.target.value)} placeholder="ghp_ 로 시작하는 토큰"
            autoComplete="off" spellCheck={false}
            style={{...inp, width:"100%", boxSizing:"border-box", marginTop:10, fontFamily:"monospace", fontSize:12.5}} />
          <button onClick={doConnect} disabled={busy}
            style={{...primary(CLOUD), width:"100%", marginTop:9, opacity:busy?0.6:1}}>
            {busy ? "확인 중…" : "연결하기"}
          </button>
          {(msg || state.msg) && (
            <div style={{ fontSize:11.5, marginTop:9, lineHeight:1.55,
              color: state.status==="error" ? C.danger : CLOUD }}>{msg || state.msg}</div>
          )}
          <div style={{ fontSize:10.5, color:C.muted, marginTop:9, lineHeight:1.55 }}>
            토큰은 이 브라우저에만 저장되고, 백업 파일에는 포함되지 않아요. gist 권한만 줬으면 다른 저장소는 건드릴 수 없어요.
          </div>
        </Card>
      </Collapsible>
    );
  }

  return (
    <Card>
      <Row>
        <span style={lbl}>☁️ 기기 간 동기화</span>
        <span style={{ fontSize:11.5, color:st.color, fontWeight: state.status==="error"?800:600 }}>{st.text}</span>
      </Row>

      <div style={{ fontSize:11.5, color:C.muted, marginTop:8, lineHeight:1.55 }}>
        {cfg.login ? `${cfg.login} 계정의 비공개 Gist에 저장 중` : "비공개 Gist에 저장 중"}
      </div>

      {/* 자동 동기화 토글 */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10,
        marginTop:11, padding:"11px 12px", background:C.surface2, borderRadius:10 }}>
        <div style={{ minWidth:0 }}>
          <div style={{ fontSize:12.5, fontWeight:800, color:C.text }}>자동 동기화</div>
          <div style={{ fontSize:10.5, color:C.muted, marginTop:3, lineHeight:1.5 }}>
            기록하면 잠시 뒤 알아서 올리고, 앱을 켤 때 다른 기기 변경을 확인해요
          </div>
        </div>
        <button onClick={()=>cloud.setAuto(cfg.auto === false)}
          style={{ width:48, height:28, borderRadius:99, flexShrink:0, cursor:"pointer", position:"relative",
            border:`1px solid ${cfg.auto === false ? C.line : CLOUD}`,
            background: cfg.auto === false ? C.surface : tint(CLOUD,0.3) }}>
          <span style={{ position:"absolute", top:3, left: cfg.auto === false ? 4 : 24, width:20, height:20,
            borderRadius:99, background: cfg.auto === false ? C.muted : CLOUD, transition:"left .15s" }} />
        </button>
      </div>

      <div style={{ display:"flex", gap:8, marginTop:10 }}>
        <button onClick={()=>run(cloud.push)} disabled={busy || state.status==="syncing"}
          style={{...primary(CLOUD), flex:1, fontSize:12.5, opacity:(busy||state.status==="syncing")?0.6:1}}>
          ↑ 지금 올리기
        </button>
        <button onClick={()=>run(cloud.pull)} disabled={busy || state.status==="syncing"}
          style={{...ghost, flex:1, fontSize:12.5, padding:"12px 0", opacity:(busy||state.status==="syncing")?0.6:1}}>
          ↓ 내려받기
        </button>
      </div>

      {state.msg && (
        <div style={{ fontSize:11.5, marginTop:9, lineHeight:1.55,
          color: state.status==="error" ? C.danger : CLOUD }}>{state.msg}</div>
      )}

      <div style={{ fontSize:10.5, color:C.muted, marginTop:10, lineHeight:1.55 }}>
        다른 기기에서도 <b style={{color:C.text}}>같은 토큰</b>으로 연결하면 저장소를 자동으로 찾아 이어붙여요.
        내려받기는 이 기기 기록을 덮어쓰지만, 무엇이 달라지는지 먼저 보여주고 되돌릴 수도 있어요.
      </div>

      <div style={{ marginTop:11, textAlign:"right" }}>
        {confirmOff ? (
          <button onClick={()=>{ cloud.disconnect(); setConfirmOff(false); setMsg(""); }}
            style={{ background:tint(C.danger,0.16), border:`1px solid ${C.danger}`, color:C.danger,
              borderRadius:9, padding:"7px 12px", cursor:"pointer", fontSize:11, fontWeight:800 }}>
            정말 해제할까요? (클라우드 기록은 남아요)
          </button>
        ) : (
          <button onClick={()=>setConfirmOff(true)}
            style={{ background:"none", border:"none", color:C.muted, fontSize:11, cursor:"pointer",
              textDecoration:"underline" }}>연결 해제</button>
        )}
      </div>
    </Card>
  );
}

function BodyCompCard({ sorted, profile }) {
  const [range, setRange] = useState(8); // 비교 기간(주)
  const withBf = sorted.filter(m => num(m.fat) > 0);
  const latest = sorted.length ? sorted[sorted.length-1] : null;
  const cur = bodyComp(latest);

  if (!cur) return null;
  const zone = bfZone(cur.bf, profile.sex);
  const goalBF = num(profile.goalFat);
  const targetW = (cur.lbm!=null && goalBF>0) ? weightAtBF(cur.lbm, goalBF) : null;
  const toLose = targetW!=null ? rd1(cur.weight - targetW) : null;

  // 선택한 기간 안에서 가장 오래된 체지방 측정과 최신을 비교
  const cutoff = (()=>{ const d=new Date(); d.setDate(d.getDate()-range*7); return keyOf(d.getFullYear(),d.getMonth(),d.getDate()); })();
  const inRange = withBf.filter(m => m.date >= cutoff);
  const base = inRange.length>=2 ? inRange[0] : (withBf.length>=2 ? withBf[withBf.length-2] : null);
  const trend = (base && withBf.length>=2) ? compTrend(base, withBf[withBf.length-1]) : null;
  const goalKey = profile.macroGoal || "lean";
  const goal = goalOf(goalKey);
  const verdict = (goalKey==="cut" || goalKey==="recomp")
    ? cutVerdict(trend, cur.weight, goalKey) : bulkVerdict(trend, cur.weight, goalKey);
  // 목표 체지방까지 — 지금 감량 페이스가 있으면 그걸로, 없으면 다이어트 권장 속도 가운데값으로
  const cutRate = goalOf("cut").rate;
  const recPace = rd1(cur.weight * Math.abs(cutRate.lo + cutRate.hi) / 2 / 100);
  const curPace = (trend && !trend.tooShort && trend.perWeek < -0.05) ? Math.abs(trend.perWeek) : null;
  const pace = curPace || recPace;
  const etaWeeks = (toLose!=null && toLose>0.2) ? Math.ceil(toLose / pace) : null;
  const etaDate = etaWeeks ? (()=>{ const d=new Date(); d.setDate(d.getDate()+etaWeeks*7); return `${d.getFullYear()}.${d.getMonth()+1}`; })() : null;
  const toneColor = { good:TYPES.legs.color, warn:C.amber, bad:C.danger };

  return (
    <Card>
      <Row><span style={lbl}>체성분 분석</span>
        {cur.bf!=null && zone && (
          <span style={{ fontSize:11, fontWeight:800, color:zone.color, background:tint(zone.color,0.14),
            border:`1px solid ${tint(zone.color,0.4)}`, borderRadius:999, padding:"3px 10px" }}>{zone.key}</span>
        )}
      </Row>

      {cur.bf==null ? (
        <div style={{ fontSize:12.5, color:C.muted, marginTop:10, lineHeight:1.7 }}>
          체중만 있으면 늘어난 게 <b style={{color:C.text}}>근육인지 체지방인지</b> 알 수 없어요.
          아래 측정 추가에서 <b style={{color:C.text}}>체지방률</b>을 같이 넣으면 방향까지 알려드려요.
          <div style={{ fontSize:11, marginTop:7 }}>인바디·가정용 체성분계 값이면 충분해요.</div>
        </div>
      ) : (<>
        {/* 현재 구성 */}
        <div style={{ display:"flex", gap:6, marginTop:12 }}>
          {[["체중", `${cur.weight}`, "kg", C.text],
            ["체지방", `${cur.bf}`, "%", zone?zone.color:C.muted],
            ["체지방량", `${cur.fatKg}`, "kg", "#FF8C42"],
            ["제지방량", `${cur.lbm}`, "kg", TYPES.legs.color]].map(([label,v,unit,col])=>(
            <div key={label} style={{ flex:1, minWidth:0, background:C.surface2, borderRadius:10, padding:"9px 6px", textAlign:"center" }}>
              <div style={{ fontSize:9.5, color:C.muted, fontWeight:600 }}>{label}</div>
              <div style={{ fontSize:15, fontWeight:800, color:col, marginTop:2 }}>{v}<span style={{ fontSize:9, color:C.muted }}>{unit}</span></div>
            </div>
          ))}
        </div>
        {/* 체지방 : 제지방 비율 막대 */}
        <div style={{ display:"flex", height:9, borderRadius:99, overflow:"hidden", marginTop:9 }}>
          <div style={{ width:`${100-cur.bf}%`, background:TYPES.legs.color }} />
          <div style={{ width:`${cur.bf}%`, background:"#FF8C42" }} />
        </div>
        <div style={{ display:"flex", justifyContent:"space-between", marginTop:5 }}>
          <span style={{ fontSize:9.5, color:TYPES.legs.color, fontWeight:700 }}>제지방 {100-cur.bf}%</span>
          <span style={{ fontSize:9.5, color:"#FF8C42", fontWeight:700 }}>체지방 {cur.bf}%</span>
        </div>
        {cur.muscle!=null && (
          <div style={{ fontSize:10.5, color:C.muted, marginTop:7 }}>입력한 골격근량 {cur.muscle}kg · 제지방량에는 뼈·수분도 포함돼요</div>
        )}

        {/* 구간 조언 */}
        {zone && (
          <div style={{ marginTop:12, padding:"11px 12px", borderRadius:10,
            background:tint(zone.color,0.09), border:`1px solid ${tint(zone.color,0.32)}` }}>
            <div style={{ fontSize:12, fontWeight:800, color:zone.color }}>
              체지방 {cur.bf}% · {zone.key} 구간
            </div>
            <div style={{ fontSize:11.5, color:C.muted, marginTop:4, lineHeight:1.6 }}>{zone.advice}</div>
          </div>
        )}

        {/* 목표 체지방률까지 */}
        {targetW!=null ? (
          <div style={{ marginTop:10, padding:"11px 12px", borderRadius:10, background:C.surface2 }}>
            <div style={{ fontSize:11.5, color:C.muted, fontWeight:700, marginBottom:6 }}>목표 체지방 {goalBF}%까지</div>
            {toLose > 0.2 ? (
              <div style={{ fontSize:12.5, lineHeight:1.7 }}>
                지금 근육을 <b style={{color:C.text}}>그대로 유지</b>하면서 체지방만 줄이면
                <b style={{color:"#FF8C42"}}> {Math.abs(toLose)}kg 감량</b> → 약 <b style={{color:C.text}}>{targetW}kg</b>에서 목표에 닿아요.
                <div style={{ fontSize:11, color:C.muted, marginTop:5, lineHeight:1.6 }}>
                  {curPace ? "지금 페이스" : "권장 속도"}(주 {pace}kg)로 약 <b style={{color:C.text}}>{etaWeeks}주</b> · {etaDate}월 즈음 도달해요.
                  {curPace && curPace > Math.abs(rd1(cur.weight*cutRate.lo/100)) ? " 다만 지금 속도는 근손실 위험이 있어요." : ""}
                  <div>근육을 지키는 속도는 주 {Math.abs(rd1(cur.weight*cutRate.hi/100))}~{Math.abs(rd1(cur.weight*cutRate.lo/100))}kg이에요.</div>
                </div>
              </div>
            ) : toLose < -0.2 ? (
              <div style={{ fontSize:12.5, lineHeight:1.7 }}>
                목표보다 이미 <b style={{color:TYPES.legs.color}}>{Math.abs(toLose)}kg 여유</b>가 있어요.
                제지방을 유지하며 <b style={{color:C.text}}>{targetW}kg</b>까지는 늘려도 목표 체지방률 안이에요.
              </div>
            ) : (
              <div style={{ fontSize:12.5, color:TYPES.legs.color, fontWeight:700 }}>🎉 목표 체지방률에 도달했어요</div>
            )}
          </div>
        ) : (
          <div style={{ fontSize:11, color:C.muted, marginTop:10, lineHeight:1.55 }}>
            위 목표 칸에 <b style={{color:C.text}}>목표 체지방 %</b>를 넣으면, 근육을 지키면서 몇 kg까지 빼면 되는지 계산해드려요.
          </div>
        )}

        {/* 추세 + 방향 */}
        <div style={{ height:1, background:C.line, margin:"14px 0 12px" }} />
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:9 }}>
          <span style={{ fontSize:11.5, color:C.muted, fontWeight:700 }}>변화 추세</span>
          <div style={{ display:"flex", gap:5 }}>
            {[[4,"4주"],[8,"8주"],[12,"12주"]].map(([v,label])=>(
              <button key={v} onClick={()=>setRange(v)} style={{...chip(range===v, TYPES.push.color), padding:"4px 10px", fontSize:11}}>{label}</button>
            ))}
          </div>
        </div>

        {!trend ? (
          <div style={{ fontSize:12, color:C.muted, lineHeight:1.6 }}>
            체지방률을 포함한 측정이 <b style={{color:C.text}}>2회 이상</b> 있어야 근육·지방 변화를 나눠 볼 수 있어요.
          </div>
        ) : trend.tooShort ? (
          <div style={{ fontSize:12, color:C.muted, lineHeight:1.6 }}>측정 간격이 {trend.days}일이라 아직 추세로 보기 어려워요. 2주쯤 뒤에 다시 재보세요.</div>
        ) : (<>
          <div style={{ display:"flex", gap:6 }}>
            {[["체중", trend.dW, "kg", C.text],
              ["제지방", trend.dLbm, "kg", TYPES.legs.color],
              ["체지방", trend.dFat, "kg", "#FF8C42"]].map(([label,v,unit,col])=>(
              <div key={label} style={{ flex:1, background:C.surface2, borderRadius:10, padding:"9px 6px", textAlign:"center" }}>
                <div style={{ fontSize:9.5, color:C.muted, fontWeight:600 }}>{label}</div>
                <div style={{ fontSize:15, fontWeight:800, marginTop:2,
                  color: label==="체지방" ? (v>0?C.danger:TYPES.legs.color) : (v>0?col:C.danger) }}>
                  {v>0?"+":""}{v}<span style={{ fontSize:9, color:C.muted }}>{unit}</span>
                </div>
              </div>
            ))}
          </div>
          <div style={{ fontSize:10.5, color:C.muted, marginTop:7, lineHeight:1.55 }}>
            {trend.days}일 동안 · 주 평균 {trend.perWeek>0?"+":""}{trend.perWeek}kg
            {` (${goal.label} 권장 주 ${goal.rate.lo>0?"+":""}${rd1(cur.weight*goal.rate.lo/100)}~${goal.rate.hi>0?"+":""}${rd1(cur.weight*goal.rate.hi/100)}kg)`}
          </div>

          {verdict && (
            <div style={{ marginTop:11, padding:"12px 13px", borderRadius:11,
              background:tint(toneColor[verdict.tone],0.1), border:`1px solid ${tint(toneColor[verdict.tone],0.38)}` }}>
              <div style={{ fontSize:12.5, fontWeight:800, color:toneColor[verdict.tone] }}>
                {verdict.tone==="good"?"✓ ":verdict.tone==="bad"?"⚠️ ":"⚡ "}{verdict.title}
              </div>
              <div style={{ fontSize:11.5, color:C.muted, marginTop:5, lineHeight:1.65 }}>{verdict.msg}</div>
            </div>
          )}
        </>)}

        <div style={{ fontSize:10, color:C.muted, marginTop:11, lineHeight:1.5, opacity:0.8 }}>
          체성분계 값은 측정마다 오차가 있어요. 같은 시간·같은 조건에서 2~3주에 한 번 재고, 하루 값보다 몇 주 흐름을 보세요.
        </div>
      </>)}
    </Card>
  );
}

// ================= 탄단지 비율 =================
// 실제 섭취 비율(칼로리 기준)을 권장 비율과 나란히 비교

const Field = ({label,v,on}) => (
  <div style={{ flex:1, minWidth:0 }}>
    <div style={{ fontSize:10.5, color:C.muted, marginBottom:4 }}>{label}</div>
    <input value={v} onChange={(e)=>on(e.target.value)} inputMode="decimal" style={{...inp, width:"100%", boxSizing:"border-box"}} />
  </div>
);

function ApiKeyInput({ value, onSave }) {
  const [draft, setDraft] = useState(value || "");
  const [show, setShow] = useState(false);
  const [saved, setSaved] = useState(false);
  useEffect(()=>{ setDraft(value||""); }, [value]);
  const save = () => { onSave(draft.trim()); setSaved(true); setTimeout(()=>setSaved(false), 1500); };
  return (
    <div style={{ marginTop:10 }}>
      <div style={{ display:"flex", gap:6 }}>
        <input value={draft} onChange={(e)=>setDraft(e.target.value)} type={show?"text":"password"}
          placeholder="sk-ant-..." style={{...inp, flex:1, minWidth:0, fontFamily:"monospace", fontSize:12.5}} />
        <button onClick={()=>setShow((s)=>!s)} style={{...stepBtn, width:44}}>{show?"숨김":"보기"}</button>
      </div>
      <button onClick={save} style={{...primary(TYPES.push.color), width:"100%", marginTop:8}}>{saved?"저장됨 ✓":"키 저장"}</button>
    </div>
  );
}
