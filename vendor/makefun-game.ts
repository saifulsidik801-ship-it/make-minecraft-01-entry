// Entry tooling for a make.fun browser game, in one file for Node 22: the standard library only
// and erasable TypeScript, so `node main.ts` runs it as it stands — no flags, no build, no install.
// Keep the copy in vendor/ and import buildDossier from it:
//
//   import { buildDossier } from './vendor/makefun-game.ts';
//   writeFileSync('/output/dossier.json', buildDossier('/output', {
//     text_max_bytes: 163840,
//     screenshots: { max: 4, max_bytes: 262144 },
//     game_max_files: 993,
//     game_max_bytes: 50331648,
//   }));
//
// The bounty's scorer runs an identical copy over what the entry hands in and compares the bytes
// with the dossier.json the entry wrote, so nothing here may vary between runs.
//
// What it offers:
//   readGameTree(dir, caps)     every file and directory under game/, each file with its bytes and
//                               its class, plus the totals; caps bound the entry count, the byte
//                               total and the longest path
//   classifyGamePath(path)      'source', 'vendored' or 'asset', by the bounty's source rule
//   htmlFacts(html)             a page's script, link, media and import-map tags in document order
//   importMapOf(facts)          the page's one import map, parsed, or why it cannot be used
//   isRelativeRef(ref)          whether a reference is relative (no scheme, no // or / lead-in)
//   isRelativeSpecifier(name)   whether a module specifier is relative (./ or ../)
//   resolveGamePath(ref, from)  the path under game/ a relative reference names, or null
//   importMapMatch(map, node, from)
//                               what the map says for a specifier: found, or blocked by a null
//   mappedSpecifier(...)        the value for a bare specifier, or null (also when a null blocks it)
//   sourceImports(text)         a module's static import / export-from specifiers by lexical scan
//   importOrder(sources, facts) the source scripts in load order (page order, modules depth first)
//   canonicalJson(value)        JSON with sorted keys and no whitespace
//   buildDossier(dir, caps)     the makefun/dossier/v1 bytes for an entry directory
//
// game/ is the playable game as static files a desktop browser loads offline (index.html required,
// an import map optional, any library vendored under game/), and screenshots/ holds 3 or 4 PNG or
// JPEG renders with the first name as the cover. Nothing is fetched from the network.
//
// The dossier text is a "## Game" tally followed by the sources: index.html first, then the source
// scripts in importOrder's order, then every other source file by path, each under a header naming
// its path, lines and bytes with its text fenced. Only the first caps.text_max_bytes UTF-8 bytes
// are kept: a source that fits goes in whole; the first that does not keeps its last complete line
// that fits with a line saying how many of its lines are hidden; nothing follows but a final line
// counting the files and bytes left out. A source is a file under game/ ending .html, .js, .mjs,
// .css, .glsl, .vert, .frag, .wgsl or .json, outside a directory named vendor and not *.min.*;
// libraries, images, sounds and .wasm builds are counted in the Game block and never shown.
//
// buildDossier throws DossierError on input it refuses — no game/ or no game/index.html, a special
// file under game/, an entry past its caps, screenshots/ empty, too many or not PNG/JPEG, an image
// past its byte cap, or a text cap too small for the Game block and the cut line — and its `limit`
// names the cap that refused when one did.
//
// The scorer's references row parses each module with acorn; the static-import scan here is lexical
// only, skipping comments, strings, templates and regex literals, and leaves refusals to the gate.

import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

/** The schema tag every dossier carries (contracts/dossier.ts DOSSIER_SCHEMA). */
export const DOSSIER_SCHEMA = 'makefun/dossier/v1';
/** A dossier's byte ceiling (contracts/dossier.ts DOSSIER_MAX_BYTES), 4 MiB. */
export const DOSSIER_MAX_BYTES = 4 * 1024 * 1024;
/** A dossier's image ceiling (contracts/dossier.ts DOSSIER_MAX_IMAGES). */
export const DOSSIER_MAX_IMAGES = 8;
/** The page a game cannot go without. */
export const INDEX_HTML = 'index.html';
/** The largest index.html a dossier takes. */
export const INDEX_HTML_MAX_BYTES = 1024 * 1024;
/** The longest path a game file may have, in UTF-8 bytes: the platform's 1024-byte output path less 'game/'. */
export const GAME_PATH_MAX_BYTES = 1000;
/** Vendored files the Game block names one by one; whatever is past this is only counted. */
const VENDORED_SHOWN = 24;

/** The extensions that make a file source, lowercase but compared without case. */
export const SOURCE_EXTENSIONS = ['html', 'js', 'mjs', 'css', 'glsl', 'vert', 'frag', 'wgsl', 'json'] as const;
/** Generated names (*.min.js and friends) count as vendored, not source. */
const GENERATED_NAME = /\.min\.(?:js|mjs|css)$/i;
/** Matches a path whose extension is one of SOURCE_EXTENSIONS. */
const SOURCE_NAME = new RegExp(`\\.(?:${SOURCE_EXTENSIONS.join('|')})$`, 'i');
/** The paths the import walk is allowed to enter: JS modules only. */
const MODULE_NAME = /\.(?:js|mjs)$/i;

/** How the dossier treats a file under game/: shown as source, or only tallied as vendored/asset. */
export type GameFileClass = 'source' | 'vendored' | 'asset';

/** The caps a refusal can name, spelled as the gate spells them. */
export type DossierLimit = 'text_max_bytes' | 'screenshots.max' | 'screenshots.max_bytes' | 'game_max_files' | 'game_max_bytes' | 'game_path_max_bytes';

/** Raised when a directory cannot become a dossier: a bad cap, a bad game/ or bad screenshots. */
export class DossierError extends Error {
  /** Which cap refused (a DossierCaps or GameCaps key), or null when the directory itself is wrong. */
  readonly limit: DossierLimit | null;
  constructor(message: string, limit: DossierLimit | null = null) {
    super(message);
    this.name = 'DossierError';
    this.limit = limit;
  }
}

/**
 * Budgets for readGameTree; leave a field out and that budget does not apply.
 *   game_max_files        entries under game/ (files and directories alike, as the platform counts them)
 *   game_max_bytes        the size of every file added up; directories add nothing
 *   game_path_max_bytes   the longest path game/ may hold, measured in UTF-8 bytes from game/
 */
export interface GameCaps {
  game_max_files?: number;
  game_max_bytes?: number;
  game_path_max_bytes?: number;
}

/** A single file the walk met under game/. */
export interface GameFile {
  /** POSIX path relative to game/, like `src/main.js`. */
  path: string;
  /** How many bytes the file weighs. */
  bytes: number;
  cls: GameFileClass;
}

