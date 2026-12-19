// 진입점: 상태 보관, 입력 → 로직 → 그리기·저장 연결, 미리보기 모드

import {
  SIZE,
  countChanged,
  createPixels,
  floodFill,
  getPixel,
  isEmpty,
  paint,
  paintLine,
  samePixels
} from './drawing.js';
import { canRedo, canUndo, createHistory, record, redo, undo } from './history.js';
import { DEFAULT_COLOR, PALETTE, colorName, normalizeHex } from './palette.js';
import { DEFAULT_SCALE, SCALES, makeFileName } from './png.js';
import { createRenderer } from './render.js';
import { bindBoardKeys, bindPointer, bindShortcuts } from './input.js';
import { downloadPng } from './export.js';
import { loadDrawing, saveDrawing } from './storage.js';
import { applyTheme, watchTheme } from './theme.js';

const TOOL_NAMES = {
  pen: '연필',
  eraser: '지우개',
  fill: '채우기',
  picker: '스포이드'
};

// 미리보기(?preview)에 보여 줄 고정된 예시 그림: 하트
// . 투명, K 검정, R 빨강, W 흰색
const PREVIEW_ROWS = [
  '................',
  '................',
  '..KKKK....KKKK..',
  '.KRRRRK..KRRRRK.',
  'KRWWRRRKKRRRRRRK',
  'KRWRRRRRRRRRRRRK',
  'KRRRRRRRRRRRRRRK',
  'KRRRRRRRRRRRRRRK',
  '.KRRRRRRRRRRRRK.',
  '..KRRRRRRRRRRK..',
  '...KRRRRRRRRK...',
  '....KRRRRRRK....',
  '.....KRRRRK.....',
  '......KRRK......',
  '.......KK.......',
  '................'
];

function previewPixels() {
  const colors = {
    K: PALETTE.find((entry) => entry.name === '검정').hex,
    R: PALETTE.find((entry) => entry.name === '빨강').hex,
    W: PALETTE.find((entry) => entry.name === '흰색').hex
  };
  return PREVIEW_ROWS.join('').split('').map((mark) => colors[mark] ?? null);
}

function byId(id) {
  return document.getElementById(id);
}

function colorLabel(hex) {
  return `${colorName(hex)} ${hex.toUpperCase()}`;
}

