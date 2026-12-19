// 진입점: 글을 불러오고, URL 해시에 따라 목록/상세 화면을 그립니다.
//   #/            → 글 목록
//   #/post/<slug> → 글 상세

import { parseFrontMatter } from './frontmatter.js';
import { renderMarkdown } from './markdown.js';
import { initThemeToggle } from './theme.js';

const POSTS_DIR = 'posts/';
const APPS_MANIFEST = 'apps/index.json';
const SITE_TITLE = 'my-blog';
// 웹앱 주소는 이 형식(apps/<폴더>/)만 허용합니다.
const APP_HREF = /^apps\/[a-z0-9-]+\/$/;

const app = document.getElementById('app');
const dateFormat = new Intl.DateTimeFormat('ko-KR', {
  year: 'numeric',
  month: 'long',
  day: 'numeric',
});

let postsPromise = null;
let appsPromise = null;
let firstRender = true;

/* ---------------------------------------------------------
   데이터
   --------------------------------------------------------- */

async function fetchText(url) {
  const res = await fetch(url, { cache: 'no-cache' });
  if (!res.ok) throw new Error(`${url} 를 불러오지 못했습니다 (${res.status})`);
  return res.text();
}

// 'YYYY-MM-DD'를 현지 시간 기준 Date로 (UTC로 해석되어 하루 밀리는 문제 방지)
function parseDate(value) {
  const m = String(value || '').match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (!m) return null;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

function toIsoDate(date) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

async function loadPost(file) {
  const text = await fetchText(POSTS_DIR + encodeURI(file));
  const { data, body } = parseFrontMatter(text);
  const slug = file.replace(/\.md$/, '');
  const tags = Array.isArray(data.tags) ? data.tags : data.tags ? [data.tags] : [];
  return {
    slug,
    title: data.title || slug,
    date: parseDate(data.date) || parseDate(file),
    description: data.description || '',
    tags,
    html: renderMarkdown(body, { base: POSTS_DIR }),
  };
}

async function loadPosts() {
  const files = JSON.parse(await fetchText(`${POSTS_DIR}index.json`));
  if (!Array.isArray(files)) throw new Error('posts/index.json 은 파일명 배열이어야 합니다');

  const results = await Promise.allSettled(
    files.filter((f) => typeof f === 'string' && f.endsWith('.md')).map(loadPost),
  );

  const posts = [];
  for (const result of results) {
    if (result.status === 'fulfilled') posts.push(result.value);
    else console.warn(result.reason);
  }
  return posts.sort((a, b) => (b.date?.getTime() ?? 0) - (a.date?.getTime() ?? 0));
}

function getPosts() {
  if (!postsPromise) {
    postsPromise = loadPosts().catch((err) => {
      postsPromise = null; // 다음 이동 때 다시 시도
      throw err;
    });
  }
  return postsPromise;
}

// 웹앱 매니페스트를 읽습니다. 실패해도 글 목록은 보여야 하므로 빈 배열을 돌려줍니다.
async function loadApps() {
  try {
    const items = JSON.parse(await fetchText(APPS_MANIFEST));
    if (!Array.isArray(items)) throw new Error(`${APPS_MANIFEST} 은 배열이어야 합니다`);
    return items.filter((item) =>
      item && typeof item.title === 'string' && typeof item.href === 'string' &&
      APP_HREF.test(item.href));
  } catch (err) {
    console.warn(err);
    appsPromise = null; // 다음 이동 때 다시 시도
    return [];
  }
}

function getApps() {
  if (!appsPromise) appsPromise = loadApps();
  return appsPromise;
}

/* ---------------------------------------------------------
   DOM 헬퍼
   --------------------------------------------------------- */

function el(tag, props = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of [].concat(children)) {
    if (child) node.append(child);
  }
  return node;
}

function postHref(slug) {
  return `#/post/${encodeURIComponent(slug)}`;
}

function renderMeta(post) {
  const meta = el('div', { class: 'post-meta' });
  if (post.date) {
    meta.append(el('time', { datetime: toIsoDate(post.date), text: dateFormat.format(post.date) }));
  }
  if (post.tags.length) {
    meta.append(
      el('ul', { class: 'tags', 'aria-label': '태그' },
        post.tags.map((tag) => el('li', { class: 'tag', text: tag }))),
    );
  }
  return meta;
}

/* ---------------------------------------------------------
   화면
   --------------------------------------------------------- */

