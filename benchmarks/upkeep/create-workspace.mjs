#!/usr/bin/env node
/**
 * Creates a large workspace that is already migrated to Vitest browser mode,
 * from a migrated copy of the notary workspace.
 *
 *   node create-workspace.mjs --base <migrated copy> --out <directory> [--leftovers] [--repeat]
 *
 * With `--repeat`, the leftovers that only a careful reader can see are in all
 * domains: comparing domains doesn't reveal them.
 */
import { execFileSync } from 'node:child_process';
import {
  cpSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { parseArgs } from 'node:util';
import { DECOYS, DOMAIN_DECOYS, LEFTOVERS } from './leftovers.mjs';

/** The concepts that replace "operation" and "contract" in each domain. */
const DOMAINS = [
  ['operation', 'contract'],
  ['mortgage', 'loan'],
  ['inheritance', 'testament'],
  ['lease', 'inventory'],
  ['auction', 'bid'],
  ['donation', 'pledge'],
  ['company', 'statute'],
  ['parcel', 'easement'],
  ['divorce', 'agreement'],
  ['program', 'reservation'],
];
const PLURALS = { inventory: 'inventories', company: 'companies' };
const ROOT_FILES = [
  '.gitignore',
  'package.json',
  'pnpm-lock.yaml',
  'pnpm-workspace.yaml',
  'vitest.config.mts',
];
const JEST_PACKAGES = [
  '@testing-library/dom@^10.4.0',
  '@testing-library/jest-dom@^6.9.1',
  '@testing-library/react@^16.3.0',
  '@testing-library/user-event@^14.6.1',
  '@types/jest@^30.0.0',
  'jest@^30.0.0',
  'jsdom@^27.0.0',
];

const { values } = parseArgs({
  options: {
    base: { type: 'string' },
    leftovers: { type: 'boolean' },
    out: { type: 'string' },
    repeat: { type: 'boolean' },
  },
});
const { base, out } = values;
mkdirSync(out);
for (const path of ROOT_FILES) {
  cpSync(join(base, path), join(out, path));
}

const packageJson = readJson(join(base, 'package.json'));
delete packageJson.devDependencies['@testmex/vitestify'];
write('package.json', packageJson);

const planted = [];
const paths = {};
DOMAINS.forEach((_, index) => createDomain(index));
for (const [path, content] of Object.entries(DECOYS)) {
  write(path, content);
}
const tsconfig = readJson(join(base, 'tsconfig.base.json'));
write('tsconfig.base.json', {
  ...tsconfig,
  compilerOptions: { ...tsconfig.compilerOptions, paths },
});
if (values.leftovers) {
  for (const leftover of LEFTOVERS.filter(
    ({ domain }) => domain === undefined,
  )) {
    planted.push({ id: leftover.id, path: leftover.path });
    if (leftover.write) {
      write(leftover.path, leftover.write);
    }
  }
}

run('pnpm', 'install', '--no-frozen-lockfile');
if (values.leftovers) {
  run('pnpm', 'add', '-D', ...JEST_PACKAGES);
}
run('git', 'init', '-q');
run('git', 'add', '-A');
run(
  'git',
  '-c',
  'user.name=bench',
  '-c',
  'user.email=bench@example.com',
  'commit',
  '-qm',
  'init',
);
/* Out of the workspace, so that nobody finds the answers. */
writeFileSync(`${out}.planted.json`, `${JSON.stringify(planted, null, 2)}\n`);

function createDomain(index) {
  const files = new Map(
    ['apps', 'libs'].flatMap((directory) =>
      list(directory).map((path) => [
        path,
        readFileSync(join(base, path), 'utf8'),
      ]),
    ),
  );

  const changes = [
    ...DOMAIN_DECOYS,
    ...(values.leftovers ? LEFTOVERS : []),
  ].filter(
    ({ domain, isSilent }) =>
      domain === index || (values.repeat && isSilent === true),
  );
  for (const change of changes) {
    apply({ change, files });
    if (change.id) {
      planted.push({ id: change.id, path: rename(change.path, index) });
    }
  }

  for (const [path, content] of files) {
    write(rename(path, index), rename(content, index));
  }
  for (const [name, targets] of Object.entries(
    readJson(join(base, 'tsconfig.base.json')).compilerOptions.paths,
  )) {
    paths[rename(name, index)] = targets.map((target) => rename(target, index));
  }
}

function apply({ change, files }) {
  const edit = (path, edits) => {
    let content = files.get(path);
    for (const [before, after] of edits) {
      const isFound =
        before instanceof RegExp
          ? before.test(content)
          : content.includes(before);
      if (!isFound) {
        throw new Error(`${path} does not contain ${before}`);
      }
      content = content.replace(before, () => after);
    }
    files.set(path, content);
  };

  if (change.write) {
    files.set(change.path, change.write);
  }
  edit(change.path, change.edits ?? []);
  for (const [path, edits] of Object.entries(change.also ?? {})) {
    edit(path, edits);
  }
  for (const [path, content] of Object.entries(change.alongside ?? {})) {
    files.set(path, content);
  }
  if (change.remove) {
    files.delete(change.remove);
  }
}

/** Renames concepts, and gives other projects a prefix. Works with contents and paths. */
function rename(text, index) {
  if (index === 0) {
    return text;
  }

  const [operation, contract] = DOMAINS[index];
  return [
    ['operation', operation],
    ['contract', contract],
  ]
    .reduce((result, [from, to]) => {
      const plural = PLURALS[to] ?? `${to}s`;
      return result
        .replaceAll(`${from}s`, plural)
        .replaceAll(`${capitalize(from)}s`, capitalize(plural))
        .replaceAll(from, to)
        .replaceAll(capitalize(from), capitalize(to));
    }, text)
    .replaceAll(/@notary\/(shared|legals)-/g, `@notary/${operation}-$1-`)
    .replaceAll(
      /libs\/(frontend|backend|crossplatform)\/(shared|legals|files|signatures|notices)\//g,
      `libs/$1/${operation}-$2/`,
    )
    .replaceAll(/apps\/api\//g, `apps/${operation}-api/`)
    .replaceAll(
      /name: '(api|(?:frontend|backend|crossplatform)-(?:shared|legals|files|signatures|notices)-\w+)'/g,
      `name: '${operation}-$1'`,
    );
}

function capitalize(text) {
  return text[0].toUpperCase() + text.slice(1);
}

function list(directory) {
  return readdirSync(join(base, directory), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(base.length + 1))
    .filter((path) => !/node_modules|\.vitest\//.test(path));
}

function readJson(path) {
  return JSON.parse(readFileSync(path, 'utf8'));
}

function write(path, content) {
  mkdirSync(dirname(join(out, path)), { recursive: true });
  writeFileSync(
    join(out, path),
    typeof content === 'string'
      ? content
      : `${JSON.stringify(content, null, 2)}\n`,
  );
}

function run(command, ...args) {
  execFileSync(command, args, {
    cwd: out,
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
