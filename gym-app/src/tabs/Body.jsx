import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { C, PLATE, disp, tint, todayKey, uid, num, show1, rd1, normalize, MACRO_GOALS, goalOf, goalPlan, fmtSurplusRange, formulaTDEE, adaptiveTDEE, busyStatus,
  ConfirmX, inp, primary, ghost, stepBtn, chip } from "../shared.jsx";
import { Icon } from "../icons.jsx";
import { ListRows, InfoSheet } from "./ListSheet.jsx";
import { BAR_H, COMPOSER_H } from "./TodayParts.jsx";
import { LEAN, FAT, NOISE, buildDiscs, PlateGrid, CompareBars, BodyChart, MeasureSheet } from "./BodyParts.jsx";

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
    { max:8,  key:"매우 낮음", color:"#7FAEFF" },
    { max:15, key:"이상적",    color:"#4FC27E" },
    { max:20, key:"보통",      color:"#F7C325" },
    { max:25, key:"높음",      color:"#FF9A5C" },
    { max:99, key:"매우 높음", color:"#FF7B72" },
  ],
  f: [
    { max:16, key:"매우 낮음", color:"#7FAEFF" },
    { max:23, key:"이상적",    color:"#4FC27E" },
    { max:28, key:"보통",      color:"#F7C325" },
    { max:33, key:"높음",      color:"#FF9A5C" },
    { max:99, key:"매우 높음", color:"#FF7B72" },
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
      return { tone:"warn", title:"근육이 줄었어요", msg:"단백질 목표를 채우고 있는지, 근력운동 무게가 유지되는지 먼저 점검하세요." };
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
    return { tone:"warn", title:"근육이 줄었어요",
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

const DAY = 86400000;
const dayGap = (a, b) => Math.round((new Date(b+"T00:00:00") - new Date(a+"T00:00:00")) / DAY);
const mdText = (k) => `${+k.slice(5,7)}월 ${+k.slice(8)}일`;
const small = { fontSize:14, color:C.muted, lineHeight:1.55 };
const h2 = { ...disp, margin:0, fontSize:24, lineHeight:1.25 };

export default function Body({ data, persist, mutate, latestWeight, tdee, cloud, focus, onFocusDone, onQuick }) {
  // 열린 시트: { k:"profile"|"measure"|"history"|"backup"|"cloud"|"api", at:시트 안에서 바로 보여줄 자리, date }
  const [open, setOpen] = useState(null);
  // 오늘 탭의 설정에서 넘어온 경우 해당 시트를 바로 연다
  useEffect(()=>{
    if (!focus) return;
    setOpen({ k:focus });
    if (onFocusDone) onFocusDone();
  }, [focus, onFocusDone]);
  const [showGoal, setShowGoal] = useState(false);
  const [metric, setMetric] = useState("weight");
  const [far, setFar] = useState(false);       // 비교: 지난번 / 두 달 전
  const profile = data.profile;
  const setProfile = (patch) => mutate((prev)=>({ ...prev, profile:{ ...prev.profile, ...patch } }));

  const sorted = [...data.measurements].sort((a,b)=>a.date.localeCompare(b.date));
  const latest = sorted[sorted.length-1] || null;
  const goalKey = profile.macroGoal || "lean", goal = goalOf(goalKey);
  const goalW = num(profile.goalWeight), goalBF = num(profile.goalFat);

  // 체중만 잰 날이면 가장 최근 체지방률을 빌려 와 나눠 보여준다 (한 달 안에 잰 것만)
  const lastFat = [...sorted].reverse().find(m=>num(m.fat)>0) || null;
  const borrowed = !!(latest && !(num(latest.fat)>0) && lastFat && dayGap(lastFat.date, latest.date)<=31);
  const cur = bodyComp(latest && borrowed ? { ...latest, fat:lastFat.fat } : latest);
  const zone = cur ? bfZone(cur.bf, profile.sex) : null;

  // ---------- 원판 그림: 무엇을 얼마나 빼거나 더할지 ----------
  const targetW = cur && cur.lbm!=null && goalBF>0 ? weightAtBF(cur.lbm, goalBF) : null;
  const toLose = targetW!=null ? rd1(cur.weight-targetW) : null;
  const growing = goalKey==="lean" || goalKey==="bulk";
  let delta = 0, headline = "", goalWeight = null;
  if (cur) {
    if (growing && goalW-cur.weight > 0.2) { delta = rd1(goalW-cur.weight); goalWeight = goalW; headline = `${show1(delta)}kg만 늘리면 목표`; }
    else if (toLose > 0.2) { delta = -toLose; goalWeight = targetW; headline = `지방 ${show1(toLose)}kg만 빼면 목표`; }
    else if (toLose!=null) headline = "체지방 목표를 채웠어요";
    else if (goalW && Math.abs(goalW-cur.weight) > 0.2) { delta = rd1(goalW-cur.weight); goalWeight = goalW; headline = delta<0 ? `${show1(-delta)}kg만 빼면 목표` : `${show1(delta)}kg만 늘리면 목표`; }
    else if (goalW) headline = "목표 체중에 왔어요";
    else headline = cur.bf!=null ? `몸의 ${show1(cur.bf)}%가 지방` : `지금 ${show1(cur.weight)}kg`;
  }
  const goalOn = showGoal && !!delta;
  const slots = cur ? buildDiscs({ ...cur, delta, showGoal:goalOn }) : [];
  const fatNow = cur?.fatKg!=null ? (goalOn && delta<0 ? rd1(Math.max(0, cur.fatKg+delta)) : cur.fatKg) : null;
  const pctNow = cur?.bf!=null ? (goalOn && delta<0 ? (goalWeight===targetW ? goalBF : rd1(fatNow/goalWeight*100)) : cur.bf) : null;

  // ---------- 추세 ----------
  const etaTo = (remain, pace) => {   // 지금 속도로 언제 닿는지. 거꾸로 가거나 거의 멈췄으면 없음
    if (!pace || Math.abs(pace)<0.03 || Math.sign(pace)!==Math.sign(remain)) return null;
    const days = Math.round(remain/pace*7);
    if (days > 365) return null;   // 너무 먼 예상은 맞지 않아서 안 보여준다
    const d = new Date(); d.setDate(d.getDate()+days);
    return { d, days };
  };
  const pace = (()=>{   // 최근 42일 체중 변화 (주당)
    if (sorted.length<2) return null;
    let pts = sorted.filter(m=>dayGap(m.date, latest.date)<=42);
    if (pts.length<2) pts = sorted.slice(-2);
    const days = dayGap(pts[0].date, latest.date);
    return days>=7 ? (latest.weight-pts[0].weight)/days*7 : null;
  })();
  const etaMain = delta ? etaTo(delta, pace) : null;
  const etaText = (e) => { const y = new Date().getFullYear(); return e.days<=70 ? `${e.d.getMonth()+1}월 ${e.d.getDate()}일쯤` : `${e.d.getFullYear()!==y ? (e.d.getFullYear()===y+1?"내년 ":`${e.d.getFullYear()}년 `) : ""}${e.d.getMonth()+1}월쯤`; };

  // 지난번과 비교 — 체지방까지 잰 기록끼리만
  const withFat = sorted.filter(m=>num(m.fat)>0);
  const lastF = withFat[withFat.length-1];
  const prevF = withFat.slice(0, -1).filter(m=>dayGap(m.date, lastF.date)>=7).pop() || null;
  const farF = lastF ? withFat.filter(m=>{ const d = dayGap(m.date, lastF.date); return d>=42 && d<=100; }).sort((a,b)=>Math.abs(dayGap(a.date,lastF.date)-60)-Math.abs(dayGap(b.date,lastF.date)-60))[0] || null : null;
  const hasFar = !!(farF && prevF && farF.date!==prevF.date);
  const base = far && hasFar ? farF : prevF;
  const trend = base ? compTrend(base, lastF) : null;
  const verdict = trend && !trend.partial && !trend.tooShort ? (growing ? bulkVerdict(trend, lastF.weight, goalKey) : cutVerdict(trend, lastF.weight, goalKey)) : null;
  const quiet = trend && Math.max(Math.abs(trend.dW), Math.abs(trend.dLbm||0), Math.abs(trend.dFat||0)) <= NOISE;

  // ---------- 변화 그래프 ----------
  const MET = { weight:{ l:"체중", u:"kg", of:(m)=>num(m.weight), goal:goalW }, fat:{ l:"체지방", u:"%", of:(m)=>num(m.fat), goal:goalBF }, muscle:{ l:"골격근", u:"kg", of:(m)=>num(m.muscle), goal:0 } };
  const M = MET[metric];
  const pts = sorted.map(m=>({ date:m.date, v:M.of(m) })).filter(p=>p.v>0);
  const diff = pts.length>1 ? rd1(pts[pts.length-1].v-pts[0].v) : 0;
  const old = pts.length>1 && dayGap(pts[0].date, todayKey())>330 ? `${pts[0].date.slice(2,4)}년 ` : "";
  const chartEta = metric==="weight" && goalW && latest && Math.abs(goalW-latest.weight)>0.1 ? etaTo(goalW-latest.weight, pace) : null;

  // ---------- 백업·동기화 상태 ----------
  const sinceBackup = data.lastBackupAt ? Math.floor((Date.now()-data.lastBackupAt)/DAY) : null;
  const worthBackup = Object.keys(data.schedule).length >= 3 || data.measurements.length >= 2;
  const backupStale = worthBackup && (sinceBackup===null || sinceBackup>=7);
  const synced = !!(cloud?.cfg && cloud.cfg.gistId), syncErr = synced && cloud.state.status==="error";

  // ---------- 저장 ----------
  const saveMeasure = (entry, oldId) => {
    persist({ ...data, measurements:[...data.measurements.filter(x=>x.date!==entry.date && x.id!==oldId), { id:uid(), ...entry }] });
    setOpen(null); setShowGoal(false);
  };
  const rmMeasure = (id) => { const it=data.measurements.find(x=>x.id===id);
    persist({ ...data, measurements:data.measurements.filter(x=>x.id!==id) }, it?`${mdText(it.date)} 측정`:"측정 기록"); };

  const seg = (on) => ({ minHeight:44, border:"none", borderRadius:6, padding:"0 14px", fontSize:15, fontWeight: on?700:600, background: on?C.accent:"none", color: on?C.ink:C.muted, cursor:"pointer", whiteSpace:"nowrap" });
  const stat = (dot, l, v, u, note) => (
    <div style={{ minWidth:0 }}>
      <div style={{ display:"flex", alignItems:"center", gap:6, fontSize:14, color:"#D5D9E0", whiteSpace:"nowrap" }}>{dot && <i style={{ width:12, height:12, borderRadius:"50%", background:dot, flexShrink:0 }} />}{l}</div>
      <div style={{ ...disp, fontSize:"min(30px, 8vw)", lineHeight:1.2, marginTop:4, whiteSpace:"nowrap" }}>{v}<span style={{ fontSize:"0.55em" }}>{u}</span></div>
      {note && <div style={{ fontSize:13, fontWeight:600, color:note.c, marginTop:1 }}>{note.t}</div>}
    </div>
  );

  return (
    <div style={{ paddingBottom:COMPOSER_H-12 }}>
      <header style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", padding:"24px 20px 0" }}>
        <h1 style={{ ...disp, margin:0, fontSize:26, lineHeight:1.2 }}>내 몸</h1>
        {latest && <span style={{ fontSize:14, color:C.muted }}>{mdText(latest.date)} 측정</span>}
      </header>

      {!cur ? (
        <section style={{ padding:"18px 20px 0" }}>
          <h2 style={{ ...disp, margin:0, fontSize:30, lineHeight:1.25 }}>첫 몸무게를 적어요</h2>
          <p style={{ margin:"6px 0 18px", fontSize:15, color:C.muted, lineHeight:1.5 }}>1kg이 원판 하나로 쌓여요. 체지방도 적으면 근육과 지방이 나뉘어 보여요</p>
          <PlateGrid slots={Array.from({ length:60 }, ()=>({ c:C.steel, solid:0, cut:1 }))} label="아직 측정 기록이 없어요" />
        </section>
      ) : (<>
        <section style={{ padding:"18px 20px 0" }}>
          <h2 style={{ ...disp, margin:0, fontSize:"min(32px, 8.400vw)", lineHeight:1.2, wordBreak:"keep-all" }}>{headline}</h2>
          <p style={{ margin:"6px 0 0", fontSize:15, color:C.muted, lineHeight:1.5 }}>원판 하나가 1kg{etaMain ? `, 지금 속도면 ${etaText(etaMain)}` : "이에요"}</p>
        </section>
        <section style={{ padding:"20px 16px 0" }}>
          <PlateGrid slots={slots} showGoal={goalOn} losing={delta<0}
            label={cur.lbm!=null ? `몸무게 ${cur.weight}kg: 근육과 뼈 ${cur.lbm}kg, 지방 ${cur.fatKg}kg${delta ? `, 목표까지 ${Math.abs(delta)}kg` : ""}` : `몸무게 ${cur.weight}kg`} />
          {delta!==0 && (
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:4, background:C.surface, borderRadius:8, padding:4, marginTop:18 }}>
              <button onClick={()=>setShowGoal(false)} aria-pressed={!goalOn} style={seg(!goalOn)}>지금 {show1(cur.weight)}kg</button>
              <button onClick={()=>setShowGoal(true)} aria-pressed={goalOn} style={seg(goalOn)}>목표 {show1(goalWeight)}kg</button>
            </div>
          )}
        </section>
        {cur.lbm!=null ? (
          <section style={{ display:"grid", gridTemplateColumns:"repeat(3, minmax(0, 1fr))", gap:10, padding:"22px 20px 0" }}>
            {stat(LEAN, "근육과 뼈", show1(cur.lbm), "kg")}
            {stat(FAT, "지방", show1(fatNow), "kg")}
            {goalOn && delta>0 ? stat(C.good, "늘릴 양", show1(delta), "kg") : stat(null, "체지방", show1(pctNow), "%", !goalOn && zone ? { t:zone.key, c:zone.color } : null)}
          </section>
        ) : <p style={{ ...small, margin:"14px 20px 0" }}>체지방도 같이 적으면 근육과 지방이 다른 색으로 나뉘어요</p>}
        {borrowed && <p style={{ ...small, fontSize:13, margin:"8px 20px 0" }}>체지방은 {mdText(lastFat.date)}에 잰 값이에요</p>}
        {!delta && !goalW && !goalBF && <button onClick={()=>setOpen({ k:"profile", at:"goal" })} style={{ ...ghost, display:"block", width:"calc(100% - 32px)", margin:"16px 16px 0", minHeight:48, background:C.surface }}>목표 정하기</button>}

        {trend && !trend.partial && !trend.tooShort && (
          <section style={{ padding:"34px 20px 0" }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10 }}>
              <h2 style={{ ...h2, wordBreak:"keep-all" }}>{quiet ? (far && hasFar ? "두 달 전이랑 비슷해요" : "지난번이랑 비슷해요") : verdict?.title}</h2>
              {!hasFar && <span style={{ fontSize:14, color:C.muted, flexShrink:0 }}>{trend.days}일 전보다</span>}
            </div>
            {hasFar && (
              <div style={{ display:"flex", gap:6, marginTop:10 }}>
                {[[false, `${dayGap(prevF.date, lastF.date)}일 전보다`], [true, `${dayGap(farF.date, lastF.date)}일 전보다`]].map(([v, l])=>(
                  <button key={l} onClick={()=>setFar(v)} aria-pressed={far===v} style={{ ...seg(far===v), minHeight:40, background: far===v?C.accent:C.surface }}>{l}</button>
                ))}
              </div>
            )}
            <CompareBars rows={[{ label:"체중", v:trend.dW, unit:"kg", color:"#A9AFBA" }, { label:"근육과 뼈", v:trend.dLbm, unit:"kg", color:LEAN }, { label:"지방", v:trend.dFat, unit:"kg", color:FAT }]} />
            {!quiet && verdict && <p style={{ margin:"12px 0 0", fontSize:15, lineHeight:1.55 }}>{verdict.msg}</p>}
          </section>
        )}

        <section style={{ padding:"34px 0 0" }}>
          <div style={{ padding:"0 20px" }}>
            <h2 style={{ ...h2, wordBreak:"keep-all" }}>{pts.length<2 ? "변화 그래프" : Math.abs(diff)<0.05 ? `${old}${+pts[0].date.slice(5,7)}월과 같아요` : `${old}${+pts[0].date.slice(5,7)}월부터 ${metric==="weight"?"":M.l+" "}${show1(Math.abs(diff))}${M.u} ${diff<0?"줄었어요":"늘었어요"}`}</h2>
            {chartEta && <p style={{ margin:"4px 0 0", fontSize:15, color:C.muted }}>목표 {show1(goalW)}kg은 {etaText(chartEta)}</p>}
            <div style={{ display:"grid", gridTemplateColumns:"repeat(3, 1fr)", gap:4, background:C.surface, borderRadius:8, padding:4, marginTop:12 }}>
              {Object.entries(MET).map(([k, x])=><button key={k} onClick={()=>setMetric(k)} aria-pressed={metric===k} style={{ ...seg(metric===k), minHeight:40, padding:0 }}>{x.l}</button>)}
            </div>
          </div>
          {pts.length<2 ? <p style={{ ...small, margin:"14px 20px 0" }}>{M.l}을 두 번 넘게 재면 그래프가 나와요</p>
            : <div style={{ marginTop:8, padding:"0 4px" }}><BodyChart points={pts} goal={M.goal || null} unit={M.u} /></div>}
        </section>
      </>)}

      <ListRows style={{ marginTop:28 }} rows={[
        { key:"profile", label:"프로필과 목표", value:goal.label, onClick:()=>setOpen({ k:"profile" }) },
        { key:"kcal", label:"하루 목표", value: tdee!=null ? `${(tdee+num(profile.surplus)).toLocaleString()}kcal` : "프로필 필요", onClick:()=>setOpen({ k:"profile", at: tdee!=null?"kcal":"info" }) },
        { key:"tdee", label:"유지 칼로리", value: tdee!=null ? `${tdee.toLocaleString()}kcal` : "프로필 필요", onClick:()=>setOpen({ k:"profile", at: tdee!=null?"tdee":"info" }) },
        { key:"history", label:"측정 이력", value:`${sorted.length}번`, onClick:()=>setOpen({ k:"history" }) },
        { key:"backup", label:"백업", value: backupStale ? (sinceBackup===null ? "아직 안 했어요" : `${sinceBackup}일 전`) : sinceBackup===null ? "" : sinceBackup===0 ? "오늘 했어요" : `${sinceBackup}일 전`, tone: backupStale?C.accent:null, onClick:()=>setOpen({ k:"backup" }) },
        cloud && { key:"cloud", label:"기기 간 동기화", value: syncErr ? "오류" : synced ? "켜짐" : "꺼짐", tone: syncErr?C.danger:null, onClick:()=>setOpen({ k:"cloud" }) },
        { key:"api", label:"AI 기능", value: profile.apiKey ? "연결됨" : "선택 사항", onClick:()=>setOpen({ k:"api" }) },
      ]} />

      <BodyDock onMeasure={()=>setOpen({ k:"measure" })} onQuick={onQuick} />

      {open?.k==="measure" && <MeasureSheet key={open.date||"new"} measurements={data.measurements} date={open.date} down={growing?false:goalKey==="recomp"?null:true} onSave={saveMeasure} onClose={()=>setOpen(null)} />}
      {open?.k==="history" && (
        <InfoSheet title="측정 이력" onClose={()=>setOpen(null)}>
          {!sorted.length && <p style={small}>아직 측정 기록이 없어요.</p>}
          {[...sorted].reverse().map((x)=>(
            <div key={x.id} style={{ display:"flex", alignItems:"center", gap:8, borderBottom:`1px solid ${C.line}` }}>
              <button onClick={()=>setOpen({ k:"measure", date:x.date })} aria-label={`${mdText(x.date)} 측정 고치기`} style={{ flex:1, minWidth:0, minHeight:60, padding:"10px 0", border:"none", background:"none", color:C.text, textAlign:"left", cursor:"pointer" }}>
                <span style={{ display:"block", fontSize:14, color:C.muted }}>{x.date.replace(/-/g, ".")}</span>
                <span style={{ display:"block", fontSize:16, fontWeight:600, marginTop:2 }}>{x.weight}kg{num(x.fat)>0?`, 체지방 ${x.fat}%`:""}{num(x.muscle)>0?`, 골격근 ${x.muscle}kg`:""}</span>
                {x.note && <span style={{ display:"block", fontSize:13, color:C.muted, marginTop:2 }}>{x.note}</span>}
              </button>
              <ConfirmX onConfirm={()=>rmMeasure(x.id)} label="측정 삭제" />
            </div>
          ))}
          {sorted.length>0 && <p style={{ ...small, fontSize:13, marginTop:12 }}>누르면 고칠 수 있어요</p>}
        </InfoSheet>
      )}
      {open?.k==="profile" && <ProfileSheet at={open.at} data={data} setProfile={setProfile} tdee={tdee} weight={latestWeight} lbm={cur?.lbm} fat={cur?.bf} onClose={()=>setOpen(null)} />}
      {open?.k==="backup" && <BackupSheet data={data} persist={persist} mutate={mutate} since={sinceBackup} stale={backupStale} onClose={()=>setOpen(null)} />}
      {open?.k==="cloud" && cloud && <InfoSheet title="기기 간 동기화" onClose={()=>setOpen(null)}><CloudSync cloud={cloud} /></InfoSheet>}
      {open?.k==="api" && (
        <InfoSheet title="AI 기능" onClose={()=>setOpen(null)}>
          <p style={{ ...small, margin:"8px 0 0" }}>없어도 음식 계산은 다 돼요. 목록에 없는 음식을 자동으로 채우{data.showToeic ? "거나 단어장을 AI로 채우" : ""}고 싶을 때만 본인의 Anthropic API 키를 넣어요.</p>
          <ApiKeyInput value={profile.apiKey} onSave={(v)=>setProfile({ apiKey:v })} />
          <p style={{ ...small, fontSize:13 }}><a href="https://console.anthropic.com/settings/keys" target="_blank" rel="noreferrer" style={{ color:C.accent }}>키 발급받기</a><br/>키는 이 브라우저에만 저장되고, 쓴 만큼 요금이 나가요.</p>
        </InfoSheet>
      )}
    </div>
  );
}

