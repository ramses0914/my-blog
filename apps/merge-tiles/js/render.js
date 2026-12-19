// 상태를 DOM으로 그립니다. 글자는 textContent로만 넣습니다.

const ANIM_MS = 120;

// 1 → 1단계, 2 → 2단계, … 256 → 9단계, 512 이상도 9단계
function levelOf(value) {
  return Math.min(9, Math.max(1, Math.round(Math.log2(value)) + 1));
}

// 클래스를 뗐다 붙여 CSS 애니메이션을 다시 시작합니다.
function restartClass(el, className) {
  el.classList.remove(className);
  void el.offsetWidth;
  el.classList.add(className);
}

function createTileElement() {
  const el = document.createElement('div');
  el.className = 'tile';
  const inner = document.createElement('div');
  inner.className = 'tile-inner';
  el.append(inner);
  return el;
}

function paintTile(el, tile) {
  const inner = el.firstChild;
  if (tile.kind === 'star') {
    if (el.dataset.kind !== 'star') {
      const mark = document.createElement('span');
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '★';
      const label = document.createElement('span');
      label.className = 'visually-hidden';
      label.textContent = '별';
      inner.replaceChildren(mark, label);
    }
    el.classList.add('tile-star');
    el.removeAttribute('data-level');
    el.removeAttribute('data-digits');
  } else {
    const text = String(tile.value);
    inner.textContent = text;
    el.classList.remove('tile-star');
    el.dataset.level = String(levelOf(tile.value));
    el.dataset.digits = String(Math.min(text.length, 5));
  }
  el.dataset.kind = tile.kind;
}

export function createRenderer(elements) {
  const {
    board,
    grid,
    tiles: layer,
    score,
    best,
    gain,
    starIn,
    overlay,
    overlayTitle,
    overlayMessage,
    continueButton,
    overlayNewButton,
    live
  } = elements;

  const tileElements = new Map();
  let builtSize = 0;

  function buildGrid(size) {
    if (builtSize === size) return;
    const cells = [];
    for (let i = 0; i < size * size; i += 1) {
      const cell = document.createElement('div');
      cell.className = 'cell';
      cells.push(cell);
    }
    grid.replaceChildren(...cells);
    board.style.setProperty('--n', String(size));
    builtSize = size;
  }

  function place(el, index, size) {
    el.style.setProperty('--x', String(index % size));
    el.style.setProperty('--y', String(Math.floor(index / size)));
  }

  // events가 null이면 판을 처음부터 다시 그립니다. (새 게임, 미리보기)
  // 새 판의 타일 id는 이전 판과 겹칠 수 있으므로 이전 타일 요소를 모두 비웁니다.
  // appear가 true이면 새로 그린 타일에 생성 효과를 줍니다.
  function render(state, events = null, { appear = false } = {}) {
    const { size } = state;
    buildGrid(size);
    if (!events) {
      tileElements.clear();
      layer.replaceChildren();
    }

    const merges = events ? events.merges : [];
    const mergedIds = new Set(merges.map((m) => m.id));
    const spawnedId = events && events.spawned ? events.spawned.id : null;

    // 흡수된 타일: 합쳐지는 칸까지 미끄러진 뒤 사라집니다.
    merges.forEach((m) => {
      const el = tileElements.get(m.absorbedId);
      if (!el) return;
      tileElements.delete(m.absorbedId);
      el.classList.remove('tile-new', 'tile-merged');
      el.classList.add('tile-absorbed');
      place(el, m.to, size);
      window.setTimeout(() => el.remove(), ANIM_MS);
    });

    const alive = new Set();
    state.cells.forEach((tile, index) => {
      if (!tile) return;
      alive.add(tile.id);
      let el = tileElements.get(tile.id);
      const isNew = !el;
      if (isNew) {
        el = createTileElement();
        tileElements.set(tile.id, el);
        place(el, index, size);
        layer.append(el);
      }
      paintTile(el, tile);
      place(el, index, size);
      el.classList.remove('tile-new', 'tile-merged');
      if (isNew && (events ? tile.id === spawnedId : appear)) restartClass(el, 'tile-new');
      if (mergedIds.has(tile.id)) restartClass(el, 'tile-merged');
    });

    tileElements.forEach((el, id) => {
      if (alive.has(id)) return;
      el.remove();
      tileElements.delete(id);
    });
  }

  function renderScores(state, bestScore, gained = 0) {
    score.textContent = String(state.score);
    best.textContent = String(bestScore);
    starIn.textContent = `별까지 ${state.starIn}턴`;
    if (gained > 0) {
      gain.textContent = `+${gained}`;
      restartClass(gain, 'is-flash');
    } else {
      gain.textContent = '';
      gain.classList.remove('is-flash');
    }
  }

  function isOverlayOpen() {
    return !overlay.hidden;
  }

  // kind: 'goal' | 'over'
  function showOverlay(kind, info = {}) {
    if (kind === 'goal') {
      overlay.dataset.kind = 'goal';
      overlayTitle.textContent = `${info.goal ?? 256} 타일을 만들었어요!`;
      overlayMessage.textContent = `현재 ${info.score ?? 0}점. 계속하면 점수를 이어서 더 큰 타일에 도전할 수 있습니다.`;
      continueButton.hidden = false;
    } else {
      overlay.dataset.kind = 'over';
      overlayTitle.textContent = '더 움직일 수 없어요';
      overlayMessage.textContent = info.newBest
        ? `최종 점수 ${info.score}점. 최고 점수를 새로 세웠습니다!`
        : `최종 점수 ${info.score}점. 최고 점수는 ${info.best}점입니다.`;
      continueButton.hidden = true;
    }
    overlay.hidden = false;
    const first = continueButton.hidden ? overlayNewButton : continueButton;
    first.focus();
  }

  function hideOverlay({ focusBoard = true } = {}) {
    overlay.hidden = true;
    if (focusBoard) board.focus({ preventScroll: true });
  }

  // 같은 문장이 이어져도 다시 읽히도록 비운 뒤 넣습니다.
  function announce(message) {
    live.textContent = '';
    window.requestAnimationFrame(() => {
      live.textContent = message;
    });
  }

  return { render, renderScores, showOverlay, hideOverlay, isOverlayOpen, announce };
}
