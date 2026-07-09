import { useEffect, useState } from 'react';
import { sdk } from '../lib/sdk';

// Minimal baseline: fetch on mount, map edges -> node, render.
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
