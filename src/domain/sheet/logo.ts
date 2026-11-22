// The brand logo for the PDF of the summary sheet (rule SH-01, owner decision 2026-11-22: "gunakan logo brand apps"): the logo the app shows (the one of Branding, or the logo of Kora) is drawn on a canvas and handed to the PDF as a PNG. Browser only: where there is no canvas (a test DOM, a logo that cannot load) it gives null and the sheet writes the name of the app instead.
export interface SheetLogo { data: string; /** width over height */ ratio: number }
export function logoPng(url: string, height = 160): Promise<SheetLogo | null> {
  return new Promise((resolve) => {
    if (!url || typeof document === 'undefined' || typeof Image === 'undefined') { resolve(null); return; }
    const img = new Image(); let over = false; const timer = setTimeout(() => { over = true; resolve(null); }, 3000), done = (v: SheetLogo | null) => { if (over) return; clearTimeout(timer); resolve(v); };   // a logo that never answers does not hold the sheet back
    img.onerror = () => done(null);
    img.onload = () => {
      try {
        const w0 = img.naturalWidth || img.width || 0, h0 = img.naturalHeight || img.height || 0; if (!w0 || !h0) { done(null); return; }
        const h = height, w = Math.round((w0 / h0) * h), c = document.createElement('canvas'); c.width = w; c.height = Math.round(h);
        const g = c.getContext('2d'); if (!g) { done(null); return; }
        g.drawImage(img, 0, 0, c.width, c.height); done({ data: c.toDataURL('image/png'), ratio: w0 / h0 });
      } catch { done(null); }
    };
    img.src = url;
  });
}
