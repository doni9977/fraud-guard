import { deleteJson, getJson, patchJson, postJson } from './client';
import type { ChannelType, Connection } from './types';

export function listConnections(): Promise<{ items: Connection[] }> {
  return getJson('/api/v1/connections');
}

/** The API key is in this answer only: the backend stores its hash. */
export function createConnection(
  channelType: ChannelType,
  name: string,
): Promise<{ connection: Connection; api_key: string }> {
  return postJson('/api/v1/connections', { channel_type: channelType, name });
}

export function renameConnection(id: string, name: string): Promise<Connection> {
  return patchJson(`/api/v1/connections/${id}`, { name });
}

export function disconnect(id: string): Promise<Connection> {
  return deleteJson(`/api/v1/connections/${id}`);
}
