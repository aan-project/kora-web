// The pages of the Design System (DS 2.75, owner decision 2026-11-12, rules DS-18 to DS-21): one page per item at `#/design/<id>`, grouped in the menu.
// A page is made of the old sections (`ds*Section` files); a section that holds several items is split by the markers `<DsTo p="id" />` and by the tokens below, so each example lives on one page only.
// Pure data and functions: no React, no DOM.

export type DsGroup = 'guide' | 'found' | 'comp' | 'asm' | 'pat' | 'qual';
export type DsSub = 'actions' | 'labels' | 'inputs' | 'navigation' | 'containers' | 'data' | 'feedback';

export interface DsPageDef {
  id: string; grp: DsGroup; sub?: DsSub;
  /** names in English and Indonesian */ en: string; idn: string;
  /** other words that find the page (English and Indonesian) */ alias: readonly string[];
  /** the old section ids that give their content to the page, in the order they are shown */ secs: readonly string[];
}

const P = (id: string, grp: DsGroup, en: string, idn: string, secs: readonly string[], alias: readonly string[] = [], sub?: DsSub): DsPageDef => ({ id, grp, sub, en, idn, alias, secs });

const RAW: readonly DsPageDef[] = [
  P('start', 'guide', 'Getting started', 'Mulai', ['start'], ['intro', 'pengantar', 'overview']),
  P('changes', 'guide', "What's new", 'Yang baru', ['changes'], ['changelog', 'release', 'versi', 'riwayat']),
  P('principles', 'guide', 'Principles', 'Prinsip', ['principles'], ['rules', 'aturan']),
  P('colors', 'found', 'Color', 'Warna', ['colors'], ['colour', 'token', 'intent', 'tema', 'dark mode']),
  P('type', 'found', 'Typography', 'Tipografi', ['type'], ['font', 'text', 'teks', 'huruf', 'weight']),
  P('space', 'found', 'Spacing, radius, elevation', 'Jarak, radius, elevasi', ['space'], ['spacing', 'radius', 'shadow', 'bayangan', 'padding', 'margin']),
  P('grid4', 'found', 'Grid 4px', 'Grid 4px', ['grid4'], ['grid', '4px', 'layout']),
  P('icons', 'found', 'Icons', 'Ikon', ['icons'], ['icon', 'material', 'symbol']),
  P('motion', 'found', 'Motion', 'Gerak', ['motion'], ['animation', 'animasi', 'transition', 'transisi']),

  P('button', 'comp', 'Button', 'Tombol', ['buttons', 'selection'], ['tombol', 'link button', 'btn', 'button group'], 'actions'),
  P('day-timeline', 'comp', 'Day timeline', 'Timeline hari', ['timeline'], ['timeline', 'jadwal', 'schedule', 'kalender', 'calendar', 'hari', 'day', 'bentrok', 'conflict', 'waktu', 'jam'], 'data'),
  P('copy-button', 'comp', 'Copy button', 'Tombol salin', ['copy'], ['copy', 'salin', 'clipboard', 'password', 'kata sandi', 'otp', 'nomor rekening', 'virtual account', 'va', 'nominal', 'email', 'telepon', 'whatsapp'], 'actions'),

  P('badge', 'comp', 'Badge', 'Badge', ['badges'], ['status', 'label', 'dot'], 'labels'),
  P('chip', 'comp', 'Chip', 'Chip', ['chips', 'badges'], ['tag', 'pill', 'filter cepat', 'count', 'hitungan'], 'labels'),
  P('tooltip', 'comp', 'Tooltip', 'Tooltip', ['tooltip'], ['hint', 'bantuan', 'petunjuk', 'tipicon'], 'labels'),
  P('avatar', 'comp', 'Avatar and icon tile', 'Avatar dan ikon tile', ['lists'], ['logo', 'avatar', 'foto', 'initial'], 'labels'),

  P('text-field', 'comp', 'Text field', 'Field teks', ['forms'], ['input', 'form field', 'textarea', 'password', 'kata sandi', 'nominal', 'money', 'ktp', 'npwp'], 'inputs'),
  P('select', 'comp', 'Select', 'Select', ['forms'], ['dropdown', 'combo', 'combobox', 'pilihan', 'multiselect', 'rich select', 'daftar pilihan'], 'inputs'),
  P('date-field', 'comp', 'Date field', 'Field tanggal', ['forms'], ['date', 'kalender', 'calendar', 'tanggal', 'datepicker', 'rentang'], 'inputs'),
  P('phone', 'comp', 'Phone', 'Telepon', ['forms'], ['telepon', 'kode negara', 'country code', 'hp', 'nomor'], 'inputs'),
  P('checkbox-radio', 'comp', 'Checkbox and radio', 'Checkbox dan radio', ['selection'], ['checkbox', 'radio', 'centang', 'radio card', 'kartu pilihan', 'pilihan', 'choice'], 'inputs'),
  P('switch', 'comp', 'Switch', 'Switch', ['selection'], ['toggle', 'sakelar', 'on off'], 'inputs'),
  P('segmented', 'comp', 'Segmented control', 'Kontrol segmen', ['forms', 'selection'], ['segtoggle', 'toggle group', 'tab pilihan', 'toggle bahasa'], 'inputs'),
  P('tag-input', 'comp', 'Tag input', 'Input tag', ['forms'], ['taginput', 'tags', 'chips input', 'input chip', 'tag input'], 'inputs'),
  P('otp', 'comp', 'OTP input', 'Input OTP', ['forms'], ['otp', 'kode', 'verifikasi', 'verification code', 'pin'], 'inputs'),
  P('number-input', 'comp', 'Number input', 'Input angka', ['forms'], ['stepper angka', 'number stepper', 'plus minus', 'spinner', 'angka', 'jumlah'], 'inputs'),
  P('file-drop', 'comp', 'File drop', 'Unggah file', ['forms'], ['upload', 'unggah', 'file', 'dokumen', 'drag'], 'inputs'),

  P('tabs', 'comp', 'Tabs', 'Tab', ['tabs'], ['tab', 'drawertabs'], 'navigation'),
  P('wizard', 'comp', 'Wizard', 'Wizard', ['nav'], ['stepper', 'steps', 'langkah', 'step form', 'progress', 'form bertahap'], 'navigation'),
  P('anchor-nav', 'comp', 'Anchor navigation', 'Navigasi anchor', ['nav'], ['jump rail', 'daftar isi', 'anchor', 'toc', 'scrollspy', 'table of contents'], 'navigation'),
  P('workspace-tabs', 'comp', 'Workspace tabs', 'Tab halaman', ['nav'], ['page tabs', 'open pages', 'halaman terbuka', 'multi tab', 'tagsview', 'pt'], 'navigation'),
  P('preference-rows', 'comp', 'Setting rows', 'Baris pengaturan', ['nav'], ['prefrow', 'themecards', 'preferences', 'preferensi', 'theme', 'tema', 'toggle', 'setting'], 'navigation'),
  P('sidebar', 'comp', 'Sidebar', 'Sidebar', ['nav'], ['menu', 'navigasi', 'navigation', 'edgetoggle', 'nav'], 'navigation'),
  P('search', 'comp', 'Search', 'Pencarian', ['forms', 'selection'], ['cari', 'search bar', 'global search', 'pencarian sidebar'], 'navigation'),
  P('row-summary', 'comp', 'Row summary', 'Ringkasan baris', ['tables'], ['ringkasan', 'overview', 'panel kanan', 'side panel', 'highlight', 'row click', 'klik baris', 'rsm'], 'data'),
  P('pagination', 'comp', 'Pagination', 'Paginasi', ['tables'], ['paging', 'halaman', 'page size', 'rows per page'], 'navigation'),

  P('card', 'comp', 'Card', 'Card', ['cards'], ['kartu', 'section', 'wocard', 'disclaimers'], 'containers'),
  P('accordion', 'comp', 'Accordion', 'Accordion', ['cards'], ['collapse card', 'card lipat', 'lipat', 'collapse', 'collapsible', 'expand'], 'containers'),
  P('drawer', 'comp', 'Drawer', 'Drawer', ['overlays'], ['panel samping', 'side panel', 'sheet'], 'containers'),
  P('modal', 'comp', 'Modal and dialog', 'Modal dan dialog', ['overlays'], ['dialog', 'konfirmasi', 'confirm', 'popup', 'modal'], 'containers'),
  P('menu', 'comp', 'Menu and popover', 'Menu dan popover', ['overlays'], ['dropdown menu', 'aksi baris', 'row menu', 'popover', 'more'], 'containers'),

  P('table', 'comp', 'Table', 'Tabel', ['tables', 'lists'], ['tabel', 'daftar', 'list', 'grid', 'listtable'], 'data'),
  P('list-rows', 'comp', 'List rows', 'Baris daftar', ['lists'], ['baris', 'row', 'item', 'daftar'], 'data'),
  P('stat', 'comp', 'Stat cards', 'Kartu stat', ['widgets'], ['stat', 'statistik', 'stat card', 'kartu statistik', 'kartu angka', 'angka', 'number card', 'filter', 'ringkasan'], 'data'),
  P('kpi', 'comp', 'KPI cards', 'Kartu KPI', ['widgets'], ['kpi', 'indikator', 'kartu angka', 'angka', 'number card', 'delta', 'ringkasan', 'sparkline'], 'data'),
  P('widgets', 'asm', 'Widgets', 'Widget', ['widgets'], ['grafik', 'chart', 'sparkline', 'ring', 'donut', 'gauge', 'tren', 'trend', 'bar', 'line', 'area']),
  P('highlight-text', 'comp', 'Highlight text', 'Teks sorotan', ['widgets'], ['statistic', 'statistik', 'sorotan', 'angka besar', 'big number', 'nilai', 'value', 'label value', 'highlight'], 'data'),
  P('detail-list', 'comp', 'Detail list', 'Daftar detail', ['cards'], ['label value', 'pasangan', 'detailitem', 'detailrow', 'key value', 'list item', 'item daftar', 'grid', 'rows'], 'data'),
  P('detail-layout', 'asm', 'Detail layout', 'Tata letak detail', ['layouts'], ['detail', 'detailpanel', 'detailsummary', 'panel']),

  P('alert', 'comp', 'Alert', 'Alert', ['alerts', 'feedback'], ['banner', 'peringatan', 'notice', 'changenotice', 'pesan'], 'feedback'),
  P('toast', 'comp', 'Toast', 'Toast', ['overlays'], ['snackbar', 'notifikasi singkat', 'pesan singkat'], 'feedback'),
  P('states', 'comp', 'Empty and error states', 'State kosong dan error', ['feedback'], ['kosong', 'empty', 'error', 'loading', 'memuat', 'skeleton'], 'feedback'),
  P('notifications', 'asm', 'Notifications', 'Notifikasi', ['overlays'], ['lonceng', 'bell', 'notifikasi']),
  P('quick-view', 'asm', 'Quick view cards', 'Kartu quick view', ['alog'], ['quick view', 'profile card', 'kartu profil', 'profilecard', 'hover', 'popover', 'username', 'user name', 'nama pengguna', 'customer name', 'nama customer', 'company', 'perusahaan', 'product name', 'nama produk', 'avatar', 'ringkasan']),
  P('xr-card', 'asm', 'Execution request card', 'Kartu permintaan eksekusi', ['nav'], ['request', 'permintaan', 'eksekusi', 'xr-14', 'kartu langkah', 'execution']),
  P('proposal-card', 'asm', 'Proposal status card', 'Kartu status usulan', ['nav'], ['usulan', 'proposal', 'dt-07', 'status baca-saja']),
  P('item-rows', 'asm', 'Item rows', 'Baris item', ['lists'], ['prio', 'brief', 'jadwal', 'schedule', 'peluang', 'opportunity row', 'baris peluang']),
  P('action-bars', 'asm', 'Action bars', 'Bar aksi', ['overlays'], ['decision bar', 'sticky', 'odbar', 'aside', 'bar bawah']),
  P('result-table', 'asm', 'Result table', 'Tabel hasil', ['sigrules'], ['hasil', 'result', 'view result', 'overview']),

  P('page-header', 'pat', 'Page header', 'Header halaman', ['pagehead'], ['stdhead', 'judul', 'title', 'header', 'breadcrumb', 'remah roti']),
  P('page-layouts', 'pat', 'Page layouts', 'Tata letak halaman', ['layouts', 'overlays'], ['layout', 'home', 'sign in', 'decision bar', 'halaman', 'form page', 'halaman form', 'formshell']),
  P('mobile', 'pat', 'Mobile', 'Mobile', ['mobile'], ['phone', 'ponsel', 'responsive', 'bottom nav', 'off-canvas']),
  P('signal-rules', 'pat', 'Signal rules', 'Signal rule', ['sigrules'], ['rule', 'kondisi', 'condition', 'and or', 'validasi']),
  P('activity-log', 'pat', 'Activity log', 'Log aktivitas', ['alog'], ['log', 'timeline', 'riwayat aktivitas']),
  P('kanban', 'pat', 'Kanban', 'Kanban', ['kanban'], ['board', 'papan', 'lane', 'stage']),
  P('drawer-summary', 'comp', 'Drawer summary', 'Ringkasan drawer', ['overlays'], ['summary', 'ringkasan', 'drawersummary', 'kartu atas', 'header drawer', 'record', 'rekaman'], 'containers'),
  P('plan-card', 'comp', 'Plan card', 'Kartu rencana', ['overlays'], ['plan', 'rencana', 'plancard', 'best match', 'paling cocok', 'bintang', 'stars', 'radio card'], 'inputs'),
  P('recommendation', 'pat', 'Recommendation', 'Rekomendasi', ['overlays'], ['pick', 'rencana', 'plan', 'recommendationpickdrawer']),

  P('content', 'qual', 'Content and language', 'Konten dan bahasa', ['content'], ['bahasa', 'language', 'copy', 'tulisan', 'writing', 'translation']),
  P('scenarios', 'qual', 'Negative scenarios', 'Skenario negatif', ['scenarios'], ['skenario', 'scenario', 'error', 'negatif']),
];

