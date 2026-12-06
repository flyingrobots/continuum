import { defineTool, main as parleyMain } from 'parley-vous/write';
import { initWarp } from './init.mjs';
import { locateWarpspacePath } from './locator.mjs';
import {
  doctorWarpspace,
  installWarpspace,
  lockWarpspace,
  syncWarpspace,
  verifyWarpspace
} from './warpspace.mjs';

const RESULT_SCHEMA = {
  type: 'object',
  required: ['event'],
  properties: {
    event: { const: 'result' }
  },
  additionalProperties: true
};

const SCHEMAS = {
  init: { id: 'qw.init.result', version: '1.0.0', schema: RESULT_SCHEMA },
  install: { id: 'qw.install.result', version: '1.0.0', schema: RESULT_SCHEMA },
  lock: { id: 'qw.warpspace.lock.result', version: '1.0.0', schema: RESULT_SCHEMA },
  verify: { id: 'qw.warpspace.verify.result', version: '1.0.0', schema: RESULT_SCHEMA },
  sync: { id: 'qw.warpspace.sync.result', version: '1.0.0', schema: RESULT_SCHEMA },
  doctor: { id: 'qw.warpspace.doctor.result', version: '1.0.0', schema: RESULT_SCHEMA },
  locate: { id: 'qw.warpspace.locate.result', version: '1.0.0', schema: RESULT_SCHEMA }
};

const qwTool = defineTool({
  name: 'qw',
  version: '0.1.0',
  retention: { count: 50 },
  commands: {
    init: {
      intent: 'Bootstrap a new Continuum WARPspace',
      effects: {
        reads: ['<cwd>'],
        writes: ['<projectDir>'],
        network: false,
        idempotent: false
      },
      emits: [SCHEMAS.init]
    },
    install: {
      intent: 'Lock, sync, project runtime, and verify a WARPspace',
      effects: {
        reads: ['<manifest>'],
        writes: ['<root>'],
        network: true,
        idempotent: true
      },
      emits: [SCHEMAS.install]
    },
    warpspace: {
      intent: 'Manage pinned repo constellations (lock, verify, sync, doctor, locate)',
      effects: {
        reads: ['<manifest|lock>'],
        writes: ['<root|lock>'],
        network: true,
        idempotent: true
      },
      emits: [
        SCHEMAS.lock,
        SCHEMAS.verify,
        SCHEMAS.sync,
        SCHEMAS.doctor,
        SCHEMAS.locate
      ]
    }
  },
  human: formatHumanLine
});

export async function main(argv, io = {}) {
  const stdout = toSink(io.stdout);
  const stderr = toSink(io.stderr);
  let parsedCommand = null;

  const opts = {
    ...(io.cwd !== undefined ? { cwd: io.cwd } : {}),
    ...(io.env !== undefined ? { env: io.env } : {}),
    ...(io.home !== undefined ? { home: io.home } : {}),
    ...(io.history !== undefined ? { history: io.history } : {}),
    ...(io.now !== undefined ? { now: io.now } : {}),
    ...(stdout ? { stdout } : {}),
    ...(stderr ? { stderr } : {}),
    resolved: (args, command) => {
      parsedCommand = parseInvocation(args, command);
      if (parsedCommand.name === 'warpspace') {
        return {
          command: 'warpspace',
          subcommand: parsedCommand.subcommand,
          options: parsedCommand.options,
          positionals: parsedCommand.positionals
        };
      }
      return {
        command: parsedCommand.name,
        options: parsedCommand.options,
        positionals: parsedCommand.positionals
      };
    }
  };

  return parleyMain(
    qwTool,
    ['qw', ...argv],
    async (run) => {
      if (parsedCommand.name === 'init') {
        await handleInit(run, parsedCommand.options, parsedCommand.positionals);
        return;
      }
      if (parsedCommand.name === 'install') {
        await handleInstall(run, parsedCommand.options, parsedCommand.positionals);
        return;
      }
      if (parsedCommand.name === 'warpspace') {
        await handleWarpspace(run, parsedCommand);
      }
    },
    opts
  );
}

