import { computed, inject, Injectable, signal } from '@angular/core';
import { Almacen } from './persistencia';
import { Reloj } from './reloj';
import { CuentaAutenticador, Correo, Evento, Notificacion, TipoEvento, Tono } from './modelo';
import { uuid } from './cripto';

export const ETIQUETA_EVENTO: Record<TipoEvento, string> = {
  ingreso: 'Ingreso',
  salida: 'Salida',
  intento_fallido: 'Intento fallido',
  bloqueo: 'Bloqueo',
  desbloqueo: 'Desbloqueo',
  anulacion: 'Anulación de sesión',
  codigo_enviado: 'Código enviado',
  acceso_aplicativo: 'Entrada a aplicativo',
  credencial_emitida: 'Credencial emitida',
  credencial_rechazada: 'Credencial rechazada',
  cambio_clave: 'Cambio de contraseña',
  reinicio_clave: 'Reinicio de contraseña',
  reinicio_factor: 'Reinicio de doble factor',
  datos_persona: 'Datos de la persona',
  catalogo: 'Catálogo general',
  recuperacion: 'Recuperación de acceso',
  alta: 'Alta',
  suspension: 'Suspensión',
  reactivacion: 'Reactivación',
  baja: 'Baja',
  politica: 'Política',
  aplicativo: 'Aplicativo cliente',
  cuenta_servicio: 'Conexión entre sistemas',
  clave_firma: 'Llave de firma',
  delegacion: 'Administración delegada',
  acceso_perfil: 'Acceso a aplicativo',
  estructura: 'Estructura y permisos',
  cambio_perfil: 'Cambio de perfil',
  autorizacion: 'Decisión de autorización',
  acceso_denegado: 'Acceso denegado',
  solicitud_acceso: 'Solicitud de acceso',
  reporte: 'Exportación de reporte',
  unidad: 'Unidad',
  regla_acceso: 'Acceso a un grupo',
  restriccion: 'Combinación prohibida',
  reemplazo: 'Reemplazo',
  notificaciones: 'Notificaciones',
  revision_accesos: 'Revisión periódica',
};

export const TONO_EVENTO: Record<TipoEvento, Tono> = {
  ingreso: 'ok',
  salida: 'neutra',
  intento_fallido: 'aviso',
  bloqueo: 'peligro',
  desbloqueo: 'info',
  anulacion: 'peligro',
  codigo_enviado: 'neutra',
  acceso_aplicativo: 'marca',
  credencial_emitida: 'marca',
  credencial_rechazada: 'peligro',
  cambio_clave: 'info',
  reinicio_clave: 'aviso',
  reinicio_factor: 'aviso',
  datos_persona: 'info',
  catalogo: 'marca',
  recuperacion: 'info',
  alta: 'ok',
  suspension: 'aviso',
  reactivacion: 'ok',
  baja: 'peligro',
  politica: 'marca',
  aplicativo: 'marca',
  cuenta_servicio: 'marca',
  clave_firma: 'marca',
  delegacion: 'info',
  acceso_perfil: 'info',
  estructura: 'marca',
  cambio_perfil: 'info',
  autorizacion: 'neutra',
  acceso_denegado: 'peligro',
  solicitud_acceso: 'info',
  reporte: 'neutra',
  unidad: 'marca',
  regla_acceso: 'marca',
  restriccion: 'peligro',
  reemplazo: 'info',
  notificaciones: 'neutra',
  revision_accesos: 'info',
};

/**
 * Bitácora de accesos (esquema aud). Solo se agregan eventos: no hay editar ni borrar.
 * Regla: el código del doble factor, las contraseñas y los secretos nunca entran aquí.
 */
@Injectable({ providedIn: 'root' })
export class Bitacora {
  private readonly reloj = inject(Reloj);
  private readonly almacen = new Almacen<Evento[]>('aud', () => []);
  readonly eventos = computed(() => [...this.almacen.valor()].sort((a, b) => b.t - a.t));

  registrar(e: Omit<Evento, 'id' | 't'> & { t?: number }): Evento {
    // El motivo escrito con punto final no deja dos puntos seguidos en el texto.
    const detalle = e.detalle?.replace(/(?<!\.)\.\.(?!\.)/g, '.');
    const evento: Evento = { id: uuid(), t: e.t ?? this.reloj.ahora(), ...e, ...(detalle !== undefined ? { detalle } : {}) } as Evento;
    this.almacen.mutar((l) => l.push(evento));
    return evento;
  }

  cargar(eventos: Omit<Evento, 'id'>[]): void {
    this.almacen.fijar(eventos.map((e) => ({ id: uuid(), ...e })));
  }

  deSujeto(sub: string): Evento[] {
    return this.eventos().filter((e) => e.sujetoSub === sub || e.actorSub === sub);
  }

  porId(id: string): Evento | undefined {
    return this.almacen.valor().find((e) => e.id === id);
  }
}

/** Buzón simulado: es el correo de la persona, fuera del sistema. */
@Injectable({ providedIn: 'root' })
export class Buzon {
  private readonly reloj = inject(Reloj);
  private readonly almacen = new Almacen<Correo[]>('buzon', () => []);
  readonly correos = computed(() => [...this.almacen.valor()].sort((a, b) => b.t - a.t));

