export type NotificationType =
  'LAB_RESULTS_READY' | 'LAB_ABNORMAL_RESULT' | 'LAB_RESULT_AMENDED' | 'STOCK_ALERTS' | 'SYSTEM';

export type NotificationPriority = 'LOW' | 'NORMAL' | 'HIGH' | 'CRITICAL';

export interface AppNotification {
  id: string;
  type: NotificationType;
  priority: NotificationPriority;
  title: string;
  message: string;
  /** Rota interna do frontend (começa por "/"). */
  link: string | null;
  referenceType: string | null;
  referenceId: string | null;
  createdAt: string;
  readAt: string | null;
}

export interface UnreadCount {
  count: number;
}

export const PRIORITY_LABELS: Record<NotificationPriority, string> = {
  LOW: 'Baixa',
  NORMAL: 'Normal',
  HIGH: 'Alta',
  CRITICAL: 'Crítica',
};

/** Classe do distintivo de prioridade (só as que merecem destaque). */
export function priorityBadge(p: NotificationPriority): string | null {
  return p === 'CRITICAL' ? 'badge-danger' : p === 'HIGH' ? 'badge-warning' : null;
}

/** Só segue rotas internas: nunca URLs externos nem "//host". */
export function safeLink(link: string | null): string | null {
  return link && link.startsWith('/') && !link.startsWith('//') ? link : null;
}

export type NotificationTone = 'teal' | 'rose' | 'amber' | 'blue' | 'slate';

/** Nome, ícone (caminho SVG em 24×24) e cor de cada tipo de notificação. */
export const TYPE_META: Record<
  NotificationType,
  { label: string; icon: string; tone: NotificationTone }
> = {
  LAB_RESULTS_READY: {
    label: 'Laboratório',
    icon: 'M9 3h6M10 3v6l-5 9a2 2 0 0 0 1.8 3h10.4a2 2 0 0 0 1.8-3l-5-9V3M7.5 14h9',
    tone: 'teal',
  },
  LAB_ABNORMAL_RESULT: {
    label: 'Resultado anormal',
    icon: 'M12 3 2.5 20h19L12 3ZM12 10v4M12 17h.01',
    tone: 'rose',
  },
  LAB_RESULT_AMENDED: {
    label: 'Resultado corrigido',
    icon: 'M14.5 4.5a2.1 2.1 0 0 1 3 3L8 17l-4 1 1-4 9.5-9.5ZM13 6l3 3',
    tone: 'amber',
  },
  STOCK_ALERTS: {
    label: 'Stock',
    icon: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5v-9ZM3 7.5l9 4.5 9-4.5M12 12v9',
    tone: 'blue',
  },
  SYSTEM: {
    label: 'Sistema',
    icon: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z',
    tone: 'slate',
  },
};

/** "agora", "há 5 min", "há 3 h", "ontem", "há 4 dias" ou a data, para quem lê de relance. */
export function timeAgo(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return 'agora';
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const days = calendarDaysBetween(then, now);
  if (days === 0) return `há ${hours} h`;
  if (days === 1) return 'ontem';
  if (days < 7) return `há ${days} dias`;
  return then.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

/** Cabeçalho do grupo de um dia: "Hoje", "Ontem" ou a data por extenso. */
export function dayLabel(iso: string, now: Date = new Date()): string {
  const day = new Date(iso);
  const days = calendarDaysBetween(day, now);
  if (days === 0) return 'Hoje';
  if (days === 1) return 'Ontem';
  const text = day.toLocaleDateString('pt-PT', { weekday: 'long', day: 'numeric', month: 'long' });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function calendarDaysBetween(a: Date, b: Date): number {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.round((start(b) - start(a)) / 86_400_000);
}
