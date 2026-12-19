// 점점 로직 확인 스크립트 (node:assert만 사용)
// 실행: node apps/pixel-editor/tests/logic.test.mjs

import assert from 'node:assert/strict';
import {
  SIZE,
  cellAt,
  countChanged,
  createPixels,
  floodFill,
  getPixel,
  inBounds,
  isEmpty,
  paint,
  paintLine,
  parseSaved,
  samePixels,
  serialize
} from '../js/drawing.js';
import { canRedo, canUndo, createHistory, record, redo, undo } from '../js/history.js';
import { DEFAULT_SCALE, SCALES, hexToRgb, makeFileName, toRGBA } from '../js/png.js';
import { PALETTE, colorName, normalizeHex } from '../js/palette.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`통과: ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`실패: ${name}`);
    console.error(error);
  }
}

const RED = '#e5383b';
const BLUE = '#2458c6';
const BLACK = '#1b1b1f';

// 두 칸이 상하좌우로 이웃인지
function isNeighbor(a, b) {
  return Math.abs(a.x - b.x) + Math.abs(a.y - b.y) === 1;
}

// 칠해진 칸 좌표 목록
function paintedCells(pixels, color) {
  const cells = [];
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      if (getPixel(pixels, x, y) === color) cells.push({ x, y });
    }
  }
  return cells;
}

// 선이 끊기지 않았는지: 각 열(또는 행)마다 칸이 있고, 이웃 칸끼리 8방향으로 붙어 있음
function assertConnected(cells, from, to) {
  assert.ok(cells.some((c) => c.x === from.x && c.y === from.y), '시작 칸 없음');
  assert.ok(cells.some((c) => c.x === to.x && c.y === to.y), '끝 칸 없음');
  const seen = new Set([`${from.x},${from.y}`]);
  const stack = [from];
  const key = (c) => `${c.x},${c.y}`;
  const set = new Set(cells.map(key));
  while (stack.length) {
    const c = stack.pop();
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        const k = `${c.x + dx},${c.y + dy}`;
        if (set.has(k) && !seen.has(k)) {
          seen.add(k);
          stack.push({ x: c.x + dx, y: c.y + dy });
        }
      }
    }
  }
  assert.equal(seen.size, cells.length, '선이 끊겼거나 엉뚱한 칸이 칠해짐');
}

// ---------- drawing: 기본 ----------
test('createPixels: 256칸 모두 null', () => {
  const pixels = createPixels();
  assert.equal(pixels.length, 256);
  assert.ok(pixels.every((v) => v === null));
  assert.ok(isEmpty(pixels));
});

test('inBounds / getPixel: 범위 밖은 undefined', () => {
  const pixels = createPixels();
  assert.equal(inBounds(0, 0), true);
  assert.equal(inBounds(15, 15), true);
  assert.equal(inBounds(16, 0), false);
  assert.equal(inBounds(-1, 3), false);
  assert.equal(getPixel(pixels, 16, 0), undefined);
  assert.equal(getPixel(pixels, 3, 3), null);
});

// ---------- paint ----------
test('paint: 새 배열을 돌려주고 원래 배열은 바뀌지 않음', () => {
  const pixels = createPixels();
  const next = paint(pixels, 3, 2, RED);
  assert.notEqual(next, pixels);
  assert.equal(next[2 * 16 + 3], RED);
  assert.equal(pixels[2 * 16 + 3], null);
  assert.equal(countChanged(pixels, next), 1);
});

test('paint: 범위 밖이면 같은 배열', () => {
  const pixels = createPixels();
  assert.equal(paint(pixels, 16, 0, RED), pixels);
  assert.equal(paint(pixels, -1, 5, RED), pixels);
  assert.equal(paint(pixels, 0, 16, RED), pixels);
});

test('paint: 같은 값이면 같은 배열(색, 투명 모두)', () => {
  const pixels = paint(createPixels(), 1, 1, RED);
  assert.equal(paint(pixels, 1, 1, RED), pixels);
  assert.equal(paint(pixels, 0, 0, null), pixels);
});

test('paint: null이면 지우기', () => {
  const pixels = paint(createPixels(), 1, 1, RED);
  const erased = paint(pixels, 1, 1, null);
  assert.equal(erased[17], null);
  assert.equal(pixels[17], RED);
});

// ---------- paintLine ----------
test('paintLine: (0,0)→(15,15) 대각선 16칸, 빈틈 없음', () => {
  const line = paintLine(createPixels(), 0, 0, 15, 15, RED);
  const cells = paintedCells(line, RED);
  assert.equal(cells.length, 16);
  for (let i = 0; i < 16; i += 1) assert.equal(getPixel(line, i, i), RED);
});

