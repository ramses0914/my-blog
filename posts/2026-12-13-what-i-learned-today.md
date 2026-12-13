---
title: 오늘 배운 것
date: 2026-12-13
description: 클로드 코드로 블로그를 만들면서 알게 된 HTML, CSS, JavaScript의 역할을 정리했습니다.
tags: [회고, html, css, javascript]
---

오늘은 클로드 코드와 함께 프레임워크 없이 이 블로그를 만들었습니다.
만들고 나서 돌아보니 웹 페이지는 세 가지 언어가 **각자 맡은 일**을 나눠서 하고 있었습니다.

> HTML은 **뼈대**, CSS는 **옷**, JavaScript는 **움직임**이다.

## HTML: 무엇이 있는지 정하기

HTML은 페이지에 **어떤 내용이 있는지**를 정합니다. 제목, 문단, 링크, 버튼 같은 것들입니다.

이 블로그의 `index.html`은 생각보다 짧습니다. 머리말(`header`), 본문 자리(`main`), 꼬리말(`footer`)만 있고,
글 내용은 비어 있습니다. 본문은 나중에 JavaScript가 채워 넣습니다.

```html
<header>…블로그 이름과 다크 모드 버튼…</header>
<main id="app">글을 불러오는 중…</main>
<footer>…</footer>
```

배운 점:

- `div`만 쓰지 않고 `header`, `main`, `article`, `time` 같은 **의미 있는 태그**를 쓰면, 스크린 리더와 검색 엔진이 페이지를 더 잘 이해합니다.
- 버튼에 아이콘만 있으면 `aria-label`로 무슨 버튼인지 글로 알려 줘야 합니다.

## CSS: 어떻게 보일지 정하기

CSS는 같은 내용을 **어떻게 보여줄지** 정합니다. 색, 글자 크기, 여백, 배치 등입니다.

가장 인상 깊었던 것은 **CSS 변수**입니다. 색을 변수로 모아 두고, 다크 모드에서는 변수 값만 바꿉니다.

```css
:root              { --bg: #ffffff; --text: #1f2328; }
[data-theme="dark"] { --bg: #121417; --text: #e4e6e9; }

body { background: var(--bg); color: var(--text); }
```

배운 점:

- 본문 폭을 `68ch` 정도로 좁히면 한 줄이 너무 길지 않아 읽기 편합니다.
- `word-break: keep-all`을 쓰면 한글 단어가 중간에서 끊기지 않습니다.
- **모바일 우선**으로 작은 화면 스타일을 먼저 쓰고, 넓은 화면은 `@media (min-width: 768px)`로 덧붙이면 깔끔합니다.

## JavaScript: 무엇을 할지 정하기

JavaScript는 페이지가 **움직이게** 만듭니다. 이 블로그에서 JavaScript가 하는 일은 다음과 같습니다.

1. `posts/index.json`을 읽어 글 목록을 알아냅니다.
2. 마크다운 파일을 `fetch()`로 불러옵니다.
3. 마크다운을 HTML로 바꿔 화면에 넣습니다.
4. 주소의 `#` 뒷부분을 보고 목록을 보여줄지, 글을 보여줄지 정합니다.
5. 다크 모드 버튼을 누르면 테마를 바꾸고, 선택을 브라우저에 저장합니다.

```js
button.addEventListener('click', () => {
  const next = current === 'dark' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('theme', next);
});
```

배운 점:

- 글 내용을 화면에 넣을 때는 **보안**을 생각해야 합니다. 글 안의 `<script>` 같은 코드가 실행되지 않도록 먼저 이스케이프합니다.
- `fetch()`는 파일을 직접 열면(`file://`) 동작하지 않아서, 로컬 서버를 띄워야 합니다.

## 한눈에 보기

| 언어 | 역할 | 이 블로그에서 |
| :--- | :--- | :--- |
| HTML | 내용과 구조 | 머리말, 본문 자리, 꼬리말 |
| CSS | 모양과 배치 | 읽기 좋은 글꼴과 여백, 다크 모드 색, 모바일 대응 |
| JavaScript | 동작 | 글 불러오기, 마크다운 변환, 화면 전환, 테마 전환 |

## 마치며

세 언어를 섞지 않고 **역할대로 나눠 두니** 고칠 곳을 찾기가 쉬웠습니다.
색을 바꾸고 싶으면 CSS를, 동작을 바꾸고 싶으면 JavaScript를 열면 됩니다.
다음에는 태그별로 글을 모아 보는 기능을 만들어 보고 싶습니다.
