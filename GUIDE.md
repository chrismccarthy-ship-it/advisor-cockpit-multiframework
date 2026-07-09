# Advisor Cockpit — Salesforce Multi-Framework (React) Demo Guide

**Account:** Morgan Stanley Wealth Management
**Runtime:** Salesforce Multi-Framework (React on Agentforce 360 Platform), Open Beta
**Data layer:** `@salesforce/sdk-data` — `createDataSDK()` + UI API GraphQL
**Author use:** SE demo asset — scratch org / sandbox only during beta (no production, English default)

---

## 1. The Demo in One Breath

A Morgan Stanley financial advisor opens **Advisor Cockpit** from the App Launcher and sees their entire book of business on one dense, fast screen: every household, live AUM, risk flags, held-away assets, and which clients are overdue for a review — with instant client-side search, multi-column sort, sparklines, and an at-risk heatmap. It's the Addepar/Aladdin-class experience wealth advisors expect, running **natively on Salesforce** with governed data and no separate hosting.

### Why this is the right app to prove React-on-Salesforce

This isn't "an LWC but in React." It's deliberately chosen to land on the four things React does that LWC + SLDS can't easily match:

1. **High-density data grid.** A virtualized TanStack Table renders a 5,000-household book with column pinning, multi-sort, and inline sparklines. `lightning-datatable` gets sluggish past a few hundred rows and won't give you this polish.
2. **Bring your own design system.** Render Morgan Stanley's brand system directly instead of fighting SLDS overrides. This is the single most visceral "wow" for a customer with a mature design language.
3. **Rich charting, no static-resource wrangling.** Recharts/visx for AUM-over-time, allocation donuts, and the risk heatmap — imported like any npm package, not zipped into a static resource.
4. **The ecosystem, on-platform.** React Query for caching, Zustand for cross-panel state, shadcn/ui for primitives — all against governed Salesforce data.

**The closing line for the room:** *"One React codebase. It ships inside Salesforce today as this cockpit, and the same components drop into your advisor mobile app tomorrow. You stopped choosing between your framework and your platform."*

---

## 2. Data Model (deployable in a plain scratch org — no FSC dependency)

Keep it FSC-free so it runs in any scratch org. Model the household on `Account`, the client on `Contact`, and the accounts as a custom child object.

| Object | Role | Key fields |
|---|---|---|
| `Account` | Household | `Name`, `AUM__c` (Currency), `Segment__c` (Mass Affluent / HNW / UHNW), `Risk_Tier__c` (Low / Moderate / Elevated), `Last_Review_Date__c` (Date), `Held_Away_Assets__c` (Currency) |
| `Contact` | Primary client | standard, related to Account |
| `Financial_Account__c` | Investment accounts | `Account__c` (Lookup → Account), `Type__c` (Brokerage / IRA / 401k / Trust), `Balance__c` (Currency), `YTD_Return__c` (Percent) |

> Confirm the child relationship name after you create the lookup — a `Financial_Account__c` lookup named `Account__c` typically exposes the child relationship as `Financial_Accounts__r` on Account. GraphQL uses that exact relationship name.

Seed ~200–500 households with `sf data tree import` so the grid feels real. A sparse book undersells the whole point.

---

## 3. Part 1 — `createDataSDK()`: the data entry point

Everything flows through one SDK instance. It reads the session of the logged-in Salesforce user, so **auth and governance are automatic** — no tokens, no Connected App, no Named Credential in your app code. Whatever that user can see via sharing and FLS is what the queries return.

```js
// src/lib/sdk.js
import { createDataSDK } from '@salesforce/sdk-data';

// One instance for the app. Auth is handled by the platform runtime.
export const sdk = createDataSDK();
```

Two things it gives you:

- `sdk.graphql({ query, variables })` → query and mutate records via the **UI API GraphQL** endpoint.
- `sdk.fetch(...)` → call Apex REST / custom endpoints for logic beyond CRUD (e.g. a risk recalculation).

---

## 4. Part 2 — The GraphQL shape you must internalize

Salesforce's GraphQL is built on the **UI API**, so the shape is specific and always the same skeleton:

```graphql
query {
  uiapi {
    query {
      Account {              # object API name
        edges {              # list wrapper
          node {             # one record
            Id
            Name { value }   # FIELDS ARE WRAPPED: { value, displayValue }
          }
        }
      }
    }
  }
}
```

Three rules that trip people up every time:

1. **`uiapi.query` is always the root.** Records live under `edges → node` (graph/cursor model).
2. **Scalar fields are objects, not scalars.** `Name` isn't a string — it's `{ value, displayValue }`. Currency/date fields give you a raw `value` and a formatted `displayValue` (e.g. `AUM__c.displayValue` → `"$4,200,000.00"`), which is gold for a UI because you don't reformat currency yourself.
3. **Child records are nested `edges/node`** under the relationship name (`Financial_Accounts__r`), so you fetch the household and its accounts in **one round trip** — no second Apex call, no wire chaining.

