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
    select: (data) => ({
      ...data,
      households: data.pages.flatMap((p) => p.edges.map((e) => e.node)),
    }),
  });
}
