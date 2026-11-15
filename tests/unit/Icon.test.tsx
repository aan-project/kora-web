import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { Icon } from '../../src/design-system/components/Icon';

describe('Icon matches the prototype Ic()', () => {
  it('outlined by default', () => { expect(renderToStaticMarkup(<Icon name="home" />)).toBe('<span class="material-icons-outlined ic" aria-hidden="true">home</span>'); });
  it('filled only when solid is true', () => {
    expect(renderToStaticMarkup(<Icon name="star" solid />)).toBe('<span class="material-icons ic" aria-hidden="true">star</span>');
    expect(renderToStaticMarkup(<Icon name="star" solid={false} />)).toContain('material-icons-outlined');
  });
});
