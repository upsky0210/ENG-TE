import { GRADES } from './engine.mjs';

const mapImages = { 1: 'spring', 3: 'summer', 4: 'autumn', 5: 'winter', 6: 'starlight' };

const pins = [[24, 64], [58, 36], [81, 67], [42, 78], [20, 25], [46, 18], [80, 21], [59, 65]];

function groupSections(words) {
  const sections = new Map();
  for (const word of words) {
    if (!sections.has(word.category)) sections.set(word.category, []);
    sections.get(word.category).push(word);
  }
  const ordered = [...sections.values()].flat();
  const stations = [];
  // Prefer cuts between handbook categories, then prefer station sizes near 40.
  const cost = Array(ordered.length + 1).fill(Infinity);
  const next = new Map();
  cost[ordered.length] = 0;
  for (let start = ordered.length - 1; start >= 0; start--) {
    for (let end = start + 30; end <= Math.min(start + 50, ordered.length); end++) {
      const split = ordered[end - 1].category === ordered[end]?.category;
      const score = cost[end] + (split ? 10000 : 0) + (end - start - 40) ** 2;
      if (score < cost[start]) {
        cost[start] = score;
        next.set(start, end);
      }
    }
  }
  for (let start = 0; start < ordered.length;) {
    const end = next.get(start) ?? ordered.length;
    const group = ordered.slice(start, end);
    const names = [...new Set(group.map(word => word.category))];
    stations.push({
      id: 'g' + group[0].grade + '-unit-' + group[0].id,
      title: names.slice(0, 2).join('、') + (names.length > 2 ? '等主題' : '') + '站',
      words: group,
    });
    start = end;
  }
  return stations;
}

export function makeWorlds(words) {
  return [...GRADES].map(([grade, label]) => {
    const gradeWords = words.filter(word => word.grade === grade);
    const stations = [];
    const retained = new Set();
    if (grade === 4) {
      for (const [category, id] of [['動詞', 'g4-verbs'], ['形容詞', 'g4-adjectives']]) {
        stations.push({ id, title: category + '站', words: gradeWords.filter(word => word.category === category) });
        retained.add(category);
      }
    }
    const remaining = gradeWords.filter(word => !retained.has(word.category));
    if (remaining.length) stations.push(...groupSections(remaining));
    stations.forEach((station, index) => { station.position = pins[index]; });
    return { grade, label, stations, words: gradeWords, gradeWords, finalId: 'g' + grade + '-final', mapImage: mapImages[grade] };
  });
}
