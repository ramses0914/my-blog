# 점점: 계획서 (spec)

> 사용자 요청: "픽셀 아트 에디터를 만들어 줘. 16x16 격자에 도트를 찍어서 그림을 그리고, 완성하면 PNG로 저장할 수 있게 해줘. 팔레트도 넣어줘."
> 이 문서는 Plan 단계 결과물입니다. 사용자 승인 후 Build 단계에서 구현합니다.
> 기준 문서: 디스크의 `/CLAUDE.md`(작업 사이클·웹앱 규칙), 먼저 만든 `apps/merge-tiles/`의 관례(파일 구조, 블로그 테마 따르기, `?preview`, 로직/화면 분리, Node 테스트).
> 외부 라이브러리·CDN은 쓰지 않습니다. `package.json`도 두지 않습니다(설치된 Node v26이 ES 모듈을 자동 인식).

> **승인 (2026-12-19)**: 이 계획대로 승인. 앱 이름 "점점", 전체 지우기는 확인 창 없이(되돌리기로 복구), 카드는 포개기 다음, 미리보기는 하트.
> **Build·Review 후 결정**: 넓은 화면 팔레트는 6열(견본 44px 유지), 팔레트·현재 색 견본도 인라인 색 허용. `직접 고르기`로 색을 바꿀 때도 팔레트와 같이 지우개·스포이드일 때만 연필로 바꾸고 채우기는 유지(2장 표의 "연필로 전환"보다 우선).

## 1. 이름과 한 줄 소개

- **이름**: 점점 (폴더 이름은 `apps/pixel-editor/` 그대로)
- **한 줄 소개**: 16×16 칸에 점을 하나씩 찍어 점점 그림이 되는 도트 그림판. 투명 배경 PNG로 저장합니다.
- `document.title`: "점점 | my-blog"

## 2. 기능

### 이번에 만드는 것

| 도구·기능 | 동작 |
|---|---|
| **연필** (기본 도구) | 칸을 누르면 현재 색으로 칠함. 누른 채 끌면 이어서 칠함. 빠르게 끌어 건너뛴 칸은 직선으로 메움(`paintLine`) |
| **지우개** | 연필과 같지만 칸을 투명(`null`)으로 되돌림 |
| **채우기** | 누른 칸과 **같은 값**(같은 색 또는 똑같이 투명)으로 상하좌우 연결된 영역을 현재 색으로 칠함. 이미 같은 색이면 아무 일도 없음(기록도 안 남김) |
| **스포이드** | 누른 칸의 색을 현재 색으로 삼고 **연필로 돌아감**. 투명 칸을 집으면 **지우개로 바뀜**. 기록은 남기지 않음 |
| **팔레트** | 기본 16색 버튼(4장). 누르면 현재 색이 되고, 지우개·스포이드 상태였다면 연필로 바뀜 |
| **직접 고르기** | `<input type="color">`. 고르는 동안(`input` 이벤트) 현재 색이 바뀌고 연필로 전환. 이 입력의 값은 항상 현재 색과 맞춤(스포이드·팔레트로 바꿔도 동기화) |
| **되돌리기 / 다시 하기** | 한 번의 "획"(누르기~떼기), 채우기 한 번, 전체 지우기 한 번, 키보드 칠하기 한 번이 각각 기록 1개. 최대 100개. 새로 그리면 다시 하기 기록은 사라짐. 할 것이 없으면 버튼은 `aria-disabled="true"`(포커스는 유지) |
| **전체 지우기** | 모든 칸을 투명으로. 확인 창 없이 바로 실행하되 되돌리기로 복구 가능하고, "전체 지웠습니다. 되돌리기로 복구할 수 있습니다." 알림 |
| **PNG 저장** | 배율을 고르고 저장(5장) |
| **자동 저장** | 그림과 현재 색을 `localStorage`에 저장, 다시 열면 이어서 그림(되돌리기 기록은 저장하지 않음) |

- 마우스는 왼쪽 버튼만 칠함. 터치는 첫 손가락(`isPrimary`)만 받고, 두 번째 손가락은 무시.
- 끄는 중 격자 밖으로 나가면 그 구간은 칠하지 않고, 다시 들어오면 그 칸부터 새로 잇습니다.
- 획 도중 `pointercancel`·`lostpointercapture`가 오면 획을 그대로 끝냄(이미 칠한 칸은 남기고 기록 1개).

