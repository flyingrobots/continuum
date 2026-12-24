"""Rebuild everything in a scratch directory and compare it with what is committed.

    python verify.py          check (this is what CI runs)
    python verify.py record   accept a deliberate change: rewrite manifest and published files

The manifest pins replay. It is not an oracle: each step compares its own results
with closed-form values and fails before the manifest is consulted.
"""
import re
import shutil
import subprocess
import sys
import tempfile
from hashlib import sha256
from pathlib import Path

HERE = Path(__file__).resolve().parent
# To extend the lab, add its script here, in dependency order, and run `record`.
STEPS = [
    ['lab.py', 'generate'], ['optics.py', 'generate'], ['same_partition.py'],
    ['compose.py', 'generate'], ['render.py'], ['explorer.py'], ['make.py'],
    ['check_portable_html.py'], ['numeric_domain.py'],
    ['closed_forms.py'], ['commitment.py'], ['all_truths.py', 'generate'],
]
# Rebuilt files that are committed. All others are present only as digests.
PUBLISHED = [
    'runs/results.csv', 'decisions/results.csv', 'matrix.csv', 'identified-only.csv',
    'The-Missing-Middle.html', 'Kitten-Optics.html', 'Optic-Composition.html',
]
# flyingrobots/axio c475f48d36ab80a545b91564f78619c2ae5e1541, unmodified.
AXIO = {
    'evaluator.py': 'a3df167894fecb239fc970cfacd2ef2d4e0268b37a9da9aee12c2a63013b6001',
    'jcs.py': 'b7680f57e0b099556c4562326e88f941058edfc92cb0127b17d9e0e1274e1ff8',
}

def sha(path):
    return sha256(path.read_bytes()).hexdigest()

def rebuild(work):
    inputs = [*HERE.glob('*.py'), HERE / 'trial.json']
    for path in inputs:
        shutil.copy(path, work)
    for step in STEPS:
        print('$ python', *step, flush=True)
        subprocess.run([sys.executable, '-B', *step], cwd=work, check=True)
    names = {p.name for p in inputs}
    return {p.relative_to(work).as_posix(): sha(p) for p in sorted(work.rglob('*'))
            if p.is_file() and p.relative_to(work).as_posix() not in names}

def main():
    problems = [f'{n}: not the pinned Axio file' for n, d in AXIO.items() if sha(HERE / n) != d]
    for path in HERE.glob('*.py'):
        # Every value must pass numeric_domain.py on its way to Axio's files.
        if path.name not in {*AXIO, 'numeric_domain.py', 'verify.py'} and re.search(
                r'evaluate_document|(import|from) jcs', path.read_text(encoding='utf-8')):
            problems.append(f'{path.name}: reaches Axio without numeric_domain.py')
    manifest = HERE / 'manifest.sha256'
    with tempfile.TemporaryDirectory() as d:
        built = rebuild(Path(d))
        if sys.argv[1:] == ['record']:
            manifest.write_text(''.join(f'{h}  {n}\n' for n, h in sorted(built.items())),
                                encoding='utf-8', newline='\n')
            for name in PUBLISHED:
                shutil.copy(Path(d) / name, HERE / name)
    pinned = {n: h for h, n in (line.split('  ', 1) for line in manifest.read_text().splitlines())}
    for name in sorted(pinned.keys() | built.keys()):
        if pinned.get(name) != built.get(name):
            problems.append(f'{name}: rebuilt file differs from the manifest')
    for name in PUBLISHED:
        if not (HERE / name).is_file() or sha(HERE / name) != built.get(name):
            problems.append(f'{name}: committed file differs from the rebuild')
    if problems:
        sys.exit('\n'.join(problems))
    print(len(built), 'rebuilt files match the manifest;', len(PUBLISHED), 'published files match')

if __name__ == '__main__':
    main()
