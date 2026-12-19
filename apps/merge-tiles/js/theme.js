// 블로그 테마 따르기. 앱 안에는 별도 토글이 없습니다.
// 첫 테마는 index.html의 인라인 스크립트가 이미 정해 둡니다.

const THEME_KEY = 'theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');

function getStored() {
  try {
    const value = localStorage.getItem(THEME_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

// localStorage.theme → 없으면 prefers-color-scheme
export function applyTheme() {
  const theme = getStored() ?? (media.matches ? 'dark' : 'light');
  document.documentElement.setAttribute('data-theme', theme);
}

// 블로그나 다른 탭에서 테마를 바꾸면(storage 이벤트), 또는 시스템 설정이 바뀌면 다시 적용합니다.
export function watchTheme() {
  window.addEventListener('storage', (event) => {
    if (event.key === null || event.key === THEME_KEY) applyTheme();
  });
  media.addEventListener('change', applyTheme);
}
