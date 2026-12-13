// 마크다운 → HTML 변환기 (외부 라이브러리 없이 직접 구현)
//
// 지원: 제목, 문단, 줄바꿈, 굵게/기울임/취소선, 인라인 코드, 링크, 이미지,
//       목록(중첩), 인용문, 펜스 코드 블록, 수평선, GFM 표
// 보안: 원문의 HTML은 모두 이스케이프하고, 링크·이미지 주소는 허용한 스킴만 통과시킵니다.

const FENCE = /^ {0,3}(`{3,}|~{3,})[ \t]*([^\s`]*)/;
const HEADING = /^ {0,3}(#{1,6})(?:[ \t]+(.*?))?(?:[ \t]+#+)?[ \t]*$/;
const HR = /^ {0,3}([-*_])(?:[ \t]*\1){2,}[ \t]*$/;
const QUOTE = /^ {0,3}>/;
const LIST_ITEM = /^( *)([-*+]|\d{1,9}[.)])[ \t]+(.*)$/;
const TABLE_SEP = /^ {0,3}\|?[ \t]*:?-+:?[ \t]*(?:\|[ \t]*:?-+:?[ \t]*)*\|?[ \t]*$/;

const ALLOWED_SCHEMES = new Set(['http', 'https', 'mailto']);

/**
 * 마크다운 문자열을 HTML 문자열로 바꿉니다.
 * @param {string} src 마크다운 원문
 * @param {{ base?: string }} options base: 상대 경로 앞에 붙일 경로 (예: 'posts/')
 */
export function renderMarkdown(src, { base = '' } = {}) {
  const lines = String(src)
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/\t/g, '    ')
    .split('\n');
  return parseBlocks(lines, base);
}

export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* ---------------------------------------------------------
   블록 단계
   --------------------------------------------------------- */

function indentOf(line) {
  return line.match(/^ */)[0].length;
}

function isTableStart(lines, i) {
  return (
    i + 1 < lines.length &&
    lines[i].includes('|') &&
    lines[i + 1].includes('|') &&
    TABLE_SEP.test(lines[i + 1])
  );
}

// 문단을 끊고 새 블록을 시작하는 줄인지 판단합니다.
function isBlockStart(lines, i) {
  const line = lines[i];
  if (FENCE.test(line) || HEADING.test(line) || HR.test(line) || QUOTE.test(line)) return true;
  if (isTableStart(lines, i)) return true;
  const m = line.match(LIST_ITEM);
  // 문단 중간의 "2026. 12." 같은 숫자를 목록으로 오인하지 않도록, 번호 목록은 1부터일 때만 끊습니다.
  if (m && m[1].length <= 3) return /^[-*+]$/.test(m[2]) || /^1[.)]$/.test(m[2]);
  return false;
}

function isFenceClose(line, fence) {
  if (indentOf(line) > 3) return false;
  const t = line.trim();
  return t.length >= fence.length && t === fence[0].repeat(t.length);
}

function parseBlocks(lines, base) {
  const out = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    let m;

    if (!line.trim()) {
      i++;
      continue;
    }

    // 펜스 코드 블록
    if ((m = line.match(FENCE))) {
      const fence = m[1];
      const lang = m[2];
      const indent = indentOf(line);
      const code = [];
      i++;
      while (i < lines.length && !isFenceClose(lines[i], fence)) {
        code.push(lines[i].slice(Math.min(indent, indentOf(lines[i]))));
        i++;
      }
      i++; // 닫는 펜스
      const cls = lang ? ` class="language-${escapeHtml(lang)}"` : '';
      out.push(`<pre><code${cls}>${escapeHtml(code.join('\n'))}</code></pre>`);
      continue;
    }

    // 제목
    if ((m = line.match(HEADING))) {
      const level = m[1].length;
      out.push(`<h${level}>${renderInline(m[2] || '', base)}</h${level}>`);
      i++;
      continue;
    }

    // 수평선 (목록보다 먼저 검사: "* * *")
    if (HR.test(line)) {
      out.push('<hr>');
      i++;
      continue;
    }

    // 인용문
    if (QUOTE.test(line)) {
      const inner = [];
      while (i < lines.length) {
        const cur = lines[i];
        if (QUOTE.test(cur)) {
          inner.push(cur.replace(/^ {0,3}> ?/, ''));
        } else if (cur.trim() && inner.length && inner[inner.length - 1].trim() && !isBlockStart(lines, i)) {
          inner.push(cur); // '>' 없이 이어 쓴 줄
        } else {
          break;
        }
        i++;
      }
      out.push(`<blockquote>\n${parseBlocks(inner, base)}\n</blockquote>`);
      continue;
    }

    // 표
    if (isTableStart(lines, i)) {
      const result = parseTable(lines, i, base);
      out.push(result.html);
      i = result.next;
      continue;
    }

    // 목록
    if ((m = line.match(LIST_ITEM)) && m[1].length <= 3) {
      const result = parseList(lines, i, base);
      out.push(result.html);
      i = result.next;
      continue;
    }

    // 문단
    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !isBlockStart(lines, i)) {
      para.push(lines[i]);
      i++;
    }
    const text = para.map((l) => l.replace(/^ +/, '')).join('\n').replace(/\s+$/, '');
    out.push(`<p>${renderInline(text, base)}</p>`);
  }

  return out.join('\n');
}

