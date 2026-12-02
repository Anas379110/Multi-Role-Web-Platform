type T = (key: string, values?: Record<string, string>) => string;

const STATUS_KEYS: Record<string, string> = {
  Pending: 'statusPending',
  Approved: 'statusApproved',
  Rejected: 'statusRejected',
  Active: 'statusActive',
  OnHold: 'statusOnHold',
  Completed: 'statusCompleted',
  Todo: 'statusTodo',
  InProgress: 'statusInProgress',
  Done: 'statusDone',
};

const PRODUCT_KEYS: Record<string, string> = {
  'Monthly operations support': 'productMonthly',
  'Process automation setup': 'productAutomation',
  'Operations audit': 'productAudit',
};

export function statusLabel(status: string, t: T): string {
  const key = STATUS_KEYS[status];
  return key ? t(key) : status;
}

const PRODUCT_DESC_KEYS: Record<string, string> = {
  'Ongoing support retainer for one department, billed monthly.': 'productDescMonthly',
  'Configuration of one automated approval or notification flow.': 'productDescAutomation',
  'A structured review of one business workflow with a written findings report.': 'productDescAudit',
};

export function productDescLabel(description: string, t: T): string {
  const key = PRODUCT_DESC_KEYS[description];
  return key ? t(key) : description;
}

export function productLabel(name: string, t: T): string {
  const key = PRODUCT_KEYS[name];
  return key ? t(key) : name;
}

// Notification bodies are stored in English by the API; map the known
// patterns to localized strings at render time. Call with a root translator
// (useTranslations()) so both dashboard and work namespaces are reachable.
export function notificationLabel(message: string, t: T, locale: string): string {
  if (locale === 'en') return message;
  if (message === 'New comment on a request.') return t('dashboard.notifComment');
  let m = message.match(/^Your request for (.+) was (approved|rejected)\.$/);
  if (m) {
    const pk = PRODUCT_KEYS[m[1]];
    const product = pk ? t(`work.${pk}`) : m[1];
    return t(m[2] === 'approved' ? 'dashboard.notifApproved' : 'dashboard.notifRejected', {product});
  }
  m = message.match(/^You were assigned to project (.+)\.$/);
  if (m) return t('dashboard.notifAssigned', {project: m[1]});
  m = message.match(/^New task in (.+): (.+)\.$/);
  if (m) return t('dashboard.notifTask', {project: m[1], title: m[2]});
  return message;
}
