const DRAFT_2020_12 = 'https://json-schema.org/draft/2020-12/schema';
const NON_EMPTY_STRING = { type: 'string', minLength: 1 };
const NULLABLE_STRING = { type: ['string', 'null'] };

const ENVELOPE_PROPERTIES = {
  event: { const: 'result' },
  t: { type: 'integer', minimum: 0, maximum: 9007199254740991 },
  seq: { type: 'integer', minimum: 1, maximum: 9007199254740991 },
  run: NON_EMPTY_STRING
};

const ENVELOPE_REQUIRED = ['event', 't', 'seq', 'run', '_schema'];

function resultEnvelopeSchema(id, { required, properties }) {
  return {
    $schema: DRAFT_2020_12,
    type: 'object',
    additionalProperties: false,
    required: [...ENVELOPE_REQUIRED, ...required],
    properties: {
      ...ENVELOPE_PROPERTIES,
      _schema: {
        type: 'object',
        additionalProperties: false,
        required: ['id', 'version'],
        properties: {
          id: { const: id },
          version: { const: '1.0.0' }
        }
      },
      ...properties
    }
  };
}

const LOCK_PAYLOAD = {
  type: 'object',
  additionalProperties: false,
  required: [
    'kind',
    'version',
    'lockedAt',
    'manifest',
    'warpspace',
    'repos',
    'crates',
    'packages',
    'runtime',
    'contracts'
  ],
  properties: {
    kind: { const: 'warpspace.constellation-lock.v1' },
    version: { type: 'integer', minimum: 1 },
    lockedAt: NON_EMPTY_STRING,
    manifest: {
      type: 'object',
      additionalProperties: false,
      required: ['path', 'sha256'],
      properties: {
        path: NON_EMPTY_STRING,
        sha256: NON_EMPTY_STRING
      }
    },
    warpspace: {
      type: 'object',
      additionalProperties: false,
      required: ['name', 'version'],
      properties: {
        name: NON_EMPTY_STRING,
        version: { type: 'integer', minimum: 1 }
      }
    },
    repos: {
      type: 'array',
      minItems: 1,
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'git', 'rev', 'resolved', 'path', 'resolution'],
        properties: {
          name: NON_EMPTY_STRING,
          git: NON_EMPTY_STRING,
          rev: NON_EMPTY_STRING,
          resolved: NON_EMPTY_STRING,
          path: NON_EMPTY_STRING,
          resolution: NON_EMPTY_STRING
        }
      }
    },
    crates: { type: 'object', additionalProperties: true },
    packages: { type: 'object', additionalProperties: true },
    runtime: { type: 'object', additionalProperties: true },
    contracts: { type: 'object', additionalProperties: true }
  }
};

const VERIFY_RESULT_SPEC = {
  required: ['kind', 'lockPath', 'root', 'ok', 'repos', 'issues'],
  properties: {
    kind: { const: 'warp.warpspace.verify.result.v1' },
    lockPath: NON_EMPTY_STRING,
    root: NON_EMPTY_STRING,
    ok: { type: 'boolean' },
    repos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'path', 'expected', 'ok'],
        properties: {
          name: NON_EMPTY_STRING,
          path: NON_EMPTY_STRING,
          expected: NON_EMPTY_STRING,
          ok: { type: 'boolean' },
          head: NON_EMPTY_STRING,
          origin: NON_EMPTY_STRING
        }
      }
    },
    issues: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['code', 'repo', 'path'],
        properties: {
          code: {
            enum: [
              'missing-checkout',
              'head-unreadable',
              'head-mismatch',
              'origin-unreadable',
              'origin-mismatch',
              'status-unreadable',
              'dirty-worktree'
            ]
          },
          repo: NON_EMPTY_STRING,
          path: NON_EMPTY_STRING,
          expected: { type: 'string' },
          actual: { type: 'string' },
          status: { type: ['integer', 'null'] },
          evidence: {
            anyOf: [
              { type: 'string' },
              { type: 'array', items: { type: 'string' } }
            ]
          }
        }
      }
    }
  }
};

const VERIFY_PAYLOAD = {
  type: 'object',
  additionalProperties: false,
  ...VERIFY_RESULT_SPEC
};

const SYNC_RESULT_SPEC = {
  required: ['kind', 'lockPath', 'root', 'repos'],
  properties: {
    kind: { const: 'warp.warpspace.sync.result.v1' },
    lockPath: NON_EMPTY_STRING,
    root: NON_EMPTY_STRING,
    repos: {
      type: 'array',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['name', 'path', 'resolved', 'cloned'],
        properties: {
          name: NON_EMPTY_STRING,
          path: NON_EMPTY_STRING,
          resolved: NON_EMPTY_STRING,
          cloned: { type: 'boolean' }
        }
      }
    }
  }
};

