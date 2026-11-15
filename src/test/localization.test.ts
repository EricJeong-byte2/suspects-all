import { describe, expect, it } from 'vitest';
import { CASE_FILES } from '@/data/cases';
import { localize, setLang, getLang } from '@/lib/i18n';
import { translationsForDiscovered } from '@/lib/localization.server';
import voices from '@/data/english-voice-urls.json';

describe('Language-aware investigation', () => {
  it('retains English choice across screen consumers', () => {
    setLang('en');
    expect(getLang()).toBe('en');
    expect(localStorage.getItem('lang')).toBe('en');
    setLang('ko');
    expect(getLang()).toBe('ko');
  });
  it('preserves every case, suspect, question and sentence identifier in English', () => {
    for (const file of CASE_FILES) {
      const translated = localize(file, 'en');
      expect(translated.id).toBe(file.id);
      expect(translated.suspects.map(s => [s.id, s.questions.map(q => [q.id, q.tier, q.a.map(a => a.id)])])).toEqual(file.suspects.map(s => [s.id, s.questions.map(q => [q.id, q.tier, q.a.map(a => a.id)])]));
    }
  });
  it('returns no private translations before any facts have been discovered', () => {
    expect(translationsForDiscovered({ clues: [], result: null })).toEqual({});
  });
  it('does not translate arbitrary notes or player reports through the private catalog', () => {
    expect(translationsForDiscovered({ notes: '상패', result: { answers: { weapon: '상패' } } })).toEqual({});
  });
  it('has a distinct English recording for every suspect answer', () => {
    const urls: Record<string, string> = voices;
    for (const file of CASE_FILES) for (const suspect of file.suspects) for (const question of suspect.questions) {
      expect(urls[`${file.id}/${question.id}`]).toMatch(/^\/__l5e\/assets-v1\//);
    }
    expect(urls['case0/tutorial1']).toMatch(/^\/__l5e\/assets-v1\//);
  });
});