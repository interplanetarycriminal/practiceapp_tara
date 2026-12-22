# Python in the browser

CPython 3.13 compiled to WebAssembly (Pyodide), with numpy and einops, kept here so the Build bench works offline and
never asks another server for anything. Loaded only by `app/bench/worker.js`, about 15 MB on disk.

| File | Version | From | Licence |
| --- | --- | --- | --- |
| `pyodide.js`, `pyodide.asm.js`, `pyodide.asm.wasm`, `python_stdlib.zip` | Pyodide 0.29.5 (CPython 3.13.2) | npm registry, package `pyodide@0.29.5` | MPL-2.0; the Python inside is PSF-2.0 |
| `numpy-2.2.5-…wasm32.whl` | numpy 2.2.5 | the Pyodide 0.29.5 release on GitHub (`pyodide-0.29.5.tar.bz2`), hash matches the npm lock file | BSD-3-Clause |
| `einops-0.8.2-py3-none-any.whl` | einops 0.8.2 | PyPI | MIT |
| `pyodide-lock.json` | | Pyodide's own lock file, cut down to these two packages (the einops entry is added by hand) | |

Licences are in `licences/`. Nothing is modified except the lock file and the source-map comment removed from the end of
`pyodide.js`. Pyodide's source: https://github.com/pyodide/pyodide/tree/0.29.5

**To update:** take the four core files from the npm package, the numpy wheel named in its `pyodide-lock.json` from the
matching GitHub release tarball, keep only the `info`, `numpy` and `einops` entries in the lock file, and check the
sha256 values. Then run `python3 app/bench/check.py` and open `app/bench/dev.html`.
