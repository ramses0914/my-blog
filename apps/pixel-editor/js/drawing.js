// 순수 모듈: 16×16 그림 데이터와 칠하기·선·채우기, 좌표 계산, 저장 형식 검사
// 그림(pixels)은 길이 256 배열(행 우선, index = y * 16 + x), 값은 null(투명) 또는 '#rrggbb'.
// 함수는 입력 배열을 바꾸지 않고 새 배열을 돌려주며, 바뀐 것이 없으면 같은 배열을 돌려줍니다.

import { normalizeHex } from './palette.js';

export const SIZE = 16;
const COUNT = SIZE * SIZE;
const SAVE_VERSION = 1;

export function createPixels() {
  return new Array(COUNT).fill(null);
}

export function inBounds(x, y) {
  return Number.isInteger(x) && Number.isInteger(y) && x >= 0 && x < SIZE && y >= 0 && y < SIZE;
}

// 범위 밖이면 undefined
export function getPixel(pixels, x, y) {
  if (!inBounds(x, y)) return undefined;
  return pixels[y * SIZE + x];
}

// 한 칸 칠하기. color가 null이면 지우기. 범위 밖이거나 같은 값이면 같은 배열.
export function paint(pixels, x, y, color) {
  if (!inBounds(x, y)) return pixels;
  const index = y * SIZE + x;
  if (pixels[index] === color) return pixels;
  const next = pixels.slice();
  next[index] = color;
  return next;
}

// 두 칸 사이를 브레젠험 직선으로 빈틈없이 칠합니다. 범위 밖 칸은 건너뜁니다.
export function paintLine(pixels, x0, y0, x1, y1, color) {
  let next = pixels;
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;

  // 칸 수만큼만 돌도록 상한을 둡니다(잘못된 입력에도 멈추게).
  const steps = Math.max(dx, -dy) + 1;
  for (let i = 0; i < steps; i += 1) {
    if (inBounds(x, y)) {
      const index = y * SIZE + x;
      if (next[index] !== color) {
        if (next === pixels) next = pixels.slice();
        next[index] = color;
      }
    }
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
  return next;
}

// 누른 칸과 같은 값으로 상하좌우 연결된 영역을 칠합니다(반복문 + 스택).
export function floodFill(pixels, x, y, color) {
  if (!inBounds(x, y)) return pixels;
  const target = pixels[y * SIZE + x];
  if (target === color) return pixels;

  const next = pixels.slice();
  const stack = [y * SIZE + x];
  while (stack.length > 0) {
    const index = stack.pop();
    if (next[index] !== target) continue;
    next[index] = color;
    const cx = index % SIZE;
    const cy = (index - cx) / SIZE;
    if (cx > 0) stack.push(index - 1);
    if (cx < SIZE - 1) stack.push(index + 1);
    if (cy > 0) stack.push(index - SIZE);
    if (cy < SIZE - 1) stack.push(index + SIZE);
  }
  return next;
}

export function samePixels(a, b) {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

// 두 그림에서 값이 다른 칸 수
export function countChanged(a, b) {
  let count = 0;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) count += 1;
  }
  return count;
}

export function isEmpty(pixels) {
  return pixels.every((value) => value === null);
}

// 격자 영역 {left, top, width, height}와 화면 좌표 → {x, y}. 영역 밖이면 null.
// 오른쪽·아래 끝(정확히 경계)은 15로 맞춥니다.
export function cellAt(rect, clientX, clientY) {
  if (!rect || !(rect.width > 0) || !(rect.height > 0)) return null;
  if (!Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
  const fx = (clientX - rect.left) / rect.width;
  const fy = (clientY - rect.top) / rect.height;
  if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return null;
  return {
    x: Math.min(SIZE - 1, Math.floor(fx * SIZE)),
    y: Math.min(SIZE - 1, Math.floor(fy * SIZE))
  };
}

// 자동 저장 문자열 만들기
export function serialize(pixels, color) {
  return JSON.stringify({ v: SAVE_VERSION, size: SIZE, pixels, color });
}

// 저장 문자열 읽고 검사. 문제가 있으면 null, 맞으면 { pixels, color }.
export function parseSaved(text) {
  if (typeof text !== 'string') return null;
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return null;
  }
  if (!data || typeof data !== 'object') return null;
  if (data.v !== SAVE_VERSION || data.size !== SIZE) return null;
  if (!Array.isArray(data.pixels) || data.pixels.length !== COUNT) return null;

  const pixels = new Array(COUNT);
  for (let i = 0; i < COUNT; i += 1) {
    const value = data.pixels[i];
    if (value === null) {
      pixels[i] = null;
    } else {
      const hex = normalizeHex(value);
      if (hex === null) return null;
      pixels[i] = hex;
    }
  }
  const color = normalizeHex(data.color);
  if (color === null) return null;
  return { pixels, color };
}
