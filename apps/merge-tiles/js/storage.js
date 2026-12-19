// 최고 점수 저장. 저장소를 쓸 수 없어도 게임은 계속됩니다.

const BEST_KEY = 'merge-tiles:best';

export function loadBest() {
  try {
    const value = Number.parseInt(localStorage.getItem(BEST_KEY) ?? '0', 10);
    return Number.isFinite(value) && value > 0 ? value : 0;
  } catch {
    return 0;
  }
}

export function saveBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // 사생활 보호 모드 등에서는 저장하지 않습니다.
  }
}