function parseInvocation(args, command) {
  if (command === 'init') {
    const usage = renderInitUsage();
    const { options, positionals } = parseInitArgs(args, usage);
    if (positionals.length !== 1) {
      throw new UsageError('Expected exactly one project directory.', usage);
    }
    return { name: 'init', options, positionals };
  }

  if (command === 'install') {
    const usage = renderInstallUsage();
    const { options, positionals } = parseInstallArgs(args, usage);
    if (positionals.length > 1) {
      throw new UsageError('Expected at most one manifest path.', usage);
    }
    if (positionals.length === 1 && options.manifest != null) {
      throw new UsageError('Use either positional manifest path or --manifest, not both.', usage);
    }
    return { name: 'install', options, positionals };
  }

  if (command === 'warpspace') {
    const [subcommand, ...rest] = args;
    if (subcommand == null) {
      throw new UsageError('Expected a warpspace subcommand (lock, verify, sync, doctor, locate).', renderWarpspaceUsage());
    }
    if (subcommand === 'lock') {
      const usage = renderWarpspaceLockUsage();
      const { options, positionals } = parseWarpspaceArgs(rest, usage, new Set(['--lock', '--json']));
      if (positionals.length !== 1) {
        throw new UsageError('Expected exactly one manifest path.', usage);
      }
      return { name: 'warpspace', subcommand, options, positionals };
    }
    if (subcommand === 'verify') {
      const usage = renderWarpspaceVerifyUsage();
      const { options, positionals } = parseWarpspaceArgs(rest, usage, new Set(['--root', '--allow-dirty', '--json']));
      if (positionals.length !== 1) {
        throw new UsageError('Expected exactly one warpspace lock path.', usage);
      }
      return { name: 'warpspace', subcommand, options, positionals };
    }
    if (subcommand === 'sync') {
      const usage = renderWarpspaceSyncUsage();
      const { options, positionals } = parseWarpspaceArgs(rest, usage, new Set(['--root', '--json']));
      if (positionals.length !== 1 || options.root == null) {
        throw new UsageError('Expected exactly one warpspace lock path and --root <dir>.', usage);
      }
      return { name: 'warpspace', subcommand, options, positionals };
    }
    if (subcommand === 'doctor') {
      const usage = renderWarpspaceDoctorUsage();
      const { options, positionals } = parseWarpspaceArgs(rest, usage, new Set(['--root', '--allow-dirty', '--json']));
      if (positionals.length !== 1) {
        throw new UsageError('Expected exactly one warpspace lock path.', usage);
      }
      return { name: 'warpspace', subcommand, options, positionals };
    }
    if (subcommand === 'locate') {
      const usage = renderWarpspaceLocateUsage();
      const { options, positionals } = parseWarpspaceLocateArgs(rest, usage);
      if (positionals.length !== 1) {
        throw new UsageError('Expected exactly one path to locate.', usage);
      }
      return { name: 'warpspace', subcommand, options, positionals };
    }
    throw new UsageError(`Unknown warpspace command: ${subcommand}`, renderWarpspaceUsage());
  }

  throw new UsageError(`Unknown command: ${command}`, renderUsage());
}

async function handleInit(run, options, positionals) {
  try {
    const result = await initWarp({
      projectDir: positionals[0],
      manifestPath: options.manifest ?? null,
      profile: options.profile ?? null,
      authorityRoot: options.authorityRoot ?? null,
      force: Boolean(options.force),
      generate: !options.skipGenerate
    });
    run.result({ event: 'result', ...result }, SCHEMAS.init);
    run.end(0);
  } catch (error) {
    reportError(run, error, 'EINIT');
  }
}

async function handleInstall(run, options, positionals) {
  try {
    const result = await installWarpspace({
      manifestPath: positionals[0] ?? options.manifest ?? 'warpspace.toml',
      root: options.root ?? null,
      lockPath: options.lock ?? null,
      allowDirty: Boolean(options.allowDirty),
      skipSync: Boolean(options.skipSync)
    });
    run.result({ event: 'result', ...result }, SCHEMAS.install);
    if (!result.ok) {
      run.error({
        code: 'warpspace.install_verification',
        problem: `Install failed verification for ${result.root}`,
        remedy: 'Run qw warpspace sync or resolve dirty/mismatched checkouts'
      }, { verification: result.verification });
      run.end(1);
      return;
    }
    run.end(0);
  } catch (error) {
    reportError(run, error, 'qw.install_failed');
  }
}

