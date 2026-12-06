import { inject, Injectable } from '@angular/core';
import { Actor } from '@core/auditoria/actor.model';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { AUDIENCIA_API, EMISOR } from '@core/config/sistema.config';
import { tokenAleatorio, uuid } from '@core/cripto/aleatorio.util';
import { huellaSecreto } from '@core/cripto/hash.util';
import { firmarJwt } from '@core/cripto/jwt.util';
import { BovedaStore } from '@core/estado/boveda.store';
import { IdpStore } from '@core/estado/idp.store';
import { RelojService } from '@core/tiempo/reloj.service';
import { LlavesFirmaService } from '@features/autenticacion/services/llaves-firma.service';
import { exigirMotivo } from '@shared/utils/motivo.util';
import { DatosConexion, ResultadoPrueba } from '../models/conexion.model';
import { CuentaServicio } from '../models/cuenta-servicio.model';
import { alcanceConexion, cambiaPermiso, textoConexion } from '../utils/conexion.util';
import { ConsultaConexionesService } from './consulta-conexiones.service';

@Injectable({ providedIn: 'root' })
export class ConexionesService {
  private readonly idpStore = inject(IdpStore);
  private readonly relojService = inject(RelojService);
  private readonly bovedaStore = inject(BovedaStore);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly consultaConexionesService = inject(ConsultaConexionesService);
  private readonly llavesFirmaService = inject(LlavesFirmaService);

  // Las claves escritas esperan la confirmación solo en memoria: nunca se guardan en el navegador.
  readonly clavesPorGuardar = new Map<string, string>();

  async probar(id: string, actor: Actor): Promise<ResultadoPrueba> {
    const c = this.consultaConexionesService.conexion(id);
    if (!c) return { ok: false, detalle: 'La conexión ya no existe.' };
    const r = await this.pedirCredencial(c);
    if (c.estado === 'activa')
      this.idpStore.mutar((e) => (e.cuentas.find((x) => x.id === id)!.prueba = { t: this.relojService.ahora(), ...r }));
    const destino = c.destino ?? c.nombre;
    this.bitacoraService.registrar({
      tipo: 'cuenta_servicio',
      actor: actor.nombre,
      actorSub: actor.sub,
      sujeto: `${c.id} · ${c.nombre}`,
      aplicativo: c.aplicativo,
      detalle: r.ok ? `Probó la conexión con ${destino}: respondió bien.` : `Probó la conexión con ${destino} y falló. ${r.detalle}`,
      resultado: r.ok ? 'ok' : 'fallido',
    });
    return r;
  }

  async guardar(d: DatosConexion, actor: Actor, dada?: string): Promise<CuentaServicio> {
    const problema = this.consultaConexionesService.problema(d);
    if (problema) throw new Error(problema.texto);
    if (d.conClave && !dada) throw new Error('Vuelve atrás y escribe otra vez la clave: no se guarda al recargar la página.');
    const campos = {
      nombre: d.nombre.trim(),
      aplicativo: d.aplicativo,
      destino: d.destino.trim(),
      datos: d.datos.map((x) => x.trim()),
      envia: d.envia,
      uso: d.uso.trim(),
      rotarDias: d.rotarDias,
      url: d.url.trim() || undefined,
      alcance: alcanceConexion(d),
    };
    const antes = d.id ? this.consultaConexionesService.conexion(d.id) : undefined;
    if (d.id && !antes) throw new Error('La conexión ya no existe.');
    if (antes) {
      const permiso = cambiaPermiso(antes, campos);
      const conexion = !!dada || (antes.url ?? '') !== (campos.url ?? '') || antes.aplicativo !== campos.aplicativo || permiso;
      const nueva = dada
        ? {
            huella: await huellaSecreto(dada),
            claveDada: true,
            versionSecreto: antes.versionSecreto + 1,
            ultimaRotacion: this.relojService.ahora(),
          }
        : {};
      if (dada) this.bovedaStore.mutar((b) => (b[antes.id] = dada));
      this.idpStore.mutar((e) => {
        const x = e.cuentas.find((y) => y.id === antes.id)!;
        Object.assign(x, campos, nueva, conexion ? { prueba: undefined } : {}, permiso ? {} : { alcance: x.alcance });
      });
      this.bitacoraService.registrarAdmin(
        'cuenta_servicio',
        actor,
        `Editó la conexión ${campos.nombre}.${dada ? ' Cambió la clave (no se muestra).' : ''}${conexion ? ' Hay que volver a probarla.' : ''}`,
        {
          sujeto: `${antes.id} · ${campos.nombre}`,
          aplicativo: campos.aplicativo,
          antes: textoConexion(antes),
          despues: textoConexion(campos),
        },
      );
      return this.consultaConexionesService.conexion(antes.id)!;
    }
    const ahora = this.relojService.ahora();
    const n = Math.max(0, ...this.idpStore.valor().cuentas.map((c) => Number(c.id.slice(3)) || 0)) + 1;
    const id = `CS-${String(n).padStart(2, '0')}`;
    const secreto = dada || tokenAleatorio(32);
    this.bovedaStore.mutar((b) => (b[id] = secreto));
    const cuenta: CuentaServicio = {
      ...campos,
      ...(dada ? { claveDada: true } : {}),
      id,
      ultimaRotacion: ahora,
      versionSecreto: 1,
      huella: await huellaSecreto(secreto),
      estado: 'activa',
      creado: ahora,
    };
    this.idpStore.mutar((e) => e.cuentas.push(cuenta));
    this.bitacoraService.registrarAdmin(
      'cuenta_servicio',
      actor,
      `Creó la conexión ${campos.nombre} con ${campos.destino}. La clave se guardó y no se muestra.`,
      { sujeto: `${id} · ${campos.nombre}`, aplicativo: campos.aplicativo, antes: '—', despues: textoConexion(campos) },
    );
    return cuenta;
  }

