// 글 맨 앞의 --- 블록(front matter)을 읽어 메타데이터와 본문으로 나눕니다.
// 지원 형식: `key: value`, `key: [a, b]`

const FRONT_MATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;

function unquote(value) {
  const match = value.match(/^(['"])(.*)\1$/);
  return match ? match[2] : value;
}

function parseValue(raw) {
  const value = raw.trim();
  if (value.startsWith('[') && value.endsWith(']')) {
    return value
      .slice(1, -1)
      .split(',')
      .map((item) => unquote(item.trim()))
      .filter(Boolean);
  }
  return unquote(value);
}

export function parseFrontMatter(text) {
  const match = text.match(FRONT_MATTER);
  if (!match) return { data: {}, body: text };

  const data = {};
  for (const line of match[1].split(/\r?\n/)) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    const index = line.indexOf(':');
    if (index === -1) continue;
    const key = line.slice(0, index).trim();
    if (key) data[key] = parseValue(line.slice(index + 1));
  }

  return { data, body: text.slice(match[0].length) };
}
