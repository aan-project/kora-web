// The state of a table of the kit (search, filters, columns, selection, page, order). Moved out of the Marketing module when Marketing was removed (2026-11-20).
export interface KitState { sf: string; q: string; field: string; f: Record<string, string>; cols: Record<string, boolean>; sel: ReadonlySet<string>; page: number; rpp: number; order: readonly [string, 'asc' | 'desc'] }
export const kitFc = (O: KitState): number => Object.values(O.f).filter(Boolean).length;
