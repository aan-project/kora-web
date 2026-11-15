// Help Center (rules HC-01 to HC-05): the front page (search, learning path, three situation cards), a topic list and an article. Reads only the articles the signed-in role may read;
// an article of another role and an unknown id are the same "not found" screen (HC-03). Links are plain `#/help/<id>` anchors (the hash router).
import { useEffect, useRef, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useSession } from '../../app/providers/SessionProvider';
import { PageHeader } from '../../app/shell/PageHeader';
import { ArticleBody } from '../../design-system/components/ArticleBody';
import { Button, LinkButton } from '../../design-system/components/Button';
import { Drawer } from '../../design-system/components/Drawer';
import { Icon } from '../../design-system/components/Icon';
import { IconTile } from '../../design-system/components/Hints';
import { Card } from '../../design-system/components/Card';
import { Input } from '../../design-system/components/Field';
import { EmptyState } from '../../design-system/components/States';
import { APP_DATE, APP_VERSION, articlesFor, getArticle, searchHelp, type Article, type HelpHit, type HelpTopic } from '../../domain/help/articles';
import { Md } from '../../domain/help/markdown';
import { takePendingMark } from '../../domain/search';
import { Chip } from '../../design-system/components/Chip';
import { dfmt } from '../../lib/dateFormat';
import { fill } from '../../i18n/fill';
import { IssueDrawer, IssueForm } from './IssueForm';

const TOPICS: readonly HelpTopic[] = ['start', 'flow', 'glossary', 'trouble'];
const isTopic = (v: string): v is HelpTopic => (TOPICS as readonly string[]).includes(v);

const Links = ({ list }: { list: readonly Article[] }) => (
  <div className="hcl">{list.map((a) => <a key={a.id} href={`#/help/${a.id}`}>{a.title}</a>)}</div>
);

/** The words of the query inside a text, as `<mark>` pieces (plain text compare, a word start, never a pattern). */
function Hl({ text, q }: { text: string; q: string }) {
  const terms = q.trim().toLowerCase().split(/\s+/).filter((x) => x.length > 1), low = text.toLowerCase(), out: (string | JSX.Element)[] = [];
  let at = 0;
  while (at < text.length) {
    let best = -1, len = 0;
    for (const x of terms) { let i = low.indexOf(x, at); while (i > 0 && /[\p{L}\p{N}]/u.test(low[i - 1]!)) i = low.indexOf(x, i + 1); if (i >= 0 && (best < 0 || i < best)) { best = i; len = x.length; } }
    if (best < 0) break;
    if (best > at) out.push(text.slice(at, best));
    out.push(<mark key={best} className="sqm">{text.slice(best, best + len)}</mark>); at = best + len;
  }
  if (at < text.length) out.push(text.slice(at));
  return <>{out}</>;
}

const Results = ({ list, q }: { list: readonly HelpHit[]; q: string }) => {
  const { t } = usePrefs();
  return (
    <div className="hcd">
      {list.map((h) => (
        <a key={h.article.id} className="li" href={`#/help/${h.article.id}`}>
          <IconTile icon="article" />
          <div className="m"><span className="t"><Hl text={h.article.title} q={q} /></span><span className="mut">{t('help.t.' + h.article.topic)}{h.snippet ? ' · ' : ''}{h.snippet ? <Hl text={h.snippet} q={q} /> : null}</span></div>
          <Icon name="chevron_right" />
        </a>))}
    </div>
  );
};

