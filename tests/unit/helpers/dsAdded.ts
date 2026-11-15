// The Design page gained sections after the migration (DS_ADDED); the prototype golden does not have them. This removes their contents-list entries before comparing.
import { DS_ADDED } from '../../../src/features/design/DesignPage';

export function withoutAdded(el: Element): string {
  const c = el.cloneNode(true) as Element;
  DS_ADDED.forEach((id) => c.querySelectorAll(`[data-id="${id}"]`).forEach((n) => n.remove()));
  return c.outerHTML;
}