export type DsLang = 'en' | 'id';
/** The kinds of component: the second level of the menu (names in English and Indonesian). */
export const DS_SUBS: Readonly<Record<DsSub, readonly [string, string]>> = { actions: ['Actions', 'Aksi'], labels: ['Labels', 'Label'], inputs: ['Inputs', 'Input'], navigation: ['Navigation', 'Navigasi'], containers: ['Containers', 'Wadah'], data: ['Data display', 'Tampilan data'], feedback: ['Feedback', 'Umpan balik'] };
const GROUP_ORDER: readonly DsGroup[] = ['guide', 'found', 'comp', 'asm', 'pat', 'qual'];
const cmp = (a: string, b: string, lang: DsLang) => a.localeCompare(b, lang, { sensitivity: 'base' });
const nameIn = (p: DsPageDef, lang: DsLang) => (lang === 'id' ? p.idn : p.en);
/** The pages in menu order (rule DS-25, owner decision 2026-11-13): the groups in their fixed order; inside a group the pages A to Z by name; inside Components the kinds A to Z, then the pages of a kind A to Z. Sorted by the name of the language shown. */
export const orderedSubs = (lang: DsLang): DsSub[] => (Object.keys(DS_SUBS) as DsSub[]).sort((a, b) => cmp(DS_SUBS[a][lang === 'id' ? 1 : 0], DS_SUBS[b][lang === 'id' ? 1 : 0], lang));
export function orderedPages(lang: DsLang): DsPageDef[] {
  const subs = orderedSubs(lang);
  return [...RAW].sort((a, b) => GROUP_ORDER.indexOf(a.grp) - GROUP_ORDER.indexOf(b.grp) || (subs.indexOf(a.sub ?? 'actions') - subs.indexOf(b.sub ?? 'actions')) || cmp(nameIn(a, lang), nameIn(b, lang), lang));
}
/** The pages in the order of the English menu (the data order: docs, tests). */
export const DS_PAGES: readonly DsPageDef[] = orderedPages('en');