test('paintLine: (0,0)→(15,3) 열마다 한 칸, 이어짐', () => {
  const line = paintLine(createPixels(), 0, 0, 15, 3, RED);
  const cells = paintedCells(line, RED);
  assert.equal(cells.length, 16);
  for (let x = 0; x < 16; x += 1) {
    assert.equal(cells.filter((c) => c.x === x).length, 1, `${x}열`);
  }
  assertConnected(cells, { x: 0, y: 0 }, { x: 15, y: 3 });
});

test('paintLine: 세로·가파른 선·거꾸로 방향도 이어짐', () => {
  const cases = [
    [0, 0, 0, 15],
    [2, 0, 5, 15],
    [15, 15, 0, 0],
    [15, 0, 0, 7],
    [7, 12, 3, 1]
  ];
  for (const [x0, y0, x1, y1] of cases) {
    const line = paintLine(createPixels(), x0, y0, x1, y1, RED);
    const cells = paintedCells(line, RED);
    assert.equal(cells.length, Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) + 1);
    assertConnected(cells, { x: x0, y: y0 }, { x: x1, y: y1 });
  }
});

test('paintLine: 시작=끝이면 한 칸', () => {
  const line = paintLine(createPixels(), 4, 9, 4, 9, RED);
  assert.deepEqual(paintedCells(line, RED), [{ x: 4, y: 9 }]);
});

test('paintLine: 원래 배열 유지, 바뀐 것이 없으면 같은 배열', () => {
  const pixels = createPixels();
  const line = paintLine(pixels, 0, 0, 5, 0, RED);
  assert.ok(isEmpty(pixels));
  assert.equal(paintLine(line, 0, 0, 5, 0, RED), line);
});

// ---------- floodFill ----------
test('floodFill: 다른 색 테두리 안만 채움', () => {
  // (2,2)~(6,6) 사각 테두리
  let pixels = createPixels();
  pixels = paintLine(pixels, 2, 2, 6, 2, BLACK);
  pixels = paintLine(pixels, 6, 2, 6, 6, BLACK);
  pixels = paintLine(pixels, 6, 6, 2, 6, BLACK);
  pixels = paintLine(pixels, 2, 6, 2, 2, BLACK);
  const filled = floodFill(pixels, 4, 4, RED);
  assert.equal(paintedCells(filled, RED).length, 9);
  assert.equal(getPixel(filled, 0, 0), null);
  assert.equal(getPixel(filled, 2, 2), BLACK);
  assert.equal(countChanged(pixels, filled), 9);
  assert.equal(paintedCells(pixels, RED).length, 0, '원래 배열이 바뀜');
});

test('floodFill: 대각선으로는 번지지 않음', () => {
  // 대각선 벽 (0,1)-(1,0) 으로 (0,0) 칸만 막힘
  let pixels = createPixels();
  pixels = paint(pixels, 1, 0, BLACK);
  pixels = paint(pixels, 0, 1, BLACK);
  const filled = floodFill(pixels, 0, 0, RED);
  assert.deepEqual(paintedCells(filled, RED), [{ x: 0, y: 0 }]);
  assert.equal(getPixel(filled, 1, 1), null);
});

test('floodFill: 투명 영역 채우기(빈 그림 전체)', () => {
  const filled = floodFill(createPixels(), 7, 7, BLUE);
  assert.equal(paintedCells(filled, BLUE).length, 256);
});

test('floodFill: 같은 색 영역을 다른 색으로', () => {
  const red = floodFill(createPixels(), 0, 0, RED);
  const withHole = paint(red, 5, 5, null);
  const blue = floodFill(withHole, 0, 0, BLUE);
  assert.equal(paintedCells(blue, BLUE).length, 255);
  assert.equal(getPixel(blue, 5, 5), null);
});

test('floodFill: 이미 같은 색이면 같은 배열, 범위 밖도 같은 배열', () => {
  const pixels = paint(createPixels(), 3, 3, RED);
  assert.equal(floodFill(pixels, 3, 3, RED), pixels);
  assert.equal(floodFill(pixels, 0, 0, null), pixels);
  assert.equal(floodFill(pixels, 20, 0, BLUE), pixels);
});

// ---------- 비교 ----------
test('samePixels / isEmpty', () => {
  const a = createPixels();
  const b = createPixels();
  assert.ok(samePixels(a, b));
  const c = paint(a, 0, 0, RED);
  assert.ok(!samePixels(a, c));
  assert.ok(!isEmpty(c));
});

