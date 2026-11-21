import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { describe, expect, it } from 'vitest';

import { AuthService } from '../../../core/auth/auth.service';
import { Role } from '../../../core/auth/roles';
import { EpisodeService } from '../../episodes/data/episode.service';
import { DaySummary } from '../data/scheduling.model';
import { SchedulingService } from '../data/scheduling.service';
import { MonthCalendar } from './month-calendar';

// Março de 2099: o dia 1 é domingo (6 células vazias antes, a semana começa à segunda).
const DAYS: DaySummary[] = [
  { date: '2099-03-01', totalSlots: 0, freeSlots: 0, appointments: 0, blockedAllDay: false },
  { date: '2099-03-02', totalSlots: 8, freeSlots: 3, appointments: 5, blockedAllDay: false },
  { date: '2099-03-03', totalSlots: 8, freeSlots: 0, appointments: 8, blockedAllDay: false },
  { date: '2099-03-04', totalSlots: 8, freeSlots: 8, appointments: 0, blockedAllDay: true },
];

function render() {
  const roles: Role[] = ['RECEPTIONIST'];
  TestBed.configureTestingModule({
    imports: [MonthCalendar],
    providers: [
      provideRouter([]),
      { provide: SchedulingService, useValue: { calendar: () => of(DAYS) } },
      { provide: EpisodeService, useValue: { doctors: () => of([]) } },
      {
        provide: AuthService,
        useValue: {
          hasAnyRole: (allowed: readonly Role[]) => roles.some((r) => allowed.includes(r)),
        },
      },
    ],
  });
  const fixture = TestBed.createComponent(MonthCalendar);
  fixture.componentRef.setInput('month', '2099-03');
  fixture.detectChanges();
  return fixture.nativeElement as HTMLElement;
}

describe('MonthCalendar', () => {
  it('alinha o mês à segunda-feira, resume o mês e mostra o estado de cada dia', () => {
    const el = render();
    expect(el.querySelector('.month')?.textContent).toContain('Março de 2099');
    expect(el.querySelectorAll('.day--empty').length).toBe(6);

    const counts = el.querySelector('.month-counts')!.textContent!.replace(/\s+/g, ' ');
    expect(counts).toContain('13 por atender');
    expect(counts).toContain('11 vagas livres');
    expect(counts).toContain('1 dia(s) de ausência');

    const days = [...el.querySelectorAll<HTMLAnchorElement>('a.day')];
    expect(days[1].textContent).toContain('3 livre(s)');
    expect(days[1].querySelector('.booked')?.textContent).toBe('5');
    expect(days[2].classList).toContain('full');
    expect(days[2].textContent).toContain('Cheio');
    expect(days[3].textContent).toContain('Ausência');
    // Cada dia abre a agenda desse dia.
    expect(days[1].getAttribute('href')).toContain('date=2099-03-02');
  });
});
