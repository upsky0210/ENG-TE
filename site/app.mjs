import { CHALLENGE_SCORE, MASTERY_SCORE, ROUND_LENGTH, TYPES, canReview, isCorrect, makeQuizBank, makeRound, prepareWords, validateWords } from './engine.mjs';
import { finishMission, makeStore, recordAnswer } from './state.mjs';
import { makeWorlds } from './worlds.mjs';

const main = document.querySelector('main');
const toast = document.querySelector('#toast');
const store = makeStore('engte:synthetic-only:state:v1');
const escapeChars = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const html = value => String(value).replace(/[&<>"']/g, char => escapeChars[char]);
const route = (...parts) => `#${parts.join('/')}`;
const back = (href, label) => `<a class="back" href="${href}">← ${label}</a>`;
const english = value => `<span lang="en">${html(value)}</span>`;
const sense = word => word.zh ? html(word.zh) : '手冊未附中文';
function sound(word, label = '聽發音') {
  if (!word.audio) return '';
  const origin = word.audio.startsWith('audio/synthetic/') ? '（合成）' : '';
  return `<button class="secondary audio-button" type="button" data-audio="${html(word.id)}"><span aria-hidden="true">🔊</span> ${label}${origin}</button>`;
}
const letter = 'ABCD';
const player = new Audio();
let toastTimer;
let worlds;
let wordById;
let banks;

function home() {
  return `<section class="hero" aria-labelledby="title">
    <div class="hero-copy"><h1 id="title">溪口<br><span>英語探險隊</span></h1>
    <p>選一個年級，聽發音、練單字，完成主題任務收集徽章。</p>
    <button class="button" type="button" data-worlds>選擇年級 ↓</button></div>
    <div class="hero-art"><img src="assets/companions.webp" alt="柯基犬與戴紙皇冠的小獅王一起看探險地圖" width="1200" height="800"></div>
  </section>
  <section class="selection" aria-labelledby="worlds"><div class="section-heading"><h2 id="worlds" tabindex="-1">選擇年級</h2></div>
    <div class="world-grid">${worlds.map(world => `<a class="world-card" href="${route(world.grade)}" data-grade="${world.grade}">
      <div class="world-copy"><h3>${world.label}</h3><p>${world.words.length} 個單字 · ${world.stations.length} 個主題站</p><span class="world-cta">進入地圖 <i aria-hidden="true">→</i></span></div>
      <img src="assets/${world.mapImage}.webp" alt="" width="1200" height="800"></a>`).join('')}</div>
  </section>`;
}

function map(world, state) {
  const ready = canReview(world, state.mastered);
  const mastered = world.stations.filter(station => state.mastered.includes(station.id)).length;
  return `<article class="inner">${back('#home', '選擇年級')}
    <section class="map-hero"><div class="map-title"><h1>${world.label}地圖</h1><p class="progress-text">徽章 ${mastered}／${world.stations.length}</p>
      <p class="map-copy">點主題站出發。每關 7 題，答對至少 5 題即可拿到徽章。</p>
      <div class="actions"><a class="secondary" href="${route(world.grade, 'practice')}">自由練習</a><a class="secondary" href="${route(world.grade, 'wrong')}">本級錯題</a></div>
    </div><div class="map-image"><img src="assets/${world.mapImage}.webp" alt="" width="1200" height="800">
      <nav class="map-pins" aria-label="主題站地圖">${world.stations.map((station, index) => {
        const [left, top] = station.position;
        const earned = state.mastered.includes(station.id);
        return `<a class="pin${earned ? ' earned' : ''}" href="${route(world.grade, station.id)}" aria-label="${html(station.title)}${earned ? '，已拿到徽章' : ''}" style="left:${left}%;top:${top}%">${earned ? '★' : index + 1}</a>`;
      }).join('')}</nav></div></section>
    <section class="selection" aria-labelledby="stations"><div class="section-heading"><h2 id="stations">主題站</h2></div><div class="zones">
    ${world.stations.map((station, index) => {
      const earned = state.mastered.includes(station.id);
      const record = state.records[station.id];
      return `<section class="zone"><div class="zone-head"><span class="landmark" aria-hidden="true">${earned ? '★' : index + 1}</span><div>
        <h3>${html(station.title)}</h3><p>${station.words.length} 字</p></div></div>
        <a class="mission-link" href="${route(world.grade, station.id)}"><strong>進入主題站</strong><span class="state">${earned ? '已精熟' : record ? `最佳 ${record.best}／7` : '未精熟'}</span></a></section>`;
    }).join('')}
    <section class="zone"><div class="zone-head"><span class="landmark" aria-hidden="true">🏁</span><div><h3>年級總複習</h3><p>混合本級所有主題</p></div></div>
      ${ready ? `<a class="mission-link" href="${route(world.grade, 'final')}"><strong>進入總複習</strong><span class="state">${state.mastered.includes(world.finalId) ? '已精熟' : '已開放'}</span></a>` : '<div class="locked"><strong>各站全數精熟後開放</strong><span aria-hidden="true">🔒</span></div>'}
    </section></div></section></article>`;
}

function wordCards(words) {
  return `<ul class="word-grid">${words.map(word => `<li class="panel word-card"><div><strong>${english(word.en)}</strong><p>${sense(word)}</p></div>${sound(word)}</li>`).join('')}</ul>`;
}

function mission(world, station, state) {
  const target = station?.id || 'final';
  const id = station?.id || world.finalId;
  const draft = state.drafts[id];
  return `<article class="inner${station ? '' : ' narrow'}">${back(route(world.grade), `${world.label}地圖`)}
    <section class="panel mission-panel"><span class="pill">${world.label}</span><h1>${station ? html(station.title) : '年級總複習'}</h1>
      <p>${station ? '先用字卡練習單字與發音，再挑戰 7 題。' : '從本級各主題混合抽出 7 題。'}</p>
      ${draft && !draft.done ? `<div class="actions"><a class="button" href="${route(world.grade, target, 'quiz')}">繼續上次作答</a></div>` : station ? '<div class="actions"><button class="secondary" type="button" data-jump-to-mission>練習完成，前往任務 ↓</button></div>' : ''}</section>
    ${station ? `<section class="selection" aria-labelledby="cards"><div class="section-heading"><h2 id="cards">單字與發音練習</h2></div>${wordCards(station.words)}</section>` : ''}
    <div class="actions"><button class="button" type="button" data-start="${target}">${draft && !draft.done ? '重新開始任務' : station ? '開始闖關' : '開始總複習'}</button>
    ${draft?.done ? `<a class="secondary" href="${route(world.grade, target, 'quiz')}">上次結果</a>` : ''}</div></article>`;
}

function practice(world, state) {
  const modes = [['ten', '隨機 10 題', '答完 10 題，看本輪成績與錯題。'], ['challenge', '500 分挑戰', '答對一題得 10 分，累積 500 分完成挑戰。']];
  return `<article class="inner narrow">${back(route(world.grade), `${world.label}地圖`)}<div class="section-heading"><h1>自由練習</h1></div>
    <div class="practice-grid">${modes.map(([mode, label, intro]) => `<section class="panel"><h2>${label}</h2><p>${intro}</p><div class="actions">
    ${state.drafts[`g${world.grade}-${mode}`] ? `<a class="secondary" href="${route(world.grade, mode, 'quiz')}">${state.drafts[`g${world.grade}-${mode}`].done ? '上次結果' : '繼續練習'}</a>` : ''}
    <button class="button" type="button" data-start="${mode}">開始${label}</button></div></section>`).join('')}</div></article>`;
}

function wrongBook(state, selectedWorld) {
  const selected = selectedWorld ? [selectedWorld] : worlds;
  const content = selected.map(world => {
    const words = world.words.filter(word => state.wrongWordIds.includes(String(word.id)));
    if (!words.length) return '';
    return `<section class="selection"><div class="section-heading"><h2>${world.label}</h2><p>${words.length} 個單字</p></div>${wordCards(words)}
      <div class="actions"><button class="button" type="button" data-start="review" data-grade="${world.grade}">練習${world.label}錯題</button>
      ${state.drafts[`g${world.grade}-review`] && !state.drafts[`g${world.grade}-review`].done ? `<a class="secondary" href="${route(world.grade, 'review', 'quiz')}">繼續錯題練習</a>` : ''}</div></section>`;
  }).join('');
  return `<article class="inner">${back(selectedWorld ? route(selectedWorld.grade) : '#home', selectedWorld ? `${selectedWorld.label}地圖` : '回首頁')}
    <div class="section-heading"><h1>錯題本</h1></div>${content || '<p class="panel">目前沒有錯題。</p>'}</article>`;
}

function targetFor(world, screen, state) {
  const station = world.stations.find(item => item.id === screen);
  if (station) return { id: station.id, title: station.title, words: station.words, kind: 'mission', back: route(world.grade, screen) };
  if (screen === 'final' && canReview(world, state.mastered)) {
    return { id: world.finalId, title: '年級總複習', words: world.words, kind: 'mission', back: route(world.grade, screen) };
  }
  if (screen === 'review') return { id: `g${world.grade}-review`, title: '錯題練習', words: world.words.filter(word => state.wrongWordIds.includes(String(word.id))), kind: 'review', back: route(world.grade, 'wrong') };
  if (screen === 'ten' || screen === 'challenge') {
    return { id: `g${world.grade}-${screen}`, title: screen === 'ten' ? '隨機 10 題' : '500 分挑戰', words: world.words, kind: screen, back: route(world.grade, 'practice') };
  }
  return null;
}

function quiz(world, target, draft) {
  const question = draft.questions[draft.index];
  const word = wordById.get(question.wordId);
  const answer = draft.answers[draft.index];
  const submitted = answer !== null && answer !== undefined;
  const correct = question.type === 'en' ? word.zh : word.en;
  const isChallenge = target.kind === 'challenge';
  const total = isChallenge ? CHALLENGE_SCORE : draft.questions.length;
  const progress = isChallenge ? draft.score * 10 : draft.index + Number(submitted);
  const answers = question.type === 'spell'
    ? `<form class="spell-form" data-spelling><label for="spelling">輸入完整英文拼字</label><div class="spell-row"><input id="spelling" name="spelling" lang="en" type="text" required autocomplete="off" autocapitalize="none" spellcheck="false"${submitted ? ` disabled value="${html(answer.value)}"` : ''}><button class="button"${submitted ? ' disabled' : ''}>送出答案</button></div></form>`
    : `<div class="options">${question.options.map((option, index) => {
      const result = submitted && option === correct ? 'right' : submitted && option === answer.value ? 'wrong' : '';
      return `<button type="button" class="option ${result}" data-option="${index}"${submitted ? ' disabled' : ''}><strong>${letter[index]}</strong>
        ${question.type === 'en' ? html(option) : english(option)}${result ? `<span class="answer-icon">${result === 'right' ? '✓ 正解' : '✗ 你的答案'}</span>` : ''}</button>`;
    }).join('')}</div>`;
  const prompt = question.type === 'listen' ? '播放錄音，選出你聽到的英文' : question.type === 'en' ? english(word.en) : sense(word);
  return `<article class="inner narrow">${back(target.back, target.title)}<section class="panel quiz">
    <span class="pill">${world.label} · ${TYPES[question.type]}</span><div class="question-top"><span>${isChallenge ? `第 ${draft.index + 1} 題` : `第 ${draft.index + 1}／${total} 題`}</span><span>${isChallenge ? `得分 ${progress}／500` : `答對 ${draft.score} 題`}</span></div>
    <progress value="${progress}" max="${total}" aria-label="作答進度"></progress>
    <h1 id="prompt" tabindex="-1">${prompt}</h1>
    ${!submitted && ['en', 'listen'].includes(question.type) ? `<div class="audio-row">${sound(word, question.type === 'listen' ? '播放錄音' : '重播發音')}</div>` : ''}
    ${answers}
    ${submitted ? `<div class="feedback${answer.correct ? '' : ' incorrect'}" role="status"><strong>${answer.correct ? '答對了！' : '這題需要再練習'}</strong>
      <p>${english(word.en)} · ${sense(word)}</p>${question.type === 'spell' ? `<p>接受的拼字：${word.acceptableAnswers.map(english).join('／')}</p>` : ''}</div>
      <div class="quiz-actions">${sound(word, '重播發音')}<button class="button next" data-next>${isChallenge ? draft.score * 10 >= CHALLENGE_SCORE ? '看結果' : '下一題' : draft.index === total - 1 ? '看結果' : '下一題'}</button></div>` : ''}
  </section></article>`;
}

function results(world, target, draft) {
  const errors = draft.answers.filter(answer => answer && !answer.correct);
  const missionScore = target.kind === 'mission';
  const passed = draft.score >= MASTERY_SCORE;
  return `<article class="inner narrow">${back(target.back, target.title)}<section class="panel results">
    <span class="pill">${world.label} · ${html(target.title)}</span><h1>${missionScore && passed ? '任務精熟！' : '練習完成'}</h1>
    <p class="score">${target.kind === 'challenge' ? `${draft.score * 10} 分` : `${draft.score}／${draft.questions.length}`}</p>
    ${missionScore ? `<p>${passed ? target.id === world.finalId ? '已精熟年級總複習。' : '你獲得了本站的徽章。' : '答對至少 5 題即可精熟。'}</p>` : ''}
    <div class="actions"><a class="button" href="${route(world.grade)}">回年級地圖</a><a class="secondary" href="${route(world.grade, 'wrong')}">看錯題本</a></div>
    <div class="review"><h2>本輪錯題</h2>${errors.length ? errors.map(answer => {
      const word = wordById.get(answer.wordId);
      return `<details><summary>${english(word.en)} · ${sense(word)}</summary><p>你的答案：${html(answer.value)}</p>${sound(word)}</details>`;
    }).join('') : '<p>本輪全對。</p>'}</div>
  </section></article>`;
}

function current() {
  const [grade, screen, phase] = location.hash.slice(1).split('/');
  const world = worlds.find(item => String(item.grade) === grade);
  const state = store.read();
  return { grade, world, screen, phase, state, target: world && targetFor(world, screen, state) };
}

function isDraftUsable(draft) {
  return draft?.questions?.length && draft.questions.every(question => wordById.has(question.wordId));
}

function render({ scroll = false, focus = '' } = {}) {
  player.pause();
  const { grade, world, screen, phase, state, target } = current();
  const draft = target && state.drafts[target.id];
  let content;
  if (grade === 'wrong') content = wrongBook(state);
  else if (!world) content = home();
  else if (phase === 'quiz' && target && isDraftUsable(draft)) content = draft.done ? results(world, target, draft) : quiz(world, target, draft);
  else if (screen === 'wrong' || screen === 'review') content = wrongBook(state, world);
  else if (['practice', 'ten', 'challenge'].includes(screen)) content = practice(world, state);
  else if (target) content = mission(world, world.stations.find(item => item.id === screen), state);
  else content = map(world, state);
  main.innerHTML = content;
  if (scroll) window.scrollTo(0, 0);
  if (focus) (main.querySelector(focus) || main).focus({ preventScroll: true });
}

function message(text) {
  clearTimeout(toastTimer);
  toast.textContent = text;
  toast.hidden = false;
  toastTimer = setTimeout(() => { toast.hidden = true; }, 4500);
}

function start(world, screen) {
  const state = store.read();
  const target = targetFor(world, screen, state);
  if (!target) return;
  const old = state.drafts[target.id];
  if (old && !old.done && !window.confirm('要重新開始嗎？這輪尚未完成的作答會被取代。')) return;
  const count = target.kind === 'mission' ? ROUND_LENGTH : target.kind === 'ten' ? 10 : target.kind === 'challenge' ? 20 : 10;
  const questions = makeRound(target.words, banks.get(world.grade), count);
  if (!questions.length || (target.kind !== 'review' && target.kind !== 'challenge' && questions.length < count)) {
    message('這組單字的可用題目不足。');
    return;
  }
  store.update(progress => { progress.drafts[target.id] = { questions, answers: [], index: 0, score: 0, done: false }; });
  const destination = route(world.grade, screen, 'quiz');
  if (location.hash === destination) render({ scroll: true, focus: '#prompt' });
  else location.hash = destination;
}

function answer(value) {
  const { state, target, phase } = current();
  const draft = target && state.drafts[target.id];
  if (phase !== 'quiz' || !isDraftUsable(draft) || draft.done || draft.answers[draft.index] || typeof value !== 'string' || !value.trim()) return;
  const question = draft.questions[draft.index];
  const correct = isCorrect(question, wordById.get(question.wordId), value);
  store.update(progress => {
    const active = progress.drafts[target.id];
    active.answers[active.index] = { wordId: question.wordId, value, correct };
    if (correct) active.score++;
    recordAnswer(progress, question.wordId, correct, target.kind === 'review');
  });
  render({ focus: '[data-next]' });
}

function next() {
  const { world, state, target, phase } = current();
  const draft = target && state.drafts[target.id];
  if (phase !== 'quiz' || !isDraftUsable(draft) || draft.done || !draft.answers[draft.index]) return;
  const exhausted = draft.index + 1 >= draft.questions.length;
  const challenge = target.kind === 'challenge';
  const done = challenge ? draft.score * 10 >= CHALLENGE_SCORE : exhausted;
  store.update(progress => {
    const active = progress.drafts[target.id];
    if (done) {
      active.done = true;
      if (target.kind === 'mission') finishMission(progress, target.id, active.score);
      return;
    }
    if (challenge && exhausted) active.questions.push(...makeRound(target.words, banks.get(world.grade), 20));
    active.index++;
  });
  render({ scroll: true, focus: '#prompt' });
}

async function init() {
  try {
    const [source, variants] = await Promise.all(['words.json', 'spelling-variants.json'].map(async name => {
      const response = await fetch(`./${name}`);
      if (!response.ok) throw new Error(`${name} HTTP ${response.status}`);
      return response.json();
    }));
    const words = prepareWords(source, variants);
    const errors = validateWords(words);
    if (errors.length) throw new Error(errors.join('\n'));
    wordById = new Map(words.map(word => [String(word.id), word]));
    worlds = makeWorlds(words);
    banks = new Map(worlds.map(world => [world.grade, makeQuizBank(world.gradeWords)]));
    // Existing listening rounds can contain recordings withdrawn after audio review.
    const needsReplacement = (q, draft, index) => !draft.done && !draft.answers[index] &&
      q.type === 'listen' && wordById.has(q.wordId) && !wordById.get(q.wordId).audio;
    if (Object.values(store.read().drafts).some(draft => draft.questions?.some((q, i) => needsReplacement(q, draft, i)))) {
      store.update(state => {
        for (const draft of Object.values(state.drafts)) {
          for (const [index, q] of (draft.questions || []).entries()) {
            if (!needsReplacement(q, draft, index)) continue;
            const word = wordById.get(q.wordId);
            if (word.zh) {
              q.type = 'zh';
            } else {
              const world = worlds.find(w => w.grade === word.grade);
              const used = new Set(draft.questions.map(item => item.wordId));
              const pool = world.words.filter(w => w.zh && !used.has(String(w.id)));
              draft.questions[index] = makeRound(pool, banks.get(word.grade), 1, Math.random, ['zh'])[0] ||
                makeRound(world.words, banks.get(word.grade), 1, Math.random, ['zh'])[0];
            }
          }
        }
      });
    }
    render();
  } catch (error) {
    console.error(error);
    main.innerHTML = '<article class="inner narrow"><section class="panel mission-panel"><h1>字庫未能載入</h1><p>請確認站台已放入完整的英語千字王字庫，再重新整理。</p><div class="actions"><button class="button" type="button" data-reload>重新整理</button></div></section></article>';
    main.querySelector('[data-reload]').onclick = () => location.reload();
    return;
  }

  window.addEventListener('hashchange', () => {
    render({ scroll: true, focus: '#prompt' });
  });
  document.querySelector('.skip').addEventListener('click', event => {
    event.preventDefault();
    main.focus();
  });
  main.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.hasAttribute('data-worlds')) {
      const heading = main.querySelector('#worlds');
      heading.focus();
      heading.scrollIntoView({ block: 'start' });
    }
    if (button.hasAttribute('data-jump-to-mission')) {
      const startButton = main.querySelector('[data-start]');
      startButton.scrollIntoView({ block: 'center' });
      startButton.focus({ preventScroll: true });
    }
    if (button.dataset.audio !== undefined) {
      const word = wordById.get(button.dataset.audio);
      if (word?.audio) {
        player.src = encodeURI(word.audio);
        player.play().catch(error => { if (error.name !== 'AbortError') message('這個錄音目前無法播放。'); });
      }
    }
    if (button.dataset.start) {
      const world = button.dataset.grade ? worlds.find(item => item.grade === Number(button.dataset.grade)) : current().world;
      if (world) start(world, button.dataset.start);
    }
    if (button.dataset.option !== undefined) {
      const { state, target } = current();
      const draft = target && state.drafts[target.id];
      answer(draft?.questions[draft.index].options[Number(button.dataset.option)]);
    }
    if (button.hasAttribute('data-next')) next();
  });
  main.addEventListener('submit', event => {
    if (!event.target.hasAttribute('data-spelling')) return;
    event.preventDefault();
    answer(new FormData(event.target).get('spelling'));
  });
}

init();