// ---------- history ----------
test('history: 기록·되돌리기·다시 하기', () => {
  const p0 = createPixels();
  const p1 = paint(p0, 0, 0, RED);
  const p2 = paint(p1, 1, 0, RED);
  let h = createHistory();
  assert.equal(h.limit, 100);
  assert.ok(!canUndo(h) && !canRedo(h));
  assert.equal(undo(h, p0), null);
  assert.equal(redo(h, p0), null);

  h = record(h, p0);
  h = record(h, p1);
  assert.ok(canUndo(h));

  const u1 = undo(h, p2);
  assert.equal(u1.pixels, p1);
  const u2 = undo(u1.history, u1.pixels);
  assert.equal(u2.pixels, p0);
  assert.ok(!canUndo(u2.history));
  assert.ok(canRedo(u2.history));

  const r1 = redo(u2.history, u2.pixels);
  assert.equal(r1.pixels, p1);
  const r2 = redo(r1.history, r1.pixels);
  assert.equal(r2.pixels, p2);
  assert.ok(!canRedo(r2.history));
});

test('history: 새 기록 시 future 비움, 입력 기록은 바뀌지 않음', () => {
  const p0 = createPixels();
  const p1 = paint(p0, 0, 0, RED);
  let h = record(createHistory(), p0);
  const u = undo(h, p1);
  assert.ok(canRedo(u.history));
  const before = JSON.stringify(u.history);
  const h2 = record(u.history, u.pixels);
  assert.equal(h2.future.length, 0);
  assert.equal(JSON.stringify(u.history), before);
});

test('history: 101번째 기록 시 가장 오래된 것 버림', () => {
  let h = createHistory(100);
  const snapshots = [];
  for (let i = 0; i <= 100; i += 1) {
    const p = paint(createPixels(), i % 16, Math.floor(i / 16), RED);
    snapshots.push(p);
    h = record(h, p);
  }
  assert.equal(h.past.length, 100);
  assert.equal(h.past[0], snapshots[1]);
  assert.equal(h.past[99], snapshots[100]);
});

// ---------- png ----------
test('SCALES / DEFAULT_SCALE / hexToRgb', () => {
  assert.deepEqual([...SCALES], [1, 8, 16, 32]);
  assert.equal(DEFAULT_SCALE, 16);
  assert.deepEqual(hexToRgb('#e5383b'), [229, 56, 59]);
  assert.deepEqual(hexToRgb('#ffffff'), [255, 255, 255]);
});

test('toRGBA: 배율별 크기 16·128·256·512', () => {
  const pixels = createPixels();
  for (const [scale, size] of [[1, 16], [8, 128], [16, 256], [32, 512]]) {
    const { width, height, data } = toRGBA(pixels, scale);
    assert.equal(width, size);
    assert.equal(height, size);
    assert.equal(data.length, size * size * 4);
    assert.ok(data instanceof Uint8ClampedArray);
  }
});

test('toRGBA: 칸 블록 경계 픽셀 값 정확, 투명 칸 알파 0', () => {
  let pixels = paint(createPixels(), 1, 0, RED);
  pixels = paint(pixels, 15, 15, BLUE);
  const scale = 8;
  const { width, data } = toRGBA(pixels, scale);
  const at = (px, py) => [...data.slice((py * width + px) * 4, (py * width + px) * 4 + 4)];

  // 칸 (1,0) = x 8~15, y 0~7
  assert.deepEqual(at(8, 0), [229, 56, 59, 255]);
  assert.deepEqual(at(15, 7), [229, 56, 59, 255]);
  // 바로 옆 경계: 투명
  assert.deepEqual(at(7, 0), [0, 0, 0, 0]);
  assert.deepEqual(at(16, 0), [0, 0, 0, 0]);
  assert.deepEqual(at(8, 8), [0, 0, 0, 0]);
  // 오른쪽 아래 끝 칸
  assert.deepEqual(at(120, 120), [36, 88, 198, 255]);
  assert.deepEqual(at(127, 127), [36, 88, 198, 255]);
  assert.deepEqual(at(119, 127), [0, 0, 0, 0]);

  // 블록 안 픽셀 수
  let red = 0;
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] === 255 && data[i] === 229) red += 1;
  assert.equal(red, 64);
});

test('toRGBA: 1배는 칸 = 픽셀, 원래 배열 유지', () => {
  const pixels = paint(createPixels(), 2, 3, RED);
  const copy = pixels.slice();
  const { data } = toRGBA(pixels, 1);
  assert.deepEqual([...data.slice((3 * 16 + 2) * 4, (3 * 16 + 2) * 4 + 4)], [229, 56, 59, 255]);
  assert.deepEqual(pixels, copy);
});

