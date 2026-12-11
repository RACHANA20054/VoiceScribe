/**
 * Lightweight, offline language detection for the three languages this app supports.
 *
 *  - "hi"       : text written (mostly) in Devanagari script
 *  - "hinglish" : Hindi + English mixed - either Devanagari with Latin words,
 *                 or Hindi written in Roman script ("mujhe kal meeting attend karni hai")
 *  - "en"       : everything else
 *
 * It is a heuristic (script analysis + a small list of very common romanised Hindi words),
 * not a machine-learning model. That keeps it instant and dependency-free, and good enough
 * for labelling transcripts; the user can always correct the label when editing.
 */

const DEVANAGARI_CHAR = /[ऀ-ॿ]/g;
const LATIN_CHAR = /[A-Za-z]/g;

/** Common romanised Hindi words that are not ordinary English words. */
const ROMAN_HINDI_WORDS = new Set([
  'hai', 'hain', 'hoon', 'hun', 'tha', 'thi', 'hua', 'hui', 'hoga', 'hogi', 'honge',
  'nahi', 'nahin', 'kya', 'kyun', 'kyu', 'kyunki', 'kaise', 'kaisa', 'kaisi', 'kab', 'kahan', 'kaun',
  'kitna', 'kitne', 'kitni', 'kuch', 'koi',
  'main', 'mera', 'meri', 'mere', 'mujhe', 'mujh', 'tum', 'tumhara', 'tumhari', 'tumhe',
  'aap', 'aapka', 'aapki', 'apna', 'apni', 'apne', 'hum', 'humara', 'hamara', 'hamari',
  'yeh', 'woh', 'wo', 'ye', 'isko', 'usko', 'inko', 'unko', 'isliye', 'lekin', 'aur', 'phir', 'agar',
  'ka', 'ki', 'ke', 'ko', 'se', 'mein', 'pe', 'tak', 'bhi', 'hi', 'toh', 'na',
  'acha', 'accha', 'achha', 'theek', 'thik', 'bahut', 'bohot', 'zyada', 'jyada', 'thoda', 'thodi',
  'abhi', 'aaj', 'kal', 'parso', 'jaldi', 'sirf', 'bas', 'sab', 'sabse', 'wala', 'wali', 'wale',
  'kaam', 'ghar', 'paisa', 'paise', 'din', 'raat', 'log', 'yaar', 'bhai', 'dost',
  'karna', 'karni', 'karne', 'karo', 'karta', 'karti', 'karte', 'kiya', 'kar', 'karunga', 'karungi',
  'jao', 'jana', 'jaana', 'aao', 'aana', 'chalo', 'chalte', 'bolo', 'bolna', 'dekho', 'dekhna', 'suno', 'sunna',
  'raha', 'rahi', 'rahe', 'gaya', 'gayi', 'gaye', 'aaya', 'aayi', 'mila', 'mili',
  'chahiye', 'chahta', 'chahti', 'sakta', 'sakti', 'sakte', 'lagta', 'lagti', 'lagi',
  'samajh', 'pata', 'matlab', 'mat', 'ruko', 'yahan', 'wahan', 'idhar', 'udhar', 'ek', 'teen',
]);

/**
 * @param {string} text
 * @returns {'en' | 'hi' | 'hinglish'}
 */
export function detectLanguage(text) {
  if (!text || !text.trim()) return 'en';

  const devanagari = (text.match(DEVANAGARI_CHAR) || []).length;
  const latin = (text.match(LATIN_CHAR) || []).length;

  if (devanagari === 0 && latin === 0) return 'en';

  if (devanagari > 0) {
    // Mostly Devanagari -> Hindi. A meaningful share of Latin letters -> mixed (Hinglish).
    const latinShare = latin / (latin + devanagari);
    return latinShare > 0.15 ? 'hinglish' : 'hi';
  }

  // Pure Latin script: look for romanised Hindi words.
  const words = text.toLowerCase().match(/[a-z']+/g) || [];
  if (words.length === 0) return 'en';
  const hits = words.filter((w) => ROMAN_HINDI_WORDS.has(w)).length;
  const share = hits / words.length;

  return hits >= 2 && share >= 0.15 ? 'hinglish' : 'en';
}

/** Human-readable labels used in the UI. */
export const LANGUAGE_LABELS = {
  en: 'English',
  hi: 'Hindi',
  hinglish: 'Hinglish',
};
