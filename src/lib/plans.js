/** Subscription status → pill colour and words. Shared with the platform console. */
export const SUB_STATUS = {
  trial: ['cyan', 'Trial'],
  active: ['lime', 'Active'],
  grace: ['amber', 'Grace period'],
  cancelled: ['amber', 'Cancelled'],
  expired: ['red', 'Expired'],
  suspended: ['red', 'Suspended'],
  none: ['red', 'No plan'],
}

export const money = (n, currency = 'INR') =>
  n == null ? '—' : new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n)

export const period = (months) => (months === 1 ? 'month' : months === 12 ? 'year' : `${months} months`)

/** "50" or "Unlimited"; storage in GB. */
export const limitText = (v, key) => (v == null ? 'Unlimited' : key === 'storageGb' ? `${v} GB` : String(v))


/** Words for subscription history and audit entries. */
export const EVENT_LABEL = {
  started: 'Started',
  trial_started: 'Trial started',
  upgraded: 'Upgraded',
  downgraded: 'Downgraded',
  plan_changed: 'Plan changed',
  renewed: 'Renewed',
  suspended: 'Suspended',
  reactivated: 'Reactivated',
  cancelled: 'Cancelled',
  resumed: 'Cancellation undone',
}
