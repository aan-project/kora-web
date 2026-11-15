// datatables.net has no stable default-export typing across 2.x builds; the adapter treats it as opaque (see dtLib.ts).
declare module 'datatables.net' { const DataTable: unknown; export default DataTable }
