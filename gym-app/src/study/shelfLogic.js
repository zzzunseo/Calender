// ================= 공부 책장 계산 =================
import { num, keyOf, todayKey, isToeicName, planCat } from "../shared.jsx";
import { sundayOf, dayKeyAt, dayDiff } from "../tabs/CalendarParts.jsx";

const squash = (s) => String(s || "").toLowerCase().replace(/\s+/g, "");
// 끝에 붙은 "시험"은 뗀다
export const bareName = (name) => String(name || "").replace(/\s*시험\s*$/, "").trim() || String(name || "").trim();
// "컴활 실기" 과목과 "컴활 2급 실기 시험"처럼 이름이 조금 달라도 같은 것으로 본다
const inside = (a, b) => { const n = squash(b), ws = String(a || "").toLowerCase().split(/\s+/).filter(Boolean); return !!n && ws.length > 0 && ws.every((w) => n.includes(w)); };
export const sameTopic = (subject, name) => inside(subject, name) || inside(bareName(name), subject);
export const visible = (data) => (name) => !!data.showToeic || !isToeicName(name);
export const shortTime = (m) => (m < 60 ? `${m}분` : `${(Math.round(m / 6) / 10).toString()}시간`);
const backKey = (n) => { const d = new Date(); d.setDate(d.getDate() - n); return keyOf(d.getFullYear(), d.getMonth(), d.getDate()); };
const minutes = (list) => list.reduce((a, s) => a + num(s.minutes), 0);

// 책장에 꽂힌 과목: 직접 꽂았거나, 주간 목표가 있거나, 최근 60일 안에 공부한 과목. 다 본 책은 빼고.
export function shelfOf(data) {
  const show = visible(data), study = data.study || [], goals = data.studyGoals || {}, { list, done } = data.shelf;
  const since = backKey(60), week = dayKeyAt(sundayOf(new Date()));
  const names = new Set([...list, ...Object.keys(goals).filter((k) => num(goals[k]) > 0), ...study.filter((s) => s.date >= since).map((s) => s.subject)]);
  const books = [...names].filter((n) => n && show(n) && !done[n]).map((name) => {
    const mine = study.filter((s) => s.subject === name);
    return { name, goal: num(goals[name]), week: minutes(mine.filter((s) => s.date >= week)), total: minutes(mine) };
  }).sort((a, b) => (b.goal > 0) - (a.goal > 0) || b.total - a.total || a.name.localeCompare(b.name));
  const finished = Object.keys(done).filter(show).map((name) => ({ name, ...done[name] })).sort((a, b) => String(b.at).localeCompare(String(a.at)));
  return { books, finished, week: minutes(study.filter((s) => s.date >= week)) };
}

// ================= 실제 시험 결과 =================
export const resultsOf = (data) => { const show = visible(data); return (data.results || []).filter((r) => show(r.name)).sort((a, b) => b.date.localeCompare(a.date)); };
// 캘린더의 시험에 적어 둔 결과가 있는지 (시험 id로, 아니면 같은 날 같은 시험으로)
const resultFor = (data, e) => (data.results || []).find((r) => (r.examId && r.examId === e.id) || (r.date === e.date && (squash(bareName(r.name)) === squash(bareName(e.name)) || sameTopic(bareName(r.name), e.name)))) || null;
// 그 시험과 짝이 되는 과목 — 이름이 가장 비슷한 쪽을 고른다
const far = (a, b) => Math.abs(squash(a).length - squash(bareName(b)).length);
export const bookFor = (data, examName) => {
  const { books, finished } = shelfOf(data);
  return [...books, ...finished].map((b) => b.name).filter((n) => sameTopic(n, examName)).sort((a, b) => far(a, examName) - far(b, examName))[0] || "";
};
export const resultText = (r) => [r.pass, r.score != null ? `${r.score}점` : ""].filter(Boolean).join(" ");
// 점수: 모의고사 점수에 실제 시험 점수를 같은 시험끼리 합친다 (real 이 붙은 것이 실제 시험)
export function scoresOf(data) {
  const show = visible(data), mock = (data.scores || []).filter((s) => show(s.type)), types = [...new Set(mock.map((s) => s.type))];
  const real = resultsOf(data).filter((r) => num(r.score) > 0).map((r) => ({ id: r.id, date: r.date, score: r.score, ...(r.lc != null ? { lc: r.lc, rc: r.rc } : {}), type: types.filter((t) => sameTopic(t, r.name)).sort((a, b) => far(a, r.name) - far(b, r.name))[0] || bareName(r.name), real: r }));
  return [...mock, ...real].sort((a, b) => a.date.localeCompare(b.date) || (a.real ? 1 : 0) - (b.real ? 1 : 0));
}

// 시험: 공부 탭에 넣은 것 + 캘린더의 시험 계획 + 시험 접수(원서)처럼 놓치면 안 되는 기한
export function examsOf(data) {
  const show = visible(data), today = todayKey(), out = [];
  for (const e of data.exams || []) if (show(e.name)) out.push({ id: e.id, name: e.name, date: e.date, from: "study" });
  for (const [date, list] of Object.entries(data.plans || {})) for (const p of list || []) {
    const k = planCat(p).k, apply = /접수|원서/.test(p.title || "");
    if ((k === "exam" || apply) && show(p.title)) out.push({ id: p.id, name: p.title, date, from: "plan", apply, note: p.note || "", done: !!p.done });
  }
  // 두 곳에 같은 시험을 넣어 뒀으면 하나만
  const seen = new Set(), all = out.filter((e) => { const k = `${squash(e.name)}|${e.date}`; if (seen.has(k)) return false; seen.add(k); return true; })
    .map((e) => ({ ...e, left: dayDiff(e.date, today), result: resultFor(data, e) }));
  return { next: all.filter((e) => e.left >= 0 && !e.done && !e.result).sort((a, b) => a.left - b.left), past: all.filter((e) => e.left < 0 && !e.apply).sort((a, b) => b.left - a.left) };
}
