'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { usePathname } from 'next/navigation';
import { Article } from '@/types';
import { hasText } from '@/lib/articleTranslation';
import { translateText, type Language } from '@/lib/i18n';

type LanguageState = {
  language: Language;
  setLanguage: (language: Language) => void;
};
export const LanguageContext = createContext<LanguageState>({
  language: 'id',
  setLanguage: () => {},
});

export function useLanguage() {
  const context = useContext(LanguageContext);
  const t = useCallback(
    (text: string) => translateText(text, context.language),
    [context.language],
  );
  return {
    ...context,
    t,
    locale: context.language === 'en' ? 'en-GB' : 'id-ID',
  };
}

// Translate rendered strings through React; never mutate React-owned DOM nodes.
export function LocalizedText({ value }: { value: ReactNode }) {
  const { t } = useLanguage();
  const translate = (node: ReactNode): ReactNode => {
    if (typeof node === 'string') return t(node);
    if (Array.isArray(node)) return node.map(translate);
    return node;
  };
  return <>{translate(value)}</>;
}

export function localizeArticle(article: Article, language: Language): Article {
  if (language === 'id') return article;
  const content = hasText(article.contentEn)
    ? article.contentEn!
    : article.content;
  return {
    ...article,
    title: article.titleEn?.trim() || article.title,
    content,
    // Derive the summary from English content when no English excerpt was saved.
    excerpt:
      article.excerptEn?.trim() ||
      (hasText(article.contentEn) ? null : article.excerpt),
  };
}

export function useLocalizedArticle(article: Article): Article {
  const { language } = useLanguage();
  return useMemo(() => localizeArticle(article, language), [article, language]);
}

export function useLocalizedArticles(articles: Article[]): Article[] {
  const { language } = useLanguage();
  return useMemo(
    () => articles.map((article) => localizeArticle(article, language)),
    [articles, language],
  );
}

export function LanguageSwitcher({ compact = false }: { compact?: boolean }) {
  const { language, setLanguage } = useLanguage();
  return (
    <div
      className={`inline-flex shrink-0 items-center gap-1 rounded-full border border-[#D6B85A]/40 bg-black/20 p-1 ${compact ? '' : 'shadow-sm'}`}
      role="group"
      aria-label="Website language"
    >
      {(['id', 'en'] as const).map((value) => (
        <button
          key={value}
          type="button"
          lang={value}
          aria-label={value === 'id' ? 'Bahasa Indonesia' : 'English'}
          aria-pressed={language === value}
          onClick={() => setLanguage(value)}
          className={`min-h-10 min-w-11 rounded-full px-3 text-xs font-semibold tracking-wide transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F4D98A] ${language === value ? 'bg-[#D6B85A] text-[#171717]' : 'text-white/80 hover:bg-white/10 hover:text-white'}`}
        >
          {value.toUpperCase()}
        </button>
      ))}
    </div>
  );
}

export default function LanguageProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [language, updateLanguage] = useState<Language>('id');
  const pathname = usePathname();
  const isAdmin = pathname.startsWith('/admin');
  useEffect(() => {
    try {
      updateLanguage(
        localStorage.getItem('raho-language') === 'en' ? 'en' : 'id',
      );
    } catch {
      /* Storage may be disabled. */
    }
    const syncLanguage = (event: StorageEvent) => {
      if (event.key === 'raho-language')
        updateLanguage(event.newValue === 'en' ? 'en' : 'id');
    };
    window.addEventListener('storage', syncLanguage);
    return () => window.removeEventListener('storage', syncLanguage);
  }, []);
  const setLanguage = useCallback((value: Language) => {
    updateLanguage(value);
    try {
      localStorage.setItem('raho-language', value);
    } catch {
      /* Keep the in-memory choice. */
    }
  }, []);
  const activeLanguage = isAdmin ? 'id' : language;
  useEffect(() => {
    document.documentElement.lang = activeLanguage;
  }, [activeLanguage]);
  const context = useMemo(
    () => ({ language: activeLanguage, setLanguage }),
    [activeLanguage, setLanguage],
  );
  return (
    <LanguageContext.Provider value={context}>
      {children}
      {pathname === '/microsite' && (
        <div className="fixed right-4 top-4 z-[100] rounded-full bg-[#171717]">
          <LanguageSwitcher />
        </div>
      )}
    </LanguageContext.Provider>
  );
}