/** game/ as one walk sees it: its files, its directories and the totals. */
export interface GameTree {
  /** Every file, ordered by path code unit by code unit. */
  files: GameFile[];
  /** Directory paths in the same order; game/ itself is '' and does not appear. */
  directories: string[];
  /** Files plus directories: the number the platform's entry cap counts. */
  count: number;
  /** All file sizes added up. */
  totalBytes: number;
}

/**
 * What buildDossier is held to: the text's cap in UTF-8 bytes, the screenshot caps (at most `max` images, each at
 * most `max_bytes` bytes; the dossier's own DOSSIER_MAX_IMAGES and DOSSIER_MAX_BYTES hold either way) and
 * readGameTree's caps. A bounty's gate.json may be passed whole: buildDossier reads only these keys (best-game-01's
 * gate names them text_max_bytes, screenshots, game_max_files, game_max_bytes and game_path_max_bytes).
 */
export interface DossierCaps {
  text_max_bytes: number;
  screenshots?: { max: number; max_bytes: number };
  game_max_files?: number;
  game_max_bytes?: number;
  game_path_max_bytes?: number;
}

// ---------------------------------------------------------------- bytes

const decoder = new TextDecoder('utf-8');

/** Code-unit order, the same on every machine (localeCompare is not). */
const byCodeUnit = (a: string, b: string): number => (a < b ? -1 : a > b ? 1 : 0);

const sha256Hex = (bytes: Uint8Array): string => createHash('sha256').update(bytes).digest('hex');

const byteLength = (value: string): number => Buffer.byteLength(value, 'utf8');

/** A string's bytes as text, for display only (invalid UTF-8 becomes U+FFFD). */
const asText = (bytes: Uint8Array): string => decoder.decode(bytes);

/** Lines of a source: 0 when empty, else its newlines plus one for a last line with none. */
function lineCount(bytes: Uint8Array): number {
  if (bytes.length === 0) return 0;
  let breaks = 0;
  for (let i = 0; i < bytes.length; i += 1) {
    if (bytes[i] === 0x0a) breaks += 1;
  }
  return bytes[bytes.length - 1] === 0x0a ? breaks : breaks + 1;
}

