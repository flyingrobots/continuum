import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { main } from '../src/cli.mjs';
import { checkRecord, schemaSubsetGap } from 'parley-vous/write';
import {
  installWarpspace,
  lockWarpspace,
  syncWarpspace,
  verifyWarpspace,
  defaultRunCommand
} from '../src/warpspace.mjs';

function assertNoStackTrace(stderr) {
  assert.doesNotMatch(stderr, /\n\s+at\s+/);
  assert.doesNotMatch(stderr, /\bnode:internal\b/);
}

test('warpspace lock resolves repo refs, syncs checkouts, and verifies clean heads', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const syncRoot = path.join(tempDir, 'sync');
  const manifestPath = path.join(tempDir, 'jedit-echo.toml');
  const lockPath = path.join(tempDir, 'jedit-echo.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });
    const jedit = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'jedit'),
      fileName: 'jedit.txt',
      content: 'jedit\n'
    });

    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "jedit-echo-dev"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        'rev = "main"',
        'path = "echo"',
        '',
        '[repos.jedit]',
        `git = ${JSON.stringify(jedit.repoPath)}`,
        `rev = ${JSON.stringify(jedit.head)}`,
        'path = "jedit"',
        '',
        '[crates]',
        'wesley-core = "0.0.2"',
        ''
      ].join('\n'),
      'utf8'
    );

    const lockResult = await lockWarpspace({
      manifestPath,
      lockPath,
      now: () => new Date('2026-05-09T19:00:00.000Z')
    });

    assert.equal(lockResult.repoCount, 2);
    assert.equal(lockResult.lock.repos.find(repo => repo.name === 'echo').resolved, echo.head);
    assert.equal(lockResult.lock.repos.find(repo => repo.name === 'jedit').resolution, 'literal-sha');

    const syncResult = await syncWarpspace({ lockPath, root: syncRoot });
    assert.deepEqual(
      Object.fromEntries(syncResult.repos.map(repo => [repo.name, repo.cloned])),
      {
        echo: true,
        jedit: true
      }
    );

    const verifyResult = await verifyWarpspace({ lockPath, root: syncRoot });
    assert.equal(verifyResult.ok, true);
    assert.deepEqual(verifyResult.issues, []);

    await writeFile(path.join(syncRoot, 'echo', 'echo.txt'), 'dirty\n', 'utf8');
    const dirtyResult = await verifyWarpspace({ lockPath, root: syncRoot });
    assert.equal(dirtyResult.ok, false);
    assert.ok(
      dirtyResult.issues.some(issue => issue.repo === 'echo' && issue.code === 'dirty-worktree'),
      `expected dirty-worktree on echo, got ${JSON.stringify(dirtyResult.issues)}`
    );

    const cli = await runCli(['warpspace', 'verify', lockPath, '--root', syncRoot, '--json']);
    assert.equal(cli.code, 1);
    assert.equal(cli.result.ok, false);
    assert.ok(
      cli.result.issues.some(issue => issue.repo === 'echo' && issue.code === 'dirty-worktree'),
      `expected dirty-worktree in CLI output, got ${JSON.stringify(cli.result.issues)}`
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace sync repairs origin and creates nested checkout directories', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const syncRoot = path.join(tempDir, 'sync');
  const manifestPath = path.join(tempDir, 'nested.toml');
  const lockPath = path.join(tempDir, 'nested.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "nested"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        `rev = ${JSON.stringify(echo.head)}`,
        'path = "nested/repos/echo"',
        ''
      ].join('\n'),
      'utf8'
    );

    await lockWarpspace({
      manifestPath,
      lockPath,
      now: () => new Date('2026-05-09T19:00:00.000Z')
    });

    const firstSync = await syncWarpspace({ lockPath, root: syncRoot });
    const checkoutPath = path.join(syncRoot, 'nested', 'repos', 'echo');
    assert.equal(firstSync.repos[0].cloned, true);
    assert.equal(await pathExists(path.join(checkoutPath, '.git')), true);

    git(['remote', 'set-url', 'origin', 'https://example.invalid/wrong.git'], checkoutPath);

    const secondSync = await syncWarpspace({ lockPath, root: syncRoot });
    assert.equal(secondSync.repos[0].cloned, false);
    assert.equal(git(['remote', 'get-url', 'origin'], checkoutPath).stdout.trim(), echo.repoPath);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install locks, syncs, verifies, and writes a devcontainer runtime projection', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'jim');
  const manifestPath = path.join(root, 'warpspace.toml');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await mkdir(root, { recursive: true });
    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "jim"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        `rev = ${JSON.stringify(echo.head)}`,
        'path = "echo"',
        '',
        '[runtime.default]',
        'kind = "devcontainer"',
        'mount = "/warpspaces/jim"',
        '',
        '[runtime.default.image]',
        'ref = "ghcr.io/flyingrobots/jim-runtime:test"',
        '',
        '[runtime.default.env]',
        'JIM_WARPSPACE_ROOT = "/warpspaces/jim"',
        ''
      ].join('\n'),
      'utf8'
    );

    const cli = await runCli(['install', manifestPath, '--json']);
    assert.equal(cli.code, 0);
    const parsed = cli.result;
    assert.equal(parsed.ok, true);
    assert.equal(parsed.locked.repoCount, 1);
    assert.equal(parsed.runtime.status, 'written');
    assert.equal(parsed.runtime.mount, '/warpspaces/jim');

    const lock = JSON.parse(await readFile(path.join(root, 'warpspace.lock.json'), 'utf8'));
    assert.equal(lock.repos[0].resolved, echo.head);
    assert.equal(lock.runtime.default.kind, 'devcontainer');

    const devcontainer = JSON.parse(
      await readFile(path.join(root, '.devcontainer', 'devcontainer.json'), 'utf8')
    );
    assert.equal(devcontainer.name, 'jim runtime');
    assert.equal(devcontainer.image, 'ghcr.io/flyingrobots/jim-runtime:test');
    assert.equal(devcontainer.workspaceFolder, '/warpspaces/jim');
    assert.equal(
      devcontainer.workspaceMount,
      'source=${localWorkspaceFolder},target=/warpspaces/jim,type=bind,consistency=cached'
    );
    assert.deepEqual(devcontainer.remoteEnv, {
      JIM_WARPSPACE_ROOT: '/warpspaces/jim'
    });
    assert.equal(await pathExists(path.join(root, 'echo', '.git')), true);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install rejects devcontainer runtime profiles without an image', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'jim');
  const manifestPath = path.join(root, 'warpspace.toml');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await mkdir(root, { recursive: true });
    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "jim"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        'rev = "main"',
        'path = "echo"',
        '',
        '[runtime.default]',
        'kind = "devcontainer"',
        'mount = "/warpspaces/jim"',
        ''
      ].join('\n'),
      'utf8'
    );

    const cli = await runCli(['install', manifestPath]);
    assert.equal(cli.code, 1);
    assert.match(cli.stderr, /\[runtime\.default\.image]/);
    assert.equal(await pathExists(path.join(root, '.devcontainer', 'devcontainer.json')), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install rejects devcontainer runtime profiles without a mount', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'jim');
  const manifestPath = path.join(root, 'warpspace.toml');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await mkdir(root, { recursive: true });
    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "jim"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        'rev = "main"',
        'path = "echo"',
        '',
        '[runtime.default]',
        'kind = "devcontainer"',
        '',
        '[runtime.default.image]',
        'ref = "ghcr.io/flyingrobots/jim-runtime:test"',
        ''
      ].join('\n'),
      'utf8'
    );

    const cli = await runCli(['install', manifestPath]);
    assert.equal(cli.code, 1);
    assert.match(cli.stderr, /\[runtime\.default]\.mount/);
    assert.equal(await pathExists(path.join(root, '.devcontainer', 'devcontainer.json')), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install rejects devcontainer mount paths that inject workspaceMount fields', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'jim');
  const manifestPath = path.join(root, 'warpspace.toml');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await mkdir(root, { recursive: true });
    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "jim"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        'rev = "main"',
        'path = "echo"',
        '',
        '[runtime.default]',
        'kind = "devcontainer"',
        'mount = "/warpspaces/jim,type=volume"',
        '',
        '[runtime.default.image]',
        'ref = "ghcr.io/flyingrobots/jim-runtime:test"',
        ''
      ].join('\n'),
      'utf8'
    );

    const cli = await runCli(['install', manifestPath]);
    assert.equal(cli.code, 1);
    assert.match(cli.stderr, /\[runtime\.default]\.mount.*comma/);
    assert.equal(await pathExists(path.join(root, '.devcontainer', 'devcontainer.json')), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install rejects nonscalar devcontainer runtime env values', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const arrayRoot = path.join(tempDir, 'array-env');
  const tableRoot = path.join(tempDir, 'table-env');
  const arrayManifestPath = path.join(arrayRoot, 'warpspace.toml');
  const tableManifestPath = path.join(tableRoot, 'warpspace.toml');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await writeRuntimeEnvManifest({
      root: arrayRoot,
      manifestPath: arrayManifestPath,
      repoPath: echo.repoPath,
      envLines: [
        '[runtime.default.env]',
        'BROKEN = ["a", "b"]'
      ]
    });
    const arrayCli = await runCli(['install', arrayManifestPath]);
    assert.equal(arrayCli.code, 1);
    assert.match(arrayCli.stderr, /\[runtime\.default\.env\.BROKEN]/);
    assert.equal(await pathExists(path.join(arrayRoot, '.devcontainer', 'devcontainer.json')), false);

    await writeRuntimeEnvManifest({
      root: tableRoot,
      manifestPath: tableManifestPath,
      repoPath: echo.repoPath,
      envLines: [
        '[runtime.default.env.BROKEN]',
        'VALUE = "x"'
      ]
    });
    const tableCli = await runCli(['install', tableManifestPath]);
    assert.equal(tableCli.code, 1);
    assert.match(tableCli.stderr, /\[runtime\.default\.env\.BROKEN]/);
    assert.equal(await pathExists(path.join(tableRoot, '.devcontainer', 'devcontainer.json')), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install skip-sync without checkouts reports verification failure without success text', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'jim');
  const manifestPath = path.join(root, 'warpspace.toml');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await mkdir(root, { recursive: true });
    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "jim"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        'rev = "main"',
        'path = "echo"',
        '',
        '[runtime.default]',
        'kind = "devcontainer"',
        'mount = "/warpspaces/jim"',
        '',
        '[runtime.default.image]',
        'ref = "ghcr.io/flyingrobots/jim-runtime:test"',
        ''
      ].join('\n'),
      'utf8'
    );

    const cli = await runCli(['install', manifestPath, '--skip-sync']);
    assert.equal(cli.code, 1);
    assert.equal(cli.result.ok, false);
    assert.equal(cli.error.code, 'warpspace.install_verification');
    assert.match(cli.error.problem, /Install failed/);
    assert.ok(cli.result.verification.issues.some(issue => issue.code === 'missing-checkout'));
    assert.equal(await pathExists(path.join(root, '.devcontainer', 'devcontainer.json')), true);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install json mode serializes thrown install errors as json', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));

  try {
    const cli = await runCli(['install', path.join(tempDir, 'missing.toml'), '--json']);

    assert.equal(cli.code, 1);
    assert.equal(cli.error.event, 'error');
    assert.equal(cli.error.code, 'qw.ewarpspace_manifest_not_found');
    assert.match(cli.error.problem, /Warpspace manifest not found/);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('install preserves an unchanged lock on repeated runs', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'jim');
  const manifestPath = path.join(root, 'warpspace.toml');
  const lockPath = path.join(root, 'warpspace.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await mkdir(root, { recursive: true });
    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "jim"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        `rev = ${JSON.stringify(echo.head)}`,
        'path = "echo"',
        '',
        '[runtime.default]',
        'kind = "devcontainer"',
        'mount = "/warpspaces/jim"',
        '',
        '[runtime.default.image]',
        'ref = "ghcr.io/flyingrobots/jim-runtime:test"',
        ''
      ].join('\n'),
      'utf8'
    );

    const first = await installWarpspace({
      manifestPath,
      now: () => new Date('2026-05-09T19:00:00.000Z')
    });
    assert.equal(first.ok, true);
    const firstLock = await readFile(lockPath, 'utf8');

    const second = await installWarpspace({
      manifestPath,
      now: () => new Date('2026-05-10T19:00:00.000Z')
    });
    assert.equal(second.ok, true);
    assert.equal(second.sync.repos[0].cloned, false);
    assert.equal(await readFile(lockPath, 'utf8'), firstLock);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace rejects checkout paths outside the root', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const syncRoot = path.join(tempDir, 'sync');
  const manifestPath = path.join(tempDir, 'escape.toml');
  const lockPath = path.join(tempDir, 'escape.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "escape"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        `rev = ${JSON.stringify(echo.head)}`,
        'path = "echo"',
        ''
      ].join('\n'),
      'utf8'
    );

    const lockResult = await lockWarpspace({
      manifestPath,
      lockPath,
      now: () => new Date('2026-05-09T19:00:00.000Z')
    });
    const escaped = {
      ...lockResult.lock,
      repos: [
        {
          ...lockResult.lock.repos[0],
          path: '../escape'
        }
      ]
    };
    await writeFile(lockPath, JSON.stringify(escaped, null, 2) + '\n', 'utf8');

    await assert.rejects(
      () => verifyWarpspace({ lockPath, root: syncRoot }),
      /must not contain "\.\." segments|resolves outside|must be relative/
    );
    await assert.rejects(
      () => syncWarpspace({ lockPath, root: syncRoot }),
      /must not contain "\.\." segments|resolves outside|must be relative/
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace help and usage errors stay user-facing', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));

  // Help exits cleanly to stdout; its wording is the CLI's concern, not the test's.
  const topHelp = await runCli(['--help']);
  assert.equal(topHelp.code, 0);
  assert.equal(topHelp.stderr, '');

  const installHelp = await runCli(['install', '--help']);
  assert.equal(installHelp.code, 0);
  assert.equal(installHelp.stderr, '');

  const help = await runCli(['warpspace', 'lock', '--help']);
  assert.equal(help.code, 0);
  assert.equal(help.stderr, '');

  // Usage errors exit with Parley-vous startup failure (3), identify which input was rejected, and never leak a stack trace.
  const usageError = await runCli(['init', 'demo-app', '--manifest']);
  assert.equal(usageError.code, 3);
  assert.match(usageError.stderr, /Missing value for --manifest/);
  assertNoStackTrace(usageError.stderr);

  const shortFlagError = await runCli(['warpspace', 'sync', 'demo.lock.json', '--root', '-q']);
  assert.equal(shortFlagError.code, 3);
  assert.match(shortFlagError.stderr, /Missing value for --root/);
  assertNoStackTrace(shortFlagError.stderr);

  const disallowedFlag = await runCli(['warpspace', 'lock', 'demo.toml', '--root', os.tmpdir()]);
  assert.equal(disallowedFlag.code, 3);
  assert.match(disallowedFlag.stderr, /Unknown option: --root/);
  assertNoStackTrace(disallowedFlag.stderr);

  const conflictingInstallManifest = await runCli([
    'install',
    'positional-warpspace.toml',
    '--manifest',
    'flag-warpspace.toml'
  ]);
  assert.equal(conflictingInstallManifest.code, 3);
  assert.match(conflictingInstallManifest.stderr, /Use either positional manifest path or --manifest/);
  assertNoStackTrace(conflictingInstallManifest.stderr);

  const quietInstall = await runCli(['install', '-q']);
  assert.equal(quietInstall.code, 1);
  assert.match(quietInstall.stderr, /Warpspace manifest not found: .*warpspace\.toml/);
  assert.doesNotMatch(quietInstall.stderr, /Warpspace manifest not found: .*-q/);
  assertNoStackTrace(quietInstall.stderr);

  try {
    const missingManifest = await runCli(['install', path.join(tempDir, 'missing.toml')]);
    assert.equal(missingManifest.code, 1);
    assert.match(missingManifest.stderr, /Warpspace manifest not found/);
    assertNoStackTrace(missingManifest.stderr);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace locate normalizes host and container projections to one typed locator', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const lockPath = path.join(tempDir, 'warpspace.lock.json');
  const hostRoot = path.join(tempDir, 'Users', 'james', 'git', 'jim');
  const containerRoot = '/warpspaces/jim';

  try {
    await writeLocateLock(lockPath);

    const host = await runCli([
      'warpspace',
      'locate',
      '../echo/src/lib.rs',
      '--lock',
      lockPath,
      '--root',
      hostRoot,
      '--cwd',
      path.join(hostRoot, 'jedit'),
      '--basis',
      'basis:demo',
      '--json'
    ]);
    assert.equal(host.code, 0);
    const hostParsed = host.result;

    const container = await runCli([
      'warpspace',
      'locate',
      '../echo/src/lib.rs',
      '--lock',
      lockPath,
      '--root',
      containerRoot,
      '--cwd',
      `${containerRoot}/jedit`,
      '--basis',
      'basis:demo',
      '--json'
    ]);
    assert.equal(container.code, 0);
    const containerParsed = container.result;

    assert.deepEqual(hostParsed.typedLocator, {
      kind: 'warp.locator.v1',
      warpspace: 'jim',
      basis: 'basis:demo',
      segments: ['repo', 'echo', 'src', 'lib.rs']
    });
    assert.deepEqual(containerParsed.typedLocator, hostParsed.typedLocator);
    assert.equal(hostParsed.locator, 'warp://jim/repo/echo/src/lib.rs');
    assert.equal(hostParsed.basisLocator, 'warp@basis:demo://jim/repo/echo/src/lib.rs');
    assert.equal(containerParsed.locator, hostParsed.locator);
    assert.equal(containerParsed.basisLocator, hostParsed.basisLocator);
    assert.equal(hostParsed.runtimeProjection.path, path.join(hostRoot, 'echo', 'src', 'lib.rs'));
    assert.equal(containerParsed.runtimeProjection.path, '/warpspaces/jim/echo/src/lib.rs');
    assert.equal(hostParsed.runtimeProjection.hashScope, 'excluded');
    assert.equal(containerParsed.runtimeProjection.hashScope, 'excluded');
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace locate accepts repo paths whose names begin with dotdot text', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const lockPath = path.join(tempDir, 'warpspace.lock.json');
  const root = path.join(tempDir, 'jim');

  try {
    await writeLocateLock(lockPath);

    const located = await runCli([
      'warpspace',
      'locate',
      '..data/file.txt',
      '--lock',
      lockPath,
      '--root',
      root,
      '--cwd',
      path.join(root, 'echo'),
      '--json'
    ]);
    assert.equal(located.code, 0);
    const parsed = located.result;
    assert.equal(parsed.repo, 'echo');
    assert.equal(parsed.repoRelativePath, '..data/file.txt');
    assert.deepEqual(parsed.typedLocator.segments, ['repo', 'echo', '..data', 'file.txt']);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace locate rejects undeclared siblings and symlink escapes', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const lockPath = path.join(tempDir, 'warpspace.lock.json');
  const root = path.join(tempDir, 'jim');
  const outside = path.join(tempDir, 'outside');

  try {
    await writeLocateLock(lockPath);
    await mkdir(path.join(root, 'echo'), { recursive: true });
    await mkdir(outside, { recursive: true });
    await writeFile(path.join(outside, 'secret.txt'), 'nope\n', 'utf8');
    await symlink(outside, path.join(root, 'echo', 'outside'));
    await symlink(path.join(outside, 'missing'), path.join(root, 'echo', 'dangling'));
    await mkdir(path.join(root, 'jedit'), { recursive: true });
    await writeFile(path.join(root, 'jedit', 'secret.txt'), 'jedit\n', 'utf8');
    await symlink(path.join(root, 'jedit'), path.join(root, 'echo', 'jedit-link'));

    const undeclared = await runCli([
      'warpspace',
      'locate',
      '../bunny/src/lib.rs',
      '--lock',
      lockPath,
      '--root',
      root,
      '--cwd',
      path.join(root, 'jedit'),
      '--json'
    ]);
    assert.equal(undeclared.code, 1);
    assert.equal(undeclared.error.code, 'warpspace.ewarp_locate_undeclared_repo');

    const escaped = await runCli([
      'warpspace',
      'locate',
      'outside/secret.txt',
      '--lock',
      lockPath,
      '--root',
      root,
      '--cwd',
      path.join(root, 'echo'),
      '--json'
    ]);
    assert.equal(escaped.code, 1);
    assert.equal(escaped.error.code, 'warpspace.ewarp_locate_outside_root');

    const escapedNewLeaf = await runCli([
      'warpspace',
      'locate',
      'outside/new.txt',
      '--lock',
      lockPath,
      '--root',
      root,
      '--cwd',
      path.join(root, 'echo'),
      '--json'
    ]);
    assert.equal(escapedNewLeaf.code, 1);
    assert.equal(escapedNewLeaf.error.code, 'warpspace.ewarp_locate_outside_root');

    const danglingEscape = await runCli([
      'warpspace',
      'locate',
      'dangling/new.txt',
      '--lock',
      lockPath,
      '--root',
      root,
      '--cwd',
      path.join(root, 'echo'),
      '--json'
    ]);
    assert.equal(danglingEscape.code, 1);
    assert.equal(danglingEscape.error.code, 'warpspace.ewarp_locate_outside_root');

    const repoEscape = await runCli([
      'warpspace',
      'locate',
      'jedit-link/secret.txt',
      '--lock',
      lockPath,
      '--root',
      root,
      '--cwd',
      path.join(root, 'echo'),
      '--json'
    ]);
    assert.equal(repoEscape.code, 1);
    assert.equal(repoEscape.error.code, 'warpspace.ewarp_locate_outside_repo');
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace locate json errors use locate-domain fallback codes', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const lockPath = path.join(tempDir, 'warpspace.lock.json');

  try {
    await writeFile(lockPath, '{not-json', 'utf8');

    const malformedLock = await runCli([
      'warpspace',
      'locate',
      'echo/file.txt',
      '--lock',
      lockPath,
      '--root',
      tempDir,
      '--cwd',
      tempDir,
      '--json'
    ]);
    assert.equal(malformedLock.code, 1);
    assert.equal(malformedLock.error.code, 'warpspace.locate_failed');
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace locate rejects files that are not constellation locks', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const lockPath = path.join(tempDir, 'not-a-warpspace.lock.json');

  try {
    await writeFile(
      lockPath,
      JSON.stringify({
        kind: 'not-a-warpspace-lock',
        warpspace: {
          name: 'jim'
        },
        repos: [
          {
            name: 'echo',
            path: 'echo'
          }
        ]
      }, null, 2) + '\n',
      'utf8'
    );

    const invalidKind = await runCli([
      'warpspace',
      'locate',
      'echo/file.txt',
      '--lock',
      lockPath,
      '--root',
      tempDir,
      '--cwd',
      tempDir,
      '--json'
    ]);
    assert.equal(invalidKind.code, 1);
    assert.equal(invalidKind.error.code, 'warpspace.ewarp_lock_invalid');
    assert.match(invalidKind.error.problem, /must declare kind "warpspace\.constellation-lock\.v1"/);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace lock rejects unquoted barewords in TOML', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const manifestPath = path.join(tempDir, 'bareword.toml');
  const lockPath = path.join(tempDir, 'bareword.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = demo',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        'rev = "main"',
        'path = "echo"',
        ''
      ].join('\n'),
      'utf8'
    );

    await assert.rejects(
      () => lockWarpspace({ manifestPath, lockPath }),
      /unquoted bareword/
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace lock rejects repo paths outside the manifest root', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const escapeManifestPath = path.join(tempDir, 'escape.toml');
  const escapeLockPath = path.join(tempDir, 'escape.lock.json');
  const absoluteManifestPath = path.join(tempDir, 'absolute.toml');
  const absoluteLockPath = path.join(tempDir, 'absolute.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await writeWarpspaceManifest({
      manifestPath: escapeManifestPath,
      repoPath: echo.repoPath,
      checkoutPath: '../escape'
    });
    await assert.rejects(
      () => lockWarpspace({ manifestPath: escapeManifestPath, lockPath: escapeLockPath }),
      /\[repos\.echo]\.path.*must not contain "\.\." segments/
    );
    assert.equal(await pathExists(escapeLockPath), false);

    await writeWarpspaceManifest({
      manifestPath: absoluteManifestPath,
      repoPath: echo.repoPath,
      checkoutPath: path.join(tempDir, 'absolute')
    });
    await assert.rejects(
      () => lockWarpspace({ manifestPath: absoluteManifestPath, lockPath: absoluteLockPath }),
      /\[repos\.echo]\.path.*must be relative/
    );
    assert.equal(await pathExists(absoluteLockPath), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace lock rejects literal SHA revisions absent from local evidence', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const manifestPath = path.join(tempDir, 'literal-sha.toml');
  const lockPath = path.join(tempDir, 'literal-sha.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "unknown-sha"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        'rev = "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA"',
        'path = "echo"',
        ''
      ].join('\n'),
      'utf8'
    );

    await assert.rejects(
      () => lockWarpspace({ manifestPath, lockPath }),
      /Cannot verify literal sha|not found/
    );
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace lock rejects literal SHA evidence from a mismatched checkout origin', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'jim');
  const manifestPath = path.join(root, 'warpspace.toml');
  const lockPath = path.join(root, 'warpspace.lock.json');

  try {
    const declaredEcho = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'declared-echo'),
      fileName: 'echo.txt',
      content: 'declared\n'
    });
    const impostorEcho = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'impostor-echo'),
      fileName: 'echo.txt',
      content: 'impostor\n'
    });

    await mkdir(root, { recursive: true });
    git(['clone', impostorEcho.repoPath, path.join(root, 'echo')], tempDir);
    await writeWarpspaceManifest({
      manifestPath,
      repoPath: declaredEcho.repoPath,
      checkoutPath: 'echo',
      rev: impostorEcho.head
    });

    await assert.rejects(
      () => lockWarpspace({ manifestPath, lockPath }),
      /Cannot verify literal sha|origin mismatch|not found/
    );
    assert.equal(await pathExists(lockPath), false);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('warpspace lock accepts reachable literal SHA revisions not advertised as refs', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const manifestPath = path.join(tempDir, 'reachable-sha.toml');
  const lockPath = path.join(tempDir, 'reachable-sha.lock.json');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'first\n'
    });
    const firstHead = echo.head;
    await writeFile(path.join(echo.repoPath, 'echo.txt'), 'second\n', 'utf8');
    git(['add', 'echo.txt'], echo.repoPath);
    git([
      '-c',
      'user.name=Warp Test',
      '-c',
      'user.email=warp-test@example.invalid',
      '-c',
      'commit.gpgsign=false',
      'commit',
      '-m',
      'second'
    ], echo.repoPath);
    const secondHead = git(['rev-parse', 'HEAD'], echo.repoPath).stdout.trim();
    assert.notEqual(firstHead, secondHead);

    await writeWarpspaceManifest({
      manifestPath,
      repoPath: pathToFileURL(echo.repoPath).href,
      checkoutPath: 'echo',
      rev: firstHead
    });

    const lockResult = await lockWarpspace({ manifestPath, lockPath });

    assert.equal(lockResult.lock.repos[0].resolved, firstHead);
    assert.equal(lockResult.lock.repos[0].resolution, 'literal-sha');
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('defaultRunCommand returns command-execution failures in stderr', () => {
  const result = defaultRunCommand({
    command: 'definitely-not-a-real-command',
    args: [],
    cwd: undefined
  });

  assert.equal(result.status, 1);
  assert.match(result.stderr, /not found|ENOENT/);
});

