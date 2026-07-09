import { useMemo } from 'react';
import {
  useReactTable, getCoreRowModel, getSortedRowModel, flexRender,
} from '@tanstack/react-table';
import { useBook } from '../hooks/useBook';
import { sdk } from '../lib/sdk';

export function AdvisorCockpit() {
  const { data, isLoading, fetchNextPage, hasNextPage } = useBook('UHNW');
  const rows = data?.households ?? [];

  const columns = useMemo(() => [
    { header: 'Household', accessorFn: (r) => r.Name.value },
    { id: 'aum', header: 'AUM', accessorFn: (r) => r.AUM__c.value,
      cell: (c) => c.row.original.AUM__c.displayValue },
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
    <div className="ms-cockpit">
      <table>
        <thead>
          {table.getHeaderGroups().map((hg) => (
            <tr key={hg.id}>
              {hg.headers.map((h) => (
                <th key={h.id} onClick={h.column.getToggleSortingHandler()} style={{ cursor: 'pointer' }}>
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
                <td key={cell.id}>
                  {flexRender(cell.column.columnDef.cell ?? cell.column.columnDef.accessorFn, cell.getContext())}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      {hasNextPage && <button onClick={() => fetchNextPage()}>Load more households</button>}
    </div>
  );
}

// --- Write-back helpers (wire to buttons in your row/detail view) ---

export async function markReviewed(accountId) {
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

export async function recalcRisk(accountId) {
  const res = await sdk.fetch('/services/apexrest/risk/recalc', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ accountId }),
  });
  return res.json(); // { accountId, riskTier, score }
}