/** A fence that no backtick run inside `body` can close early: one backtick longer, never under three. */
function fenceFor(body: string): string {
  let longest = 0;
  for (const run of body.match(/`+/g) ?? []) {
    if (run.length > longest) longest = run.length;
  }
  return '`'.repeat(Math.max(3, longest + 1));
}

/** The fence's language tag for a source path. */
function languageOf(path: string): string {
  const dot = path.lastIndexOf('.');
  const ext = dot < 0 ? '' : path.slice(dot + 1).toLowerCase();
  switch (ext) {
    case 'js':
    case 'mjs':
      return 'js';
    case 'glsl':
    case 'vert':
    case 'frag':
      return 'glsl';
    case 'wgsl':
      return 'wgsl';
    case 'html':
      return 'html';
    case 'css':
      return 'css';
    case 'json':
      return 'json';
    default:
      return 'text';
  }
}

// ---------------------------------------------------------------- the game tree

/** A caller's GameCaps checked: each given cap a whole number, each missing one Infinity. */
function gameCapsOf(caps: GameCaps, who: string): Record<keyof GameCaps, number> {
  const resolved: Record<keyof GameCaps, number> = {
    game_max_files: Infinity,
    game_max_bytes: Infinity,
    game_path_max_bytes: GAME_PATH_MAX_BYTES,
  };
  for (const key of ['game_max_files', 'game_max_bytes', 'game_path_max_bytes'] as const) {
    const value = caps[key] as unknown;
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
      throw new TypeError(`${who}: caps.${key} must be a whole number, not ${String(value)}`);
    }
    resolved[key] = value;
  }
  return resolved;
}

/**
 * What a path under game/ is to the dossier: a source it shows, or a vendored file or an asset it only counts.
 * A generated name (*.min.js, *.min.mjs, *.min.css) and any path under a directory named vendor are vendored, a
 * source extension outside them is source, and everything else is an asset.
 */
export function classifyGamePath(path: string): GameFileClass {
  const segments = path.split('/');
  const name = segments[segments.length - 1] ?? '';
  if (segments.slice(0, -1).includes('vendor')) return 'vendored';
  if (GENERATED_NAME.test(name)) return 'vendored';
  return SOURCE_NAME.test(name) ? 'source' : 'asset';
}

/** Whether a path under game/ is a source file (classifyGamePath returns 'source'). */
export function isSourcePath(path: string): boolean {
  return classifyGamePath(path) === 'source';
}

/**
 * Every file and directory under game/, by path, with each file's bytes and class and the totals. Symbolic links
 * and other special files are refused, as are more than caps.game_max_files entries, more than caps.game_max_bytes
 * bytes in the files, and a path longer than caps.game_path_max_bytes. Nothing is read but the directory listing.
 * Throws DossierError.
 */
export function readGameTree(gameDir: string, caps: GameCaps = {}): GameTree {
  const limits = gameCapsOf(caps, 'readGameTree');

  let root;
  try {
    root = lstatSync(gameDir);
  } catch {
    throw new DossierError('game/: no such directory: a game is a directory of static files, its index.html at its root');
  }
  if (!root.isDirectory()) throw new DossierError('game/: not a directory (a game is a directory of static files)');

  const files: GameFile[] = [];
  const directories: string[] = [];
  const pending: string[] = [''];
  let count = 0;
  let totalBytes = 0;

  while (pending.length > 0) {
    const rel = pending.pop()!;
    const shownDir = rel === '' ? 'game/' : `game/${rel}/`;

    let entries;
    try {
      entries = readdirSync(rel === '' ? gameDir : join(gameDir, rel), { withFileTypes: true });
    } catch (err) {
      throw new DossierError(`${shownDir}: cannot be read (${(err as Error).message})`);
    }

    for (const entry of entries) {
      const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
      const shown = `game/${path}`;

      const pathBytes = byteLength(path);
      if (pathBytes > limits.game_path_max_bytes) {
        throw new DossierError(
          `${shown}: a path of ${pathBytes} bytes, over the ${limits.game_path_max_bytes} allowed (game_path_max_bytes)`,
          'game_path_max_bytes',
        );
      }

      let stats;
      try {
        stats = lstatSync(join(gameDir, path));
      } catch {
        throw new DossierError(`${shown}: cannot be read`);
      }

      count += 1;
      if (count > limits.game_max_files) {
        throw new DossierError(
          `game/: holds more than the ${limits.game_max_files} files and directories allowed (game_max_files)`,
          'game_max_files',
        );
      }

      if (stats.isDirectory()) {
        directories.push(path);
        pending.push(path);
        continue;
      }
      if (!stats.isFile()) {
        throw new DossierError(`${shown}: a symbolic link or special file (game/ holds plain files and directories only)`);
      }

      totalBytes += stats.size;
      if (totalBytes > limits.game_max_bytes) {
        throw new DossierError(
          `game/: its files come to more than the ${limits.game_max_bytes} bytes allowed (game_max_bytes)`,
          'game_max_bytes',
        );
      }
      files.push({ path, bytes: stats.size, cls: classifyGamePath(path) });
    }
  }

  files.sort((a, b) => byCodeUnit(a.path, b.path));
  directories.sort(byCodeUnit);
  return { files, directories, count, totalBytes };
}

/** game/index.html's bytes from the tree, or why there is none: refused when missing, a directory, a link or over the cap. */
function readIndexHtml(gameDir: string, tree: GameTree): Uint8Array {
  const page = tree.files.find((file) => file.path === INDEX_HTML);
  if (page === undefined) {
    if (tree.directories.includes(INDEX_HTML)) {
      throw new DossierError('buildDossier: game/index.html: a directory, not the page');
    }
    throw new DossierError('buildDossier: game/index.html: no such file: a game is a directory of static files, its index.html at its root');
  }
  if (page.bytes > INDEX_HTML_MAX_BYTES) {
    throw new DossierError(`buildDossier: game/index.html: ${page.bytes} bytes, over the ${INDEX_HTML_MAX_BYTES} a page may be`);
  }
  try {
    return new Uint8Array(readFileSync(join(gameDir, INDEX_HTML)));
  } catch (err) {
    throw new DossierError(`buildDossier: game/index.html: cannot be read (${(err as Error).message})`);
  }
}

// ---------------------------------------------------------------- the page

/** A <script> element as the tag scan read it. */
export interface HtmlScript {
  /** The src attribute, or null for an inline script. */
  src: string | null;
  /** The type attribute trimmed and lowercased, or '' when the tag has none. */
  type: string;
  /** The code between the tags; '' when the script has a src or no body. */
  text: string;
}

/** A <link> element carrying an href. */
export interface HtmlLink {
  href: string;
  /** The rel attribute, trimmed and lowercased. */
  rel: string;
}

/** A media-ish tag — img, source, video, audio or iframe — that loads something through src. */
export interface HtmlResource {
  /** Which of those tag names it was, lowercased. */
  tag: string;
  /** What its src attribute points at. */
  src: string;
}

/** The tags whose src is a resource the page loads. */
const RESOURCE_TAGS = ['img', 'source', 'video', 'audio', 'iframe'] as const;

/** One <script type="importmap"> block. */
export interface HtmlImportMap {
  /** Its JSON, when it parsed. */
  value: unknown;
  /** Why its text is not JSON, or null. */
  error: string | null;
}

/** The tags of one page, gathered in the order the document spells them. */
export interface HtmlFacts {
  /** Each <script>, in document order. */
  scripts: HtmlScript[];
  /** Each <link href>, in document order. */
  links: HtmlLink[];
  /** Each img/source/video/audio/iframe with a src, in document order. */
  resources: HtmlResource[];
  /** Each import-map block, in document order. */
  importMaps: HtmlImportMap[];
}

/** The index of `>` ending a tag whose body starts at `from`, honoring quoted attribute values; -1 when there is none. */
function tagEnd(html: string, from: number): number {
  let quote = '';
  let i = from;
  while (i < html.length) {
    const ch = html[i]!;
    if (quote !== '') {
      if (ch === quote) quote = '';
    } else if (ch === '"' || ch === "'") {
      quote = ch;
    } else if (ch === '>') {
      return i;
    }
    i += 1;
  }
  return -1;
}

const ATTRIBUTE_SPACE = /[\s/]/;
const ATTRIBUTE_BREAK = /[\s=/>]/;

/** A tag body's attributes, names lowercased, values unquoted; a present attribute with no value is ''. */
function attributesOf(body: string): Map<string, string> {
  const attributes = new Map<string, string>();
  let i = 0;

  while (i < body.length) {
    while (i < body.length && ATTRIBUTE_SPACE.test(body[i]!)) i += 1;
    if (i >= body.length) break;

    let start = i;
    while (i < body.length && !ATTRIBUTE_BREAK.test(body[i]!)) i += 1;
    const name = body.slice(start, i).toLowerCase();

    while (i < body.length && /\s/.test(body[i]!)) i += 1;

    let value = '';
    if (body[i] === '=') {
      i += 1;
      while (i < body.length && /\s/.test(body[i]!)) i += 1;
      const quote = body[i];
      if (quote === '"' || quote === "'") {
        const end = body.indexOf(quote, i + 1);
        value = body.slice(i + 1, end < 0 ? body.length : end);
        i = end < 0 ? body.length : end + 1;
      } else {
        // An unquoted value runs to whitespace or the tag's >; a / inside it is part of the value.
        start = i;
        while (i < body.length && !/[\s>]/.test(body[i]!)) i += 1;
        value = body.slice(start, i);
      }
    }

    if (name !== '') attributes.set(name, value);
  }

  return attributes;
}

/** The index of `</name` at or after `from`, ASCII case-insensitively; -1 when there is none. */
function closeIndexOf(html: string, from: number, name: string): number {
  const needle = `</${name}`;
  let i = from;
  while (i + needle.length <= html.length) {
    if (html[i] === '<' && html.slice(i, i + needle.length).toLowerCase() === needle) return i;
    i += 1;
  }
  return -1;
}

/** Whether the character after a tag name ends it (anything but a letter or digit does). */
function endsTagName(ch: string | undefined): boolean {
  if (ch === undefined) return true;
  return !/[A-Za-z0-9]/.test(ch);
}

/** The opening tag named `name` at `at`, or -1 when the markup there is another tag. */
function tagNameAt(html: string, at: number, name: string): boolean {
  const head = html.slice(at + 1, at + 1 + name.length).toLowerCase();
  return head === name && endsTagName(html[at + 1 + name.length]);
}

/**
 * Every <script>, <link href>, <img src>, <source src>, <video src>, <audio src>, <iframe src> and
 * <script type="importmap"> of a page, in document order. Comments and the document type are skipped. This is a tag
 * scan, not an HTML parser: it reads the attributes these tags carry and nothing else.
 */
export function htmlFacts(html: string): HtmlFacts {
  const scripts: HtmlScript[] = [];
  const links: HtmlLink[] = [];
  const resources: HtmlResource[] = [];
  const importMaps: HtmlImportMap[] = [];
  const length = html.length;
  let i = 0;

  while (i < length) {
    const at = html.indexOf('<', i);
    if (at < 0) break;

    if (html.startsWith('<!--', at)) {
      const end = html.indexOf('-->', at + 4);
      i = end < 0 ? length : end + 3;
      continue;
    }

    if (html.startsWith('<!', at)) {
      const end = html.indexOf('>', at + 2);
      i = end < 0 ? length : end + 1;
      continue;
    }

    if (tagNameAt(html, at, 'script')) {
      const end = tagEnd(html, at + 7);
      if (end < 0) break;
      const attributes = attributesOf(html.slice(at + 7, end));
      const type = (attributes.get('type') ?? '').trim().toLowerCase();
      const src = attributes.get('src') ?? null;

      // A script's body runs from its > to the </script>; a script with a src holds no code of its own.
      const close = closeIndexOf(html, end + 1, 'script');
      const body = src === null ? html.slice(end + 1, close < 0 ? length : close) : '';
      i = close < 0 ? length : close + 8;

      if (type === 'importmap') {
        let value: unknown = null;
        let error: string | null = null;
        try {
          value = JSON.parse(body);
        } catch (err) {
          error = (err as Error).message;
        }
        importMaps.push({ value, error });
      } else {
        scripts.push({ src, type, text: src === null ? body : '' });
      }
      continue;
    }

    if (tagNameAt(html, at, 'link')) {
      const end = tagEnd(html, at + 5);
      if (end < 0) break;
      const attributes = attributesOf(html.slice(at + 5, end));
      const href = attributes.get('href');
      if (href !== undefined) links.push({ href, rel: (attributes.get('rel') ?? '').trim().toLowerCase() });
      i = end + 1;
      continue;
    }

    let resource: string | undefined;
    for (const tag of RESOURCE_TAGS) {
      if (tagNameAt(html, at, tag)) {
        resource = tag;
        break;
      }
    }
    if (resource !== undefined) {
      const end = tagEnd(html, at + 1 + resource.length);
      if (end < 0) break;
      const src = attributesOf(html.slice(at + 1 + resource.length, end)).get('src');
      if (src !== undefined) resources.push({ tag: resource, src });
      i = end + 1;
      continue;
    }

    const end = tagEnd(html, at + 1);
    i = end < 0 ? length : end + 1;
  }

  return { scripts, links, resources, importMaps };
}

/** A page's import map: its imports and scopes, each a specifier to a reference; a null value blocks its specifier. */
export interface ImportMap {
  imports: Record<string, string | null>;
  scopes: Record<string, Record<string, string | null>>;
}

/**
 * A page's one import map, or none: `map` and `error` both null when the page holds no import map (it is optional),
 * `map` null and `error` saying why when the page holds one that cannot be used.
 */
export interface ImportMapRead {
  map: ImportMap | null;
  error: string | null;
}

/** Whether `value` is a plain object. */
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

/** An own enumerable property set whatever its key: a "__proto__" key stays a key, never the prototype. */
function setOwn<T>(target: Record<string, T>, key: string, value: T): void {
  Object.defineProperty(target, key, { value, enumerable: true, writable: true, configurable: true });
}

/** One scope's or the top level's entries, or why they cannot be an import map's. */
function entriesOf(raw: unknown, where: string): Record<string, string | null> | string {
  if (!isObject(raw)) return `${where} is not an object`;
  const entries: Record<string, string | null> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (value !== null && typeof value !== 'string') return `${where} maps ${JSON.stringify(key)} to no string`;
    setOwn(entries, key, value);
  }
  return entries;
}

