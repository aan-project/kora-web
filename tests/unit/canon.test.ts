import { describe, expect, it } from 'vitest';
import { canon } from './helpers/canon';

/* Negative controls: the parity tests are only meaningful if canon() can tell different markup apart. */
describe('canon() equals what it should and differs where it must', () => {
  it('equal: attribute order, boolean attribute spelling, whitespace-only text, <x-raw> wrapper, ignored data-* hooks', () => {
    expect(canon('<a href="#" class="a b" title="t">x</a>')).toBe(canon('<a title="t" class="a b" href="#">x</a>'));
    expect(canon('<button disabled="">x</button>')).toBe(canon('<button disabled>x</button>'));
    expect(canon('<div> <i>a</i> </div>')).toBe(canon('<div><i>a</i></div>'));
    expect(canon('<x-raw><b>k</b></x-raw>')).toBe(canon('<b>k</b>'));
    expect(canon('<b data-act="save" data-fmt="num" data-val="[1]">k</b>')).toBe(canon('<b>k</b>'));
  });
  it('different: class token order, attribute value, text, tag, nesting, missing attribute', () => {
    expect(canon('<b class="a b">k</b>')).not.toBe(canon('<b class="b a">k</b>'));
    expect(canon('<b title="x">k</b>')).not.toBe(canon('<b title="y">k</b>'));
    expect(canon('<b>k</b>')).not.toBe(canon('<b>j</b>'));
    expect(canon('<b>k</b>')).not.toBe(canon('<i>k</i>'));
    expect(canon('<p><b>k</b></p>')).not.toBe(canon('<p></p><b>k</b>'));
    expect(canon('<input value="">')).not.toBe(canon('<input>'));
    expect(canon('<button disabled>x</button>')).not.toBe(canon('<button>x</button>'));
  });
  it('kept data attributes still count: data-tip and data-l', () => {
    expect(canon('<span data-tip="a">k</span>')).not.toBe(canon('<span data-tip="b">k</span>'));
    expect(canon('<div data-l="1"></div>')).not.toBe(canon('<div data-l="2"></div>'));
  });
});
