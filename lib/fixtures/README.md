# lib/fixtures: all sample data

The only home for mock data. Shapes come from `lib/contracts`.

- `seed/`: the sample records.
- `store/`: browser-local state (localStorage, IndexedDB) for progress, preferences and so on.
- `services/`: async functions pages call, returning seeds with simulated latency. `services/engines/` holds the stateful ones.

Pages import from `services/`. When a page is wired to the backend, swap that import and delete the fixture.
