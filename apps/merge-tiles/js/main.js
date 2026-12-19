// 진입점: 상태 보관, 입력 → 로직 → 그리기 연결

import { createGame, createGameFrom, move, continueGame } from './game.js';
import { createRenderer } from './render.js';
import { bindKeyboard, bindSwipe } from './input.js';
import { loadBest, saveBest } from './storage.js';
import { applyTheme, watchTheme } from './theme.js';

// 미리보기(?preview)에 보여 줄 고정된 예시 판 (별 1개 포함)
const PREVIEW_CELLS = [
  0, 1, 0, 0, 2,
  0, 2, 4, 0, 0,
  1, 8, '★', 16, 0,
  4, 16, 32, 64, 2,
  8, 32, 64, 128, 256
];

function byId(id) {
  return document.getElementById(id);
}

function init() {
  applyTheme();
  watchTheme();

  const elements = {
    board: byId('board'),
    grid: byId('grid'),
    tiles: byId('tiles'),
    score: byId('score'),
    best: byId('best'),
    gain: byId('gain'),
    starIn: byId('star-in'),
    overlay: byId('overlay'),
    overlayTitle: byId('overlay-title'),
    overlayMessage: byId('overlay-message'),
    continueButton: byId('continue-button'),
    overlayNewButton: byId('overlay-new-button'),
    live: byId('live')
  };
  const renderer = createRenderer(elements);

  // 미리보기 모드: 판만 보여 주고 입력·저장은 하지 않습니다.
  if (new URLSearchParams(window.location.search).has('preview')) {
    document.documentElement.setAttribute('data-preview', '');
    elements.board.removeAttribute('tabindex');
    document.body.inert = true;
    renderer.render(createGameFrom(PREVIEW_CELLS), null);
    return;
  }

  let state = createGame();
  let best = loadBest();
  let bestAtStart = best;

  function newGame({ focus = true } = {}) {
    state = createGame();
    bestAtStart = best;
    renderer.hideOverlay({ focusBoard: focus });
    renderer.render(state, null, { appear: true });
    renderer.renderScores(state, best, 0);
  }

  function showOver() {
    renderer.showOverlay('over', {
      score: state.score,
      best,
      newBest: state.score > bestAtStart
    });
    renderer.announce(`게임이 끝났습니다. 최종 점수 ${state.score}점.`);
  }

  function handleDirection(direction) {
    if (renderer.isOverlayOpen()) return;
    const result = move(state, direction);
    if (!result.moved) return;
    state = result.state;

    if (state.score > best) {
      best = state.score;
      saveBest(best);
    }

    renderer.render(state, result.events);
    renderer.renderScores(state, best, result.gained);

    const messages = [];
    if (result.gained > 0) messages.push(`+${result.gained}점, 현재 ${state.score}점`);
    if (result.events.star) messages.push('별 타일이 나왔습니다');

    if (result.events.goal) {
      messages.push(`${state.goal} 타일을 만들었습니다! 계속하거나 새 게임을 시작할 수 있습니다.`);
      renderer.announce(messages.join('. '));
      renderer.showOverlay('goal', { goal: state.goal, score: state.score });
      return;
    }
    if (state.over) {
      showOver();
      return;
    }
    if (messages.length > 0) renderer.announce(messages.join('. '));
  }

  elements.continueButton.addEventListener('click', () => {
    state = continueGame(state);
    renderer.hideOverlay();
    if (state.over) showOver();
  });
  elements.overlayNewButton.addEventListener('click', () => newGame());
  byId('new-game-button').addEventListener('click', () => newGame());

  // 방향키·WASD는 문서 전체에서 받습니다. 스와이프는 판에서만.
  bindKeyboard(document, handleDirection);
  bindSwipe(elements.board, handleDirection);

  newGame({ focus: false });
}

init();
