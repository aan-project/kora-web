// Rule guard UP-04 (owner request 2026-11-15, DS 2.105): the file upload checks the files against its rules (size, type, one file) and shows each refused file as a red row with the reason. Do not weaken a test to make it pass.
import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { PrefsProvider } from '../../../src/app/providers/PrefsProvider';
import { FileUpload } from '../../../src/design-system/components/Controls';
import { fileCheck, fileTypeOk } from '../../../src/domain/forms/formatters';

afterEach(cleanup);
const MB = 1048576;
const add = (ui: JSX.Element, files: File[]) => { const r = render(<PrefsProvider>{ui}</PrefsProvider>); fireEvent.change(r.container.querySelector('input[type=file]')!, { target: { files } }); return r; };
const file = (n: string, size: number, type = '') => new File([new Uint8Array(size)], n, { type });
const rows = (c: HTMLElement) => [...c.querySelectorAll('.fdl li')].map((l) => ({ cls: l.className, name: l.querySelectorAll('span')[1]!.textContent, why: l.querySelector('small')!.textContent }));

describe('File upload rules (UP-04)', () => {
  it('[UP-04] the type is matched by extension, by MIME and by a MIME family; an empty list accepts all; a file over the size is listed once', () => {
    expect(fileTypeOk({ name: 'a.PDF' }, '.pdf,.png')).toBe(true); expect(fileTypeOk({ name: 'a.exe' }, '.pdf,.png')).toBe(false);
    expect(fileTypeOk({ name: 'x', type: 'image/jpeg' }, 'image/*')).toBe(true); expect(fileTypeOk({ name: 'x', type: 'application/pdf' }, 'image/*,application/pdf')).toBe(true);
    expect(fileTypeOk({ name: 'a.exe' }, '')).toBe(true);
    const r = fileCheck([{ name: 'big.exe', size: 9 * MB }, { name: 'b.exe', size: 1 }, { name: 'ok.pdf', size: 1 }], 5, '.pdf');
    expect(r.bad).toEqual(['big.exe']); expect(r.wrongType).toEqual(['b.exe']); expect(r.accepted.map((x) => x.name)).toEqual(['ok.pdf']);
  });
  it('[UP-04] a refused file is a red row with its reason and a status icon; the accepted file stays a normal row; the line under the field stays empty (the row says why)', () => {
    const r = add(<FileUpload id="u" maxMb={1} accept=".pdf" />, [file('ok.pdf', 10240), file('big.pdf', 2 * MB), file('pic.png', 10)]);
    expect(rows(r.container)).toEqual([{ cls: expect.not.stringContaining('err'), name: 'ok.pdf', why: '10 KB' }, { cls: 'err', name: 'big.pdf', why: 'Larger than 1 MB' }, { cls: 'err', name: 'pic.png', why: 'Type not accepted' }]);
    expect(r.container.querySelector('.hlp')!.textContent).toBe(''); expect(r.container.querySelector('.hlp')!.hasAttribute('hidden')).toBe(true);
    expect(r.container.querySelectorAll('.fdl li.err .fds .ic')[0]!.textContent).toBe('error_outline');
  });
  it('[UP-04] with multiple off only one file is kept; the others are refused with "Only one file"; a new choice clears the old refusals', () => {
    const r = add(<FileUpload id="u" multiple={false} />, [file('a.pdf', 1), file('b.pdf', 1)]);
    expect(rows(r.container).map((x) => [x.cls === 'err', x.name, x.why])).toEqual([[false, 'a.pdf', '0 KB'], [true, 'b.pdf', 'Only one file can be added']]);
    fireEvent.change(r.container.querySelector('input[type=file]')!, { target: { files: [file('c.pdf', 1)] } });
    expect(rows(r.container).map((x) => [x.cls === 'err', x.name])).toEqual([[false, 'a.pdf'], [true, 'c.pdf']]);
  });
});