async function createGitRepo({ repoPath, fileName, content }) {
  await mkdir(repoPath, { recursive: true });
  git(['init'], repoPath);
  git(['symbolic-ref', 'HEAD', 'refs/heads/main'], repoPath);
  await writeFile(path.join(repoPath, fileName), content, 'utf8');
  git(['add', fileName], repoPath);
  git([
    '-c',
    'user.name=Warp Test',
    '-c',
    'user.email=warp-test@example.invalid',
    '-c',
    'commit.gpgsign=false',
    'commit',
    '-m',
    'init'
  ], repoPath);
  const head = git(['rev-parse', 'HEAD'], repoPath).stdout.trim();
  return { repoPath, head };
}

async function writeWarpspaceManifest({
  manifestPath,
  repoPath,
  checkoutPath,
  rev = 'main'
}) {
  await writeFile(
    manifestPath,
    [
      'version = 1',
      '',
      '[warpspace]',
      'name = "jim"',
      '',
      '[repos.echo]',
      `git = ${JSON.stringify(repoPath)}`,
      `rev = ${JSON.stringify(rev)}`,
      `path = ${JSON.stringify(checkoutPath)}`,
      ''
    ].join('\n'),
    'utf8'
  );
}

async function writeRuntimeEnvManifest({
  root,
  manifestPath,
  repoPath,
  envLines
}) {
  await mkdir(root, { recursive: true });
  await writeFile(
    manifestPath,
    [
      'version = 1',
      '',
      '[warpspace]',
      'name = "jim"',
      '',
      '[repos.echo]',
      `git = ${JSON.stringify(repoPath)}`,
      'rev = "main"',
      'path = "echo"',
      '',
      '[runtime.default]',
      'kind = "devcontainer"',
      'mount = "/warpspaces/jim"',
      '',
      '[runtime.default.image]',
      'ref = "ghcr.io/flyingrobots/jim-runtime:test"',
      '',
      ...envLines,
      ''
    ].join('\n'),
    'utf8'
  );
}

