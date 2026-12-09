# Structural demo plan

## Goal

Exercise the Review Canvas with a deeper software structure than the reservation demo: twenty named classes, detailed methods, nested calls, parallel fan-out, state changes, and persistence/I/O-shaped work.

## Class hierarchy

```text
ClassA — main component
├── ClassB — input gateway
├── ClassC — request parser
├── ClassD — scenario router
├── ClassE — simple coordinator
│   ├── ClassF — rule engine
│   └── ClassG — state mutator
├── ClassH — nested coordinator
│   ├── ClassI — authorization service
│   ├── ClassJ — enrichment service
│   ├── ClassK — pricing service
│   └── ClassL — audit service
├── ClassM — parallel coordinator
│   ├── ClassN — primary reader
│   ├── ClassO — secondary reader
│   └── ClassP — compute worker
└── ClassQ — durable coordinator
    ├── ClassR — repository
    ├── ClassS — journal
    └── ClassT — notification gateway
```

## Scenarios

1. **Scenario1 — Simple pipeline:** input validation, parsing, one rule decision, and a local state change.
2. **Scenario2 — Nested business flow:** authorization, enrichment, nested price calculation, and audit recording.
3. **Scenario3 — Parallel aggregation:** primary read, secondary read, and computation run concurrently before merge.
4. **Scenario4 — Durable completion:** load existing state, update it, then persist, journal, and notify in parallel.

## Descriptor additions

The existing descriptor remains valid. Structural demos may additionally provide:

- `entities`: classes with parent relationships, roles, source locations, and detailed methods;
- scenario `complexity`;
- scenario `sequence`: nested call, parallel, state-change, and I/O steps.

## Canvas additions

- **Review:** existing intent-centered scenario cards.
- **Structure:** class hierarchy with expandable method details.
- **Sequence:** scenario-selectable call traces showing nesting and parallel branches.

## Validation

- Reader-first specification test for every scenario.
- Coverage for rejection/retry or empty-state behavior where useful.
- Descriptor validation for entity IDs, parents, method IDs, and sequence endpoints.
- Live code-server verification of all three canvas modes.
