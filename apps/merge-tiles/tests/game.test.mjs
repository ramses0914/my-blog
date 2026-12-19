// 포개기 로직 확인 스크립트 (node:assert만 사용)
// 실행: node apps/merge-tiles/tests/game.test.mjs

import assert from 'node:assert/strict';
import {
  canMerge,
  continueGame,
  createGame,
  createGameFrom,
  hasMoves,
  move,
  slideLine,
  spawnTile
} from '../js/game.js';

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`통과: ${name}`);
  } catch (error) {
    failed += 1;
    console.error(`실패: ${name}`);
    console.error(error);
  }
}

// 결과를 고정하는 난수 (mulberry32)
function seeded(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// 정해진 값을 차례로 돌려주는 난수
function sequence(...values) {
  let i = 0;
  return () => values[i++ % values.length];
}

// 값 배열 → 타일 배열 ('★'는 별, 0은 빈칸)
function toTiles(values) {
  let id = 1;
  return values.map((v) => {
    if (v === '★') return { id: id++, kind: 'star', value: null };
    if (v) return { id: id++, kind: 'num', value: v };
    return null;
  });
}

// 타일 배열 → 값 배열 (빈칸은 0)
function toValues(tiles) {
  return tiles.map((t) => (t ? (t.kind === 'star' ? '★' : t.value) : 0));
}

function slideValues(values) {
  const result = slideLine(toTiles(values));
  return { ...result, values: toValues(result.line) };
}

const _ = 0;

// 합칠 수 있는 이웃이 없는 체크무늬 판 (1과 2가 번갈아)
function checker(size = 5) {
  const values = [];
  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) values.push((r + c) % 2 === 0 ? 2 : 1);
  }
  return values;
}

function deepCopy(value) {
  return JSON.parse(JSON.stringify(value));
}

// ---------------------------------------------------------
// slideLine
// ---------------------------------------------------------
test('[1,1,1,1] → [2,2,_,_]', () => {
  const r = slideValues([1, 1, 1, 1]);
  assert.deepEqual(r.values, [2, 2, _, _]);
  assert.equal(r.gained, 4);
  assert.equal(r.merges.length, 2);
});

test('[2,_,2,4] → [4,4,_,_] (한 타일은 한 번만 합쳐짐)', () => {
  const r = slideValues([2, _, 2, 4]);
  assert.deepEqual(r.values, [4, 4, _, _]);
  assert.equal(r.gained, 4);
});

test('[2,2,2,2] → [4,4,_,_]', () => {
  assert.deepEqual(slideValues([2, 2, 2, 2]).values, [4, 4, _, _]);
});

test('[★,8,8] → [16,8] (별 + 숫자 = 두 배, 점수 +16)', () => {
  const r = slideValues(['★', 8, 8]);
  assert.deepEqual(r.values, [16, 8, _]);
  assert.equal(r.gained, 16);
});

test('[8,★] → [16] (순서 무관)', () => {
  assert.deepEqual(slideValues([8, '★']).values, [16, _]);
});

test('[★,★,2] → [★,4] (별끼리는 합쳐지지 않음)', () => {
  const r = slideValues(['★', '★', 2]);
  assert.deepEqual(r.values, ['★', 4, _]);
  assert.equal(r.gained, 4);
});

test('[_,_,1,2] → [1,2,_,_] (합치기 없이 이동만)', () => {
  const r = slideValues([_, _, 1, 2]);
  assert.deepEqual(r.values, [1, 2, _, _]);
  assert.equal(r.gained, 0);
  assert.equal(r.merges.length, 0);
});

test('slideLine은 입력 배열을 바꾸지 않음', () => {
  const tiles = toTiles([1, 1, _, 2]);
  const before = deepCopy(tiles);
  slideLine(tiles);
  assert.deepEqual(tiles, before);
});

test('합친 타일은 숫자 타일의 id를 이어받음', () => {
  const tiles = toTiles(['★', 8]);
  const r = slideLine(tiles);
  assert.equal(r.line[0].id, tiles[1].id);
  assert.equal(r.merges[0].absorbedId, tiles[0].id);
});

// ---------------------------------------------------------
// canMerge
// ---------------------------------------------------------
test('canMerge: 같은 숫자 / 별+숫자 / 별+별 / 다른 숫자', () => {
  const [n2, n2b, n4, s1, s2] = toTiles([2, 2, 4, '★', '★']);
  assert.equal(canMerge(n2, n2b), true);
  assert.equal(canMerge(n2, n4), false);
  assert.equal(canMerge(s1, n4), true);
  assert.equal(canMerge(n4, s1), true);
  assert.equal(canMerge(s1, s2), false);
  assert.equal(canMerge(n2, null), false);
});

