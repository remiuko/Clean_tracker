// Finds places where one part of the tracker reaches into another.
// separation.json lists every one that is left. A new one fails this test, and a fixed one has to come off
// the list, so it only gets shorter. Give an entry a reason instead of "to fix" to keep it on purpose.
// After fixing some: node tests/separation.mjs --prune
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { parse } from './vendor/acorn@8.15.0/acorn.mjs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const isNode = (value) => typeof value?.type === 'string';
const children = (node) =>
  Object.values(node).flatMap((value) => (Array.isArray(value) ? value : [value]).filter(isNode));
const isFunction = (node) => /Function/.test(node.type);

/** Names that a declaration or assignment target introduces or writes to. */
function names(target) {
  switch (target?.type) {
    case 'Identifier': return [target.name];
    case 'ObjectPattern': return target.properties.flatMap((p) => names(p.value ?? p.argument));
    case 'ArrayPattern': return target.elements.flatMap(names);
    case 'AssignmentPattern': return names(target.left);
    case 'RestElement': return names(target.argument);
    default: return [];
  }
}

/** Names declared directly in a scope. `var` belongs to the nearest function. */
function declared(scope) {
  const found = new Set(isFunction(scope) ? scope.params.flatMap(names) : []);
  if (scope.type === 'CatchClause') names(scope.param).forEach((n) => found.add(n));
  if (/Expression$/.test(scope.type) && scope.id) found.add(scope.id.name);
  const wholeFunction = isFunction(scope) || scope.type === 'Program';
  (function visit(node, direct) {
    for (const child of children(node)) {
      if (child.type === 'VariableDeclaration' && (child.kind === 'var' ? wholeFunction : direct))
        child.declarations.flatMap((d) => names(d.id)).forEach((n) => found.add(n));
      if (/^(Function|Class)Declaration$/.test(child.type) && direct && child.id) found.add(child.id.name);
      if (child.type === 'ImportDeclaration') child.specifiers.forEach((s) => found.add(s.local.name));
      if (isFunction(child)) continue;
      const sameScope = child.type === 'VariableDeclaration' || /^Export/.test(child.type) ||
        (isFunction(scope) && child === scope.body);
      visit(child, direct && sameScope);
    }
  })(scope, true);
  return found;
}

/** How a file uses names it does not declare: replaced, changed (a property is set) and read. */
function outsideUses(program) {
  const replaced = new Set(), changed = new Set(), read = new Set();
  (function visit(node, scopes) {
    if (isFunction(node) || /^(Program|BlockStatement|CatchClause|For\w*Statement|SwitchStatement|Class\w+|StaticBlock)$/.test(node.type))
      scopes = [...scopes, declared(node)];
    const outside = (name) => !scopes.some((s) => s.has(name));
    const target = node.type === 'AssignmentExpression' ? node.left :
      node.type === 'UpdateExpression' || (node.type === 'UnaryExpression' && node.operator === 'delete') ? node.argument :
      /^For(In|Of)Statement$/.test(node.type) && node.left.type !== 'VariableDeclaration' ? node.left : null;
    for (const name of names(target)) if (outside(name)) replaced.add(name);
    if (target?.type === 'MemberExpression') {
      let base = target.object, path = target.computed ? null : target.property.name;
      while (base.type === 'MemberExpression') {
        path = base.computed ? null : base.property.name;
        base = base.object;
      }
      if (base.name === 'window') {
        if (path && target.object === base) replaced.add(path);
        else if (path) changed.add(path);
      } else if (base.type === 'Identifier' && outside(base.name)) changed.add(base.name);
    }
    if (node.type === 'Identifier' && outside(node.name)) read.add(node.name);
    if (node.type === 'MemberExpression') {
      visit(node.object, scopes);
      if (node.computed) visit(node.property, scopes);
      else if (node.object.name === 'window') read.add(node.property.name);
    } else if (/^(Property|MethodDefinition|PropertyDefinition)$/.test(node.type)) {
      if (node.computed) visit(node.key, scopes);
      if (node.value) visit(node.value, scopes);
    } else for (const child of children(node)) visit(child, scopes);
  })(program, []);
  return { replaced, changed, read };
}

