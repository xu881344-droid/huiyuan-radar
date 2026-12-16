import type { Cycle, Plan } from './types';

export function cycleMonths(cycle: Cycle): number {
  if (cycle === 'year') return 12;
  if (cycle === 'quarter') return 3;
  return 1;
}

export function cycleUnit(cycle: Cycle): string {
  if (cycle === 'year') return '年';
  if (cycle === 'quarter') return '季';
  return '月';
}

export function formatNumber(value: number, maxDecimals = 1): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('zh-CN', {
    maximumFractionDigits: maxDecimals,
    minimumFractionDigits: 0,
  }).format(value);
}

export function money(value: number, maxDecimals = 1): string {
  return `¥${formatNumber(value, maxDecimals)}`;
}

/** 整数金额（年化合计等大数展示用） */
export function moneyWhole(value: number): string {
  if (!Number.isFinite(value)) return '¥—';
  return `¥${new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }).format(Math.round(value))}`;
}

export function planMonthly(plan: Pick<Plan, 'price' | 'cycle'>): number {
  return plan.price / cycleMonths(plan.cycle);
}

export function moneyPerMonth(plan: Pick<Plan, 'price' | 'cycle'>): string {
  return money(planMonthly(plan));
}

export function planPriceText(plan: Pick<Plan, 'price' | 'cycle'>): string {
  return `${money(plan.price)}/${cycleUnit(plan.cycle)}`;
}

export function annualizedPlan(plan: Pick<Plan, 'price' | 'cycle'>): number {
  return planMonthly(plan) * 12;
}

export function percentText(value: number): string {
  if (!Number.isFinite(value)) return '—';
  return `${Math.round(value)}%`;
}

export function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatMonthDay(value?: string | null): string {
  const d = parseDate(value);
  if (!d) return '—';
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function formatMonthDayTime(value?: string | null): string {
  const d = parseDate(value);
  if (!d) return '—';
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${d.getMonth() + 1}月${d.getDate()}日 ${hh}:${mm}`;
}

export function formatDateShort(value?: string | null): string {
  const d = parseDate(value);
  if (!d) return '';
  return `${d.getFullYear()}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getDate()).padStart(2, '0')}`;
}

export function formatDateCN(value?: string | null): string {
  const d = parseDate(value);
  if (!d) return '—';
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

export function todayISO(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function nowISO(): string {
  return new Date().toISOString();
}

export function formatFollowedDate(value?: string | null): string {
  const d = parseDate(value);
  if (!d) return '';
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}