// 오늘 탭의 입력칸과 같은 자리에 둔다
function BodyDock({ onMeasure, onQuick }) {
  return createPortal(
    <div style={{ position:"fixed", left:0, right:0, bottom:`calc(${BAR_H}px + env(safe-area-inset-bottom))`, maxWidth:460, margin:"0 auto", height:COMPOSER_H, boxSizing:"border-box", padding:"10px 16px", display:"flex", gap:8, background:C.bg, zIndex:40 }}>
      <button onClick={onMeasure} style={{ flex:1, minWidth:0, height:50, border:"none", borderRadius:6, background:"#FFFFFF", color:C.ink, fontSize:16, fontWeight:700, cursor:"pointer" }}>측정 기록하기</button>
      <button onClick={onQuick} aria-label="빠른 기록" style={{ width:50, height:50, flexShrink:0, border:"none", borderRadius:6, background:C.accent, color:C.ink, display:"grid", placeItems:"center", cursor:"pointer" }}><Icon name="plus" size={24} /></button>
    </div>,
    document.body
  );
}

// ================= 프로필과 목표 =================
function ProfileSheet({ at, data, setProfile, tdee, weight, lbm, fat, onClose }) {
  const profile = data.profile;
  const box = useRef(null), refs = useRef({});
  // "유지 칼로리"처럼 특정 줄을 눌러 들어오면 그 자리부터 보여준다
  useEffect(()=>{ const el = refs.current[at]; if (el && box.current) box.current.scrollTop = Math.max(0, el.offsetTop-12); }, [at]);
  const spot = (k) => (el) => { refs.current[k] = el; };
  const goalKey = profile.macroGoal || "lean", goal = goalOf(goalKey), sNow = num(profile.surplus);
  const plan = goalPlan(goalKey, tdee, sNow, weight);
  const out = sNow < goal.surplus[0] || sNow > goal.surplus[1];
  // 목표를 바꾸면 잉여 칼로리도 그 목표 권장 범위로 맞춘다 (이미 범위 안이면 그대로 둔다)
  const choose = (g) => setProfile(sNow >= g.surplus[0] && sNow <= g.surplus[1] ? { macroGoal:g.key } : { macroGoal:g.key, surplus:g.surplusDefault });
  const zone = bfZone(fat, profile.sex);
  const warn = !zone ? null
    : (goalKey==="bulk" || goalKey==="lean") && (zone.key==="높음" || zone.key==="매우 높음") ? `체지방이 ${show1(fat)}%라 다이어트나 리컴프를 먼저 하는 게 좋아요`
    : goalKey==="bulk" && zone.key==="보통" ? `체지방이 ${show1(fat)}%라 벌크업보다 린매스업이 지방이 덜 붙어요`
    : goalKey==="cut" && zone.key==="매우 낮음" ? `체지방이 이미 ${show1(fat)}%로 낮아요. 린매스업이나 리컴프가 나아요` : null;
  // 목표 체중과 목표 체지방이 서로 안 맞을 때 (근육을 유지한다고 볼 때)
  const gW = num(profile.goalWeight), gF = num(profile.goalFat);
  const fatAtGoal = lbm && gW>lbm ? rd1((1-lbm/gW)*100) : null, fitW = lbm && gF ? weightAtBF(lbm, gF) : null;
  const clash = (goalKey==="cut" || goalKey==="recomp") && fatAtGoal!=null && gF>0 && fitW && Math.abs(fatAtGoal-gF) >= 0.5;
  const busy = busyStatus(data).active;
  const h = num(profile.height), bmi = h>0 && weight ? rd1(weight/((h/100)**2)) : null;
  const step = { width:48, height:48, border:"none", borderRadius:8, background:C.surface2, color:C.text, fontSize:24, fontWeight:600, cursor:"pointer", padding:0 };
  const macro = (c, n, v) => <div><div style={{ display:"flex", alignItems:"center", gap:6, fontSize:14, color:"#D5D9E0" }}><i style={{ width:12, height:12, borderRadius:3, background:c }} />{n}</div><div style={{ fontSize:16, fontWeight:700, marginTop:3, whiteSpace:"nowrap" }}>{v}</div></div>;
  return (
    <InfoSheet title="프로필과 목표" onClose={onClose} scrollRef={box}>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8, marginTop:8 }}>
        {Object.values(MACRO_GOALS).map((g)=>{
          const on = goalKey===g.key;
          return (
            <button key={g.key} onClick={()=>choose(g)} aria-pressed={on} style={{ minWidth:0, textAlign:"left", padding:"13px 14px", border:"none", borderRadius:8, background: on?C.accent:C.surface2, color: on?C.ink:C.text, cursor:"pointer" }}>
              <span style={{ display:"block", fontSize:17, fontWeight:700 }}>{g.label}</span>
              <span style={{ display:"block", fontSize:14, marginTop:3, color: on?C.ink:C.muted, whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" }}>{g.desc}</span>
            </button>
          );
        })}
      </div>
      {warn && <p style={{ margin:"10px 0 0", fontSize:14, lineHeight:1.5, color:C.accent }}>{warn}</p>}

      <div ref={spot("goal")} style={{ display:"flex", gap:8, marginTop:18 }}>
        <Field label="목표 체중" unit="kg" v={profile.goalWeight} on={(v)=>setProfile({ goalWeight:v })} />
        <Field label="목표 체지방" unit="%" v={profile.goalFat} on={(v)=>setProfile({ goalFat:v })} />
      </div>
      {clash && (
        <div style={{ marginTop:10, fontSize:14, lineHeight:1.55, color:C.muted }}>
          근육을 지키면서 {show1(gW)}kg이 되면 체지방은 {show1(fatAtGoal)}%쯤이에요. {show1(gF)}%는 {show1(fitW)}kg에서 돼요.
          <button onClick={()=>setProfile({ goalWeight:String(fitW) })} style={{ ...ghost, display:"block", width:"100%", minHeight:44, marginTop:8 }}>목표 체중을 {show1(fitW)}kg으로 맞추기</button>
        </div>
      )}

      {plan ? (
        <div ref={spot("kcal")} style={{ marginTop:24 }}>
          <div style={{ fontSize:15, color:"#D5D9E0" }}>하루 목표</div>
          <div style={{ ...disp, fontSize:44, lineHeight:1.1, marginTop:2 }}>{plan.kcal.toLocaleString()}<span style={{ fontSize:22 }}>kcal</span></div>
          <div role="img" aria-label={`칼로리 비율: 단백질 ${plan.pct.protein}%, 탄수 ${plan.pct.carb}%, 지방 ${plan.pct.fat}%`} style={{ display:"flex", gap:2, height:22, marginTop:12, borderRadius:4, overflow:"hidden" }}>
            {[[plan.pct.protein, PLATE.red], [plan.pct.carb, PLATE.blue], [plan.pct.fat, PLATE.yellow]].map(([p, c])=><i key={c} style={{ width:`${p}%`, background:c }} />)}
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"1.300fr 1fr 1fr", gap:8, marginTop:12 }}>
            {macro(PLATE.red, "단백질", `${plan.proteinLow}~${plan.proteinHigh}g`)}{macro(PLATE.blue, "탄수", `${plan.carb}g`)}{macro(PLATE.yellow, "지방", `${plan.fat}g`)}
          </div>
          <div style={{ fontSize:14, color:C.muted, marginTop:10 }}>당류는 {plan.sugar}g까지</div>
          {busy && <div style={{ fontSize:14, color:C.muted, marginTop:6, lineHeight:1.5 }}>바쁜 주간이라 오늘 탭 목표는 {num(busy.kcalCut)}kcal 낮춰서 보여줘요{busy.zeroSurplus && sNow>0 ? ". 늘리던 칼로리도 잠시 0이에요" : ""}</div>}
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10, marginTop:20 }}>
            <div style={{ minWidth:0 }}>
              <div style={{ fontSize:16, fontWeight:700 }}>{sNow===0 ? "유지 칼로리만큼" : `유지보다 ${Math.abs(sNow)} ${sNow>0?"많게":"적게"}`}</div>
              <div style={{ fontSize:14, color: out?C.accent:C.muted, marginTop:3 }}>{goal.label} 권장 {fmtSurplusRange(goal)}</div>
            </div>
            <div style={{ display:"flex", gap:8, flexShrink:0 }}>
              <button aria-label="50 줄이기" onClick={()=>setProfile({ surplus:sNow-50 })} style={step}>−</button>
              <button aria-label="50 늘리기" onClick={()=>setProfile({ surplus:sNow+50 })} style={step}>+</button>
            </div>
          </div>
          {out && <button onClick={()=>setProfile({ surplus:goal.surplusDefault })} style={{ ...ghost, width:"100%", minHeight:44, marginTop:10 }}>권장값({goal.surplusDefault>0?"+":""}{goal.surplusDefault})으로 바꾸기</button>}
        </div>
      ) : <p style={{ ...small, marginTop:18 }}>키, 나이, 성별과 몸무게가 있으면 하루 목표가 나와요</p>}

      <div ref={spot("tdee")}><RealTdee data={data} setProfile={setProfile} weight={weight} /></div>

      <div ref={spot("info")} style={{ display:"flex", gap:8, marginTop:26 }}>
        <Field label="키" unit="cm" v={profile.height} on={(v)=>setProfile({ height:v })} />
        <Field label="나이" unit="살" v={profile.age} on={(v)=>setProfile({ age:v })} />
      </div>
      <div style={{ fontSize:14, color:C.muted, margin:"14px 0 6px" }}>성별</div>
      <div style={{ display:"flex", gap:8 }}>
        {[["m","남성"],["f","여성"]].map(([k, l])=><button key={k} onClick={()=>setProfile({ sex:k })} aria-pressed={profile.sex===k} style={{ ...chip(profile.sex===k, C.accent), flex:1, minHeight:44, fontSize:15 }}>{l}</button>)}
      </div>
      <div style={{ fontSize:14, color:C.muted, margin:"14px 0 6px" }}>활동량</div>
      <div style={{ display:"flex", gap:6 }}>
        {ACTIVITY.map((a)=><button key={a.k} onClick={()=>setProfile({ activity:a.k })} aria-pressed={profile.activity===a.k} style={{ ...chip(profile.activity===a.k, C.accent), flex:1, minWidth:0, minHeight:44, padding:0, fontSize:14, whiteSpace:"nowrap" }}>{a.label}</button>)}
      </div>
      {bmi && <div style={{ fontSize:14, color:C.muted, marginTop:14 }}>BMI {show1(bmi)}</div>}
    </InfoSheet>
  );
}