/* 표 */

function splitRow(line) {
  let s = line.trim();
  if (s.startsWith('|')) s = s.slice(1);
  if (s.endsWith('|') && !s.endsWith('\\|')) s = s.slice(0, -1);
  // 셀 안의 \| 는 글자 | 로 바꿉니다 (코드 안에서도 동일, GFM 규칙).
  return s.split(/(?<!\\)\|/).map((cell) => cell.trim().replace(/\\\|/g, '|'));
}

function parseTable(lines, start, base) {
  const head = splitRow(lines[start]);
  const aligns = splitRow(lines[start + 1]).map((c) => {
    const left = c.startsWith(':');
    const right = c.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    if (left) return 'left';
    return '';
  });

  const cell = (tag, text, col) => {
    const style = aligns[col] ? ` style="text-align: ${aligns[col]}"` : '';
    return `<${tag}${style}>${renderInline(text || '', base)}</${tag}>`;
  };

  let i = start + 2;
  const rows = [];
  while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
    const cells = splitRow(lines[i]);
    rows.push(`<tr>${head.map((_, col) => cell('td', cells[col], col)).join('')}</tr>`);
    i++;
  }

  const thead = `<thead><tr>${head.map((text, col) => cell('th', text, col)).join('')}</tr></thead>`;
  const tbody = rows.length ? `<tbody>${rows.join('')}</tbody>` : '';
  return {
    html: `<div class="table-wrap"><table>${thead}${tbody}</table></div>`,
    next: i,
  };
}

/* 목록 */

function parseList(lines, start, base) {
  const first = lines[start].match(LIST_ITEM);
  const baseIndent = first[1].length;
  const ordered = /\d/.test(first[2]);
  const sameType = (marker) => /\d/.test(marker) === ordered;

  const items = [];
  let current = null;
  let i = start;

  while (i < lines.length) {
    const line = lines[i];
    const indent = indentOf(line);

    // 빈 줄: 다음 내용이 같은 목록에 이어지면 계속, 아니면 목록 종료
    if (!line.trim()) {
      let j = i + 1;
      while (j < lines.length && !lines[j].trim()) j++;
      if (j >= lines.length || !current) break;
      const nm = lines[j].match(LIST_ITEM);
      const nextIndent = indentOf(lines[j]);
      const sibling = nm && nextIndent === baseIndent && sameType(nm[2]);
      const nested = nextIndent >= Math.min(current.contentIndent, baseIndent + 2);
      if (!sibling && !nested) break;
      current.lines.push('');
      i++;
      continue;
    }

    const m = line.match(LIST_ITEM);
    const nestLimit = current ? Math.min(current.contentIndent, baseIndent + 2) : Infinity;

    if (m && indent >= baseIndent && indent < nestLimit) {
      // 같은 단계의 새 항목
      if (!sameType(m[2])) break;
      current = { lines: [m[3]], contentIndent: line.length - m[3].length };
      if (!m[3]) current.contentIndent = indent + m[2].length + 1;
      items.push(current);
    } else if (current && indent >= nestLimit) {
      // 항목 안의 내용 또는 중첩 목록
      current.lines.push(line.slice(Math.min(indent, current.contentIndent)));
    } else if (
      current &&
      !m &&
      current.lines[current.lines.length - 1].trim() &&
      !isBlockStart(lines, i)
    ) {
      // 들여쓰기 없이 이어 쓴 줄
      current.lines.push(line.trim());
    } else {
      break;
    }
    i++;
  }

  const startNum = ordered ? parseInt(first[2], 10) : 1;
  const tag = ordered ? 'ol' : 'ul';
  const startAttr = ordered && startNum !== 1 ? ` start="${startNum}"` : '';
  const body = items.map((item) => `<li>${renderItem(item.lines, base)}</li>`).join('\n');
  return { html: `<${tag}${startAttr}>\n${body}\n</${tag}>`, next: i };
}

function renderItem(itemLines, base) {
  while (itemLines.length && !itemLines[itemLines.length - 1].trim()) itemLines.pop();

  // 첫 줄부터 이어지는 글은 <p> 없이 인라인으로, 그 뒤는 블록으로 처리합니다.
  if (!itemLines.length) return '';
  let j = 0;
  if (!isBlockStart(itemLines, 0)) {
    j = 1;
    while (j < itemLines.length && itemLines[j].trim() && !isBlockStart(itemLines, j)) j++;
  }

  const text = itemLines.slice(0, j).join('\n').trim();
  const rest = itemLines.slice(j);
  const restHtml = rest.some((l) => l.trim()) ? parseBlocks(rest, base) : '';

  let html = text ? renderInline(text, base) : '';
  // 항목 안에 문단이 더 있으면 첫 글도 문단으로 감싸 간격을 맞춥니다.
  if (html && restHtml.startsWith('<p>')) html = `<p>${html}</p>`;
  return restHtml ? `${html}\n${restHtml}` : html;
}

