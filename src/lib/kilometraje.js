import { normalizarTexto } from './temporadas.js';

// Cuando se pitan varios partidos seguidos en el mismo campo, la federación solo paga el kilometraje
// del primero. Se consideran "seguidos" si el siguiente empieza como mucho 3 horas después.
export const MINUTOS_PARTIDOS_SEGUIDOS = 180;

function minutosDelDia(hora) {
  const [horas, minutos] = hora.split(':').map(Number);
  return horas * 60 + minutos;
}

// Partido que se pita justo antes en el mismo campo y el mismo día (el más cercano), o null.
// Hace falta conocer la hora y el campo de los dos.
export function partidoAnteriorEnCampo(partido, otros) {
  if (!partido.campo || !partido.hora) return null;
  const campo = normalizarTexto(partido.campo);
  const inicio = minutosDelDia(partido.hora);

  let anterior = null;
  for (const otro of otros) {
    if (otro === partido || (partido.id && otro.id === partido.id)) continue;
    if (otro.fecha !== partido.fecha || !otro.campo || !otro.hora) continue;
    if (normalizarTexto(otro.campo) !== campo) continue;
    const diferencia = inicio - minutosDelDia(otro.hora);
    if (diferencia <= 0 || diferencia > MINUTOS_PARTIDOS_SEGUIDOS) continue;
    if (!anterior || minutosDelDia(otro.hora) > minutosDelDia(anterior.hora)) anterior = otro;
  }
  return anterior;
}

// Cobra o quita el kilometraje de la designación, ajustando el importe del partido.
// Los partidos sin kilometraje registrado se devuelven tal cual.
export function aplicarKilometraje(partido, cobrar) {
  const kilometraje = partido.kilometrajeCentimos || 0;
  if (!kilometraje || cobrar === !partido.sinKilometraje) return partido;
  if (cobrar) {
    const { sinKilometraje: _quitado, ...resto } = partido;
    return { ...resto, importeCentimos: partido.importeCentimos + kilometraje };
  }
  return { ...partido, importeCentimos: Math.max(0, partido.importeCentimos - kilometraje), sinKilometraje: true };
}
