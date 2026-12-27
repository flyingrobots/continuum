import { checkReport } from '../check.mjs';

process.exitCode = checkReport(new URL('./expected.json', import.meta.url));
