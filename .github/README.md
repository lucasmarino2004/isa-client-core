# ISA Client Core

Explore a data and AI architecture at three levels. Switch from **Areas** to **Capabilities** to **Products** to see which tools support each capability. The columns stay in place as their contents change.

[Open the viewer](https://lucasmarino2004.github.io/isa-client-core/architecture/?lang=en#products) · [Abrir en español](https://lucasmarino2004.github.io/isa-client-core/architecture/?lang=es#products) · [Development history](#development-history) · [Releases](https://github.com/lucasmarino2004/isa-client-core/releases) · [Test runs](https://github.com/lucasmarino2004/isa-client-core/actions/workflows/test.yml)

[![Architecture viewer with six domains, two shared layers and a synthetic product catalog](./preview.png)](https://lucasmarino2004.github.io/isa-client-core/architecture/?lang=en#products)

## Try the viewer

1. Open [Areas](https://lucasmarino2004.github.io/isa-client-core/architecture/?lang=en#areas) and select a top band to see the products in that part of the architecture.
2. Switch to [Capabilities](https://lucasmarino2004.github.io/isa-client-core/architecture/?lang=en#capabilities). Use the magnifier under Integration to enlarge it while the other columns remain visible.
3. In [Products](https://lucasmarino2004.github.io/isa-client-core/architecture/?lang=en#products), enlarge Integration, open Relay and press Escape. The viewer restores the enlarged column. Press Escape again to reset the zoom.

On narrow screens, swipe horizontally or use **Jump to area**. The viewer supports English and Spanish, direct links to all three views and reduced motion.

## Use your own catalog

Download the [v0.2.0 source](https://github.com/lucasmarino2004/isa-client-core/archive/refs/tags/v0.2.0.zip), extract it and run this command in the extracted directory.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [the local viewer](http://127.0.0.1:8000/architecture/). The eight files in [architecture](../architecture) are self-contained. Copy the folder to any static host. There are no runtime dependencies, credentials or backend services to configure.

Edit [catalog.js](../architecture/catalog.js) and reload. This example pairs one capability with a fictional product and explains what the product does.

```js
['Carga por lotes|Batch ingestion', 'Relay',
 'Consolida las ventas de cada región durante la noche.|Consolidate sales from every region overnight.']
```

Keep the six column keys and two horizontal layer keys in order. The layout and zoom calculations use those positions. Replace names, colors, descriptions and entries with your own. The two translations are separated by a vertical bar. The sample has 26 products. Use trusted local data and test longer labels and extra entries on small screens.

## Shared code

The viewer comes from the common rendering code of two editions of an architecture application. This distribution uses a fictional catalog. All four files below can be inspected and run here.

| Source | Responsibility |
| --- | --- |
| [architecture.js](../architecture/architecture.js) | Renders pillars and capabilities, measures the available space and animates changes between views. |
| [pillar-focus.js](../architecture/pillar-focus.js) | Reallocates grid space, moves text during zoom and restores focus. |
| [architecture.css](../architecture/architecture.css) | Lays out columns, horizontal layers and the responsive viewport. |
| [pillar-focus.css](../architecture/pillar-focus.css) | Positions the zoom controls and handles transitions between layouts. |

For v0.2.0 I compared these four files locally against all three source revisions across the two editions. Of the named JavaScript functions and methods, 33 of 38 matched all three exactly. The same check matched 316 of 330 CSS rules in context. The adaptations include viewport hooks, product selectors, the magnifier icon and system fonts. The public [page controller](../architecture/viewer.js), [sample styles](../architecture/viewer.css) and catalog are separate from that comparison. The source revisions remain private. The public tests below exercise the shared behavior independently.

## Development history

The architecture viewer began in a private application. These milestones summarize changes to its rendering and zoom code. The public Git history starts with a separate snapshot on December 13, 2026.

| Date in 2026 | What changed |
| --- | --- |
| July 27 | The earliest recorded viewer already showed the same architecture by area, capability or product. |
| August 11 | Switching views began reusing the existing columns, keeping each area in place as its contents changed. |
| September 12 | Readers could enlarge one area while keeping the surrounding columns visible. |
| September 29 | Improved how labels follow their cards during zoom and kept border widths consistent as columns resized. |
| November 14 – December 9 | Both editions gained the same way to restore a previously enlarged area when returning to the map. |

The [first public snapshot](https://github.com/lucasmarino2004/isa-client-core/commit/5434b9de409c65d1c44b6e0f6228560a7ef2698a) shared selected controls. [v0.1.0](https://github.com/lucasmarino2004/isa-client-core/releases/tag/v0.1.0) packaged a standalone step map. The milestones above describe the source application. The shared architecture viewer entered this repository in [v0.2.0](https://github.com/lucasmarino2004/isa-client-core/releases/tag/v0.2.0).

## Optional process maps

Use the smaller step map when you want to explain a sequence. [Order fulfillment](https://lucasmarino2004.github.io/isa-client-core/?lang=en#order) and [data processing](https://lucasmarino2004.github.io/isa-client-core/?lang=en#data/model) are separate examples. Both support PNG downloads.

### Embed a map

Copy `core.js`, `download.js`, `map.css` and `LICENSE` into a directory named `isa` beside your page. The core module renders a short description by default.

```html
<link rel="stylesheet" href="./isa/map.css">
<div id="process"></div>
<script type="module">
  import { createMap } from './isa/core.js';

  const map = createMap(document.getElementById('process'), {
    label: 'Order fulfillment',
    steps: [
      { id: 'pick', label: 'Pick', description: 'Collect the items.' },
      { id: 'pack', label: 'Pack', description: 'Check the contents.' },
      { id: 'ship', label: 'Ship', description: 'Dispatch the package.' }
    ]
  });

  map.select('pack');
</script>
```

For a bundler, install the tagged source from GitHub and import the module and stylesheet. The package includes TypeScript declarations.

```sh
npm install github:lucasmarino2004/isa-client-core#v0.2.0
```

```js
import { createMap } from 'isa-client-core';
import 'isa-client-core/map.css';
```

### Interface

`createMap(host, options)` takes an empty HTML element. Every instance has its own selection, keyboard handlers and cleanup.

| Option | Meaning |
| --- | --- |
| `steps` | Nonempty array of objects. Each has a unique string `id`, a `label` and an optional `description`. Values render as plain text. |
| `label` | Accessible name for the list. |
| `renderIcon(step, index)` | Optional trusted function returning a decorative DOM node, such as a canvas. |
| `onChange(step, index)` | Replaces the default description with your own view. Receives the selected step and its zero-based index, or `null, -1` on reset. |
| `controls` | ID of the external detail region for `aria-controls`. |

Read `map.selectedId` or call `map.select(id)`, `map.reset({ restoreFocus: true })` and `map.destroy()`. A second selection of the same ID through the API has no effect. Activating a selected button toggles it closed.

Arrow keys move focus. Home and End jump to the first and last steps. Enter or Space toggles a step. Escape closes the selection while focus is in the map. When your callback moves focus into an external panel, handle Escape there as [the example does](../example.js). Horizontal navigation follows the reading direction. The stylesheet honors reduced motion.

To save an existing canvas, import `downloadArchitecturePng` from `isa-client-core/download`. The host controls the drawing, resolution and labels. Call it from a download button.

```js
import { downloadArchitecturePng } from 'isa-client-core/download';

button.addEventListener('click', () => {
  canvas.toBlob(blob => {
    if (blob) downloadArchitecturePng({ blob, filename: 'process.png' });
  }, 'image/png');
});
```

## Tests and contributions

Run unit tests with Node.js 22 or later. Browser tests use Chrome and Playwright. The test driver is only needed during development.

```sh
npm test
npm install --no-save --package-lock=false --ignore-scripts playwright@1.62.1
npm run test:browser
```

The browser suite checks all three architecture views, zoom restoration, product details and direct links at desktop and mobile sizes. It also covers the step map, keyboard interaction, touch, PNG download and two independent maps in another page. It blocks unexpected requests.

[Report a reproducible problem](https://github.com/lucasmarino2004/isa-client-core/issues/new/choose) with a minimal synthetic example, browser version and input method. For a pull request, include the behavior change and a regression test. Never include personal or confidential data in a public report.

[MIT license](../LICENSE) · Maintained by [Lucas Marino](https://github.com/lucasmarino2004).