### 단축키

| 키 | 동작 | 적용 범위 |
|---|---|---|
| 방향키 | 격자 커서 1칸 이동(가장자리에서 멈춤, 반대편으로 넘어가지 않음) | 격자에 포커스가 있을 때 |
| Space / Enter | 커서 칸에 현재 도구 적용 | 격자에 포커스가 있을 때 |
| B / E / G / I | 연필 / 지우개 / 채우기 / 스포이드 | 문서 전체 |
| Ctrl/Cmd + Z | 되돌리기 | 문서 전체 |
| Ctrl/Cmd + Shift + Z, Ctrl + Y | 다시 하기 | 문서 전체 |

- 글자 키는 `event.code`(`KeyB` 등)로 판별해 한글 입력 상태에서도 동작. Ctrl·Alt·Meta가 함께 눌렸으면 도구 단축키는 무시.
- 포커스가 `input`·`select` 안에 있으면 단축키를 처리하지 않음.
- 격자에서 방향키·Space는 `preventDefault()`로 페이지 스크롤을 막음.

## 3. 화면 구성

위에서 아래로(모바일 기본, 한 열):

1. **머리글**: "점점", 오른쪽에 "← 블로그로"(`../../`)
2. **도구 줄**: `연필` `지우개` `채우기` `스포이드` (4칸 한 줄, 글자 버튼)
3. **편집 줄**: `되돌리기` `다시 하기` `전체 지우기`
4. **격자**: 정사각형 16×16. 그리는 손이 팔레트를 가리지 않게 도구는 위, 색은 아래에 둠
5. **색**: 현재 색 견본 + 이름 + hex(예: "빨강 #E5383B"), 그 옆 `직접 고르기`, 아래에 팔레트 16색
6. **저장**: `크기` 선택(`<select>`) + `PNG로 저장` 버튼(유일한 강조 버튼)
7. **도움말**: 단축키 요약 두세 줄 (`id="help-board"`, 격자의 `aria-describedby`)

배치
- **모바일(기본)**: 좌우 여백 1rem. 격자는 내용 폭 100%. 320px 폭이면 격자 288px, 칸 사이 선 1px을 빼고 칸 약 17px. 375px이면 칸 약 20px. 버튼 줄은 `grid-template-columns: repeat(auto-fit, minmax(…, 1fr))`로 좁으면 줄바꿈 허용.
- **팔레트**: `repeat(auto-fill, minmax(44px, 1fr))`. 320px에서 6열 3줄, 넓은 화면에서 8열 2줄.
- **넓은 화면(`min-width: 768px`)**: 전체 최대 폭 약 54rem 가운데 정렬, 2열 그리드. 왼쪽 격자 한 변 `min(32rem, 100svh - 4rem)`(최소 18rem), 오른쪽 열에 도구·편집·색·저장·도움말.

## 4. 디자인

블로그와 같은 색 변수 이름·값(`--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--border`, `--on-accent`)을 앱 `style.css`에 **따로** 정의합니다(`apps/merge-tiles/style.css` 상단과 같은 값, import하지 않음). 강조색은 `--accent`(파랑) 하나뿐이고, "PNG로 저장"과 선택된 도구에만 씁니다.

추가 변수(라이트 / 다크 각각 정의, 컴포넌트는 변수만 참조)
- `--check-a`, `--check-b`: 체크무늬 두 색. 라이트 `#ffffff` / `#d8dce1`, 다크 `#24282d` / `#33383f` (값은 Build가 화면에서 보고 미세 조정 가능, 두 색이 서로 구분되고 `--bg`와도 구분될 것)
- `--grid-line`: 칸 사이 선. 라이트 `#c9ced4`, 다크 `#3a4048`
- 사용자가 칠한 칸의 색은 테마 색이 아니라 **그림 데이터**이므로 칸 요소의 인라인 스타일(`style.backgroundColor`)로 넣습니다. CSS 파일에는 색 값을 직접 쓰지 않습니다.

