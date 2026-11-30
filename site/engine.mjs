export const GRADES = new Map([[1, '低年級'], [3, '三年級'], [4, '四年級'], [5, '五年級'], [6, '六年級']]);
export const SOURCE_COUNTS = new Map([[1, 302], [3, 134], [4, 197], [5, 282], [6, 296]]);
export const TYPES = { en: '英翻中', zh: '中翻英', listen: '聽音選字', spell: '拼字' };
export const ROUND_LENGTH = 7;
export const MASTERY_SCORE = 5;
export const CHALLENGE_SCORE = 500;
export const QUESTION_TYPES = ['en', 'zh', 'listen', 'spell'];

export const normalize = value => value.normalize('NFKC').trim().toLowerCase().replace(/\s+/g, ' ');
const hasText = value => typeof value === 'string' && value.trim().length > 0;
const isAudioPath = value => hasText(value) && /^audio\/(?:[^/\\%?#:]+\/)*[^/\\%?#:]+\.mp3$/i.test(value)
  && !value.split('/').some(part => part === '.' || part === '..');

export function prepareWords(words, variants) {
  return words.map(word => ({
    ...word,
    grade: Number(word.grade),
    acceptableAnswers: word.acceptableAnswers ?? variants[String(word.id)] ?? (/[(（）);；]/.test(word.en) ? [] : [word.en]),
  }));
}

export function validateWords(words) {
  if (!Array.isArray(words) || !words.length) return ['words.json 應為包含詞條的陣列。'];
  const problems = [];
  const ids = new Set();
  for (const [index, word] of words.entries()) {
    const label = `第 ${index + 1} 筆${hasText(word?.en) ? `（${word.en}）` : ''}`;
    if (!word || typeof word !== 'object') {
      problems.push(`${label}不是詞條物件。`);
      continue;
    }
    if (!(hasText(word.id) || Number.isSafeInteger(word.id)) || ids.has(String(word.id))) {
      problems.push(`${label}的 id 缺漏或重複。`);
    }
    ids.add(String(word.id));
    if (!hasText(word.en)) problems.push(`${label}缺英文。`);
    if (!(hasText(word.zh) || (word.en === 'kill' && word.grade === 6 && [null, ''].includes(word.zh)))) {
      problems.push(`${label}缺中文。`);
    }
    if (!GRADES.has(word.grade)) problems.push(`${label}年級無效。`);
    if (!hasText(word.category)) problems.push(`${label}缺類別。`);
    if (word.audio !== null && !isAudioPath(word.audio)) problems.push(`${label}的 MP3 路徑無效。`);
    if (!Array.isArray(word.acceptableAnswers) || !word.acceptableAnswers.length || !word.acceptableAnswers.every(hasText)) {
      problems.push(`${label}需要明列至少一個可接受拼字。`);
    } else if (hasText(word.en) && /\s/.test(word.en.replace(/\([^)]*\)/g, '').trim())) {
      const plain = normalize(word.en.split(/[;；]/)[0].replace(/[（(][^）)]*[）)]/g, ''));
      const mainWords = plain.split(' ');
      if (mainWords.length > 1 && word.acceptableAnswers.some(answer => mainWords.includes(normalize(answer)))) {
        problems.push(`${label}的可接受答案含多字詞的單一片段。`);
      }
    }
  }
  return problems;
}

export function shuffle(items, random = Math.random) {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function canReview(world, mastered) {
  return world.stations.length > 0 && world.stations.every(station => mastered.includes(station.id));
}

export function makeQuizBank(gradeWords) {
  const bank = new Map();
  const pool = gradeWords.map(word => ({
    word, en: normalize(word.en), zh: normalize(word.zh || ''), forms: new Set([normalize(word.en), ...word.acceptableAnswers.map(normalize)]),
  }));
  for (const entry of pool) {
    const { word } = entry;
    const english = new Map();
    const chinese = new Map();
    for (const other of pool) {
      if (other.word === word || [...other.forms].some(form => entry.forms.has(form))) continue;
      if (entry.zh && other.zh === entry.zh) continue;
      if (!english.has(other.en)) english.set(other.en, other.word.en);
      if (other.zh && !chinese.has(other.zh)) chinese.set(other.zh, other.word.zh);
    }
    bank.set(String(word.id), {
      en: entry.zh && chinese.size >= 3 ? [...chinese.values()] : null,
      zh: entry.zh && english.size >= 3 ? [...english.values()] : null,
      listen: word.audio && english.size >= 3 ? [...english.values()] : null,
      spell: entry.zh && word.acceptableAnswers.length > 0,
    });
  }
  return bank;
}

export function makeRound(words, bank, length, random = Math.random, types = QUESTION_TYPES) {
  const pool = shuffle(words, random);
  const questions = [];
  const questionTypes = shuffle(types, random);
  // Reserve a recorded word before other types use it. The finished round is shuffled below.
  const listeningIndex = questionTypes.indexOf('listen');
  if (length >= questionTypes.length && listeningIndex > 0) {
    questionTypes.unshift(...questionTypes.splice(listeningIndex, 1));
  }
  while (questions.length < length && pool.length) {
    let picked = false;
    for (const type of questionTypes) {
      if (questions.length === length) break;
      const index = pool.findIndex(word => bank.get(String(word.id))?.[type]);
      if (index < 0) continue;
      const [word] = pool.splice(index, 1);
      const correct = type === 'en' ? word.zh : word.en;
      const options = type === 'spell' ? [] : shuffle([correct, ...shuffle(bank.get(String(word.id))[type], random).slice(0, 3)], random);
      questions.push({ wordId: String(word.id), type, options });
      picked = true;
    }
    if (!picked) break;
  }
  return shuffle(questions, random);
}

export function isCorrect(question, word, value) {
  if (question.type === 'spell') return word.acceptableAnswers.some(answer => normalize(answer) === normalize(value));
  return question.options.includes(value) && value === (question.type === 'en' ? word.zh : word.en);
}
