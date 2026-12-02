# Automatic article translation

## Included translation engine setup

The repository includes a LibreTranslate container with Indonesian and English models. The local Compose profile binds it only to `127.0.0.1:5100`. Production keeps it on the internal Docker network without publishing a port. Model downloads are persisted in a named volume; wait for the container to become healthy on first startup.

For local npm development, start Docker Desktop, then run from the repository root:

```sh
docker compose --profile translation up -d translation
docker compose --profile translation ps translation
```

Set `TRANSLATION_API_URL=http://127.0.0.1:5100/translate` in `backend/.env`, leave `TRANSLATION_API_KEY` empty for the included private engine, and restart the npm backend. These local values have been added to this workspace without replacing existing settings. A reusable template is in `backend/.env.translation.example`.

For production Docker, run on the deployment server:

```sh
docker compose -f docker-compose.prod.yml up -d translation
docker compose -f docker-compose.prod.yml ps translation
docker compose -f docker-compose.prod.yml up -d --force-recreate backend
```

Production Compose now explicitly passes `TRANSLATION_API_URL` and `TRANSLATION_API_KEY` to the backend. Its default is `http://translation:5000/translate`. Editing `backend/.env` alone does not configure the production runner image. Hosted compatible providers can override these variables through the root Compose `.env` before recreating the backend.

Test with non-article sample text before generating drafts:

```powershell
Invoke-RestMethod -Uri http://127.0.0.1:5100/translate -Method Post -ContentType application/json -Body '{"q":"Selamat pagi","source":"id","target":"en","format":"text"}'
```

References: [LibreTranslate installation](https://docs.libretranslate.com/guides/installation/) and [official Compose example](https://github.com/LibreTranslate/LibreTranslate/blob/main/docker-compose.yml).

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


## Admin list translation buttons

Admin > Articles now has a **Translate ke EN** button for each incomplete article, and **Translate Semua yang Belum Lengkap** for all incomplete articles across categories. The bulk action skips complete articles and valid pending drafts. It processes one article at a time, reports progress and errors, and supports cancellation. Configuration, authentication, rate-limit and browser-storage failures stop the batch; completed drafts remain available. Missing service configuration is reported by the existing backend endpoint.

Generated drafts live in `sessionStorage` in the current browser tab. They are not saved to the database or shown publicly until reviewed and saved. Click **Periksa Draf** to load a draft into the rich-text editor, edit it, and click **Simpan Artikel**. Existing non-empty English fields are preserved when completing partial translations. Closing the tab clears temporary drafts. If the article has changed since generation, its old draft is rejected using the article version (`updatedAt`). Successful article saves remove the temporary draft. No automatic publishing or publication-status changes occur during generation.

Run `npm run check:translations` in frontend to verify draft persistence, stale-version handling, manual English preservation, queue sequencing, error handling, cancellation and storage limits.


## Publishing saved English fields

Generating a draft does not save it to the article. After reviewing the generated drafts in Admin > Articles, use **Simpan Semua Draf ke Artikel** to save English fields in a batch. Alternatively, open **Periksa Draf**, edit the text and use the editor's existing Save button. English can still be edited after saving. Only already-published articles become visible publicly; saving a translation never changes the original publication status or Indonesian content.

Batch saving uses authenticated `PATCH /api/articles/:id/translation` with the draft's `sourceVersion`. It updates only `titleEn`, `contentEn` and `excerptEn`. A stale draft returns 409 instead of overwriting a newer edit. Successful saves remove temporary drafts. Article API reads and server-side article fetches bypass caches, and the public listing refreshes when the selected language changes.

The ID/EN switch is grouped directly beside Contact Us in the desktop navbar. Both use a shared flex group with a small fixed gap rather than separate `justify-between` slots.

Deploy both backend and frontend images for these changes. Backend regression check: `npm run check:translation-save`; frontend checks: `npm run check:i18n` and `npm run check:translations`.


## Editor recovery

The rich-text editor has an isolated error boundary: if its lazy-loaded module or render fails, the article form stays available with an editable HTML textarea containing the current value. Indonesian and English editor values stay separate. The fallback does not automatically save or reload the page. The admin article route also has retry/reload navigation instead of a generic white error screen. Failed API loads display a retry panel instead of an empty edit form, and unavailable browser storage is handled explicitly.

The obsolete standalone `bullet` format was removed for Quill 2; bulleted lists remain available through the `list` format and toolbar. `npm run check:editor` mounts both real editors in a DOM test, checks independent editing and StrictMode cleanup, and simulates a failed editor module to verify fallback editing and content preservation. This is a regression/recovery test, not proof of a specific production crash cause.
