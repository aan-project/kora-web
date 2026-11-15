// Rule guard LD-01 (owner request 2026-11-15, DS 2.111.0): while the page loads it shows a skeleton, never broken content: a skeleton of the shell before the application is drawn and skeleton blocks in place of the icons until the icon font is loaded. Do not weaken a test to make it pass.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const html = readFileSync('index.html', 'utf8'), css = readFileSync('src/design-system/styles/05-states.css', 'utf8'), main = readFileSync('src/main.tsx', 'utf8');
describe('Loading shows a skeleton (LD-01)', () => {
  it('[LD-01] index.html holds a skeleton of the shell inside #root and marks the icons as waiting before anything is drawn', () => {
    expect(html).toContain("document.documentElement.dataset.icons='wait'");
    const root = html.slice(html.indexOf('<div id="root">'), html.indexOf('<div id="overlay">'));
    expect(root).toContain('class="boot"'); expect(root).toContain('role="status"'); expect(root).toContain('aria-busy="true"'); expect(root).toContain('boot-s'); expect(root).toContain('boot-m');
    expect(html).toContain('@media(prefers-reduced-motion:reduce){.bk{animation:none}}');
    // the font stylesheets must not block the first paint, or the skeleton cannot show while they load
    for (const l of html.replace(/<noscript>[\s\S]*?<\/noscript>/g, '').match(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis[^>]*>/g) ?? []) { expect(l).toContain('media="print"'); expect(l).toContain("onload=\"this.media='all'\""); }
  });
  it('[LD-01] until the icon font is loaded an icon is a skeleton block of 1em and its word is hidden; a font that does not come hides the icons', () => {
    expect(css).toMatch(/html\[data-icons="wait"\] \.ic\{color:transparent;width:1em;height:1em;max-width:1em;overflow:hidden;white-space:nowrap;border-radius:4px;background:var\(--color-surface-neutral-tertiary\);animation:pl 1\.2s ease-in-out infinite\}/);
    expect(css).toMatch(/html\[data-icons="failed"\] \.ic\{color:transparent;width:1em;height:1em;max-width:1em;overflow:hidden;white-space:nowrap\}/);
  });
  it('[LD-01] main.tsx turns the icons ready only when the icon font is loaded and gives up after 20 seconds', () => {
    expect(main).toContain("f.status === 'loaded'"); expect(main).toContain("dataset.icons = 'ready'"); expect(main).toContain("= 'failed'"); expect(main).toContain('20000');
  });
  it('[LD-02] index.html also holds the skeleton of the sign-in screen (two panels, no sidebar) and a script that picks it for the sign-in address or when nobody is signed in; the page margin is 0', () => {
    const root = html.slice(html.indexOf('<div id="root">'), html.indexOf('<div id="overlay">'));
    expect(root).toContain('boot-l'); expect(root).toContain('boot-la'); expect(root).toContain('boot-lf');
    expect(html).toContain('.boot.login .boot-s,.boot.login .boot-m{display:none}'); expect(html).toContain('.boot.login .boot-l{display:contents}'); expect(html).toContain('body{margin:0}');
    expect(html).toContain('sessionStorage.getItem("kora.react.sess")'); expect(html).toContain('/^#\\/login/.test(location.hash)'); expect(html).toContain('b.classList.add("login")');
    expect(html.indexOf('classList.add("login")')).toBeLessThan(html.indexOf('type="module"'));   // before the application script, so before the first paint
    // the phone shows only the form
    expect(html).toContain('.boot-la{display:none}');
  });
});
