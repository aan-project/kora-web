// Session + role (prototype: `sess`, `role`, loadRole/saveRole, login() success, 'logout').
// Keys: kora.react.sess and kora.react.role (sessionStorage). Prototype kora.* keys are never touched.
// Prototype demonstration only: NOT production authentication.
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { makeSess, parseStoredRole, type Acct, type Sess } from '../../domain/auth/authModel';
import type { RoleKey } from '../../domain/roles/roles';
import { readJSON, readRaw, removeKey, writeJSON } from '../../lib/reactStorage';

interface SessionApi {
  signedIn: boolean;
  sess: Sess | null;
  role: RoleKey;
  /** Set when the stored role was invalid and reset to rm (prototype ui.roleNote); null otherwise. */
  roleNote: string | null;
  signIn: (acct: Acct, roleName: string) => void;
  signOut: () => void;
  setRole: (r: RoleKey) => void;
  clearRoleNote: () => void;
}
const Ctx = createContext<SessionApi | null>(null);

function loadSess(): Sess | null {
  const v = readJSON<unknown>('sess', null, 'session');
  if (!v || typeof v !== 'object') return null;
  const o = v as Partial<Sess>;
  return { name: String(o.name ?? ''), role: String(o.role ?? ''), email: String(o.email ?? '') };
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [sess, setSess] = useState<Sess | null>(loadSess);
  const [init] = useState(() => {
    const r = parseStoredRole(readRaw('role', 'session'));
    if (r.note !== null) writeJSON('role', r.role, 'session'); // prototype loadRole(): an invalid value is rewritten as rm
    return r;
  });
  const [role, setRoleState] = useState<RoleKey>(init.role);
  const [roleNote, setRoleNote] = useState<string | null>(init.note);

  const setRole = useCallback((r: RoleKey) => { writeJSON('role', r, 'session'); setRoleState(r); }, []);
  const signIn = useCallback((acct: Acct, roleName: string) => {
    const s = makeSess(acct, roleName);
    writeJSON('role', acct.role, 'session'); setRoleState(acct.role); setRoleNote(null);
    writeJSON('sess', s, 'session'); setSess(s);
    window.dispatchEvent(new Event('kora-session'));   // the preferences of this person are read (PP-07)
  }, []);
  const signOut = useCallback(() => {
    removeKey('sess', 'session'); removeKey('role', 'session');
    setSess(null); setRoleState('rm'); setRoleNote(null);
    window.dispatchEvent(new Event('kora-session'));
  }, []);
  const clearRoleNote = useCallback(() => setRoleNote(null), []);

  const api = useMemo<SessionApi>(
    () => ({ signedIn: sess !== null, sess, role, roleNote, signIn, signOut, setRole, clearRoleNote }),
    [sess, role, roleNote, signIn, signOut, setRole, clearRoleNote],
  );
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>;
}

/** The session when there is a provider, otherwise null (components that must also render without one, such as the user name trigger). */
export function useSessionOptional(): SessionApi | null {
  return useContext(Ctx);
}

export function useSession(): SessionApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useSession must be used inside <SessionProvider>');
  return v;
}
