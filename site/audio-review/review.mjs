const byId = id => document.getElementById(id);
const grade = byId('grade');
const search = byId('search');
const select = byId('entry');
const player = byId('player');
const message = byId('message');

const response = await fetch('entries.json');
if (!response.ok) {
  message.textContent = '無法載入詞條清單，請重新整理。';
  throw new Error('Audio review manifest could not be loaded');
}
const { rows } = await response.json();
const rowsById = new Map(rows.map(row => [String(row.id), row]));

function showEntry() {
  const row = rowsById.get(select.value);
  player.pause();
  byId('detail').hidden = !row;
  if (!row) {
    message.textContent = '沒有符合的詞條。';
    return;
  }
  history.replaceState(null, '', '#' + row.id);
  byId('word').textContent = row.en + '　' + row.zh;
  byId('pronunciation').textContent = [row.spokenText, row.voice, 'ID ' + row.id].join(' · ');
  byId('reference').href = 'https://upsky0210.github.io/ENG-TE/audio-review/#' + row.id;
  player.src = '../' + row.clip;
  message.textContent = '';
}

function filterEntries(selectedId) {
  const query = search.value.trim().toLowerCase();
  const items = rows.filter(row => row.grade === Number(grade.value) &&
    (row.en.toLowerCase().includes(query) || String(row.id).includes(query)));
  select.replaceChildren(...items.map(row => new Option(row.en + ' · ' + row.id, row.id)));
  if (items.some(row => String(row.id) === selectedId)) select.value = selectedId;
  showEntry();
}

function openBookmark() {
  const id = location.hash.slice(1);
  const row = rowsById.get(id);
  search.value = '';
  if (row) grade.value = row.grade;
  filterEntries(id);
}

byId('play').onclick = async () => {
  try {
    player.currentTime = 0;
    await player.play();
    message.textContent = '';
  } catch {
    message.textContent = '目前無法播放這段合成發音。';
  }
};
grade.onchange = () => filterEntries();
search.oninput = () => filterEntries();
select.onchange = showEntry;
window.addEventListener('hashchange', openBookmark);
openBookmark();
