// 다크 모드 토글. 초기 테마는 index.html의 인라인 스크립트가 이미 정해 둡니다.

const STORAGE_KEY = 'theme';
const media = window.matchMedia('(prefers-color-scheme: dark)');

function getStored() {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

function store(theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // 저장소를 쓸 수 없는 환경(사생활 보호 모드 등)에서는 저장하지 않습니다.
  }
}

function currentTheme() {
  return document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
}

function apply(theme, button) {
  document.documentElement.setAttribute('data-theme', theme);
  const label = theme === 'dark' ? '라이트 모드로 전환' : '다크 모드로 전환';
  button.setAttribute('aria-label', label);
  button.title = label;
}

export function initThemeToggle(button) {
  apply(currentTheme(), button);

  button.addEventListener('click', () => {
    const next = currentTheme() === 'dark' ? 'light' : 'dark';
    store(next);
    apply(next, button);
  });

  // 사용자가 직접 고른 적이 없으면 시스템 설정을 따라갑니다.
  media.addEventListener('change', (event) => {
    if (getStored()) return;
    apply(event.matches ? 'dark' : 'light', button);
  });
}