Here's the real Advisor Cockpit query — household header data plus child financial accounts, filtered and sorted server-side:

```graphql
query Book($first: Int, $after: String) {
  uiapi {
    query {
      Account(
        first: $first
        after: $after
        where: { Segment__c: { eq: "UHNW" } }
        orderBy: { AUM__c: { order: DESC } }
      ) {
        edges {
          node {
            Id
            Name { value }
            AUM__c { value displayValue }
            Segment__c { value }
            Risk_Tier__c { value }
            Held_Away_Assets__c { value }
            Last_Review_Date__c { value }
            Financial_Accounts__r(first: 20) {
              edges {
                node {
                  Id
                  Type__c { value }
                  Balance__c { value displayValue }
                  YTD_Return__c { value }
                }
              }
            }
          }
        }
        pageInfo { hasNextPage endCursor }
      }
    }
  }
}
```

`where`, `orderBy`, and cursor pagination (`first` / `after` / `pageInfo`) are built into the UI API — push filtering and sorting to the server for the big book, and keep only the fast, in-view interactions client-side.

---

## 5. Part 3 — The minimal component (start here in the demo)

This is the blog-pattern baseline: fetch on mount, map `edges → node`, render. Good for showing the mechanics live.

```jsx
// src/components/BookListBasic.jsx
import { useEffect, useState } from 'react';
import { sdk } from '../lib/sdk';

export function BookListBasic() {
  const [households, setHouseholds] = useState([]);

  useEffect(() => {
    sdk.graphql({
      query: `
        query {
          uiapi { query { Account(first: 50, orderBy: { AUM__c: { order: DESC } }) {
            edges { node {
              Id
              Name { value }
              AUM__c { value displayValue }
              Risk_Tier__c { value }
            } }
          } } }
        }
      `,
    }).then((result) => {
      const edges = result.data.uiapi.query.Account.edges;
      setHouseholds(edges.map((e) => e.node));
    });
  }, []);

  return (
    <ul>
      {households.map((h) => (
        <li key={h.Id}>
          {h.Name.value} — {h.AUM__c.displayValue} — {h.Risk_Tier__c.value}
        </li>
      ))}
    </ul>
  );
}
```

**Say this out loud when you show it:** *"No token. No Apex controller. No wire adapter. The SDK used my Salesforce session, and sharing rules already scoped this to my book."*

---

## 6. Part 4 — The production pattern: a typed hook + React Query

Don't ship `useEffect`-and-`.then()`. Wrap the SDK in a **React Query** hook so you get caching, background refetch, loading/error states, and pagination for free. This is also where the `graphql:schema` → `graphql:codegen` step pays off: codegen reads your org schema and generates typed operations, so your `node` shapes are fully typed instead of `any`.

```js
// package.json scripts (already wired in the recipes template)
// "graphql:schema":  pulls your org's GraphQL schema
// "graphql:codegen": generates typed operations from your .graphql documents
```

```jsx
// src/hooks/useBook.js
import { useInfiniteQuery } from '@tanstack/react-query';
import { sdk } from '../lib/sdk';

const BOOK_QUERY = /* GraphQL */ `
  query Book($first: Int, $after: String, $segment: String) {
    uiapi { query {
      Account(
        first: $first
        after: $after
        where: { Segment__c: { eq: $segment } }
        orderBy: { AUM__c: { order: DESC } }
      ) {
        edges { node {
          Id
          Name { value }
          AUM__c { value displayValue }
          Segment__c { value }
          Risk_Tier__c { value }
          Held_Away_Assets__c { value }
          Last_Review_Date__c { value }
        } }
        pageInfo { hasNextPage endCursor }
      }
    } }
  }
`;

export function useBook(segment = 'UHNW') {
  return useInfiniteQuery({
    queryKey: ['book', segment],
    initialPageParam: null,
    queryFn: async ({ pageParam }) => {
      const res = await sdk.graphql({
        query: BOOK_QUERY,
        variables: { first: 200, after: pageParam, segment },
      });
      return res.data.uiapi.query.Account;
    },
    getNextPageParam: (last) =>
      last.pageInfo.hasNextPage ? last.pageInfo.endCursor : undefined,
    // Flatten edges → nodes for consumers
    select: (data) => ({
      ...data,
      households: data.pages.flatMap((p) => p.edges.map((e) => e.node)),
    }),
  });
}
```

Now any component consumes clean data: `const { data, fetchNextPage, isLoading } = useBook('HNW')` → `data.households`.

---

## 7. Part 5 — The cockpit grid (the visual payoff)

The hook feeds a virtualized TanStack Table. This is the screen that sells the deck — dense, sortable, instant, branded.