// 실제로 쓰는 유지 칼로리 — 두 측정 사이 식단 기록과 체중 변화로 거꾸로 계산한다
function RealTdee({ data, setProfile, weight }) {
  const f = formulaTDEE(data.profile, weight);
  if (f == null) return null;
  const a = adaptiveTDEE(data, f), adj = num(data.profile.tdeeAdjust);
  const undo = adj!==0 && <div style={{ ...small, marginTop:8 }}>공식에 {adj>0?"+":""}{adj}kcal을 더해서 쓰고 있어요. <button onClick={()=>setProfile({ tdeeAdjust:0 })} style={{ border:"none", background:"none", padding:0, minHeight:32, color:C.text, fontSize:14, textDecoration:"underline", cursor:"pointer" }}>공식으로 되돌리기</button></div>;
  if (!a.ok) return (
    <div style={{ marginTop:28 }}>
      <div style={{ ...disp, fontSize:22 }}>유지 칼로리 {f.toLocaleString()}</div>
      <div style={{ ...small, marginTop:4 }}>{a.need==="measure" ? "몸무게를 두 번 넘게 재면 네 기록으로 다시 계산해 줘요"
        : a.need==="span" ? `지난 두 측정이 ${a.days}일 간격이에요. 2주 넘게 벌어지면 네 기록으로 계산해 줘요`
        : `${mdText(a.start.date)}부터 식단 기록이 ${a.logged}일이에요. ${a.needLogged}일이 넘으면 네 기록으로 계산해 줘요`}</div>
      {undo}
    </div>
  );
  const big = Math.abs(a.diff) >= 100, sugg = Math.max(-600, Math.min(600, Math.round(a.diff/50)*50));
  const top = Math.max(a.formulaTotal, a.real) * 1.06;
  const bar = (n, v, c) => (
    <div key={n} style={{ display:"grid", gridTemplateColumns:"56px minmax(0, 1fr) 54px", alignItems:"center", gap:10, height:38 }}>
      <span style={{ fontSize:15 }}>{n}</span>
      <span style={{ height:18, borderRadius:4, background:C.surface2, overflow:"hidden" }}><span style={{ display:"block", height:18, width:`${v/top*100}%`, background:c }} /></span>
      <b style={{ fontSize:16, fontWeight:700, textAlign:"right" }}>{v.toLocaleString()}</b>
    </div>
  );
  return (
    <div style={{ marginTop:28 }}>
      <div style={{ ...disp, fontSize:22, marginBottom:6 }}>{big ? `공식보다 ${Math.abs(a.diff)} ${a.diff>0?"더":"덜"} 써요` : "유지 칼로리가 딱 맞아요"}</div>
      {bar("공식", a.formulaTotal, "#A9AFBA")}{bar("내 기록", a.real, C.accent)}
      <div style={{ ...small, fontSize:13, marginTop:6 }}>{mdText(a.start.date)}부터 {a.span}일 동안 하루 {a.avgIn.toLocaleString()}kcal 먹고 {a.dW===0 ? "체중은 그대로였어요" : `${Math.abs(a.dW)}kg ${a.dW>0?"늘었어요":"줄었어요"}`}{a.busyDays>0 ? `. 바쁜 주간 ${a.busyDays}일이 들어 있어 평소보다 낮을 수 있어요` : ""}</div>
      {big && sugg!==adj && <button onClick={()=>setProfile({ tdeeAdjust:sugg })} style={{ ...primary(C.accent), width:"100%", minHeight:46, marginTop:10 }}>유지 칼로리에 {sugg>0?"+":""}{sugg}kcal 반영하기</button>}
      {undo}
    </div>
  );
}

