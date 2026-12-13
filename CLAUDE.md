# CLAUDE.md

이 파일은 이 저장소에서 작업하는 Claude Code에게 프로젝트 맥락과 규칙을 알려줍니다.

## 프로젝트 개요

마크다운(`.md`) 파일로 작성한 글을 읽어서 블로그 웹사이트로 보여주는 정적 사이트입니다.

- **프레임워크·빌드 도구 없음**: 순수 HTML, CSS, JavaScript(ES 모듈)만 사용합니다.
- **외부 의존성 없음**: npm 패키지, CDN 라이브러리를 쓰지 않습니다. 마크다운 파서도 직접 구현합니다.
- **디자인 목표**: 깔끔하고 읽기 좋은 타이포그래피, 다크 모드 지원, 모바일 대응(반응형).

## 디렉터리 구조

```
my-blog/
├── index.html          # 단일 진입점 (글 목록 + 글 상세를 해시 라우팅으로 전환)
├── css/
│   └── style.css       # 전체 스타일 (CSS 변수로 라이트/다크 테마 정의)
├── js/
│   ├── app.js          # 진입점: 라우팅, 글 목록/상세 렌더링
│   ├── markdown.js     # 마크다운 → HTML 변환기 (직접 구현)
│   ├── frontmatter.js  # 글 상단 메타데이터(front matter) 파싱
│   └── theme.js        # 다크 모드 토글 및 설정 저장
├── posts/
│   ├── index.json      # 글 목록 매니페스트 (파일명 배열)
│   └── *.md            # 블로그 글
└── CLAUDE.md
```

## 실행 방법

`fetch()`로 마크다운 파일을 불러오기 때문에 `file://`로 열면 동작하지 않습니다. 로컬 서버로 실행합니다.

```bash
python3 -m http.server 8000
```

그다음 브라우저에서 `http://localhost:8000` 을 엽니다. 빌드 단계는 없습니다. 파일을 저장하고 새로고침하면 반영됩니다.

### Claude 앱 미리보기

`.claude/launch.json`에 설정이 두 개 있습니다.

- `blog`: 미리보기가 직접 `python3` 서버를 띄웁니다. 프로젝트가 바탕화면 폴더에 있어서, macOS 설정에서 `python3`에 바탕화면 폴더 접근을 허용해야 동작합니다. (시스템 설정 > 개인정보 보호 및 보안 > 파일 및 폴더)
- `blog-attach`: 이미 떠 있는 `localhost:8000` 서버에 미리보기만 연결합니다. 권한 설정 없이 쓰는 방법입니다.

권한을 주기 전에는 Claude가 셸에서 위 서버 명령을 백그라운드로 실행한 뒤 `blog-attach`로 미리보기를 엽니다. 변경 후 확인할 때도 이 방식으로 미리보기에서 확인합니다.

브라우저가 CSS·JS를 캐시하므로, 수정이 반영되지 않으면 강력 새로고침(Cmd+Shift+R)을 합니다.

## 동작 방식

1. `app.js`가 `posts/index.json`을 읽어 글 파일 목록을 얻습니다. (정적 서버는 폴더 목록을 제공하지 않으므로 매니페스트가 필요합니다.)
2. 각 `.md` 파일을 `fetch()`로 읽고, `frontmatter.js`로 메타데이터와 본문을 분리합니다.
3. 본문은 `markdown.js`가 HTML로 변환합니다.
4. 라우팅은 URL 해시로 합니다.
   - `#/` → 글 목록 (날짜 내림차순)
   - `#/post/<slug>` → 글 상세 (`slug`는 확장자를 뺀 파일명)
   - 알 수 없는 경로 → 간단한 404 메시지

## 글 작성 규칙

새 글은 `posts/`에 `YYYY-MM-DD-slug.md` 형식으로 만들고, **반드시 `posts/index.json`에 파일명을 추가**합니다.

```markdown
---
title: 글 제목
date: 2026-12-13
description: 목록에 보일 한두 문장 요약
tags: [javascript, css]
---

본문은 여기부터 마크다운으로 작성합니다.
```

```json
["2026-12-13-hello-world.md"]
```

- `title`, `date`는 필수, `description`, `tags`는 선택입니다.
- front matter는 단순한 `key: value`와 `[a, b]` 형태의 배열만 지원합니다. 복잡한 YAML 문법은 쓰지 않습니다.

## 마크다운 파서 지원 범위

`markdown.js`는 아래 문법을 지원해야 합니다. 범위를 넓힐 때는 이 목록도 함께 갱신합니다.