async function handleWarpspace(run, command) {
  const { subcommand, options, positionals } = command;

  if (subcommand === 'lock') {
    try {
      const result = await lockWarpspace({
        manifestPath: positionals[0],
        lockPath: options.lock ?? null
      });
      run.result({ event: 'result', ...result }, SCHEMAS.lock);
      run.end(0);
    } catch (error) {
      reportError(run, error, 'warpspace.lock_failed');
    }
    return;
  }

  if (subcommand === 'verify') {
    try {
      const result = await verifyWarpspace({
        lockPath: positionals[0],
        root: options.root ?? null,
        allowDirty: Boolean(options.allowDirty)
      });
      run.result({ event: 'result', ...result }, SCHEMAS.verify);
      if (!result.ok) {
        run.error({
          code: 'warpspace.verify_failed',
          problem: `WARPspace verification failed: ${result.root}`,
          remedy: 'Run qw warpspace sync or resolve dirty/mismatched checkouts'
        }, { issues: result.issues });
        run.end(1);
        return;
      }
      run.end(0);
    } catch (error) {
      reportError(run, error, 'warpspace.verify_failed');
    }
    return;
  }

  if (subcommand === 'sync') {
    try {
      const result = await syncWarpspace({
        lockPath: positionals[0],
        root: options.root
      });
      run.result({ event: 'result', ...result }, SCHEMAS.sync);
      run.end(0);
    } catch (error) {
      reportError(run, error, 'warpspace.sync_failed');
    }
    return;
  }

  if (subcommand === 'doctor') {
    try {
      const result = await doctorWarpspace({
        lockPath: positionals[0],
        root: options.root ?? null,
        allowDirty: Boolean(options.allowDirty)
      });
      run.result({ event: 'result', ...result }, SCHEMAS.doctor);
      if (!result.ok) {
        run.error({
          code: 'warpspace.doctor_failed',
          problem: `WARPspace doctor failed: ${result.verification?.root ?? ''}`.trim(),
          remedy: 'Run qw warpspace sync or resolve dirty/mismatched checkouts'
        }, { verification: result.verification });
        run.end(1);
        return;
      }
      run.end(0);
    } catch (error) {
      reportError(run, error, 'warpspace.doctor_failed');
    }
    return;
  }

  if (subcommand === 'locate') {
    try {
      const result = await locateWarpspacePath({
        lockPath: options.lock ?? 'warpspace.lock.json',
        root: options.root ?? null,
        cwd: options.cwd ?? null,
        basis: options.basis ?? null,
        inputPath: positionals[0]
      });
      run.result({ event: 'result', ...result }, SCHEMAS.locate);
      run.end(0);
    } catch (error) {
      reportError(run, error, 'warpspace.locate_failed');
    }
  }
}

function reportError(run, error, fallbackCode) {
  run.error({
    code: toParleyCode(error?.code, fallbackCode),
    problem: error?.message ?? String(error),
    remedy: 'Check the command arguments and target WARPspace files'
  }, error?.code ? { rawCode: String(error.code) } : undefined);
  run.end(1);
}

function toParleyCode(rawCode, fallbackCode) {
  if (typeof rawCode !== 'string' || rawCode.trim() === '') {
    return fallbackCode;
  }
  const normalized = rawCode
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_.]+/g, '_')
    .replace(/^_+|_+$/g, '');
  if (/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/.test(normalized)) {
    return normalized;
  }
  if (/^[a-z0-9_]+$/.test(normalized)) {
    const [ns] = fallbackCode.split('.');
    return `${ns}.${normalized}`;
  }
  return fallbackCode;
}

