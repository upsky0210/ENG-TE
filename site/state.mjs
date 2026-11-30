import { MASTERY_SCORE, ROUND_LENGTH } from './engine.mjs';

export function makeStore(key, storage) {
  let memory;
  function read() {
    try {
      const value = memory ?? JSON.parse((storage ?? globalThis.localStorage).getItem(key));
      if (value?.version === 1 && Array.isArray(value.mastered) && Array.isArray(value.wrongWordIds)) {
        return { ...value, records: value.records ?? {}, drafts: value.drafts ?? {} };
      }
    } catch {
      if (memory) return memory;
    }
    return { version: 1, mastered: [], wrongWordIds: [], records: {}, drafts: {}, updatedAt: null };
  }

  function update(change, updatedAt = Date.now()) {
    const state = read();
    change(state);
    state.updatedAt = updatedAt;
    try {
      (storage ?? globalThis.localStorage).setItem(key, JSON.stringify(state));
      memory = undefined;
    } catch {
      memory = state;
    }
    return state;
  }
  return { read, update };
}

export function recordAnswer(state, id, correct, isReview) {
  if (!correct && !state.wrongWordIds.includes(id)) state.wrongWordIds.push(id);
  if (correct && isReview) state.wrongWordIds = state.wrongWordIds.filter(wordId => wordId !== id);
}

export function finishMission(state, id, score, time = Date.now()) {
  const best = Math.max(score, state.records[id]?.best ?? 0);
  state.records[id] = { best, score, at: time, total: ROUND_LENGTH };
  if (best >= MASTERY_SCORE && !state.mastered.includes(id)) state.mastered.push(id);
}
