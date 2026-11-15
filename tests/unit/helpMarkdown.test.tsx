// The reader of the articles: only headings, paragraphs, lists, tables, bold, code and links. Raw HTML is shown as text; unsafe links are text.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Md } from '../../src/domain/help/markdown';

afterEach(cleanup);

describe('Md', () => {
  it('turns ## and ### into h2 and h3', () => {
    const { container } = render(<Md src={'## Title\n\n### Sub'} />);
    expect(container.querySelector('h2')?.textContent).toBe('Title');
    expect(container.querySelector('h3')?.textContent).toBe('Sub');
  });
  it('turns - and 1. lists into ul and ol', () => {
    const { container } = render(<Md src={'- a\n- b\n\n1. one\n2. two'} />);
    expect(container.querySelectorAll('ul > li')).toHaveLength(2);
    expect(container.querySelectorAll('ol > li')).toHaveLength(2);
  });
  it('turns a pipe table into a table with th cells', () => {
    const { container } = render(<Md src={'| Term | Meaning |\n|---|---|\n| NAV | Price per unit |'} />);
    expect(Array.from(container.querySelectorAll('th')).map((x) => x.textContent)).toEqual(['Term', 'Meaning']);
    expect(container.querySelector('td')?.textContent).toBe('NAV');
  });
  it('shows bold and code', () => {
    const { container } = render(<Md src={'A **strong** and `code` word'} />);
    expect(container.querySelector('strong')?.textContent).toBe('strong');
    expect(container.querySelector('code')?.textContent).toBe('code');
  });
  it('shows raw HTML as text, never as an element', () => {
    const { container } = render(<Md src={'<script>x</script> and <b>y</b>'} />);
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('b')).toBeNull();
    expect(container.textContent).toContain('<script>x</script>');
  });
  it('a help: link calls onNavigate with the article id and goes to #/help/<id>', () => {
    const go = vi.fn();
    const { container } = render(<Md src={'[Take one](help:rm-start)'} onNavigate={go} />);
    const a = container.querySelector('a')!;
    expect(a.getAttribute('href')).toBe('#/help/rm-start');
    fireEvent.click(a);
    expect(go).toHaveBeenCalledWith('rm-start');
  });
  it('an https link opens safely; a javascript: link is not a link', () => {
    const { container } = render(<Md src={'[ok](https://example.com) [bad](javascript:alert(1))'} />);
    const links = container.querySelectorAll('a');
    expect(links).toHaveLength(1);
    expect(links[0]!.getAttribute('rel')).toBe('noopener noreferrer');
    expect(container.textContent).toContain('bad');
  });
});
