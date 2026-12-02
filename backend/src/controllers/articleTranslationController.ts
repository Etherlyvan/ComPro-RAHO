import { Request, Response } from 'express';
import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();
const hasText = (value: string) =>
  Boolean(
    value
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;|&#160;/g, ' ')
      .trim(),
  );

// Save only English fields, without changing Indonesian content or publication status.
export async function saveArticleTranslation(
  req: Request,
  res: Response,
): Promise<void> {
  const { titleEn, contentEn, excerptEn, sourceVersion } = req.body;
  if (
    typeof titleEn !== 'string' ||
    typeof contentEn !== 'string' ||
    typeof excerptEn !== 'string' ||
    !hasText(titleEn) ||
    !hasText(contentEn) ||
    titleEn.length + contentEn.length + excerptEn.length > 100000 ||
    typeof sourceVersion !== 'string' ||
    !Number.isFinite(Date.parse(sourceVersion))
  ) {
    res
      .status(400)
      .json({
        error: 'Draf terjemahan tidak lengkap atau versi artikel tidak valid.',
      });
    return;
  }
  try {
    const existing = await prisma.article.findUnique({
      where: { id: req.params.id },
    });
    if (!existing) {
      res.status(404).json({ error: 'Artikel tidak ditemukan.' });
      return;
    }
    const updated = await prisma.article.updateMany({
      where: { id: req.params.id, updatedAt: new Date(sourceVersion) },
      data: { titleEn: titleEn.trim(), contentEn, excerptEn: excerptEn.trim() },
    });
    if (updated.count !== 1) {
      res
        .status(409)
        .json({
          error:
            'Artikel sudah berubah sejak draf dibuat. Muat ulang daftar dan buat atau periksa terjemahan terbaru.',
        });
      return;
    }
    const article = await prisma.article.findUnique({
      where: { id: req.params.id },
    });
    res.json(article);
  } catch {
    res
      .status(500)
      .json({
        error:
          'Terjemahan belum dapat disimpan. Draf tetap tersedia; silakan coba lagi.',
      });
  }
}