export const DS_PAGE_IDS: readonly string[] = DS_PAGES.map((p) => p.id);
const BY_ID = new Map(RAW.map((p) => [p.id, p] as const));
export const dsPage = (id: string): DsPageDef | undefined => BY_ID.get(id);

/** The first page of a section that is not split (or the page where a split section starts); used for the old links `#/design/<section id>`. */
const SEC_LANDING: Record<string, string> = {
  start: 'start', changes: 'changes', principles: 'principles', colors: 'colors', type: 'type', space: 'space', grid4: 'grid4', icons: 'icons', motion: 'motion',
  buttons: 'button', badges: 'badge', chips: 'chip', copy: 'copy-button', timeline: 'day-timeline', alerts: 'alert', forms: 'text-field', selection: 'checkbox-radio', tabs: 'tabs', cards: 'card', lists: 'list-rows', alog: 'activity-log',
  sigrules: 'signal-rules', tables: 'table', widgets: 'widgets', kanban: 'kanban', tooltip: 'tooltip', feedback: 'states', overlays: 'drawer', pagehead: 'page-header',
  layouts: 'page-layouts', nav: 'wizard', mobile: 'mobile', content: 'content', scenarios: 'scenarios',
};
/** Resolves the id in `#/design/<id>` to a page: a page id, an old section id (kept as an alias), or the first page for nothing/unknown. */
export function resolveDsPage(id: string): string {
  if (BY_ID.has(id)) return id;
  return SEC_LANDING[id] ?? 'start';
}
export const DS_OLD_SECTIONS: readonly string[] = Object.keys(SEC_LANDING);