async function writeLocateLock(lockPath) {
  await writeFile(
    lockPath,
    JSON.stringify({
      kind: 'warpspace.constellation-lock.v1',
      version: 1,
      lockedAt: '2026-05-09T19:00:00.000Z',
      manifest: {
        path: 'warpspace.toml',
        sha256: 'test'
      },
      warpspace: {
        name: 'jim',
        version: 1
      },
      repos: [
        {
          name: 'jedit',
          git: 'git@github.com:flyingrobots/jedit.git',
          rev: '1111111111111111111111111111111111111111',
          resolved: '1111111111111111111111111111111111111111',
          path: 'jedit',
          resolution: 'literal-sha'
        },
        {
          name: 'echo',
          git: 'git@github.com:flyingrobots/echo.git',
          rev: '2222222222222222222222222222222222222222',
          resolved: '2222222222222222222222222222222222222222',
          path: 'echo',
          resolution: 'literal-sha'
        }
      ],
      crates: {},
      packages: {},
      runtime: {},
      contracts: {}
    }, null, 2) + '\n',
    'utf8'
  );
}

function git(args, cwd) {
  const result = spawnSync('git', args, {
    cwd,
    encoding: 'utf8'
  });
  assert.equal(
    result.status,
    0,
    `git ${args.join(' ')} failed\nstdout:\n${result.stdout}\nstderr:\n${result.stderr}`
  );
  return result;
}

