import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Icono } from '../../ui/icono';
import { Cargando, Encabezado, esperar } from '../../ui/comunes';
import { Acciones, volverSeguro } from '../../nucleo/acciones';
import { Interfaz, Refs } from '../../nucleo/ui-estado';
import { Vigilante } from '../../nucleo/vigilante';
import { SegApi } from '../../nucleo/seg-api';
import { AreaTexto } from '../../ui/area-texto';

/** Motivos frecuentes por acción, para el botón de sugerencias (simulado). */
const MOTIVOS: Record<string, string[]> = {
  'rechazar-solicitud': [
    'El perfil pedido no corresponde a las funciones de su cargo.',
    'Falta el memorando de designación o encargatura que sustente el pedido.',
    'Ya tiene otro perfil con los mismos permisos en ese ámbito.',
    'El ámbito pedido no es el de su unidad; debe pedirlo la unidad que corresponde.',
    'La justificación es insuficiente: indique para qué tareas lo necesita.',
    'El acceso debe pedirlo su jefatura directa, no la propia persona.',
    'Pedido duplicado: ya existe una solicitud igual en trámite.',
    'Para ese perfil se requiere aprobación previa del responsable del aplicativo.',
    'Su vínculo con la entidad vence antes del periodo solicitado.',
  ],
  'rechazar-alta': [
    'Los datos de la persona no coinciden con el registro de personal.',
    'Ya existe una cuenta para esta persona; use la existente.',
    'Falta el documento que acredite su vínculo con la entidad.',
    'El tipo de usuario elegido no corresponde (debe ser personal en campo).',
    'La unidad indicada no es la correcta para esta persona.',
    'El correo indicado no es institucional ni de la empresa.',
    'Los accesos iniciales pedidos exceden lo que necesita su cargo.',
    'Alta duplicada por error en la importación del CSV.',
    'La persona aún no inicia funciones; vuelva a pedirla en su fecha de ingreso.',
  ],
  suspender: [
    'Licencia sin goce de haber por tres meses.',
    'Vacaciones prolongadas: se suspende mientras dure la ausencia.',
    'Pedido de la jefatura mediante memorando.',
    'Investigación en curso por uso indebido de la cuenta.',
    'No ingresa hace más de 90 días (política de inactividad).',
    'Cambio de funciones: no necesita acceso por ahora.',
    'Comportamiento sospechoso detectado en la bitácora.',
    'Fin de la orden de servicio; pendiente de renovación.',
    'Por seguridad, mientras se verifica su identidad.',
  ],
  baja: [
    'Cese en el cargo según resolución.',
    'Renuncia aceptada; último día de labores.',
    'Fin del contrato o de la orden de servicio.',
    'La empresa proveedora terminó su relación con el PAE.',
    'Fin del periodo como miembro del comité de compra.',
    'Cuenta duplicada; se mantiene la cuenta principal.',
    'Fallecimiento de la persona (dato ficticio).',
    'Pedido de la jefatura mediante memorando.',
    'Traslado definitivo a otra entidad.',
  ],
  reactivar: [
    'Retorno de licencia; vuelve a sus funciones.',
    'Terminaron sus vacaciones.',
    'Se renovó su orden de servicio.',
    'Concluyó la investigación sin observaciones.',
    'Pedido de la jefatura mediante memorando.',
    'Retoma funciones en la misma unidad.',
    'Se verificó su identidad correctamente.',
    'Suspensión aplicada por error.',
    'Nuevo periodo como miembro del comité de compra.',
  ],
  'reiniciar-clave': [
    'Olvidó su contraseña y no le llega el enlace de recuperación.',
    'Llamó a la mesa de ayuda y se validó su identidad.',
    'Validó su identidad presencialmente en su unidad.',
    'Pudo quedar expuesta: la anotó o la compartió.',
    'Se vieron ingresos sospechosos con su cuenta.',
  ],
  'reiniciar-factor': [
    'Perdió su celular.',
    'Le robaron el celular.',
    'Cambió de celular y no pasó la aplicación autenticadora.',
    'Reinstaló su celular y perdió la aplicación.',
  ],
  'editar-persona': [
    'La persona pidió corregir sus datos.',
    'Se corrigió según su documento de identidad.',
    'Cambió de número de celular.',
    'Cambió de correo.',
  ],
  desbloquear: [
    'La persona confirmó por teléfono que fue ella quien se equivocó de contraseña.',
    'Validó su identidad con su jefatura directa.',
    'Bloqueo por olvido de contraseña; ya creó una nueva con el enlace de recuperación.',
    'Error del teclado o de la distribución del idioma.',
    'Validó su identidad presencialmente en su unidad.',
    'El bloqueo fue causado por un aplicativo con la contraseña antigua guardada.',
    'Atención de un ticket de la mesa de ayuda.',
    'Intentos hechos por la propia persona desde un equipo nuevo.',
    'Se descartó un intento de acceso indebido.',
  ],
  'quitar-acceso': [
    'Cambio de funciones: ya no necesita este perfil.',
    'Revisión periódica de accesos: el perfil no corresponde a su cargo.',
    'Terminó el reemplazo temporal.',
    'Terminó la encargatura de funciones.',
    'Pedido de la jefatura mediante memorando.',
    'Traslado a otra unidad.',
    'Acceso dado por error.',
    'Se reemplaza por un perfil con menos permisos.',
    'Separación de funciones: no puede registrar y aprobar a la vez.',
  ],
  'anular-sesion': [
    'La persona reportó la pérdida o robo del equipo.',
    'Sesión abierta en un equipo compartido.',
    'Actividad sospechosa desde un origen desconocido.',
    'Pedido de la propia persona por teléfono.',
    'Se le cambiaron los permisos y debe volver a ingresar.',
    'Equipo enviado a mantenimiento.',
    'Sesión olvidada en una cabina o equipo público.',
    'Pedido de la jefatura.',
    'Prueba de anulación programada con la UTI.',
  ],
  'cerrar-sesiones': [
    'Posible robo de credenciales: se cierran todas sus sesiones.',
    'La persona cambió de contraseña y pidió cerrar todo.',
    'Se suspenderá la cuenta a continuación.',
    'Pérdida del celular con la aplicación autenticadora.',
    'Actividad sospechosa en varios equipos.',
    'Pedido de la jefatura mediante memorando.',
    'Cambio de perfil privilegiado: debe volver a ingresar.',
    'Fin de la jornada en campo con equipos compartidos.',
    'Prueba de cierre global coordinada con la UTI.',
  ],
  'revocar-delegacion': [
    'Terminó la necesidad de administración delegada en la unidad.',
    'La persona cambió de cargo o de unidad.',
    'Se nombrará a otro responsable de accesos para la unidad.',
    'Uso indebido de las facultades delegadas.',
    'Pedido de la jefatura de la unidad territorial.',
    'Licencia prolongada del responsable de accesos.',
    'Reorganización de la unidad.',
    'Revisión periódica: la delegación ya no se usa.',
    'Fin del periodo acordado con la sede central.',
  ],
  'retirar-restriccion': [
    'Cambió el procedimiento: ahora hay una segunda revisión independiente.',
    'Acuerdo del comité de seguridad.',
    'La regla se reemplaza por otra más precisa.',
    'Los dos perfiles se unificaron en el aplicativo.',
    'Pedido de la jefatura mediante memorando.',
  ],
};
const MOTIVOS_GENERALES = ['Pedido de la jefatura mediante memorando.', 'Revisión periódica de accesos.', 'Atención de un ticket de la mesa de ayuda.', 'Por seguridad, a pedido de la Oficina de seguridad.', 'Corrección de un error de registro.', 'Pedido de la propia persona.', 'Cambio de funciones.', 'Acuerdo del comité de seguridad.', 'Reorganización de la unidad.'];

