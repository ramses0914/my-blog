// 순수 모듈: 기본 팔레트 데이터와 색 이름 찾기 (DOM·window를 쓰지 않습니다)

export const PALETTE = Object.freeze([
  { name: '검정', hex: '#1b1b1f' },
  { name: '진한 회색', hex: '#5c6370' },
  { name: '연한 회색', hex: '#b8bec6' },
  { name: '흰색', hex: '#ffffff' },
  { name: '빨강', hex: '#e5383b' },
  { name: '주황', hex: '#f77f00' },
  { name: '노랑', hex: '#fcd34d' },
  { name: '연두', hex: '#8bc34a' },
  { name: '초록', hex: '#2e7d32' },
  { name: '청록', hex: '#14b8a6' },
  { name: '하늘', hex: '#60a5fa' },
  { name: '파랑', hex: '#2458c6' },
  { name: '보라', hex: '#8e44ad' },
  { name: '분홍', hex: '#f472b6' },
  { name: '갈색', hex: '#8d5524' },
  { name: '살구', hex: '#f5c6a0' }
].map((entry) => Object.freeze(entry)));

export const DEFAULT_COLOR = PALETTE[0].hex;

const HEX_PATTERN = /^#[0-9a-f]{6}$/i;

// '#E5383B'·'#e5383b' → '#e5383b', 형식이 틀리면 null
export function normalizeHex(value) {
  if (typeof value !== 'string' || !HEX_PATTERN.test(value)) return null;
  return value.toLowerCase();
}

// 팔레트에 있는 색이면 그 이름, 없으면 '직접 고른 색'
export function colorName(hex) {
  const normalized = normalizeHex(hex);
  const found = PALETTE.find((entry) => entry.hex === normalized);
  return found ? found.name : '직접 고른 색';
}

// 팔레트에 있는 색인지
export function inPalette(hex) {
  const normalized = normalizeHex(hex);
  return PALETTE.some((entry) => entry.hex === normalized);
}