async function pathExists(targetPath) {
  try {
    await stat(targetPath);
    return true;
  } catch (error) {
    if (error?.code === 'ENOENT') {
      return false;
    }
    throw error;
  }
}

function parseJsonl(text) {
  return text
    .split('\n')
    .filter(Boolean)
    .map(line => {
      try {
        return JSON.parse(line);
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

async function runCli(argv) {
  const stdout = [];
  const stderr = [];
  const receiptCwd = await mkdtemp(path.join(os.tmpdir(), 'continuum-parley-'));
  try {
    const code = await main(argv, {
      cwd: receiptCwd,
      history: null,
      stdout: { write: chunk => stdout.push(chunk) },
      stderr: { write: chunk => stderr.push(chunk) }
    });
    const stdoutText = stdout.join('');
    const stderrText = stderr.join('');
    const outLines = parseJsonl(stdoutText);
    const errLines = parseJsonl(stderrText);
    return {
      code,
      stdout: stdoutText,
      stderr: stderrText,
      outLines,
      errLines,
      result: outLines.find(line => line.event === 'result') ?? null,
      error: errLines.find(line => line.event === 'error' || line.event === 'startup.failed') ?? null
    };
  } finally {
    await rm(receiptCwd, { recursive: true, force: true });
  }
}

test('qw emits Parley-vous JSONL with receipt by default and prose with --human', async () => {
  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-'));
  const lockPath = path.join(tempDir, 'warpspace.lock.json');

  try {
    await writeLocateLock(lockPath);
    const jsonl = await runCli([
      'warpspace',
      'locate',
      'echo/src/lib.rs',
      '--lock',
      lockPath,
      '--root',
      tempDir,
      '--cwd',
      tempDir
    ]);
    assert.equal(jsonl.code, 0);
    assert.equal(jsonl.outLines[0]?.event, 'run');
    assert.equal(jsonl.outLines[0]?._schema?.id, 'parley-vous.run.bootstrap');
    assert.equal(jsonl.result?._schema?.id, 'qw.warpspace.locate.result');
    assert.equal(jsonl.result?.locator, 'warp://jim/repo/echo/src/lib.rs');
    assert.equal(jsonl.outLines.at(-1)?.event, 'end');

    const human = await runCli([
      '--human',
      'warpspace',
      'locate',
      'echo/src/lib.rs',
      '--lock',
      lockPath,
      '--root',
      tempDir,
      '--cwd',
      tempDir
    ]);
    assert.equal(human.code, 0);
    assert.match(human.stdout, /warp:\/\/jim\/repo\/echo\/src\/lib\.rs/);
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});

test('qw --schema emits distinct strict Draft 2020-12 schemas for all 7 qw.*.result types', async () => {
  const cli = await runCli(['--schema']);
  assert.equal(cli.code, 0);

  const schemaLines = cli.outLines.filter(
    line => line.event === 'schema' && line.id?.startsWith('qw.')
  );
  const expectedIds = [
    'qw.init.result',
    'qw.install.result',
    'qw.warpspace.lock.result',
    'qw.warpspace.verify.result',
    'qw.warpspace.sync.result',
    'qw.warpspace.doctor.result',
    'qw.warpspace.locate.result'
  ];

  assert.deepEqual(
    schemaLines.map(line => line.id).sort(),
    [...expectedIds].sort()
  );

  const byId = new Map(schemaLines.map(line => [line.id, line.schema]));
  for (const id of expectedIds) {
    const schema = byId.get(id);
    assert.ok(schema, `missing schema for ${id}`);
    assert.equal(schema.$schema, 'https://json-schema.org/draft/2020-12/schema');
    assert.equal(schema.additionalProperties, false, `${id} must set additionalProperties: false`);
    assert.equal(schemaSubsetGap(schema), null, `${id} must stay inside parley-vous schema subset`);
    assert.ok(schema.required.includes('kind'), `${id} must require kind`);
    assert.ok(schema.required.includes('_schema'), `${id} must require _schema`);

    const bogusCheck = checkRecord({ event: 'result', unexpectedField: true }, schema);
    assert.equal(bogusCheck.ok, false, `${id} must reject arbitrary objects`);
  }

  assert.equal(
    new Set(schemaLines.map(line => JSON.stringify(line.schema))).size,
    expectedIds.length,
    'all 7 qw.*.result schemas must be distinct'
  );
});

test('emitted qw.*.result records validate against their declared --schema documents', async () => {
  const schemaCli = await runCli(['--schema']);
  assert.equal(schemaCli.code, 0);
  const schemas = new Map(
    schemaCli.outLines
      .filter(line => line.event === 'schema' && line.id?.startsWith('qw.'))
      .map(line => [line.id, line.schema])
  );

  function assertMatchesDeclaredSchema(cli, expectedSchemaId) {
    assert.ok(cli.result, `expected result record for ${expectedSchemaId}`);
    assert.equal(cli.result._schema?.id, expectedSchemaId);
    const schema = schemas.get(expectedSchemaId);
    assert.ok(schema, `missing declared schema ${expectedSchemaId}`);
    const checked = checkRecord(cli.result, schema);
    assert.equal(
      checked.ok,
      true,
      `${expectedSchemaId} validation failed: ${checked.ok ? '' : checked.errors.join('; ')}`
    );

    const withExtra = checkRecord({ ...cli.result, __unexpectedExtra: 123 }, schema);
    assert.equal(withExtra.ok, false, `${expectedSchemaId} must reject extra top-level properties`);
  }

  const tempDir = await mkdtemp(path.join(os.tmpdir(), 'continuum-warpspace-schemas-'));
  const upstreamRoot = path.join(tempDir, 'upstream');
  const root = path.join(tempDir, 'workspace');
  const manifestPath = path.join(root, 'warpspace.toml');
  const lockPath = path.join(root, 'warpspace.lock.json');
  const initProjectDir = path.join(tempDir, 'init-project');

  try {
    const echo = await createGitRepo({
      repoPath: path.join(upstreamRoot, 'echo'),
      fileName: 'echo.txt',
      content: 'echo\n'
    });

    await mkdir(root, { recursive: true });
    await writeFile(
      manifestPath,
      [
        'version = 1',
        '',
        '[warpspace]',
        'name = "schema-test"',
        '',
        '[repos.echo]',
        `git = ${JSON.stringify(echo.repoPath)}`,
        `rev = ${JSON.stringify(echo.head)}`,
        'path = "echo"',
        ''
      ].join('\n'),
      'utf8'
    );

    // 1. qw warpspace lock
    const lockCli = await runCli(['warpspace', 'lock', manifestPath, '--lock', lockPath]);
    assert.equal(lockCli.code, 0);
    assertMatchesDeclaredSchema(lockCli, 'qw.warpspace.lock.result');

    // 2. qw warpspace sync
    const syncCli = await runCli(['warpspace', 'sync', lockPath, '--root', root]);
    assert.equal(syncCli.code, 0);
    assertMatchesDeclaredSchema(syncCli, 'qw.warpspace.sync.result');

    // 3. qw warpspace verify (ok: true)
    const verifyOkCli = await runCli(['warpspace', 'verify', lockPath, '--root', root]);
    assert.equal(verifyOkCli.code, 0);
    assertMatchesDeclaredSchema(verifyOkCli, 'qw.warpspace.verify.result');

    // 4. qw warpspace doctor (ok: true)
    const doctorOkCli = await runCli(['warpspace', 'doctor', lockPath, '--root', root]);
    assert.equal(doctorOkCli.code, 0);
    assertMatchesDeclaredSchema(doctorOkCli, 'qw.warpspace.doctor.result');

    // 5. qw warpspace locate (without --basis and with --basis)
    const locateCli = await runCli([
      'warpspace', 'locate', 'echo/echo.txt',
      '--lock', lockPath, '--root', root, '--cwd', root
    ]);
    assert.equal(locateCli.code, 0);
    assertMatchesDeclaredSchema(locateCli, 'qw.warpspace.locate.result');

    const locateBasisCli = await runCli([
      'warpspace', 'locate', 'echo/echo.txt',
      '--lock', lockPath, '--root', root, '--cwd', root, '--basis', 'head'
    ]);
    assert.equal(locateBasisCli.code, 0);
    assertMatchesDeclaredSchema(locateBasisCli, 'qw.warpspace.locate.result');

    // 6. qw install (ok: true)
    const installOkCli = await runCli(['install', manifestPath, '--root', root, '--lock', lockPath]);
    assert.equal(installOkCli.code, 0);
    assertMatchesDeclaredSchema(installOkCli, 'qw.install.result');

    // Dirty checkout -> ok: false edges for verify, doctor, and install (--skip-sync on missing root)
    await writeFile(path.join(root, 'echo', 'echo.txt'), 'dirty\n', 'utf8');

    const verifyFailCli = await runCli(['warpspace', 'verify', lockPath, '--root', root]);
    assert.equal(verifyFailCli.code, 1);
    assert.equal(verifyFailCli.result.ok, false);
    assertMatchesDeclaredSchema(verifyFailCli, 'qw.warpspace.verify.result');

    const doctorFailCli = await runCli(['warpspace', 'doctor', lockPath, '--root', root]);
    assert.equal(doctorFailCli.code, 1);
    assert.equal(doctorFailCli.result.ok, false);
    assertMatchesDeclaredSchema(doctorFailCli, 'qw.warpspace.doctor.result');

    const missingRoot = path.join(tempDir, 'missing-root');
    const installFailCli = await runCli([
      'install', manifestPath, '--root', missingRoot, '--lock', lockPath, '--skip-sync'
    ]);
    assert.equal(installFailCli.code, 1);
    assert.equal(installFailCli.result.ok, false);
    assertMatchesDeclaredSchema(installFailCli, 'qw.install.result');

    // 7. qw init --skip-generate
    const initAuthority = path.join(tempDir, 'init-authority');
    const initTemplateDir = path.join(initAuthority, 'template', 'files');
    const initSchemaPath = path.join(initAuthority, 'schema.graphql');
    const initWesleyPath = path.join(initAuthority, 'wesley.mjs');
    const initManifestPath = path.join(initAuthority, 'manifest.json');
    await mkdir(initTemplateDir, { recursive: true });
    await writeFile(path.join(initTemplateDir, 'README.md'), '# __PROJECT_NAME__\n', 'utf8');
    await writeFile(
      path.join(initAuthority, 'template', 'template.json'),
      JSON.stringify({
        kind: 'warpspace.template.v1',
        id: 'schema-test-template',
        directories: ['.warpspace/packages', '.warpspace/cache', '.warpspace/downloads'],
        copyFilesFrom: 'files'
      }) + '\n',
      'utf8'
    );
    await writeFile(initSchemaPath, 'type Query { ok: Boolean! }\n', 'utf8');
    await writeFile(initWesleyPath, 'export default function() {}\n', 'utf8');
    await writeFile(
      initManifestPath,
      JSON.stringify({
        kind: 'continuum.stack-release.v1',
        profile: 'demo',
        releaseId: 'schema-test-release',
        families: [
          {
            id: 'test-family',
            version: '0.1.0',
            sourcePath: 'schema.graphql',
            materializeTo: 'contracts/test.graphql',
            defaultProjections: ['typescript']
          }
        ],
        toolchain: {
          node: { source: 'system', versionRange: '>=18.0.0' },
          wesley: {
            package: '@wesley/host-node',
            version: '0.1.0',
            install: { source: 'local-sibling-entrypoint', path: 'wesley.mjs' }
          }
        },
        bootstrap: {
          template: {
            id: 'schema-test-template',
            artifactPath: 'template/template.json'
          },
          defaultOutputs: {
            typescript: 'generated/ts'
          }
        }
      }) + '\n',
      'utf8'
    );

    const initCli = await runCli([
      'init', initProjectDir,
      '--manifest', initManifestPath,
      '--authority-root', initAuthority,
      '--skip-generate'
    ]);
    assert.equal(initCli.code, 0);
    assertMatchesDeclaredSchema(initCli, 'qw.init.result');
  } finally {
    await rm(tempDir, { recursive: true, force: true });
  }
});
