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


## Website language coverage

The public UI uses React `LocalizedText` and the `useLanguage` hook instead of DOM mutation. The dictionary includes reviewed spreadsheet translations and additional page-specific labels. Whitespace is normalised before lookup, and split headings, accessibility labels, placeholders, empty/error states, category labels and the canvas title are included. The ID/EN switch is integrated into the responsive navbar; the microsite has its own switch. The language preference persists across navigation/reloads and synchronises between tabs. Admin pages continue in Indonesian.

All public article entry points (cards, detail, related articles, home carousels and patient stories) select saved English fields. When an English excerpt is missing but English content exists, the summary is derived from that content. Article dates use the selected locale. If no English content is saved, the original article remains the fallback; the static UI dictionary cannot generate a translation of arbitrary database content. Configure the translation provider, generate a draft in Admin > Articles, review it, then save it.

Validation: run `npm run check:i18n` and `npx tsc --noEmit` in frontend. The regression checks cover dictionary entries, static label coverage, both language variants, public pages, article surfaces, dates, location states, accessibility labels and canvas rendering. New user-facing strings should use `LocalizedText` or `t` and have a corresponding dictionary entry.
