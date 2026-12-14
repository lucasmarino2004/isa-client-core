# ISA Client Core

Build a keyboard-accessible map of a process from a list of steps. The same JavaScript module works in a plain HTML page or inside an existing application. It has no runtime dependencies.

[Try the order map](https://lucasmarino2004.github.io/isa-client-core/?lang=en#order) · [Explore a data pipeline](https://lucasmarino2004.github.io/isa-client-core/?lang=en#data/model) · [Demo en español](https://lucasmarino2004.github.io/isa-client-core/?lang=es#order) · [Release notes](https://github.com/lucasmarino2004/isa-client-core/releases)

[![Six connected steps from order to delivery, with keyboard navigation and PNG download](./preview.png)](https://lucasmarino2004.github.io/isa-client-core/?lang=en#order)

## Try it locally

Download and extract the [v0.1.0 source](https://github.com/lucasmarino2004/isa-client-core/archive/refs/tags/v0.1.0.zip). Serve the extracted directory with any static HTTP server. For example, run the following command there and open [localhost on port 8000](http://127.0.0.1:8000/).

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

The examples use synthetic data. Switch languages, choose a step and copy the URL to share that view. The PNG includes all six steps and their descriptions.

## Embed a map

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
npm install github:lucasmarino2004/isa-client-core#v0.1.0
```

```js
import { createMap } from 'isa-client-core';
import 'isa-client-core/map.css';
```

## Interface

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

## Development and maintenance

The map grew out of a private architecture viewer. Its original focus, navigation, detail, loading and download components changed across ten commits from September 12 to December 9, 2026. The [first public snapshot](https://github.com/lucasmarino2004/isa-client-core/commit/5434b9de409c65d1c44b6e0f6228560a7ef2698a) was published on December 13, 2026. This repository tracks the standalone library from that date.

Version 0.1.0 replaces the fixed page layout with a reusable module. In a local integration test, the download helper produced byte-identical PNGs for three reference views in the source application. The public examples and tests run independently of that application.

Run unit tests with Node.js 22 or later. Browser tests use Chrome and Playwright. The test driver is only needed during development.

```sh
npm test
npm install --no-save --package-lock=false --ignore-scripts playwright@1.62.1
npm run test:browser
```

The browser suite checks selection, focus restoration, touch, PNG download and two independent maps in another page. It blocks unexpected requests.

[Report a reproducible problem](https://github.com/lucasmarino2004/isa-client-core/issues/new/choose) with a minimal synthetic example, browser version and input method. For a pull request, include the behavior change and a regression test. Never include personal or confidential data in a public report.

[MIT license](../LICENSE) · Maintained by [Lucas Marino](https://github.com/lucasmarino2004).