// ---------------------------------------------------------
// createGame
// ---------------------------------------------------------
test('createGame: 5×5 판에 1 또는 2 타일 2개, 별 카운터 12', () => {
  const state = createGame({ rng: seeded(1) });
  assert.equal(state.size, 5);
  assert.equal(state.cells.length, 25);
  const tiles = state.cells.filter(Boolean);
  assert.equal(tiles.length, 2);
  tiles.forEach((t) => {
    assert.equal(t.kind, 'num');
    assert.ok(t.value === 1 || t.value === 2);
  });
  assert.equal(state.starIn, 12);
  assert.equal(state.score, 0);
  assert.equal(state.goal, 256);
  assert.equal(state.over, false);
});

test('새 숫자 타일: rng < 0.9 → 1, 그 외 → 2', () => {
  const one = createGame({ rng: sequence(0, 0.5) });
  one.cells.filter(Boolean).forEach((t) => assert.equal(t.value, 1));
  const two = createGame({ rng: sequence(0, 0.95) });
  two.cells.filter(Boolean).forEach((t) => assert.equal(t.value, 2));
});

// ---------------------------------------------------------
// move
// ---------------------------------------------------------
test('움직임이 없는 방향: 새 타일 없음, 점수·카운터 변화 없음', () => {
  const state = createGameFrom([
    2, 1, _, _, _,
    1, _, _, _, _,
    _, _, _, _, _,
    _, _, _, _, _,
    _, _, _, _, _
  ], { rng: seeded(2), score: 10, starIn: 5 });
  const result = move(state, 'left');
  assert.equal(result.moved, false);
  assert.equal(result.gained, 0);
  assert.equal(result.state, state);
  assert.equal(result.state.cells.filter(Boolean).length, 3);
  assert.equal(result.state.score, 10);
  assert.equal(result.state.starIn, 5);
  assert.equal(result.events.spawned, null);
  assert.equal(move(state, 'up').moved, false);
});

test('유효한 턴: 타일 1개 생성, 점수 증가, 카운터 1 감소, 입력 상태는 그대로', () => {
  const state = createGameFrom([
    1, 1, _, _, _,
    _, _, _, _, _,
    _, _, _, _, _,
    _, _, _, _, _,
    _, _, _, _, _
  ], { rng: seeded(3) });
  const before = deepCopy(state.cells);
  const result = move(state, 'left');
  assert.equal(result.moved, true);
  assert.equal(result.gained, 2);
  assert.equal(result.state.score, 2);
  assert.equal(result.state.turn, 1);
  assert.equal(result.state.starIn, 11);
  assert.equal(result.state.cells[0].value, 2);
  assert.equal(result.state.cells.filter(Boolean).length, 2);
  assert.ok(result.events.spawned);
  assert.deepEqual(state.cells, before);
});

test('방향별 이동: 오른쪽·위·아래', () => {
  const values = [
    1, _, _, _, 1,
    _, _, _, _, _,
    _, _, _, _, _,
    _, _, _, _, _,
    2, _, _, _, _
  ];
  const right = move(createGameFrom(values, { rng: seeded(4) }), 'right').state;
  assert.equal(right.cells[4].value, 2);
  assert.equal(right.cells[24].value, 2);
  const down = move(createGameFrom(values, { rng: seeded(4) }), 'down').state;
  assert.equal(down.cells[20].value, 2);
  assert.equal(down.cells[15].value, 1);
  assert.equal(down.cells[24].value, 1);
  const up = move(createGameFrom(values, { rng: seeded(4) }), 'up').state;
  assert.equal(up.cells[0].value, 1);
  assert.equal(up.cells[5].value, 2);
});

test('타일 id는 이동 후에도 유지됨', () => {
  const state = createGameFrom([_, _, _, _, 4, ...new Array(20).fill(_)], { rng: seeded(5) });
  const id = state.cells[4].id;
  const result = move(state, 'left');
  assert.equal(result.state.cells[0].id, id);
  assert.deepEqual(result.events.moves.find((m) => m.id === id), { id, from: 4, to: 0 });
});