/** The description under the title of a page whose section holds several items (so the lead of the section cannot be the lead of the page), and of the pages that had none (DS 2.77, rule DS-24): [English, Indonesian]. */
export const DS_LEADS: Readonly<Record<string, readonly [string, string]>> = {
  stat: ['The cards that show one number as a stat: an icon, a ring or a percent with the number; above a table or a list a stat card is a filter of it. Its looks (the registry STAT_LOOKS) are chosen for each place in My preferences, Stat view, and a look that is added to the registry appears there by itself. A stat card is a component, not a widget: a widget shows data as a chart or a share and is on the page Widgets.', 'Card yang menampilkan satu angka sebagai stat: ikon, ring atau persen dengan angkanya; di atas tabel atau daftar kartu stat menjadi filter-nya. Tampilannya (registry STAT_LOOKS) dipilih untuk setiap tempat di My preferences, Tampilan stat, dan tampilan yang ditambahkan ke registry muncul di sana dengan sendirinya. Kartu stat adalah komponen, bukan widget: widget menampilkan data sebagai grafik atau porsi dan ada di halaman Widget.'],
  kpi: ['The cards that show one number as a KPI: a number with a note, a change or a sparkline. Its looks (the registry KPI_LOOKS) are chosen for each place in My preferences, KPI view, and a look that is added to the registry appears there by itself. A KPI card is a component, not a widget: a widget shows data as a chart or a share and is on the page Widgets.', 'Card yang menampilkan satu angka sebagai KPI: angka dengan catatan, perubahan atau sparkline. Tampilannya (registry KPI_LOOKS) dipilih untuk setiap tempat di My preferences, Tampilan KPI, dan tampilan yang ditambahkan ke registry muncul di sana dengan sendirinya. Kartu KPI adalah komponen, bukan widget: widget menampilkan data sebagai grafik atau porsi dan ada di halaman Widget.'],
  principles: ['The principles behind every decision of the system. Read them before the components: they say why a screen looks and behaves as it does.', 'Prinsip di balik setiap keputusan sistem. Baca sebelum komponen: prinsip menjelaskan mengapa sebuah layar tampil dan berperilaku seperti itu.'],
  'text-field': ['Single-line and multi-line text: Input (with a currency or a unit, shortcuts and a hint), Textarea with a counter, grouped numbers (ID card, tax number, card) and the password with a strength meter. Label above the field, a required marker or "(optional)", helper text below, the error below in red; a field keeps its value after a failed save.', 'Teks satu baris dan banyak baris: Input (dengan mata uang atau satuan, shortcut, dan petunjuk), Textarea dengan penghitung, nomor berkelompok (KTP, NPWP, kartu) dan kata sandi dengan meter kekuatan. Label di atas field, tanda wajib atau "(opsional)", teks bantuan di bawah, error di bawah berwarna merah; field menyimpan nilainya setelah simpan gagal.'],
  select: ['A field to choose one option from a list. The list opens as a popover of rows (40px, 32px when small) with the chosen row in the brand colour and a check, a search field above five options, keys, and the native picker on a touch device. RichSelect gives each option an icon and a description; MultiSelect chooses several. It is the default control of a form field that asks for one value from a list (a category, a type, a status), also with only two to four options (rule FM-17); a segmented control is not.', 'Field untuk memilih satu opsi dari daftar. Daftar terbuka sebagai popover berisi baris (40px, 32px bila kecil) dengan baris terpilih berwarna brand dan centang, kolom cari bila opsi lebih dari lima, keyboard, dan pemilih bawaan di layar sentuh. RichSelect memberi tiap opsi ikon dan deskripsi; MultiSelect memilih beberapa. Select adalah kontrol bawaan untuk field formulir yang meminta satu nilai dari daftar (kategori, tipe, status), juga bila opsinya hanya dua sampai empat (aturan FM-17); segmented control bukan.'],
  'date-field': ['A calendar popover for one date or a date range: in a range the first click starts it and the second ends it. The popover can open to the left or above the field when it needs room; Escape or a click outside closes it and returns focus to the field.', 'Popover kalender untuk satu tanggal atau rentang tanggal: pada rentang, klik pertama memulai dan klik kedua mengakhiri. Popover dapat terbuka ke kiri atau di atas field bila perlu ruang; Escape atau klik di luar menutupnya dan mengembalikan fokus ke field.'],
  phone: ['The phone number field: a flag and country-code button on the left (a searchable list), then the digits only. A leading 0 or a repeated country code is removed and the digits are grouped per 4 while typing.', 'Field nomor telepon: tombol bendera dan kode negara di kiri (daftar yang bisa dicari), lalu hanya digit. Angka 0 di depan atau kode negara yang berulang dihapus dan digit dikelompokkan per 4 saat mengetik.'],
  'checkbox-radio': ['Checkbox for multi-select and for table rows (a soft border, brand when checked), a radio group for one choice among a few, and RadioCard for choosing one template or plan with a description.', 'Checkbox untuk multi-select dan baris tabel (border lembut, brand bila dicentang), grup radio untuk satu pilihan di antara beberapa, dan RadioCard untuk memilih satu template atau rencana beserta deskripsinya.'],
  switch: ['A switch turns one setting on or off at once, without a Save. Use it for a saved setting; use a checkbox to choose among items. Without a visible text (in a table cell) it still needs an accessible label.', 'Switch menyalakan atau mematikan satu pengaturan seketika, tanpa Simpan. Pakai untuk pengaturan yang tersimpan; pakai checkbox untuk memilih di antara item. Tanpa teks yang terlihat (di sel tabel) tetap perlu label yang dapat dibaca pembaca layar.'],
  segmented: ['A pill-shaped toggle for 2 to 4 exclusive options that change how the content below is read, such as Match all / any or the variant of a chart; the thumb slides to the new option. It is a setting, not navigation: use Tabs to move between views. The language toggle and the button group are the same idea. It is not the default control of a form field: a field that picks one value is a Select (FM-17); use a segmented field only when the design of the page asks for it.', 'Toggle berbentuk pil untuk 2 sampai 4 opsi eksklusif yang mengubah cara konten di bawahnya dibaca, seperti Match all / any atau varian grafik; thumb bergeser ke opsi baru. Ini pengaturan, bukan navigasi: pakai Tabs untuk berpindah tampilan. Toggle bahasa dan grup tombol adalah gagasan yang sama. Segmented bukan kontrol bawaan field formulir: field yang memilih satu nilai adalah Select (FM-17); pakai field segmented hanya bila desain halaman memintanya.'],
  'tag-input': ['Tags typed freely (Enter adds one) or chosen from suggestions, such as people from 3 typed characters. Each tag is a Chip with a remove button; the field has a helper line and an error.', 'Tag yang diketik bebas (Enter menambah satu) atau dipilih dari saran, misalnya orang setelah 3 karakter diketik. Tiap tag adalah Chip dengan tombol hapus; field punya baris bantuan dan error.'],
  otp: ['One box per digit for a verification code (4 or 6 digits): digits only, the focus moves on by itself, Backspace goes back, a paste fills every box, and it announces when the code is complete.', 'Satu kotak per digit untuk kode verifikasi (4 atau 6 digit): hanya angka, fokus pindah sendiri, Backspace mundur, tempel mengisi semua kotak, dan memberi tahu saat kode lengkap.'],
  'number-input': ['A control with a minus, the value and a plus for a small whole number with limits and an optional unit, such as the number of follow-ups. Typing and the buttons both work. For long numbers and amounts use Input with a format.', 'Kontrol dengan tombol kurang, nilai, dan tombol tambah untuk bilangan bulat kecil dengan batas dan satuan opsional, seperti jumlah tindak lanjut. Mengetik dan tombol sama-sama bisa. Untuk angka panjang dan nominal pakai Input dengan format.'],
  'file-drop': ['Drag and drop files or choose them, with a check of the size; each file is listed with a remove button. Use it for supporting documents.', 'Seret dan lepas file atau pilih file, dengan pengecekan ukuran; tiap file tampil dengan tombol hapus. Pakai untuk dokumen pendukung.'],
  search: ['SearchBar is the search of a table toolbar: a Select for the field on the left and the search box. GlobalSearch is the field under the logo of the sidebar: the results open in a popover in groups (Pages, Content).', 'SearchBar adalah pencarian di toolbar tabel: Select untuk field di kiri dan kotak cari. GlobalSearch adalah field di bawah logo sidebar: hasil terbuka di popover berkelompok (Halaman, Konten).'],
  wizard: ['A stepper that splits a long form into steps. Pick one variant per product and keep it: chevron, segment, numbered, icon, status, or the vertical read-only column. Each step is a button, the current one has aria-current, finished steps show a check and a step with an error turns red.', 'Stepper yang membagi form panjang menjadi langkah. Pilih satu varian per produk dan pertahankan: chevron, segment, numbered, icon, status, atau kolom vertikal baca-saja. Tiap langkah adalah tombol, langkah saat ini memakai aria-current, langkah selesai menampilkan centang, dan langkah dengan error berwarna merah.'],
  'anchor-nav': ['The sticky numbered rail of a long page: it scrolls to a group of sections and marks the group in view. A second group of icon buttons (tools) can hold side information that supports the form, such as data readiness or tips.', 'Rail bernomor yang menempel di halaman panjang: menggulir ke grup section dan menandai grup yang sedang terlihat. Grup kedua berisi tombol ikon (tools) dapat memuat informasi samping yang mendukung form, seperti kesiapan data atau tips.'],
  pagination: ['The standard pager under every table: the rows-per-page Select (options read 10 /page) with the range shown next to it, and the page buttons: only the two arrows, the first and the last page always shown, an ellipsis between. On a phone the two parts stack and the Select keeps room for its value.', 'Pager standar di bawah setiap tabel: Select baris per halaman (pilihan berbunyi 10 /halaman) dengan rentang yang tampil di sebelahnya, dan tombol halaman: hanya dua panah, halaman pertama dan terakhir selalu tampil, elipsis di antaranya. Di HP kedua bagian bertumpuk dan Select tetap punya ruang untuk nilainya.'],
  accordion: ['A card that folds, for advanced or optional sections so the main task stays in view. The header always shows the title, a one-line summary of the current values and an optional badge; a forced card stays open.', 'Card yang dapat dilipat, untuk bagian lanjutan atau opsional agar tugas utama tetap terlihat. Header selalu menampilkan judul, ringkasan satu baris nilai saat ini, dan badge opsional; card yang dipaksa tetap terbuka.'],
  drawer: ['Drawers hold large interactions and close with Escape or the scrim. Four sizes (sm 400px, md 560px, lg 760px, xl 960px); a drawer opened from another drawer has a Back button; keep a drawer calm (the context in one muted line, the cautions in one group) and open a status drawer with the overall status.', 'Drawer memuat interaksi besar dan menutup dengan Escape atau scrim. Empat ukuran (sm 400px, md 560px, lg 760px, xl 960px); drawer yang dibuka dari drawer lain punya tombol Back; jaga drawer tetap tenang (konteks dalam satu baris redup, peringatan dalam satu grup) dan buka drawer status dengan status keseluruhan.'],
  modal: ['A centred dialog for one short decision or a result message: a card with a soft glow in the tone colour. The templates are info, success, warning, danger and confirm; a third choice (alt) stacks the buttons; Modal opens one over a scrim and Escape closes it.', 'Dialog di tengah layar untuk satu keputusan singkat atau pesan hasil: card dengan pendar lembut berwarna nada. Template-nya info, success, warning, danger, dan confirm; pilihan ketiga (alt) menumpuk tombol; Modal membukanya di atas scrim dan Escape menutupnya.'],
  menu: ['The floating menu: the ⋮ menu of a table row (ActionMenu, shared by every table) and the node menu of the condition builder. It opens as a fixed layer so a card or a scroll area never clips it; arrows move, Escape and a click outside close it and return the focus.', 'Menu mengambang: menu ⋮ di baris tabel (ActionMenu, dipakai semua tabel) dan menu node di condition builder. Menu terbuka sebagai layer tetap sehingga card atau area gulir tidak memotongnya; panah memindahkan, Escape dan klik di luar menutup dan mengembalikan fokus.'],
  'highlight-text': ['A small text and a highlighted text as a pair, for a figure or a value to stress in a header, a summary, a card or a request: left or right aligned, the big text below or above the small one, in three sizes. The look is the one of the content of a widget.', 'Teks kecil dan teks sorotan sebagai pasangan, untuk angka atau nilai yang ingin ditonjolkan di header, ringkasan, kartu atau permintaan: rata kiri atau kanan, teks besar di bawah atau di atas teks kecil, dalam tiga ukuran. Tampilannya seperti isi widget.'],
  'xr-card': ['The card of an execution request: the steps across the top, the product with its order type and amount, the rows of the request (the same as the email) in two columns, the note and the actions in one row. It is built from Card, Wizard, ProductLogo, HighlightText, DetailList, Alert text and Button.', 'Kartu permintaan eksekusi: langkah di atas, produk dengan jenis order dan nominal, baris permintaan (sama dengan email) dalam dua kolom, catatan dan aksi dalam satu baris. Dirakit dari Card, Wizard, ProductLogo, HighlightText, DetailList, teks Alert dan Button.'],
  'proposal-card': ['The status steps of a Signal rule proposal (Draft, Proposed, Active) as the card of the rule shows them: the Wizard of the status type, read-only. The steps are not buttons.', 'Langkah status usulan Signal rule (Draft, Diusulkan, Terbit) seperti yang ditampilkan kartu rule: Wizard bertipe status, baca-saja. Langkahnya bukan tombol.'],
  'row-summary': ['The panel at the right of a list table that opens when a row is clicked. It holds the facts of the row and all the actions of the row, stacked at full width; the table then has no Action column. A person turns it on in My preferences (Row summary); the toolbar is then the compact form (rules RSM-01 to RSM-04).', 'Panel di kanan tabel daftar yang terbuka saat baris diklik. Isinya fakta baris dan semua aksi baris, ditumpuk selebar panel; tabel lalu tanpa kolom Action. Orang menyalakannya di My preferences (Row summary); toolbar lalu berbentuk ringkas (aturan RSM-01 sampai RSM-04).'],
  'item-rows': ['Rows that are built for one kind of record: the opportunity row, the engagement brief row and the schedule item. Each puts an avatar or icon, texts, badges and actions in one row.', 'Baris yang dibuat untuk satu jenis data: baris peluang, baris engagement brief dan item jadwal. Masing-masing menaruh avatar atau ikon, teks, badge dan aksi dalam satu baris.'],
  'action-bars': ['The decision bar: a sticky bottom bar for a pending choice on the current page, and the aside card for a long form. Built from a layer, text and Buttons.', 'Decision bar: bar bawah yang menempel untuk pilihan yang tertunda di halaman, dan kartu aside untuk form panjang. Dirakit dari layer, teks dan Button.'],
  'result-table': ['The result of a Signal rule: the Overview tab with the matched customers and the View result drawer. Built from Table, Badge and Button.', 'Hasil sebuah Signal rule: tab Overview dengan customer yang cocok dan drawer View result. Dirakit dari Table, Badge dan Button.'],
  toast: ['A short confirmation that goes away by itself, for a result that needs no decision. A problem that needs an action is an Alert, not a Toast.', 'Konfirmasi singkat yang hilang sendiri, untuk hasil yang tidak butuh keputusan. Masalah yang butuh tindakan adalah Alert, bukan Toast.'],
  'quick-view': ['The small cards that open when the cursor is on the name or label of a person or a thing: an internal user, a customer or a company (the profile card) and a product (the same card with the logo of its issuer). Each shows only the most important facts and, when the viewer may see it, a link to the detail. They are the name as a trigger (UserName, CustomerName, ProductName) and the card (ProfileCard); the card opens on hover, keyboard focus or tap and closes with Escape.', 'Kartu kecil yang terbuka saat kursor berada di nama atau label seseorang atau sesuatu: user internal, customer, atau company (kartu profil) dan produk (kartu yang sama dengan logo penerbitnya). Masing-masing hanya menampilkan fakta terpenting dan, bila viewer boleh melihatnya, tautan ke detail. Terdiri dari nama sebagai pemicu (UserName, CustomerName, ProductName) dan kartunya (ProfileCard); kartu terbuka saat hover, fokus keyboard, atau ketuk dan menutup dengan Escape.'],
  notifications: ['The bell in the sidebar footer with the number of unread notifications (none at 0, 9+ above 9). It opens a popover with the unread ones, newest first, and a panel with all of them, in categories and in the states ready, empty, loading and error.', 'Lonceng di footer sidebar dengan jumlah notifikasi belum dibaca (tidak tampil di 0, 9+ di atas 9). Lonceng membuka popover berisi yang belum dibaca, terbaru dahulu, dan panel berisi semuanya, per kategori dan dalam state siap, kosong, memuat, dan error.'],
  'detail-list': ['A list of label and value pairs. In a wide card or panel use the grid: the label above the value, the pairs side by side. In a narrow one use the rows: the label on the left, the value on the right, a line under each row. Auto picks by the width of the list itself (480px).', 'Daftar pasangan label dan nilai. Di card atau panel lebar pakai grid: label di atas nilai, pasangan berdampingan. Di yang sempit pakai rows: label di kiri, nilai di kanan, garis di bawah tiap baris. Auto memilih dari lebar daftar itu sendiri (480px).'],
  'detail-layout': ['The layout of a detail page: an entity panel on the left that scrolls with the page and the content in the centre. `side` puts the narrow column on the right; `third` adds a card on the right, as in Customer 360.', 'Tata letak halaman detail: panel entitas di kiri yang ikut menggulir dan konten di tengah. `side` menaruh kolom sempit di kanan; `third` menambah card di kanan, seperti di Customer 360.'],
  avatar: ['Avatar shows a user of the bank as a picture and a customer as initials in a coloured circle. IconTile is the small tinted square with an icon at the start of a row; ProductLogo and Logo show an issuer or the brand.', 'Avatar menampilkan pengguna bank sebagai gambar dan nasabah sebagai inisial di lingkaran berwarna. IconTile adalah kotak kecil berwarna dengan ikon di awal baris; ProductLogo dan Logo menampilkan penerbit atau merek.'],
  'drawer-summary': ['The summary of the record a drawer is about, at the top: the icon tile, three lines that get softer (the name, what it is, the code and the details) and one badge. It is used by Activity Outcome, Reschedule activity, Dismiss opportunities, Take Action and Select a recommendation.', 'Ringkasan rekaman yang dibahas drawer, di bagian atas: tile ikon, tiga baris yang makin lembut (nama, apa itu, kode dan rincian) dan satu badge. Dipakai Activity Outcome, Reschedule activity, Dismiss opportunities, Take Action dan Select a recommendation.'],
  'preference-rows': ['A setting as a row: the text at the left and the control at the right, or a chevron when the row opens another screen; the theme is chosen with cards.', 'Pengaturan sebagai satu baris: teks di kiri dan kontrol di kanan, atau panah bila baris membuka layar lain; tema dipilih lewat kartu.'],
  'workspace-tabs': ['The bar of the pages a person keeps open, at the top of the main column: each page is a link with a close button, Home stays, and a menu closes this page, the others or all of them.', 'Bar halaman yang tetap dibuka, di bagian atas kolom utama: tiap halaman adalah tautan dengan tombol tutup, Beranda tetap ada, dan menunya menutup halaman ini, yang lain atau semuanya.'],
  'plan-card': ['A recommendation plan to choose, as a radio card: a header strip with the label (Best match, Alternative n) and the stars, then the title, the amount and score, a thin score meter and the tags. The chosen card has a 2px brand border and a check.', 'Rencana rekomendasi yang dipilih, berupa kartu radio: strip header berisi label (Paling cocok, Alternatif n) dan bintang, lalu judul, nominal dan skor, meter skor tipis dan tag. Kartu terpilih berborder brand 2px dengan centang.'],
  recommendation: ['The first step of Take Action when an opportunity has no selected recommendation: option cards with the rate of each plan and a Continue button. It is a pattern of the product, built from Drawer and RadioCard.', 'Langkah pertama Take Action bila peluang belum punya rekomendasi terpilih: kartu opsi dengan rate tiap rencana dan tombol Continue. Ini pola produk, dibangun dari Drawer dan RadioCard.'],
};

