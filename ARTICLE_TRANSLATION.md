# Automatic article translation

Existing articles are detected in Admin > Articles. Filter by incomplete/complete English translation, open an article, and click **Buat Terjemahan Otomatis ID ? EN**. Generated title, summary, and HTML content are editable drafts; click the existing Save button after reviewing. Existing English fields require confirmation before replacement. Generation failures do not change the fields. This also works on new articles.

Backend configuration (server-side only):

```
TRANSLATION_API_URL=https://YOUR-LIBRETRANSLATE-SERVER/translate
TRANSLATION_API_KEY=YOUR_KEY_IF_REQUIRED
```

Use a LibreTranslate-compatible server with Indonesian (`id`) and English (`en`) language models installed. Requests preserve HTML using `format: html` for article bodies. The endpoint requires an authenticated admin token. No translation request is made until the admin clicks Generate. A missing service returns a configuration message; there is no placeholder translation.

Run `npx prisma migrate deploy` and `npx prisma generate` in backend before deploying the article translation fields. Restart backend after setting environment variables.

API reference: https://docs.libretranslate.com/api/operations/translate/