### 격자와 체크무늬
- 격자 = CSS 그리드 `repeat(16, 1fr)` × 16줄, `gap: 1px`, 바탕 `--grid-line`(이 바탕이 칸 사이 선이 됨), `aspect-ratio: 1`. 칸은 `<div>` 256개(`aria-hidden="true"`).
- 투명 칸(`.is-empty`)은 한 칸에 **2×2 체크**: `conic-gradient(var(--check-b) 25%, var(--check-a) 0 50%, var(--check-b) 0 75%, var(--check-a) 0) 0 0 / 50% 50%`. 칸마다 무늬가 있어 회색으로 칠한 칸과도 모양으로 구분됩니다.
- **커서**(키보드 위치): 커서 칸에 안쪽 `--bg` 2px + 바깥 `--accent` 2px 이중 테두리(어떤 색 위에서도 보임). 격자가 `:focus-visible`일 때만 보임. 포인터로 누른 칸으로 커서 위치도 옮겨, 키보드로 이어서 작업 가능.

### 기본 팔레트 (16색, 이 순서)

| # | 이름 | hex | # | 이름 | hex |
|---|---|---|---|---|---|
| 1 | 검정 | `#1b1b1f` | 9 | 초록 | `#2e7d32` |
| 2 | 진한 회색 | `#5c6370` | 10 | 청록 | `#14b8a6` |
| 3 | 연한 회색 | `#b8bec6` | 11 | 하늘 | `#60a5fa` |
| 4 | 흰색 | `#ffffff` | 12 | 파랑 | `#2458c6` |
| 5 | 빨강 | `#e5383b` | 13 | 보라 | `#8e44ad` |
| 6 | 주황 | `#f77f00` | 14 | 분홍 | `#f472b6` |
| 7 | 노랑 | `#fcd34d` | 15 | 갈색 | `#8d5524` |
| 8 | 연두 | `#8bc34a` | 16 | 살구 | `#f5c6a0` |

- 처음 상태: 현재 색 **검정**, 도구 **연필**, 배율 **16×**.
- 팔레트에 없는 색의 이름은 "직접 고른 색".

### 선택 상태 표시 (색만으로 구분하지 않음)
- **팔레트 견본**: 44×44px, 모서리 6px, 항상 `--border` 1px 테두리(흰색·검정 견본이 배경에 묻히지 않게). 선택된 견본은 `aria-pressed="true"` + 이중 고리(`box-shadow: 0 0 0 2px var(--bg), 0 0 0 4px var(--text)`). 현재 색이 팔레트에 없으면 아무 견본도 선택되지 않고 `직접 고르기`에 같은 고리.
- **도구 버튼**: `aria-pressed="true"`이면 `--accent` 바탕 + `--on-accent` 글자(라이트·다크 모두 4.5:1 이상).
- **포커스**: 모든 버튼·견본에 `:focus-visible { outline: 2px solid var(--accent) }`. 견본은 선택 고리 바깥으로 `outline-offset: 6px`을 줘 두 표시가 겹치지 않게.
- 애니메이션은 버튼 색 전환 정도(약 120ms)만. `prefers-reduced-motion: reduce`면 끔.

## 5. PNG 저장 방식

- **배율**: `1×`(16px), `8×`(128px), `16×`(256px, 기본), `32×`(512px). 선택지 글자는 "16× · 256px"처럼 결과 크기를 함께 표시.
- **최근접 확대를 직접 만듦**: `png.js`의 `toRGBA(pixels, scale)`가 칸 하나를 `scale×scale` 픽셀 블록으로 채운 RGBA 배열을 만듭니다. 캔버스에서 확대(drawImage)를 하지 않으므로 브라우저 보간 설정과 상관없이 절대 흐려지지 않고, Node에서 결과를 그대로 검사할 수 있습니다.
- **투명도**: 투명 칸은 `[0, 0, 0, 0]`, 칠한 칸은 알파 255. 배경을 채우지 않으므로 투명 배경이 그대로 유지됩니다.
- **브라우저 API** (`export.js`): `new ImageData(data, w, h)` → 새 `<canvas>`(크기 = 16×배율)에 `putImageData` → `canvas.toBlob(cb, 'image/png')` → `URL.createObjectURL(blob)` → 임시 `<a download="파일이름">` 클릭 → `URL.revokeObjectURL`. 실패하면 "저장하지 못했습니다" 알림.
- **파일 이름**: `pixel-art-YYYYMMDD-HHMMSS-<크기>px.png` (로컬 시각, 두 자리 맞춤). 예: `pixel-art-20261219-153012-256px.png`. 한글·공백 없이 ASCII만 써서 어느 OS에서도 안전하게.
- 빈 그림도 저장은 허용(투명 PNG). 저장 후 "pixel-art-…png 파일을 저장했습니다" 알림.