function Home({ role, lang }: { role: Parameters<typeof articlesFor>[0]; lang: 'en' | 'id' }) {
  const { t } = usePrefs();
  const [q, setQ] = useState(''), [drawer, setDrawer] = useState<HelpTopic | 'report' | null>(null);
  const all = articlesFor(role, lang), path = all.filter((a) => a.topic === 'start' || a.topic === 'flow');
  const found = searchHelp(q, role, lang), short = q.trim().length === 1;
  const cats = (['flow', 'glossary', 'trouble'] as const).map((k) => ({ k, list: all.filter((a) => a.topic === k) })).filter((c) => c.list.length);
  return (
    <div className="hcq">
      {/* the hero of the Design System page (the brand hero with the title and the search field), without its scroll behaviour */}
      <div className="dshero top">
        <div className="dshero-th"><h1 className="dshero-t">{t('nav.help')}</h1></div>
        <p className="dsnote">{fill(t('help.updated'), { d: dfmt(APP_DATE, lang) })}</p>
        <p className="dsnote">{t('help.sub')}</p>
        <div className="dsq"><Input id="hq" type="search" icon="search" size="md" auto="off" ph={t('help.searchPh')} val={q} onChange={setQ} inputProps={{ 'aria-label': t('help.search') }} /></div>
      </div>
      {q.trim() ? (
        <Card title={fill(t('help.resultsN'), { n: String(found.length) })} body={short ? <p className="mut">{t('help.short')}</p> : found.length ? <Results list={found} q={q} /> : <EmptyState title={fill(t('help.noRes'), { q: q.trim() })} desc="" icon="search_off" />} />
      ) : (
        <>
          <section className="hcsec" aria-labelledby="hc-path">
            <div><h2 id="hc-path">{t('help.path')}</h2><p className="mut">{t('help.pathD')}</p></div>
            {path.length ? <div className="hcs">{path.map((a) => <a key={a.id} className="card hcc" href={`#/help/${a.id}`}><IconTile icon="article" /><span>{a.title}</span></a>)}</div> : <p className="mut">{t('help.pathNone')}</p>}
          </section>
          {cats.length ? (
            <section className="hcsec" aria-labelledby="hc-cat">
              <div><h2 id="hc-cat">{t('help.cat')}</h2><p className="mut">{t('help.catD')}</p></div>
              <div className="hc2">
                {cats.map((c) => (
                  <div key={c.k} className="hcb">
                    <div className="hcbh"><IconTile icon={CAT_ICON[c.k]} /><h3>{t('help.t.' + c.k)}</h3></div>
                    <div className="hcr">{c.list.slice(0, 2).map((a) => <a key={a.id} href={`#/help/${a.id}`}>{a.title}</a>)}</div>
                    <Button label={t('help.viewAll')} type="link" size="sm" iconRight="arrow_forward" onClick={() => setDrawer(c.k)} />
                  </div>))}
              </div>
            </section>
          ) : null}
          <div className="hcn"><p className="mut">{t('help.noFind')}</p><Button label={t('ir.t')} icon="report_problem" type="outlined" intent="neutral" onClick={() => setDrawer('report')} /></div>
        </>
      )}
      {drawer === 'report' ? <IssueDrawer onClose={() => setDrawer(null)} /> : null}
      {drawer && drawer !== 'report' ? (
        <Drawer title={t('help.t.' + drawer)} size="md" id="hc-topic" onClose={() => setDrawer(null)}>
          <div className="hcd">{all.filter((a) => a.topic === drawer).map((a) => <a key={a.id} className="li" href={`#/help/${a.id}`} onClick={() => setDrawer(null)}><IconTile icon="article" /><div className="m"><span className="t">{a.title}</span></div><Icon name="chevron_right" /></a>)}</div>
        </Drawer>
      ) : null}
    </div>
  );
}

const CAT_ICON: Readonly<Record<'flow' | 'glossary' | 'trouble', string>> = { flow: 'route', glossary: 'menu_book', trouble: 'support_agent' };

function Topic({ topic, role, lang }: { topic: HelpTopic; role: Parameters<typeof articlesFor>[0]; lang: 'en' | 'id' }) {
  const { t } = usePrefs();
  const list = articlesFor(role, lang).filter((a) => a.topic === topic);
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ['#/help', t('nav.help')]]} title={t('help.t.' + topic)} sub={t('help.sub')} onBack={() => { window.location.hash = '#/help'; }} backLabel={t('help.back')} />
      <Card title={t('help.t.' + topic)} body={list.length ? <Links list={list} /> : <EmptyState title={t('help.topicNone')} desc="" icon="menu_book" />} footer={topic === 'trouble' ? <LinkButton label={t('ir.t')} href="#/help/report" icon="report" type="outlined" intent="neutral" /> : undefined} />
    </>
  );
}

