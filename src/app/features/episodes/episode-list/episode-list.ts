import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Subscription } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import { Page } from '../../../core/http/page';
import { TablePager } from '../../../shared/ui/table-pager/table-pager';
import { initialsOf } from '../../../shared/search-picker/search-picker';
import { dayStartIso } from '../../audit/data/audit-format';
import {
  EpisodeStatus,
  EpisodeSummary,
  EpisodeType,
  STATUS_LABELS,
  TYPE_LABELS,
  TYPE_META,
} from '../data/episode.model';
import { EpisodeService } from '../data/episode.service';

export type StatusView = 'open' | 'COMPLETED' | 'CANCELLED' | 'all';

const VIEW_STATUSES: Record<StatusView, EpisodeStatus[] | undefined> = {
  open: ['SCHEDULED', 'IN_PROGRESS'],
  COMPLETED: ['COMPLETED'],
  CANCELLED: ['CANCELLED'],
  all: undefined,
};

/** Lista de trabalho: episódios abertos por ordem de hora; histórico do mais recente. */
@Component({
  selector: 'app-episode-list',
  imports: [FormsModule, RouterLink, DatePipe, TablePager],
  templateUrl: './episode-list.html',
  styleUrl: './episode-list.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EpisodeList implements OnInit {
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);
  private request?: Subscription;

  private readonly router = inject(Router);

  protected readonly typeLabels = TYPE_LABELS;
  protected readonly typeMeta = TYPE_META;
  protected readonly typeOptions = Object.entries(TYPE_LABELS) as [EpisodeType, string][];
  protected readonly views: { value: StatusView; label: string }[] = [
    { value: 'open', label: 'Abertos' },
    { value: 'COMPLETED', label: 'Concluídos' },
    { value: 'CANCELLED', label: 'Cancelados' },
    { value: 'all', label: 'Todos' },
  ];
  protected readonly today = localToday();
  protected readonly statusLabels = STATUS_LABELS;
  protected readonly isDoctor = computed(() => this.auth.hasAnyRole(['DOCTOR']));
  protected readonly canSchedule = computed(() => this.auth.hasAnyRole(ACCESS.episodesSchedule));
  protected readonly result = signal<Page<EpisodeSummary> | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  protected view: StatusView = 'open';
  protected onlyMine = false;
  protected day = '';
  protected type: EpisodeType | '' = '';
  private page = 0;
  private pageSize = 20;

  ngOnInit(): void {
    this.onlyMine = this.isDoctor();
    this.load();
  }

  protected applyFilters(): void {
    this.page = 0;
    this.load();
  }

  protected setView(view: StatusView): void {
    if (this.view === view) return;
    this.view = view;
    this.applyFilters();
  }

  protected setDay(day: string): void {
    this.day = day;
    this.applyFilters();
  }

  protected setPageSize(size: number): void {
    this.pageSize = size;
    this.applyFilters();
  }

  protected initials(name: string | null): string {
    return initialsOf(name ?? '?');
  }

  protected isToday(iso: string): boolean {
    return localDay(new Date(iso)) === this.today;
  }

  /** A linha inteira abre o episódio (excepto cliques em ligações e botões). */
  protected openRow(e: EpisodeSummary, event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    void this.router.navigate(['/episodes', e.id]);
  }

  protected goToPage(page: number): void {
    this.page = page;
    this.load();
  }

  protected load(): void {
    this.request?.unsubscribe();
    this.loading.set(true);
    this.error.set(null);
    this.request = this.episodes
      .search({
        status: VIEW_STATUSES[this.view],
        doctorId: this.onlyMine ? this.auth.user()?.id : undefined,
        type: this.type || undefined,
        from: this.day ? dayStartIso(this.day) : undefined,
        to: this.day ? dayStartIso(this.day, true) : undefined,
        order: this.view === 'open' ? 'asc' : 'desc',
        page: this.page,
        size: this.pageSize,
      })
      .subscribe({
        next: (page) => {
          this.result.set(page);
          this.loading.set(false);
        },
        error: (err: unknown) => {
          this.error.set(toApiError(err).message);
          this.loading.set(false);
        },
      });
  }
}

function localDay(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

function localToday(): string {
  return localDay(new Date());
}
