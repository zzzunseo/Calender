// 통계·몸 탭이 같이 쓰는 부품 — 자세한 내용은 목록 한 줄로 줄여 두고, 누르면 시트로 연다
import { C, disp, sheet, grip, SheetLayer } from "../shared.jsx";

export function ListRows({ rows, style }) {
  const list = rows.filter(Boolean);
  return (
    <section style={{ background:C.surface, padding:"4px 20px", ...style }}>
      {list.map((r, i)=>(
        <button key={r.key} onClick={r.onClick} style={{ display:"flex", alignItems:"center", gap:8, width:"100%", minHeight:54, padding:"6px 0", boxSizing:"border-box",
          background:"none", border:"none", borderBottom: i===list.length-1 ? "none" : `1px solid ${C.line}`, color:C.text, fontSize:16, textAlign:"left", cursor:"pointer" }}>
          <span style={{ flex:1, minWidth:0, fontWeight:600 }}>{r.label}</span>
          <span style={{ color:r.tone||C.muted, fontWeight:r.tone?600:400, fontSize:15, flexShrink:0 }}>{r.value}</span>
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={C.steel} strokeWidth="2.200" style={{ flexShrink:0 }}><path d="M9 5l7 7-7 7" /></svg>
        </button>
      ))}
    </section>
  );
}

export function InfoSheet({ title, onClose, children, scrollRef }) {
  return (
    <SheetLayer onClose={onClose}>
      <div role="dialog" aria-label={title} onClick={(e)=>e.stopPropagation()} style={sheet}>
        <div style={{ flexShrink:0 }}>
          <div style={grip} />
          <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between" }}>
            <span style={{ ...disp, fontSize:24 }}>{title}</span>
            <button onClick={onClose} aria-label="닫기" style={{ width:44, height:44, marginRight:-10, border:"none", background:"none", color:C.muted, fontSize:22, cursor:"pointer" }}>×</button>
          </div>
        </div>
        <div ref={scrollRef} style={{ overflowY:"auto", flex:1, minHeight:0, position:"relative", paddingBottom:"calc(28px + env(safe-area-inset-bottom))" }}>{children}</div>
      </div>
    </SheetLayer>
  );
}