function formatHumanLine(line) {
  if (line.event !== 'result') {
    return null;
  }
  const schemaId = line._schema?.id;
  if (schemaId === SCHEMAS.init.id) {
    const lines = [
      `Initialized WARPspace: ${line.projectDir}`,
      `Release: ${line.releaseId}`,
      `Manifest: ${line.manifestPath}`,
      `Template: ${line.template?.id}`,
      `Config: ${line.warpspacePath}`,
      `Lock: ${line.lockPath}`,
      line.toolchain?.node != null
        ? `Node runtime: ${line.toolchain.node.version} via ${line.toolchain.node.source}`
        : 'Node runtime: not installed',
      `Wesley tool: ${line.toolchain?.wesley?.package ?? 'wesley'} ${line.toolchain?.wesley?.version ?? ''}`.trimEnd(),
      `Materialized families: ${(line.materializedFamilies ?? []).map(family => family.id).join(', ')}`,
      line.generated === 'completed'
        ? `Generation: ${(line.generatedCommands ?? []).length} Wesley command(s) completed`
        : 'Generation: skipped by flag'
    ];
    return lines.join('\n');
  }
  if (schemaId === SCHEMAS.install.id) {
    if (!line.ok) {
      return renderWarpspaceIssues(line.verification);
    }
    const lines = [
      `Installed WARPspace: ${line.root}`,
      `Lock: ${line.lockPath}`,
      `Repos: ${line.locked?.repoCount}`,
      ...(line.sync != null ? [`Synced repos: ${line.sync.repos.length}`] : []),
      line.runtime?.status === 'written'
        ? `Runtime: ${line.runtime.path}`
        : `Runtime: ${line.runtime?.status} (${line.runtime?.reason})`
    ];
    return lines.join('\n');
  }
  if (schemaId === SCHEMAS.lock.id) {
    return `Locked WARPspace: ${line.lockPath}\nRepos: ${line.repoCount}`;
  }
  if (schemaId === SCHEMAS.verify.id) {
    return line.ok
      ? `WARPspace verified: ${line.root}`
      : renderWarpspaceIssues(line);
  }
  if (schemaId === SCHEMAS.sync.id) {
    const lines = [`Synced WARPspace: ${line.root}`];
    for (const repo of line.repos ?? []) {
      lines.push(`- ${repo.name}: ${repo.resolved} at ${repo.path}`);
    }
    return lines.join('\n');
  }
  if (schemaId === SCHEMAS.doctor.id) {
    return line.ok
      ? 'WARPspace doctor: ok'
      : renderWarpspaceIssues(line.verification);
  }
  if (schemaId === SCHEMAS.locate.id) {
    return String(line.basisLocator ?? line.locator);
  }
  return null;
}

function toSink(target) {
  if (typeof target === 'function') {
    return { write: target };
  }
  if (typeof target?.write === 'function') {
    return { write: target.write.bind(target) };
  }
  return null;
}

class UsageError extends Error {
  constructor(message, usage) {
    super(message);
    this.code = 'EUSAGE';
    this.usage = usage;
  }
}

function parseInitArgs(argv, usage) {
  const options = {};
  const positionals = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }

    switch (token) {
      case '--profile':
        options.profile = requireValue(argv, ++index, token, usage);
        break;
      case '--manifest':
        options.manifest = requireValue(argv, ++index, token, usage);
        break;
      case '--authority-root':
        options.authorityRoot = requireValue(argv, ++index, token, usage);
        break;
      case '--json':
        options.json = true;
        break;
      case '--quiet':
      case '-q':
        options.quiet = true;
        break;
      case '--skip-generate':
        options.skipGenerate = true;
        break;
      case '--force':
        options.force = true;
        break;
      default:
        throw new UsageError(`Unknown option: ${token}`, usage);
    }
  }

  return { options, positionals };
}

function parseInstallArgs(argv, usage) {
  const options = {};
  const positionals = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (!token.startsWith('-')) {
      positionals.push(token);
      continue;
    }

    switch (token) {
      case '--manifest':
        options.manifest = requireValue(argv, ++index, token, usage);
        break;
      case '--root':
        options.root = requireValue(argv, ++index, token, usage);
        break;
      case '--lock':
        options.lock = requireValue(argv, ++index, token, usage);
        break;
      case '--allow-dirty':
        options.allowDirty = true;
        break;
      case '--skip-sync':
        options.skipSync = true;
        break;
      case '--json':
        options.json = true;
        break;
      case '--quiet':
      case '-q':
        options.quiet = true;
        break;
      default:
        throw new UsageError(`Unknown option: ${token}`, usage);
    }
  }

  return { options, positionals };
}

function parseWarpspaceArgs(argv, usage, allowedFlags = new Set()) {
  const options = {};
  const positionals = [];
  const flags = allowedFlags instanceof Set ? allowedFlags : new Set(allowedFlags);

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }

    if (!flags.has(token)) {
      throw new UsageError(`Unknown option: ${token}`, usage);
    }

    switch (token) {
      case '--lock':
        options.lock = requireValue(argv, ++index, token, usage);
        break;
      case '--root':
        options.root = requireValue(argv, ++index, token, usage);
        break;
      case '--allow-dirty':
        options.allowDirty = true;
        break;
      case '--json':
        options.json = true;
        break;
      default:
        throw new UsageError(`Unknown option: ${token}`, usage);
    }
  }

  return { options, positionals };
}

