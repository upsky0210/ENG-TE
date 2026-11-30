import assert from 'node:assert/strict';
import { readFile, lstat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GRADES, QUESTION_TYPES, ROUND_LENGTH, SOURCE_COUNTS, isCorrect, makeQuizBank, makeRound, normalize, prepareWords, shuffle, validateWords } from '../site/engine.mjs';
import { makeWorlds } from '../site/worlds.mjs';

const root = new URL('../', import.meta.url);
const site = new URL('site/', root);
async function json(url) {
  return JSON.parse((await readFile(url, 'utf8')).replace(/^\uFEFF/, ''));
}

const source = await json(new URL('words.json', root));
const variants = await json(new URL('spelling-variants.json', site));
assert.equal(source.length, 1211, '字庫應有 1,211 筆');
assert.equal(new Set(source.map(word => String(word.id))).size, source.length, '字庫 ID 不可重複');
for (const [grade, size] of SOURCE_COUNTS) {
  assert.equal(source.filter(word => Number(word.grade) === grade).length, size, `${GRADES.get(grade)}筆數`);
}
for (const word of source) {
  assert.ok(typeof word.category === 'string' && word.category.trim(), `${word.id} 缺類別`);
  if (word.audio !== null) {
    assert.match(word.audio, /^audio\/(?:[^/\\%?#:]+\/)*[^/\\%?#:]+\.mp3$/i);
    assert.ok(!word.audio.split('/').some(part => part === '.' || part === '..'), `音檔須留在 audio/：${word.audio}`);
    const path = fileURLToPath(site) + word.audio;
    const file = await lstat(path).catch(() => null);
    assert.ok(file?.isFile() && file.size > 0, `缺音檔或檔案為空：${path}`);
  }
}

const audioReview = await json(new URL('audio-review/entries.json', site));
assert.equal(audioReview.rows.length, source.length);
const reviewById = new Map(audioReview.rows.map(row => [row.id, row]));
for (const word of source) {
  const row = reviewById.get(word.id);
  assert.ok(row && row.en === word.en && row.grade === Number(word.grade));
  assert.ok(['auto', 'manual', 'pending', 'synthetic'].includes(row.status));
  if (row.status === 'auto' || row.status === 'manual') {
    assert.ok(row.clip && row.source && row.end > row.start);
  }
  if (row.status === 'synthetic') {
    assert.match(row.clip, /^audio\/synthetic\/\d+\.mp3$/);
    assert.ok(row.spokenText && row.voice);
  }
  assert.equal(word.audio, row.status === 'pending' ? null : row.clip);
  for (const path of [row.old, row.clip, row.originalCandidate].filter(Boolean)) {
    assert.ok((await lstat(new URL(path, site))).size > 0, path);
  }
  if (row.source) {
    assert.ok(audioReview.sources.includes(row.source));
    assert.equal(Math.floor(row.source / 100), row.grade, `詞條 ${row.id} 的錄音不在同一年級`);
  }
}
for (const number of audioReview.sources) {
  assert.ok((await lstat(new URL(`audio-review/sources/${number}.m4a`, site))).size > 0);
}

const words = prepareWords(source, variants);
const errors = validateWords(words);
assert.equal(errors.length, 0, errors.join('\n'));
for (const id of Object.keys(variants)) assert.ok(words.some(word => String(word.id) === id), `未知拼字 ID ${id}`);
const worlds = makeWorlds(words);
const byId = new Map(words.map(word => [String(word.id), word]));
let rand = 105;
const random = () => ((rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0) / 2 ** 32);

for (const world of worlds) {
  const mapped = world.stations.flatMap(station => station.words.map(word => word.id));
  assert.equal(mapped.length, world.words.length);
  assert.deepEqual(new Set(mapped), new Set(world.words.map(word => word.id)));
  assert.equal(new Set(world.stations.map(station => station.id)).size, world.stations.length);
  for (const station of world.stations) {
    assert.ok(station.position && station.words.length >= (station.id === 'g4-adjectives' ? 24 : 30) && station.words.length <= 50);
  }
  const bank = makeQuizBank(world.gradeWords);
  const sameGradeEnglish = new Set(world.words.map(word => word.en));
  const sameGradeChinese = new Set(world.words.map(word => word.zh));
  for (const group of [...world.stations, world]) {
    const availableTypes = QUESTION_TYPES.filter(type => group.words.some(word => bank.get(String(word.id))[type])).sort();
    for (let attempt = 0; attempt < 100; attempt++) {
      const round = makeRound(group.words, bank, ROUND_LENGTH, random);
      assert.equal(round.length, ROUND_LENGTH);
      assert.equal(new Set(round.map(question => question.wordId)).size, ROUND_LENGTH);
      assert.deepEqual([...new Set(round.map(question => question.type))].sort(), availableTypes);
      for (const question of round) {
        const word = byId.get(question.wordId);
        if (question.type === 'listen') assert.ok(word.audio, '聽音題須有單字錄音');
        if (question.type === 'spell') {
          for (const form of word.acceptableAnswers) assert.ok(isCorrect(question, word, form));
        } else {
          assert.equal(question.options.length, 4);
          assert.equal(new Set(question.options.map(normalize)).size, 4);
          const allowed = question.type === 'en' ? sameGradeChinese : sameGradeEnglish;
          assert.ok(question.options.every(option => allowed.has(option)), '干擾項必須來自同年級');
          assert.equal(question.options.filter(option => isCorrect(question, word, option)).length, 1);
        }
      }
    }
  }
}


assert.ok(isCorrect({ type: 'spell' }, byId.get('559'), 'Mail Carrier'));
assert.ok(!isCorrect({ type: 'spell' }, byId.get('559'), 'carrier'));
assert.ok(isCorrect({ type: 'spell' }, byId.get('617'), 'TV'));
const phrase = words.find(word => word.en === 'police officer');
assert.ok(isCorrect({ type: 'spell' }, phrase, ' Police  Officer '));
assert.ok(!isCorrect({ type: 'spell' }, phrase, 'officer'));
const world = worlds.find(world => world.grade === 4);
assert.deepEqual(world.stations.slice(0, 2).map(station => [station.id, station.words.length]), [['g4-verbs', 33], ['g4-adjectives', 24]]);
const recorded = world.words.find(word => word.audio);
if (recorded) {
  const mixed = world.words.map(word => ({ ...word, audio: word === recorded ? word.audio : null }));
  const round = makeRound(mixed, makeQuizBank(mixed), ROUND_LENGTH, random);
  assert.deepEqual(round.filter(question => question.type === 'listen').map(question => question.wordId), [String(recorded.id)]);
}
const unrecorded = world.words.map(word => ({ ...word, audio: null }));
assert.ok(makeRound(unrecorded, makeQuizBank(unrecorded), ROUND_LENGTH, random).every(question => question.type !== 'listen'));

if (process.argv.includes('--audit')) {
  const audit = ['# 各年級字庫抽驗', '', '每級隨機抽取 10 個有錄音的詞條，點選播放可核對發音。', '', '| 年級 | ID | 英文 | 中文 | 原音 |', '| --- | --- | --- | --- | --- |'];
  for (const world of worlds) {
    for (const word of shuffle(world.words.filter(word => word.audio && word.zh)).slice(0, 10)) {
      audit.push(`| ${world.label} | ${word.id} | ${word.en} | ${word.zh} | [播放](site/${encodeURI(word.audio)}) |`);
    }
  }
  await writeFile(resolve(fileURLToPath(root), 'grade-audit.md'), audit.join('\n') + '\n');
}

for (const world of worlds) {
  console.log(`${world.label}：${world.words.length} 字、${world.stations.length} 站、${world.words.filter(word => word.audio).length} 段錄音。抽題檢查通過。`);
}
