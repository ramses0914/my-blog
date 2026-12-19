// 순수 모듈: PNG용 RGBA 픽셀 데이터(최근접 확대), 파일 이름, hex → RGB

import { SIZE } from './drawing.js';

export const SCALES = Object.freeze([1, 8, 16, 32]);
export const DEFAULT_SCALE = 16;

// '#e5383b' → [229, 56, 59]
export function hexToRgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
}

// 칸 하나를 scale×scale 픽셀 블록으로 채운 RGBA 배열. 투명 칸은 [0, 0, 0, 0] 그대로 둡니다.
export function toRGBA(pixels, scale) {
  const width = SIZE * scale;
  const height = SIZE * scale;
  const data = new Uint8ClampedArray(width * height * 4);

  for (let cy = 0; cy < SIZE; cy += 1) {
    for (let cx = 0; cx < SIZE; cx += 1) {
      const color = pixels[cy * SIZE + cx];
      if (color === null || color === undefined) continue;
      const [r, g, b] = hexToRgb(color);
      for (let py = cy * scale; py < (cy + 1) * scale; py += 1) {
        let offset = (py * width + cx * scale) * 4;
        for (let px = 0; px < scale; px += 1) {
          data[offset] = r;
          data[offset + 1] = g;
          data[offset + 2] = b;
          data[offset + 3] = 255;
          offset += 4;
        }
      }
    }
  }
  return { width, height, data };
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

// pixel-art-YYYYMMDD-HHMMSS-<크기>px.png (로컬 시각, ASCII만)
export function makeFileName(date, scale) {
  const day = `${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}`;
  const time = `${pad2(date.getHours())}${pad2(date.getMinutes())}${pad2(date.getSeconds())}`;
  return `pixel-art-${day}-${time}-${SIZE * scale}px.png`;
}
