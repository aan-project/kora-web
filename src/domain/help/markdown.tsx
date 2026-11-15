// The reader of the Help Center articles. A deliberately small Markdown: ## and ### headings, paragraphs, - and 1. lists, pipe tables, **bold**, `code`, [text](link).
// Raw HTML is never interpreted (React shows it as text). A link is `help:<article id>` (stays in the app), `https://`, `http://` or `#/`; any other target is shown as plain text.
import type { ReactNode } from 'react';

export interface MdProps { src: string; onNavigate?: (articleId: string) => void }

const TOKEN = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g;

function inline(text: string, go: MdProps['onNavigate'], key: string): ReactNode[] {
  return text.split(TOKEN).map((part, i): ReactNode => {
    const k = `${key}.${i}`;
    if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={k}>{part.slice(2, -2)}</strong>;
    if (/^`[^`]+`$/.test(part)) return <code key={k}>{part.slice(1, -1)}</code>;
    const l = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    if (!l) return part;
    const [, label, to] = l as unknown as [string, string, string];
    const help = /^help:([a-z0-9-]+)$/.exec(to);
    if (help) return <a key={k} href={`#/help/${help[1]}`} onClick={(e) => { if (go) { e.preventDefault(); go(help[1]!); } }}>{label}</a>;
    if (/^https?:\/\//.test(to)) return <a key={k} href={to} target="_blank" rel="noopener noreferrer">{label}</a>;
    if (to.startsWith('#/')) return <a key={k} href={to}>{label}</a>;
    return label;
  });
}

const cells = (row: string): string[] => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
const isRule = (row: string): boolean => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/.test(row);

export function Md({ src, onNavigate }: MdProps) {
  const out: ReactNode[] = [];
  const lines = src.replace(/\r\n/g, '\n').split('\n');
  let i = 0, n = 0;
  while (i < lines.length) {
    const line = lines[i]!, k = `b${n++}`;
    if (!line.trim()) { i++; continue; }
    const h = /^(#{2,3})\s+(.+)$/.exec(line);
    if (h) { out.push(h[1] === '##' ? <h2 key={k}>{inline(h[2]!, onNavigate, k)}</h2> : <h3 key={k}>{inline(h[2]!, onNavigate, k)}</h3>); i++; continue; }
    if (/^[-*]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!)) items.push(lines[i++]!.replace(/^[-*]\s+/, ''));
      out.push(<ul key={k}>{items.map((x, j) => <li key={j}>{inline(x, onNavigate, `${k}.${j}`)}</li>)}</ul>);
      continue;
    }
    if (/^\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!)) items.push(lines[i++]!.replace(/^\d+\.\s+/, ''));
      out.push(<ol key={k}>{items.map((x, j) => <li key={j}>{inline(x, onNavigate, `${k}.${j}`)}</li>)}</ol>);
      continue;
    }
    if (line.trim().startsWith('|') && i + 1 < lines.length && isRule(lines[i + 1]!)) {
      const head = cells(line);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i]!.trim().startsWith('|')) rows.push(cells(lines[i++]!));
      out.push(
        <table key={k}>
          <thead><tr>{head.map((c, j) => <th key={j}>{inline(c, onNavigate, `${k}.h${j}`)}</th>)}</tr></thead>
          <tbody>{rows.map((r, a) => <tr key={a}>{r.map((c, j) => <td key={j}>{inline(c, onNavigate, `${k}.${a}.${j}`)}</td>)}</tr>)}</tbody>
        </table>,
      );
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i]!.trim() && !/^(#{2,3}\s|[-*]\s|\d+\.\s)/.test(lines[i]!) && !lines[i]!.trim().startsWith('|')) para.push(lines[i++]!.trim());
    if (!para.length) { para.push(lines[i++]!.trim()); }
    out.push(<p key={k}>{inline(para.join(' '), onNavigate, k)}</p>);
  }
  return <>{out}</>;
}