// ---------------------------------------------------------
// 별 타일
// ---------------------------------------------------------
test('12번째 유효 턴에 별 생성 (그 전에는 숫자만)', () => {
  let state = createGame({ rng: seeded(7) });
  const order = ['left', 'up', 'right', 'down'];
  let valid = 0;
  let guard = 0;
  while (valid < 12 && guard < 200) {
    guard += 1;
    const result = move(state, order[guard % order.length]);
    if (!result.moved) continue;
    valid += 1;
    state = result.state;
    if (valid < 12) {
      assert.equal(result.events.spawned.kind, 'num', `${valid}번째 턴에 별이 나오면 안 됨`);
      assert.equal(state.starIn, 12 - valid);
    } else {
      assert.equal(result.events.spawned.kind, 'star');
      assert.equal(result.events.star, true);
      assert.equal(state.starIn, 12);
    }
  }
  assert.equal(valid, 12);
});

test('카운터가 다 됐을 때 판에 별이 이미 있으면 숫자 생성, 카운터는 다시 12', () => {
  const state = createGameFrom([
    '★', _, _, _, _,
    _, _, _, _, _,
    _, _, _, _, 1,
    _, _, _, _, _,
    _, _, _, _, _
  ], { rng: seeded(8), starIn: 1 });
  const result = move(state, 'left');
  assert.equal(result.moved, true);
  assert.equal(result.events.spawned.kind, 'num');
  assert.equal(result.events.star, false);
  assert.equal(result.state.starIn, 12);
  assert.equal(result.state.cells.filter((t) => t && t.kind === 'star').length, 1);
});

test('spawnTile: 카운터 1, 별 없음 → 별 생성', () => {
  const state = createGameFrom([1, ...new Array(24).fill(_)], { rng: seeded(9), starIn: 1 });
  const { state: next, tile, index } = spawnTile(state, seeded(9));
  assert.equal(tile.kind, 'star');
  assert.equal(next.cells[index], tile);
  assert.equal(next.starIn, 12);
  assert.equal(state.cells[index], null);
});

// ---------------------------------------------------------
// 게임 오버
// ---------------------------------------------------------
test('가득 찬 판에 합칠 쌍이 없으면 게임 오버', () => {
  const state = createGameFrom(checker());
  assert.equal(hasMoves(state), false);
  assert.equal(state.over, true);
  assert.equal(move(state, 'left').moved, false);
});

test('가득 찬 판이라도 별이 있으면 게임 오버 아님', () => {
  const values = checker();
  values[12] = '★';
  const state = createGameFrom(values);
  assert.equal(hasMoves(state), true);
  assert.equal(state.over, false);
});

test('가득 찬 판에 같은 숫자 이웃이 있으면 게임 오버 아님', () => {
  const values = checker();
  values[0] = 1;
  assert.equal(hasMoves(createGameFrom(values)), true);
});

test('마지막 빈칸이 채워져 움직일 수 없게 되면 move 결과가 over', () => {
  const values = checker();
  // 첫 줄: [_,2,1,2,1] → 왼쪽으로 밀면 [2,1,2,1,_], 빈칸(4번)에 2가 생기면 끝
  values.splice(0, 5, _, 2, 1, 2, 1);
  const state = createGameFrom(values, { rng: sequence(0, 0.95) });
  const result = move(state, 'left');
  assert.equal(result.moved, true);
  assert.equal(result.state.cells[4].value, 2);
  assert.equal(result.state.over, true);
});

// ---------------------------------------------------------
// 목표 달성
// ---------------------------------------------------------
test('256 생성 시 목표 달성 1회만, "계속하기" 후 진행 가능', () => {
  const state = createGameFrom([
    128, 128, _, _, _,
    _, _, _, _, _,
    128, 128, _, _, _,
    _, _, _, _, _,
    1, _, _, _, _
  ], { rng: seeded(10) });

  const first = move(state, 'left');
  assert.equal(first.events.goal, true);
  assert.equal(first.state.reachedGoal, true);
  assert.equal(first.gained, 512);

  // 계속하기 전에는 진행하지 않음
  assert.equal(move(first.state, 'right').moved, false);

  const continued = continueGame(first.state);
  assert.equal(continued.keepPlaying, true);
  assert.equal(first.state.keepPlaying, false);

  const next = move(continued, 'right');
  assert.equal(next.moved, true);
  assert.equal(next.events.goal, false);
  assert.equal(next.state.reachedGoal, true);
});

test('계속한 뒤 256을 또 만들어도 목표 안내는 다시 없음', () => {
  const state = createGameFrom([
    128, 128, _, _, _,
    ...new Array(20).fill(_)
  ], { rng: seeded(11), reachedGoal: true, keepPlaying: true });
  const result = move(state, 'left');
  assert.equal(result.moved, true);
  assert.equal(result.events.goal, false);
});

console.log(`\n${passed}개 통과, ${failed}개 실패`);
if (failed > 0) process.exitCode = 1;
