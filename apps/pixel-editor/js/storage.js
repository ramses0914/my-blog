// 그림 자동 저장. 저장소를 쓸 수 없어도 앱은 계속 동작합니다.

import { parseSaved, serialize } from './drawing.js';

const DRAWING_KEY = 'pixel-editor:drawing';

// 저장된 그림과 현재 색. 없거나 형식이 틀리면 null.
export function loadDrawing() {
  try {
    return parseSaved(localStorage.getItem(DRAWING_KEY));
  } catch {
    return null;
  }
}

export function saveDrawing(pixels, color) {
  try {
    localStorage.setItem(DRAWING_KEY, serialize(pixels, color));
    return true;
  } catch {
    // 사생활 보호 모드나 저장 공간 부족이면 저장하지 않습니다.
    return false;
  }
}
