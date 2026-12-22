# TARA: the alignment path

A free, visual way to learn technical AI safety, from your first tensor to your own research project.
Learn to open up an AI model, test it, and keep it safe. 215 ideas, about three minutes each: why it matters, a picture
you can work with your hands, a few lines of Python, and a reminder just before you would forget it.
It runs entirely in your browser, installs like an app and works offline.

## [Open the app →](https://interplanetarycriminal.github.io/practiceapp_tara/)

[![The path: 215 ideas across a map of the Earth at night](docs/shots/wide.png)](https://interplanetarycriminal.github.io/practiceapp_tara/)

## Where things are

| Place | What you do there |
| --- | --- |
| **Path** | Home. Fifteen weeks, one lit route, and one button that carries on from where you were. |
| **Recall** | Ideas come back when they are about to fade. A few minutes at a time. |
| **Build** | Short Python exercises that run in the page, with the arrays drawn. Nothing to set up. |
| **Lab** | A real language model, GPT-2 small, that you can open up, patch and steer. |
| **Library** | Everything long-form: study packs, demos, 104 real cases, films, 3D models, the concept map, a seven-evening warm-up. |

Three depths, switchable anywhere: **Plain**, **Generalist**, **Expert**.

## Install it as an app

**On a PC (Windows, Mac, Linux), in Chrome or Edge**

1. Open the [app](https://interplanetarycriminal.github.io/practiceapp_tara/).
2. Click the install icon at the right end of the address bar. Or: Chrome menu ⋮ → *Cast, save and share* → *Install page
   as app*. Edge menu ⋯ → *Apps* → *Install this site as an app*.
3. It opens in its own window and sits in your Start menu, Dock or launcher.

**On a phone:** Android, Chrome menu ⋮ → *Add to Home screen* → *Install*. iPhone or iPad, Safari → Share → *Add to Home
Screen*. **On a Mac in Safari:** File → *Add to Dock*.

After one visit the app opens without a connection. To keep all the films, the library, Python or the Lab's model as well,
save them for offline inside the app.

## Run it on your own computer

1. [Download the ZIP](https://github.com/interplanetarycriminal/practiceapp_tara/archive/refs/heads/main.zip) and extract
   all of it, or clone the repository.
2. Double-click the launcher for your system:
   - Windows: `start-windows.bat`
   - Mac: `start-mac.command` (the first time, right-click it and choose *Open*)
   - Linux: `start-linux.sh`

Your browser opens at `http://localhost:8437`. There is nothing to install: the launcher uses Python if you have it, then
Node, then what the system itself comes with. It only answers your own computer. You can install the app from there too.

Prefer a terminal? `python3 serve.py` or `node serve.mjs`.

## Host your own copy

1. Fork this repository.
2. In your fork: *Settings* → *Pages* → *Deploy from a branch* → `main`, `/ (root)` → *Save*.
3. A minute later it is live at `https://<your-name>.github.io/<repository-name>/`.

No build step runs on GitHub: the files here are the site. If you change something, run `node tools/build.js` (Node 18 or
later, no packages) and commit what it writes. [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) explains how it fits together.

## What it follows

The order is TARA's first and ARENA's second. The path walks the fourteen weeks of the
[TARA curriculum](https://www.taraprogram.org/curriculum), after a week 0 of foundations. Each idea points to the section
of [ARENA](https://learn.arena.education) where the full exercises live; parts of ARENA that TARA leaves out are there as
side streets. This is a companion, not a replacement: do ARENA's notebooks, and use this to see what they are about.

> An independent companion, not affiliated with or endorsed by TARA or ARENA.

## Your data

Everything stays in your browser. There are no accounts, no tracking, no cookies and no analytics, and the app asks
nothing of any other server. Progress is kept per browser and per address, so clearing site data clears it. One exception,
only if you choose it: the Lab can connect to a bigger model running on your own graphics card.

## Thanks

The explanations lean on teachers who made these ideas visible: 3Blue1Brown, Andrej Karpathy, Andrew Ng, Richard Hamming,
Chris Olah and the interpretability community, and the authors of every paper named in the cases.

The map uses town data from [GeoNames](https://www.geonames.org) (CC BY 4.0) and coastlines from [Natural Earth](https://www.naturalearthdata.com). Built with [three.js](https://threejs.org), [JSCAD](https://openjscad.xyz), [Pyodide](https://pyodide.org) with NumPy and
[einops](https://einops.rocks), highlight.js, and GPT-2 small by OpenAI. The Lab's results were computed with PyTorch,
[TransformerLens](https://github.com/TransformerLensOrg/TransformerLens)-style hooks, Qwen models and Qwen-Scope
dictionaries. Fonts: Nunito, Cormorant Garamond, Big Shoulders, JetBrains Mono, IBM Plex and others, under the SIL Open
Font License. Each library's licence is beside it in `vendor/`, `objects/vendor/` and `lab/model/`.

Something wrong or unclear? [Open an issue](https://github.com/interplanetarycriminal/practiceapp_tara/issues).