## 6. 파일 구조

```
apps/pixel-editor/
├── index.html          # 진입점. <head>에 테마·미리보기 결정 인라인 스크립트(merge-tiles와 같은 방식)
├── style.css           # 앱 전용 스타일과 색 변수(라이트/다크), 미리보기 모드 스타일
├── js/
│   ├── drawing.js      # 순수: 16×16 그림 데이터, 칠하기·선·채우기, 좌표 계산, 저장 형식 검사
│   ├── history.js      # 순수: 되돌리기·다시 하기 기록
│   ├── png.js          # 순수: PNG용 RGBA 픽셀 데이터, 파일 이름, hex → RGB
│   ├── palette.js      # 순수: 기본 팔레트 데이터, 색 이름 찾기
│   ├── render.js       # 화면: 격자 칸·커서·도구·팔레트·현재 색 그리기, aria-live 알림
│   ├── input.js        # 화면: Pointer Events, 격자 키보드, 전역 단축키
│   ├── export.js       # 화면: canvas.toBlob으로 PNG 만들어 내려받기
│   ├── storage.js      # localStorage 읽기/쓰기 (try/catch)
│   ├── theme.js        # 블로그 테마 따르기와 변경 감지 (merge-tiles와 같은 내용)
│   └── main.js         # 진입점: 상태 보관, 입력 → 로직 → 그리기·저장 연결, 미리보기 모드
├── tests/
│   └── logic.test.mjs  # node:assert만 사용 (node apps/pixel-editor/tests/logic.test.mjs)
├── spec.md             # 이 문서
└── review.md           # Review 단계에서 작성
```

순수 모듈 4개(`drawing`, `history`, `png`, `palette`)는 DOM·`window`·`localStorage`를 쓰지 않고 서로만 import합니다.

## 7. 모듈별 주요 함수와 데이터 모양

### 데이터 모양
- **그림** `pixels`: 길이 256 배열, 행 우선(`index = y * 16 + x`). 값은 `null`(투명) 또는 소문자 `'#rrggbb'` 문자열. 함수는 배열을 바꾸지 않고 **새 배열**을 돌려주며, 바뀐 것이 없으면 **같은 배열**을 돌려줌.
- **기록** `history`: `{ past: pixels[], future: pixels[], limit: 100 }`
- **앱 상태**(main.js 안): `{ pixels, history, tool: 'pen'|'eraser'|'fill'|'picker', color: '#rrggbb', cursor: { x, y }, scale: 16 }`
- **자동 저장** 키 `pixel-editor:drawing`, 값 `{"v":1,"size":16,"pixels":[...],"color":"#1b1b1f"}`

### `drawing.js`
| 함수 | 하는 일 |
|---|---|
| `SIZE` | 16 |
| `createPixels()` | 모두 `null`인 새 그림 |
| `inBounds(x, y)` / `getPixel(pixels, x, y)` | 범위 확인 / 칸 값 읽기(범위 밖은 `undefined`) |
| `paint(pixels, x, y, color)` | 한 칸 칠하기(`color`가 `null`이면 지우기). 범위 밖·같은 값이면 같은 배열 |
| `paintLine(pixels, x0, y0, x1, y1, color)` | 두 칸 사이를 직선(브레젠험)으로 빈틈없이 칠함 |
| `floodFill(pixels, x, y, color)` | 같은 값으로 상하좌우 연결된 영역 칠하기(반복문+스택, 재귀 없음) |
| `samePixels(a, b)` / `isEmpty(pixels)` | 두 그림 비교 / 모두 투명인지 |
| `cellAt(rect, clientX, clientY)` | 격자 영역 `{left, top, width, height}`와 좌표 → `{x, y}`, 밖이면 `null`(오른쪽·아래 끝은 15로) |
| `serialize(pixels, color)` / `parseSaved(text)` | 저장 문자열 만들기 / 읽고 검사(JSON 오류, 길이, hex 형식, `v` 불일치면 `null`) |

