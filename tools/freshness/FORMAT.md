# A record

Records live in `freshness/claims/<subject>.json`, each file a JSON array. One record per belief that could stop being true.

```json
[
  {
    "id": "adam-default-optimiser",
    "claim": "One sentence, true today, that someone could check.",
    "standing": "current",
    "checked": "2026-12-22",
    "sources": [
      { "url": "https://arxiv.org/abs/1711.05101", "says": "What in it backs the claim." }
    ],
    "used_in": [
      { "file": "lessons/optimisers.md", "quote": "exact words in that file" }
    ],
    "replaces": "The outdated belief this corrects.",
    "watch": [
      { "arxiv": "abs:optimizer AND abs:\"language model\" AND abs:outperforms", "over": 20 }
    ]
  }
]
```

| Field | | |
| --- | --- | --- |
| `id` | required | lower-case letters, digits, dashes. Never reused |
| `claim` | required | what is true, not what the page is about |
| `standing` | required | `settled`, `current`, `contested` or `emerging`: how sure the field is |
| `checked` | required | the day someone compared the claim with its sources. Everything after it counts as new. `ok` writes it to the minute |
| `sources` | required | see below |
| `used_in` | required | files that state it, may be empty. `quote` is matched word for word, spacing aside. A `*` in a file name stands for a content hash; `.gz` files are read unpacked |
| `replaces` | | the old belief, so that nobody brings it back |
| `watch` | | flags the claim when more than `over` new arXiv papers match since `checked`. [Search syntax](https://info.arxiv.org/help/api/user-manual.html#query_details) |
| `recheck_days` | | overrides the longest wait |

## What gets noticed

| Source | Flagged when |
| --- | --- |
| `arxiv.org/abs/...` | a new version, or withdrawn |
| `doi.org/...` | retracted, or a notice of concern or correction |
| `pypi.org/project/...`, `npmjs.com/package/...` | a breaking release (the leftmost number that is not 0 moved), deprecated, or gone |
| `github.com/owner/repo` | a breaking release, archived, or gone |
| `github.com/owner/repo/blob/branch/file` | any commit to that file |
| any other page | gone, or now the site's front page |

`"breaking"` never fires for a package that stays on 0.3 for years; use `"any"` or lean on the longest wait.

Options on a source: `"expect": "words"` flags an ordinary page that stops saying them. `"bump": "minor"` or `"any"` follows smaller
releases. `"known_gone": true` is for a source cited because it was retracted, archived or withdrawn.

Even if nothing visible changes, a claim comes up again after about two years (`settled`), six months (`current`) or three months
(`contested`, `emerging`). Each id has its own fixed stretch of up to 20% either way, so records written on one day do not all come due on one day.

## A good record

- Record what can change: methods called standard, versions, model names, results, theories. Definitions and maths need none.
- Link the thing itself, not an article about it.
- One record with five `used_in` entries, not five records.
- Run `try <id>` after writing it. It shows what every check sees, which is how to set `over`: a few times a year is about right.
