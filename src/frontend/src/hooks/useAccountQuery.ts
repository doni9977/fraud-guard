import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../lib/auth';

/** Loads data of the signed-in account. The key contains the account, so another one never sees this data. */
export function useAccountQuery<T>(
  key: readonly unknown[],
  queryFn: () => Promise<T>,
  enabled = true,
) {
  const { user } = useAuth();
  return useQuery<T, Error, T, readonly unknown[]>({
    queryKey: ['account', user?.id, ...key],
    queryFn,
    enabled: enabled && user !== null,
    // While another period or page loads, the previous data of the same account stays on the screen.
    placeholderData: (previous, query) =>
      query?.queryKey[1] === user?.id ? (previous as never) : undefined,
  });
}