const SYNC_PAYLOAD = {
  type: 'object',
  additionalProperties: false,
  ...SYNC_RESULT_SPEC
};

const RUNTIME_PROJECTION_PAYLOAD = {
  anyOf: [
    {
      type: 'object',
      additionalProperties: false,
      required: ['kind', 'status', 'reason'],
      properties: {
        kind: { const: 'warp.runtime.materialize.result.v1' },
        status: { const: 'skipped' },
        reason: NON_EMPTY_STRING
      }
    },
    {
      type: 'object',
      additionalProperties: false,
      required: ['kind', 'status', 'profile', 'runtimeKind', 'path', 'mount', 'image'],
      properties: {
        kind: { const: 'warp.runtime.materialize.result.v1' },
        status: { const: 'written' },
        profile: NON_EMPTY_STRING,
        runtimeKind: { const: 'devcontainer' },
        path: NON_EMPTY_STRING,
        mount: NON_EMPTY_STRING,
        image: NON_EMPTY_STRING
      }
    }
  ]
};

const NODE_TOOLCHAIN_PAYLOAD = {
  anyOf: [
    { type: 'null' },
    {
      type: 'object',
      additionalProperties: false,
      required: [
        'runtime',
        'source',
        'requestedRange',
        'version',
        'sourcePath',
        'commandPath',
        'receiptPath'
      ],
      properties: {
        runtime: { const: 'node' },
        source: { enum: ['system', 'package-source'] },
        requestedRange: NON_EMPTY_STRING,
        version: NON_EMPTY_STRING,
        sourcePath: NON_EMPTY_STRING,
        commandPath: NON_EMPTY_STRING,
        receiptPath: NON_EMPTY_STRING,
        sourceSite: NON_EMPTY_STRING,
        package: NULLABLE_STRING,
        variant: NULLABLE_STRING,
        installRoot: NON_EMPTY_STRING
      }
    }
  ]
};

const WESLEY_TOOLCHAIN_PAYLOAD = {
  type: 'object',
  additionalProperties: false,
  required: [
    'package',
    'version',
    'source',
    'runner',
    'commandSet',
    'sourcePath',
    'entrypointPath',
    'receiptPath'
  ],
  properties: {
    package: NULLABLE_STRING,
    version: NULLABLE_STRING,
    versionSource: NON_EMPTY_STRING,
    requestedVersion: NULLABLE_STRING,
    source: {
      enum: ['crate', 'local-sibling-entrypoint', 'local-sibling-binary', 'package-source']
    },
    runner: { enum: ['node-entrypoint', 'native-binary'] },
    commandSet: { enum: ['legacy-node', 'native-rust'] },
    sourceSite: NON_EMPTY_STRING,
    sourcePath: NON_EMPTY_STRING,
    installRoot: NON_EMPTY_STRING,
    entrypointPath: NON_EMPTY_STRING,
    receiptPath: NON_EMPTY_STRING
  }
};

