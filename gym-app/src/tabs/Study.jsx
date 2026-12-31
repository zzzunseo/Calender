// 공부 탭 — 과목이 책으로 꽂힌 책장. 이번 주 목표를 채울수록 책이 차오르고, 책을 누르면 그 과목을 편다.
import { useState, useEffect, useRef } from "react";
import { C, disp, num, uid, fmtMin, todayKey, isToeicName, isMastered, planCat } from "../shared.jsx";
import { useBackClose } from "../back.js";
import { Icon } from "../icons.jsx";
import { ListRows } from "./ListSheet.jsx";
import { dayTitle, sundayOf, dayKeyAt } from "./CalendarParts.jsx";
import { TOEIC_PARTS } from "../study/vocabLogic.js";
import { shelfOf, examsOf, scoresOf, resultsOf, resultText, bareName, sameTopic, visible, shortTime } from "../study/shelfLogic.js";
import { LogSheet, AddBookSheet, GoalSheet, FinishSheet, ExamSheet, ResultSheet, ResultsSheet, ScoreSheet, HistorySheet, LogRows, PartPick } from "../study/ShelfSheets.jsx";
import { StudyVocab } from "../study/StudyVocab.jsx";

const FILL = "#3B6FD6", FULL = "#1F7A45", PAPER = "#454C5A";
const SHELF = <span aria-hidden="true" style={{ display:"block", height:10, margin:"0 -20px", background:"#6C727E" }} />;
const H2 = ({ children, style }) => <h2 style={{ ...disp, margin:0, fontSize:20, lineHeight:1.3, wordBreak:"keep-all", ...style }}>{children}</h2>;

// 책 한 권. 이름은 세로로, 길면 글자를 줄인다
function Book({ name, num: n, rate, height, fill, say, onClick }) {
  const latin = /[a-z]{5,}/i.test(name), long = name.length > (latin ? 18 : 9);   // 아주 긴 이름은 두 줄로
  const len = Math.max(1, name.length * (latin ? 0.62 : 1.2)), h = Math.max(height, Math.min(256, 74 + len*14));
  const size = long ? 15 : Math.max(13, Math.min(20, Math.floor((h-74)/len)));
  return (
    <button onClick={onClick} aria-label={say} style={{ position:"relative", flex:"1 1 0", minWidth:0, maxWidth:104, height:h, padding:"16px 0 13px", boxSizing:"border-box", border:"none", borderRadius:"6px 6px 2px 2px", overflow:"hidden", cursor:"pointer",
      background:PAPER, color:C.text, display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"space-between" }}>
      <span aria-hidden="true" style={{ position:"absolute", left:0, right:0, bottom:0, height:`${Math.min(100, rate*100)}%`, background:fill, transition:"height .5s" }} />
      <span style={{ position:"relative", writingMode:"vertical-rl", textOrientation:latin?"mixed":"upright", maxHeight:h-66, overflow:"hidden", whiteSpace:long?"normal":"nowrap", wordBreak:"break-all", fontSize:size, fontWeight:700, lineHeight:1.2, letterSpacing:latin?0:"-0.03em", wordSpacing:latin?0:"-0.55em" }}>{name}</span>
      <span style={{ ...disp, position:"relative", fontSize:"min(18px, 4.900vw)", lineHeight:1.15, whiteSpace:"nowrap" }}>{n}</span>
    </button>
  );
}

