import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TITULAR } from '../config/titular.js';

// public/.well-known/security.txt (RFC 9116): contacto para avisar de fallos de seguridad.
// Caduca como mucho al año, así que hay que renovar la fecha "Expires" antes de que llegue.
const texto = readFileSync(new URL('../../public/.well-known/security.txt', import.meta.url), 'utf8');
const campo = (nombre) => texto.match(new RegExp(`^${nombre}: (.+)$`, 'm'))?.[1];

describe('security.txt', () => {
  it('usa el mismo correo y dirección que los textos legales', () => {
    expect(campo('Contact')).toBe(`mailto:${TITULAR.email}`);
    expect(campo('Canonical')).toBe(new URL('/.well-known/security.txt', TITULAR.web).href);
  });

  it('no está caducado ni lo estará en el próximo mes', () => {
    const caducidad = new Date(campo('Expires'));
    const dentroDeUnMes = Date.now() + 30 * 24 * 60 * 60 * 1000;
    expect(caducidad.getTime()).toBeGreaterThan(dentroDeUnMes);
  });
});
