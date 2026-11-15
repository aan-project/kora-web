// Shared by the add / edit form pages of Data & Integration (rule DK-01): the pages above a form in its breadcrumb, the address it goes back to, and the way out of an address that names nothing.
import { useEffect } from 'react';
import { goBack } from '../../app/routing/navHistory';
import type { IntPage } from '../../domain/integration/pages.ts';

export const intParents = (t: (k: string) => string, page: IntPage): readonly (readonly [string, string])[] => [['#/integration/sources', t('nav.integration')], ['#/integration/' + page, t('nav.int.' + page)]];
export const intHref = (page: IntPage): string => '#/integration/' + page;
/** An address of a form that names nothing that exists (a source, a category or a mapping that is not there): back to its page. */
export function LeaveForm({ page }: { page: IntPage }) { useEffect(() => { goBack(intHref(page)); }, []); return null; }   // eslint-disable-line react-hooks/exhaustive-deps -- once
