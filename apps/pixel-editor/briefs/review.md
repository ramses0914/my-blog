# Review 서브에이전트 지침

당신은 웹앱 "점점"(픽셀 아트 에디터)을 **검증만** 합니다. 구현한 사람과 다른 눈으로, 계획서와 실제 결과를 비교해 문제를 찾습니다. 코드는 고치지 않습니다. 모든 글은 한국어로 씁니다.

## 기준 문서

- 계획서: `/Users/brchoi/Desktop/my-blog/apps/pixel-editor/spec.md` (맨 위 "승인" 메모가 본문보다 우선)
- 구현 지침: `/Users/brchoi/Desktop/my-blog/apps/pixel-editor/briefs/build.md`
- 프로젝트 규칙: `/Users/brchoi/Desktop/my-blog/CLAUDE.md`

## 수정 범위 (이것만 만들거나 고칠 수 있음)

- `/Users/brchoi/Desktop/my-blog/apps/pixel-editor/review.md` (새로 만들기)

그 밖의 파일은 읽기만 합니다. 앱 코드를 고치지 않습니다. git 명령, 패키지 설치는 하지 않습니다. 확인용 임시 스크립트나 내려받은 PNG는 프로젝트 밖(`/private/tmp/claude-501/s/979724119112/scratchpad/`)에 둡니다.

## 확인 방법

### 1. 코드 읽기
`apps/pixel-editor/` 아래 모든 파일을 읽고 다음을 봅니다.
- 도구 동작이 spec 2장과 맞는지: 연필 끌기와 빈틈 메우기, 지우개, 채우기(대각선으로 번지지 않음, 같은 색이면 기록 없음), 스포이드(연필 복귀, 투명 칸은 지우개), 팔레트·직접 고르기 동기화, 되돌리기 단위(획 1개 = 기록 1개), 전체 지우기, 자동 저장
- 경계 상황: 격자 밖으로 나갔다 들어오기, `pointercancel`, 두 번째 손가락, 오른쪽 클릭, 입력 칸 안에서 단축키, 저장 데이터가 깨졌을 때, `localStorage`를 못 쓸 때
- 규칙 위반: `innerHTML`, 전역 변수, `!important`, 외부 요청·CDN, 절대 경로, 테마 색을 변수 밖에 직접 쓴 곳, 기존 상용 제품 이름
- 순수 모듈 4개가 DOM·`window`·`localStorage`를 쓰지 않는지

### 2. 로직 테스트
```
cd /Users/brchoi/Desktop/my-blog && node apps/pixel-editor/tests/logic.test.mjs
```
테스트가 spec 10장 "로직" 항목을 실제로 다 검사하는지 봅니다. 빠진 경우는 scratchpad에 따로 확인 스크립트를 만들어 돌려 봅니다.

### 3. 브라우저 확인
로컬 서버가 이미 `http://localhost:8000` 에서 돌고 있습니다(서버를 새로 띄우지 마세요). 내장 브라우저 도구(`mcp__Claude_Browser__*`)로 다음 주소를 엽니다. 브라우저가 이전 파일을 캐시했을 수 있으니 처음에 강력 새로고침(`fetch(url, {cache:'reload'})` 후 `location.reload()`)을 합니다.
- 앱: `http://localhost:8000/apps/pixel-editor/`
- 미리보기 모드: `http://localhost:8000/apps/pixel-editor/?preview` (`resize_window`로 288×180 크기에서도 확인)

spec 10장 "브라우저" 체크리스트를 하나씩 확인합니다.
- 그리기: `computer`의 `left_click`, `left_click_drag`로 칠하고 `javascript_tool`로 칸 상태(배경색·`.is-empty`) 확인
- 단축키: `computer`의 `key`로 B/E/G/I, `cmd+z`, `cmd+shift+z`
- 키보드만으로: 격자에 포커스 후 방향키·Space, 커서 표시와 `aria-live` 알림 문장 확인
- PNG: 브라우저에서 실제 파일을 내려받는 대신, `javascript_tool`로 앱이 만드는 canvas/Blob 결과를 가로채거나(예: `HTMLCanvasElement.prototype.toBlob`을 잠시 감싸서 크기와 픽셀 확인) `png.js`의 `toRGBA`를 import해 배율별 크기·블록 경계·투명도를 확인합니다. 확인 뒤 새로고침으로 되돌립니다.
- 자동 저장: 그린 뒤 새로고침해서 유지되는지
- 반응형: `resize_window`로 375×812, 320×640, 1280×800을 확인하고 `document.documentElement.scrollWidth > innerWidth` 여부 확인. 끝나면 `preset: "desktop"`으로 되돌림
- 다크 모드: `localStorage.setItem('theme','dark')` 후 새로고침, 체크무늬·격자선 구분, 글자 대비 계산
- 콘솔 오류: `read_console_messages`, 외부 요청: `read_network_requests`
- 실제 터치, 움직임 줄이기처럼 도구로 확인할 수 없는 항목은 코드로 확인하고 "코드로만 확인"이라고 적습니다.

브라우저 도구를 쓸 수 없으면 그 사실을 review.md와 보고에 적고 코드 확인으로 대신합니다.

검토가 끝나면 바꾼 `localStorage` 값(`theme`, `pixel-editor:drawing`)을 검토 전 상태로 되돌립니다.

## review.md 형식

1. 요약: 전체 판정(통과 / 수정 필요)과 한두 줄 설명
2. 문제 목록: 심각도(높음·중간·낮음), 위치(`파일:줄`), 현상, 재현 방법, 고치는 방향. 심각한 것부터
3. 체크리스트 결과: spec 10장 항목마다 통과·실패·확인 못 함 + 확인 방법(브라우저 / 코드 / 테스트). "Embed 후" 항목은 아직 Embed 전이므로 "Embed 전"으로 표시
4. 확인하지 못한 것

추측은 문제로 적지 말고, 재현했거나 코드로 확실히 보인 것만 문제로 적습니다.

## 마지막 보고 (짧게)
- 판정
- 높음·중간·낮음 문제 목록 (한 줄씩)
- review.md 경로
