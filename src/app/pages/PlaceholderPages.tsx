// M1 placeholders (login is now features/auth/LoginView; LoginPlaceholder remains only for the route-gate tests). Real pages are migrated from M2 onwards; nothing here reproduces Kora behaviour.
import { DotText } from '../../design-system/components/DotText';
import { Icon } from '../../design-system/components/Icon';
import { lgAcct } from '../../domain/auth/authModel';
import { usePrefs } from '../providers/PrefsProvider';
import { useSession } from '../providers/SessionProvider';
import { useToast } from '../providers/ToastProvider';
import type { PageInfo } from '../routing/RouteGate';

export function LoginPlaceholder() {
  const { signIn } = useSession();
  return (
    <main style={{ padding: 24 }}>
      <h1 data-testid="login-title">Sign in (M1 placeholder, no authentication)</h1>
      <button data-testid="sign-in" onClick={() => signIn(lgAcct('andi.wijaya')!, 'Relationship Manager')}>sign in</button>
    </main>
  );
}

export function PagePlaceholder({ page }: { page: PageInfo }) {
  const { prefs, setPref, t } = usePrefs();
  const { signOut } = useSession();
  const { toast } = useToast();
  return (
    <div style={{ padding: 24 }}>
      <h1 data-testid="title">Kora — React foundation (M1)</h1>
      <p data-testid="sample"><Icon name="home" /> {t('nav.home')}</p>
      <p data-testid="route">route={page.route} arg={page.arg || '-'} sub={page.sub || '-'}</p>
      <button data-testid="toggle-mode" onClick={() => setPref('mode', prefs.mode === 'light' ? 'dark' : 'light')}>{prefs.mode}</button>{' '}
      <button data-testid="toggle-lang" onClick={() => setPref('lang', prefs.lang === 'en' ? 'id' : 'en')}>{prefs.lang}</button>{' '}
      <button data-testid="toast" onClick={() => toast('Toast OK')}>toast</button>{' '}
      <button data-testid="sign-out" onClick={signOut}>sign out</button>
      <p><DotText><a href="#/rules/SRL-001/edit">#/rules/SRL-001/edit</a> · <a href="#/administration">#/administration</a> · <a href="#/no-such-route">#/no-such-route</a></DotText></p>
    </div>
  );
}
