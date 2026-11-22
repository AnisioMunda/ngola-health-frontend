import { Vitals } from '../../episodes/data/episode.model';

/**
 * Valores fora do intervalo habitual do adulto, para chamar a atenção (não é diagnóstico nem
 * substitui o protocolo). Usado no formulário e no detalhe da triagem.
 */
const OUT_OF_RANGE: Partial<Record<keyof Vitals, (n: number) => boolean>> = {
  systolicBp: (n) => n >= 140 || n < 90,
  diastolicBp: (n) => n >= 90 || n < 50,
  heartRate: (n) => n > 100 || n < 50,
  respiratoryRate: (n) => n > 20 || n < 12,
  temperature: (n) => n >= 37.8 || n < 35,
  oxygenSaturation: (n) => n < 95,
};

export function isVitalOutOfRange(key: keyof Vitals, value: number | null | undefined): boolean {
  if (value === null || value === undefined || Number.isNaN(value)) return false;
  return OUT_OF_RANGE[key]?.(value) ?? false;
}
