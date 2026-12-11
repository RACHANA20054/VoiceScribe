import { describe, expect, it } from 'vitest';
import { detectLanguage } from './languageDetector.js';

describe('detectLanguage', () => {
  it('returns en for empty or non-letter input', () => {
    expect(detectLanguage('')).toBe('en');
    expect(detectLanguage('   ')).toBe('en');
    expect(detectLanguage('123 456')).toBe('en');
  });

  it('detects plain English', () => {
    expect(detectLanguage('Please schedule the meeting for tomorrow morning')).toBe('en');
  });

  it('detects Hindi in Devanagari', () => {
    expect(detectLanguage('मुझे कल सुबह बाज़ार जाना है')).toBe('hi');
  });

  it('detects Devanagari mixed with English words as Hinglish', () => {
    expect(detectLanguage('मुझे कल meeting attend करनी है')).toBe('hinglish');
  });

  it('detects romanised Hindi as Hinglish', () => {
    expect(detectLanguage('mujhe kal meeting attend karni hai')).toBe('hinglish');
    expect(detectLanguage('yaar aaj bahut kaam hai')).toBe('hinglish');
  });

  it('does not misclassify a single stray Hindi word in English text', () => {
    expect(detectLanguage('We are going to the market today for some shopping and bhai will drive')).toBe('en');
  });
});
