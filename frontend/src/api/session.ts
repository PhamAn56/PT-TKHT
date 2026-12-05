/** Tài khoản demo đang chọn (TECH-05). Lưu localStorage theo từng thiết bị. */
import type { Role } from '../domain/contract';
import { DEMO_ACCOUNTS } from '../mock/seed';

export type DemoAccount = (typeof DEMO_ACCOUNTS)[number];
const KEY = 'qbh.demoAccount';
let memory: DemoAccount | null = null;

export function getCurrentAccount(): DemoAccount | null {
  if (memory) return memory;
  try {
    const id = globalThis.localStorage?.getItem(KEY);
    memory = DEMO_ACCOUNTS.find((a) => a.id === id) ?? null;
  } catch {
    /* localStorage có thể bị chặn */
  }
  return memory;
}

export function setCurrentAccount(id: DemoAccount['id'] | null) {
  memory = DEMO_ACCOUNTS.find((a) => a.id === id) ?? null;
  try {
    if (memory) globalThis.localStorage?.setItem(KEY, memory.id);
    else globalThis.localStorage?.removeItem(KEY);
  } catch {
    /* bỏ qua */
  }
}

/** Mặc định theo route: /admin → MANAGER, còn lại WAITER */
export function getCurrentRole(): Role {
  const acc = getCurrentAccount();
  if (acc) return acc.role;
  const path = globalThis.location?.pathname ?? '';
  return path.startsWith('/admin') ? 'MANAGER' : 'WAITER';
}

export { DEMO_ACCOUNTS };
