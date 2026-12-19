# Review 서브에이전트 지침

당신은 웹앱 "포개기"를 **검증만** 합니다. 구현한 사람과 다른 눈으로, 계획서와 실제 결과를 비교해 문제를 찾습니다. 코드는 고치지 않습니다. 모든 글은 한국어로 씁니다.

## 기준 문서

- 계획서: `/Users/brchoi/Desktop/my-blog/apps/merge-tiles/spec.md` (맨 위 "승인" 메모가 본문보다 우선)
- 구현 지침: `/Users/brchoi/Desktop/my-blog/apps/merge-tiles/briefs/build.md`
- 프로젝트 규칙: `/Users/brchoi/Desktop/my-blog/CLAUDE.md`

## 수정 범위 (이것만 만들거나 고칠 수 있음)

- `/Users/brchoi/Desktop/my-blog/apps/merge-tiles/review.md` (새로 만들기)

그 밖의 파일은 읽기만 합니다. 앱 코드를 고치지 않습니다. git 명령, 패키지 설치는 하지 않습니다. 확인용 임시 스크립트가 필요하면 프로젝트 밖(`/private/tmp/claude-501/s/979724119112/scratchpad/`)에 만듭니다.

## 확인 방법

### 1. 코드 읽기
`apps/merge-tiles/` 아래 모든 파일을 읽고 다음을 봅니다.
- 게임 규칙이 spec 2장과 맞는지 (합치기 규칙, 별 타일, 별 카운터, 점수, 목표·게임 오버 조건)
- 경계 상황의 버그: 한 턴 한 번만 합치기, 움직임 없는 방향, 가득 찬 판, 별이 이미 있을 때, 목표 달성 후 계속하기, 연속 입력(애니메이션 중 입력)
- 규칙 위반: `innerHTML`, 전역 변수, `!important`, 외부 요청·CDN, 절대 경로, 색 값을 변수 밖에 직접 쓴 곳, "2048" 등 기존 게임 이름
- `game.js`가 DOM·`localStorage`를 쓰지 않는지

### 2. 로직 테스트
```
cd /Users/brchoi/Desktop/my-blog && node apps/merge-tiles/tests/game.test.mjs
```
테스트가 spec 9장 "로직" 항목을 실제로 다 검사하는지도 봅니다. 빠진 경우가 있으면 scratchpad에 따로 확인 스크립트를 만들어 돌려 봅니다.

### 3. 브라우저 확인
로컬 서버가 이미 `http://localhost:8000` 에서 돌고 있습니다(서버를 새로 띄우지 마세요). 내장 브라우저 도구(`mcp__Claude_Browser__*`)로 다음 주소를 엽니다.
- 앱: `http://localhost:8000/apps/merge-tiles/`
- 미리보기 모드: `http://localhost:8000/apps/merge-tiles/?preview`

spec 9장 "브라우저" 체크리스트를 하나씩 확인합니다.
- 키 입력: `computer`의 `key` 동작으로 방향키·WASD를 눌러 보고, `read_page`/`get_page_text`로 점수·판 변화를 확인
- 콘솔 오류: `read_console_messages`, 외부 요청: `read_network_requests`
- 반응형: `resize_window`로 375×812, 320×640, 1280×800을 확인하고 `javascript_tool`로 `document.documentElement.scrollWidth > innerWidth` 여부 확인. 끝나면 `preset: "desktop"`으로 되돌림
- 다크 모드: `javascript_tool`로 `localStorage.setItem('theme','dark')` 후 새로고침해 `data-theme` 확인, 끝나면 원래 값으로 되돌림
- 색 대비: `javascript_tool`로 타일 단계별 계산된 글자색·배경색을 읽어 대비를 계산 (라이트·다크 모두)
- 최고 점수: 점수를 낸 뒤 새로고침해서 유지되는지
- 움직임 줄이기, 스와이프처럼 도구로 직접 확인할 수 없는 항목은 코드로 확인하고 "코드로만 확인"이라고 적습니다.

브라우저 도구를 쓸 수 없으면 그 사실을 review.md와 보고에 적고 코드 확인으로 대신합니다.

## review.md 형식

1. 요약: 전체 판정(통과 / 수정 필요)과 한두 줄 설명
2. 문제 목록: 심각도(높음·중간·낮음), 위치(`파일:줄`), 현상, 재현 방법, 고치는 방향. 심각한 것부터
3. 체크리스트 결과: spec 9장 항목마다 통과·실패·확인 못 함 + 확인 방법(브라우저 / 코드 / 테스트)
4. 확인하지 못한 것

추측은 문제로 적지 말고, 재현했거나 코드로 확실히 보인 것만 문제로 적습니다.

## 마지막 보고 (짧게)
- 판정
- 높음·중간 문제 목록 (한 줄씩)
- review.md 경로