### `history.js`
| 함수 | 하는 일 |
|---|---|
| `createHistory(limit = 100)` | 빈 기록 |
| `record(history, before)` | 바뀌기 **전** 그림을 `past`에 넣고 `future` 비움, `limit` 넘으면 오래된 것부터 버림 |
| `undo(history, current)` / `redo(history, current)` | `{ history, pixels }` 반환, 할 것이 없으면 `null` |
| `canUndo(history)` / `canRedo(history)` | 버튼 상태용 |

### `png.js` / `palette.js`
| 함수 | 하는 일 |
|---|---|
| `SCALES` / `DEFAULT_SCALE` | `[1, 8, 16, 32]` / `16` |
| `hexToRgb(hex)` | `'#e5383b'` → `[229, 56, 59]` |
| `toRGBA(pixels, scale)` | `{ width, height, data: Uint8ClampedArray }`, 최근접 확대·투명 유지 |
| `makeFileName(date, scale)` | `pixel-art-20261219-153012-256px.png` |
| `PALETTE` | `[{ name: '검정', hex: '#1b1b1f' }, …]` 16개 |
| `normalizeHex(value)` | `'#E5383B'`·`'#e5383b'` → `'#e5383b'`, 형식이 틀리면 `null` |
| `colorName(hex)` | 팔레트 이름, 없으면 `'직접 고른 색'` |

### `render.js` / `input.js` / `export.js`
| 함수 | 하는 일 |
|---|---|
| `createRenderer(elements)` | 칸 256개와 팔레트 버튼을 만들고 아래 함수를 묶어 돌려줌 |
| `drawPixels(pixels, prev)` | 바뀐 칸만 배경색·`.is-empty` 갱신(`prev`가 없으면 전체) |
| `drawCursor({x, y})` | 커서 칸 표시 이동 |
| `renderTool(tool)` / `renderColor(color)` / `renderHistory(canUndo, canRedo)` | `aria-pressed`, 현재 색 견본·이름·hex(`textContent`), 색 입력 값, `aria-disabled` 갱신 |
| `announce(message)` | `aria-live="polite"` 영역에 문장 넣기 |
| `bindPointer(board, { onStart, onMove, onEnd })` | `pointerdown`에서 `setPointerCapture`, `cellAt`으로 칸 계산해 콜백. `contextmenu` 막음 |
| `bindBoardKeys(board, { onMove, onApply })` | 방향키 → `(dx, dy)`, Space/Enter → 적용 |
| `bindShortcuts(target, handlers)` | B/E/G/I, 되돌리기·다시 하기. 입력 칸에서는 무시 |
| `downloadPng(pixels, scale, date = new Date())` | 5장의 흐름으로 저장, `Promise<boolean>` |

### `storage.js` / `theme.js` / `main.js`
| 함수 | 하는 일 |
|---|---|
| `loadDrawing()` / `saveDrawing(pixels, color)` | `parseSaved`/`serialize` 사용, 실패해도 앱은 계속 |
| `applyTheme()` / `watchTheme()` | merge-tiles와 동일: `localStorage.theme` → `prefers-color-scheme`, `storage`·시스템 변경 감지 |
| `init()` | 요소 찾기, 미리보기 판별, 저장된 그림 불러오기, 입력 연결 |
| `startStroke(cell)` / `continueStroke(cell)` / `endStroke()` | 획 시작 그림을 기억 → 칠하기 → 떼면 바뀐 경우에만 `record` 후 자동 저장 |
| `applyAt(cell)` | 도구별 한 번 적용(키보드 Space/Enter, 채우기, 스포이드) |
| `setTool(tool)` / `setColor(hex)` | 상태 갱신, 화면 반영, 알림("지우개", "빨강 #E5383B") |
| `undoAction()` / `redoAction()` / `clearAll()` / `savePng()` | 각 버튼·단축키 동작 |

