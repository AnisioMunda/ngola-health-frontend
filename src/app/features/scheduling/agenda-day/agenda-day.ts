import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Observable } from 'rxjs';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import { Page } from '../../../core/http/page';
import { TablePager } from '../../../shared/ui/table-pager/table-pager';
import { Doctor } from '../../episodes/data/episode.model';
import { EpisodeService } from '../../episodes/data/episode.service';
import {
  Appointment,
  STATUS_LABELS,
  TYPE_LABELS,
  addDays,
  hhmm,
  isPending,
  isoDate,
} from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';

/** Agenda de um dia (/scheduling?date=…&doctorId=…). Um médico vê por omissão a sua. */
@Component({
  selector: 'app-agenda-day',
  imports: [FormsModule, RouterLink, DatePipe, TablePager],
  templateUrl: './agenda-day.html',
  styleUrl: './agenda-day.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaDay implements OnInit {
  private readonly scheduling = inject(SchedulingService);
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);

  /** Parâmetros do URL. */
  readonly date = input<string>();
  readonly doctorId = input<string>();

  protected readonly today = isoDate(new Date());
  protected readonly statuses = STATUS_LABELS;
  protected readonly types = TYPE_LABELS;
  protected readonly hhmm = hhmm;
  protected readonly canBook = computed(() => this.auth.hasAnyRole(ACCESS.appointmentBook));
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly appointments = signal<Appointment[] | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly day = signal(this.today);
  protected doctor = '';
  protected readonly hideClosed = signal(false);

  protected readonly visible = computed(() => {
    const list = this.appointments() ?? [];
    return this.hideClosed()
      ? list.filter((a) => a.status !== 'CANCELLED' && a.status !== 'NO_SHOW')
      : list;
  });

  /** Contadores do dia (sempre sobre todas as marcações, mesmo com o filtro activo). */
  protected readonly counts = computed(() => {
    const list = this.appointments() ?? [];
    return {
      total: list.length,
      pending: list.filter((a) => isPending(a.status)).length,
      arrived: list.filter((a) => a.status === 'CHECKED_IN').length,
      closed: list.filter((a) => a.status === 'NO_SHOW' || a.status === 'CANCELLED').length,
    };
  });

  /** Paginação no ecrã: o dia vem todo do servidor (os contadores contam todas as marcações). */
  protected readonly pageIndex = signal(0);
  protected readonly pageSize = signal(10);
  protected readonly page = computed<Page<Appointment>>(() => {
    const all = this.visible();
    const size = this.pageSize();
    const totalPages = Math.max(1, Math.ceil(all.length / size));
    const index = Math.min(this.pageIndex(), totalPages - 1);
    return {
      content: all.slice(index * size, index * size + size),
      page: index,
      size,
      totalElements: all.length,
      totalPages,
    };
  });

  protected setPageSize(size: number): void {
    this.pageSize.set(size);
    this.pageIndex.set(0);
  }

  protected setHideClosed(value: boolean): void {
    this.hideClosed.set(value);
    this.pageIndex.set(0);
  }

  protected readonly isToday = computed(() => this.day() === this.today);
  /** Marcação em que está a acontecer agora (só no dia de hoje). */
  protected readonly nowId = computed(() => {
    if (!this.isToday()) return null;
    const now = new Date();
    const minutes = now.getHours() * 60 + now.getMinutes();
    const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    return (
      this.page().content.find((a) => toMin(a.startTime) <= minutes && minutes < toMin(a.endTime))
        ?.id ?? null
    );
  });

  protected readonly busyId = signal<string | null>(null);
  protected readonly notice = signal<{ text: string; episodeId?: string | null } | null>(null);

  /** A falta só se regista depois da hora marcada (como no detalhe da marcação). */
  protected started(a: Appointment): boolean {
    const [y, m, d] = a.date.split('-').map(Number);
    const [h, min] = a.startTime.split(':').map(Number);
    return new Date(y, m - 1, d, h, min) <= new Date();
  }

  protected pending(a: Appointment): boolean {
    return isPending(a.status);
  }

  protected confirm(a: Appointment): void {
    this.act(a, this.scheduling.confirm(a.id), () => `Marcação de ${a.patientName} confirmada.`);
  }

  protected checkIn(a: Appointment): void {
    this.act(
      a,
      this.scheduling.checkIn(a.id),
      () => `Chegada de ${a.patientName} registada: o episódio foi aberto.`,
    );
  }

  protected noShow(a: Appointment): void {
    this.act(a, this.scheduling.noShow(a.id), () => `Falta de ${a.patientName} registada.`);
  }

  /** Clique na linha abre a marcação (excepto nos botões e ligações). */
  protected open(a: Appointment, event: MouseEvent): void {
    if ((event.target as HTMLElement).closest('a, button')) return;
    void this.router.navigate(['appointments', a.id], { relativeTo: this.route });
  }

  /** "Ana Maria Silva" → "AS". */
  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    return (
      (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  private act(a: Appointment, request: Observable<Appointment>, text: () => string): void {
    this.busyId.set(a.id);
    this.error.set(null);
    this.notice.set(null);
    request.subscribe({
      next: (updated) => {
        this.busyId.set(null);
        this.appointments.update((list) =>
          (list ?? []).map((x) => (x.id === updated.id ? updated : x)),
        );
        this.notice.set({ text: text(), episodeId: updated.episodeId });
      },
      error: (err: unknown) => {
        this.busyId.set(null);
        this.error.set(toApiError(err).message);
      },
    });
  }

  ngOnInit(): void {
    this.day.set(this.date() || this.today);
    const me = this.auth.user();
    this.doctor =
      this.doctorId() ?? (me && me.roles.includes('DOCTOR') && !this.date() ? me.id : '');
    this.episodes.doctors().subscribe({
      next: (list) => this.doctors.set(list),
      error: () => this.doctors.set([]),
    });
    this.load();
  }

  protected shift(days: number): void {
    this.go(addDays(this.day(), days), this.doctor);
  }

  protected go(date: string, doctorId: string): void {
    if (!date) return;
    this.day.set(date);
    this.doctor = doctorId ?? '';
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { date, doctorId: this.doctor || null },
      replaceUrl: true,
    });
    this.load();
  }

  private load(): void {
    this.pageIndex.set(0);
    this.error.set(null);
    this.notice.set(null);
    this.appointments.set(null);
    this.scheduling
      .appointments({ from: this.day(), to: this.day(), doctorId: this.doctor || null, size: 200 })
      .subscribe({
        next: (page) => this.appointments.set(page.content),
        error: (err: unknown) => this.error.set(toApiError(err).message),
      });
  }
}
