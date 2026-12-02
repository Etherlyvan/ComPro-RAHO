const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const { JSDOM } = require('jsdom');
const dom = new JSDOM(
  '<!doctype html><html><body><div id="root"></div></body></html>',
  { url: 'http://localhost', pretendToBeVisual: true },
);
for (const name of [
  'window',
  'document',
  'Node',
  'Element',
  'HTMLElement',
  'Text',
  'MutationObserver',
  'DOMParser',
])
  global[name] = dom.window[name];
global.getComputedStyle = dom.window.getComputedStyle.bind(dom.window);
Object.defineProperty(global, 'navigator', {
  value: dom.window.navigator,
  configurable: true,
});
global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(
  dom.window,
);
global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
global.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.Range.prototype.getBoundingClientRect = () => ({
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  width: 0,
  height: 0,
});
dom.window.Range.prototype.getClientRects = () => [];
const normalise = (value) => value.replace(/&nbsp;/g, ' ');
const React = require('react');
const { createRoot } = require('react-dom/client');
const { Simulate } = require('react-dom/test-utils');
function loadEditor(Editor) {
  const file = path.resolve(
    __dirname,
    '../src/components/Shared/RichTextEditor.tsx',
  );
  const mod = new Module(file, module);
  mod.filename = file;
  mod.paths = Module._nodeModulePaths(path.dirname(file));
  const original = mod.require.bind(mod);
  mod.require = (name) =>
    name === 'next/dynamic'
      ? { __esModule: true, default: () => Editor }
      : name.endsWith('.css')
        ? {}
        : original(name);
  mod._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX,
        esModuleInterop: true,
      },
    }).outputText,
    file,
  );
  return mod.exports.default;
}
async function main() {
  const { default: ReactQuill, Quill } = await import('react-quill-new');
  const RichTextEditor = loadEditor(ReactQuill);
  const root = createRoot(document.getElementById('root'));
  let values;
  function Form({ Editor = RichTextEditor }) {
    const [form, setForm] = React.useState({
      id: '<h2>Judul</h2><p>Isi Indonesia</p>',
      en: '<p>English article</p>',
    });
    values = form;
    return React.createElement(
      'div',
      null,
      ...['id', 'en'].map((key) =>
        React.createElement(Editor, {
          key,
          value: form[key],
          onChange: (value) =>
            setForm((current) => ({ ...current, [key]: value })),
          placeholder: key,
        }),
      ),
    );
  }
  await React.act(async () => {
    root.render(
      React.createElement(React.StrictMode, null, React.createElement(Form)),
    );
    await new Promise((resolve) => setTimeout(resolve, 100));
  });
  assert.equal(document.querySelectorAll('.ql-editor').length, 2);
  assert.equal(document.querySelectorAll('.ql-toolbar').length, 2);
  const editors = [...document.querySelectorAll('.ql-container')].map(
    (element) => Quill.find(element),
  );
  await React.act(async () => {
    editors[0].setText('Updated Indonesian content\n');
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
  assert.match(normalise(values.id), /Updated Indonesian content/);
  assert.match(normalise(values.en), /English article/);
  await React.act(async () => {
    editors[1].setText('Updated English content\n');
    await new Promise((resolve) => setTimeout(resolve, 25));
  });
  assert.match(normalise(values.en), /Updated English content/);
  assert.match(normalise(values.id), /Updated Indonesian content/);
  console.log(
    'PASS both editors mount in StrictMode without duplicate toolbars; editing ID and EN independently preserves the other language',
  );
  await React.act(async () => root.unmount());
  const FailingEditor = loadEditor(() => {
    throw Error('Simulated failed editor chunk');
  });
  const fallbackRoot = createRoot(document.getElementById('root'));
  const oldError = console.error;
  console.error = () => {};
  try {
    await React.act(async () =>
      fallbackRoot.render(React.createElement(Form, { Editor: FailingEditor })),
    );
  } finally {
    console.error = oldError;
  }
  const areas = document.querySelectorAll('textarea');
  assert.equal(areas.length, 2);
  assert.match(areas[0].value, /Isi Indonesia/);
  assert.match(areas[1].value, /English article/);
  assert.equal(document.querySelectorAll('[role="alert"]').length, 2);
  await React.act(async () =>
    Simulate.change(areas[1], {
      target: { value: '<p>Edited in fallback</p>' },
    }),
  );
  assert.equal(values.en, '<p>Edited in fallback</p>');
  assert.match(normalise(values.id), /Isi Indonesia/);
  console.log(
    'PASS failed editor uses editable fallback without blanking form or losing ID/EN content',
  );
  await React.act(async () => fallbackRoot.unmount());
  dom.window.close();
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
