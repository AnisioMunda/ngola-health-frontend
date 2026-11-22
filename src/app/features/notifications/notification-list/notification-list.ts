import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';

import { toApiError } from '../../../core/http/api-error';
import { Page } from '../../../core/http/page';
import { TablePager } from '../../../shared/ui/table-pager/table-pager';
import {
  AppNotification,
  PRIORITY_LABELS,
  TYPE_META,
  dayLabel,
  priorityBadge,
  safeLink,
  timeAgo,
} from '../data/notification.model';
import { NotificationService } from '../data/notification.service';
import { NotificationIcon } from '../notification-icon';

/** Todas as notificações do utilizador, por dia, com separadores Todas / Por ler e paginação. */
@Component({
  selector: 'app-notification-list',
  imports: [DatePipe, NotificationIcon, TablePager],
  templateUrl: './notification-list.html',
  styleUrl: './notification-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NotificationList implements OnInit {
  protected readonly notifications = inject(NotificationService);
  private readonly router = inject(Router);

  protected readonly priorities = PRIORITY_LABELS;
  protected readonly badge = priorityBadge;
  protected readonly result = signal<Page<AppNotification> | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly busy = signal(false);
  protected readonly loading = signal(false);
  protected readonly types = TYPE_META;
  protected readonly timeAgo = timeAgo;
  protected unreadOnly = false;
  private pageSize = 20;

  /** Notificações da página agrupadas por dia ("Hoje", "Ontem", data). */
  protected readonly groups = computed(() => {
    const groups: { label: string; items: AppNotification[] }[] = [];
    for (const n of this.result()?.content ?? []) {
      const label = dayLabel(n.createdAt);
      const last = groups.at(-1);
      if (last?.label === label) last.items.push(n);
      else groups.push({ label, items: [n] });
    }
    return groups;
  });

  ngOnInit(): void {
    this.load(0);
  }

  protected setFilter(unreadOnly: boolean): void {
    if (this.unreadOnly === unreadOnly) return;
    this.unreadOnly = unreadOnly;
    this.load(0);
  }

  protected setPageSize(size: number): void {
    this.pageSize = size;
    this.load(0);
  }

  protected load(page: number): void {
    this.error.set(null);
    this.loading.set(true);
    this.notifications.list({ unreadOnly: this.unreadOnly, page, size: this.pageSize }).subscribe({
      next: (p) => {
        this.loading.set(false);
        this.result.set(p);
        this.notifications.refreshCount().subscribe({ error: () => undefined });
      },
      error: (err: unknown) => {
        this.loading.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }

  protected link(n: AppNotification): string | null {
    return safeLink(n.link);
  }

  protected open(n: AppNotification): void {
    const link = safeLink(n.link);
    if (!link) return;
    if (n.readAt) {
      void this.router.navigateByUrl(link);
      return;
    }
    this.notifications.markRead(n).subscribe({
      next: () => void this.router.navigateByUrl(link),
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }

  protected markRead(n: AppNotification): void {
    this.busy.set(true);
    this.notifications.markRead(n).subscribe({
      next: (updated) => {
        this.busy.set(false);
        this.replace(updated);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }

  protected markAllRead(): void {
    this.busy.set(true);
    this.notifications.markAllRead().subscribe({
      next: () => {
        this.busy.set(false);
        this.load(0);
      },
      error: (err: unknown) => {
        this.busy.set(false);
        this.error.set(toApiError(err).message);
      },
    });
  }

  private replace(updated: AppNotification): void {
    const page = this.result();
    if (!page) return;
    this.result.set({
      ...page,
      content: this.unreadOnly
        ? page.content.filter((n) => n.id !== updated.id)
        : page.content.map((n) => (n.id === updated.id ? updated : n)),
    });
  }
}
