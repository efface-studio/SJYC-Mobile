import { DEMO_ACCOUNTS } from '@/api/mock/seed';

export { DEMO_PASSWORD } from '@/api/mock/seed';

export const USER_DEMOS = DEMO_ACCOUNTS.filter(
  (account) => account.email === 'member@demo.test' || account.email === 'leader@demo.test',
);

export const DEMO_OPTIONS: { value: string; label: string }[] = DEMO_ACCOUNTS.filter((account) =>
  ['leader@demo.test', 'staff@demo.test', 'admin@demo.test', 'developer@demo.test'].includes(account.email),
).map(({ email, label }) => ({ value: email, label }));
