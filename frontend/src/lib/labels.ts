type T = (key: string) => string;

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

export function productLabel(name: string, t: T): string {
  const key = PRODUCT_KEYS[name];
  return key ? t(key) : name;
}
