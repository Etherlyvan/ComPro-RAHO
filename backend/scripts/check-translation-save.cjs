const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const file = path.resolve(
  __dirname,
  '../src/controllers/articleTranslationController.ts',
);
let stored,
  failDatabase = false;
const articleApi = {
  async findUnique() {
    if (failDatabase) throw Error('database');
    return stored ? { ...stored } : null;
  },
  async updateMany({ where, data }) {
    if (
      !stored ||
      where.id !== stored.id ||
      where.updatedAt.toISOString() !== stored.updatedAt
    )
      return { count: 0 };
    assert.deepEqual(Object.keys(data).sort(), [
      'contentEn',
      'excerptEn',
      'titleEn',
    ]);
    stored = { ...stored, ...data, updatedAt: '2026-12-02T02:00:00.000Z' };
    return { count: 1 };
  },
};
const mod = new Module(file, module);
mod.filename = file;
mod.paths = Module._nodeModulePaths(path.dirname(file));
const original = mod.require.bind(mod);
mod.require = (name) =>
  name === '@prisma/client'
    ? {
        PrismaClient: class {
          article = articleApi;
        },
      }
    : original(name);
mod._compile(
  ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
    },
  }).outputText,
  file,
);
const { saveArticleTranslation } = mod.exports;
const source = {
  id: 'a',
  title: 'Judul Indonesia',
  content: '<p>Isi Indonesia</p>',
  slug: 'artikel',
  published: true,
  updatedAt: '2026-12-02T01:00:00.000Z',
};
const body = {
  titleEn: 'English title',
  contentEn: '<p>English body</p>',
  excerptEn: 'English summary',
  sourceVersion: source.updatedAt,
  published: false,
  title: 'Must not be saved',
};
async function run(data) {
  const result = { code: 200 };
  const res = {
    status(code) {
      result.code = code;
      return this;
    },
    json(data) {
      result.data = data;
      return this;
    },
  };
  await saveArticleTranslation({ params: { id: 'a' }, body: data }, res);
  return result;
}
async function main() {
  stored = { ...source };
  const good = await run(body);
  assert.equal(good.code, 200);
  assert.equal(good.data.titleEn, body.titleEn);
  assert.equal(stored.published, true);
  assert.equal(stored.title, source.title);
  assert.equal(stored.content, source.content);
  assert.equal(stored.slug, source.slug);
  const stale = await run({ ...body, titleEn: 'stale' });
  assert.equal(stale.code, 409);
  assert.equal(stored.titleEn, body.titleEn);
  for (const invalid of [
    { ...body, sourceVersion: 'invalid' },
    { ...body, titleEn: '' },
    { ...body, contentEn: '<p><br></p>' },
    { ...body, excerptEn: 42 },
  ])
    assert.equal((await run(invalid)).code, 400);
  stored = null;
  assert.equal((await run(body)).code, 404);
  failDatabase = true;
  assert.equal((await run(body)).code, 500);
  console.log(
    'PASS translation-only save, Indonesian/publication preservation, stale draft conflict, validation, missing article and database error',
  );
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
