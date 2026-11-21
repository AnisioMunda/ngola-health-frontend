import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';

import { toApiError } from '../../../core/http/api-error';
import { Doctor } from '../../episodes/data/episode.model';
import { EpisodeService } from '../../episodes/data/episode.service';
import { DaySummary, isoDate } from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';

const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const MONTHS = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

/** Calendário mensal com vagas livres e marcações por dia; um clique abre a agenda do dia. */
@Component({
  selector: 'app-month-calendar',
  imports: [FormsModule, RouterLink],
  templateUrl: './month-calendar.html',
  styleUrl: './month-calendar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MonthCalendar implements OnInit {
  private readonly scheduling = inject(SchedulingService);
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);

  readonly doctorId = input<string>();
  readonly month = input<string>();

  protected readonly today = isoDate(new Date());
  protected readonly weekdays = WEEKDAYS;
  protected readonly current = signal(this.today.slice(0, 7));
  protected readonly doctor = signal('');
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly days = signal<DaySummary[]>([]);
  protected readonly error = signal<string | null>(null);

  protected readonly canBook = computed(() => this.auth.hasAnyRole(ACCESS.appointmentBook));
  protected readonly isCurrentMonth = computed(() => this.current() === this.today.slice(0, 7));

  /** Resumo do mês (dias com horário). */
  protected readonly totals = computed(() => {
    const days = this.days();
    return {
      appointments: days.reduce((n, d) => n + d.appointments, 0),
      free: days.filter((d) => d.date >= this.today).reduce((n, d) => n + d.freeSlots, 0),
      blocked: days.filter((d) => d.blockedAllDay).length,
    };
  });

  protected readonly title = computed(() => {
    const [y, m] = this.current().split('-').map(Number);
    return `${MONTHS[m - 1]} de ${y}`;
  });

  /** Células da grelha: vazias antes do dia 1 para alinhar com segunda-feira. */
  protected readonly cells = computed<(DaySummary | null)[]>(() => {
    const days = this.days();
    if (days.length === 0) return [];
    const [y, m, d] = days[0].date.split('-').map(Number);
    const offset = (new Date(y, m - 1, d).getDay() + 6) % 7;
    return [...Array<null>(offset).fill(null), ...days];
  });

  ngOnInit(): void {
    if (this.month()) this.current.set(this.month()!);
    this.doctor.set(this.doctorId() ?? '');
    this.episodes.doctors().subscribe({
      next: (list) => this.doctors.set(list),
      error: () => this.doctors.set([]),
    });
    this.load();
  }

  /** Ocupação do dia em % (marcações sobre o total de lugares), para a barra da célula. */
  protected occupancy(d: DaySummary): number {
    return d.totalSlots > 0 ? Math.round(((d.totalSlots - d.freeSlots) / d.totalSlots) * 100) : 0;
  }

  protected isWeekend(d: DaySummary): boolean {
    const [y, m, day] = d.date.split('-').map(Number);
    const w = new Date(y, m - 1, day).getDay();
    return w === 0 || w === 6;
  }

  protected goToday(): void {
    this.current.set(this.today.slice(0, 7));
    this.load();
  }

  protected shift(months: number): void {
    const [y, m] = this.current().split('-').map(Number);
    const next = new Date(y, m - 1 + months, 1);
    this.current.set(isoDate(next).slice(0, 7));
    this.load();
  }

  protected load(): void {
    this.error.set(null);
    this.scheduling.calendar(this.current(), this.doctor() || null).subscribe({
      next: (days) => this.days.set(days),
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }

  protected label(d: DaySummary): string {
    const parts = [d.date.split('-').reverse().join('/')];
    if (d.blockedAllDay) parts.push('ausência');
    else if (d.totalSlots > 0) parts.push(`${d.freeSlots} vagas livres de ${d.totalSlots}`);
    else parts.push('sem consultas');
    if (d.appointments > 0) parts.push(`${d.appointments} marcações por atender`);
    return parts.join(', ');
  }
}