test('makeFileName: 한 자리 월·일·시를 두 자리로, 배율별 px', () => {
  const date = new Date(2026, 0, 5, 3, 4, 9);
  assert.equal(makeFileName(date, 1), 'pixel-art-20260105-030409-16px.png');
  assert.equal(makeFileName(date, 8), 'pixel-art-20260105-030409-128px.png');
  assert.equal(makeFileName(date, 16), 'pixel-art-20260105-030409-256px.png');
  assert.equal(makeFileName(date, 32), 'pixel-art-20260105-030409-512px.png');
  assert.equal(makeFileName(new Date(2026, 11, 19, 15, 30, 12), 16), 'pixel-art-20261219-153012-256px.png');
});

// ---------- palette ----------
test('PALETTE: 16색, 첫 색 검정, 모두 소문자 hex', () => {
  assert.equal(PALETTE.length, 16);
  assert.deepEqual(PALETTE[0], { name: '검정', hex: '#1b1b1f' });
  assert.ok(PALETTE.every((e) => /^#[0-9a-f]{6}$/.test(e.hex)));
  assert.equal(new Set(PALETTE.map((e) => e.hex)).size, 16);
});

test('normalizeHex / colorName', () => {
  assert.equal(normalizeHex('#E5383B'), '#e5383b');
  assert.equal(normalizeHex('#e5383b'), '#e5383b');
  assert.equal(normalizeHex('red'), null);
  assert.equal(normalizeHex('#fff'), null);
  assert.equal(normalizeHex(null), null);
  assert.equal(colorName('#E5383B'), '빨강');
  assert.equal(colorName('#123456'), '직접 고른 색');
});

// ---------- 저장 형식 ----------
test('serialize → parseSaved 왕복', () => {
  const pixels = paint(createPixels(), 4, 4, RED);
  const text = serialize(pixels, BLUE);
  const data = JSON.parse(text);
  assert.equal(data.v, 1);
  assert.equal(data.size, 16);
  const parsed = parseSaved(text);
  assert.deepEqual(parsed.pixels, pixels);
  assert.equal(parsed.color, BLUE);
});

test('parseSaved: 깨진 JSON, 길이 255, 잘못된 값 → null', () => {
  const good = JSON.parse(serialize(createPixels(), BLACK));
  assert.equal(parseSaved('{"v":1,'), null);
  assert.equal(parseSaved(''), null);
  assert.equal(parseSaved(null), null);
  assert.equal(parseSaved('null'), null);
  assert.equal(parseSaved('[]'), null);
  assert.equal(parseSaved(JSON.stringify({ ...good, pixels: good.pixels.slice(0, 255) })), null);
  const bad = good.pixels.slice();
  bad[10] = 'red';
  assert.equal(parseSaved(JSON.stringify({ ...good, pixels: bad })), null);
  assert.equal(parseSaved(JSON.stringify({ ...good, v: 2 })), null);
  assert.equal(parseSaved(JSON.stringify({ ...good, size: 32 })), null);
  assert.equal(parseSaved(JSON.stringify({ ...good, color: 'blue' })), null);
});

test('parseSaved: 대문자 hex는 소문자로 맞춤', () => {
  const good = JSON.parse(serialize(createPixels(), BLACK));
  const pixels = good.pixels.slice();
  pixels[0] = '#E5383B';
  const parsed = parseSaved(JSON.stringify({ ...good, pixels, color: '#FFFFFF' }));
  assert.equal(parsed.pixels[0], '#e5383b');
  assert.equal(parsed.color, '#ffffff');
});

// ---------- cellAt ----------
test('cellAt: 왼쪽 위 끝 (0,0), 오른쪽 아래 끝 (15,15), 영역 밖 null', () => {
  const rect = { left: 10, top: 20, width: 320, height: 320 };
  assert.deepEqual(cellAt(rect, 10, 20), { x: 0, y: 0 });
  assert.deepEqual(cellAt(rect, 330, 340), { x: 15, y: 15 });
  assert.deepEqual(cellAt(rect, 329.9, 339.9), { x: 15, y: 15 });
  assert.deepEqual(cellAt(rect, 10 + 20 * 3 + 1, 20 + 20 * 7 - 1), { x: 3, y: 6 });
  assert.equal(cellAt(rect, 9.9, 100), null);
  assert.equal(cellAt(rect, 100, 19), null);
  assert.equal(cellAt(rect, 330.1, 100), null);
  assert.equal(cellAt(rect, 100, 341), null);
  assert.equal(cellAt({ left: 0, top: 0, width: 0, height: 0 }, 0, 0), null);
});

console.log(`\n${passed}개 통과, ${failed}개 실패`);
if (failed > 0) process.exitCode = 1;
