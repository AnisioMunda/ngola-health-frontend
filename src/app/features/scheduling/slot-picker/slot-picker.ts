import { DatePipe } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  effect,
  inject,
  input,
  model,
  signal,
} from '@angular/core';

import { toApiError } from '../../../core/http/api-error';
import { DayAvailability, SLOT_STATE_LABELS, Slot, hhmm } from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';

/** Vagas de um médico num dia; só as livres se podem escolher. */
@Component({
  selector: 'app-slot-picker',
  imports: [DatePipe],
  template: `
    @if (!doctorId() || !date()) {
      <div class="slots-placeholder">
        <svg viewBox="0 0 48 48" aria-hidden="true">
          <rect x="6" y="6" width="36" height="36" rx="6" />
          <path d="M6 18h36M16 6v6M32 6v6M17 28h4m6 0h4m-14 7h4" />
        </svg>
        <p>Escolha o médico e a data para ver as vagas.</p>
      </div>
    } @else if (error(); as message) {
      <div class="alert alert-error" role="alert">{{ message }}</div>
    } @else if (day(); as d) {
      <div class="slots-header">
        <span class="slots-header__day">{{ d.date | date: "EEEE, d 'de' MMMM" }}</span>
        @if (d.slots.length > 0) {
          <span class="slots-header__count" [class.none]="d.freeSlots === 0">
            <strong>{{ d.freeSlots }}</strong> de {{ d.slots.length }} livres
          </span>
        }
      </div>
      @if (d.slots.length === 0) {
        <p class="slots-empty">{{ d.doctorName }} não tem consultas neste dia.</p>
      } @else {
        <p class="visually-hidden">{{ d.freeSlots }} vaga(s) livre(s) com {{ d.doctorName }}.</p>
        <div class="slots" role="radiogroup" aria-label="Vagas">
          @for (s of d.slots; track s.startTime) {
            <button
              type="button"
              role="radio"
              class="slot slot-{{ s.state }}"
              [class.selected]="selected() === s.startTime"
              [attr.aria-checked]="selected() === s.startTime"
              [disabled]="s.state !== 'FREE'"
              [title]="title(s)"
              (click)="selected.set(s.startTime)"
            >
              <span class="slot__time">{{ hhmm(s.startTime) }}</span>
              <small>{{
                s.state === 'FREE' ? s.booked + '/' + s.capacity : labels[s.state]
              }}</small>
            </button>
          }
        </div>
        <ul class="legend" aria-hidden="true">
          <li><span class="swatch swatch--free"></span>Livre (ocupadas/lugares)</li>
          <li><span class="swatch swatch--selected"></span>Escolhida</li>
          <li><span class="swatch swatch--full"></span>Preenchida / já passou</li>
          <li><span class="swatch swatch--blocked"></span>Ausência</li>
        </ul>
        @for (b of d.blocks; track b.id) {
          <p class="block-note">
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <circle cx="10" cy="10" r="7" />
              <path d="M10 6.5v4m0 3h.01" />
            </svg>
            Ausência {{ b.allDay ? 'todo o dia' : hhmm(b.startTime) + '–' + hhmm(b.endTime) }}:
            {{ b.reason }}
          </p>
        }
      }
    } @else {
      <div class="slots-loading" role="status">
        <span class="spinner" aria-hidden="true"></span> A carregar vagas…
      </div>
    }
  `,
  styleUrl: './slot-picker.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SlotPicker {
  private readonly scheduling = inject(SchedulingService);

  readonly doctorId = input<string | null>(null);
  readonly date = input<string | null>(null);
  /** Hora escolhida ("09:00:00"); limpa-se quando o médico ou a data mudam. */
  readonly selected = model<string | null>(null);

  protected readonly day = signal<DayAvailability | null>(null);
  protected readonly error = signal<string | null>(null);
  protected readonly labels = SLOT_STATE_LABELS;
  protected readonly hhmm = hhmm;

  constructor() {
    effect(() => {
      const doctorId = this.doctorId();
      const date = this.date();
      this.day.set(null);
      this.error.set(null);
      this.selected.set(null);
      if (!doctorId || !date) return;
      this.scheduling.availability(doctorId, date).subscribe({
        next: (d) => this.day.set(d),
        error: (err: unknown) => this.error.set(toApiError(err).message),
      });
    });
  }

  protected title(s: Slot): string {
    return `${hhmm(s.startTime)}–${hhmm(s.endTime)}: ${this.labels[s.state]} (${s.booked}/${s.capacity})`;
  }
}