/** Files in one screen, visual or theme folder are one part. Every other file is its own. */
const partOf = (file) => file.match(/^js\/(?:screens|visuals|themes)\/[^/]+\//)?.[0] ?? file;

/** Links between scripts. sources maps a file to { code, module }, in load order. */
export function scriptLinks(sources) {
  const owners = new Map(), parsed = [], keys = new Map();
  for (const [file, { code, module }] of Object.entries(sources)) {
    const program = parse(code, { ecmaVersion: 'latest', sourceType: module ? 'module' : 'script' });
    const uses = outsideUses(program);
    parsed.push([file, uses]);
    if (!module) for (const name of declared(program)) owners.set(name, owners.get(name) ?? file);
    for (const [, key] of code.matchAll(/['"`]((?:shelf|ct)\.[\w.\-]*\w)['"`]/g))
      if (!/\.(js|css)$/.test(key)) keys.set(key, (keys.get(key) ?? new Set()).add(file));
  }
  // A name that is only ever set on window belongs to the first file that sets it.
  for (const [file, { replaced }] of parsed)
    for (const name of replaced) if (!owners.has(name)) owners.set(name, file);
  const links = (kind, verb) => parsed.flatMap(([file, uses]) => [...uses[kind]].flatMap((name) => {
    const owner = owners.get(name);
    return owner && partOf(owner) !== partOf(file) ? [`${file} ${verb} ${name} from ${owner}`] : [];
  })).sort();
  const needs = new Set(parsed.flatMap(([file, { read }]) =>
    [...read].map((name) => owners.get(name)).filter((o) => o && o !== file).map((o) => `${file} ${o}`)));
  const files = Object.keys(sources);
  return {
    'variables replaced by another file': links('replaced', 'replaces'),
    'objects changed by another file': links('changed', 'changes'),
    'files that need each other': files.flatMap((a, i) => files.slice(i + 1)
      .filter((b) => partOf(a) !== partOf(b) && needs.has(`${a} ${b}`) && needs.has(`${b} ${a}`)).map((b) => `${a} and ${b}`)).sort(),
    'saved settings used by several files': [...keys].filter(([, used]) => new Set([...used].map(partOf)).size > 1)
      .map(([key, used]) => `${key} in ${[...used].sort().join(', ')}`).sort(),
    'styles written inside scripts': files.filter((f) => /createElement\(['"]style['"]\)/.test(sources[f].code))
      .map((f) => `${f} adds a style sheet`),
  };
}

// Each area and the folder in js/screens/ that styles it. Any other file that styles it is on the list.
const AREAS = {
  navigation: [/#nav\b|\.nl\b/, 'navigation'],
  library: [/#lib\b|#list\b|#tabs\b|\.find\b|#stats\b/, 'library'],
  'title page': [/#page\b/, 'title-page'],
  Showcase: [/#sc\b|#sc_|\.sc-/, 'showcase'],
  'edit form': [/#dlg\b/, 'edit-form'],
  settings: [/#me\b|#um_dlg\b/, 'settings'],
  reviews: [/#reviews\b|#review-editor\b|\.rv|\.rs-/, 'reviews'],
  rankings: [/#arena|#ar_|\.ar-/, 'rankings'],
  'page backdrop': [/#pgbg\b|#theme_bg\b/, 'showcase'],
};

export function styleLinks(sheets) {
  const found = [], important = [];
  for (const [file, css] of Object.entries(sheets)) {
    const code = css.replace(/\/\*[\s\S]*?\*\//g, ''), areas = new Map();
    const theme = file.match(/^js\/themes\/([^/]+)\//)?.[1];
    for (const [, selector] of code.matchAll(/([^{};]+)\{/g))
      if (!/^\s*@/.test(selector))
        for (const [area, [pattern, folder]] of Object.entries(AREAS))
          if (!theme && pattern.test(selector) && !file.startsWith(`js/screens/${folder}/`)) areas.set(area, (areas.get(area) ?? 0) + 1);
    found.push(...[...areas.keys()].map((area) => `${file} styles the ${area}`));
    const count = code.match(/!\s*important/g)?.length;
    if (count) important.push([file, count]);
  }
  return { found: found.sort(), important: Object.fromEntries(important) };
}

const splitSelectors = (text) => {
  const parts = [''];
  let depth = 0;
  for (const c of text) {
    depth += c === '(' ? 1 : c === ')' ? -1 : 0;
    if (c === ',' && !depth) parts.push('');
    else parts[parts.length - 1] += c;
  }
  return parts.map((part) => part.trim());
};

/** Selectors in a theme's file that would also apply in other themes. */
export function outsideTheme(css, name) {
  const found = [], stack = [];
  const own = new RegExp(`data-skin=['"]?${name}\\b|data-plate=['"]?${name}\\b|data-set=`);
  for (const [, text, end] of css.matchAll(/([^{};]*)([{};])/g)) {
    if (end === '}') { stack.pop(); continue; }
    if (end === ';') continue;
    const selector = text.trim(), rule = !selector.startsWith('@');
    if (rule && !stack.includes('rule') && !stack.some((s) => /^@(keyframes|font-face)/.test(s)))
      for (const part of splitSelectors(selector)) if (!own.test(part)) found.push(part);
    stack.push(rule ? 'rule' : selector);
  }
  return found;
}

test('reaching into another file is found, and local names are not', () => {
  const found = scriptLinks({
    'a.js': { code: 'let list=[],open=false;const go=()=>{open=true;f()};' },
    'b.js': { code: 'function f(list){list=1;list.x=1;{let open;open=2}for(const open of []){}}list=[];open++;window.go=1;list[0].x=2;window.tool={}' },
    'c.js': { code: '(()=>{let open;[open]=[1]})();({list}={});tool.y=1;const o={go:1};o.list=2;localStorage["shelf.a"]="shelf.b"' },
    'd.js': { code: 'localStorage.getItem("shelf.a")' },
  });
  assert.deepEqual(found['variables replaced by another file'], [
    'b.js replaces go from a.js', 'b.js replaces list from a.js', 'b.js replaces open from a.js',
    'c.js replaces list from a.js',
  ]);
  assert.deepEqual(found['objects changed by another file'], ['b.js changes list from a.js', 'c.js changes tool from b.js']);
  assert.deepEqual(found['files that need each other'], ['a.js and b.js']);
  assert.deepEqual(found['saved settings used by several files'], ['shelf.a in c.js, d.js']);
  assert.deepEqual(styleLinks({ 'x.css': '/* #nav{} */@media(x){#list a,.q{color:red!important}}' }),
    { found: ['x.css styles the library'], important: { 'x.css': 1 } });
  assert.deepEqual(styleLinks({ 'js/screens/library/a.css': '#list a,#page b{color:red}' }).found,
    ['js/screens/library/a.css styles the title page']);
  assert.deepEqual(outsideTheme("@media (x){html[data-skin='a'] b{color:red;& i{top:0}}html .c{top:1px}}", 'a'), ['html .c']);
});

test('a theme only changes the page while it is on', () => {
  const { THEMES_LIST } = runInNewContext(read('js/themes/list.js') + ';({THEMES_LIST})', { self: {} });
  for (const { name } of THEMES_LIST) {
    const css = read(`js/themes/${name}/theme.css`).replace(/\/\*[\s\S]*?\*\/|"[^"]*"|'data:[^']*'/g, '');
    assert.deepEqual(outsideTheme(css, name), [], `js/themes/${name}/theme.css: start these with html[data-skin='${name}']`);
  }
});

test('every link between parts is on the list', () => {
  const html = read('index.html'), sources = {}, sheets = {};
  const themeFiles = runInNewContext(read('js/themes/list.js') + ';themeFiles', { self: {} });
  for (const [tag, file] of html.matchAll(/<script\b[^>]*\bsrc="(js\/[^"?]+)[^>]*>/g)) {
    if (file.includes('/vendor/')) continue;
    sources[file] = { code: read(file), module: tag.includes('type="module"') };
    // This one adds a script for each effect and background.
    if (file === 'js/visuals/list.js')
      for (const path of runInNewContext(read(file) + ';visualScripts()', { self: {} }))
        sources[path.split('?')[0]] = { code: read(path.split('?')[0]), module: false };
    // And this one a script and a style sheet for each theme.
    if (file === 'js/themes/list.js')
      for (const path of themeFiles('js')) sources[path.split('?')[0]] = { code: read(path.split('?')[0]), module: false };
  }
  for (const [, file] of html.matchAll(/<link\b[^>]*\bhref="((?:css|js)\/[^"?]+\.css)/g)) sheets[file] = read(file);
  for (const path of themeFiles('css')) sheets[path.split('?')[0]] = read(path.split('?')[0]);
  assert.ok(Object.keys(sources).length > 30 && Object.keys(sheets).length > 15);
  const styles = styleLinks(sheets);
  const found = { ...scriptLinks(sources), 'style files that reach into an area': styles.found };
  const list = JSON.parse(read('tests/separation.json'));
  if (process.argv.includes('--prune') || process.argv.includes('--start')) {
    const start = process.argv.includes('--start');
    for (const kind in found)
      list[kind] = Object.fromEntries(found[kind].filter((x) => start || list[kind][x])
        .map((x) => [x, list[kind]?.[x] ?? 'to fix']));
    for (const file in styles.important)
      if (start || styles.important[file] < list['!important'][file]) (list['!important'] ??= {})[file] = styles.important[file];
    for (const file in list['!important']) if (!styles.important[file]) delete list['!important'][file];
    writeFileSync(new URL('tests/separation.json', root), JSON.stringify(list, null, 2) + '\n');
  }
  for (const kind in found) {
    assert.deepEqual(found[kind].filter((x) => !list[kind][x]), [], `New: ${kind}. Call a function or listen for an event instead.`);
    assert.deepEqual(Object.keys(list[kind]).filter((x) => !found[kind].includes(x)), [],
      'Fixed. Run node tests/separation.mjs --prune');
  }
  for (const file in styles.important)
    assert.ok(styles.important[file] <= (list['!important'][file] ?? 0), `${file} has more !important than before`);
});
