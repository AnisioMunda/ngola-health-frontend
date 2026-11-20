import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { PatientService } from '../../features/patients/data/patient.service';
import { PatientPicker } from './patient-picker';

const ANA = {
  id: 'p1',
  recordNumber: '000001',
  fullName: 'Ana Maria Silva',
  gender: 'FEMALE',
  age: 36,
  phone: '923000000',
};

describe('PatientPicker', () => {
  afterEach(() => vi.useRealTimers());

  it('pesquisa enquanto se escreve (uma só vez) e escolher limpa a lista', async () => {
    vi.useFakeTimers();
    const service = { search: vi.fn().mockReturnValue(of({ content: [ANA] })) };
    TestBed.configureTestingModule({
      imports: [PatientPicker],
      providers: [{ provide: PatientService, useValue: service }],
    });
    const fixture = TestBed.createComponent(PatientPicker);
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    for (const value of ['A', 'An', 'Ana']) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }
    expect(service.search).not.toHaveBeenCalled();
    vi.advanceTimersByTime(310);
    fixture.detectChanges();
    expect(service.search).toHaveBeenCalledTimes(1);
    expect(service.search.mock.calls[0][0]).toMatchObject({ search: 'Ana', active: true });

    const candidate = el.querySelector<HTMLButtonElement>('.candidate')!;
    expect(candidate.textContent).toContain('Processo 000001');
    expect(el.querySelector('.avatar')?.textContent?.trim()).toBe('AS');
    candidate.click();
    fixture.detectChanges();
    expect(picked).toHaveBeenCalledWith(ANA);
    expect(el.querySelector('.candidates')).toBeNull();
  });
});