  async cambiarClave(id: string, actor: Actor): Promise<void> {
    const c = this.consultaConexionesService.conexion(id);
    if (!c) throw new Error('La conexión ya no existe.');
    if (c.claveDada) throw new Error(`La clave de ${c.nombre} la da ${c.destino}. Escríbela en Editar.`);
    const secreto = tokenAleatorio(32);
    const huella = await huellaSecreto(secreto);
    this.bovedaStore.mutar((b) => (b[id] = secreto));
    this.idpStore.mutar((e) => {
      const x = e.cuentas.find((y) => y.id === id)!;
      x.versionSecreto += 1;
      x.ultimaRotacion = this.relojService.ahora();
      x.huella = huella;
      x.prueba = undefined;
    });
    this.bitacoraService.registrarAdmin('cuenta_servicio', actor, `Cambió la clave de ${c.nombre}. La nueva se guardó y no se muestra.`, {
      sujeto: `${id} · ${c.nombre}`,
      aplicativo: c.aplicativo,
      antes: `versión ${c.versionSecreto}`,
      despues: `versión ${c.versionSecreto + 1}`,
    });
  }

  alternar(id: string, motivo: string, actor: Actor): void {
    const c = this.consultaConexionesService.conexion(id);
    if (!c) throw new Error('La conexión ya no existe.');
    const m = exigirMotivo(motivo);
    const estado = c.estado === 'activa' ? 'suspendida' : 'activa';
    this.idpStore.mutar((e) => {
      const x = e.cuentas.find((y) => y.id === id)!;
      x.estado = estado;
      if (estado === 'activa') x.prueba = undefined;
    });
    this.bitacoraService.registrarAdmin(
      'cuenta_servicio',
      actor,
      `${estado === 'activa' ? 'Activó' : 'Desactivó'} la conexión ${c.nombre}. Motivo: ${m}.`,
      {
        sujeto: `${id} · ${c.nombre}`,
        aplicativo: c.aplicativo,
        antes: c.estado === 'activa' ? 'activa' : 'desactivada',
        despues: estado === 'activa' ? 'activa' : 'desactivada',
      },
    );
  }

  private async pedirCredencial(c: CuentaServicio): Promise<ResultadoPrueba> {
    const e = this.consultaConexionesService.estado({ ...c, prueba: undefined });
    if (e.id === 'desactivada' || e.id === 'falla') return { ok: false, detalle: e.detalle };
    const secreto = this.bovedaStore.valor()[c.id];
    if (!secreto || (await huellaSecreto(secreto)) !== c.huella)
      return { ok: false, detalle: 'La clave guardada no es la que se registró. Cámbiala.' };
    const clave = this.llavesFirmaService.claveActiva();
    const iat = Math.floor(this.relojService.ahora() / 1000);
    await firmarJwt(
      {
        iss: EMISOR,
        sub: c.id,
        aud: [AUDIENCIA_API],
        client_id: c.id,
        scope: c.alcance.join(' '),
        token_use: 'servicio',
        iat,
        exp: iat + 3600,
        jti: uuid(),
      },
      clave.kid,
      clave.privada!,
    );
    return { ok: true, detalle: 'Respondió bien.' };
  }
}
