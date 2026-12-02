import { Request, Response } from 'express';

export async function generateArticleTranslation(req: Request, res: Response): Promise<void> {
  const endpoint = process.env.TRANSLATION_API_URL;
  if (!endpoint) {
    res.status(503).json({error: 'Layanan terjemahan belum dikonfigurasi. Atur TRANSLATION_API_URL pada backend.'});
    return;
  }
  const { title, content, excerpt } = req.body;
  if (typeof title !== 'string' || typeof content !== 'string' || (excerpt !== undefined && typeof excerpt !== 'string') || !title.trim() || !content.trim() || title.length + content.length + (excerpt?.length || 0) > 100000) {
    res.status(400).json({error: 'Judul dan konten wajib diisi; maksimal 100.000 karakter.'});
    return;
  }
  try {
    const translate = async (q: string, format: 'html' | 'text') => {
      if (!q.trim()) return '';
      const response = await fetch(endpoint, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({q, source: 'id', target: 'en', format, ...(process.env.TRANSLATION_API_KEY ? {api_key: process.env.TRANSLATION_API_KEY} : {})}),
        signal: AbortSignal.timeout(60000),
      });
      if (!response.ok) throw new Error('Translation service failed');
      const result = await response.json() as {translatedText?: unknown};
      if (typeof result.translatedText !== 'string' || !result.translatedText.trim()) throw new Error('Invalid translation');
      return result.translatedText;
    };
    const [titleEn, contentEn, excerptEn] = await Promise.all([translate(title, 'text'), translate(content, 'html'), translate(excerpt || '', 'text')]);
    // Return an editable draft only. The existing Save action persists it.
    res.json({titleEn, contentEn, excerptEn});
  } catch {
    res.status(502).json({error: 'Terjemahan gagal dibuat. Periksa layanan terjemahan lalu coba lagi. Isian Anda tetap tersimpan di editor.'});
  }
}