  /** ¿Llegan también a Mailpit? null = aún no se sabe. */
  readonly mailpit = signal<boolean | null>(null);

  enviar(c: Omit<Correo, 'id' | 't' | 'leido'>): void {
    this.almacen.mutar((l) => l.push({ ...c, id: uuid(), t: this.reloj.ahora(), leido: false }));
    this.copiarAMailpit(c);
  }

  /**
   * Copia el correo en Mailpit (el buzón de pruebas que corre en este equipo, puerto 8025),
   * para abrirlo como un correo de verdad. El servidor de desarrollo lo pasa por /mailpit.
   * Si Mailpit no está, no pasa nada: el correo sigue en el buzón simulado.
   */
  private copiarAMailpit(c: Omit<Correo, 'id' | 't' | 'leido'>): void {
    if (this.mailpit() === false || typeof fetch !== 'function') return;
    const esc = (t: string) => t.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]!);
    const enlace = c.enlace ? `${location.origin}${c.enlace}` : '';
    const parrafos = esc(c.cuerpo).split('\n\n').map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`).join('');
    const html = `<div style="background:#f4f6fb;padding:28px 12px;font-family:Inter,Segoe UI,Arial,sans-serif;color:#1f2937">
      <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5e7eb;border-radius:16px;overflow:hidden">
        <div style="padding:16px 22px;border-bottom:1px solid #eef0f4"><b style="color:#4f3bb8;font-size:15px">SGI-PAE</b> <span style="color:#6b7280;font-size:12px">· Ingreso único</span></div>
        <div style="padding:22px;font-size:14px;line-height:1.55">${parrafos}
          ${c.codigo ? `<div style="margin:6px 0 16px;text-align:center"><div style="display:inline-block;padding:12px 22px;border-radius:12px;background:#f3f0ff;color:#4f3bb8;font:600 30px/1 ui-monospace,Menlo,monospace;letter-spacing:8px">${esc(c.codigo)}</div></div>` : ''}
          ${enlace ? `<p style="text-align:center;margin:8px 0 16px"><a href="${esc(enlace)}" style="display:inline-block;padding:11px 20px;border-radius:10px;background:#5b45d6;color:#fff;text-decoration:none;font-weight:600">Abrir enlace seguro</a></p>` : ''}
        </div>
        <div style="padding:12px 22px;background:#fafbfc;color:#9ca3af;font-size:11.5px">Correo de prueba del prototipo. Datos ficticios.</div>
      </div></div>`;
    const texto = c.cuerpo + (c.codigo ? `\n\nCódigo: ${c.codigo}` : '') + (enlace ? `\n\n${enlace}` : '');
    fetch('/mailpit/api/v1/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ From: { Email: 'no-responder@sgi-pae.example', Name: 'SGI-PAE · Ingreso único' }, To: [{ Email: c.para }], Subject: c.asunto, Text: texto, HTML: html, Tags: ['SGI-PAE'] }),
    })
      .then((r) => this.mailpit.set(r.ok))
      .catch(() => this.mailpit.set(false));
  }

  de(correo: string): Correo[] {
    return this.correos().filter((c) => c.para === correo);
  }

  ultimoCodigo(correo: string): string | undefined {
    return this.de(correo).find((c) => c.codigo)?.codigo;
  }

  marcarLeido(id: string): void {
    this.almacen.mutar((l) => {
      const c = l.find((x) => x.id === id);
      if (c) c.leido = true;
    });
  }

  vaciar(): void {
    this.almacen.fijar([]);
  }
}

/** La aplicación autenticadora del teléfono de la persona (simulada). */
@Injectable({ providedIn: 'root' })
export class Autenticador {
  private readonly almacen = new Almacen<CuentaAutenticador[]>('autenticador', () => []);
  readonly cuentas = this.almacen.valor.asReadonly();

  agregar(c: CuentaAutenticador): void {
    this.almacen.mutar((l) => {
      const i = l.findIndex((x) => x.usuario === c.usuario);
      if (i >= 0) l[i] = c;
      else l.push(c);
    });
  }

  de(usuario: string): CuentaAutenticador | undefined {
    return this.almacen.valor().find((c) => c.usuario === usuario);
  }

  fijar(l: CuentaAutenticador[]): void {
    this.almacen.fijar(l);
  }
}

/** Avisos dentro del sistema para cada persona (la campana). */
@Injectable({ providedIn: 'root' })
export class Notificaciones {
  private readonly reloj = inject(Reloj);
  private readonly almacen = new Almacen<Notificacion[]>('notificaciones', () => []);
  readonly todas = computed(() => [...this.almacen.valor()].sort((a, b) => b.t - a.t));

  avisar(sub: string, titulo: string, texto: string, tono: Tono = 'info', enlace?: string): void {
    this.almacen.mutar((l) => l.push({ id: uuid(), sub, t: this.reloj.ahora(), titulo, texto, tono, leida: false, enlace }));
  }

  de(sub: string): Notificacion[] {
    return this.todas().filter((n) => n.sub === sub);
  }

  marcarLeidas(sub: string): void {
    this.almacen.mutar((l) => l.filter((n) => n.sub === sub).forEach((n) => (n.leida = true)));
  }
}