/** How a section that holds several items is divided. `rest`: the page of everything before the first marker and of what no rule claims.
 *  `rules`: [token, page]; a demo whose label (and an API row whose first cell) holds the token as a whole word goes to the page. */
export interface DsRoute { rest: string; rules?: readonly (readonly [string, string])[] }
export const DS_ROUTE: Readonly<Record<string, DsRoute>> = {
  forms: { rest: 'text-field', rules: [['Select', 'select'], ['RichSelect', 'select'], ['MultiSelect', 'select'], ['SegmentedControl', 'segmented'], ['SearchBar', 'search'], ['PhoneInput', 'phone'], ['DateField', 'date-field'], ['TagInput', 'tag-input'], ['OtpInput', 'otp'], ['NumberInput', 'number-input'], ['FileUpload', 'file-drop']] },
  selection: { rest: 'checkbox-radio', rules: [['.chk checkbox', 'checkbox-radio'], ['RadioGroup', 'checkbox-radio'], ['RadioCard', 'checkbox-radio'], ['.seg Button', 'button'], ['Switch', 'switch'], ['.lgt', 'segmented'], ['SegmentedControl', 'segmented'], ['GlobalSearch', 'search']] },
  badges: { rest: 'badge', rules: [['Chip', 'chip']] },
  cards: { rest: 'card', rules: [['DetailList', 'detail-list'], ['DetailItem', 'detail-list']] },
  lists: { rest: 'list-rows', rules: [['ProductLogo', 'avatar'], ['Avatar variant', 'avatar'], ['.tcl', 'table'], ['PrioRow', 'item-rows'], ['BriefRow', 'item-rows'], ['.si2', 'item-rows']] },
  sigrules: { rest: 'signal-rules', rules: [['Table Button', 'result-table']] },
  tables: { rest: 'table', rules: [['RowSummaryPanel', 'row-summary'], ['RowSummaryLayout', 'row-summary']] },
  alog: { rest: 'activity-log' },   // the Activity log, then (marker `quick-view`) the cards that open on a name: profile card, user, customer, company and product names
  widgets: { rest: 'widgets', rules: [['HighlightText', 'highlight-text'], ['KPI', 'kpi'], ['KpiCompact', 'kpi'], ['KpiTrend', 'kpi'], ['StatCards', 'stat'], ['StatIcon', 'stat'], ['StatRing', 'stat'], ['StatSolid', 'stat'], ['StatSoft', 'stat']] },
  feedback: { rest: 'states', rules: [['AlertAction', 'alert']] },
  overlays: { rest: 'drawer', rules: [['Toast', 'toast'], ['ActionMenu', 'menu'], ['NotificationBell', 'notifications'], ['NotificationItem', 'notifications'], ['NotificationPopover', 'notifications'], ['NotificationPanel', 'notifications'], ['DialogCard', 'modal'], ['Modal', 'modal'], ['RecommendationPickDrawer', 'recommendation'], ['DrawerSummary', 'drawer-summary'], ['PlanCard', 'plan-card'], ['.odbar', 'action-bars']] },
  layouts: { rest: 'page-layouts', rules: [['DetailLayout', 'detail-layout'], ['DetailSummary', 'detail-layout'], ['DetailPanel', 'detail-layout']] },
  nav: { rest: 'sidebar', rules: [['AnchorNav', 'anchor-nav'], ['Wizard', 'wizard'], ['Card flush', 'xr-card'], ['variant=status readOnly', 'proposal-card'], ['.nav', 'sidebar'], ['SidebarToggle', 'sidebar'], ['WorkspaceTabs', 'workspace-tabs'], ['PrefRow', 'preference-rows'], ['ThemeCards', 'preference-rows']] },
};

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasToken = (text: string, tok: string): boolean => new RegExp(`(?<![A-Za-z0-9])${esc(tok)}(?![A-Za-z0-9])`).test(text);

