import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';

import { DoctorPicker } from './doctor-picker';

const DOCTORS = [
  { id: 'd1', fullName: 'Dr. Paulo Neto', specialty: 'Medicina Interna' },
  { id: 'd2', fullName: 'Dra. Helena Kiala', specialty: 'Pediatria' },
];

describe('DoctorPicker', () => {
  it('mostra todos, filtra por nome ou especialidade sem acentos e escolhe com Enter', async () => {
    const fixture = TestBed.createComponent(DoctorPicker);
    fixture.componentRef.setInput('doctors', DOCTORS);
    const picked = vi.fn();
    fixture.componentInstance.picked.subscribe(picked);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const names = () => [...el.querySelectorAll('.candidate strong')].map((s) => s.textContent);
    expect(names()).toEqual(['Dr. Paulo Neto', 'Dra. Helena Kiala']);
    // Mesma pesquisa que a de paciente: avatar com iniciais (sem o "Dr.").
    expect(el.querySelector('.avatar')?.textContent?.trim()).toBe('PN');

    const input = el.querySelector<HTMLInputElement>('input[type="search"]')!;
    input.value = 'pediatria';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(names()).toEqual(['Dra. Helena Kiala']);

    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    expect(picked).toHaveBeenCalledWith(DOCTORS[1]);
  });
});
