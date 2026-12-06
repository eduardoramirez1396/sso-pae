import { computed, inject, Injectable, signal } from '@angular/core';
import { Almacen } from '../almacenamiento/almacen';
import { uuid } from '../cripto/aleatorio.util';
import { RelojService } from '../tiempo/reloj.service';
import { Correo } from './correo.model';

@Injectable({ providedIn: 'root' })
export class BuzonService {
  private readonly relojService = inject(RelojService);

  private readonly almacen = new Almacen<Correo[]>('buzon', () => []);
  readonly correos = computed(() => [...this.almacen.valor()].sort((a, b) => b.t - a.t));
  readonly mailpit = signal<boolean | null>(null);

  enviar(c: Omit<Correo, 'id' | 't' | 'leido'>): void {
    this.almacen.mutar((l) => l.push({ ...c, id: uuid(), t: this.relojService.ahora(), leido: false }));
    this.copiarAMailpit(c);
  }

  private copiarAMailpit(c: Omit<Correo, 'id' | 't' | 'leido'>): void {
    if (this.mailpit() === false || typeof fetch !== 'function') return;
    const esc = (t: string) => t.replace(/[&<>"]/g, (x) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[x]!);
    const enlace = c.enlace ? `${location.origin}${c.enlace}` : '';
    const parrafos = esc(c.cuerpo)
      .split('\n\n')
      .map((p) => `<p style="margin:0 0 14px">${p.replace(/\n/g, '<br>')}</p>`)
      .join('');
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
      body: JSON.stringify({
        From: { Email: 'no-responder@sgi-pae.example', Name: 'SGI-PAE · Ingreso único' },
        To: [{ Email: c.para }],
        Subject: c.asunto,
        Text: texto,
        HTML: html,
        Tags: ['SGI-PAE'],
      }),
    })
      .then((r) => this.mailpit.set(r.ok))
      .catch(() => this.mailpit.set(false));
  }

  de(correo: string): Correo[] {
    return this.correos().filter((c) => c.para === correo);
  }

  marcarLeido(id: string): void {
    this.almacen.mutar((l) => {
      const c = l.find((x) => x.id === id);
      if (c) c.leido = true;
    });
  }
}
