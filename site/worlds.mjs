import { GRADES } from './engine.mjs';

const pilot = {
  grade: 4,
  finalId: 'g4-pilot-final',
  categories: [
    { id: 'g4-verbs', category: '動詞', position: [24, 64] },
    { id: 'g4-adjectives', category: '形容詞', position: [58, 36] },
  ],
};

export function makeWorlds(words) {
  const gradeWords = words.filter(word => word.grade === pilot.grade);
  const stations = pilot.categories.map(({ id, category, position }) => ({
    id,
    title: `${category}站`,
    position,
    words: gradeWords.filter(word => word.category === category),
  }));
  return [{
    grade: pilot.grade,
    label: GRADES.get(pilot.grade),
    finalId: pilot.finalId,
    gradeWords,
    stations,
    words: stations.flatMap(station => station.words),
  }];
}