// ================= 백업 =================
function BackupSheet({ data, persist, mutate, since, stale, onClose }) {
  const [importText, setImportText] = useState("");
  const [importMsg, setImportMsg] = useState("");
  const [textOpen, setTextOpen] = useState(false);
  const [msg, setMsg] = useState("");
  const ta = useRef(null);
  // 파일 안에도 백업한 때를 적어 둔다. 안 그러면 되돌린 뒤 "백업한 적 없음"으로 보인다
  const done = (t) => { mutate((prev)=>({ ...prev, lastBackupAt: Date.now() })); setMsg(t); };
  // 파일로 공유 — 드라이브·파일앱·카톡 등에 그대로 저장할 수 있어 텍스트 복사보다 안전하다
  const share = async () => {
    const text = JSON.stringify({ ...data, lastBackupAt:Date.now() }, null, 2), name = `으쌰-백업-${todayKey()}.json`;
    try {
      const file = new File([text], name, { type:"application/json" });
      if (navigator.canShare && navigator.canShare({ files:[file] })) {
        await navigator.share({ files:[file], title:"으쌰 백업" });
        done("저장했어요. 드라이브나 파일 앱에 두면 안전해요.");
        return;
      }
    } catch(e) { if (e && e.name === "AbortError") return; }   // 공유를 취소한 경우
    try {   // 공유를 못 쓰면 다운로드로
      const url = URL.createObjectURL(new Blob([text], { type:"application/json" }));
      const a = document.createElement("a");
      a.href = url; a.download = name; a.click();
      setTimeout(()=>URL.revokeObjectURL(url), 1000);
      done("파일을 내려받았어요. 다운로드 폴더에서 볼 수 있어요.");
    } catch { setMsg("파일 저장이 막혔어요. 아래에서 텍스트로 복사해 주세요."); setTextOpen(true); }
  };
  const copy = async () => {
    const ok = "복사했어요. 메모장이나 나에게 보내기에 붙여넣어 두세요.";
    try { await navigator.clipboard.writeText(JSON.stringify(data, null, 2)); done(ok); return; } catch { /* 아래 방법으로 */ }
    ta.current?.focus(); ta.current?.select();
    try { if (document.execCommand("copy")) { done(ok); return; } } catch { /* 직접 복사 안내 */ }
    setMsg("자동 복사가 안 돼요. 아래 글을 길게 눌러 직접 복사해 주세요.");
  };
  const load = (ev) => {
    const f = ev.target.files && ev.target.files[0];
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setImportText(String(r.result||"")); setImportMsg("파일을 읽었어요. '이 백업으로 되돌리기'를 눌러 주세요."); };
    r.onerror = () => setImportMsg("파일을 읽지 못했어요.");
    r.readAsText(f);
    ev.target.value = "";   // 같은 파일을 다시 고를 수 있게
  };
  const restore = () => { try { persist(normalize(JSON.parse(importText))); setImportText(""); setImportMsg("되돌리기 완료!"); } catch { setImportMsg("백업 내용이 올바르지 않아요."); } };
  return (
    <InfoSheet title="백업" onClose={onClose}>
      <p style={{ margin:"8px 0 14px", fontSize:15, lineHeight:1.5, color: stale?C.accent:C.muted }}>
        {since===null ? "아직 백업한 적이 없어요. 브라우저 데이터가 지워지면 기록도 사라져요." : stale ? `${since}일 전에 했어요. 다시 한 번 해 두는 게 좋아요.` : since===0 ? "오늘 백업했어요." : `${since}일 전에 했어요.`}
      </p>
      <button onClick={share} style={{ ...primary("#FFFFFF"), width:"100%", minHeight:54, fontSize:16 }}>백업 파일 저장</button>
      {msg && <div style={{ fontSize:14, color: /막혔|안 돼요/.test(msg)?C.accent:C.good, marginTop:10, lineHeight:1.5 }}>{msg}</div>}
      <button onClick={()=>setTextOpen(v=>!v)} style={{ ...ghost, width:"100%", minHeight:46, marginTop:8 }}>{textOpen ? "텍스트 닫기" : "텍스트로 복사하기"}</button>
      {textOpen && (<>
        <textarea ref={ta} readOnly aria-label="백업 텍스트" value={JSON.stringify(data, null, 2)} rows={4} onFocus={(e)=>e.target.select()} style={{ ...inp, width:"100%", boxSizing:"border-box", marginTop:8, resize:"none", fontFamily:"monospace", fontSize:12, lineHeight:1.4 }} />
        <button onClick={copy} style={{ ...primary(C.accent), width:"100%", minHeight:46, marginTop:6 }}>복사하기</button>
      </>)}
      <div style={{ ...disp, fontSize:22, margin:"30px 0 10px" }}>되돌리기</div>
      <label style={{ ...ghost, display:"grid", placeItems:"center", minHeight:46, boxSizing:"border-box" }}>백업 파일 불러오기
        <input type="file" accept=".json,application/json,text/plain" onChange={load} style={{ display:"none" }} />
      </label>
      <textarea aria-label="백업 텍스트 붙여넣기" value={importText} onChange={(e)=>setImportText(e.target.value)} rows={2} placeholder="또는 백업 텍스트 붙여넣기" style={{ ...inp, width:"100%", boxSizing:"border-box", marginTop:8, resize:"none", fontFamily:"monospace", fontSize:13 }} />
      <button onClick={restore} disabled={!importText.trim()} style={{ ...primary(C.accent), width:"100%", minHeight:46, marginTop:6, opacity:importText.trim()?1:0.4 }}>이 백업으로 되돌리기</button>
      <p style={{ ...small, fontSize:13, margin:"8px 0 0" }}>지금 기록은 백업 내용으로 바뀌어요.</p>
      {importMsg && <div style={{ fontSize:14, color: /완료|읽었어요/.test(importMsg)?C.good:C.danger, marginTop:8, lineHeight:1.5 }}>{importMsg}</div>}
    </InfoSheet>
  );
}

