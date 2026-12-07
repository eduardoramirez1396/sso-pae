import { inject, Injectable, signal } from '@angular/core';
import { BitacoraService } from '@core/auditoria/bitacora.service';
import { tokenAleatorio } from '@core/cripto/aleatorio.util';
import { hashClave, huellaSecreto } from '@core/cripto/hash.util';
import { generarParClaves } from '@core/cripto/jwt.util';
import { secretoTotp } from '@core/cripto/totp.util';
import { BovedaStore } from '@core/estado/boveda.store';
import { IdpStore } from '@core/estado/idp.store';
import { AutenticadorService } from '@core/externos/autenticador.service';
import { DIA, MIN } from '@core/tiempo/fechas.util';
import { RelojService } from '@core/tiempo/reloj.service';
import {
  clientesSemilla,
  CONEXIONES_SEMILLA,
  conexionReniec,
  cuentasSemilla,
  motorReglas,
} from '@features/aplicativos/data/aplicativos.semilla';
import { CuentaServicio } from '@features/aplicativos/models/cuenta-servicio.model';
import { ClaveFirma } from '@features/autenticacion/models/clave-firma.model';
import { enPuente } from '@features/autenticacion/utils/puente.util';
import { eventosSemilla } from '@features/bitacora/data/bitacora.semilla';
import { politicasSemilla } from '@features/politicas/data/politicas.semilla';
import { PoliticasService } from '@features/politicas/services/politicas.service';
import { sesionesSemilla } from '@features/sesiones/data/sesiones.semilla';
import { Sesion } from '@features/sesiones/models/sesion.model';
import { SesionesService } from '@features/sesiones/services/sesiones.service';
import { completarDemo, VERSION_DATOS_PERSONA } from '@features/usuarios/data/datos-persona.semilla';
import { personasSemilla } from '@features/usuarios/data/usuarios.semilla';
import { TipoUsuarioId } from '@features/usuarios/models/tipo-usuario.model';
import { CLAVE_DEMO } from '../data/demo.data';

@Injectable({ providedIn: 'root' })
export class DatosIdpService {
  private readonly idpStore = inject(IdpStore);
  private readonly politicasService = inject(PoliticasService);
  private readonly relojService = inject(RelojService);
  private readonly autenticadorService = inject(AutenticadorService);
  private readonly bovedaStore = inject(BovedaStore);
  private readonly bitacoraService = inject(BitacoraService);
  private readonly sesionesService = inject(SesionesService);

  readonly listo = signal(false);

  async iniciar(): Promise<void> {
    if (this.idpStore.existe() && this.idpStore.valor().identidades.length > 0) {
      if ((this.idpStore.valor().datosPersona ?? 0) < VERSION_DATOS_PERSONA)
        this.idpStore.mutar((e) => {
          e.identidades = e.identidades.map(completarDemo);
          e.datosPersona = VERSION_DATOS_PERSONA;
        });
      this.completarSistemas();
      await this.completarConexiones();
      this.politicasService.aplicarReglaDocumento();
      if (!enPuente()) this.reanimarSesiones();
      this.listo.set(true);
      return;
    }
    const ahora = this.relojService.ahora();
    const personas = personasSemilla(ahora);
    const hashes = await Promise.all(personas.map(() => hashClave(CLAVE_DEMO)));
    const cuentasTel: { etiqueta: string; usuario: string; secreto: string }[] = [];
    personas.forEach((p, i) => {
      p.claveHash = hashes[i];
      if (p.factor === 'app') {
        p.totp = secretoTotp();
        cuentasTel.push({ etiqueta: `SGI-PAE (${p.usuario})`, usuario: p.usuario, secreto: p.totp });
      }
    });
    this.autenticadorService.fijar(cuentasTel);
    const politicas = politicasSemilla(ahora);
    const par = await generarParClaves();
    const kid = `sgi-${new Date(ahora).toISOString().slice(0, 10)}-a`;
    const claves: ClaveFirma[] = [
      { kid, alg: 'ES256', creada: ahora - 30 * DIA, estado: 'activa', publica: par.publica, privada: par.privada },
    ];
    const boveda: Record<string, string> = {};
    const cuentas: CuentaServicio[] = [];
    for (const c of cuentasSemilla(ahora)) {
      const secreto = tokenAleatorio(32);
      boveda[c.id] = secreto;
      cuentas.push({ ...c, huella: await huellaSecreto(secreto) });
    }
    this.bovedaStore.fijar(boveda);
    const pol = (t: TipoUsuarioId) => politicas.find((p) => p.tipo === t)!;
    const sesiones: Sesion[] = sesionesSemilla(ahora, 'otro-navegador').map((s) => {
      const tipo = personas.find((p) => p.sub === s.sub)?.tipo ?? 'personal_pae';
      return { ...s, venceMax: s.inicio + pol(tipo).sesionMin * MIN, inactividadMin: pol(tipo).inactividadMin };
    });
    this.idpStore.fijar({
      identidades: personas,
      politicas,
      clientes: clientesSemilla(ahora),
      cuentas,
      claves,
      sesiones,
      txs: [],
      codigos: [],
      enlaces: [],
      directorioCaido: false,
      datosPersona: VERSION_DATOS_PERSONA,
      versionSistemas: 1,
    });
    await this.completarConexiones();
    this.bitacoraService.cargar(eventosSemilla(ahora));
    this.listo.set(true);
  }

  // Quien ya tenía datos guardados también recibe el motor de reglas.
  private completarSistemas(): void {
    if (this.idpStore.valor().versionSistemas) return;
    this.idpStore.mutar((e) => {
      if (!e.clientes.some((c) => c.clientId === 'motor-reglas')) e.clientes.push(motorReglas(this.relojService.ahora()));
      e.versionSistemas = 1;
    });
  }

  private async completarConexiones(): Promise<void> {
    const ahora = this.relojService.ahora();
    const incompleta = (c: CuentaServicio) => !c.destino && !!CONEXIONES_SEMILLA[c.id];
    if (this.idpStore.valor().cuentas.some(incompleta))
      this.idpStore.mutar((e) => {
        for (const c of e.cuentas.filter(incompleta))
          Object.assign(c, CONEXIONES_SEMILLA[c.id], { prueba: { t: ahora - 3 * 60 * MIN, ok: true, detalle: 'Respondió bien.' } });
      });
    const { cuentas } = this.idpStore.valor();
    if (cuentas.some((c) => c.consulta === 'personas')) return;
    const codigo = (n: number) => `CS-${String(n).padStart(2, '0')}`;
    let n = 5;
    while (cuentas.some((c) => c.id === codigo(n))) n++;
    const id = codigo(n);
    const clave = tokenAleatorio(32);
    const huella = await huellaSecreto(clave);
    this.bovedaStore.mutar((b) => (b[id] = clave));
    this.idpStore.mutar((e) => e.cuentas.push({ ...conexionReniec(ahora), id, huella }));
  }

  private reanimarSesiones(): void {
    const ahora = this.relojService.ahora();
    const propia = this.sesionesService.sid();
    const hace = [2, 7, 26, 1, 48, 4, 12, 3];
    this.idpStore.mutar((e) => {
      let k = 0;
      for (const s of e.sesiones) {
        if (s.estado !== 'activa' || s.sid === propia) continue;
        const dur = s.venceMax - s.inicio;
        s.inicio = ahora - Math.min(dur * 0.4, 3 * 3_600_000);
        s.venceMax = s.inicio + dur;
        s.ultimaActividad = ahora - (s.sinSenal ? 95 : hace[k++ % hace.length]) * 60_000;
      }
    });
  }
}
