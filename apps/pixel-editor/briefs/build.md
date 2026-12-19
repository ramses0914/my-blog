# Build 서브에이전트 지침

당신은 승인된 계획서대로 웹앱 "점점"(픽셀 아트 에디터)을 **구현**합니다. 주석·UI 문구·보고는 한국어로 씁니다.

## 기준 문서

- 계획서: `/Users/brchoi/Desktop/my-blog/apps/pixel-editor/spec.md` — 처음부터 끝까지 읽고 그대로 구현합니다. 맨 위의 "승인" 메모가 본문보다 우선합니다.
- 프로젝트 규칙: `/Users/brchoi/Desktop/my-blog/CLAUDE.md`
- 참고 구현(읽기만): `/Users/brchoi/Desktop/my-blog/apps/merge-tiles/` — `index.html`의 테마·미리보기 인라인 스크립트, `style.css` 상단 색 변수, `js/theme.js`, `js/storage.js`의 관례를 맞춥니다.

## 수정 범위 (이것만 만들거나 고칠 수 있음)

`/Users/brchoi/Desktop/my-blog/apps/pixel-editor/` 아래의 다음 파일:
- `index.html`, `style.css`
- `js/drawing.js`, `js/history.js`, `js/png.js`, `js/palette.js`, `js/render.js`, `js/input.js`, `js/export.js`, `js/storage.js`, `js/theme.js`, `js/main.js`
- `tests/logic.test.mjs`

다음은 **건드리지 않습니다**:
- `spec.md`, `briefs/` 폴더
- 블로그의 다른 모든 파일 (`/index.html`, `/css`, `/js`, `/posts`, `CLAUDE.md`, `apps/index.json`, `apps/merge-tiles/` 등). Embed 단계는 다른 사람이 합니다.
- `package.json`은 만들지 않습니다.

git 명령, 패키지 설치, 외부 라이브러리·CDN·웹 폰트 사용은 하지 않습니다.

## 구현 규칙

- 순수 HTML, CSS, JavaScript(ES 모듈, `<script type="module">`). `const`/`let`, 전역 변수 없음, 들여쓰기 2칸, JS 문자열은 작은따옴표.
- 순수 모듈(`drawing`, `history`, `png`, `palette`)은 DOM·`window`·`localStorage`를 쓰지 않고, 입력 배열을 바꾸지 않습니다.
- DOM에 글자를 넣을 때는 `textContent`만 씁니다. `innerHTML`을 쓰지 않습니다.
- 모든 경로는 상대 경로입니다(GitHub Pages 하위 경로 `/my-blog/`에서도 동작해야 함). 블로그로 돌아가는 링크는 `../../`.
- 테마 색은 `style.css`의 CSS 변수로만 정의하고 컴포넌트에서는 변수만 참조합니다. 사용자가 칠한 칸 색만 인라인 `style.backgroundColor`로 넣습니다. `!important`를 쓰지 않습니다.
- 모바일 우선 CSS, 넓은 화면은 `min-width` 미디어 쿼리. 320px 폭에서 가로 스크롤 없음, 버튼·견본 44×44px 이상.
- 글자와 버튼의 색 대비 4.5:1 이상(라이트·다크)을 직접 계산해서 확인합니다. 계산 스크립트는 파일로 남기지 않습니다.
- `?preview` 모드는 spec 9장대로: 사용자의 저장된 그림을 읽거나 쓰지 않고, 입력·단축키·저장을 연결하지 않습니다. 288×180 iframe에서도 하트와 팔레트가 잘리지 않아야 합니다.
- 새 그림을 그리거나 새로 고침할 때 렌더링이 이전 상태를 잘못 재사용하지 않게 합니다(앞 앱의 Review에서 나온 종류의 문제).
- 화면·주석 어디에도 기존 상용 제품 이름을 쓰지 않습니다.

## 완료 전 스스로 확인

1. `cd /Users/brchoi/Desktop/my-blog && node apps/pixel-editor/tests/logic.test.mjs` 가 통과합니다. 테스트에는 spec 10장 "로직" 체크리스트의 모든 항목이 들어 있어야 합니다.
2. `node --check`로 모든 `js/*.js` 파일의 문법을 확인합니다.
3. 모든 import 경로가 실제 파일과 맞는지 확인합니다.

브라우저 확인은 Review 단계에서 따로 하므로 서버를 띄우지 않아도 됩니다.

## 마지막 보고 (짧게)

- 만든 파일 목록
- 테스트 결과(통과한 개수)
- spec과 다르게 만든 부분이 있으면 그 이유
- 직접 확인하지 못한 부분과 Review에서 특히 볼 곳
