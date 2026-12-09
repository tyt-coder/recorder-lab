# Map schema - the card types and their fields

Two card types, no others. A new card is a copy of its template in `map/_templates/`.

## object (a noun: a module, a stored thing, a file format)

```yaml
type: object
cluster: data | parsers | explore | insights | app
universe: live | leftover | ghost
status: stub | verified | stale
verified: 2026-12-09 @ 377f2fa   # date and commit; only with status verified
entity: lib/load.js              # the file that owns it
description: one line for the index
```

Sections, in order: one sentence, Why this shape, Shape (with `path:line` citations), Connected to,
If you change this (Hits / Does not hit), Surfaces, See.

## process (a verb: a movement that really runs)

```yaml
type: process
status: stub | verified | stale
verified: 2026-12-09 @ 377f2fa
consumes: [../objects/data/book.md]   # object cards, relative links
produces: []
description: one line for the index
```

Sections, in order: one sentence, Input → Movement → Output, Why this shape, Steps (cited), If you
change this, Surfaces, See.

## Naming

File names are kebab-case slugs named for the noun or verb, not the source file (`book.md`, not
`load.md`). The `entity` field and the See section carry the source path.