export default function Study({ data, mutate }) {
  const toeic = !!data.showToeic, vocab = data.vocab||[], mastered = vocab.filter(isMastered).length;
  const [view, setView] = useState(null);       // null 책장 | { name } 과목 | { vocab:true }
  const [open, setOpen] = useState(null);       // add | exam | score | history | goal | finish | log
  const [editLog, setEditLog] = useState(null); // 고치는 중인 기록
  const [result, setResult] = useState(null);   // 적는 중인 시험 결과 { result } | { exam } | { name, … }
  useBackClose(()=>setView(null), !!view);
  const first = useRef(true);
  useEffect(()=>{ if (first.current) first.current = false; else window.scrollTo(0, 0); }, [view]);

  const { books, finished, week } = shelfOf(data), exams = examsOf(data), exam = exams.next[0];
  // 접수 날짜가 먼저 오면 그 시험도 같이 보여 준다
  const cards = exam ? [exam, exam.apply && exams.next.find((e)=>!e.apply)].filter(Boolean) : [];
  const scores = scoresOf(data), lastScore = scores[scores.length-1], results = resultsOf(data), passed = results.filter((r)=>r.pass==="합격").length;
  // 2주 안에 본 시험인데 결과를 아직 안 적은 것
  const waiting = exams.past.find((e)=>!e.result && e.left>=-14 && !data.resultSkip.includes(e.id));
  const logCount = (data.study||[]).filter((s)=>visible(data)(s.subject)).length;

  const saveShelf = (fn, label)=> mutate((prev)=>({ ...prev, shelf:fn(prev.shelf || { list:[], done:{} }) }), label);
  const without = (o, k)=>{ const { [k]:_, ...rest } = o; return rest; };
  const addLog = (subject, v)=> mutate((prev)=>({ ...prev, ...(isToeicName(subject) ? { showToeic:true } : {}), study:[...(prev.study||[]), { id:uid(), date:todayKey(), subject, note:"", ...v }],
    shelf:{ ...prev.shelf, done:without(prev.shelf?.done || {}, subject) } }), { text:`${subject} ${fmtMin(v.minutes)} 넣었어요` });
  const patchLog = (id, v)=> mutate((prev)=>({ ...prev, study:prev.study.map((s)=>s.id===id ? { ...s, ...v } : s) }));
  const removeLog = (s)=> mutate((prev)=>({ ...prev, study:prev.study.filter((x)=>x.id!==s.id) }), `${s.subject} ${fmtMin(s.minutes)}`);
  const setGoal = (name, m)=> mutate((prev)=>({ ...prev, studyGoals:m ? { ...prev.studyGoals, [name]:m } : without(prev.studyGoals || {}, name), shelf:{ ...prev.shelf, list:[...new Set([...(prev.shelf?.list||[]), name])] } }));

  // 시험 결과 저장. book 이 있으면 그 책을 "다 본 책"으로 옮긴다 (이 결과로 옮긴 책은 rid 로 기억해 두고, 결과를 지우거나 고치면 되돌린다)
  const undoShelved = (done, id)=> Object.fromEntries(Object.entries(done || {}).filter(([, d])=>d.rid!==id));
  const saveResult = (v, book)=>{
    const old = result?.result, id = old ? old.id : uid();
    mutate((prev)=>{
      const shelf = prev.shelf || { list:[], done:{} }, keep = old && v.pass==="합격" ? shelf.done : undoShelved(shelf.done, id);
      return { ...prev, ...(isToeicName(v.name) ? { showToeic:true } : {}), results:old ? prev.results.map((r)=>r.id===id ? { id, ...v } : r) : [...(prev.results||[]), { id, ...v }],
        shelf:{ list:book ? shelf.list.filter((x)=>x!==book) : shelf.list, done:book ? { ...keep, [book]:{ at:v.date, result:"합격", rid:id } } : keep } };
    }, { text:book ? `${book}, 다 본 책에 꽂았어요` : `${bareName(v.name)} 결과를 적었어요` });
    if (book && view?.name===book) setView(null);
    setResult(null);
  };
  const removeResult = (r)=>{ mutate((prev)=>({ ...prev, results:prev.results.filter((x)=>x.id!==r.id), shelf:{ ...prev.shelf, done:undoShelved(prev.shelf?.done, r.id) } }), `${bareName(r.name)} 결과`); setResult(null); };
  const dropExam = (e)=>{ mutate((prev)=>{
    if (e.from==="study") return { ...prev, exams:prev.exams.filter((x)=>x.id!==e.id) };
    const list = (prev.plans[e.date]||[]).filter((x)=>x.id!==e.id); return { ...prev, plans:list.length ? { ...prev.plans, [e.date]:list } : without(prev.plans, e.date) };
  }, e.name); setResult(null); };

  const sheets = (<>
    {open==="exam" && <ExamSheet data={data} mutate={mutate} onResult={setResult} onResults={()=>setOpen("results")} onClose={()=>setOpen(null)} />}
    {open==="results" && <ResultsSheet data={data} onOpen={(x)=>setResult(x.result || x.exam ? x : { name:view?.name || "" })} onClose={()=>setOpen(null)} />}
    {open==="score" && <ScoreSheet data={data} mutate={mutate} start={view?.name ? [...new Set(scores.map((s)=>s.type))].find((t)=>sameTopic(view.name, t)) || view.name : undefined} onResult={setResult} onClose={()=>setOpen(null)} />}
    {open==="history" && <HistorySheet data={data} onPick={setEditLog} onClose={()=>setOpen(null)} />}
    {editLog && <LogSheet log={editLog} subject={editLog.subject} onClose={()=>setEditLog(null)} onSave={(v)=>{ patchLog(editLog.id, v); setEditLog(null); }} onRemove={()=>{ removeLog(editLog); setEditLog(null); }} />}
    {result && <ResultSheet data={data} start={result} onSave={saveResult} onRemove={()=>removeResult(result.result)} onDropExam={()=>dropExam(result.exam)} onClose={()=>setResult(null)} />}
  </>);

  // ================= 책을 편 화면 =================
  if (view) {
    const back = (title, right)=>(
      <header style={{ display:"flex", alignItems:"center", padding:"16px 20px 0 6px" }}>
        <button onClick={()=>setView(null)} aria-label="책장으로" style={{ width:46, height:46, flexShrink:0, border:"none", background:"none", color:C.text, cursor:"pointer", display:"grid", placeItems:"center", padding:0 }}><svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200"><path d="M15 5l-7 7 7 7" /></svg></button>
        <h1 style={{ ...disp, margin:0, flex:1, minWidth:0, fontSize:25, lineHeight:1.25, wordBreak:"keep-all", overflowWrap:"anywhere" }}>{title}</h1>{right}
      </header>
    );
    if (view.vocab) return <div>{back("단어장")}<div style={{ padding:"0 18px 84px" }}><StudyVocab data={data} mutate={mutate} apiKey={data.profile.apiKey} /></div></div>;
    return <SubjectPage key={view.name} name={view.name} data={data} header={back} exam={exams.next.find((e)=>!e.apply && sameTopic(view.name, e.name))} done={data.shelf.done[view.name]}
      onAdd={(v)=>addLog(view.name, v)} onEdit={setEditLog} open={open} setOpen={setOpen} setResult={setResult} setGoal={(m)=>setGoal(view.name, m)}
      onFinish={(result)=>{ saveShelf((s)=>({ list:s.list.filter((x)=>x!==view.name), done:{ ...s.done, [view.name]:{ at:todayKey(), result } } }), { text:`${view.name}, 다 본 책으로 옮겼어요` }); setView(null); }}
      onReturn={()=>saveShelf((s)=>({ list:[...new Set([...s.list, view.name])], done:without(s.done, view.name) }))}
      onDrop={()=>{ mutate((prev)=>({ ...prev, studyGoals:without(prev.studyGoals || {}, view.name), shelf:{ list:(prev.shelf?.list||[]).filter((x)=>x!==view.name), done:without(prev.shelf?.done || {}, view.name) } }), { text:`${view.name}, 책장에서 뺐어요` }); setView(null); }} sheets={sheets} />;
  }

  // ================= 책장 =================
  const top = Math.max(1, ...books.map((b)=>b.total));
  const shelfBooks = [
    ...(toeic ? [{ key:"vocab", name:"단어장", num:vocab.length ? `${mastered}/${vocab.length}` : "0개", rate:vocab.length ? mastered/vocab.length : 0, height:236, fill:"#8A6A12", say:`단어장, ${vocab.length}개 중 ${mastered}개 외움`, onClick:()=>setView({ vocab:true }) }] : []),
    ...books.map((b)=>({ key:b.name, name:b.name, num:shortTime(b.week), rate:b.goal ? b.week/b.goal : 0, height:190 + Math.round(b.total/top*62), fill:b.goal && b.week>=b.goal ? FULL : FILL,
      say:`${b.name}, 이번 주 ${fmtMin(b.week)}${b.goal ? `, 목표 ${fmtMin(b.goal)}` : ""}`, onClick:()=>setView({ name:b.name }) })),
  ];
  const shelves = []; for (let i=0; i<shelfBooks.length; i+=4) shelves.push(shelfBooks.slice(i, i+4));
  if (!shelves.length) shelves.push([]);
  const goals = books.filter((b)=>b.goal>0), rest = goals.map((b)=>({ ...b, left:b.goal-b.week })).filter((b)=>b.left>0).sort((a,b)=>b.left-a.left)[0];
  const title = rest ? `${rest.name}, ${fmtMin(rest.left)} 남았어요` : goals.length ? "이번 주 목표를 다 채웠어요" : week>0 ? `이번 주에 ${fmtMin(week)} 공부했어요` : books.length ? "책을 눌러 공부 시간을 넣어요" : "공부할 과목을 꽂아 보세요";
  // 시간표에 넣어 둔 수업 이름을 과목으로 바로 고를 수 있게
  const suggest = [...new Set(Object.values(data.plans||{}).flat().filter((p)=>p && planCat(p).k==="class").map((p)=>p.title))].filter((t)=>t && !books.some((b)=>b.name===t) && !data.shelf.done[t]).slice(0, 6);
  const kept = [["단어", vocab.length], ["공부 기록", (data.study||[]).filter((s)=>isToeicName(s.subject)).length], ["점수", data.scores.filter((s)=>isToeicName(s.type)).length]].filter(([, n])=>n>0).map(([l, n])=>`${l} ${n}개`).join(", ");
  const flip = ()=> mutate((prev)=>({ ...prev, showToeic:!toeic }), { text: toeic ? "토익이랑 단어장을 숨겼어요. 기록은 그대로예요" : "토익이랑 단어장을 다시 켰어요" });

  return (
    <div style={{ paddingBottom:84 }}>{/* 떠 있는 + 버튼이 마지막 줄을 가리지 않게 */}
      <header style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"18px 20px 0" }}>
        <h1 style={{ ...disp, margin:0, fontSize:26, lineHeight:"44px" }}>공부</h1>
        <span style={{ fontSize:15, color:"#D5D9E0" }}>이번 주 <b style={{ color:C.text }}>{fmtMin(week)}</b></span>
      </header>

      <section style={{ padding:"16px 20px 0" }}>
        <H2 style={{ fontSize:22 }}>{title}</H2>
        {shelves.map((row, i)=>(
          <div key={i} style={{ paddingTop:20 }}>
            <div style={{ display:"flex", alignItems:"flex-end", gap:6 }}>
              {row.map(({ key, ...b })=><Book key={key} {...b} />)}
              {i===shelves.length-1 && row.length<4 && (
                <button onClick={()=>setOpen("add")} aria-label="과목 넣기" style={{ flex: row.length ? "0 1 64px" : "1 1 0", minWidth:44, height:170, border:`2px dashed ${C.steel}`, borderBottom:"none", borderRadius:"6px 6px 0 0", background:"none", color:"#D5D9E0", cursor:"pointer", display:"flex", flexDirection:"column", gap:10, alignItems:"center", justifyContent:"center", fontSize:16, fontWeight:600 }}><Icon name="plus" size={22} />{!row.length && "첫 과목 넣기"}</button>
              )}
            </div>
            {SHELF}
          </div>
        ))}
        {goals.length===0 && books.length>0 && <p style={{ margin:"12px 0 0", fontSize:14, lineHeight:1.5, color:C.muted }}>책을 눌러 주간 목표를 정하면, 채울수록 책이 차올라요.</p>}
      </section>

      {finished.length>0 && (
        <section style={{ padding:"26px 20px 0" }}>
          <H2>다 본 책</H2>
          <div style={{ paddingTop:12, display:"flex", flexDirection:"column", alignItems:"flex-start", gap:3 }}>
            {finished.map((f, i)=>(
              <button key={f.name} onClick={()=>setView({ name:f.name })} style={{ display:"flex", alignItems:"center", justifyContent:"space-between", gap:12, width:`${[72, 80, 88][Math.min(2, i)]}%`, minHeight:46, padding:"6px 14px", boxSizing:"border-box", border:"none", borderRadius:"6px 2px 2px 6px", background:f.result==="합격" ? FULL : PAPER, color:C.text, textAlign:"left", cursor:"pointer" }}>
                <span style={{ minWidth:0, fontSize:16, fontWeight:700, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{f.name}</span><span style={{ ...disp, fontSize:16, flexShrink:0 }}>{resultText(results.find((r)=>r.pass==="합격" && sameTopic(f.name, r.name)) || { pass:f.result })}</span>
              </button>
            ))}
          </div>
          {SHELF}
        </section>
      )}

      {exam && (
        <section style={{ padding:"26px 16px 0" }}>
          <button onClick={()=>setOpen("exam")} style={{ display:"block", width:"100%", padding:"2px 18px", boxSizing:"border-box", border:"none", borderRadius:8, background:"#FFFFFF", color:C.ink, textAlign:"left", cursor:"pointer" }}>
            {cards.map((e, i)=>(
              <span key={e.id} style={{ display:"flex", alignItems:"center", gap:12, minHeight:72, borderTop:i ? "1px solid #D5D9E0" : "none" }}>
                <span style={{ flex:1, minWidth:0 }}><span style={{ display:"block", fontSize:17, fontWeight:700, lineHeight:1.3, wordBreak:"keep-all" }}>{e.name}</span><span style={{ display:"block", marginTop:3, fontSize:14, color:"#4C515B" }}>{dayTitle(e.date, true)}</span></span>
                <span style={{ ...disp, fontSize:30, whiteSpace:"nowrap" }}>{e.left===0 ? "오늘" : `${e.left}일`}</span>
              </span>
            ))}
          </button>
        </section>
      )}

      {waiting && (
        <section style={{ padding:`${exam ? 8 : 26}px 16px 0` }}>
          <div style={{ display:"flex", alignItems:"center", borderRadius:8, background:C.surface }}>
            <button onClick={()=>setResult({ exam:waiting })} style={{ flex:1, minWidth:0, minHeight:72, padding:"10px 0 10px 18px", border:"none", background:"none", color:C.text, textAlign:"left", cursor:"pointer" }}>
              <span style={{ display:"block", fontSize:16, fontWeight:600, lineHeight:1.35, wordBreak:"keep-all" }}>{waiting.name}, 잘 봤나요?</span><span style={{ display:"block", marginTop:3, fontSize:15, fontWeight:600, color:C.accent }}>결과 적기</span>
            </button>
            <button onClick={()=>mutate((prev)=>({ ...prev, resultSkip:[...(prev.resultSkip||[]), waiting.id].slice(-50) }))} aria-label="결과 적기 알림 끄기" style={{ width:48, height:56, border:"none", background:"none", color:C.muted, fontSize:20, cursor:"pointer", padding:0 }}>×</button>
          </div>
        </section>
      )}

      <ListRows style={{ marginTop:exam || waiting ? 14 : 28 }} rows={[
        { key:"log", label:"지난 기록", value:logCount ? `${logCount}번` : "", onClick:()=>setOpen("history") },
        { key:"score", label:"점수", value:lastScore ? `${lastScore.score}` : "", onClick:()=>setOpen("score") },
        { key:"result", label:"시험 결과", value:results.length ? (passed ? `합격 ${passed}번` : `${results.length}번`) : "", onClick:()=>setOpen("results") },
        { key:"exam", label:"다가오는 시험", value:exams.next.length ? `${exams.next.length}개` : "", onClick:()=>setOpen("exam") },
        shelfBooks.length>0 && shelfBooks.length%4===0 && { key:"add", label:"과목 넣기", value:"", onClick:()=>setOpen("add") },
        { key:"toeic", label:toeic ? "토익이랑 단어장 숨기기" : "토익이랑 단어장 켜기", value:"", onClick:flip },
      ]} />
      {!toeic && kept && <p style={{ margin:"10px 20px 0", fontSize:14, lineHeight:1.5, color:C.muted, wordBreak:"keep-all" }}>토익 {kept}는 그대로 있어요.</p>}

      {open==="add" && <AddBookSheet taken={[...books.map((b)=>b.name), ...Object.keys(data.shelf.done)]} suggest={suggest} onClose={()=>setOpen(null)}
        onAdd={(name, goal)=>{ mutate((prev)=>({ ...prev, ...(isToeicName(name) ? { showToeic:true } : {}), studyGoals:goal ? { ...prev.studyGoals, [name]:goal } : prev.studyGoals, shelf:{ ...prev.shelf, list:[...(prev.shelf?.list||[]), name] } })); setOpen(null); setView({ name }); }} />}
      {sheets}
    </div>
  );
}