## 8. 접근성·모바일 대응

- **테마**: `<head>` 인라인 스크립트로 첫 화면 깜빡임 방지, 블로그나 다른 탭에서 바꾸면 `storage` 이벤트로 즉시 반영. 앱 안에 테마 토글은 없음.
- **격자 위젯**: `<div class="board" role="application" aria-label="그림판, 16×16 칸" aria-describedby="help-board" tabindex="0">`. 방향키로 커서가 움직이면 알림 "5행 3열, 빨강"(투명이면 "빈 칸"). 칠하면 "칠함", 채우면 "칸 12개를 채웠습니다".
- **버튼**: 도구·편집·팔레트·저장은 모두 `<button type="button">`, Tab으로 이동. 팔레트는 `role="group" aria-label="팔레트"`, 각 견본 `aria-label="빨강"`. 도구 묶음도 `role="group" aria-label="도구"`.
- **색 입력·배율 선택**은 `<label>`로 이름을 붙임.
- **색 대비**: 본문·버튼 글자 4.5:1 이상(라이트/다크). 체크무늬·격자선은 장식이라 글자 대비 기준 대상은 아니지만 두 테마에서 눈으로 구분되는지 확인.
- **움직임 줄이기**: `prefers-reduced-motion: reduce`에서 전환 0.
- **모바일**
  - `<meta name="viewport" content="width=device-width, initial-scale=1">`
  - 격자에만 `touch-action: none`, `user-select: none`, `-webkit-touch-callout: none`. 격자 밖에서는 페이지가 정상 스크롤.
  - 버튼·견본·색 입력·선택 상자는 최소 44×44px. 격자 칸(320px에서 약 17px)은 끌어서 칠하는 영역이라 예외로 두고, 대신 되돌리기와 키보드 조작으로 보완합니다.
  - 320px 폭에서 가로 스크롤 없음.

## 9. Embed 계획

블로그의 카드 구조(`apps/index.json` → `js/app.js`의 `loadApps()`·`renderApps()` → `css/style.css`의 `.app-card`, 16:10 iframe)가 이미 있으므로 **`apps/index.json` 배열 끝에 한 항목만 추가**합니다. `href`는 `APP_HREF`(`/^apps\/[a-z0-9-]+\/$/`) 검사를 통과하고, 미리보기 주소 `apps/pixel-editor/?preview`도 기존 코드가 만들어 줍니다. **블로그 코드는 고칠 필요가 없습니다.** (카드 순서는 배열 순서 = 만든 순서)

```json
{
  "slug": "pixel-editor",
  "title": "점점",
  "description": "16×16 칸에 점을 찍어 그리는 도트 그림판. 팔레트·채우기·되돌리기를 쓰고 투명 배경 PNG로 저장합니다.",
  "href": "apps/pixel-editor/"
}
```

### `?preview` 모드
- 인라인 스크립트가 `data-preview`를 붙이고, `main.js`는 고정 예시 그림을 그린 뒤 `document.body.inert = true`, 격자 `tabindex` 제거 후 바로 끝냄. 입력·단축키 연결, 자동 저장 읽기/쓰기, PNG 저장 모두 하지 않음(사용자의 저장된 그림을 카드에 보여 주지 않음).
- 배치(16:10 안): 머리글·도구·편집·저장·도움말·현재 색 숨김. **격자(왼쪽) + 팔레트 4×4(오른쪽)**를 가로로 가운데 정렬해 "그림판"임이 한눈에 보이게. 격자 한 변 `min(100vh - 1rem, 60vw)`, 견본 한 변은 대략 `min((100vh - 1rem) / 4, (40vw - 1.5rem) / 4) - 간격`(미리보기 견본은 조작하지 않으므로 44px 규칙 예외). 카드 폭 288px(iframe 288×180)에서도 잘리지 않을 것.
- 예시 그림: 하트 (`.` 투명, `K` 검정, `R` 빨강, `W` 흰색). 투명 칸의 체크무늬가 함께 보여 투명 배경 지원도 드러남.

