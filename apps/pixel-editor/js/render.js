// 상태를 DOM으로 그립니다. 글자는 textContent로만 넣습니다.
// 칸 색과 견본 색은 그림 데이터이므로 인라인 style.backgroundColor로 넣습니다.

import { SIZE } from './drawing.js';
import { PALETTE, colorName, inPalette } from './palette.js';

export function createRenderer(elements) {
  const {
    board,
    palette,
    toolButtons,
    undoButton,
    redoButton,
    currentSwatch,
    currentName,
    currentHex,
    colorInput,
    customColor,
    live
  } = elements;

  // 칸 256개를 새로 만듭니다(이전 요소를 재사용하지 않음).
  const cells = [];
  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const cell = document.createElement('div');
    cell.className = 'cell is-empty';
    cell.setAttribute('aria-hidden', 'true');
    cells.push(cell);
  }
  board.replaceChildren(...cells);

  // 실제로 화면에 그려 둔 값. 차이 비교는 이 값과 합니다.
  // undefined로 시작하므로 첫 그리기는 항상 모든 칸을 갱신합니다.
  let shown = new Array(SIZE * SIZE).fill(undefined);
  let cursorIndex = -1;

  // 팔레트 버튼
  const swatches = PALETTE.map((entry) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'swatch';
    button.dataset.hex = entry.hex;
    button.setAttribute('aria-label', entry.name);
    button.setAttribute('aria-pressed', 'false');
    button.style.backgroundColor = entry.hex;
    return button;
  });
  palette.replaceChildren(...swatches);

  function drawCell(index, value) {
    const cell = cells[index];
    if (value === null) {
      cell.classList.add('is-empty');
      cell.style.backgroundColor = '';
    } else {
      cell.classList.remove('is-empty');
      cell.style.backgroundColor = value;
    }
  }

  // 바뀐 칸만 갱신합니다. prev가 없으면(null·undefined) 모든 칸을 다시 그립니다.
  // 비교는 넘겨받은 prev가 아니라 실제로 그려 둔 값(shown)과 해서, 잘못된 prev로 화면이 어긋나지 않게 합니다.
  function drawPixels(pixels, prev) {
    if (!prev) shown = new Array(SIZE * SIZE).fill(undefined);
    for (let i = 0; i < cells.length; i += 1) {
      const value = pixels[i] ?? null;
      if (shown[i] !== value) {
        drawCell(i, value);
        shown[i] = value;
      }
    }
  }

  function drawCursor({ x, y }) {
    const index = y * SIZE + x;
    if (index === cursorIndex) return;
    if (cursorIndex >= 0) cells[cursorIndex].classList.remove('is-cursor');
    cells[index].classList.add('is-cursor');
    cursorIndex = index;
  }

  function renderTool(tool) {
    for (const button of toolButtons) {
      button.setAttribute('aria-pressed', String(button.dataset.tool === tool));
    }
  }

  function renderColor(color) {
    currentSwatch.style.backgroundColor = color;
    currentName.textContent = colorName(color);
    currentHex.textContent = color.toUpperCase();
    if (colorInput.value !== color) colorInput.value = color;
    for (const button of swatches) {
      button.setAttribute('aria-pressed', String(button.dataset.hex === color));
    }
    customColor.classList.toggle('is-selected', !inPalette(color));
  }

  function renderHistory(canUndo, canRedo) {
    undoButton.setAttribute('aria-disabled', String(!canUndo));
    redoButton.setAttribute('aria-disabled', String(!canRedo));
  }

  // 같은 문장이 이어져도 다시 읽히도록 비운 뒤 잠시 후 넣습니다.
  let announceTimer = 0;
  function announce(message) {
    clearTimeout(announceTimer);
    live.textContent = '';
    announceTimer = setTimeout(() => {
      live.textContent = message;
    }, 50);
  }

  return { drawPixels, drawCursor, renderTool, renderColor, renderHistory, announce };
}
