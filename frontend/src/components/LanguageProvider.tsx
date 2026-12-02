'use client';
import { createContext, useContext, useEffect, useState } from 'react';
import dictionary from '@/lib/translations.json';
import { usePathname } from 'next/navigation';
import { Article } from '@/types';
const LanguageContext = createContext<'id' | 'en'>('id');
export function useLocalizedArticle(article: Article): Article {
 const language = useContext(LanguageContext);
 return language === 'en' ? {...article, title: article.titleEn?.trim() || article.title, content: article.contentEn?.replace(/<[^>]*>/g, '').trim() ? article.contentEn : article.content, excerpt: article.excerptEn?.trim() || article.excerpt} : article;
}
export default function LanguageProvider({children}: {children: React.ReactNode}) {
 const [language, setLanguage] = useState<'id'|'en'>('id');
 const pathname = usePathname();
 useEffect(() => { setLanguage(localStorage.getItem('raho-language') === 'en' ? 'en' : 'id'); }, []);
 useEffect(() => {
  document.documentElement.lang = language;
  if (pathname.startsWith('/admin')) return;
  const originals = new Map<Text,string>();
  const dict = dictionary as Record<string,string>;
  const translate = () => {
   const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
   let node: Node | null;
   while ((node = walker.nextNode())) {
    const text = node as Text;
    if (text.parentElement?.closest('script,style,textarea,input,[data-language-switch]')) continue;
    const original = originals.get(text) ?? text.data;
    const translated = dict[original.trim()];
    if (language === 'en' && translated && text.data !== translated) { originals.set(text,original); text.data = translated; }
   }
  };
  translate();
  const observer = new MutationObserver(translate);
  observer.observe(document.body,{subtree:true,childList:true,characterData:true});
  return () => { observer.disconnect(); originals.forEach((value,node) => { if(node.isConnected) node.data=value; }); };
 }, [language,pathname]);
 return <LanguageContext.Provider value={language}>{children}{!pathname.startsWith('/admin') && <div data-language-switch className="fixed bottom-5 left-5 z-[100] rounded-lg bg-white p-2 shadow-lg border" role="group" aria-label="Bahasa / Language">{(['id','en'] as const).map(value => <button key={value} aria-pressed={language === value} className={`px-3 py-2 rounded ${language === value ? 'bg-black text-white' : 'text-black'}`} onClick={() => {localStorage.setItem('raho-language',value); setLanguage(value);}}>{value.toUpperCase()}</button>)}</div>}</LanguageContext.Provider>;
}