/**
 * Pantalla de confirmación genérica: toda acción pasa por aquí (sin modales).
 * Resuelve la referencia opaca, comprueba el permiso, pide motivo y ejecuta con carga.
 */
@Component({
  selector: 'app-confirmar',
  imports: [Encabezado, RouterLink, FormsModule, Icono, Cargando, AreaTexto],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (vista(); as v) {
      <app-encabezado [titulo]="v.titulo" [sub]="v.descripcion" />
      <div class="mt-5 grid gap-4 md:grid-cols-[1fr_1fr]">
        <section class="tarjeta tarjeta-cuerpo">
          <div class="flex items-start gap-3">
            <span class="inline-flex size-11 shrink-0 items-center justify-center rounded-2xl" [class]="v.tono === 'peligro' ? 'bg-red-50 text-red-700' : v.tono === 'aviso' ? 'bg-amber-50 text-amber-700' : 'bg-marca-50 text-marca-700'"><app-icono [n]="v.icono" [tam]="22" /></span>
            <div class="min-w-0"><b class="block text-[15px]">{{ v.objeto.titulo }}</b><span class="text-[13px] text-tinta-2">{{ v.objeto.subtitulo }}</span></div>
          </div>
          <dl class="mt-4 divide-y divide-linea text-[13.5px]">
            @for (d of v.objeto.datos; track d[0]) {
              <div class="flex justify-between gap-4 py-2"><dt class="text-tenue">{{ d[0] }}</dt><dd class="text-right">{{ d[1] }}</dd></div>
            }
          </dl>
        </section>

        <form class="tarjeta tarjeta-cuerpo flex flex-col" (ngSubmit)="confirmar()">
          <p class="seccion-titulo">Qué va a pasar</p>
          <ul class="mt-2 space-y-1.5 text-[13.5px] text-tinta-2">
            @for (c of v.consecuencias; track c) {
              <li class="flex gap-2"><app-icono n="chevron-der" [tam]="15" class="mt-0.5 text-tenue" />{{ c }}</li>
            }
          </ul>
          @if (v.motivo) {
            <label class="etiqueta requerido mt-4" for="motivo">Motivo</label>
            <app-area-texto [valor]="motivo" [min]="5" [max]="300" [textos]="sugerencias()" (elegido)="motivo = $event">
              <textarea id="motivo" name="motivo" rows="3" maxlength="300" class="campo !h-auto py-2" [(ngModel)]="motivo" placeholder="Ej.: pedido de la jefatura mediante memorando" required></textarea>
            </app-area-texto>
          }
          @if (v.casilla) {
            <label class="mt-4 flex items-start gap-2.5 text-[13.5px]"><input type="checkbox" name="casilla" class="mt-0.5 size-4 accent-marca-600" [(ngModel)]="casilla" />{{ v.casilla }}</label>
          }
          @if (error()) {
            <p class="aviso-peligro mt-3"><app-icono n="alerta" />{{ error() }}</p>
          }
          <div class="mt-auto flex flex-col-reverse gap-2 pt-5 sm:flex-row sm:justify-end">
            <a [routerLink]="ruta(regreso(v.volver))" [queryParams]="consulta(regreso(v.volver))" class="btn">Cancelar</a>
            <button type="submit" [class]="v.tono === 'peligro' ? 'btn-peligro' : v.tono === 'aviso' ? 'btn-aviso' : 'btn-primario'" [disabled]="ocupado() || (v.motivo && motivo.trim().length < 5) || (!!v.casilla && !casilla)">
              @if (ocupado()) {
                <app-cargando>Aplicando…</app-cargando>
              } @else {
                {{ v.confirmar }}
              }
            </button>
          </div>
        </form>
      </div>
    } @else if (!revisado()) {
      <p class="text-tenue"><app-cargando>Preparando…</app-cargando></p>
    } @else {
      <div class="tarjeta tarjeta-cuerpo max-w-md">
        <p class="font-medium">Esta acción ya no está disponible</p>
        <p class="mt-1 text-tinta-2">Puede que ya se haya aplicado o que el dato haya cambiado.</p>
        <a [routerLink]="router.url.startsWith('/cuenta') ? '/cuenta' : '/admin'" class="btn mt-3">{{ router.url.startsWith('/cuenta') ? 'Volver a Mi cuenta' : 'Ir al Resumen' }}</a>
      </div>
    }
  `,
})
export class Confirmar implements OnInit {
  private readonly acc = inject(Acciones);
  private readonly refs = inject(Refs);
  private readonly ui = inject(Interfaz);
  private readonly vig = inject(Vigilante);
  private readonly seg = inject(SegApi);
  protected readonly router = inject(Router);
  readonly accion = input.required<string>();
  readonly ref = input.required<string>();
  /** A dónde volver si se llegó desde otra pantalla (por ejemplo, la ficha abierta desde un aplicativo). */
  readonly volver = input<string>();
  protected regreso(porDefecto: string): string {
    return volverSeguro(this.volver()) ?? porDefecto;
  }
  protected motivo = '';
  protected readonly sugerencias = computed(() => MOTIVOS[this.accion()] ?? MOTIVOS_GENERALES);
  /** volver puede traer parámetros (?pestana=…): se separan para el enlace. */
  protected ruta(url: string): string {
    return url.split('?')[0];
  }
  protected consulta(url: string): Record<string, string> {
    return Object.fromEntries(new URLSearchParams(url.split('?')[1] ?? ''));
  }
  protected casilla = false;
  protected readonly ocupado = signal(false);
  protected readonly error = signal('');
  protected readonly revisado = signal(false);
  private readonly id = signal<string | null>(null);

  protected readonly vista = computed(() => {
    const id = this.id();
    const d = this.acc.def(this.accion());
    return id && d ? d.vista(id) : null;
  });

  ngOnInit(): void {
    const d = this.acc.def(this.accion());
    const actor = this.vig.actor();
    const id = d ? this.refs.resolver(d.tipoRef, this.ref()) : null;
    if (!d || !id) {
      this.refs.rechazar(this.ref(), actor);
      return;
    }
    if (!actor || !d.autorizado(id, actor.sub)) {
      if (actor) this.seg.denegar(actor, `${this.accion()} (pantalla de confirmación)`);
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.id.set(id);
    this.revisado.set(true);
    const v = d.vista(id);
    const vol = volverSeguro(this.volver());
    if (v) this.ui.fijar(v.titulo, vol ? v.migas.map((m) => (m.url === v.volver ? { ...m, url: vol } : m)) : v.migas);
  }

  protected async confirmar(): Promise<void> {
    const d = this.acc.def(this.accion());
    const id = this.id();
    const actor = this.vig.actor();
    if (!d || !id || !actor) return;
    if (!d.autorizado(id, actor.sub)) {
      this.seg.denegar(actor, this.accion());
      void this.router.navigate(['/acceso-denegado'], { queryParams: { motivo: 'permiso' } });
      return;
    }
    this.error.set('');
    this.ocupado.set(true);
    const vol = volverSeguro(this.volver());
    await esperar(650);
    try {
      const r = await d.ejecutar(id, this.motivo.trim(), actor);
      this.ui.avisar(r.mensaje, 'ok');
      // Si se llegó desde otra pantalla, se vuelve a ella tal como estaba (con sus filtros y su propio origen).
      await this.router.navigateByUrl(vol ?? r.ir, { replaceUrl: true });
    } catch (e) {
      this.error.set(e instanceof Error ? e.message : 'No se pudo aplicar la acción.');
    } finally {
      this.ocupado.set(false);
    }
  }
}
