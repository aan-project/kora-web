// Reads the Data & Integration state (rule DI-08) in a component: it re-renders when a command changes the store. Without a stored value every source is connected (the initial state).
import { useSyncExternalStore } from 'react';
import { getInt, subscribeInt } from '../../domain/integration/store.ts';
import type { IntState } from '../../domain/integration/status.ts';

export const useIntegration = (): IntState => useSyncExternalStore(subscribeInt, getInt, getInt);
