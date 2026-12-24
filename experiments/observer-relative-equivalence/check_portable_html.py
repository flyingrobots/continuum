"""Regression control: the HTML files do not depend on the platform's text defaults.

Rebuild each one while every file opened for text without an explicit encoding or
newline gets the Windows defaults (cp1252, CRLF), and require the same bytes.
"""
import builtins
import io
import runpy
from pathlib import Path

BUILDERS = {'render.py': 'The-Missing-Middle.html', 'explorer.py': 'Kitten-Optics.html',
            'make.py': 'Optic-Composition.html'}
real_open = io.open

def windows_open(file, mode='r', buffering=-1, encoding=None, errors=None, newline=None, *rest):
    if 'b' not in mode:
        # pathlib passes 'locale' when the caller named no encoding.
        encoding = 'cp1252' if encoding in (None, 'locale') else encoding
        if newline is None and 'r' not in mode:
            newline = '\r\n'
    return real_open(file, mode, buffering, encoding, errors, newline, *rest)

failed = []
for script, page in BUILDERS.items():
    expected = Path(page).read_bytes()
    io.open = builtins.open = windows_open
    try:
        runpy.run_path(script)
    finally:
        io.open = builtins.open = real_open
    if Path(page).read_bytes() != expected:
        failed.append(page)
    Path(page).write_bytes(expected)
if failed:
    raise SystemExit('Bytes depend on platform defaults: ' + ', '.join(failed))
print('The HTML files are the same bytes under Windows text defaults')
