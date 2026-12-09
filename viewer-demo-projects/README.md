# Viewer demo projects

Standalone source projects used to exercise the intent-centered Slice Review extension.

## Demos

- [`reservation-demo`](reservation-demo/) — compact behavioral review with retry and atomic rejection.
- [`structural-demo`](structural-demo/) — twenty classes, detailed methods, and simple/nested/parallel/durable scenario traces.
- [`structural-demo-cpp`](structural-demo-cpp/) — C++17 translation of the same twenty-class architecture and scenario contracts.

## Development

```bash
npm install
npm test
```

Generate workspace-bound descriptors:

```bash
npm run descriptor:reservation -- <workspace-id> <output.json>
npm run descriptor:structural -- <workspace-id> <output.json>
npm run descriptor:structural-cpp -- <workspace-id> <output.json>
```

Open the `PGs` repository root in code-server when reviewing these demos alongside `slice-code-viewer-v1`; generated descriptor paths will then resolve beneath `viewer-demo-projects/`.
