---
name: React Query deduplication in monorepo
description: api-client-react must not bundle its own copy of @tanstack/react-query — must be peerDependency + Vite dedupe
---

## The Rule

`lib/api-client-react/package.json` must declare `@tanstack/react-query` as a **peerDependency**, not a dependency. And `artifacts/pos-app/vite.config.ts` must include `"@tanstack/react-query"` in the `resolve.dedupe` array.

**Why:** If the lib bundles its own copy of react-query, Vite/Rollup links two separate module instances at build time. The generated hooks call `useQueryClient()` against their own `QueryClientContext` instance, which is different from the one populated by `<QueryClientProvider>` in App.tsx. This throws "No QueryClient set, use QueryClientProvider to set one" at render time — causing a blank page crash on production (the error is swallowed silently without an ErrorBoundary).

**How to apply:** Any shared lib that exports React Query hooks must follow this pattern:
- `peerDependencies: { "@tanstack/react-query": ">=5" }` — no entry in `dependencies`
- `vite.config.ts` in the consuming app: `resolve: { dedupe: ["react", "react-dom", "@tanstack/react-query"] }`

This was the root cause of the blank-page-after-login bug on retailpulsepos.com (June 2026).
