import type { QueryClient } from '@tanstack/react-query';

let boundClient: QueryClient | null = null;

export function bindQueryClient(client: QueryClient): void {
  boundClient = client;
}

export function getBoundQueryClient(): QueryClient | null {
  return boundClient;
}