/**
 * The page's import map, parsed: none (map and error null) when the page holds no <script type="importmap">, else
 * its one map, or why it cannot be used (a second map, text that is not JSON, or a shape an import map does not have).
 * "imports" and "scopes" are each optional; a null value is kept: it blocks its specifier.
 */
export function importMapOf(facts: HtmlFacts): ImportMapRead {
  const maps = facts.importMaps;
  if (maps.length === 0) return { map: null, error: null };
  if (maps.length > 1) return { map: null, error: `index.html holds ${maps.length} import maps: a page holds one at most` };

  const only = maps[0]!;
  if (only.error !== null) return { map: null, error: `index.html's import map is not JSON (${only.error})` };
  if (!isObject(only.value)) return { map: null, error: "index.html's import map is not a JSON object" };

  const imports = entriesOf(only.value.imports ?? {}, "index.html's import map holds an \"imports\"");
  if (typeof imports === 'string') return { map: null, error: imports };

  const scopes: Record<string, Record<string, string | null>> = {};
  if (only.value.scopes !== undefined) {
    if (!isObject(only.value.scopes)) return { map: null, error: 'index.html\'s import map holds a "scopes" that is not an object' };
    for (const [scope, entries] of Object.entries(only.value.scopes)) {
      const inner = entriesOf(entries, `index.html's import map scope ${JSON.stringify(scope)}`);
      if (typeof inner === 'string') return { map: null, error: inner };
      setOwn(scopes, scope, inner);
    }
  }

  return { map: { imports, scopes }, error: null };
}

/** A URI scheme's leading `name:`. */
const URI_SCHEME = /^[A-Za-z][A-Za-z0-9+.-]*:/;

/** Whether a reference is relative: not empty, no scheme, no leading // and no leading /. */
export function isRelativeRef(ref: string): boolean {
  if (ref.length === 0) return false;
  if (URI_SCHEME.test(ref)) return false;
  return !ref.startsWith('//') && !ref.startsWith('/');
}

/**
 * Whether a module specifier is relative in JavaScript's sense: it starts with ./ or ../ (or is . or ..). A
 * specifier like `phaser` or `main.js` is bare: a browser resolves it through the import map or fails, it never
 * loads a file beside the importer. isRelativeRef answers for a URL reference (an attribute or an import-map value),
 * where `main.js` is relative to the page.
 */
export function isRelativeSpecifier(specifier: string): boolean {
  return specifier === '.' || specifier === '..' || specifier.startsWith('./') || specifier.startsWith('../');
}

/**
 * The path under game/ that the relative reference `ref` names, resolved against the importing file's path
 * (`from`, POSIX and relative to game/, like `src/main.js`; index.html is `index.html`). A query or fragment is
 * dropped. Null when `ref` is not relative, names nothing, or climbs out of game/.
 */
