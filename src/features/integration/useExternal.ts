// Reads the external signals state (rule XS-13) in a component: it re-renders when a command changes the store. Without a stored value it is the default state (no events).
import { useSyncExternalStore } from 'react';
import type { ExtState } from '../../domain/integration/external.ts';
import { getXs, subscribeXs } from '../../domain/integration/externalStore.ts';

export const useExternal = (): ExtState => useSyncExternalStore(subscribeXs, getXs, getXs);