function parseWarpspaceLocateArgs(argv, usage) {
  const options = {};
  const positionals = [];

  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];

    if (!token.startsWith('--')) {
      positionals.push(token);
      continue;
    }

    switch (token) {
      case '--lock':
        options.lock = requireValue(argv, ++index, token, usage);
        break;
      case '--root':
        options.root = requireValue(argv, ++index, token, usage);
        break;
      case '--cwd':
        options.cwd = requireValue(argv, ++index, token, usage);
        break;
      case '--basis':
        options.basis = requireValue(argv, ++index, token, usage);
        break;
      case '--json':
        options.json = true;
        break;
      default:
        throw new UsageError(`Unknown option: ${token}`, usage);
    }
  }

  return { options, positionals };
}

function requireValue(argv, index, flag, usage) {
  const value = argv[index];
  if (value == null || value.startsWith('-')) {
    throw new UsageError(`Missing value for ${flag}`, usage);
  }
  return value;
}

function renderUsage() {
  return [
    'qw - Bootstrap and manage a Continuum WARPspace',
    '',
    'Usage:',
    '  qw init <projectDir> [--profile demo] [--manifest <path>]',
    '  qw install [warpspace.toml] [--manifest <path>] [--root <dir>] [--lock <path>] [--skip-sync] [--json]',
    '  qw warpspace <lock|verify|sync|doctor|locate> ...',
    ''
  ].join('\n');
}

function renderInitUsage() {
  return 'Usage: qw init <projectDir> [--profile demo] [--manifest <path>]\n';
}

function renderInstallUsage() {
  return 'Usage: qw install [warpspace.toml] [--manifest <path>] [--root <dir>] [--lock <path>] [--skip-sync] [--json]\n';
}

function renderWarpspaceUsage() {
  return [
    'qw warpspace - Manage pinned repo constellations',
    '',
    'Usage:',
    '  qw warpspace lock <manifest.toml> [--lock <path>] [--json]',
    '  qw warpspace verify <warpspace.lock.json> [--root <dir>] [--allow-dirty] [--json]',
    '  qw warpspace sync <warpspace.lock.json> --root <dir> [--json]',
    '  qw warpspace doctor <warpspace.lock.json> [--root <dir>] [--allow-dirty] [--json]',
    '  qw warpspace locate <path> [--lock <path>] [--root <dir>] [--cwd <dir>] [--basis <ref>] [--json]',
    ''
  ].join('\n');
}

function renderWarpspaceLockUsage() {
  return 'Usage: qw warpspace lock <manifest.toml> [--lock <path>] [--json]\n';
}

function renderWarpspaceVerifyUsage() {
  return 'Usage: qw warpspace verify <warpspace.lock.json> [--root <dir>] [--allow-dirty] [--json]\n';
}

function renderWarpspaceSyncUsage() {
  return 'Usage: qw warpspace sync <warpspace.lock.json> --root <dir> [--json]\n';
}

function renderWarpspaceDoctorUsage() {
  return 'Usage: qw warpspace doctor <warpspace.lock.json> [--root <dir>] [--allow-dirty] [--json]\n';
}

function renderWarpspaceLocateUsage() {
  return 'Usage: qw warpspace locate <path> [--lock <warpspace.lock.json>] [--root <dir>] [--cwd <dir>] [--basis <ref>] [--json]\n';
}

function renderWarpspaceIssues(result) {
  const lines = [
    `WARPspace verification failed: ${result.root}`,
    ''
  ];
  for (const issue of result.issues ?? []) {
    lines.push(`- ${issue.repo}: ${issue.code}`);
    if (issue.path) {
      lines.push(`  path: ${issue.path}`);
    }
    if (issue.expected) {
      lines.push(`  expected: ${issue.expected}`);
    }
    if (issue.actual) {
      lines.push(`  actual: ${issue.actual}`);
    }
    if (issue.evidence) {
      const evidence = Array.isArray(issue.evidence)
        ? issue.evidence.join('\n')
        : issue.evidence;
      lines.push(`  evidence: ${evidence}`);
    }
  }
  lines.push('');
  return lines.join('\n');
}
