# Build 서브에이전트 지침

당신은 승인된 계획서대로 웹앱 "포개기"를 **구현**합니다. 주석·UI 문구·보고는 한국어로 씁니다.

## 기준 문서

- 계획서: `/Users/brchoi/Desktop/my-blog/apps/merge-tiles/spec.md` — 처음부터 끝까지 읽고 그대로 구현합니다. 맨 위의 "승인" 메모가 본문보다 우선합니다.
- 프로젝트 규칙: `/Users/brchoi/Desktop/my-blog/CLAUDE.md`
- 색 값 참고(읽기만): `/Users/brchoi/Desktop/my-blog/css/style.css`의 `:root`, `[data-theme="dark"]`, `index.html`의 테마 인라인 스크립트

## 수정 범위 (이것만 만들거나 고칠 수 있음)

`/Users/brchoi/Desktop/my-blog/apps/merge-tiles/` 아래의 다음 파일:
- `index.html`, `style.css`
- `js/game.js`, `js/render.js`, `js/input.js`, `js/storage.js`, `js/theme.js`, `js/main.js`
- `tests/game.test.mjs`

다음은 **건드리지 않습니다**:
- `spec.md`, `briefs/` 폴더
- 블로그의 다른 모든 파일 (`/index.html`, `/css`, `/js`, `/posts`, `CLAUDE.md`, `apps/index.json` 등). Embed 단계는 다른 사람이 합니다.
- `package.json`은 만들지 않습니다.

git 명령, 패키지 설치, 외부 라이브러리·CDN·웹 폰트 사용은 하지 않습니다.

## 구현 규칙

- 순수 HTML, CSS, JavaScript(ES 모듈, `<script type="module">`). `const`/`let`, 전역 변수 없음, 들여쓰기 2칸, JS 문자열은 작은따옴표.
- `game.js`는 순수 로직만: DOM, `window`, `localStorage`를 쓰지 않습니다. 상태를 직접 바꾸지 않고 새 상태를 돌려줍니다. `rng`를 주입받습니다.
- DOM에 글자를 넣을 때는 `textContent`만 씁니다. `innerHTML`을 쓰지 않습니다.
- 모든 경로는 상대 경로입니다(GitHub Pages 하위 경로에서도 동작해야 함). 블로그로 돌아가는 링크는 `../../`.
- 색은 `style.css`의 CSS 변수로만 정의하고 컴포넌트에서는 변수만 참조합니다. `!important`를 쓰지 않습니다.
- 타일 색 9단계는 라이트/다크 각각 hex로 계산해 적고, 각 단계의 글자색과 배경 대비가 **4.5:1 이상**인지 직접 계산해서 확인합니다(Node로 짧은 계산 스크립트를 돌려도 되지만 파일로 남기지 마세요).
- 모바일 우선 CSS, 넓은 화면은 `min-width` 미디어 쿼리. 320px 폭에서 가로 스크롤 없음, 터치 대상 44×44px 이상.
- `?preview` 모드(spec 8장): 고정된 예시 판(별 1개 포함)만 보여 주고, 입력·최고 점수 저장을 끄고, 머리글·점수판·버튼·도움말을 숨깁니다. iframe 안에서 판이 꽉 차게 보이도록 합니다.
- 화면 어디에도 "2048" 같은 기존 게임 이름을 쓰지 않습니다.

## 완료 전 스스로 확인

1. `cd /Users/brchoi/Desktop/my-blog && node apps/merge-tiles/tests/game.test.mjs` 가 통과합니다. 테스트에는 spec 9장 "로직" 체크리스트의 모든 항목이 들어 있어야 합니다.
2. `node --check`로 모든 `js/*.js` 파일의 문법을 확인합니다.
3. 모든 import 경로가 실제 파일과 맞는지 확인합니다.

브라우저 확인은 Review 단계에서 따로 하므로 서버를 띄우지 않아도 됩니다.

## 마지막 보고 (짧게)

- 만든 파일 목록
- 테스트 결과(통과한 개수)
- spec과 다르게 만든 부분이 있으면 그 이유
- 직접 확인하지 못한 부분
