import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Observable } from 'rxjs';

import { AuthService } from '../../../core/auth/auth.service';
import { ACCESS } from '../../../core/auth/roles';
import { toApiError } from '../../../core/http/api-error';
import { Doctor } from '../../episodes/data/episode.model';
import { EpisodeService } from '../../episodes/data/episode.service';
import {
  Appointment,
  STATUS_LABELS,
  TYPE_LABELS,
  hhmm,
  isPending,
  isoDate,
} from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';
import { DoctorPicker } from '../../../shared/doctor-picker/doctor-picker';
import { PickedCard } from '../../../shared/picked-card/picked-card';
import { SlotPicker } from '../slot-picker/slot-picker';

type Panel = 'cancel' | 'reschedule' | null;

/** Detalhe da marcação e acções da recepção: confirmar, chegada, falta, cancelar, remarcar. */
@Component({
  selector: 'app-appointment-detail',
  imports: [FormsModule, RouterLink, DatePipe, SlotPicker, DoctorPicker, PickedCard],
  templateUrl: './appointment-detail.html',
  styleUrl: './appointment-detail.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppointmentDetail implements OnInit {
  private readonly scheduling = inject(SchedulingService);
  private readonly episodes = inject(EpisodeService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);

  readonly id = input.required<string>();

  protected readonly today = isoDate(new Date());
  protected readonly statuses = STATUS_LABELS;
  protected readonly types = TYPE_LABELS;
  protected readonly hhmm = hhmm;
  protected readonly a = signal<Appointment | null>(null);
  protected readonly doctors = signal<Doctor[]>([]);
  protected readonly panel = signal<Panel>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly message = signal<string | null>(null);
  protected readonly newDoctor = signal<string | null>(null);
  protected readonly newDoctorObj = computed(
    () => this.doctors().find((d) => d.id === this.newDoctor()) ?? null,
  );
  protected readonly newDay = signal<string | null>(null);
  protected readonly newSlot = signal<string | null>(null);
  protected cancelReason = '';
  protected rescheduleReason = '';

  protected readonly canAct = computed(() => this.auth.hasAnyRole(ACCESS.appointmentBook));
  protected readonly pending = computed(() => {
    const a = this.a();
    return !!a && isPending(a.status);
  });
  protected readonly isToday = computed(() => this.a()?.date === this.today);
  /** A falta só se regista depois da hora marcada. */
  protected readonly started = computed(() => {
    const a = this.a();
    if (!a) return false;
    const [y, m, d] = a.date.split('-').map(Number);
    const [h, min] = a.startTime.split(':').map(Number);
    return new Date(y, m - 1, d, h, min) <= new Date();
  });

  /** Linha do tempo da marcação, por ordem: marcada, confirmada, chegada/falta/cancelada. */
  protected readonly timeline = computed(() => {
    const a = this.a();
    if (!a) return [];
    const events: { kind: string; title: string; at: string | null; detail?: string }[] = [
      { kind: 'booked', title: 'Marcada', at: a.bookedAt, detail: `por ${a.bookedByName}` },
    ];
    if (a.confirmedAt) events.push({ kind: 'confirmed', title: 'Confirmada', at: a.confirmedAt });
    if (a.checkedInAt) {
      events.push({
        kind: 'arrived',
        title: 'Chegada registada',
        at: a.checkedInAt,
        detail: a.episodeId ? 'Episódio aberto' : undefined,
      });
    }
    if (a.noShowAt) events.push({ kind: 'noshow', title: 'Falta registada', at: a.noShowAt });
    if (a.cancelledAt) {
      events.push({
        kind: 'cancelled',
        title: a.rescheduledToId ? 'Remarcada' : 'Cancelada',
        at: a.cancelledAt,
        detail: a.cancelledByName ? `por ${a.cancelledByName}` : undefined,
      });
    }
    return events;
  });

  /** "Ana Maria Silva" → "AS". */
  protected initials(name: string): string {
    const parts = name.trim().split(/\s+/);
    return (
      (parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')
    ).toUpperCase();
  }

  constructor() {
    // A remarcação navega para a nova marcação no mesmo componente: recarrega quando o id muda.
    effect(() => {
      const id = this.id();
      untracked(() => this.load(id));
    });
  }

  ngOnInit(): void {
    this.episodes.doctors().subscribe({
      next: (list) => this.doctors.set(list),
      error: () => this.doctors.set([]),
    });
  }

  protected confirm(): void {
    this.act(this.scheduling.confirm(this.id()), 'Marcação confirmada.');
  }

  protected checkIn(): void {
    this.act(
      this.scheduling.checkIn(this.id()),
      'Chegada registada: o episódio foi aberto e está na lista de trabalho.',
    );
  }

  protected noShow(): void {
    this.act(this.scheduling.noShow(this.id()), 'Falta registada.');
  }

  protected cancel(): void {
    this.act(this.scheduling.cancel(this.id(), this.cancelReason.trim()), 'Marcação cancelada.');
  }

  protected reschedule(): void {
    const day = this.newDay();
    const slot = this.newSlot();
    if (!day || !slot) return;
    this.busy.set(true);
    this.error.set(null);
    this.scheduling
      .reschedule(this.id(), {
        doctorId: this.newDoctor(),
        date: day,
        startTime: slot,
        reason: this.rescheduleReason.trim() || null,
      })
      .subscribe({
        next: (created) => {
          this.busy.set(false);
          this.panel.set(null);
          void this.router.navigate(['/scheduling/appointments', created.id]);
        },
        error: (err: unknown) => this.fail(err),
      });
  }

  private act(request: Observable<Appointment>, success: string): void {
    this.busy.set(true);
    this.error.set(null);
    this.message.set(null);
    request.subscribe({
      next: (a) => {
        this.busy.set(false);
        this.panel.set(null);
        this.a.set(a);
        this.message.set(success);
      },
      error: (err: unknown) => this.fail(err),
    });
  }

  private fail(err: unknown): void {
    this.busy.set(false);
    this.error.set(toApiError(err).message);
  }

  private load(id: string): void {
    this.a.set(null);
    this.message.set(null);
    this.panel.set(null);
    this.scheduling.appointment(id).subscribe({
      next: (a) => {
        this.a.set(a);
        this.newDoctor.set(a.doctorId);
        this.newDay.set(a.date >= this.today ? a.date : this.today);
      },
      error: (err: unknown) => this.error.set(toApiError(err).message),
    });
  }
}