/** Wraps every match of the word in the text of the article in `<mark class="sqm">` (a plain substring, never a pattern); gives back the first one. Undone by `clearMarks` before React renders again. */
function markText(root: HTMLElement, word: string): HTMLElement | null {
  const n = word.trim().toLowerCase(); if (!n) return null;
  const host = root.querySelector('.abd'); if (!host) return null;
  const nodes: Text[] = [], w = document.createTreeWalker(host, NodeFilter.SHOW_TEXT);
  for (let x = w.nextNode(); x; x = w.nextNode()) nodes.push(x as Text);
  let first: HTMLElement | null = null;
  nodes.forEach((tn) => {
    const s = tn.data, low = s.toLowerCase(); let i = low.indexOf(n); if (i < 0) return;
    const f = document.createDocumentFragment(); let at = 0;
    for (; i >= 0; i = low.indexOf(n, at)) { if (i > at) f.append(s.slice(at, i)); const m = document.createElement('mark'); m.className = 'sqm' + (first ? '' : ' cur'); m.textContent = s.slice(i, i + n.length); f.append(m); first ??= m; at = i + n.length; }
    if (at < s.length) f.append(s.slice(at)); tn.replaceWith(f);
  });
  return first;
}
function clearMarks(root: HTMLElement): void { root.querySelectorAll('mark.sqm').forEach((m) => m.replaceWith(document.createTextNode(m.textContent ?? ''))); root.normalize(); }

function ArticleView({ a, role, lang }: { a: Article; role: Parameters<typeof articlesFor>[0]; lang: 'en' | 'id' }) {
  const { t } = usePrefs();
  const all = articlesFor(role, lang), related = a.related.map((id) => all.find((x) => x.id === id)).filter((x): x is Article => !!x);
  const [mark, setMark] = useState(''), body = useRef<HTMLDivElement>(null);
  useEffect(() => { setMark(takePendingMark()); }, [a.id]);   // the word of the search of the sidebar (rule SQ-03)
  useEffect(() => { const el = body.current; if (!el) return undefined; const first = markText(el, mark); first?.scrollIntoView?.({ block: 'center' }); return () => clearMarks(el); }, [mark, a.id]);
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ['#/help', t('nav.help')], ['#/help/topic-' + a.topic, t('help.t.' + a.topic)]]} title={a.title} sub={fill(t('help.checked'), { v: a.checked || APP_VERSION })} onBack={() => { window.location.hash = '#/help'; }} backLabel={t('help.back')} />
      <div className="hcg">
        <nav className="dstoc" aria-label={t('help.topics')}>
          {TOPICS.filter((x) => all.some((y) => y.topic === x)).map((x) => (
            <div className="dsn" key={x} data-g={x}>
              <p className="dsn-t">{t('help.t.' + x)}</p>
              <div className="dsn-l">
                {all.filter((y) => y.topic === x).map((y) => <button key={y.id} type="button" data-act="dsgo" data-id={y.id} className={`dsn-i${y.id === a.id ? ' on' : ''}`} aria-current={y.id === a.id ? 'page' : undefined} onClick={() => { window.location.hash = '#/help/' + y.id; }}>{y.title}</button>)}
              </div>
            </div>))}
        </nav>
        <div className="hcq" ref={body}>
          {mark ? <div className="rw"><Chip label={mark} icon="search" onRemove={() => setMark('')} removeLabel={t('tbl.clearSearch')} /></div> : null}
          <Card title={t('help.t.' + a.topic)} body={<ArticleBody><Md src={a.body} /></ArticleBody>} />
          {related.length ? <Card title={t('help.related')} body={<Links list={related} />} /> : null}
        </div>
      </div>
    </>
  );
}

export function HelpRoute({ id }: { id: string }) {
  const { prefs, t } = usePrefs(), { role } = useSession(), lang = prefs.lang;
  if (!id) return <Home role={role} lang={lang} />;
  if (id === 'report') return (<><PageHeader crumbs={[['#/home', t('nav.home')], ['#/help', t('nav.help')]]} title={t('ir.t')} sub={t('ir.sub')} onBack={() => { window.location.hash = '#/help'; }} backLabel={t('help.back')} /><IssueForm /></>);
  const tp = /^topic-([a-z]+)$/.exec(id);
  if (tp && isTopic(tp[1]!)) return <Topic topic={tp[1] as HelpTopic} role={role} lang={lang} />;
  const a = getArticle(id, role, lang);
  if (a) return <ArticleView a={a} role={role} lang={lang} />;
  return (
    <>
      <PageHeader crumbs={[['#/home', t('nav.home')], ['#/help', t('nav.help')]]} title={t('nav.help')} sub={t('help.sub')} />
      <EmptyState title={t('help.nf.t')} desc={t('help.nf.d')} icon="search_off" cta={<LinkButton label={t('help.back')} href="#/help" type="outlined" intent="neutral" />} />
    </>
  );
}
