import { CASE_FILES } from '../src/data/cases';
import { TUTORIAL } from '../src/data/tutorial';
import { writeFileSync } from 'node:fs';

const items = CASE_FILES.flatMap(file => file.suspects.flatMap(suspect => suspect.questions.map(question => ({
  c: file.id, s: suspect.id, q: question.id, texts: question.a.map(sentence => sentence.text),
}))));
items.push({ c: TUTORIAL.id, s: 'o', q: 'tutorial1', texts: [TUTORIAL.answer] });
writeFileSync('src/data/voice-items.json', JSON.stringify(items, null, 2));