export const SCHEMAS = {
  init: {
    id: 'qw.init.result',
    version: '1.0.0',
    schema: resultEnvelopeSchema('qw.init.result', {
      required: [
        'kind',
        'profile',
        'releaseId',
        'projectDir',
        'manifestPath',
        'template',
        'authorityRoot',
        'toolchain',
        'warpspacePath',
        'lockPath',
        'materializedFamilies',
        'generated',
        'generatedCommands'
      ],
      properties: {
        kind: { const: 'warp.init.result.v1' },
        profile: NON_EMPTY_STRING,
        releaseId: NON_EMPTY_STRING,
        projectDir: NON_EMPTY_STRING,
        manifestPath: NON_EMPTY_STRING,
        template: {
          type: 'object',
          additionalProperties: false,
          required: ['id', 'artifactPath'],
          properties: {
            id: NON_EMPTY_STRING,
            artifactPath: NON_EMPTY_STRING
          }
        },
        authorityRoot: NON_EMPTY_STRING,
        toolchain: {
          type: 'object',
          additionalProperties: false,
          required: ['node', 'wesley'],
          properties: {
            node: NODE_TOOLCHAIN_PAYLOAD,
            wesley: WESLEY_TOOLCHAIN_PAYLOAD
          }
        },
        warpspacePath: NON_EMPTY_STRING,
        lockPath: NON_EMPTY_STRING,
        materializedFamilies: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['id', 'version', 'sourceFile', 'targetFile', 'sha256'],
            properties: {
              id: NON_EMPTY_STRING,
              version: NON_EMPTY_STRING,
              sourceFile: NON_EMPTY_STRING,
              targetFile: NON_EMPTY_STRING,
              sha256: NON_EMPTY_STRING
            }
          }
        },
        generated: { enum: ['completed', 'skipped-by-flag'] },
        generatedCommands: {
          type: 'array',
          items: {
            type: 'object',
            additionalProperties: false,
            required: ['command', 'args', 'cwd'],
            properties: {
              command: NON_EMPTY_STRING,
              args: { type: 'array', items: { type: 'string' } },
              cwd: NON_EMPTY_STRING,
              env: {
                type: 'object',
                additionalProperties: { type: 'string' }
              }
            }
          }
        }
      }
    })
  },
  install: {
    id: 'qw.install.result',
    version: '1.0.0',
    schema: resultEnvelopeSchema('qw.install.result', {
      required: [
        'kind',
        'ok',
        'manifestPath',
        'lockPath',
        'root',
        'locked',
        'sync',
        'runtime',
        'verification'
      ],
      properties: {
        kind: { const: 'warp.install.result.v1' },
        ok: { type: 'boolean' },
        manifestPath: NON_EMPTY_STRING,
        lockPath: NON_EMPTY_STRING,
        root: NON_EMPTY_STRING,
        locked: {
          type: 'object',
          additionalProperties: false,
          required: ['repoCount'],
          properties: {
            repoCount: { type: 'integer', minimum: 0 }
          }
        },
        sync: {
          anyOf: [{ type: 'null' }, SYNC_PAYLOAD]
        },
        runtime: RUNTIME_PROJECTION_PAYLOAD,
        verification: VERIFY_PAYLOAD
      }
    })
  },
  lock: {
    id: 'qw.warpspace.lock.result',
    version: '1.0.0',
    schema: resultEnvelopeSchema('qw.warpspace.lock.result', {
      required: ['kind', 'manifestPath', 'lockPath', 'repoCount', 'lock'],
      properties: {
        kind: { const: 'warp.warpspace.lock.result.v1' },
        manifestPath: NON_EMPTY_STRING,
        lockPath: NON_EMPTY_STRING,
        repoCount: { type: 'integer', minimum: 0 },
        lock: LOCK_PAYLOAD
      }
    })
  },
  verify: {
    id: 'qw.warpspace.verify.result',
    version: '1.0.0',
    schema: resultEnvelopeSchema('qw.warpspace.verify.result', VERIFY_RESULT_SPEC)
  },
  sync: {
    id: 'qw.warpspace.sync.result',
    version: '1.0.0',
    schema: resultEnvelopeSchema('qw.warpspace.sync.result', SYNC_RESULT_SPEC)
  },
  doctor: {
    id: 'qw.warpspace.doctor.result',
    version: '1.0.0',
    schema: resultEnvelopeSchema('qw.warpspace.doctor.result', {
      required: ['kind', 'ok', 'verification'],
      properties: {
        kind: { const: 'warp.warpspace.doctor.result.v1' },
        ok: { type: 'boolean' },
        verification: VERIFY_PAYLOAD
      }
    })
  },
  locate: {
    id: 'qw.warpspace.locate.result',
    version: '1.0.0',
    schema: resultEnvelopeSchema('qw.warpspace.locate.result', {
      required: [
        'kind',
        'lockPath',
        'input',
        'repo',
        'repoRelativePath',
        'locator',
        'basisLocator',
        'typedLocator',
        'runtimeProjection'
      ],
      properties: {
        kind: { const: 'warp.warpspace.locate.result.v1' },
        lockPath: NON_EMPTY_STRING,
        input: NON_EMPTY_STRING,
        repo: NON_EMPTY_STRING,
        repoRelativePath: { type: 'string' },
        locator: NON_EMPTY_STRING,
        basisLocator: NULLABLE_STRING,
        typedLocator: {
          type: 'object',
          additionalProperties: false,
          required: ['kind', 'warpspace', 'basis', 'segments'],
          properties: {
            kind: { const: 'warp.locator.v1' },
            warpspace: NON_EMPTY_STRING,
            basis: NULLABLE_STRING,
            segments: { type: 'array', items: { type: 'string' } }
          }
        },
        runtimeProjection: {
          type: 'object',
          additionalProperties: false,
          required: ['path', 'root', 'cwd', 'hashScope'],
          properties: {
            path: NON_EMPTY_STRING,
            root: NON_EMPTY_STRING,
            cwd: NON_EMPTY_STRING,
            hashScope: { const: 'excluded' }
          }
        }
      }
    })
  }
};
