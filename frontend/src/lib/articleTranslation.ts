import { Article } from '@/types';
export function hasText(value?: string | null) {
  return Boolean(value?.replace(/<[^>]*>/g, '').replace(/&nbsp;|&#160;/g, ' ').trim());
}
export function translationComplete(article: Article) {
  return hasText(article.titleEn) && hasText(article.contentEn) && (!hasText(article.excerpt) || hasText(article.excerptEn));
}