function SubjectPage({ name, data, header, exam, done, onAdd, onEdit, open, setOpen, setResult, setGoal, onFinish, onReturn, onDrop, sheets }) {
  const logs = (data.study||[]).filter((s)=>s.subject===name).reverse().sort((a,b)=>b.date.localeCompare(a.date));
  const sun = dayKeyAt(sundayOf(new Date())), today = todayKey(), sum = (l)=>l.reduce((a, s)=>a+num(s.minutes), 0);
  const inWeek = logs.filter((s)=>s.date>=sun), week = sum(inWeek), now = sum(logs.filter((s)=>s.date===today)), goal = num(data.studyGoals[name]);
  const top = Math.max(goal, week, 60), toeic = isToeicName(name);
  const [n, setN] = useState(8), [part, setPart] = useState(()=>logs.find((s)=>s.part)?.part || "lc");
  const parts = toeic ? TOEIC_PARTS.map((p)=>({ ...p, min:sum(inWeek.filter((s)=>s.part===p.k)) })) : [], skipped = parts.filter((p)=>!p.min);
  const score = scoresOf(data).filter((s)=>s.type===name || sameTopic(name, s.type)).pop(), res = resultsOf(data).find((r)=>sameTopic(name, r.name));
  return (
    <div style={{ paddingBottom:84 }}>
      {header(name, exam && <span style={{ ...disp, flexShrink:0, paddingLeft:10, fontSize:22, color:C.accent }}>{exam.left===0 ? "D-DAY" : `D-${exam.left}`}</span>)}
      <section style={{ padding:"14px 20px 0" }}>
        {done ? (<>
          {res && <div style={{ ...disp, fontSize:34, lineHeight:1.2, marginBottom:6, color:res.pass==="합격" ? C.good : C.text }}>{resultText(res)}</div>}
          <p style={{ margin:0, fontSize:16, lineHeight:1.5, color:"#D5D9E0", wordBreak:"keep-all" }}>{res ? `${dayTitle(res.date, true)}에 본 시험이에요.` : `${dayTitle(done.at, true)}에 다 본 책이에요.`}{logs.length>0 && <> 모두 <b style={{ color:C.text }}>{fmtMin(sum(logs))}</b> 공부했어요.</>}</p>
          {res?.note && <p style={{ margin:"10px 0 0", fontSize:16, lineHeight:1.5, overflowWrap:"anywhere" }}>{res.note}</p>}
        </>) : (<>
          <div style={{ display:"flex", alignItems:"baseline", justifyContent:"space-between", gap:10 }}><span style={{ ...disp, fontSize:30, lineHeight:1.2, whiteSpace:"nowrap" }}>{fmtMin(week)}</span><span style={{ fontSize:15, color:"#D5D9E0", textAlign:"right" }}>{!goal ? "이번 주" : week>=goal ? "목표를 채웠어요" : `이번 주 목표 ${fmtMin(goal)}`}</span></div>
          <div role="img" aria-label={`이번 주 ${fmtMin(week)}, 오늘 ${fmtMin(now)}`} style={{ display:"flex", height:26, marginTop:10, borderRadius:5, overflow:"hidden", background:C.surface2 }}><span style={{ width:`${(week-now)/top*100}%`, background:goal && week>=goal ? FULL : FILL }} /><span style={{ width:`${now/top*100}%`, background:C.accent, transition:"width .3s" }} /></div>
          {toeic && <div style={{ marginTop:16 }}><PartPick value={part} onPick={setPart} /></div>}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:6, marginTop:toeic ? 6 : 16 }}>
            {[30,60,90,120].map((m)=><button key={m} onClick={()=>onAdd({ minutes:m, ...(toeic ? { part } : {}) })} aria-label={`${m}분 넣기`} style={{ ...disp, height:58, border:"none", borderRadius:8, background:C.surface2, color:C.text, fontSize:20, cursor:"pointer", padding:0 }}>+{m}</button>)}
          </div>
          <button onClick={()=>setOpen("log")} style={{ width:"100%", minHeight:46, border:"none", background:"none", color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>다른 시간이나 날짜로 넣기</button>
        </>)}
      </section>

      {parts.some((p)=>p.min>0) && (
        <section style={{ padding:"14px 20px 0" }}>
          <H2>{skipped.length ? `이번 주엔 ${skipped.map((p)=>p.label).join(", ")} 공부를 안 했어요` : "네 영역을 다 했어요"}</H2>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(4, minmax(0, 1fr))", gap:8, marginTop:14 }}>{parts.map((p)=>(
            <div key={p.k} style={{ display:"flex", flexDirection:"column", justifyContent:"flex-end", alignItems:"center", height:116, gap:6 }}><span style={{ fontSize:14, color:"#D5D9E0" }}>{p.min}분</span><span style={{ width:"100%", boxSizing:"border-box", height:p.min ? Math.max(8, p.min/Math.max(...parts.map((x)=>x.min))*62) : 30, borderRadius:5, background:p.min ? "#7FAEFF" : "none", border:p.min ? "none" : `2px dashed ${C.accent}` }} /><span style={{ fontSize:15, fontWeight:600 }}>{p.label}</span></div>))}</div>
        </section>
      )}

      <section style={{ padding:"14px 16px 0" }}>
        {logs.length ? <LogRows logs={logs.slice(0, n)} onPick={onEdit} /> : !done && <p style={{ margin:"6px 4px", fontSize:15, lineHeight:1.5, color:C.muted }}>아직 기록이 없어요. 위에서 공부한 시간을 눌러 넣어요.</p>}
        {logs.length>n && <button onClick={()=>setN(n+20)} style={{ width:"100%", height:52, border:"none", background:"none", color:C.accent, fontSize:15, fontWeight:600, cursor:"pointer" }}>{logs.length-n}개 더 보기</button>}
      </section>

      <ListRows style={{ marginTop:22 }} rows={[
        !done && { key:"goal", label:"주간 목표", value:goal ? fmtMin(goal) : "안 정함", onClick:()=>setOpen("goal") },
        { key:"score", label:"점수", value:score ? `${score.score}` : "", onClick:()=>setOpen("score") },
        { key:"result", label:"시험 결과", value:res ? resultText(res) : "적기", onClick:()=>setResult(res ? { result:res } : exam && exam.left===0 ? { exam } : { name, ...(done ? { date:done.at, pass:done.result==="합격" ? "합격" : "" } : {}) }) },
        done ? { key:"back", label:"책장에 다시 꽂기", value:"", onClick:onReturn } : logs.length ? { key:"done", label:"다 본 책으로 옮기기", value:"", onClick:()=>setOpen("finish") } : { key:"drop", label:"책장에서 빼기", value:"", onClick:onDrop },
        done && !logs.length && { key:"drop", label:"책장에서 빼기", value:"", onClick:onDrop },
      ]} />

      {open==="goal" && <GoalSheet name={name} goal={goal} onClose={()=>setOpen(null)} onSave={(m)=>{ setGoal(m); setOpen(null); }} />}
      {open==="finish" && <FinishSheet name={name} onClose={()=>setOpen(null)} onDone={(r)=>{ setOpen(null); if (r==="합격" && !res) setResult({ name, pass:"합격" }); else onFinish(r); }} />}
      {open==="log" && <LogSheet subject={name} onClose={()=>setOpen(null)} onSave={(v)=>{ onAdd(v); setOpen(null); }} />}
      {sheets}
    </div>
  );
}
