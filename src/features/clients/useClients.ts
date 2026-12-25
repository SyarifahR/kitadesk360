import { useEffect, useState } from 'react';

import { listenToClient, listenToClients } from './api';
import { sortClients, type Client } from './logic';

export function useClients(orgId: string | null) {
  const [state, setState] = useState<{ orgId: string | null; clients: Client[] | null; error: boolean }>({ orgId: null, clients: null, error: false });

  useEffect(() => {
    if (!orgId) return undefined;
    return listenToClients(
      orgId,
      (list) => setState({ orgId, clients: sortClients(list), error: false }),
      () => setState({ orgId, clients: null, error: true }),
    );
  }, [orgId]);

  const current = orgId != null && state.orgId === orgId;
  return { clients: current ? state.clients : null, error: current && state.error };
}

export function useClient(orgId: string | null, id: string | null) {
  const key = `${orgId}:${id}`;
  const [state, setState] = useState<{ key: string; client: Client | null; error: boolean }>({ key: '', client: null, error: false });

  useEffect(() => {
    if (!orgId || !id) return undefined;
    return listenToClient(
      orgId,
      id,
      (client) => setState({ key, client, error: false }),
      () => setState({ key, client: null, error: true }),
    );
  }, [orgId, id, key]);

  const current = !!orgId && !!id && state.key === key;
  return { client: current ? state.client : undefined, error: current && state.error };
}
