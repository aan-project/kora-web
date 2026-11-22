// The customer summary sheet (rule SH-01): a drawer to pick the products that were discussed, a preview of the A4 sheet (the real PDF) and the three actions: Print, Download PDF, Send by email (a simulation like every email of the app).
import { useEffect, useMemo, useRef, useState } from 'react';
import { usePrefs } from '../../app/providers/PrefsProvider';
import { useToast } from '../../app/providers/ToastProvider';
import { Button } from '../../design-system/components/Button';
import { Drawer } from '../../design-system/components/Drawer';
import { MultiSelect } from '../../design-system/components/Pickers';
import { fill } from '../../i18n/fill.ts';
import { TODAY } from '../../domain/data/dates.ts';
import type { Customer } from '../../domain/data/types.ts';
import { pName, type Product } from '../../domain/rx/catalog.ts';
import { sheetModel } from '../../domain/sheet/sheet.ts';
import { sheetPdf } from '../../domain/sheet/pdf.ts';
import { logoPng, type SheetLogo } from '../../domain/sheet/logo.ts';
import { useLogo } from '../../design-system/components/Logo';

export interface SummarySheetDrawerProps { c: Customer; products: readonly Product[]; rm: string; onClose: () => void; onLog?: (how: 'print' | 'pdf' | 'email', codes: string[]) => void }
export function SummarySheetDrawer({ c, products, rm, onClose, onLog }: SummarySheetDrawerProps) {
  const { t, prefs } = usePrefs(), lang = prefs.lang, { toast } = useToast(), L = useLogo(), [logo, setLogo] = useState<SheetLogo | null | undefined>(undefined);   // undefined: the logo is still being read
  const [codes, setCodes] = useState<string[]>([]), [blob, setBlob] = useState<Blob | null>(null), [url, setUrl] = useState(''), frame = useRef<HTMLIFrameElement>(null);
  const opts = useMemo(() => products.filter((p) => p.avail).map((p) => [p.code, pName(p, lang)] as const), [products, lang]);
  const model = useMemo(() => sheetModel(c, products.filter((p) => codes.includes(p.code)), lang, rm, TODAY), [c, products, codes, lang, rm]);
  useEffect(() => { let live = true; logoPng(L.url).then((l) => { if (live) setLogo(l); }); return () => { live = false; }; }, [L.url]);
  useEffect(() => {
    let live = true, made = '';
    if (!codes.length || logo === undefined) { setBlob(null); setUrl(''); return; }
    sheetPdf(model, logo, L.brand.appName).then((b) => { if (!live) return; made = URL.createObjectURL(b); setBlob(b); setUrl(made + '#toolbar=0&navpanes=0'); }, () => { if (live) toast(t('cs.fail')); });
    return () => { live = false; if (made) URL.revokeObjectURL(made); };
  }, [model, codes.length, logo]);   // eslint-disable-line react-hooks/exhaustive-deps
  const off = !blob;
  const print = () => { frame.current?.contentWindow?.focus(); frame.current?.contentWindow?.print(); onLog?.('print', codes); };
  const download = () => { if (!blob) return; const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = model.file; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 1000); toast(t('cs.saved')); onLog?.('pdf', codes); };
  const mail = () => { toast(fill(t('cs.sent'), { n: c.name })); onLog?.('email', codes); };
  return (
    <Drawer title={t('cs.t')} size="lg" closeLabel="Close" onClose={onClose}
      footer={<><Button label={t('cs.print')} icon="print" type="outlined" intent="neutral" disabled={off} onClick={print} /><Button label={t('cs.mail')} icon="email" type="outlined" intent="neutral" disabled={off} onClick={mail} /><Button label={t('cs.dl')} icon="file_download" disabled={off} onClick={download} /></>}>
      <p className="mut">{t('cs.hint')}</p>
      <MultiSelect id="cs-prod" label={t('cs.prod')} opts={opts} val={codes} ph={t('cs.ph')} onChange={setCodes} />
      {url ? <iframe ref={frame} title={t('cs.prev')} src={url} style={{ width: '100%', height: '640px', border: 0 }} /> : <p className="mut">{t('cs.none')}</p>}
    </Drawer>);
}
