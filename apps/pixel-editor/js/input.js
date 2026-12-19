// 입력: Pointer Events(마우스·터치·펜), 격자 키보드, 전역 단축키

import { cellAt } from './drawing.js';

// 격자 칸이 놓인 영역(테두리 안쪽, 안쪽 여백 제외)
function contentRect(board) {
  const rect = board.getBoundingClientRect();
  const style = getComputedStyle(board);
  const left = rect.left + board.clientLeft + (Number.parseFloat(style.paddingLeft) || 0);
  const top = rect.top + board.clientTop + (Number.parseFloat(style.paddingTop) || 0);
  const right = rect.left + board.clientLeft + board.clientWidth - (Number.parseFloat(style.paddingRight) || 0);
  const bottom = rect.top + board.clientTop + board.clientHeight - (Number.parseFloat(style.paddingBottom) || 0);
  return { left, top, width: right - left, height: bottom - top };
}

// 누르기~떼기를 한 획으로 묶어 콜백합니다. 첫 손가락(isPrimary)과 마우스 왼쪽 버튼만 받습니다.
// onStart(cell), onMove(cell 또는 격자 밖이면 null), onEnd()
export function bindPointer(board, { onStart, onMove, onEnd }) {
  let activeId = null;
  let rect = null;

  function finish(event) {
    if (activeId === null || event.pointerId !== activeId) return;
    activeId = null;
    rect = null;
    onEnd();
  }

  board.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || activeId !== null) return;
    activeId = event.pointerId;
    rect = contentRect(board);
    try {
      board.setPointerCapture(event.pointerId);
    } catch {
      // 캡처를 못 해도 격자 안에서는 계속 칠할 수 있습니다.
    }
    // 키보드로 이어서 작업할 수 있게 격자에 포커스를 줍니다.
    board.focus({ preventScroll: true });
    event.preventDefault();
    onStart(cellAt(rect, event.clientX, event.clientY));
  });

  board.addEventListener('pointermove', (event) => {
    if (activeId === null || event.pointerId !== activeId) return;
    onMove(cellAt(rect, event.clientX, event.clientY));
  });

  board.addEventListener('pointerup', finish);
  board.addEventListener('pointercancel', finish);
  board.addEventListener('lostpointercapture', finish);
  board.addEventListener('contextmenu', (event) => event.preventDefault());
}

const ARROWS = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0]
};

// 방향키 → onMove(dx, dy), Space/Enter → onApply(). 페이지 스크롤을 막습니다.
export function bindBoardKeys(board, { onMove, onApply }) {
  board.addEventListener('keydown', (event) => {
    if (event.target !== board) return;
    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const arrow = ARROWS[event.key];
    if (arrow) {
      event.preventDefault();
      onMove(arrow[0], arrow[1]);
      return;
    }
    if (event.key === ' ' || event.key === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) onApply();
    }
  });
}

// event.code는 자판 위치 기준이라 한글 입력 상태에서도 동작합니다.
const TOOL_CODES = {
  KeyB: 'pen',
  KeyE: 'eraser',
  KeyG: 'fill',
  KeyI: 'picker'
};

function isTypingTarget(target) {
  if (!(target instanceof Element)) return false;
  return Boolean(target.closest('input, select, textarea, [contenteditable]'));
}

// B/E/G/I 도구, Ctrl/Cmd+Z 되돌리기, Ctrl/Cmd+Shift+Z·Ctrl+Y 다시 하기
// handlers: { onTool(tool), onUndo(), onRedo() }
export function bindShortcuts(target, { onTool, onUndo, onRedo }) {
  target.addEventListener('keydown', (event) => {
    if (event.defaultPrevented || event.isComposing) return;
    if (isTypingTarget(event.target)) return;

    const mod = event.ctrlKey || event.metaKey;
    if (mod && !event.altKey) {
      if (event.code === 'KeyZ') {
        event.preventDefault();
        if (event.shiftKey) onRedo();
        else onUndo();
      } else if (event.code === 'KeyY' && event.ctrlKey && !event.shiftKey) {
        event.preventDefault();
        onRedo();
      }
      return;
    }

    if (event.ctrlKey || event.altKey || event.metaKey) return;
    const tool = TOOL_CODES[event.code];
    if (tool && !event.repeat) {
      event.preventDefault();
      onTool(tool);
    }
  });
}