/** The page of an example: the longest token of the section found in its label, else `null` (it follows the marker before it). */
export function routeDemo(sec: string, label: string): string | null {
  const r = DS_ROUTE[sec]; if (!r?.rules) return null;
  const tail = label.includes(' · ') ? label.slice(label.lastIndexOf(' · ') + 3) : label;
  let best: readonly [string, string] | null = null;
  for (const x of r.rules) if (hasToken(tail, x[0]) && (!best || x[0].length > best[0].length)) best = x;
  return best ? best[1] : null;
}
/** The pages an API row belongs to: every page whose token the first cell holds; empty = the row follows the marker before it. */
export function routeRow(sec: string, cell: string): string[] {
  const r = DS_ROUTE[sec]; if (!r?.rules) return [];
  const out: string[] = [];
  for (const x of r.rules) if (hasToken(cell, x[0]) && !out.includes(x[1])) out.push(x[1]);
  return out;
}
/** Is the section split over several pages? */
export const isSplit = (sec: string): boolean => sec in DS_ROUTE;

// ---- search by name (owner decision 2026-11-12): the name, then the aliases, in both languages ----
export interface DsPageHit { page: DsPageDef; via: 'name' | 'alias'; alias?: string }
const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim();
export function searchPages(q: string, pages: readonly DsPageDef[] = DS_PAGES): DsPageHit[] {
  const n = norm(q); if (!n) return [];
  const out: { h: DsPageHit; s: number }[] = [];
  for (const p of pages) {
    const names = [norm(p.en), norm(p.idn)];
    let s = -1; let alias: string | undefined;
    for (const nm of names) { if (nm === n) s = Math.max(s, 100); else if (nm.startsWith(n)) s = Math.max(s, 80); else if (nm.split(' ').some((w) => w.startsWith(n))) s = Math.max(s, 60); else if (nm.includes(n)) s = Math.max(s, 40); }
    if (s < 0) for (const a of p.alias) { const na = norm(a); if (na === n) { s = 30; alias = a; break; } if (na.startsWith(n) || na.split(' ').some((w) => w.startsWith(n))) { s = Math.max(s, 20); alias = a; } else if (na.includes(n)) { s = Math.max(s, 10); alias = a; } }
    if (s >= 0) out.push({ h: { page: p, via: alias ? 'alias' : 'name', alias }, s });
  }
  return out.sort((a, b) => b.s - a.s).map((x) => x.h);
}
