// 포개기 게임 로직 (순수 함수)
// DOM, window, localStorage를 쓰지 않습니다.
// 입력 상태를 바꾸지 않고 항상 새 상태를 돌려줍니다.

export const DIRECTIONS = ['up', 'down', 'left', 'right'];

const NUM = 'num';
const STAR = 'star';

// 같은 숫자이거나 한쪽만 별이면 합칠 수 있습니다. 별끼리는 합치지 않습니다.
export function canMerge(a, b) {
  if (!a || !b) return false;
  if (a.kind === STAR && b.kind === STAR) return false;
  if (a.kind === STAR || b.kind === STAR) return true;
  return a.value === b.value;
}

// 합친 결과 값: 숫자 쪽 값의 두 배
function mergedValue(a, b) {
  return (a.kind === STAR ? b.value : a.value) * 2;
}

// 한 줄을 앞(인덱스 0) 쪽으로 밀고 합칩니다.
// tiles: (Tile|null)[] → { line, gained, merges, moves }
// moves: [{ id, from, to }] (줄 안의 인덱스), merges: [{ id, absorbedId, value, to }]
export function slideLine(tiles) {
  const items = [];
  tiles.forEach((tile, index) => {
    if (tile) items.push({ tile, from: index });
  });

  const line = new Array(tiles.length).fill(null);
  const moves = [];
  const merges = [];
  let gained = 0;
  let to = 0;
  let i = 0;

  while (i < items.length) {
    const a = items[i];
    const b = items[i + 1];
    if (b && canMerge(a.tile, b.tile)) {
      const value = mergedValue(a.tile, b.tile);
      // 숫자 타일의 id를 남겨서 애니메이션이 이어지게 합니다.
      const keeper = a.tile.kind === STAR ? b : a;
      const absorbed = keeper === a ? b : a;
      line[to] = { id: keeper.tile.id, kind: NUM, value };
      moves.push({ id: a.tile.id, from: a.from, to }, { id: b.tile.id, from: b.from, to });
      merges.push({ id: keeper.tile.id, absorbedId: absorbed.tile.id, value, to });
      gained += value;
      i += 2;
    } else {
      line[to] = a.tile;
      moves.push({ id: a.tile.id, from: a.from, to });
      i += 1;
    }
    to += 1;
  }

  return { line, gained, merges, moves };
}

// 방향별로 k번째 줄의 칸 인덱스를 "앞에서부터" 순서로 돌려줍니다.
function lineIndices(size, direction, k) {
  const indices = [];
  for (let j = 0; j < size; j += 1) {
    if (direction === 'left') indices.push(k * size + j);
    else if (direction === 'right') indices.push(k * size + (size - 1 - j));
    else if (direction === 'up') indices.push(j * size + k);
    else indices.push((size - 1 - j) * size + k);
  }
  return indices;
}

function hasStar(cells) {
  return cells.some((tile) => tile && tile.kind === STAR);
}

// 빈칸 하나에 kind 타일을 놓습니다. 카운터는 건드리지 않습니다.
function placeTile(state, kind, rng) {
  const empties = [];
  state.cells.forEach((tile, index) => {
    if (!tile) empties.push(index);
  });
  if (empties.length === 0) return { state, tile: null, index: -1 };

  const index = empties[Math.floor(rng() * empties.length)];
  const value = kind === STAR ? null : (rng() < 0.9 ? 1 : 2);
  const tile = { id: state.nextId, kind, value };
  const cells = state.cells.slice();
  cells[index] = tile;
  return { state: { ...state, cells, nextId: state.nextId + 1 }, tile, index };
}

// 유효한 턴 뒤에 새 타일을 놓고 별 카운터를 갱신합니다.
// 카운터가 0이 되면 별을 놓되, 판에 이미 별이 있으면 숫자를 놓습니다. 어느 쪽이든 카운터는 다시 starEvery부터.
// 반환: { state, tile, index }
export function spawnTile(state, rng = state.rng) {
  let starIn = state.starIn - 1;
  let kind = NUM;
  if (starIn <= 0) {
    if (!hasStar(state.cells)) kind = STAR;
    starIn = state.starEvery;
  }
  return placeTile({ ...state, starIn }, kind, rng);
}

