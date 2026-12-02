import dictionary from './translations.json';
export type Language = 'id' | 'en';
const translations: Record<string, string> = dictionary;
export const normaliseText = (text: string) => text.replace(/\s+/g, ' ').trim();
export function translateText(text: string, language: Language): string {
  if (language === 'id' || !text.trim()) return text;
  const key = normaliseText(text);
  const translated = translations[key];
  if (translated)
    return `${/^\s/.test(text) ? ' ' : ''}${translated}${/\s$/.test(text) ? ' ' : ''}`;
  const patterns: [RegExp, string][] = [
    [/^Halaman (\d+)$/, 'Page $1'],
    [/^Langkah (\d+)$/, 'Step $1'],
    [/^Ke halaman (\d+)$/, 'Go to page $1'],
    [/^Ke kelompok artikel (\d+)$/, 'Go to article group $1'],
    [/^Lihat (.+) di Maps$/, 'View $1 on Maps'],
    [/^Hubungi (.+)$/, 'Contact $1'],
    [/^(\d+) menit baca$/, '$1 min read'],
    [
      /^Menampilkan (\d+)[–-](\d+) dari (\d+) artikel$/,
      'Showing $1–$2 of $3 articles',
    ],
  ];
  for (const [pattern, replacement] of patterns)
    if (pattern.test(key)) return key.replace(pattern, replacement);
  return text;
}
