import assert from 'node:assert/strict';
import { readFile, lstat, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { GRADES, PILOT_TYPES, ROUND_LENGTH, SOURCE_COUNTS, isCorrect, makeQuizBank, makeRound, normalize, prepareWords, shuffle, validateWords } from '../site/engine.mjs';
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

const words = prepareWords(source.filter(word => Number(word.grade) === 4), variants);
const errors = validateWords(words);
assert.equal(errors.length, 0, errors.join('\n'));
for (const id of Object.keys(variants)) assert.ok(words.some(word => String(word.id) === id), `未知拼字 ID ${id}`);
const [world] = makeWorlds(words);
assert.deepEqual(world.stations.map(station => [station.id, station.words.length]), [['g4-verbs', 33], ['g4-adjectives', 24]]);
const bank = makeQuizBank(world.gradeWords);
const byId = new Map(words.map(word => [String(word.id), word]));
const sameGradeEnglish = new Set(words.map(word => word.en));
const sameGradeChinese = new Set(words.map(word => word.zh));
let rand = 105;
const random = () => ((rand = (Math.imul(rand, 1664525) + 1013904223) >>> 0) / 2 ** 32);
for (const group of [...world.stations, world]) {
  const availableTypes = PILOT_TYPES.filter(type => group.words.some(word => bank.get(String(word.id))[type])).sort();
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
        assert.ok(question.options.every(option => allowed.has(option)), '干擾項必須來自四年級');
        assert.equal(question.options.filter(option => isCorrect(question, word, option)).length, 1);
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
assert.equal(makeRound(words, bank, 7, random, ['listen']).length, Math.min(7, words.filter(word => word.audio).length));
const recorded = world.words.find(word => word.audio);
if (recorded) {
  const mixed = world.words.map(word => ({ ...word, audio: word === recorded ? word.audio : null }));
  const round = makeRound(mixed, makeQuizBank(mixed), ROUND_LENGTH, random);
  assert.deepEqual(round.filter(question => question.type === 'listen').map(question => question.wordId), [String(recorded.id)]);
}
const unrecorded = world.words.map(word => ({ ...word, audio: null }));
assert.ok(makeRound(unrecorded, makeQuizBank(unrecorded), ROUND_LENGTH, random).every(question => question.type !== 'listen'));

if (process.argv.includes('--audit')) {
  const audit = ['# 四年級試辦字庫抽驗', '', '從動詞站與形容詞站各隨機抽 5 個有錄音的單字，可點開原音比對英中詞條。', '', '| ID | 站點 | 英文 | 中文 | 音檔 |', '| --- | --- | --- | --- | --- |'];
  const cell = text => String(text).replaceAll('|', '\\|');
  for (const station of world.stations) {
    for (const word of shuffle(station.words.filter(word => word.audio)).slice(0, 5)) {
      audit.push(`| ${word.id} | ${station.title} | ${cell(word.en)} | ${cell(word.zh)} | [播放](site/${encodeURI(word.audio)}) |`);
    }
  }
  audit.push('', '## 待回填錄音', '');
  for (const station of world.stations) {
    const missing = station.words.filter(word => !word.audio);
    if (missing.length) audit.push(`- ${station.title}：${missing.map(word => `${word.en}（${word.id}）`).join('、')}`);
  }
  await writeFile(resolve(fileURLToPath(root), 'pilot-audit.md'), `${audit.join('\n')}\n`);
}

console.log(`字庫 ${source.length} 筆。四年級 ${words.length} 筆，試辦 57 字，音檔路徑 ${words.filter(word => word.audio).length} 筆。`);
console.log('通過 300 輪抽題測試、選項唯一性、同級干擾項、完整拼字與音檔檢查。');
