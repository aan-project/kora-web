// One colour map per concept (prototype STS, ASTS, OUT_I, SEGI, PRI, CONF_I, ROLE_I, BSI). Badges read their intent from here, never from a literal.
export const PRI: Record<string, string> = { high: 'danger', medium: 'warning', low: 'neutral' };
export const STS: Record<string, readonly [string, string]> = { new: ['info', 'soft'], assigned: ['cyan', 'soft'], in_progress: ['purple', 'soft'], completed: ['success', 'soft'], dismissed: ['neutral', 'soft'], expired: ['danger', 'soft'] };
export const ASTS: Record<string, readonly [string, string]> = { open: ['info', 'soft'], followup: ['warning', 'soft'], done: ['success', 'soft'], overdue: ['danger', 'soft'] };
export const OUT_I: Record<string, string> = { converted: 'success', agreed: 'brand', interested: 'info', need_info: 'info', follow_up: 'warning', no_response: 'neutral', not_interested: 'neutral' };
export const CST: Record<string, string> = { active: 'success', inactive: 'neutral' };
export const SEGI: Record<string, string> = { Priority: 'brand', Affluent: 'cyan', Mass: 'neutral' };
export const CONF_I: Record<string, string> = { high: 'success', medium: 'warning', low: 'danger', hyp: 'purple', data: 'neutral' };
export const ROLE_I: Record<string, string> = { rm: 'brand', sup: 'info', mkt: 'cyan', adm: 'purple', mgt: 'neutral' };
export const BSI: Record<string, string> = { draft: 'neutral', submitted: 'info', accepted: 'success', rejected: 'danger', completed: 'success', cancelled: 'neutral' };
/** Home: opportunity type -> [icon, intent] (prototype TYI), channel -> icon (CHI), status -> icon (STI_IC), brief channel -> icon (BCHI). */
export const TYI: Record<string, readonly [string, string]> = { investment: ['savings', 'info'], inactivity: ['hourglass_empty', 'warning'], maturity: ['event_repeat', 'purple'], retention: ['trending_down', 'danger'], campaign: ['campaign', 'cyan'] };
export const CHI: Record<string, string> = { phone: 'call', whatsapp: 'chat', email: 'mail_outline', meeting: 'groups' };
export const STI_IC: Record<string, string> = { new: 'local_fire_department', assigned: 'assignment_ind', in_progress: 'autorenew', completed: 'task_alt', dismissed: 'block', expired: 'event_busy' };
export const BCHI: Record<string, string> = { email: 'mail_outline', whatsapp: 'chat', callcenter: 'support_agent', branch: 'storefront', other: 'hub' };