/* ---------------------------------------------------------
   인라인 단계
   --------------------------------------------------------- */

// 허용하지 않는 주소면 null을 돌려줍니다. (호출하는 쪽에서 링크 없이 글자만 남김)
function safeUrl(url, base) {
  const trimmed = url.trim();
  if (!trimmed || /[\u0000-\u001F\u007F]/.test(trimmed)) return null;
  const scheme = trimmed.match(/^([a-z][a-z0-9+.-]*):/i);
  if (scheme) return ALLOWED_SCHEMES.has(scheme[1].toLowerCase()) ? trimmed : null;
  if (trimmed.startsWith('#') || trimmed.startsWith('/')) return trimmed;
  return base + trimmed;
}

function renderInline(text, base) {
  const tokens = [];
  // 이미 완성된 HTML 조각은 자리표시자로 빼 두어 다른 규칙이 건드리지 않게 합니다.
  const keep = (html) => `\u0000${tokens.push(html) - 1}\u0000`;
  const restore = (s) => {
    let out = s;
    for (let n = 0; n < 5 && out.includes('\u0000'); n++) {
      out = out.replace(/\u0000(\d+)\u0000/g, (_, idx) => tokens[idx]);
    }
    return out;
  };
  // 속성값(alt, title)에는 태그 없이 글자만 넣습니다.
  const plain = (s) => restore(s).replace(/<[^>]*>/g, '');

  let s = text;

  // 인라인 코드
  s = s.replace(/(`+)([^`]|[^`][\s\S]*?[^`])\1(?!`)/g, (_, _ticks, code) => {
    let c = code.replace(/\n/g, ' ');
    if (c.length > 2 && c.startsWith(' ') && c.endsWith(' ') && c.trim()) c = c.slice(1, -1);
    return keep(`<code>${escapeHtml(c)}</code>`);
  });

  // 줄 끝 백슬래시 = 강제 줄바꿈, 그 밖의 백슬래시 이스케이프
  s = s.replace(/\\\n/g, () => `${keep('<br>')}\n`);
  s = s.replace(/\\([!"#$%&'()*+,\-./:;<=>?@[\\\]^_`{|}~])/g, (_, ch) => keep(escapeHtml(ch)));

  // 남은 글자는 모두 이스케이프 (원시 HTML 차단)
  s = escapeHtml(s);

  // 줄 끝 공백 2개 = 강제 줄바꿈
  s = s.replace(/ {2,}\n/g, () => `${keep('<br>')}\n`);

  // 이미지
  s = s.replace(
    /!\[([^\]]*)\]\(\s*((?:[^\s()]|\([^\s()]*\))+)(?:\s+&quot;(.*?)&quot;)?\s*\)/g,
    (_, alt, url, title) => {
      const src = safeUrl(restore(url), base);
      if (!src) return alt;
      const titleAttr = title ? ` title="${plain(title)}"` : '';
      return keep(`<img src="${src}" alt="${plain(alt)}"${titleAttr} loading="lazy">`);
    },
  );

  // 링크
  s = s.replace(
    /\[([^\]]+)\]\(\s*((?:[^\s()]|\([^\s()]*\))*)(?:\s+&quot;(.*?)&quot;)?\s*\)/g,
    (_, label, url, title) => {
      const href = safeUrl(restore(url), base);
      if (!href) return label;
      const titleAttr = title ? ` title="${plain(title)}"` : '';
      const external = /^https?:\/\//i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `${keep(`<a href="${href}"${titleAttr}${external}>`)}${label}${keep('</a>')}`;
    },
  );

  // 강조 (밑줄 강조는 단어 안의 snake_case를 건드리지 않도록 경계를 확인)
  s = s.replace(/\*\*\*(?=\S)([\s\S]*?\S)\*\*\*/g, '<strong><em>$1</em></strong>');
  s = s.replace(/\*\*(?=\S)([\s\S]*?\S)\*\*/g, '<strong>$1</strong>');
  s = s.replace(/(^|[^\p{L}\p{N}_])__(?=\S)([\s\S]*?\S)__(?![\p{L}\p{N}_])/gu, '$1<strong>$2</strong>');
  s = s.replace(/\*(?=\S)([\s\S]*?\S)\*/g, '<em>$1</em>');
  s = s.replace(/(^|[^\p{L}\p{N}_])_(?=\S)([\s\S]*?\S)_(?![\p{L}\p{N}_])/gu, '$1<em>$2</em>');
  s = s.replace(/~~(?=\S)([\s\S]*?\S)~~/g, '<del>$1</del>');

  return restore(s);
}