```
................
................
..KKKK....KKKK..
.KRRRRK..KRRRRK.
KRWWRRRKKRRRRRRK
KRWRRRRRRRRRRRRK
KRRRRRRRRRRRRRRK
KRRRRRRRRRRRRRRK
.KRRRRRRRRRRRRK.
..KRRRRRRRRRRK..
...KRRRRRRRRK...
....KRRRRRRK....
.....KRRRRK.....
......KRRK......
.......KK.......
................
```

## 10. Review 체크리스트

**로직 (Node)**
- [ ] `node apps/pixel-editor/tests/logic.test.mjs` 통과
- [ ] `paint`: 범위 밖·같은 값이면 같은 배열, 원래 배열은 바뀌지 않음
- [ ] `paintLine`: (0,0)→(15,15), (0,0)→(15,3) 등에서 빈틈 없이 이어짐, 시작=끝이면 한 칸
- [ ] `floodFill`: 다른 색 테두리 안만 채움, 대각선으로는 번지지 않음, 투명 영역 채우기, 같은 색이면 같은 배열
- [ ] `history`: 기록·되돌리기·다시 하기, 새 기록 시 `future` 비움, 101번째 기록 시 가장 오래된 것 버림
- [ ] `toRGBA`: 배율별 크기(16·128·256·512), 칸 블록 경계 픽셀 값 정확, 투명 칸 알파 0
- [ ] `makeFileName`: 한 자리 월·일·시 두 자리로, 배율별 px 표기
- [ ] `parseSaved`: 깨진 JSON, 길이 255, `'red'` 같은 잘못된 값 → `null`
- [ ] `cellAt`: 왼쪽 위 끝 (0,0), 오른쪽 아래 끝 (15,15), 영역 밖 `null`

**브라우저**
- [ ] 마우스·터치(모바일 뷰)로 누르기·끌기 칠하기, 빠르게 끌어도 빈틈 없음, 그리는 중 페이지 스크롤 없음, 격자 밖에선 스크롤 정상
- [ ] 도구 4개, 팔레트, 직접 고르기, 스포이드 → 연필 복귀(투명 칸은 지우개), 전체 지우기 → 되돌리기 복구
- [ ] Ctrl/Cmd+Z, Shift+Z, Ctrl+Y, B/E/G/I(한글 입력 상태 포함), 색 입력 안에서는 단축키 무시
- [ ] 키보드만으로: Tab으로 격자 → 방향키 이동, Space/Enter 칠하기, 커서가 보이고 위치 알림이 나옴
- [ ] PNG 1×·8×·16×·32× 저장: 크기 정확, 확대해도 흐리지 않음, 투명 배경 유지, 파일 이름 규칙
- [ ] 새로고침 후 그림·현재 색 유지, `localStorage`를 막아도 앱 동작
- [ ] 375px·320px에서 격자가 화면 안, 가로 스크롤 없음, 버튼·견본 44px 이상
- [ ] 라이트/다크에서 체크무늬·격자선 구분, 흰색·검정 견본 테두리 보임, 글자 대비 4.5:1 이상, 블로그 테마 따라감
- [ ] 콘솔 오류 없음, 외부 요청 없음, 기존 상용 제품 이름이 화면·코드 주석 어디에도 없음

**Embed 후**
- [ ] 글 목록에 카드 2개("웹앱 2"), 기존 포개기 카드 그대로
- [ ] 미리보기: 하트+팔레트가 16:10 안에 잘리지 않음(좁은 카드 포함), 테마 따라감, 포커스·터치·단축키를 가로채지 않음
- [ ] 미리보기가 사용자의 저장된 그림을 읽거나 덮어쓰지 않음

## 11. 범위 밖 (이번에 만들지 않음)

- 격자선 켜기/끄기(항상 표시), 최근 쓴 색
- 16×16 외의 격자 크기, 여러 장(프레임)·애니메이션, 레이어
- 사각형·원·직선 도구, 선택·이동·복사, 좌우 반전·회전
- 반투명 색(알파값 고르기), 팔레트 편집·저장
- PNG 불러오기(이미지 → 격자), 다른 형식(GIF·SVG) 내보내기, 공유 링크
- 확대·축소(핀치 줌), Shift+방향키로 이동하며 칠하기
- 되돌리기 기록의 새로고침 후 유지, 여러 그림 저장 목록
- 앱 안의 별도 테마 토글
