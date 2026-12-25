# Doc manifests

Each file under `docs/` has one manifest in this folder. The manifest fixes the scope and rules of the doc.
Read the manifest before you edit a doc. `manifest.schema.json` describes each field.
A manifest with `mode: starter` reports breaches as warnings. Rewrite the doc, then remove that key.

## Docs

- `docs/adr/`: one decision record per file. Manifest: `adr.yml`.
- `docs/architecture-overview.md`: components, communication, and data ownership.
- `docs/component-registry.md`: one row per component.
- `docs/dependency-graph.md`: import direction between components.
- `docs/decisions-index.md`: one row per ADR.
- `docs/runbooks/fix-check-sandbox.md`: set-up, probe, failures, and limits of the fix check sandbox.
