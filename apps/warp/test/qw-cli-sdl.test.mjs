import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SDL_PATH = path.resolve(__dirname, '..', 'cli.graphql');

const EXPECTED_COMMANDS = [
  'init',
  'install',
  'warpspace.lock',
  'warpspace.verify',
  'warpspace.sync',
  'warpspace.doctor',
  'warpspace.locate'
];

const SEGMENT_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const COMMAND_NAME_RE = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*(?:\.[a-z][a-z0-9]*(?:-[a-z0-9]+)*)*$/;
const LONG_FLAG_RE = /^--[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
const SHORT_FLAG_RE = /^-[A-Za-z]$/;
const SEMVER_RE = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const RESERVED_FLAGS = new Set(['--help', '-h', '--version']);
const REMOVED_FLAGS = new Set(['--json', '--quiet', '-q']);

function stripDescriptionsAndComments(source) {
  let out = '';
  let i = 0;
  while (i < source.length) {
    if (source.startsWith('"""', i)) {
      const end = source.indexOf('"""', i + 3);
      assert.notEqual(end, -1, 'Unterminated block string in SDL');
      i = end + 3;
      out += ' ';
      continue;
    }
    if (source[i] === '#') {
      const nl = source.indexOf('\n', i);
      i = nl === -1 ? source.length : nl + 1;
      out += '\n';
      continue;
    }
    if (source[i] === '"') {
      out += source[i++];
      while (i < source.length && source[i] !== '"') {
        if (source[i] === '\\' && i + 1 < source.length) {
          out += source[i++];
        }
        out += source[i++];
      }
      assert.equal(source[i], '"', 'Unterminated string literal in SDL');
      out += source[i++];
      continue;
    }
    out += source[i++];
  }
  return out;
}

function parseDirectives(text) {
  const directives = [];
  const re = /@([A-Za-z_][A-Za-z0-9_]*)(?:\s*\(([^)]*)\))?/g;
  let match;
  while ((match = re.exec(text)) !== null) {
    const args = {};
    if (match[2]) {
      const argRe = /([A-Za-z_][A-Za-z0-9_]*)\s*:\s*("(?:\\.|[^"\\])*"|\[[^\]]*\]|true|false|-?\d+)/g;
      let argMatch;
      while ((argMatch = argRe.exec(match[2])) !== null) {
        const raw = argMatch[2];
        if (raw.startsWith('"')) {
          args[argMatch[1]] = JSON.parse(raw);
        } else if (raw === 'true' || raw === 'false') {
          args[argMatch[1]] = raw === 'true';
        } else if (/^-?\d+$/.test(raw)) {
          args[argMatch[1]] = Number(raw);
        } else {
          args[argMatch[1]] = raw;
        }
      }
    }
    directives.push({ name: match[1], args });
  }
  return directives;
}

function parseInputFields(body) {
  const fields = [];
  for (const rawLine of body.split('\n')) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(
      /^([A-Za-z_][A-Za-z0-9_]*)\s*:\s*([A-Za-z0-9_\[\]!]+)(?:\s*=\s*(true|false|"(?:\\.|[^"\\])*"|-?\d+))?(.*)$/
    );
    assert.ok(match, `Invalid input field syntax: ${line}`);
    fields.push({
      name: match[1],
      type: match[2],
      defaultValue: match[3] ?? null,
      directives: parseDirectives(match[4] ?? '')
    });
  }
  return fields;
}

