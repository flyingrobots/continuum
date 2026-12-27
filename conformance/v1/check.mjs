import { readFileSync } from 'node:fs';
import { isDeepStrictEqual } from 'node:util';

const expected = JSON.parse(readFileSync(new URL('./expected.json', import.meta.url), 'utf8'));

function compare(report) {
  if (!Array.isArray(report?.scenarios) ||
      !isDeepStrictEqual({ ...report, scenarios: [] }, { version: expected.version, scenarios: [] })) {
    return 'Expected a v1 report with a scenarios array';
  }
  if (report.scenarios.length !== expected.scenarios.length) return 'Wrong scenario count';

  for (const [index, scenario] of expected.scenarios.entries()) {
    const actual = report.scenarios[index];
    if (!Array.isArray(actual?.steps) ||
        !isDeepStrictEqual({ ...actual, steps: [] }, { id: scenario.id, steps: [] })) {
      return 'Expected scenario ' + scenario.id;
    }
    if (actual.steps.length !== scenario.steps.length) return scenario.id + ': wrong step count';
    for (const [offset, choices] of scenario.steps.entries()) {
      if (!choices.some(choice => isDeepStrictEqual(choice, actual.steps[offset]))) {
        return scenario.id + ': unexpected outcome or evidence at step ' + (offset + 1);
      }
    }
  }
  return null;
}

function main() {
  let report;
  try {
    const utf8 = new TextDecoder('utf-8', { fatal: true });
    report = JSON.parse(utf8.decode(readFileSync(0)));
  } catch {
    console.error('Could not read a UTF-8 JSON report from stdin');
    return 2;
  }
  const mismatch = compare(report);
  if (mismatch === null) return 0;
  console.error(mismatch);
  return 1;
}

process.exitCode = main();