```jsx
// src/components/AdvisorCockpit.jsx
import { useMemo } from 'react';
import {
  useReactTable, getCoreRowModel, getSortedRowModel, flexRender,
} from '@tanstack/react-table';
import { useBook } from '../hooks/useBook';

export function AdvisorCockpit() {
  const { data, isLoading, fetchNextPage, hasNextPage } = useBook('UHNW');
  const rows = data?.households ?? [];

  const columns = useMemo(() => [
    { header: 'Household', accessorFn: (r) => r.Name.value },
    { header: 'AUM', accessorFn: (r) => r.AUM__c.value,
      cell: (c) => c.row.original.AUM__c.displayValue },  // pre-formatted by UI API
    { header: 'Held-Away', accessorFn: (r) => r.Held_Away_Assets__c?.value ?? 0 },
    { header: 'Risk', accessorFn: (r) => r.Risk_Tier__c.value },
    { header: 'Last Review', accessorFn: (r) => r.Last_Review_Date__c?.value },
  ], []);

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (isLoading) return <div className="p-6">Loading book…</div>;

  return (
    <div className="ms-cockpit">  {/* your Morgan Stanley brand tokens live here */}
      <table>
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => (
                <th key={h.id} onClick={h.column.getToggleSortingHandler()}>
                  {flexRender(h.column.columnDef.header, h.getContext())}
                  {{ asc: ' ▲', desc: ' ▼' }[h.column.getIsSorted()] ?? ''}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {table.getRowModel().rows.map((row) => (
            <tr key={row.id}>
              {row.getVisibleCells().map((cell) => (
                <td key={cell.id}>{flexRender(cell.column.columnDef.cell ?? cell.column.columnDef.accessorFn, cell.getContext())}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {hasNextPage && <button onClick={() => fetchNextPage()}>Load more households</button>}
    </div>
  );
}
```

For the real thing, wrap the `<tbody>` rows in `@tanstack/react-virtual` so 5,000 rows scroll at 60fps. That performance moment — dragging through thousands of households instantly — is worth rehearsing.

---

## 8. Part 6 — Writing back: mutation + an Apex action

Two write paths to show, because "read-only" demos don't close deals.

**A. Mutate a record via GraphQL** — mark a household reviewed:

```jsx
async function markReviewed(accountId) {
  await sdk.graphql({
    query: /* GraphQL */ `
      mutation Reviewed($id: ID!, $date: Date!) {
        uiapi {
          AccountUpdate(input: { Id: $id, Last_Review_Date__c: $date }) {
            Record { Id Last_Review_Date__c { value } }
          }
        }
      }
    `,
    variables: { id: accountId, date: new Date().toISOString().slice(0, 10) },
  });
}
```

**B. Invoke Apex for real logic** — recalc a household's risk tier server-side via `sdk.fetch()` against an Apex REST endpoint:

```jsx
// Apex: @RestResource(urlMapping='/risk/*') with a @HttpPost recalc(...)
async function recalcRisk(accountId) {
  const res = await sdk.fetch('/services/apexrest/risk/recalc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId }),
  });
  return res.json();  // { riskTier: 'Elevated', score: 72 }
}
```

Use GraphQL mutations for straight CRUD; reach for Apex when there's business logic, multi-object orchestration, or a callout — same rule of thumb you'd give an LWC team.

---

## 9. Beta gotchas to plan around

- **Scratch org / sandbox only, English default, no production.** Scope the demo to a sandbox and set expectations that GA unlocks prod.
- **No Lightning App Builder drag-and-drop yet.** The app lives in the App Launcher; you can't drop it onto a record page via the builder like an LWC. Micro-frontend embedding in Lightning is still pilot.
- **Confirm child relationship names** (`Financial_Accounts__r`) in your org before finalizing the query — a wrong relationship name is the #1 silent GraphQL failure.
- **FLS/sharing is live.** If a field returns null in the demo, check the running user's FLS before blaming the SDK. This is a feature to highlight, not a bug.
- **Not every platform API is in the beta runtime** — check the known-limitations list before scoping around a specific API.

---

## 10. Demo talk-track beats (5-minute flow)

1. **Cold open on the cockpit.** Don't explain — just scroll 5,000 branded households at 60fps. Let the room react.
2. **"This is React, running inside Salesforce."** Open DevTools, show it's a real React app, then show the App Launcher tile.
3. **Prove the governance.** Point at the `createDataSDK()` line: no token, no Connected App. Log in as a junior advisor → the book shrinks. "Sharing rules, honored automatically."
4. **One round trip.** Show the GraphQL query fetching households *and* their financial accounts together. "No wire chaining, no N+1 Apex."
5. **Bring-your-own-design-system.** Toggle to the Morgan Stanley theme. "We didn't override SLDS. This is your design language, native."
6. **Write back.** Click *Mark Reviewed* (GraphQL) and *Recalculate Risk* (Apex). "Reads and writes, CRUD and business logic, both governed."
7. **The close.** "One React codebase — this cockpit today, your advisor mobile app tomorrow. You stopped choosing between your framework and your platform."

---

### Portability note
Swap the object model and this same asset re-skins for other accounts: a **relationship-manager console** for Bank of New York / Citizens, a **claims/servicing cockpit** for Prudential / MassMutual, or a **desk blotter** for Goldman / Morgan Stanley institutional. The `createDataSDK` + GraphQL pattern and the "high-density UI React wins" narrative stay identical.
