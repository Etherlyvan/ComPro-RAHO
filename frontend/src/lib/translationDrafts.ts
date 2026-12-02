import type { Article } from '@/types';
import { hasText, translationComplete } from './articleTranslation';

export type TranslationFields = {
  titleEn: string;
  contentEn: string;
  excerptEn: string;
};
export type TranslationDraft = TranslationFields & {
  articleId: string;
  sourceVersion: string;
  createdAt: string;
};
const draftKey = (id: string) => `raho-translation-draft:${id}`;

export function readTranslationDraft(
  article: Article,
  storage?: Pick<Storage, 'getItem'>,
): TranslationDraft | null {
  try {
    const raw = (storage ?? sessionStorage).getItem(draftKey(article.id));
    if (!raw) return null;
    const draft = JSON.parse(raw) as TranslationDraft;
    return draft.articleId === article.id &&
      draft.sourceVersion === article.updatedAt &&
      typeof draft.titleEn === 'string' &&
      typeof draft.contentEn === 'string' &&
      typeof draft.excerptEn === 'string' &&
      hasText(draft.titleEn) &&
      hasText(draft.contentEn)
      ? draft
      : null;
  } catch {
    return null;
  }
}

export function writeTranslationDraft(
  article: Article,
  fields: TranslationFields,
  storage?: Pick<Storage, 'setItem'>,
): TranslationDraft {
  if (
    !fields ||
    typeof fields.titleEn !== 'string' ||
    typeof fields.contentEn !== 'string' ||
    !hasText(fields.titleEn) ||
    !hasText(fields.contentEn) ||
    typeof fields.excerptEn !== 'string'
  ) {
    throw new Error('Hasil terjemahan tidak lengkap. Silakan coba lagi.');
  }
  // Keep previously edited English fields when completing a partial translation.
  const draft: TranslationDraft = {
    articleId: article.id,
    sourceVersion: article.updatedAt,
    createdAt: new Date().toISOString(),
    titleEn: hasText(article.titleEn) ? article.titleEn! : fields.titleEn,
    contentEn: hasText(article.contentEn)
      ? article.contentEn!
      : fields.contentEn,
    excerptEn: hasText(article.excerptEn)
      ? article.excerptEn!
      : fields.excerptEn,
  };
  try {
    (storage ?? sessionStorage).setItem(
      draftKey(article.id),
      JSON.stringify(draft),
    );
  } catch {
    throw new Error(
      'Penyimpanan draf browser penuh atau tidak tersedia. Periksa dan simpan draf yang sudah dibuat sebelum melanjutkan.',
    );
  }
  return draft;
}

export function removeTranslationDraft(id: string) {
  try {
    sessionStorage.removeItem(draftKey(id));
  } catch {
    /* Saving the article must still succeed. */
  }
}

export function pendingTranslations(
  articles: Article[],
  drafts: Record<string, TranslationDraft>,
) {
  return articles.filter(
    (article) =>
      !translationComplete(article) &&
      drafts[article.id]?.sourceVersion !== article.updatedAt,
  );
}

export type QueueProgress = {
  completed: number;
  total: number;
  succeeded: number;
  failed: number;
  currentTitle: string;
};
export async function runTranslationQueue(
  articles: Article[],
  generate: (article: Article) => Promise<void>,
  onProgress: (progress: QueueProgress) => void,
  cancelled: () => boolean,
  onError: (article: Article, error: unknown) => boolean,
) {
  const progress: QueueProgress = {
    completed: 0,
    total: articles.length,
    succeeded: 0,
    failed: 0,
    currentTitle: '',
  };
  for (const article of articles) {
    if (cancelled()) break;
    progress.currentTitle = article.title;
    onProgress({ ...progress });
    let stop = false;
    try {
      await generate(article);
      progress.succeeded++;
    } catch (error) {
      if (cancelled()) break;
      progress.failed++;
      stop = onError(article, error);
    }
    progress.completed++;
    onProgress({ ...progress });
    if (stop) break;
  }
  return progress;
}