function renderApps(apps) {
  if (!apps.length) return null;

  const list = el('ul', { class: 'app-list' },
    apps.map((item) =>
      el('li', { class: 'app-card' }, [
        // 미리보기는 보기 전용: 포커스·터치를 받지 않고, 카드 링크가 클릭을 받습니다.
        el('div', { class: 'app-preview' },
          el('iframe', {
            src: `${item.href}?preview`,
            title: `${item.title} 미리보기`,
            loading: 'lazy',
            tabindex: '-1',
            'aria-hidden': 'true',
          })),
        el('h3', {}, el('a', { href: item.href, text: item.title })),
        item.description ? el('p', { text: item.description }) : null,
      ]),
    ),
  );
  return el('section', { class: 'app-section', 'aria-labelledby': 'apps-heading' }, [
    el('h2', { class: 'page-heading', id: 'apps-heading', text: `웹앱 ${apps.length}` }),
    list,
  ]);
}

function renderPostList(posts) {
  const heading = el('h2', { class: 'page-heading', id: 'posts-heading', text: `전체 글 ${posts.length}` });
  if (!posts.length) {
    return el('section', { 'aria-labelledby': 'posts-heading' },
      [heading, el('p', { class: 'status', text: '아직 글이 없습니다.' })]);
  }

  const list = el('ul', { class: 'post-list' },
    posts.map((post) =>
      el('li', { class: 'post-item' }, [
        el('article', {}, [
          el('h3', {}, el('a', { href: postHref(post.slug), text: post.title })),
          renderMeta(post),
          post.description ? el('p', { text: post.description }) : null,
        ]),
      ]),
    ),
  );
  return el('section', { 'aria-labelledby': 'posts-heading' }, [heading, list]);
}

function renderList(posts, apps) {
  return el('div', { class: 'home' }, [
    el('h1', { class: 'visually-hidden', text: SITE_TITLE }),
    renderApps(apps),
    renderPostList(posts),
  ]);
}

function renderPost(post) {
  const prose = el('div', { class: 'prose' });
  prose.innerHTML = post.html; // markdown.js가 이스케이프한 HTML

  return el('article', { class: 'post' }, [
    el('header', { class: 'post-header' }, [
      el('h1', { text: post.title }),
      renderMeta(post),
    ]),
    prose,
    el('footer', { class: 'post-footer' },
      el('a', { class: 'back-link', href: '#/', text: '← 목록으로' })),
  ]);
}

function renderNotFound() {
  return el('section', { class: 'notice' }, [
    el('h1', { text: '페이지를 찾을 수 없습니다' }),
    el('p', { text: '주소가 바뀌었거나 삭제된 글일 수 있습니다.' }),
    el('a', { class: 'back-link', href: '#/', text: '← 목록으로' }),
  ]);
}

function renderError(err) {
  const section = el('section', { class: 'notice' }, [
    el('h1', { text: '글을 불러오지 못했습니다' }),
  ]);
  if (location.protocol === 'file:') {
    const p = el('p', { text: '파일을 직접 열면 글을 읽을 수 없습니다. 프로젝트 폴더에서 ' });
    p.append(el('code', { text: 'python3 -m http.server 8000' }),
      ' 을 실행한 뒤 http://localhost:8000 으로 열어 주세요.');
    section.append(p);
  } else {
    section.append(el('p', { class: 'status', text: err.message }));
  }
  return section;
}

function show(node, title) {
  app.replaceChildren(node);
  document.title = title ? `${title} | ${SITE_TITLE}` : SITE_TITLE;
  window.scrollTo(0, 0);
  // 화면이 바뀌면 스크린 리더가 새 내용부터 읽도록 본문에 포커스 (첫 로드는 제외)
  if (!firstRender) app.focus({ preventScroll: true });
  firstRender = false;
}

/* ---------------------------------------------------------
   라우팅
   --------------------------------------------------------- */

function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

async function route() {
  const hash = location.hash.replace(/\/+$/, '');

  let posts;
  try {
    posts = await getPosts();
  } catch (err) {
    console.error(err);
    show(renderError(err), '오류');
    return;
  }

  if (hash === '' || hash === '#') {
    const apps = await getApps();
    show(renderList(posts, apps), null);
    return;
  }

  const match = hash.match(/^#\/post\/(.+)$/);
  const post = match && posts.find((p) => p.slug === safeDecode(match[1]));
  if (post) show(renderPost(post), post.title);
  else show(renderNotFound(), '페이지를 찾을 수 없음');
}

// 해시 라우팅과 겹치지 않도록 "본문으로 건너뛰기"는 스크립트로 처리
document.querySelector('.skip-link')?.addEventListener('click', (event) => {
  event.preventDefault();
  app.focus();
});

initThemeToggle(document.querySelector('.theme-toggle'));
window.addEventListener('hashchange', route);
route();
