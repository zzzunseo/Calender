// 폰의 뒤로가기 버튼으로 앱을 나가지 않고 맨 위에 열린 창 하나만 닫기.
//
// 창이 열릴 때마다 방문 기록을 한 칸 쌓아 두고, 뒤로가기로 한 칸 줄어들면 그만큼 창을 닫는다.
// 창을 다른 방법(× 버튼, 바깥 누르기)으로 닫으면 쌓아 둔 칸을 우리가 직접 걷어낸다.
// 창 하나를 닫으면서 바로 다른 창을 여는 경우가 있어, 칸 맞추기는 화면이 다 바뀐 뒤에 한 번만 한다.
import { useEffect, useRef } from "react";

const layers = [];
const depth = () => (window.history.state && window.history.state.layer) || 0;
let queued = false, moving = 0;

function sync() {
  if (queued) return;
  queued = true;
  setTimeout(() => {
    queued = false;
    if (moving) return;                       // 걷어내는 중이면 끝난 뒤(popstate)에 다시 맞춘다
    const want = layers.length, have = depth();
    for (let i = have + 1; i <= want; i++) window.history.pushState({ layer: i }, "");
    if (want < have) {
      moving = setTimeout(() => { moving = 0; sync(); }, 500);   // 혹시 popstate가 안 와도 멈추지 않게
      window.history.go(want - have);
    }
  }, 0);
}

if (typeof window !== "undefined") {
  window.addEventListener("popstate", () => {
    if (moving) { clearTimeout(moving); moving = 0; sync(); return; }   // 우리가 걷어낸 것
    const left = depth();
    layers.slice(left).reverse().forEach((l) => l.close());
    sync();                                   // 닫히지 않은 창이 있으면 칸을 다시 맞춘다
  });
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
