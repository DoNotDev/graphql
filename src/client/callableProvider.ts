// packages/providers/graphql/src/client/callableProvider.ts

/**
 * @fileoverview GraphQL Callable Provider
 * @description ICallableProvider implementation using a GraphQL API endpoint.
 * Maps `call(functionName, data)` to a GraphQL mutation named after the function.
 *
 * @version 0.0.1
 * @since 0.0.1
 * @author AMBROISE PARK Consulting
 */

import type { CallableOptions, ICallableProvider } from '@donotdev/core';
import {
  wrapCrudError,
  DoNotDevError,
  withIdempotencyKey,
} from '@donotdev/core';

import type { GraphQLClient } from './graphqlClient';

// =============================================================================
// GraphQLCallableProvider
// =============================================================================

/**
 * Invokes server-side functions via GraphQL mutations.
 * The function name is used directly as the mutation name.
 *
 * @example
 * ```typescript
 * const callable = new GraphQLCallableProvider(client);
 * const result = await callable.call('deleteAccount', { userId: '123' });
 * // → mutation { deleteAccount(input: { userId: "123" }) }
 * ```
 *
 * @version 0.0.1
 * @since 0.0.1
 */
export class GraphQLCallableProvider implements ICallableProvider {
  constructor(private readonly client: GraphQLClient) {}

  /**
   * `options.idempotencyKey` travels as the body field `idempotencyKey` inside the mutation input (the GraphQL client sends no per-call request headers).
   *
   * @throws {Error} When a key is given and `data` is not a plain object (a dropped key would turn a retried write into a second write)
   */
  async call<TReq, TRes>(
    functionName: string,
    data: TReq,
    options?: CallableOptions
  ): Promise<TRes> {
    const input = options?.idempotencyKey
      ? withIdempotencyKey(data, options.idempotencyKey)
      : (data as Record<string, unknown>);
    try {
      const mutation = `
        mutation Call_${functionName}($input: JSON) {
          ${functionName}(input: $input)
        }
      `;

      // why (casts): CallableProvider's TReq/TRes are caller-asserted; the resolver's JSON has no schema here
      const result = await this.client.mutate<Record<string, unknown>>(
        mutation,
        { input }
      );

      return result[functionName] as TRes;
    } catch (error) {
      if (error instanceof DoNotDevError) throw error;
      throw wrapCrudError(
        error instanceof Error ? error : new Error(String(error)),
        'GraphQLCallableProvider',
        'call',
        functionName
      );
    }
  }
}
