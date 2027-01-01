// 폰의 뒤로가기 버튼으로 앱을 나가지 않고 맨 위에 열린 창 하나만 닫기.
//
// 창이 열릴 때마다 방문 기록을 한 칸 쌓아 두고, 뒤로가기로 한 칸 줄어들면 그만큼 창을 닫는다.
// 창을 다른 방법(× 버튼, 바깥 누르기)으로 닫으면 쌓아 둔 칸을 우리가 직접 걷어낸다.
// 창 하나를 닫으면서 바로 다른 창을 여는 경우가 있어, 칸 맞추기는 화면이 다 바뀐 뒤에 한 번만 한다.
//
// 글자판이 떠 있으면 그것도 맨 위의 한 칸으로 친다. 그래서 첫 번째 뒤로가기는 글자판만 내리고,
// 치던 글자와 창은 그대로 남는다. (예전엔 검색어가 지워지고, 창 안에서 치던 내용도 창과 함께 사라졌다)
import { useEffect, useRef } from "react";

const layers = [];
const depth = () => (window.history.state && window.history.state.layer) || 0;
let queued = false, moving = 0;
let typing = false;                           // 글자판이 한 칸을 차지하고 있는지
const want = () => layers.length + (typing ? 1 : 0);

const NOT_TYPED = /^(button|submit|reset|checkbox|radio|range|file|color|image|date|time|month|week|datetime-local)$/;
const isField = (el) => !!el && !el.readOnly && !el.disabled && (el.tagName === "TEXTAREA" || el.isContentEditable || (el.tagName === "INPUT" && !NOT_TYPED.test(el.type)));
const setTyping = (on) => { if (typing !== on) { typing = on; sync(); } };

function sync() {
  if (queued) return;
  queued = true;
  setTimeout(() => {
    queued = false;
    if (moving) return;                       // 걷어내는 중이면 끝난 뒤(popstate)에 다시 맞춘다
    if (typing && !isField(document.activeElement)) typing = false;   // 치던 칸이 창과 함께 사라진 경우
    const need = want(), have = depth();
    for (let i = have + 1; i <= need; i++) window.history.pushState({ layer: i }, "");
    if (need < have) {
      moving = setTimeout(() => { moving = 0; sync(); }, 500);   // 혹시 popstate가 안 와도 멈추지 않게
      window.history.go(need - have);
    }
  }, 0);
}

// 글자판이 뜨고 내려가는 걸 지켜본다. 글자판이 화면에 뜨는 터치 기기에서만.
function watchKeyboard() {
  if (!window.matchMedia || !window.matchMedia("(pointer: coarse)").matches) return;
  document.addEventListener("focusin", (e) => { if (isField(e.target)) setTyping(true); });
  document.addEventListener("focusout", (e) => { if (!isField(e.relatedTarget)) setTyping(false); });

  // 폰이 뒤로가기를 가로채 글자판만 내리면 칸은 그대로 선택돼 있어서 focusout이 안 온다. 그땐 화면 높이로 알아챈다.
  const vv = window.visualViewport;
  if (!vv) return;
  let full = 0, width = 0, shown = false, timer = 0;
  vv.addEventListener("resize", () => {
    const w = Math.round(vv.width * vv.scale), h = vv.height * vv.scale;
    if (w !== width) { width = w; full = 0; shown = false; }   // 폰을 돌렸을 때
    full = Math.max(full, h, window.innerHeight);
    const up = full - h > 150;                // 주소창이 접히는 정도(60px쯤)는 무시
    if (up) { clearTimeout(timer); shown = true; if (isField(document.activeElement)) setTyping(true); }
    else if (shown) {
      shown = false;
      // 글자판을 내리면서 뒤로가기 신호까지 같이 보내는 폰도 있어 잠깐 기다렸다가 칸을 뺀다
      clearTimeout(timer); timer = setTimeout(() => setTyping(false), 600);
    }
  });
  width = Math.round(vv.width * vv.scale); full = Math.max(vv.height * vv.scale, window.innerHeight);
}

if (typeof window !== "undefined") {
  // 칸을 걷어낼 때 브라우저가 예전 스크롤 위치로 되돌리지 않게. 안 그러면 결과를 내려 보다 음식을 누를 때 화면이 튄다
  try { window.history.scrollRestoration = "manual"; } catch { /* 오래된 브라우저 */ }
  window.addEventListener("popstate", () => {
    if (moving) { clearTimeout(moving); moving = 0; sync(); return; }   // 우리가 걷어낸 것
    let left = depth();
    if (typing && left < want()) {            // 글자판부터 내린다
      if (isField(document.activeElement)) document.activeElement.blur();
      else left = Math.max(0, left - 1);      // 치던 칸이 이미 없어졌으면 글자판도 없으니 바로 창을 닫는다
      typing = false;
    }
    layers.slice(left).reverse().forEach((l) => l.close());
    sync();                                   // 닫히지 않은 창이 있으면 칸을 다시 맞춘다
  });
  watchKeyboard();
  sync();                                     // 창이 열린 채 새로고침했다면 남은 칸 정리
}

export function useBackClose(onClose, active = true) {
  const fn = useRef(onClose);
  fn.current = onClose;
  useEffect(() => {
    if (!active) return;
    const layer = { close: () => fn.current && fn.current() };
    layers.push(layer);
    sync();
    return () => {
      const i = layers.indexOf(layer);
      if (i >= 0) layers.splice(i, 1);
      sync();
    };
  }, [active]);
}
