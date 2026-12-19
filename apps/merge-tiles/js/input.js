// 키보드(방향키·WASD)와 스와이프를 방향으로 바꿉니다.

const KEY_MAP = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right'
};

// event.code는 자판 위치 기준이라 한글 입력 상태에서도 WASD가 동작합니다.
const CODE_MAP = {
  KeyW: 'up',
  KeyS: 'down',
  KeyA: 'left',
  KeyD: 'right'
};

export function keyToDirection(event) {
  if (event.ctrlKey || event.altKey || event.metaKey) return null;
  return KEY_MAP[event.key] ?? CODE_MAP[event.code] ?? null;
}

export function bindKeyboard(target, onDirection) {
  target.addEventListener('keydown', (event) => {
    const direction = keyToDirection(event);
    if (!direction) return;
    // 게임 중 페이지가 스크롤되지 않게 합니다.
    event.preventDefault();
    onDirection(direction);
  });
}

// Pointer Events로 시작·끝 좌표를 비교합니다. threshold(px) 이상, 큰 축 방향만 인정합니다.
export function bindSwipe(board, onDirection, threshold = 24) {
  let start = null;

  board.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary) return;
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    start = { x: event.clientX, y: event.clientY, id: event.pointerId };
    try {
      board.setPointerCapture(event.pointerId);
    } catch {
      // 캡처를 못 해도 pointerup이 판 안에서 끝나면 동작합니다.
    }
  });

  board.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.id) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start = null;

    const ax = Math.abs(dx);
    const ay = Math.abs(dy);
    if (Math.max(ax, ay) < threshold || ax === ay) return;
    if (ax > ay) onDirection(dx > 0 ? 'right' : 'left');
    else onDirection(dy > 0 ? 'down' : 'up');
  });

  board.addEventListener('pointercancel', () => {
    start = null;
  });
}