const Field = ({ label, unit, v, on }) => (
  <label style={{ flex:1, minWidth:0, display:"block" }}>
    <span style={{ display:"block", fontSize:14, color:C.muted, marginBottom:6 }}>{label}</span>
    <span style={{ ...inp, display:"flex", alignItems:"center", gap:6, padding:"0 14px", minHeight:48, boxSizing:"border-box" }}>
      <input value={v ?? ""} onChange={(e)=>on(e.target.value)} inputMode="decimal" style={{ flex:1, minWidth:0, width:"100%", border:"none", background:"none", color:C.text, fontSize:17, fontWeight:700, outline:"none", padding:0, height:46, fontFamily:"inherit" }} />
      <span style={{ fontSize:15, color:C.muted }}>{unit}</span>
    </span>
  </label>
);

// ================= 기기 간 동기화 =================
// 서버 없이 폰↔PC를 맞추려고 GitHub의 비공개 Gist를 저장소로 빌려 쓴다.
// 토큰은 앱 데이터와 분리해서 보관하므로 백업 JSON에는 절대 안 섞인다.
const CLOUD = "#6FB9F2";

function CloudSync({ cloud }) {
  const [token, setToken] = useState("");
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmOff, setConfirmOff] = useState(false);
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
      <div style={{ marginTop:8 }}>
          <div style={{ fontSize:12, color:C.muted, lineHeight:1.65 }}>
            지금 기록은 <b style={{color:C.text}}>이 브라우저 안에만</b> 있어요. 폰과 PC가 따로 놀고, 폰을 바꾸면 사라져요.
            GitHub의 <b style={{color:C.text}}>비공개 Gist</b>를 저장소로 쓰면 기기끼리 자동으로 맞춰져요. 서버도 요금도 필요 없어요.
          </div>
          <div style={{ marginTop:12, padding:"11px 12px", background:C.surface2, borderRadius:6 }}>
            <div style={{ fontSize:12, fontWeight:700, color:C.text, marginBottom:7 }}>준비 (1분)</div>
            <div style={{ fontSize:12, color:C.muted, lineHeight:1.75 }}>
              1. 아래 링크에서 <b style={{color:C.text}}>Generate new token (classic)</b><br/>
              2. Expiration은 <b style={{color:C.text}}>No expiration</b><br/>
              3. 권한은 <b style={{color:C.text}}>gist 하나만</b> 체크<br/>
              4. 만들어진 <b style={{color:C.text}}>ghp_… 토큰</b>을 복사해서 아래에 붙여넣기
            </div>
            <a href="https://github.com/settings/tokens/new?scopes=gist&description=%EC%9C%BC%EC%8C%B0"
              target="_blank" rel="noreferrer"
              style={{ display:"block", marginTop:9, fontSize:13, fontWeight:700, color:CLOUD, textDecoration:"none" }}>
              → GitHub에서 토큰 만들기
            </a>
          </div>
          <input value={token} onChange={(e)=>setToken(e.target.value)} placeholder="ghp_ 로 시작하는 토큰"
            autoComplete="off" spellCheck={false}
            style={{...inp, width:"100%", boxSizing:"border-box", marginTop:10, fontFamily:"monospace", fontSize:13}} />
          <button onClick={doConnect} disabled={busy}
            style={{...primary(CLOUD), width:"100%", marginTop:9, opacity:busy?0.6:1}}>
            {busy ? "확인 중…" : "연결하기"}
          </button>
          {(msg || state.msg) && (
            <div style={{ fontSize:12, marginTop:9, lineHeight:1.55,
              color: state.status==="error" ? C.danger : CLOUD }}>{msg || state.msg}</div>
          )}
          <div style={{ fontSize:11, color:C.muted, marginTop:9, lineHeight:1.55 }}>
            토큰은 이 브라우저에만 저장되고, 백업 파일에는 포함되지 않아요. gist 권한만 줬으면 다른 저장소는 건드릴 수 없어요.
          </div>
      </div>
    );
  }

  return (
    <div>
      <div style={{ fontSize:16, fontWeight:700, marginTop:8, color: state.status==="error"?C.danger:C.text }}>{st.text}</div>

      <div style={{ fontSize:12, color:C.muted, marginTop:8, lineHeight:1.55 }}>
        {cfg.login ? `${cfg.login} 계정의 비공개 Gist에 저장 중` : "비공개 Gist에 저장 중"}
      </div>

      {/* 자동 동기화 토글 */}
      <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:10,
        marginTop:11, padding:"11px 12px", background:C.surface2, borderRadius:6 }}>
        <div style={{ minWidth:0 }}>
          <div style={{ fontSize:13, fontWeight:700, color:C.text }}>자동 동기화</div>
          <div style={{ fontSize:11, color:C.muted, marginTop:3, lineHeight:1.5 }}>
            기록하면 잠시 뒤 알아서 올리고, 앱을 켤 때 다른 기기 변경을 확인해요
          </div>
        </div>
        <button onClick={()=>cloud.setAuto(cfg.auto === false)}
          style={{ width:48, height:28, borderRadius:99, flexShrink:0, cursor:"pointer", position:"relative",
            border:`1px solid ${cfg.auto === false ? C.line : CLOUD}`,
            background: cfg.auto === false ? C.surface : tint(CLOUD,0.3) }}>
          <span style={{ position:"absolute", top:3, left: cfg.auto === false ? 4 : 24, width:20, height:20,
            borderRadius:3, background: cfg.auto === false ? C.muted : CLOUD, transition:"left .15s" }} />
        </button>
      </div>

      <div style={{ display:"flex", gap:8, marginTop:10 }}>
        <button onClick={()=>run(cloud.push)} disabled={busy || state.status==="syncing"}
          style={{...primary(CLOUD), flex:1, fontSize:13, opacity:(busy||state.status==="syncing")?0.6:1}}>
          ↑ 지금 올리기
        </button>
        <button onClick={()=>run(cloud.pull)} disabled={busy || state.status==="syncing"}
          style={{...ghost, flex:1, fontSize:13, padding:"12px 0", opacity:(busy||state.status==="syncing")?0.6:1}}>
          ↓ 내려받기
        </button>
      </div>

      {state.msg && (
        <div style={{ fontSize:12, marginTop:9, lineHeight:1.55,
          color: state.status==="error" ? C.danger : CLOUD }}>{state.msg}</div>
      )}

      <div style={{ fontSize:11, color:C.muted, marginTop:10, lineHeight:1.55 }}>
        다른 기기에서도 <b style={{color:C.text}}>같은 토큰</b>으로 연결하면 저장소를 자동으로 찾아 이어붙여요.
        내려받기는 이 기기 기록을 덮어쓰지만, 무엇이 달라지는지 먼저 보여주고 되돌릴 수도 있어요.
      </div>

      <div style={{ marginTop:11, textAlign:"right" }}>
        {confirmOff ? (
          <button onClick={()=>{ cloud.disconnect(); setConfirmOff(false); setMsg(""); }}
            style={{ background:tint(C.danger,0.16), border:`1px solid ${C.danger}`, color:C.danger,
              borderRadius:6, padding:"7px 12px", cursor:"pointer", fontSize:12, fontWeight:700 }}>
            정말 해제할까요? (클라우드 기록은 남아요)
          </button>
        ) : (
          <button onClick={()=>setConfirmOff(true)}
            style={{ background:"none", border:"none", color:C.muted, fontSize:12, cursor:"pointer",
              textDecoration:"underline" }}>연결 해제</button>
        )}
      </div>
    </div>
  );
}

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
          placeholder="sk-ant-..." style={{...inp, flex:1, minWidth:0, fontFamily:"monospace", fontSize:13}} />
        <button onClick={()=>setShow((s)=>!s)} style={{...stepBtn, width:44}}>{show?"숨김":"보기"}</button>
      </div>
      <button onClick={save} style={{...primary(C.accent), width:"100%", marginTop:8}}>{saved?"저장됨 ✓":"키 저장"}</button>
    </div>
  );
}
