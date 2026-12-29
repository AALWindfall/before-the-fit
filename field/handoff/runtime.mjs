// Optional, pinned source setup. Only --prepare may fetch files or install wheels.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

export const here = path.dirname(fileURLToPath(import.meta.url));
export const root = path.resolve(here, '../..');
export const harness = path.resolve(process.env.SPARK_HARNESS || path.join(root, '.harness'));
export const pin = '45b8d5fa06f744e035667becd115bef1b1b212e1';
export const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const core = 'packages/core/src/skills/';
const executor = core + 'structured-executor.js';
const lock = 'resources/python/requirements.lock';
export const files = {
  'LICENSE': 'cc2f8e468cb7bc042c9ceec146612c6235b777b30ea6bdc43924616714be82b9',
  'NOTICE': '070655ce9ad17a148974b34ed8dea76132c1a062fb8d1ad0787dbcd3a5675190',
  'packages/core/package.json': '00e972182a0d90aba824365aedf6eadcb2fa61666124dc25a8f214a42d2e6267',
  [executor]: '225a1b5a67388ac3cb0a435f94062f0280c988cb456fede7ab915012737bcc92',
  [core + 'python-process.js']: 'c86ab540e9bebfdd37128531e2e8051851a549b150b0b4a2d72d73681820947b',
  'resources/python/manifest.json': 'd9b4257ef3699f8de6750e5ec9dab7645742d60a96a11e9be5e04dc9aa2dac47',
  'resources/python/execute.py': '3dd7d8e2e7c4e91ccc5dfa19ea7cdd3baebbef6da26a5fd9b927ef0147fb8140',
  'resources/python/tabular.py': '46b1fa14cfcc20257a5f0805a4e175a71117bf7b69f268427ac4eadb779ad9c7',
  [lock]: 'c332ffbec54d6e6ff0b09cf8a347311819c4b6753eda461efa2d16f29f4b7156',
};

async function source(name, prepare) {
  const dest = path.join(harness, name);
  if (!fs.existsSync(dest)) {
    if (!prepare) throw Error('Missing ' + name + '. First run with --prepare.');
    const url = 'https://raw.githubusercontent.com/XHToken/spark-ace-harness/' + pin + '/' + name;
    const r = await fetch(url, {redirect: 'error', signal: AbortSignal.timeout(35000)});
    if (!r.ok) throw Error('HTTP ' + r.status + ' fetching ' + name);
    const data = new Uint8Array(await r.arrayBuffer());
    assert.equal(sha(data), files[name], 'Upstream bytes changed for ' + name);
    fs.mkdirSync(path.dirname(dest), {recursive: true});
    fs.writeFileSync(dest, data, {flag: 'wx'});
  }
  assert.equal(sha(fs.readFileSync(dest)), files[name], 'Wrong source bytes for ' + name);
}

const isolated = ['-I', '-B', '-X', 'utf8'];
const win = process.platform === 'win32';
const envDir = path.join(harness, '.beforefit-handoff');
const privatePython = path.join(envDir, win ? 'Scripts/python.exe' : 'bin/python');
const packages = ['attrs', 'jsonschema', 'jsonschema-specifications', 'referencing', 'rpds-py', 'typing-extensions'];

function probe([program, ...args]) {
  const py = [
    'import json, sys, importlib.metadata as m',
    'assert sys.version_info >= (3, 11)',
    'def version(name):',
    '    try: return m.version(name)',
    '    except m.PackageNotFoundError: return None',
    'print(json.dumps(dict(exe=sys.executable, python=sys.version.split()[0], env=sys.prefix!=sys.base_prefix, versions={n:version(n) for n in sys.argv[1:]})))',
  ].join('\n');
  const test = spawnSync(program, [...args, ...isolated, '-c', py, ...packages],
    {encoding: 'utf8', windowsHide: true, timeout: 12000});
  if (test.status === 0) return JSON.parse(test.stdout);
}

function run(program, args) {
  const child = spawnSync(program, [...isolated, ...args], {stdio: 'inherit', windowsHide: true, timeout: 180000});
  if (child.status !== 0) throw Error('Private Python setup failed. See field/handoff/README.md.');
}

function runtimePython(prepare) {
  const text = fs.readFileSync(path.join(harness, lock), 'utf8');
  const sections = text.split(/(?=^[a-zA-Z0-9_.-]+==)/m)
    .filter(s => packages.includes(s.split('==')[0]));
  assert.equal(sections.length, packages.length);
  const pins = Object.fromEntries(sections.map(s => s.split(/\s+/)[0].split('==')));
  const ready = p => p && packages.every(k => p.versions[k] === pins[k]);
  const local = fs.existsSync(privatePython) && probe([privatePython]);
  if (ready(local) && local.env) return local;
  const candidates = process.env.HANDOFF_PYTHON ? [[process.env.HANDOFF_PYTHON]]
    : win ? [['py', '-3'], ['python']] : [['python3'], ['python']];
  let base;
  for (const command of candidates) {
    base = probe(command);
    if (base) break;
  }
  if (!base) throw Error('Set HANDOFF_PYTHON to a Python 3.11+ interpreter with venv.');
  if (ready(base)) return base;
  if (!prepare) throw Error('Missing pinned jsonschema environment. First run with --prepare.');
  // Install only in a dedicated virtual environment, never into the base interpreter.
  if (!fs.existsSync(envDir)) run(base.exe, ['-m', 'venv', envDir]);
  const venv = probe([privatePython]);
  assert(venv?.env && path.resolve(venv.exe) === path.resolve(privatePython), 'Expected a dedicated Python environment');
  const req = path.join(envDir, 'handoff-requirements.txt');
  const subset = sections.map(s => s.replace(/^\s*#.*$/gm, '').trim()).join('\n') + '\n';
  if (!fs.existsSync(req)) fs.writeFileSync(req, subset, {flag: 'wx'});
  assert.equal(fs.readFileSync(req, 'utf8'), subset, 'Private dependency list changed');
  run(privatePython, ['-m', 'pip', '--isolated', '--disable-pip-version-check', '--no-cache-dir',
    'install', '--require-virtualenv', '--only-binary', ':all:', '--require-hashes', '--no-input',
    '--no-compile', '--index-url', 'https://pypi.org/simple', '-r', req]);
  const installed = probe([privatePython]);
  assert(ready(installed) && installed.env, 'Unexpected package version');
  return installed;
}

export async function runtime(prepare) {
  for (const name of Object.keys(files)) await source(name, prepare);
  const python = runtimePython(prepare);
  const {StructuredSkillExecutor} = await import(pathToFileURL(path.join(harness, executor)));
  const runner = new StructuredSkillExecutor({directory: path.join(harness, 'resources/python')});
  return {runner, python};
}