export function resolveGamePath(ref: string, from: string): string | null {
  if (!isRelativeRef(ref)) return null;

  const cut = ref.search(/[?#]/);
  const target = cut < 0 ? ref : ref.slice(0, cut);
  if (target === '') return null;

  const parts = from.split('/').slice(0, -1);
  for (const segment of target.split('/')) {
    if (segment === '' || segment === '.') continue;
    if (segment === '..') {
      if (parts.length === 0) return null;
      parts.pop();
      continue;
    }
    parts.push(segment);
  }

  return parts.length === 0 ? null : parts.join('/');
}

/** What an import map says about a specifier: found false when it maps nothing, or value null when a null entry blocks it. */
export interface ImportMapMatch {
  found: boolean;
  value: string | null;
}

/** The entry for a specifier in one map: an exact own key, else the longest own key ending in / that prefixes it. */
function entryOf(entries: Record<string, string | null>, specifier: string): ImportMapMatch {
  if (Object.hasOwn(entries, specifier)) return { found: true, value: entries[specifier]! };

  let prefix: string | null = null;
  for (const key of Object.keys(entries)) {
    const candidate = key.endsWith('/') && specifier.startsWith(key);
    if (candidate && (prefix === null || key.length > prefix.length)) prefix = key;
  }
  if (prefix === null) return { found: false, value: null };

  const base = entries[prefix]!;
  if (base === null) return { found: true, value: null };
  return { found: true, value: `${base}${specifier.slice(prefix.length)}` };
}

/**
 * The game path a scope key's URL prefix names, or null when it cannot name one: a reference resolved against
 * index.html, with '.' and './' being game/ itself. An absolute scope names a site path, not a file of the game.
 */
function scopePath(scope: string): string | null {
  const cut = scope.search(/[?#]/);
  const raw = cut < 0 ? scope : scope.slice(0, cut);
  if (raw === '.' || raw === './') return '';
  return resolveGamePath(scope, INDEX_HTML);
}

/**
 * What the page's import map says for `specifier` imported from `from` (a path under game/, index.html for an inline
 * script): a matching scope's map first, its longest URL prefix winning, then the top-level imports.
 */
export function importMapMatch(map: ImportMap | null, specifier: string, from: string = INDEX_HTML): ImportMapMatch {
  if (map === null) return { found: false, value: null };

  let scoped: { prefix: string; entries: Record<string, string | null> } | null = null;
  for (const scope of Object.keys(map.scopes)) {
    const prefix = scopePath(scope);
    if (prefix === null || !from.startsWith(prefix)) continue;
    if (scoped === null || prefix.length > scoped.prefix.length) scoped = { prefix, entries: map.scopes[scope]! };
  }

  if (scoped !== null) {
    const hit = entryOf(scoped.entries, specifier);
    if (hit.found) return hit;
  }
  return entryOf(map.imports, specifier);
}

/**
 * The value an import map gives a bare specifier imported from `from`: a matching scope's entry or the top-level
 * one, an exact key first then the longest key ending in / that prefixes it; null when none maps it or a null entry
 * blocks it.
 */
export function mappedSpecifier(map: ImportMap | null, specifier: string, from: string = INDEX_HTML): string | null {
  const match = importMapMatch(map, specifier, from);
  return match.found ? match.value : null;
}

/** The path a specifier names from `from`: relative to the importer, or through the import map; null when neither gives a path under game/. */
function resolveSpecifier(specifier: string, from: string, map: ImportMap | null): string | null {
  if (isRelativeSpecifier(specifier)) return resolveGamePath(specifier, from);
  const match = importMapMatch(map, specifier, from);
  if (!match.found || match.value === null) return null;
  if (!isRelativeRef(match.value)) return null;
  return resolveGamePath(match.value, INDEX_HTML);
}

// ---------------------------------------------------------------- static imports

const ID_START = /[A-Za-z_$]/;
const ID_PART = /[A-Za-z0-9_$]/;
/** The significant characters after which a slash starts a regular expression rather than a division. */
const REGEX_AFTER = new Set('([{,;:=!&|?+-*%^~<>'.split(''));

/**
 * A module's static import and export-from specifiers, in source order, by a lexical scan: comments, strings,
 * template literals and regular-expression literals are skipped, so the words inside them are never read as
 * imports. This is not a parser; it recognizes `import 'x'`, `import ... from 'x'`, `export ... from 'x'` and
 * `export * from 'x'`, and leaves anything else alone.
 */
export function sourceImports(source: string): string[] {
  const found: string[] = [];
  const total = source.length;
  let i = 0;
  /** The last significant character, for the regex-versus-division guess. */
  let last = '';

  const comment = (): void => {
    for (;;) {
      while (i < total && /\s/.test(source[i]!)) i += 1;
      if (source.startsWith('//', i)) {
        while (i < total && source[i] !== '\n') i += 1;
        continue;
      }
      if (source.startsWith('/*', i)) {
        const end = source.indexOf('*/', i + 2);
        i = end < 0 ? total : end + 2;
        continue;
      }
      return;
    }
  };

  /** A quoted literal's value, or null when it is unterminated; i ends past it either way. */
  const quoted = (quote: string): string | null => {
    i += 1;
    let value = '';
    while (i < total) {
      const ch = source[i]!;
      if (ch === quote) {
        i += 1;
        return value;
      }
      if (ch === '\\') {
        const escaped = source[i + 1];
        if (escaped === undefined) return null;
        value += escaped === 'n' ? '\n' : escaped === 't' ? '\t' : escaped === 'r' ? '\r' : escaped;
        i += 2;
        continue;
      }
      if (ch === '\n') return null;
      value += ch;
      i += 1;
    }
    return null;
  };

  const template = (): void => {
    i += 1;
    while (i < total) {
      const ch = source[i]!;
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '`') {
        i += 1;
        return;
      }
      i += 1;
    }
  };

  const regex = (): void => {
    i += 1;
    let inClass = false;
    while (i < total) {
      const ch = source[i]!;
      if (ch === '\\') {
        i += 2;
        continue;
      }
      if (ch === '[') inClass = true;
      else if (ch === ']') inClass = false;
      else if (ch === '/' && !inClass) {
        i += 1;
        return;
      } else if (ch === '\n') return;
      i += 1;
    }
  };

  const word = (): string => {
    const start = i;
    while (i < total && ID_PART.test(source[i]!)) i += 1;
    return source.slice(start, i);
  };

  /** A string literal at the cursor after trivia, or null; advances past it either way. */
  const stringHere = (): string | null => {
    comment();
    const ch = source[i];
    return ch === '"' || ch === "'" ? quoted(ch) : null;
  };

  /** From just past `import`/`export`, follows the clause to its `from 'x'`; returns the specifier or null. */
  const clause = (): string | null => {
    for (;;) {
      comment();
      if (i >= total) return null;
      const ch = source[i]!;
      if (ch === '=' || ch === ';') return null;
      if (ch === '"' || ch === "'") return quoted(ch);
      if (ch === '{' || ch === '}' || ch === ',' || ch === '*') {
        i += 1;
        continue;
      }
      if (!ID_START.test(ch)) return null;
      if (word() === 'from') return stringHere();
    }
  };

  while (i < total) {
    comment();
    if (i >= total) break;
    const ch = source[i]!;

    if (ch === '"' || ch === "'") {
      quoted(ch);
      last = ch;
      continue;
    }
    if (ch === '`') {
      template();
      last = '`';
      continue;
    }
    if (ch === '/') {
      if (last === '' || REGEX_AFTER.has(last)) regex();
      else i += 1;
      last = '/';
      continue;
    }
    if (!ID_START.test(ch)) {
      last = ch;
      i += 1;
      continue;
    }

    const token = word();
    last = 'a';
    if (token !== 'import' && token !== 'export') continue;

    comment();
    if (token === 'import' && (source[i] === '(' || source[i] === '.')) continue;
    if (token === 'export' && source[i] !== '*' && source[i] !== '{') continue;

    const specifier = clause();
    if (specifier !== null) found.push(specifier);
  }

  return found;
}

/** A source file of a game: its path under game/ and its bytes. */
export interface GameSource {
  path: string;
  bytes: Uint8Array;
}

/** The JavaScript MIME types (the HTML standard's list, by essence) that make a <script> a classic script. */
const CLASSIC_SCRIPT_TYPES = new Set([
  'application/ecmascript',
  'application/javascript',
  'application/x-ecmascript',
  'application/x-javascript',
  'text/ecmascript',
  'text/javascript',
  'text/javascript1.0',
  'text/javascript1.1',
  'text/javascript1.2',
  'text/javascript1.3',
  'text/javascript1.4',
  'text/javascript1.5',
  'text/jscript',
  'text/livescript',
  'text/x-ecmascript',
  'text/x-javascript',
]);

/** Whether a <script>'s type (htmlFacts lowercases and trims it) makes it a classic script: none, or a JavaScript MIME type. */
function isClassicScript(type: string): boolean {
  return type === '' || CLASSIC_SCRIPT_TYPES.has(type.split(';')[0]!.trim());
}

/**
 * The source JS files of a game in the order the page loads them: index.html's scripts in document order, a classic
 * script's src (none, or a JavaScript MIME type: <script src="game.js">) where it stands, and a module script
 * (<script type="module">), its src or its inline text's imports, followed by a depth-first walk of static imports,
 * each reached module's own imports in source order, the first time a path is reached. A classic script's src is
 * resolved relative to index.html, and its text is not walked (a classic script has no static imports); a module's
 * specifiers are resolved relative to the importer or through the page's import map (the importing module's
 * matching scope's entry or the top-level one; a value resolves against index.html). A reference that resolves to
 * no source JS file is skipped, a script of another type (a shader's text, JSON data) is passed over, and a file
 * reached once is never listed or walked twice. `sources` is every source file of game/ (index.html included, which
 * is never in the result).
 */
export function importOrder(sources: readonly GameSource[], facts: HtmlFacts): string[] {
  const readable = new Map(sources.map((source) => [source.path, source]));
  const pageMap = importMapOf(facts).map;
  const textAt = (path: string): string => {
    const file = readable.get(path);
    return file === undefined ? '' : asText(file.bytes);
  };

  const order: string[] = [];
  const reached = new Set<string>();

  const reach = (path: string, follow: boolean): void => {
    if (reached.has(path)) return;
    if (!MODULE_NAME.test(path) || !readable.has(path)) return;
    reached.add(path);
    order.push(path);
    if (!follow) return;
    for (const specifier of sourceImports(textAt(path))) {
      const target = resolveSpecifier(specifier, path, pageMap);
      if (target !== null) reach(target, true);
    }
  };

  for (const script of facts.scripts) {
    if (script.type === 'module') {
      if (script.src !== null) {
        // A script's src is a URL reference, not a module specifier: `main.js` is relative to the page.
        const target = isRelativeRef(script.src)
          ? resolveGamePath(script.src, INDEX_HTML)
          : resolveSpecifier(script.src, INDEX_HTML, pageMap);
        if (target !== null) reach(target, true);
      } else {
        for (const specifier of sourceImports(script.text)) {
          const target = resolveSpecifier(specifier, INDEX_HTML, pageMap);
          if (target !== null) reach(target, true);
        }
      }
      continue;
    }

    // A classic script loads its src where it stands and imports nothing statically; an import map does not apply.
    if (isClassicScript(script.type) && script.src !== null && isRelativeRef(script.src)) {
      const target = resolveGamePath(script.src, INDEX_HTML);
      if (target !== null) reach(target, false);
    }
  }

  return order;
}

// ---------------------------------------------------------------- canonical JSON

/**
 * JSON with every object's keys in code-unit order and no whitespace: one spelling per value. Takes
 * null, booleans, finite numbers, strings, arrays and plain objects; throws TypeError on anything else
 * (undefined, a function, a bigint, NaN, Infinity, a class instance).
 */
export function canonicalJson(value: unknown): string {
  if (value === null) return 'null';
  const kind = typeof value;
  if (kind === 'boolean' || kind === 'string') return JSON.stringify(value);
  if (kind === 'number') {
    if (!Number.isFinite(value as number)) throw new TypeError(`canonicalJson: ${String(value)} is not a finite number`);
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) return `[${value.map((item) => canonicalJson(item)).join(',')}]`;
  if (kind === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) throw new TypeError('canonicalJson: only plain objects and arrays');
    const record = value as Record<string, unknown>;
    const keys = Object.keys(record).sort(byCodeUnit);
    const fields = keys.map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`);
    return `{${fields.join(',')}}`;
  }
  throw new TypeError(`canonicalJson: a ${kind} has no JSON form`);
}

// ---------------------------------------------------------------- the dossier

const PNG_MAGIC = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG_MAGIC = [0xff, 0xd8, 0xff];
/** contracts/dossier.ts DossierImageName. */
const IMAGE_NAME = /^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/;

const opensWith = (bytes: Uint8Array, magic: readonly number[]): boolean =>
  bytes.length >= magic.length && magic.every((want, at) => bytes[at] === want);

/** A path's extension, lowercased, or '(none)': the group the Game block counts an asset in. */
function extensionOf(path: string): string {
  const base = path.slice(path.lastIndexOf('/') + 1);
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot + 1).toLowerCase() : '(none)';
}

/** The `## Game` block's lines: what game/ holds, by class, with the totals (no source text). */
function gameBlockLines(tree: GameTree): string[] {
  const sources = tree.files.filter((file) => file.cls === 'source');
  const vendored = tree.files.filter((file) => file.cls === 'vendored');
  const assets = tree.files.filter((file) => file.cls === 'asset');
  const sum = (list: readonly GameFile[]): number => list.reduce((bytes, file) => bytes + file.bytes, 0);

  const lines = [
    '## Game',
    '',
    `Source files: ${sources.length} (${sum(sources)} bytes)`,
    `Vendored files: ${vendored.length} (${sum(vendored)} bytes)`,
  ];

  if (vendored.length > 0) {
    const listed = vendored.slice(0, VENDORED_SHOWN).map((file) => `game/${file.path} (${file.bytes} bytes)`);
    const rest = vendored.length - VENDORED_SHOWN;
    lines.push(`  ${listed.join(', ')}${rest > 0 ? `, and ${rest} more` : ''}`);
  }

  const groups = new Map<string, { count: number; bytes: number }>();
  for (const file of assets) {
    const ext = extensionOf(file.path);
    const group = groups.get(ext) ?? { count: 0, bytes: 0 };
    group.count += 1;
    group.bytes += file.bytes;
    groups.set(ext, group);
  }
  const assetsText = [...groups]
    .sort((a, b) => byCodeUnit(a[0], b[0]))
    .map(([ext, group]) => `${ext} ${group.count} (${group.bytes} bytes)`)
    .join(', ');

  lines.push(`Assets: ${assetsText === '' ? 'none' : assetsText}`);
  lines.push(`Totals: ${tree.count} files and directories (${tree.totalBytes} bytes)`);
  return lines;
}

/** A distinct source as the dossier shows it. */
interface SourceCode {
  norm: Uint8Array;
  text: string;
  fence: string;
  /** The fenced block: the fence and its language, the text (a last LF added when it lacks one), the fence, a blank line. */
  block: string;
  blockBytes: number;
  lines: number;
}

/**
 * A source's section cut inside its text: its heading, its first k lines in its fence (closed), a line naming how
 * many of its lines are not shown, then `tail(hidden)` (the cut line, given the source bytes this file leaves out),
 * k the most lines (at least one, fewer than all) whose whole fits in `room` UTF-8 bytes; null when not one line
 * fits. It cuts only after a line's LF, which is never inside a UTF-8 sequence nor a replacement character's bytes,
 * so no character is split, and a line's shown bytes are those of its text.
 */
function sourceHead(
  heading: string,
  code: { norm: Uint8Array; text: string; fence: string },
  language: string,
  room: number,
  tail: (hidden: number) => string,
): string | null {
  const total = lineCount(code.norm);
  const lines = code.text.split('\n');
  const open = `${code.fence}${language}\n`;
  const close = `${code.fence}\n\n`;
  const note = (kept: number): string => `[${total - kept} of this file's ${total} lines not shown.]\n`;
  const fixed = byteLength(heading) + byteLength(open) + byteLength(close);

  let best = 0;
  let shownBytes = 0;
  let raw = 0;
  for (let kept = 1; kept < total; kept += 1) {
    shownBytes += byteLength(lines[kept - 1]!) + 1;
    raw = code.norm.indexOf(0x0a, raw) + 1;
    const budget = fixed + shownBytes + byteLength(note(kept)) + byteLength(tail(code.norm.length - raw));
    if (budget <= room) best = kept;
  }
  if (best === 0) return null;

  let rawEnd = 0;
  for (let kept = 0; kept < best; kept += 1) rawEnd = code.norm.indexOf(0x0a, rawEnd) + 1;
  const head = lines.slice(0, best).map((line) => `${line}\n`).join('');
  return `${heading}${open}${head}${close}${note(best)}${tail(code.norm.length - rawEnd)}`;
}

/**
 * The renders in dir/screenshots/, in name order with the first as the cover: each checked for its name, its
 * byte size under the binding cap and a PNG or JPEG header, then read into the dossier's base64 form.
 */
function screenshotsOf(dir: string, maxImages: { n: number; whose: string }, maxBytes: { n: number; whose: string }) {
  const shotsDir = join(dir, 'screenshots');
  let shotsStat;
  try {
    shotsStat = lstatSync(shotsDir);
  } catch {
    throw new DossierError('buildDossier: no screenshots/ directory: an entry hands in 3 or 4 renders of its game, the first by name the cover');
  }
  if (!shotsStat.isDirectory()) {
    throw new DossierError('buildDossier: screenshots is not a directory: an entry hands in 3 or 4 renders of its game, the first by name the cover');
  }

  let names: string[];
  try {
    names = readdirSync(shotsDir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && !entry.name.startsWith('.'))
      .map((entry) => entry.name)
      .sort(byCodeUnit);
  } catch (err) {
    throw new DossierError(`buildDossier: screenshots/ cannot be read (${(err as Error).message})`);
  }
  if (names.length === 0) throw new DossierError('buildDossier: screenshots/ holds no image: the first is the cover');
  if (names.length > maxImages.n) {
    throw new DossierError(`buildDossier: screenshots/ holds ${names.length} files, over the ${maxImages.n} ${maxImages.whose}`, 'screenshots.max');
  }

  return names.map((name) => {
    if (!IMAGE_NAME.test(name)) {
      throw new DossierError(`buildDossier: screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
    }
    const listed = lstatSync(join(dir, 'screenshots', name)).size;
    if (listed > maxBytes.n) {
      throw new DossierError(`buildDossier: screenshots/${name} is ${listed} bytes, over the ${maxBytes.n} ${maxBytes.whose}`, 'screenshots.max_bytes');
    }
    const bytes = new Uint8Array(readFileSync(join(dir, 'screenshots', name)));
    if (bytes.length > maxBytes.n) {
      throw new DossierError(`buildDossier: screenshots/${name} is ${bytes.length} bytes, over the ${maxBytes.n} ${maxBytes.whose}`, 'screenshots.max_bytes');
    }
    const media_type = opensWith(bytes, PNG_MAGIC) ? 'image/png' : opensWith(bytes, JPEG_MAGIC) ? 'image/jpeg' : null;
    if (media_type === null) throw new DossierError(`buildDossier: screenshots/${name} is neither a PNG nor a JPEG`);
    return { name, media_type, sha256: sha256Hex(bytes), base64: Buffer.from(bytes).toString('base64') };
  });
}

/**
 * The dossier (makefun/dossier/v1, contracts/dossier.ts) of an entry directory, as canonical JSON bytes:
 * `dir/game/`'s sources and `dir/screenshots/`'s PNG and JPEG files (names starting with '.' skipped). `images` are
 * the screenshots in name order, the first the cover; `text` is a "## Game" block (the source, vendored and asset
 * counts and the totals) then "## Sources", index.html first, then the source JS files in importOrder's order,
 * then the other source files by path, each under a
 * header line naming its path, lines and bytes and then its text in a fence. The text holds at most
 * `caps.text_max_bytes` UTF-8 bytes: every source that fits goes in whole, in that order; the first that does not
 * goes in up to its last complete line that fits (its fence closed, then a line naming how many of its lines are not
 * shown), or not at all when not one line fits; nothing follows it but a last line naming how many whole files and
 * how many bytes of source were left out. Throws DossierError on a game tree it cannot read or one past a cap
 * (readGameTree), a missing game/index.html, screenshots no dossier can hold, a text cap that cannot hold the Game
 * block and the cut line, or a dossier past DOSSIER_MAX_BYTES.
 */
export function buildDossier(dir: string, caps: DossierCaps): Uint8Array {
  const textCap = caps.text_max_bytes;
  if (!Number.isSafeInteger(textCap) || textCap <= 0) {
    throw new DossierError(`buildDossier: caps.text_max_bytes must be a positive integer, not ${String(textCap)}`, 'text_max_bytes');
  }

  // The binding screenshot caps, each with whose it is: the caller's when given and tighter, else the dossier's.
  let imageCount = { n: DOSSIER_MAX_IMAGES, whose: 'a dossier holds' };
  let imageBytes = { n: DOSSIER_MAX_BYTES, whose: 'a dossier holds' };
  if (caps.screenshots !== undefined) {
    const shots = caps.screenshots as { max?: unknown; max_bytes?: unknown } | null;
    if (typeof shots !== 'object' || shots === null) {
      throw new DossierError('buildDossier: caps.screenshots must be an object {max, max_bytes}');
    }
    for (const key of ['max', 'max_bytes'] as const) {
      const value = shots[key];
      if (typeof value !== 'number' || !Number.isSafeInteger(value) || value <= 0) {
        throw new DossierError(`buildDossier: caps.screenshots.${key} must be a positive integer, not ${String(value)}`, `screenshots.${key}`);
      }
    }
    if ((shots.max as number) < imageCount.n) imageCount = { n: shots.max as number, whose: 'caps.screenshots.max allows' };
    if ((shots.max_bytes as number) < imageBytes.n) imageBytes = { n: shots.max_bytes as number, whose: 'caps.screenshots.max_bytes allows' };
  }

  const gameCaps: GameCaps = {};
  for (const key of ['game_max_files', 'game_max_bytes', 'game_path_max_bytes'] as const) {
    const value = caps[key] as unknown;
    if (value === undefined) continue;
    if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) {
      throw new DossierError(`buildDossier: caps.${key} must be a whole number, not ${String(value)}`, key);
    }
    gameCaps[key] = value;
  }

  const gameDir = join(dir, 'game');
  const tree = readGameTree(gameDir, gameCaps);
  const page = htmlFacts(asText(readIndexHtml(gameDir, tree)));

  const sources = tree.files
    .filter((file) => file.cls === 'source')
    .map((file) => ({ path: file.path, bytes: new Uint8Array(readFileSync(join(gameDir, file.path))) }));
  const sourceAt = new Map(sources.map((source) => [source.path, source]));

  const discovered = importOrder(sources, page).filter((path) => path !== INDEX_HTML);
  const ordered = new Set<string>([INDEX_HTML, ...discovered]);
  const leftovers = sources
    .map((source) => source.path)
    .filter((path) => !ordered.has(path))
    .sort(byCodeUnit);
  const order = [INDEX_HTML, ...discovered, ...leftovers];

  const codeCache = new Map<string, SourceCode>();
  const codeOf = (path: string): SourceCode | null => {
    const cached = codeCache.get(path);
    if (cached !== undefined) return cached;
    const file = sourceAt.get(path);
    if (file === undefined) return null;

    const content = asText(file.bytes);
    const fence = fenceFor(content);
    const block = `${fence}${languageOf(path)}\n${content}${content.endsWith('\n') ? '' : '\n'}${fence}\n\n`;
    const code: SourceCode = {
      norm: file.bytes,
      text: content,
      fence,
      block,
      blockBytes: byteLength(block),
      lines: lineCount(file.bytes),
    };
    codeCache.set(path, code);
    return code;
  };

  const images = screenshotsOf(dir, imageCount, imageBytes);

  const opening = [...gameBlockLines(tree), '', '## Sources', '', ''].join('\n');
  const sections = order.map((path) => {
    const code = codeOf(path);
    const lines = code === null ? 0 : code.lines;
    const bytes = code === null ? 0 : code.norm.length;
    const heading = `### game/${path} (${lines} ${lines === 1 ? 'line' : 'lines'}, ${bytes} bytes)\n\n`;
    const head = byteLength(heading);
    const block = lines === 0 ? null : code;
    return { heading, code: block, size: head + (block === null ? 0 : block.blockBytes), bytes };
  });

  // remaining[k]: the source bytes of the files after section k.
  const remaining = new Array<number>(sections.length + 1).fill(0);
  for (let k = sections.length - 1; k >= 0; k -= 1) {
    remaining[k] = remaining[k + 1]! + (k + 1 < sections.length ? sections[k + 1]!.bytes : 0);
  }

  const cutLine = (files: number, bytes: number): string =>
    `[Cut at ${textCap} bytes: ${files} file${files === 1 ? '' : 's'} and ${bytes} bytes of source left out.]\n`;

  let text = opening;
  let used = byteLength(opening);
  let kept = 0;
  for (; kept < sections.length; kept += 1) {
    const section = sections[kept]!;
    const after = sections.length - kept - 1;
    const tailBytes = after === 0 ? 0 : byteLength(cutLine(after, remaining[kept]!));
    if (used + section.size + tailBytes > textCap) break;
    text += section.code === null ? section.heading : `${section.heading}${section.code.block}`;
    used += section.size;
  }

  if (kept < sections.length) {
    // The first source that does not fit whole: its head, up to its last complete line that fits, then nothing more.
    const first = sections[kept]!;
    const after = sections.length - kept - 1;
    const hiddenBytes = remaining[kept]!;
    const part = first.code === null
      ? null
      : sourceHead(first.heading, first.code, languageOf(order[kept]!), textCap - used, (hidden) => cutLine(after, hiddenBytes + hidden));
    text += part ?? cutLine(after + 1, hiddenBytes + first.bytes);
  }

  if (byteLength(text) > textCap) {
    throw new DossierError(`buildDossier: caps.text_max_bytes ${textCap} cannot hold even the Game block and the cut line`, 'text_max_bytes');
  }

  const doc = { schema: DOSSIER_SCHEMA, cover: 0, text: text.replace(/\n+$/, '\n'), images };
  const bytes = Buffer.from(canonicalJson(doc), 'utf8');
  if (bytes.length > DOSSIER_MAX_BYTES) {
    throw new DossierError(`buildDossier: the dossier is ${bytes.length} bytes, over the ${DOSSIER_MAX_BYTES} one holds`);
  }
  return new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.length);
}
