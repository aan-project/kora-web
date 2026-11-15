// Activity-log vocabulary (prototype LGCAT / LG_CATS / LG_OWN / LG_TEAM / LG_OBJ): category -> [icon, intent] and which categories each audience may see.
export const LGCAT: Readonly<Record<string, readonly [string, string]>> = {
  auth: ['login', 'neutral'], biz: ['task_alt', 'brand'], chg: ['edit_note', 'purple'], cfg: ['tune', 'purple'], read: ['visibility', 'info'],
  logv: ['manage_search', 'info'], exp: ['file_download', 'warning'], deny: ['block', 'danger'], sys: ['auto_awesome', 'neutral'],
};
export const LG_CATS: readonly string[] = Object.keys(LGCAT);
export const LG_OWN: readonly string[] = ['auth', 'biz', 'chg', 'exp'];
export const LG_TEAM: readonly string[] = ['biz', 'chg', 'exp'];
/** Categories that make up a record's own history (opportunity / customer "History" tab). */
export const LG_OBJ: readonly string[] = ['biz', 'chg', 'sys'];
export const LG_IP = '10.20.•••.14';

export interface LogObj { t: string; id: string }
export interface LogEntry {
  id: string; ts: string; u: string; r: string; cat: string; a: string; o: LogObj | null; m: Record<string, unknown> | null; d: [string, string, string][] | null;
  ok: boolean | null; scr: string; dev: string; ip: string; seed?: boolean;
}
