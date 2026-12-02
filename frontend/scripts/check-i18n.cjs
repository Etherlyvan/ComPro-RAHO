// Run with: node scripts/check-i18n.cjs
// Compile project TS in memory to exercise real components without a running API.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');
const root = path.resolve(__dirname, '../src');
const cache = new Map();
const navigation = {
  permanentRedirect: (url) => {
    throw new Error('redirect:' + url);
  },
  usePathname: () => '/',
  useRouter: () => ({ replace() {}, push() {} }),
  useSearchParams: () => new URLSearchParams(),
};
function load(file) {
  if (!path.extname(file))
    file =
      ['.ts', '.tsx', '.json'].map((ext) => file + ext).find(fs.existsSync) ||
      file;
  if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'));
  if (cache.has(file)) return cache.get(file).exports;
  const mod = new Module(file, module);
  mod.filename = file;
  mod.paths = Module._nodeModulePaths(path.dirname(file));
  const original = mod.require.bind(mod);
  mod.require = (name) => {
    if (name === 'next/navigation') return navigation;
    if (name === 'next/link')
      return {
        __esModule: true,
        default: ({ children, ...props }) =>
          React.createElement('a', props, children),
      };
    if (name === 'next/image')
      return {
        __esModule: true,
        default: ({ priority, fill, unoptimized, ...props }) =>
          React.createElement('img', props),
      };
    if (name === 'next/script')
      return { __esModule: true, default: () => null };
    if (name.startsWith('@/')) return load(path.join(root, name.slice(2)));
    if (name.startsWith('.') && !/\.css$/.test(name))
      return load(path.resolve(path.dirname(file), name));
    return original(name);
  };
  cache.set(file, mod);
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
        resolveJsonModule: true,
      },
    }).outputText,
    file,
  );
  return mod.exports;
}
const { translateText } = load(path.join(root, 'lib/i18n.ts'));
const { LanguageContext, LocalizedText, localizeArticle } = load(
  path.join(root, 'components/LanguageProvider.tsx'),
);
const dictionary = load(path.join(root, 'lib/translations.json'));
function render(file, props = {}, language = 'en') {
  const Component = load(path.join(root, file)).default;
  return renderToStaticMarkup(
    React.createElement(
      LanguageContext.Provider,
      { value: { language, setLanguage() {} } },
      React.createElement(Component, props),
    ),
  );
}
let checks = 0;
function check(name, fn) {
  fn();
  checks++;
  console.log('PASS', name);
}
check('all dictionary entries translate and ID stays intact', () => {
  for (const [id, en] of Object.entries(dictionary)) {
    assert.equal(translateText(id, 'en'), en, id);
    assert.equal(translateText(id, 'id'), id);
  }
  assert.equal(
    translateText(
      '  Pulihkan\n  Keseimbangan. Perbarui Kualitas Hidup.  ',
      'en',
    ),
    ' Restore Balance. Renew Your Quality of Life. ',
  );
  assert.equal(translateText('Halaman 3', 'en'), 'Page 3');
});
const article = {
  id: 'test',
  title: 'Judul Indonesia',
  titleEn: 'English title',
  slug: 'test',
  content: '<p>Isi Indonesia</p>',
  contentEn: '<p>English content</p>',
  excerpt: 'Ringkasan Indonesia',
  excerptEn: 'English summary',
  imageUrl: null,
  author: 'Admin',
  category: 'penyakit',
  published: true,
  createdAt: '2026-01-15T12:00:00Z',
  updatedAt: '2026-01-16T12:00:00Z',
};
check(
  'article translation, empty HTML fallback and source preservation',
  () => {
    assert.equal(
      localizeArticle(article, 'en').content,
      '<p>English content</p>',
    );
    assert.equal(localizeArticle(article, 'id'), article);
    assert.equal(article.title, 'Judul Indonesia');
    assert.equal(
      localizeArticle({ ...article, excerptEn: null }, 'en').excerpt,
      null,
    );
    assert.equal(
      localizeArticle({ ...article, contentEn: '<p><br></p>' }, 'en').content,
      article.content,
    );
  },
);
check('navbar and language buttons in both languages', () => {
  const en = render('components/layout/Navbar.tsx'),
    id = render('components/layout/Navbar.tsx', {}, 'id');
  assert.match(en, /Health Articles/);
  assert.match(id, /Artikel Kesehatan/);
  assert.match(en, /aria-label="English" aria-pressed="true"/);
  assert.match(id, /aria-label="Bahasa Indonesia" aria-pressed="true"/);
});
check(
  'language switch and contact share a tightly spaced navbar action group',
  () => {
    const html = render('components/layout/Navbar.tsx');
    const actions = html.slice(html.indexOf('data-navbar-actions'));
    assert.match(actions, /items-center gap-2 sm:gap-3/);
    const languageIndex = actions.indexOf('aria-label="Website language"');
    const contactIndex = actions.indexOf('Contact Us');
    assert.ok(languageIndex >= 0 && contactIndex > languageIndex);
    assert.ok(
      !actions.slice(languageIndex, contactIndex).includes('justify-between'),
    );
  },
);
check('home, split headings and calls to action', () => {
  const en = render('app/page.tsx');
  assert.match(en, /Restore/);
  assert.match(en, /Balance\./);
  assert.match(en, /Your Quality of Life/);
  assert.match(en, /Book a Consultation/);
  assert.doesNotMatch(
    en,
    /Pulihkan|Kualitas Hidup|Kenapa Bergabung|Kisah-kisah|Konsultasi Sekarang/,
  );
});
check('about, partnership, contacts and microsite', () => {
  const about = render('app/tentang-kami/page.tsx');
  assert.match(about, /About Raho Club/);
  assert.doesNotMatch(
    about,
    /Komunitas yang|Terus Bertumbuh|Jaringan|Bertumbuh Bersama/,
  );
  assert.throws(() => render('app/partnership/page.tsx'), /redirect:/);
  assert.match(render('app/hubungi-kami/page.tsx'), /Contact Us/);
  const micro = render('app/microsite/page.tsx');
  assert.doesNotMatch(micro, /Hubungi Kami|Cabang &amp; Partnership/);
});
check(
  'article cards, home carousels and related cards use English content',
  () => {
    for (const file of [
      'components/artikel/ArticleCard.tsx',
      'components/home/KisahPasienSection.tsx',
      'components/home/ArtikelKesehatanSection.tsx',
      'components/home/HeroSection5.tsx',
      'components/home/SolusiSection.tsx',
      'components/home/TerapiPendukungSection.tsx',
    ]) {
      const en = render(file, { article, articles: [article] });
      assert.match(en, /English title/, file);
      assert.doesNotMatch(en, /Judul Indonesia|Ringkasan Indonesia/, file);
    }
    const card = render('components/artikel/ArticleCard.tsx', { article });
    assert.match(card, /Jan/);
    assert.match(card, /min read/);
  },
);
check(
  'testimonial summaries are complete and escaped entities display as text',
  () => {
    const summary =
      'I&#39;m sharing my experience. ' +
      'A complete patient summary. '.repeat(15) +
      'THE END OF THE SUMMARY';
    const html = render('components/home/KisahPasienSection.tsx', {
      articles: [{ ...article, excerptEn: summary }],
    });
    assert.match(html, /THE END OF THE SUMMARY/);
    assert.doesNotMatch(html, /&amp;#39;/);
    assert.match(html, /I&#x27;m sharing my experience/);
    const fallback = render('components/home/KisahPasienSection.tsx', {
      articles: [
        {
          ...article,
          excerptEn: null,
          contentEn:
            '<p>First sentence.</p><p>The entire fallback content.</p>',
        },
      ],
    });
    assert.match(fallback, /The entire fallback content/);
  },
);
check('article detail and dates use English', () => {
  const en = render('components/artikel/ArticleDetailClient.tsx', {
    initialArticle: article,
    initialRelatedArticles: [],
  });
  assert.match(en, /English title/);
  assert.match(en, /English content/);
  assert.match(en, /January/);
  assert.match(en, /Article Information/);
  assert.doesNotMatch(en, /Judul Indonesia|Januari|Info Artikel/);
  const id = render(
    'components/artikel/ArticleDetailClient.tsx',
    { initialArticle: article, initialRelatedArticles: [] },
    'id',
  );
  assert.match(id, /Judul Indonesia/);
  assert.match(id, /Januari/);
});
check('location search placeholder and empty state', () => {
  const html = render('components/tentang-kami/PartnerNetworkSection.tsx', {
    locations: [],
  });
  assert.match(html, /Search by city or partner name/);
  assert.doesNotMatch(html, /Cari kota|Informasi lokasi segera hadir/);
});
check('canvas title follows language', () => {
  const { drawBackgroundTexture } = load(
    path.join(root, 'components/home/LiquidGlassShaders.ts'),
  );
  const drawn = [];
  const ctx = {
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    save() {},
    restore() {},
    fillRect() {},
    fillText(text) {
      drawn.push(text);
    },
    measureText: () => ({ width: 100 }),
  };
  drawBackgroundTexture(ctx, 1200, 800, { language: 'en' });
  assert.ok(drawn.includes('What Is'));
  assert.ok(drawn.includes('Nanobubble Technology?'));
  assert.ok(!drawn.includes('Apa Itu'));
});
check('static translated labels have dictionary coverage', () => {
  const unchanged = new Set([
    'Email',
    'Website',
    'Instagram',
    'Tiktok',
    'TikTok',
    'LinkedIn',
    'Raho Premier',
    'Read More',
    'IMI',
    'INOVASI MOLEKULER',
    'INDONESIA',
    'Verified Patient',
    '5K+',
    'Raho Club',
    'Health Talk',
    'Webinar',
    'incididunt ut labore et dolore magna aliqua.',
    'et dolore magna aliqua.',
    'ut labore et dolore magna aliqua.',
  ]);
  function walk(dir) {
    for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
      const file = path.join(dir, item.name);
      if (item.isDirectory()) {
        if (item.name !== 'admin') walk(file);
        continue;
      }
      if (!file.endsWith('.tsx') || file.endsWith('LanguageProvider.tsx'))
        continue;
      const sf = ts.createSourceFile(
        file,
        fs.readFileSync(file, 'utf8'),
        ts.ScriptTarget.Latest,
        true,
        ts.ScriptKind.TSX,
      );
      function visit(node) {
        if (
          ts.isJsxSelfClosingElement(node) &&
          node.tagName.getText(sf) === 'LocalizedText'
        ) {
          const prop = node.attributes.properties.find(
            (p) => p.name?.text === 'value',
          );
          const expr = prop?.initializer?.expression;
          if (expr && ts.isStringLiteral(expr)) {
            const key = expr.text.replace(/\s+/g, ' ').trim();
            if (
              /[A-Za-z]/.test(key) &&
              !unchanged.has(key) &&
              !key.startsWith('Lorem ipsum') &&
              !key.startsWith('This section is temporarily')
            ) {
              assert.ok(
                dictionary[key],
                `Missing translation in ${file}: ${key}`,
              );
            }
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(sf);
    }
  }
  walk(root);
});
check('dynamic accessibility labels and location states', () => {
  assert.equal(translateText('Ke halaman 2', 'en'), 'Go to page 2');
  assert.equal(
    translateText('Ke kelompok artikel 3', 'en'),
    'Go to article group 3',
  );
  const location = {
    id: 'location',
    name: 'Test Clinic',
    city: 'Jakarta',
    address: 'Test address',
    phone: '62812345678',
    category: 'partnership',
    sortOrder: 0,
    mapUrl: null,
    imageUrl: null,
  };
  const html = render('components/tentang-kami/PartnerNetworkSection.tsx', {
    locations: [location],
  });
  assert.match(html, /Contact Test Clinic/);
  assert.match(html, /View Test Clinic on Maps/);
  const error = render('components/tentang-kami/PartnerNetworkSection.tsx', {
    locations: [],
    error: true,
    onRetry() {},
  });
  assert.match(error, /Partner locations could not be loaded/);
  assert.match(error, /Try Again/);
});
check('supporting sections and footer contain translated text nodes', () => {
  const sections = [
    'home/NanoBubbleFeatureSection',
    'home/NanoBubbleInfoSection',
    'home/HeroSection2',
    'home/HeroSection3',
    'home/ProgramJourneySection',
    'home/ProfessionalTeamSection',
    'tentang-kami/UmumSection',
    'tentang-kami/PartnershipOverviewSection',
    'tentang-kami/PelayananSection',
    'tentang-kami/TeknologiSection',
    'tentang-kami/TabNavigation',
    'layout/Footer',
    'layout/CTASection',
  ];
  for (const section of sections) {
    const html = render(`components/${section}.tsx`, {
      locations: [],
      activeTab: 'umum',
      onTabClick() {},
    });
    for (const match of html.matchAll(/>([^<>]+)</g)) {
      const text = match[1]
        .replace(/&amp;/g, '&')
        .replace(/&#x27;/g, "'")
        .replace(/&quot;/g, '"')
        .trim();
      if (dictionary[text] && dictionary[text] !== text)
        assert.fail(`Untranslated text in ${section}: ${text}`);
    }
  }
});
console.log(
  `${checks} checks passed; ${Object.keys(dictionary).length} dictionary entries verified.`,
);