function init() {
  applyTheme();
  watchTheme();

  const elements = {
    board: byId('board'),
    palette: byId('palette'),
    toolButtons: [...document.querySelectorAll('[data-tool]')],
    undoButton: byId('undo-button'),
    redoButton: byId('redo-button'),
    clearButton: byId('clear-button'),
    currentSwatch: byId('current-swatch'),
    currentName: byId('current-name'),
    currentHex: byId('current-hex'),
    colorInput: byId('color-input'),
    customColor: byId('custom-color'),
    scaleSelect: byId('scale-select'),
    saveButton: byId('save-button'),
    live: byId('live')
  };
  const renderer = createRenderer(elements);

  // 미리보기 모드: 예시 그림과 팔레트만 보여 주고, 입력·단축키·저장은 연결하지 않습니다.
  // 사용자의 저장된 그림은 읽지도 쓰지도 않습니다.
  if (new URLSearchParams(window.location.search).has('preview')) {
    document.documentElement.setAttribute('data-preview', '');
    elements.board.removeAttribute('tabindex');
    document.body.inert = true;
    renderer.drawPixels(previewPixels(), null);
    return;
  }

  const saved = loadDrawing();
  const state = {
    pixels: saved ? saved.pixels : createPixels(),
    history: createHistory(100),
    tool: 'pen',
    color: saved ? saved.color : DEFAULT_COLOR,
    cursor: { x: 0, y: 0 },
    scale: DEFAULT_SCALE
  };

  // 진행 중인 획: { before, last, color } (포인터를 떼면 null)
  let stroke = null;

  function persist() {
    saveDrawing(state.pixels, state.color);
  }

  function refreshHistory() {
    renderer.renderHistory(canUndo(state.history), canRedo(state.history));
  }

  // 그림을 바꾸고 화면에 반영합니다(기록은 남기지 않음).
  function setPixels(next) {
    if (next === state.pixels) return;
    const prev = state.pixels;
    state.pixels = next;
    renderer.drawPixels(next, prev);
  }

  // 한 번의 동작을 기록 1개로 남깁니다. 바뀐 것이 없으면 아무 일도 하지 않습니다.
  function commit(before) {
    if (samePixels(before, state.pixels)) return false;
    state.history = record(state.history, before);
    refreshHistory();
    persist();
    return true;
  }

  function moveCursorTo(cell) {
    state.cursor = { x: cell.x, y: cell.y };
    renderer.drawCursor(state.cursor);
  }

  function setTool(tool, { silent = false } = {}) {
    if (!TOOL_NAMES[tool]) return;
    state.tool = tool;
    renderer.renderTool(tool);
    if (!silent) renderer.announce(TOOL_NAMES[tool]);
  }

  function setColor(hex, { silent = false } = {}) {
    const color = normalizeHex(hex);
    if (!color) return;
    state.color = color;
    renderer.renderColor(color);
    persist();
    if (!silent) renderer.announce(colorLabel(color));
  }

  // 현재 도구의 칠할 값(지우개는 투명)
  function strokeValue() {
    return state.tool === 'eraser' ? null : state.color;
  }

  // 도구별 한 번 적용(키보드 Space/Enter, 채우기, 스포이드)
  function applyAt(cell, { fromKeyboard = false } = {}) {
    if (!cell) return;
    const { tool } = state;

    if (tool === 'picker') {
      const value = getPixel(state.pixels, cell.x, cell.y);
      if (value === null) {
        setTool('eraser', { silent: true });
        renderer.announce('빈 칸을 집었습니다. 지우개');
      } else {
        setColor(value, { silent: true });
        setTool('pen', { silent: true });
        renderer.announce(`${colorLabel(value)}, 연필`);
      }
      return;
    }

    const before = state.pixels;
    if (tool === 'fill') {
      setPixels(floodFill(before, cell.x, cell.y, state.color));
      if (commit(before)) {
        renderer.announce(`칸 ${countChanged(before, state.pixels)}개를 채웠습니다`);
      } else if (fromKeyboard) {
        renderer.announce('이미 같은 색입니다');
      }
      return;
    }

    setPixels(paint(before, cell.x, cell.y, strokeValue()));
    const changed = commit(before);
    if (!fromKeyboard) return;
    if (tool === 'eraser') renderer.announce(changed ? '지움' : '이미 빈 칸입니다');
    else renderer.announce(changed ? '칠함' : '이미 같은 색입니다');
  }

  function startStroke(cell) {
    if (!cell) return;
    moveCursorTo(cell);
    if (state.tool === 'fill' || state.tool === 'picker') {
      applyAt(cell);
      return;
    }
    stroke = { before: state.pixels, last: cell, color: strokeValue() };
    setPixels(paint(state.pixels, cell.x, cell.y, stroke.color));
  }

  function continueStroke(cell) {
    if (!stroke) return;
    // 격자 밖으로 나가면 그 구간은 칠하지 않고, 다시 들어온 칸부터 새로 잇습니다.
    if (!cell) {
      stroke.last = null;
      return;
    }
    const { last } = stroke;
    if (last && last.x === cell.x && last.y === cell.y) return;
    const next = last
      ? paintLine(state.pixels, last.x, last.y, cell.x, cell.y, stroke.color)
      : paint(state.pixels, cell.x, cell.y, stroke.color);
    stroke.last = cell;
    setPixels(next);
    moveCursorTo(cell);
  }

  function endStroke() {
    if (!stroke) return;
    const { before } = stroke;
    stroke = null;
    commit(before);
  }

  function undoAction() {
    endStroke();
    const result = undo(state.history, state.pixels);
    if (!result) {
      renderer.announce('되돌릴 것이 없습니다');
      return;
    }
    state.history = result.history;
    setPixels(result.pixels);
    refreshHistory();
    persist();
    renderer.announce('되돌렸습니다');
  }

  function redoAction() {
    endStroke();
    const result = redo(state.history, state.pixels);
    if (!result) {
      renderer.announce('다시 할 것이 없습니다');
      return;
    }
    state.history = result.history;
    setPixels(result.pixels);
    refreshHistory();
    persist();
    renderer.announce('다시 했습니다');
  }

  function clearAll() {
    endStroke();
    if (isEmpty(state.pixels)) {
      renderer.announce('지울 칸이 없습니다');
      return;
    }
    const before = state.pixels;
    setPixels(createPixels());
    commit(before);
    renderer.announce('전체 지웠습니다. 되돌리기로 복구할 수 있습니다.');
  }

  let saving = false;
  async function savePng() {
    if (saving) return;
    saving = true;
    const scale = Number.parseInt(elements.scaleSelect.value, 10);
    state.scale = SCALES.includes(scale) ? scale : DEFAULT_SCALE;
    const date = new Date();
    const ok = await downloadPng(state.pixels, state.scale, date);
    saving = false;
    renderer.announce(ok ? `${makeFileName(date, state.scale)} 파일을 저장했습니다` : '저장하지 못했습니다');
  }

  function moveCursor(dx, dy) {
    const x = Math.min(SIZE - 1, Math.max(0, state.cursor.x + dx));
    const y = Math.min(SIZE - 1, Math.max(0, state.cursor.y + dy));
    moveCursorTo({ x, y });
    const value = getPixel(state.pixels, x, y);
    renderer.announce(`${y + 1}행 ${x + 1}열, ${value === null ? '빈 칸' : colorName(value)}`);
  }

  // 첫 화면 (모든 칸을 새로 그림)
  renderer.drawPixels(state.pixels, null);
  renderer.drawCursor(state.cursor);
  renderer.renderTool(state.tool);
  renderer.renderColor(state.color);
  refreshHistory();
  elements.scaleSelect.value = String(state.scale);

  // 입력 연결
  bindPointer(elements.board, {
    onStart: startStroke,
    onMove: continueStroke,
    onEnd: endStroke
  });
  bindBoardKeys(elements.board, {
    onMove: moveCursor,
    onApply: () => applyAt(state.cursor, { fromKeyboard: true })
  });
  bindShortcuts(document, {
    onTool: (tool) => setTool(tool),
    onUndo: undoAction,
    onRedo: redoAction
  });

  for (const button of elements.toolButtons) {
    button.addEventListener('click', () => setTool(button.dataset.tool));
  }

  elements.palette.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('.swatch') : null;
    if (!button) return;
    setColor(button.dataset.hex);
    if (state.tool === 'eraser' || state.tool === 'picker') setTool('pen', { silent: true });
  });

  // 고르는 동안(input) 색을 바꾸고, 다 고르면(change) 알립니다.
  // 도구 전환은 팔레트와 같습니다: 지우개·스포이드일 때만 연필로, 채우기는 그대로.
  elements.colorInput.addEventListener('input', () => {
    setColor(elements.colorInput.value, { silent: true });
    if (state.tool === 'eraser' || state.tool === 'picker') setTool('pen', { silent: true });
  });
  elements.colorInput.addEventListener('change', () => {
    setColor(elements.colorInput.value, { silent: true });
    renderer.announce(`${colorLabel(state.color)}, ${TOOL_NAMES[state.tool]}`);
  });

  elements.undoButton.addEventListener('click', undoAction);
  elements.redoButton.addEventListener('click', redoAction);
  elements.clearButton.addEventListener('click', clearAll);
  elements.saveButton.addEventListener('click', savePng);
  elements.scaleSelect.addEventListener('change', () => {
    const scale = Number.parseInt(elements.scaleSelect.value, 10);
    if (SCALES.includes(scale)) state.scale = scale;
  });
}

init();
