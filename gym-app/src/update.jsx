import React, { useState, useEffect, useRef } from "react";
import { C, primary } from "./shared.jsx";

// 새 버전 알림 — 앱을 켜 둔 채로도 새 배포를 알아채게 한다.
// 배포할 때마다 index.html이 가리키는 파일 이름(해시)이 바뀌므로, 그것만 비교하면 된다.
const refsIn = (doc) => [...doc.querySelectorAll('script[type="module"][src], link[rel="stylesheet"][href]')]
  .map((el) => el.getAttribute("src") || el.getAttribute("href"))
  .filter((u) => /\/assets\//.test(u)).sort().join("|");

const RUNNING = refsIn(document);          // 지금 실행 중인 버전 (개발 서버에서는 빈 값)
const EVERY = 5 * 60 * 1000;               // 켜 둔 동안 확인 간격
const MIN_GAP = 10 * 1000;                 // 화면을 자주 오갈 때 너무 자주 묻지 않게

async function fetchLatest() {
  // ?check 가 붙은 요청은 서비스워커가 건드리지 않아 항상 서버의 최신 파일을 본다
  const res = await fetch(`${import.meta.env.BASE_URL}?check=${Date.now()}`, { cache: "no-store" });
  if (!res.ok) return "";
  return refsIn(new DOMParser().parseFromString(await res.text(), "text/html"));
}

export function UpdateBanner({ beforeReload }) {
  const [latest, setLatest] = useState("");
  const [skipped, setSkipped] = useState("");
  const [busy, setBusy] = useState(false);
  const lastAt = useRef(0);

  useEffect(() => {
    if (!RUNNING) return;
    const check = async () => {
      if (document.visibilityState !== "visible" || Date.now() - lastAt.current < MIN_GAP) return;
      lastAt.current = Date.now();
      try { const v = await fetchLatest(); if (v) setLatest(v); } catch { /* 오프라인이면 다음에 다시 */ }
    };
    check();
    const t = setInterval(check, EVERY);
    document.addEventListener("visibilitychange", check);
    window.addEventListener("online", check);
    return () => { clearInterval(t); document.removeEventListener("visibilitychange", check); window.removeEventListener("online", check); };
  }, []);

  if (!latest || latest === RUNNING || latest === skipped) return null;
  const apply = async () => {
    setBusy(true);
    const ok = await beforeReload().catch(() => false);
    if (ok) window.location.reload(); else setBusy(false);   // 저장이 안 됐으면 기록을 지키는 게 먼저
  };
  return (
    <div role="status" style={{ position:"sticky", top:"env(safe-area-inset-top)", zIndex:50, display:"flex", alignItems:"center", gap:8,
      background:C.surface2, padding:"8px 8px 8px 22px" }}>
      <span style={{ flex:1, minWidth:0, fontSize:14, fontWeight:600, color:C.text }}>새 버전이 나왔어요</span>
      <button onClick={apply} disabled={busy} style={{ ...primary(C.accent), minHeight:40, padding:"0 18px", fontSize:14, borderRadius:6, flexShrink:0 }}>{busy ? "적용 중" : "적용"}</button>
      <button onClick={()=>setSkipped(latest)} aria-label="나중에" style={{ width:40, height:40, background:"none", border:"none", color:C.muted, fontSize:20, cursor:"pointer", flexShrink:0 }}>×</button>
    </div>
  );
}

// 켜 둔 사이 새 배포가 나오면 아직 안 열어 본 탭의 옛 파일은 서버에서 사라진다.
// 그대로 두면 탭을 누를 때 빈 화면이 되므로, 한 번만 새로 불러온다.
export function reloadOnMissingChunk() {
  window.addEventListener("vite:preloadError", () => {
    if (!navigator.onLine) return;
    try {
      if (Date.now() - Number(sessionStorage.getItem("chunkReloadAt") || 0) < 30000) return;
      sessionStorage.setItem("chunkReloadAt", String(Date.now()));
    } catch { return; }
    window.location.reload();
  });
}
