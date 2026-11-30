import { describe, expect, it } from 'vitest';
import { aplicarKilometraje, partidoAnteriorEnCampo } from './kilometraje.js';

const campo = 'Vera - CAMPO LAS VIÑAS (F-11, F-7)';
const partido = (id, hora, cambios = {}) => ({ id, fecha: '2026-11-21', hora, campo, ...cambios });

describe('partidoAnteriorEnCampo', () => {
  it('encuentra el partido anterior más cercano en el mismo campo', () => {
    const primero = partido('a', '10:00');
    const segundo = partido('b', '11:15');
    const tercero = partido('c', '12:30');
    const todos = [tercero, primero, segundo];
    expect(partidoAnteriorEnCampo(primero, todos)).toBeNull();
    expect(partidoAnteriorEnCampo(segundo, todos)).toBe(primero);
    expect(partidoAnteriorEnCampo(tercero, todos)).toBe(segundo);
  });

  it('el campo se compara sin mayúsculas ni tildes', () => {
    const otro = partido('b', '11:00', { campo: 'vera - campo las vinas (f-11, f-7)' });
    expect(partidoAnteriorEnCampo(otro, [partido('a', '10:00')])).toBeTruthy();
  });

  it('no cuenta otro campo, otro día ni partidos con más de 3 horas de diferencia', () => {
    const base = partido('b', '12:00');
    expect(partidoAnteriorEnCampo(base, [partido('a', '10:00', { campo: 'Otro campo' })])).toBeNull();
    expect(partidoAnteriorEnCampo(base, [partido('a', '10:00', { fecha: '2026-11-20' })])).toBeNull();
    expect(partidoAnteriorEnCampo(base, [partido('a', '08:59')])).toBeNull();
    expect(partidoAnteriorEnCampo(base, [partido('a', '09:00')])).toBeTruthy();
  });

  it('necesita la hora y el campo de los dos partidos', () => {
    expect(partidoAnteriorEnCampo(partido('b', '11:00', { campo: undefined }), [partido('a', '10:00')])).toBeNull();
    expect(partidoAnteriorEnCampo(partido('b', undefined), [partido('a', '10:00')])).toBeNull();
    expect(partidoAnteriorEnCampo(partido('b', '11:00'), [partido('a', undefined)])).toBeNull();
  });

  it('no se compara consigo mismo aunque sea otra copia del objeto', () => {
    const guardado = partido('a', '10:00');
    expect(partidoAnteriorEnCampo({ ...guardado }, [guardado])).toBeNull();
  });
});

describe('aplicarKilometraje', () => {
  const conKm = { id: 'a', importeCentimos: 2032, kilometrajeCentimos: 546 };

  it('quita y vuelve a poner el kilometraje', () => {
    const sinKm = aplicarKilometraje(conKm, false);
    expect(sinKm).toEqual({ ...conKm, importeCentimos: 1486, sinKilometraje: true });
    expect(aplicarKilometraje(sinKm, true)).toEqual(conKm);
  });

  it('no cambia nada si ya está como se pide o no hay kilometraje', () => {
    expect(aplicarKilometraje(conKm, true)).toBe(conKm);
    const sinKm = aplicarKilometraje(conKm, false);
    expect(aplicarKilometraje(sinKm, false)).toBe(sinKm);
    const manual = { id: 'b', importeCentimos: 2000 };
    expect(aplicarKilometraje(manual, false)).toBe(manual);
  });
});