function parseSdl(source) {
  const stripped = stripDescriptionsAndComments(source);

  let parenDepth = 0;
  let braceDepth = 0;
  let inString = false;
  for (let i = 0; i < stripped.length; i += 1) {
    const ch = stripped[i];
    if (ch === '"' && stripped[i - 1] !== '\\') {
      inString = !inString;
      continue;
    }
    if (inString) continue;
    if (ch === '(') parenDepth += 1;
    if (ch === ')') parenDepth -= 1;
    if (ch === '{') braceDepth += 1;
    if (ch === '}') braceDepth -= 1;
    assert.ok(parenDepth >= 0, 'Unmatched closing parenthesis in SDL');
    assert.ok(braceDepth >= 0, 'Unmatched closing brace in SDL');
  }
  assert.equal(parenDepth, 0, 'Unclosed parenthesis in SDL');
  assert.equal(braceDepth, 0, 'Unclosed brace in SDL');

  const schemaMatch = stripped.match(/schema\s+([^\{]+)\{([^}]*)\}/);
  assert.ok(schemaMatch, 'Expected schema declaration with directives');
  const schemaDirectives = parseDirectives(schemaMatch[1]);

  const directiveDefs = [];
  const dirDefRe = /directive\s+@([A-Za-z_][A-Za-z0-9_]*)/g;
  let dirMatch;
  while ((dirMatch = dirDefRe.exec(stripped)) !== null) {
    directiveDefs.push(dirMatch[1]);
  }

  const commands = [];
  const inputRe = /input\s+([A-Za-z_][A-Za-z0-9_]*)\s+([^\{]*)\{([^}]*)\}/g;
  let inputMatch;
  while ((inputMatch = inputRe.exec(stripped)) !== null) {
    commands.push({
      typeName: inputMatch[1],
      directives: parseDirectives(inputMatch[2]),
      fields: parseInputFields(inputMatch[3])
    });
  }

  return { stripped, schemaDirectives, directiveDefs, commands };
}