- 제목 `#` ~ `######`
- 문단, 줄바꿈
- 굵게 `**`, 기울임 `*`, 취소선 `~~`, 인라인 코드 `` ` ``
- 링크 `[텍스트](url)`, 이미지 `![alt](src)`
- 순서 없는/있는 목록 (한 단계 중첩)
- 인용문 `>`
- 펜스 코드 블록 ` ``` ` (언어 표기는 `class="language-xxx"`로만 붙이고 문법 강조는 하지 않음)
- 수평선 `---`
- 표 (GFM 파이프 표)

**보안**: 변환 전에 원문의 `<`, `>`, `&`를 이스케이프하고, 링크/이미지 URL은 `javascript:` 등 위험한 스킴을 막습니다. 마크다운 안의 원시 HTML은 허용하지 않습니다.

## 디자인 가이드

### 읽기 좋은 레이아웃
- 본문 최대 폭 약 `68ch` (한 줄 글자 수 제한), 가운데 정렬
- 본문 글자 크기 `1.0625rem`~`1.125rem`, 줄 간격 `1.75` 안팎
- 한글 가독성을 위해 `word-break: keep-all`, `overflow-wrap: break-word`
- 폰트는 시스템 폰트 스택 사용 (웹 폰트 다운로드 없음)
  ```css
  font-family: -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Pretendard",
               "Noto Sans KR", "Segoe UI", Roboto, sans-serif;
  ```
- 코드는 고정폭 폰트, 코드 블록은 가로 스크롤(`overflow-x: auto`)
- 장식은 최소화: 여백과 글자 위계로 구분하고, 강조색은 하나만 사용

### 다크 모드
- 모든 색은 `:root`의 CSS 변수(`--bg`, `--text`, `--muted`, `--accent`, `--border`, `--code-bg` 등)로 정의하고, 컴포넌트에서는 변수만 참조합니다. 색상 값을 직접 쓰지 않습니다.
- 다크 테마는 `[data-theme="dark"]` 선택자에서 변수만 바꿔 정의합니다.
- 초기 테마 결정 순서: `localStorage`에 저장된 사용자 선택 → 없으면 `prefers-color-scheme`.
- 첫 화면 깜빡임(FOUC)을 막기 위해, 테마를 정하는 짧은 인라인 스크립트를 `index.html`의 `<head>`에 둡니다.
- 헤더의 토글 버튼으로 전환하며, 버튼에는 `aria-label`을 붙입니다.
- 다크 모드 배경은 순수 검정 대신 짙은 회색, 글자는 순수 흰색 대신 밝은 회색을 씁니다.

### 모바일 대응
- 모바일 우선(mobile-first)으로 작성하고, 넓은 화면 스타일은 `min-width` 미디어 쿼리로 추가합니다.
- `<meta name="viewport" content="width=device-width, initial-scale=1">` 필수
- 좌우 여백은 최소 `1rem`, 터치 대상은 최소 `44×44px`
- 이미지·표·코드 블록이 화면 밖으로 넘치지 않게 합니다. (`img { max-width: 100%; height: auto; }`, 표는 가로 스크롤 래퍼로 감싸기)
- 320px 폭에서도 가로 스크롤이 생기지 않아야 합니다.

## 코딩 규칙

- **JavaScript**: ES 모듈(`<script type="module">`), `const`/`let`, `async`/`await` 사용. 전역 변수를 만들지 않습니다.
- 사용자 콘텐츠를 DOM에 넣을 때 `innerHTML`은 `markdown.js`가 만든(이스케이프된) HTML에만 씁니다. 제목·태그 같은 메타데이터는 `textContent`로 넣습니다.
- **CSS**: 클래스 이름은 짧고 의미 있게 (`.post-list`, `.post-meta`, `.theme-toggle`). `!important`를 쓰지 않습니다.
- **HTML**: 시맨틱 태그(`header`, `main`, `article`, `nav`, `time`, `footer`) 사용, 이미지에 `alt` 필수.
- 들여쓰기 2칸, 문자열은 작은따옴표(JS), 파일 인코딩 UTF-8.
- 주석과 UI 문구는 한국어로 씁니다.

## 접근성

- 색 대비 WCAG AA 이상 (본문 4.5:1), 라이트/다크 모두 확인
- 키보드 포커스가 보이도록 `:focus-visible` 스타일 유지
- `prefers-reduced-motion`이면 전환 애니메이션 끄기
- 라우트가 바뀌면 `document.title`을 글 제목으로 갱신하고 페이지 맨 위로 스크롤

## 변경 후 확인할 것

테스트 프레임워크가 없으므로 브라우저에서 직접 확인합니다.

1. `python3 -m http.server 8000` 실행 후 글 목록과 글 상세가 모두 열리는지
2. 다크 모드 토글, 새로고침 후에도 선택이 유지되는지
3. 개발자 도구 모바일 뷰(375px, 320px)에서 레이아웃이 깨지지 않는지
4. 브라우저 콘솔에 오류가 없는지
