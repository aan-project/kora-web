// Rule guard DOT-01 to DOT-03 (owner decision 2026-12-14): a " · " between the parts of a line is drawn as a small soft dot; the text stays the same.
import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Alert } from '../../../src/design-system/components/Alert';
import { Badge } from '../../../src/design-system/components/Badge';
import { Button } from '../../../src/design-system/components/Button';
import { Chip } from '../../../src/design-system/components/Chip';
import { DotText, dots } from '../../../src/design-system/components/DotText';

const body = (n: React.ReactElement) => new DOMParser().parseFromString(renderToStaticMarkup(n), 'text/html').body;

describe('[DOT-01] the middle dot is drawn, not written', () => {
  it('[DOT-01] a line keeps its text and gets one drawn dot per separator, hidden from a screen reader', () => {
    const b = body(<span><DotText>a · b · c</DotText></span>);
    expect(b.textContent).toBe('a · b · c');
    expect(b.querySelectorAll('kr-d').length).toBe(2);
    expect(b.querySelector('kr-d')!.getAttribute('aria-hidden')).toBe('true');
    expect(b.querySelector('kr-t')!.textContent).toBe(' · ');
  });
  it('[DOT-01] the line stays one box, so a flex parent is not split apart', () => {
    expect(body(<span><DotText>a · b</DotText></span>).firstElementChild!.children.length).toBe(1);
  });
  it('[DOT-01] a text without a separator is left as it was', () => {
    expect(dots('a b')).toBe('a b');
    expect(dots('3·4')).toBe('3·4');
    expect(renderToStaticMarkup(<span><DotText>a b</DotText></span>)).toBe('<span>a b</span>');
  });
  it('[DOT-01] mixed children (text and elements) and a leading mark', () => {
    const id = 'OPP-1';
    const b = body(<span><DotText>{id} · <em>Andi</em></DotText></span>);
    expect(b.textContent).toBe('OPP-1 · Andi'); expect(b.querySelectorAll('kr-d').length).toBe(1); expect(b.querySelector('em')!.textContent).toBe('Andi');
    expect(body(<span><DotText>· Email</DotText></span>).querySelectorAll('kr-d').length).toBe(1);
  });
  it('[DOT-01] the design-system components draw it', () => {
    for (const n of [<Badge key="b" label="a · b" />, <Button key="c" label="a · b" />, <Chip key="d" label="a · b" />, <Alert key="e" intent="info" text="a · b" />]) {
      const b = body(n); expect(b.querySelector('kr-d'), b.innerHTML).not.toBeNull(); expect(b.textContent).toContain('a · b');
    }
  });
});

describe('[DOT-02] size, space and colour of the dot', () => {
  it('[DOT-02] 4px circle, 8px on each side, the colour of the text at 40%', () => {
    const css = readFileSync('src/design-system/styles/07-layout.css', 'utf8');
    expect(css).toContain('kr-d{display:inline-block;width:4px;height:4px;margin:0 8px;border-radius:999px;background:currentColor;opacity:.4;vertical-align:middle}');
    expect(css).toContain('kr-t{font-size:0}');
  });
});
