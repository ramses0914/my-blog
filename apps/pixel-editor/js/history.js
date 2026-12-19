// 순수 모듈: 되돌리기·다시 하기 기록
// history = { past: pixels[], future: pixels[], limit }

export function createHistory(limit = 100) {
  return { past: [], future: [], limit };
}

// 바뀌기 전 그림을 past에 넣고 future를 비웁니다. limit를 넘으면 오래된 것부터 버립니다.
export function record(history, before) {
  const past = [...history.past, before];
  const overflow = past.length - history.limit;
  return {
    past: overflow > 0 ? past.slice(overflow) : past,
    future: [],
    limit: history.limit
  };
}

// { history, pixels } 반환, 할 것이 없으면 null
export function undo(history, current) {
  if (history.past.length === 0) return null;
  const pixels = history.past[history.past.length - 1];
  return {
    history: {
      past: history.past.slice(0, -1),
      future: [...history.future, current],
      limit: history.limit
    },
    pixels
  };
}

export function redo(history, current) {
  if (history.future.length === 0) return null;
  const pixels = history.future[history.future.length - 1];
  return {
    history: {
      past: [...history.past, current],
      future: history.future.slice(0, -1),
      limit: history.limit
    },
    pixels
  };
}

export function canUndo(history) {
  return history.past.length > 0;
}

export function canRedo(history) {
  return history.future.length > 0;
}