test('apps/warp/cli.graphql declares valid @cliTool and all seven @cliCommand contracts', async () => {
  const source = await readFile(SDL_PATH, 'utf8');
  const { stripped, schemaDirectives, directiveDefs, commands } = parseSdl(source);

  for (const requiredDirective of ['cliTool', 'cliCommand', 'pos', 'flag', 'exclusive']) {
    assert.ok(
      directiveDefs.includes(requiredDirective),
      `Missing directive declaration @${requiredDirective}`
    );
  }

  const cliTool = schemaDirectives.find(d => d.name === 'cliTool');
  assert.ok(cliTool, 'Schema must apply @cliTool');
  assert.equal(cliTool.args.name, 'qw');
  assert.match(cliTool.args.name, SEGMENT_RE);
  assert.match(cliTool.args.version, SEMVER_RE);
  assert.ok(typeof cliTool.args.intent === 'string' && cliTool.args.intent.trim().length > 0);

  assert.equal(commands.length, EXPECTED_COMMANDS.length);
  const byName = new Map();

  for (const cmd of commands) {
    const cliCmd = cmd.directives.find(d => d.name === 'cliCommand');
    assert.ok(cliCmd, `Input ${cmd.typeName} must apply @cliCommand`);
    assert.match(cliCmd.args.name, COMMAND_NAME_RE);
    assert.ok(typeof cliCmd.args.intent === 'string' && cliCmd.args.intent.trim().length > 0);
    assert.equal(typeof cliCmd.args.idempotent, 'boolean');
    assert.equal(typeof cliCmd.args.network, 'boolean');
    if (cliCmd.args.emits !== undefined) {
      assert.equal(cliCmd.args.emits, '[]', `${cliCmd.args.name} must not declare @cliResult emits`);
    }
    assert.ok(!byName.has(cliCmd.args.name), `Duplicate command name: ${cliCmd.args.name}`);
    byName.set(cliCmd.args.name, { ...cmd, meta: cliCmd.args });
  }

  assert.deepEqual([...byName.keys()].sort(), [...EXPECTED_COMMANDS].sort());

  // No callable command may be a strict prefix of another callable command.
  for (const a of byName.keys()) {
    for (const b of byName.keys()) {
      if (a !== b) {
        assert.ok(!b.startsWith(`${a}.`), `Command ${a} is a strict prefix of ${b}`);
      }
    }
  }

  // Per-field cli/v1 invariants across all commands.
  for (const [cmdName, cmd] of byName) {
    const posIndices = [];
    const seenFlags = new Set();
    const exclusiveGroups = new Map();

    for (const field of cmd.fields) {
      const posDirs = field.directives.filter(d => d.name === 'pos');
      const flagDirs = field.directives.filter(d => d.name === 'flag');
      assert.equal(
        posDirs.length + flagDirs.length,
        1,
        `${cmdName}.${field.name} must have exactly one @pos or @flag`
      );

      if (posDirs.length === 1) {
        posIndices.push(posDirs[0].args.index);
        assert.equal(field.defaultValue, null, `${cmdName}.${field.name} positional cannot have default`);
      }

      if (flagDirs.length === 1) {
        const { name: longName, short } = flagDirs[0].args;
        assert.match(longName, LONG_FLAG_RE, `${cmdName}.${field.name} invalid long flag: ${longName}`);
        assert.ok(!RESERVED_FLAGS.has(longName), `${cmdName}.${field.name} collides with reserved flag`);
        assert.ok(!REMOVED_FLAGS.has(longName), `${cmdName}.${field.name} retains removed flag ${longName}`);
        assert.ok(!seenFlags.has(longName), `${cmdName} duplicate flag ${longName}`);
        seenFlags.add(longName);

        if (short !== undefined) {
          assert.match(short, SHORT_FLAG_RE, `${cmdName}.${field.name} invalid short flag: ${short}`);
          assert.ok(!RESERVED_FLAGS.has(short), `${cmdName}.${field.name} collides with reserved short flag`);
          assert.ok(!REMOVED_FLAGS.has(short), `${cmdName}.${field.name} retains removed short flag ${short}`);
          assert.ok(!seenFlags.has(short), `${cmdName} duplicate short flag ${short}`);
          seenFlags.add(short);
        }

        if (field.type.startsWith('Boolean')) {
          assert.equal(field.type, 'Boolean!', `${cmdName}.${field.name} switch must be Boolean! = false`);
          assert.equal(field.defaultValue, 'false', `${cmdName}.${field.name} switch default must be false`);
        }
      }

      const exclDirs = field.directives.filter(d => d.name === 'exclusive');
      assert.ok(exclDirs.length <= 1, `${cmdName}.${field.name} can belong to at most one @exclusive group`);
      if (exclDirs.length === 1) {
        assert.ok(!field.type.endsWith('!'), `${cmdName}.${field.name} in @exclusive must be optional`);
        assert.equal(field.defaultValue, null, `${cmdName}.${field.name} in @exclusive cannot have default`);
        const group = exclDirs[0].args.group;
        assert.ok(group, `${cmdName}.${field.name} @exclusive requires group name`);
        if (!exclusiveGroups.has(group)) exclusiveGroups.set(group, []);
        exclusiveGroups.get(group).push(field.name);
      }
    }

    posIndices.sort((a, b) => a - b);
    assert.deepEqual(
      posIndices,
      posIndices.map((_, idx) => idx),
      `${cmdName} positional indices must be contiguous starting at 0`
    );

    for (const [group, members] of exclusiveGroups) {
      assert.ok(members.length >= 2, `${cmdName} @exclusive(${group}) needs at least 2 fields`);
    }
  }

  // Command-specific contract assertions from DECISION_qw-cli-canon-v1.md and #97.
  const install = byName.get('install');
  const manifestPos = install.fields.find(f => f.name === 'manifestPos');
  const manifestFlag = install.fields.find(f => f.name === 'manifestFlag');
  assert.ok(manifestPos && manifestFlag, 'install must declare manifestPos and manifestFlag');
  assert.equal(manifestPos.type, 'String');
  assert.equal(manifestFlag.type, 'String');
  assert.equal(manifestPos.directives.find(d => d.name === 'exclusive')?.args.group, 'manifestSource');
  assert.equal(manifestFlag.directives.find(d => d.name === 'exclusive')?.args.group, 'manifestSource');

  const sync = byName.get('warpspace.sync');
  const syncRoot = sync.fields.find(f => f.name === 'root');
  assert.ok(syncRoot, 'warpspace.sync must declare root');
  assert.equal(syncRoot.type, 'String!');
  assert.equal(syncRoot.directives.find(d => d.name === 'flag')?.args.name, '--root');

  // Known failure mode: no @cliResult types or applications outside cli/v1 §6.1.
  assert.ok(!/@cliResult\b/.test(stripped), 'SDL must not introduce @cliResult types in #97');
});
