// PNG 내려받기: 직접 만든 RGBA 데이터를 캔버스에 그대로 옮겨 PNG로 만듭니다.
// 캔버스 확대를 쓰지 않으므로 흐려지지 않고, 배경을 채우지 않으므로 투명이 유지됩니다.

import { makeFileName, toRGBA } from './png.js';

function toBlob(canvas) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png');
  });
}

// 저장에 성공하면 true, 실패하면 false
export async function downloadPng(pixels, scale, date = new Date()) {
  try {
    const { width, height, data } = toRGBA(pixels, scale);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) return false;
    context.putImageData(new ImageData(data, width, height), 0, 0);

    const blob = await toBlob(canvas);
    if (!blob) return false;

    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = makeFileName(date, scale);
    link.hidden = true;
    document.body.append(link);
    link.click();
    link.remove();
    // 내려받기가 시작된 뒤에 주소를 해제합니다.
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return true;
  } catch {
    return false;
  }
}
