import type { Reminder } from '../core/schedule';
export type Permission = 'granted' | 'ask' | 'denied';
export const getPermission = async (): Promise<Permission> => 'granted';
export const askPermission = getPermission;
export async function syncReminders(_: Reminder[], __: string | null) {}
export async function clearReminders() {}
