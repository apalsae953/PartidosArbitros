import { interpretarDocumento } from './designacionRfaf.js';
import { partidoAnteriorEnCampo } from './kilometraje.js';
import { normalizarTexto } from './temporadas.js';

export const MAX_BYTES_PDF = 10 * 1024 * 1024;
export const MAX_PDF_POR_VEZ = 30;

export function esPdf(archivo) {
  return archivo.type === 'application/pdf' || /\.pdf$/i.test(archivo.name);
}

// ¿Son el mismo partido?
// - Si los dos tienen nº de designación, manda el número (en los torneos de escuelas los mismos equipos
//   juegan varias veces el mismo día, una por categoría, cada una con su designación).
// - Si no, misma fecha y mismos equipos, salvo que se conozca la hora de los dos y sea distinta.
export function esMismoPartido(a, b) {
  if (a.designacion && b.designacion) return a.designacion === b.designacion;
  if (a.fecha !== b.fecha) return false;
  if (normalizarTexto(a.local) !== normalizarTexto(b.local)) return false;
  if (normalizarTexto(a.visitante) !== normalizarTexto(b.visitante)) return false;
  return !(a.hora && b.hora && a.hora !== b.hora);
}

export function buscarDuplicado(partido, existentes) {
  return existentes.find((existente) => esMismoPartido(partido, existente)) || null;
}

function motivoDeError(error) {
  if (error?.name === 'PasswordException') return 'El PDF está protegido con contraseña.';
  if (error?.name === 'InvalidPDFException') return 'El archivo está dañado o no es un PDF válido.';
  // Fallo al descargar pdf.js (mensajes de Chrome/Edge, Firefox y Safari)
  if (/dynamically imported module|Importing a module script failed|Failed to fetch/i.test(error?.message || '')) {
    return 'No se ha podido cargar el lector de PDF. Comprueba la conexión y vuelve a intentarlo.';
  }
  return 'No se ha podido leer el PDF.';
}

// Lee varios PDF y devuelve los partidos encontrados en cada uno (pueden ser varios por archivo)
// o el motivo por el que no se pudo leer.
// "leer" se puede sustituir en los tests para no depender de pdf.js.
export async function analizarPdfs(archivos, existentes, leer) {
  const resultados = [];
  const yaVistos = [...existentes];

  for (const [indice, archivo] of [...archivos].entries()) {
    const base = { id: `${indice}-${archivo.name}`, archivo: archivo.name };
    if (indice >= MAX_PDF_POR_VEZ) {
      resultados.push({ ...base, ok: false, motivo: `Solo se pueden importar ${MAX_PDF_POR_VEZ} PDF a la vez.` });
      continue;
    }
    if (!esPdf(archivo)) {
      resultados.push({ ...base, ok: false, motivo: 'No es un archivo PDF.' });
      continue;
    }
    if (archivo.size > MAX_BYTES_PDF) {
      resultados.push({ ...base, ok: false, motivo: 'El archivo es demasiado grande.' });
      continue;
    }

    try {
      // Un archivo puede contener varias designaciones: se añade un resultado por cada partido
      const lecturas = interpretarDocumento(await leer(archivo));
      const varios = lecturas.length > 1;
      for (const [n, lectura] of lecturas.entries()) {
        const resultado = varios
          ? { ...base, id: `${base.id}-${n + 1}`, parte: n + 1, partes: lecturas.length }
          : base;
        if (!lectura.ok) {
          resultados.push({ ...resultado, ...lectura });
          continue;
        }
        const duplicado = buscarDuplicado(lectura.partido, yaVistos);
        resultados.push({ ...resultado, ...lectura, duplicado: Boolean(duplicado) });
        yaVistos.push(lectura.partido);
      }
    } catch (error) {
      console.warn(`No se pudo leer ${archivo.name}`, error);
      resultados.push({ ...base, ok: false, motivo: motivoDeError(error) });
    }
  }
  marcarPartidosSeguidos(resultados, existentes);
  return resultados;
}

// Marca los partidos nuevos que se pitan justo después de otro en el mismo campo (ya registrado
// o del mismo lote): la federación no paga su kilometraje y se propone quitarlo
function marcarPartidosSeguidos(resultados, existentes) {
  const leidos = resultados.filter((r) => r.ok);
  const todos = [...existentes, ...leidos.map((r) => r.partido)];
  for (const resultado of leidos) {
    if (resultado.duplicado || !resultado.partido.kilometrajeCentimos) continue;
    const anterior = partidoAnteriorEnCampo(resultado.partido, todos);
    if (anterior) {
      resultado.seguidoDe = { hora: anterior.hora, local: anterior.local, visitante: anterior.visitante };
    }
  }
}