// 빈칸이 있거나 합쳐질 이웃 쌍이 있으면 true
export function hasMoves(state) {
  const { size, cells } = state;
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const tile = cells[r * size + c];
      if (!tile) return true;
      if (c + 1 < size && canMerge(tile, cells[r * size + c + 1])) return true;
      if (r + 1 < size && canMerge(tile, cells[(r + 1) * size + c])) return true;
    }
  }
  return false;
}

function baseState({ size, goal, starEvery, rng }) {
  return {
    size,
    goal,
    starEvery,
    rng,
    cells: new Array(size * size).fill(null),
    score: 0,
    turn: 0,
    starIn: starEvery,
    reachedGoal: false,
    keepPlaying: false,
    over: false,
    nextId: 1
  };
}

// 빈 판에 숫자 타일 2개를 놓은 첫 상태
export function createGame({ size = 5, goal = 256, starEvery = 12, rng = Math.random } = {}) {
  let state = baseState({ size, goal, starEvery, rng });
  state = placeTile(state, NUM, rng).state;
  state = placeTile(state, NUM, rng).state;
  return state;
}

// 정해진 판으로 상태를 만듭니다. (미리보기, 테스트용)
// values: 칸마다 숫자, '★'(별), 0 또는 null(빈칸)
export function createGameFrom(values, options = {}) {
  const size = options.size ?? Math.round(Math.sqrt(values.length));
  const base = baseState({
    size,
    goal: options.goal ?? 256,
    starEvery: options.starEvery ?? 12,
    rng: options.rng ?? Math.random
  });
  let nextId = 1;
  const cells = values.map((v) => {
    if (v === '★' || v === STAR) return { id: nextId++, kind: STAR, value: null };
    if (typeof v === 'number' && v > 0) return { id: nextId++, kind: NUM, value: v };
    return null;
  });
  // score, starIn, reachedGoal, keepPlaying 같은 값은 options로 덮어쓸 수 있습니다.
  const state = {
    ...base,
    score: options.score ?? 0,
    turn: options.turn ?? 0,
    starIn: options.starIn ?? base.starEvery,
    reachedGoal: options.reachedGoal ?? false,
    keepPlaying: options.keepPlaying ?? false,
    cells,
    nextId
  };
  return { ...state, over: !hasMoves(state) };
}

function emptyEvents() {
  return { moves: [], merges: [], spawned: null, goal: false, star: false };
}

// 한 턴 진행: { state, moved, gained, events }
// events.moves/merges의 from·to는 판 전체 칸 인덱스입니다.
export function move(state, direction, rng = state.rng) {
  const unchanged = { state, moved: false, gained: 0, events: emptyEvents() };
  if (!DIRECTIONS.includes(direction)) return unchanged;
  if (state.over || (state.reachedGoal && !state.keepPlaying)) return unchanged;

  const { size } = state;
  const cells = state.cells.slice();
  const moves = [];
  const merges = [];
  let gained = 0;

  for (let k = 0; k < size; k += 1) {
    const indices = lineIndices(size, direction, k);
    const result = slideLine(indices.map((i) => state.cells[i]));
    indices.forEach((cellIndex, j) => {
      cells[cellIndex] = result.line[j];
    });
    result.moves.forEach((m) => moves.push({ id: m.id, from: indices[m.from], to: indices[m.to] }));
    result.merges.forEach((m) => merges.push({ ...m, to: indices[m.to] }));
    gained += result.gained;
  }

  const moved = moves.some((m) => m.from !== m.to);
  if (!moved) return unchanged;

  let next = { ...state, cells, score: state.score + gained, turn: state.turn + 1 };
  const spawn = spawnTile(next, rng);
  next = spawn.state;

  const goal = !state.reachedGoal && merges.some((m) => m.value >= state.goal);
  if (goal) next = { ...next, reachedGoal: true };
  next = { ...next, over: !hasMoves(next) };

  const spawned = spawn.tile ? { ...spawn.tile, index: spawn.index } : null;
  return {
    state: next,
    moved: true,
    gained,
    events: { moves, merges, spawned, goal, star: Boolean(spawned && spawned.kind === STAR) }
  };
}

// 목표 달성 뒤 "계속하기"
export function continueGame(state) {
  return { ...state, keepPlaying: true };
}
