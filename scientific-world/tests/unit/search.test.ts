import { describe, expect, it } from 'vitest';
import { didYouMean, editDistance, indexDocs, queryTokens, searchDocs, stem } from '../../shared/search';

const index = indexDocs([
  { id: 1, name: 'FIFINE AmpliGame A6V USB Microphone', brand: 'FIFINE', merchant: 'Amazon', category: 'Creator Equipment Microphones', text: 'RGB gaming mic for streaming and podcasts' },
  { id: 2, name: 'FDUCE M160 USB Gaming Microphone', brand: 'FDUCE', merchant: 'Amazon', category: 'Creator Equipment Microphones', text: 'Cardioid condenser' },
  { id: 3, name: 'PresentKart Astronaut Silicone Keychain', brand: 'PresentKart', merchant: 'Flipkart', category: 'Other Gifts Science & Space', text: 'Cute 3D astronaut key ring' },
  { id: 4, name: 'Celestron 70mm Travel Telescope', brand: 'Celestron', merchant: 'Amazon', category: 'Science & Space Telescopes', text: 'Refractor telescope with backpack' },
]);
const ids = (q: string) => searchDocs(index, q).ids;

describe('search helpers', () => {
  it('stems plurals', () => {
    expect(stem('mics')).toBe('mic');
    expect(stem('batteries')).toBe('battery');
    expect(stem('glasses')).toBe('glass');
    expect(stem('a6v')).toBe('a6v');
  });
  it('drops filler words', () => {
    expect(queryTokens('best mic for gaming in India')).toEqual(['mic', 'gaming']);
    expect(queryTokens('the')).toEqual(['the']);
  });
  it('measures edit distance with transpositions', () => {
    expect(editDistance('keychian', 'keychain', 2)).toBe(1);
    expect(editDistance('abc', 'xyzabc', 2)).toBe(3);
  });
});

describe('searchDocs', () => {
  it('matches partial words and plurals', () => {
    expect(ids('micro')).toEqual(expect.arrayContaining([1, 2]));
    expect(ids('microphones')).toEqual(expect.arrayContaining([1, 2]));
    expect(ids('mics')).toEqual(expect.arrayContaining([1, 2]));
    expect(ids('tele')).toEqual([4]);
  });
  it('tolerates typos', () => {
    expect(ids('microfone')).toEqual(expect.arrayContaining([1, 2]));
    expect(ids('keychian')).toEqual([3]);
    expect(ids('fifne')[0]).toBe(1);
    expect(ids('telescop')).toEqual([4]);
  });
  it('ignores word order and joins split words', () => {
    expect(ids('microphone fifine')[0]).toBe(1);
    expect(ids('astronaut keychain')).toEqual([3]);
    expect(ids('key chain')).toEqual([3]);
  });
  it('uses synonyms and other fields', () => {
    expect(ids('keyring')).toEqual([3]);
    expect(ids('flipkart')).toEqual([3]);
    expect(ids('space gift')).toEqual([3]);
  });
  it('ranks name and brand matches first', () => {
    expect(ids('fifine')[0]).toBe(1);
    expect(ids('gaming microphone').slice(0, 2).sort()).toEqual([1, 2]);
  });
  it('relaxes when not every word matches', () => {
    const r = searchDocs(index, 'fifine wireless');
    expect(r.relaxed).toBe(true);
    expect(r.ids[0]).toBe(1);
    expect(searchDocs(index, 'zzzz qqqq').ids).toEqual([]);
  });
  it('suggests a corrected query', () => {
    expect(didYouMean(index, 'celestorn telscope')).toBe('celestron telescope');
    expect(didYouMean(index, 'fifine')).toBeNull();
  });
});

describe('half-typed words with typos', () => {
  it('matches while the user is still typing', () => {
    expect(ids('microfon')).toEqual(expect.arrayContaining([1, 2]));
    expect(ids('astronat')).toEqual([3]);
  });
});

describe('synonyms while typing', () => {
  it('expands half-typed synonyms', () => {
    expect(ids('mik')).toEqual(expect.arrayContaining([1, 2]));
    expect(ids('keyrin')).toEqual([3]);
  });
});

describe('no false matches', () => {
  it('does not fuzz synonyms or short words', () => {
    const idx = indexDocs([{ id: 9, name: 'Silicone Keychain', brand: '', merchant: '', category: 'Gifts', text: 'for car, bike and home keys' }]);
    expect(searchDocs(idx, 'mics').ids).toEqual([]);
    expect(searchDocs(idx, 'mike').ids).toEqual([]);
  });
});
