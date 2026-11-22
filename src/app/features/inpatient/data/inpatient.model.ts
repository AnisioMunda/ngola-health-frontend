import { Gender } from '../../patients/data/patient.model';

export type WardType =
  'GENERAL' | 'MEDICINE' | 'SURGERY' | 'PEDIATRICS' | 'MATERNITY' | 'ICU' | 'ISOLATION' | 'OTHER';
export type GenderPolicy = 'MIXED' | 'MALE' | 'FEMALE';
export type BedType = 'STANDARD' | 'ICU' | 'ISOLATION' | 'CRIB';
export type BedStatus = 'AVAILABLE' | 'OCCUPIED' | 'CLEANING' | 'MAINTENANCE';
export type AdmissionStatus = 'ACTIVE' | 'DISCHARGED' | 'CANCELLED';
export type DischargeCondition = 'IMPROVED' | 'STABLE' | 'WORSENED' | 'DECEASED';

export interface Ward {
  id: string;
  code: string;
  name: string;
  type: WardType;
  genderPolicy: GenderPolicy;
  floor: string | null;
  notes: string | null;
  active: boolean;
  beds: number;
  available: number;
  occupied: number;
  cleaning: number;
  maintenance: number;
  version: number;
}

export interface WardRequest {
  code: string;
  name: string;
  type: WardType;
  genderPolicy: GenderPolicy;
  floor: string | null;
  notes: string | null;
  version: number | null;
}

export interface Occupant {
  admissionId: string;
  admissionNumber: string;
  patientId: string;
  patientName: string;
  patientRecordNumber: string;
  gender: Gender | null;
  age: number | null;
  responsibleDoctorName: string;
  admittedAt: string;
  expectedDischargeDate: string | null;
}

export interface Bed {
  id: string;
  wardId: string;
  code: string;
  type: BedType;
  status: BedStatus;
  statusNote: string | null;
  active: boolean;
  occupant: Occupant | null;
}

export interface WardMap {
  ward: Ward;
  beds: Bed[];
}

export interface TransferView {
  fromWardName: string;
  fromBedCode: string;
  toWardName: string;
  toBedCode: string;
  reason: string;
  transferredByName: string;
  transferredAt: string;
}

export interface Admission {
  id: string;
  number: string;
  patientId: string;
  patientName: string;
  patientRecordNumber: string;
  gender: Gender | null;
  age: number | null;
  episodeId: string;
  originEpisodeId: string | null;
  wardId: string;
  wardName: string;
  bedId: string;
  bedCode: string;
  responsibleDoctorId: string;
  responsibleDoctorName: string;
  status: AdmissionStatus;
  reason: string;
  admittedByName: string;
  admittedAt: string;
  expectedDischargeDate: string | null;
  lengthOfStayDays: number;
  dischargedByName: string | null;
  dischargedAt: string | null;
  dischargeCondition: DischargeCondition | null;
  dischargeDiagnosis: string | null;
  dischargeSummary: string | null;
  cancelledByName: string | null;
  cancelledAt: string | null;
  cancellationReason: string | null;
  transfers: TransferView[];
  version: number;
}

export interface AdmitRequest {
  patientId: string;
  bedId: string;
  responsibleDoctorId: string | null;
  originEpisodeId: string | null;
  reason: string;
  expectedDischargeDate: string | null;
}

export const WARD_TYPE_LABELS: Record<WardType, string> = {
  GENERAL: 'Geral',
  MEDICINE: 'Medicina',
  SURGERY: 'Cirurgia',
  PEDIATRICS: 'Pediatria',
  MATERNITY: 'Maternidade',
  ICU: 'Cuidados intensivos',
  ISOLATION: 'Isolamento',
  OTHER: 'Outra',
};

export const GENDER_POLICY_LABELS: Record<GenderPolicy, string> = {
  MIXED: 'Mista',
  MALE: 'Masculina',
  FEMALE: 'Feminina',
};

export const BED_TYPE_LABELS: Record<BedType, string> = {
  STANDARD: 'Normal',
  ICU: 'Cuidados intensivos',
  ISOLATION: 'Isolamento',
  CRIB: 'Berço',
};

export const BED_STATUS_LABELS: Record<BedStatus, string> = {
  AVAILABLE: 'Livre',
  OCCUPIED: 'Ocupada',
  CLEANING: 'Em limpeza',
  MAINTENANCE: 'Manutenção',
};

export const ADMISSION_STATUS_LABELS: Record<AdmissionStatus, string> = {
  ACTIVE: 'Internado',
  DISCHARGED: 'Alta',
  CANCELLED: 'Anulado',
};

export const CONDITION_LABELS: Record<DischargeCondition, string> = {
  IMPROVED: 'Melhorado',
  STABLE: 'Estável',
  WORSENED: 'Agravado',
  DECEASED: 'Óbito',
};

/** Percentagem de ocupação (camas activas). */
export function occupancy(w: Ward): number {
  return w.beds === 0 ? 0 : Math.round((w.occupied / w.beds) * 100);
}

/** Anulação possível nas primeiras 24 horas (o backend confirma). */
export function canStillCancel(a: Admission, now = new Date()): boolean {
  return now.getTime() - new Date(a.admittedAt).getTime() < 24 * 3600 * 1000;
}

/** Ícone (caminho SVG 24×24) e cor de cada tipo de enfermaria. */
export const WARD_TYPE_META: Record<WardType, { tone: string; icon: string }> = {
  GENERAL: {
    tone: 'teal',
    icon: 'M3 18V8M3 14h18v4M21 14a3 3 0 0 0-3-3h-7v3M7 12.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z',
  },
  MEDICINE: {
    tone: 'blue',
    icon: 'M6 3v6a4 4 0 0 0 8 0V3M10 13v2a5 5 0 0 0 10 0v-2M20 11a2 2 0 1 0 0 0',
  },
  SURGERY: { tone: 'amber', icon: 'm14 4 6 6-9.5 9.5H4.5v-6L14 4ZM12 6l6 6' },
  PEDIATRICS: {
    tone: 'violet',
    icon: 'M12 9a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM7 21v-5l-2-4h14l-2 4v5M10 21v-4h4v4',
  },
  MATERNITY: {
    tone: 'rose',
    icon: 'M12 21s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.6-7 10-7 10Z',
  },
  ICU: { tone: 'rose', icon: 'M3 12h4l2-6 4 12 2-6h6' },
  ISOLATION: { tone: 'amber', icon: 'M12 3 4 6v6c0 4.5 3.4 8 8 9 4.6-1 8-4.5 8-9V6l-8-3ZM9 12h6' },
  OTHER: { tone: 'slate', icon: 'M4 4h16v16H4zM4 10h16M10 4v16' },
};

/** Nível de ocupação para a cor da barra: normal, alta (≥70%) ou crítica (≥90%). */
export function occupancyLevel(percent: number): 'ok' | 'high' | 'critical' {
  return percent >= 90 ? 'critical' : percent >= 70 ? 'high' : 'ok';
}

/** Dias desde uma data (para "internado há N dias"). */
export function daysSince(iso: string, now = new Date()): number {
  return Math.max(0, Math.floor((now.getTime() - new Date(iso).getTime()) / 86_400_000));
}
