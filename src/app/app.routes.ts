import { Routes } from '@angular/router';
import { conPermiso } from '@features/ingreso/guards/con-permiso.guard';
import { conSesion } from '@features/ingreso/guards/con-sesion.guard';

export const routes: Routes = [
  {
    path: 'ingreso',
    title: 'Ingresar · Motor de reglas',
    loadComponent: () => import('@features/ingreso/pages/ingreso/ingreso').then((m) => m.Ingreso),
  },
  {
    path: 'salida',
    title: 'Sesión cerrada · Motor de reglas',
    data: { salio: true },
    loadComponent: () => import('@features/ingreso/pages/ingreso/ingreso').then((m) => m.Ingreso),
  },
  {
    path: '',
    canActivate: [conSesion],
    loadComponent: () => import('@layout/marco/marco').then((m) => m.Marco),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'procesos' },
      {
        path: 'procesos',
        loadComponent: () => import('@features/procesos/pages/procesos-lista/procesos-lista').then((m) => m.ProcesosLista),
      },
      {
        path: 'procesos/nuevo',
        canActivate: [conPermiso('REG/PRO/REG')],
        loadComponent: () => import('@features/procesos/pages/proceso-formulario/proceso-formulario').then((m) => m.ProcesoFormulario),
      },
      {
        path: 'procesos/:proceso/editar',
        canActivate: [conPermiso('REG/PRO/MOD')],
        loadComponent: () => import('@features/procesos/pages/proceso-formulario/proceso-formulario').then((m) => m.ProcesoFormulario),
      },
      {
        path: 'procesos/:proceso',
        data: { amplio: true },
        loadComponent: () => import('@features/procesos/pages/proceso-detalle/proceso-detalle').then((m) => m.ProcesoDetalle),
      },
      {
        path: 'procesos/:proceso/corrida',
        data: { amplio: true },
        loadComponent: () => import('@features/corridas/pages/corrida/corrida').then((m) => m.Corrida),
      },
      {
        path: 'procesos/:proceso/resultados/nuevo',
        canActivate: [conPermiso('REG/PRO/MOD')],
        loadComponent: () =>
          import('@features/resultados/pages/resultado-formulario/resultado-formulario').then((m) => m.ResultadoFormulario),
      },
      {
        path: 'procesos/:proceso/resultados/:id',
        canActivate: [conPermiso('REG/PRO/MOD')],
        loadComponent: () =>
          import('@features/resultados/pages/resultado-formulario/resultado-formulario').then((m) => m.ResultadoFormulario),
      },
      {
        path: 'procesos/:proceso/nueva-regla',
        data: { amplio: true },
        canActivate: [conPermiso('REG/REG/REG')],
        loadComponent: () => import('@features/reglas/pages/regla-nueva/regla-nueva').then((m) => m.ReglaNueva),
      },
      {
        path: 'reglas/:codigo',
        data: { amplio: true },
        loadComponent: () => import('@features/reglas/pages/regla-detalle/regla-detalle').then((m) => m.ReglaDetalle),
      },
      {
        path: 'reglas/:codigo/casos',
        data: { amplio: true },
        loadComponent: () => import('@features/reglas/pages/probar-casos/probar-casos').then((m) => m.ProbarCasos),
      },
      {
        path: 'reglas/:codigo/:paso',
        data: { amplio: true },
        loadComponent: () => import('@features/reglas/pages/regla-paso/regla-paso').then((m) => m.ReglaPaso),
      },
      {
        path: 'situaciones',
        loadComponent: () => import('@features/situaciones/pages/situaciones-lista/situaciones-lista').then((m) => m.SituacionesLista),
      },
      {
        path: 'situaciones/nueva',
        canActivate: [conPermiso('REG/REG/MOD')],
        loadComponent: () =>
          import('@features/situaciones/pages/situacion-formulario/situacion-formulario').then((m) => m.SituacionFormulario),
      },
      {
        path: 'situaciones/:id/editar',
        canActivate: [conPermiso('REG/REG/MOD')],
        loadComponent: () =>
          import('@features/situaciones/pages/situacion-formulario/situacion-formulario').then((m) => m.SituacionFormulario),
      },
      {
        path: 'situaciones/:id/activar',
        canActivate: [conPermiso('REG/REG/PUB')],
        loadComponent: () => import('@features/situaciones/pages/situacion-activar/situacion-activar').then((m) => m.SituacionActivar),
      },
      {
        path: 'situaciones/:id/terminar',
        canActivate: [conPermiso('REG/REG/PUB')],
        data: { termina: true },
        loadComponent: () => import('@features/situaciones/pages/situacion-activar/situacion-activar').then((m) => m.SituacionActivar),
      },
      {
        path: 'situaciones/:id',
        loadComponent: () => import('@features/situaciones/pages/situacion-detalle/situacion-detalle').then((m) => m.SituacionDetalle),
      },
      {
        path: 'datos',
        loadComponent: () => import('@features/reglas/pages/datos-lista/datos-lista').then((m) => m.DatosLista),
      },
      {
        path: 'datos/nuevo',
        canActivate: [conPermiso('REG/REG/MOD')],
        loadComponent: () => import('@features/reglas/pages/dato-formulario/dato-formulario').then((m) => m.DatoFormulario),
      },
      {
        path: 'datos/:id',
        loadComponent: () => import('@features/reglas/pages/dato-formulario/dato-formulario').then((m) => m.DatoFormulario),
      },
      {
        path: 'categorias',
        loadComponent: () => import('@features/categorias/pages/categorias-lista/categorias-lista').then((m) => m.CategoriasLista),
      },
      {
        path: 'categorias/nueva',
        canActivate: [conPermiso('REG/REG/MOD')],
        loadComponent: () =>
          import('@features/categorias/pages/categoria-formulario/categoria-formulario').then((m) => m.CategoriaFormulario),
      },
      {
        path: 'categorias/:id',
        loadComponent: () =>
          import('@features/categorias/pages/categoria-formulario/categoria-formulario').then((m) => m.CategoriaFormulario),
      },
      {
        path: 'normas',
        loadComponent: () => import('@features/normas/pages/normas-lista/normas-lista').then((m) => m.NormasLista),
      },
      {
        path: 'normas/nueva',
        canActivate: [conPermiso('REG/REG/MOD')],
        loadComponent: () => import('@features/normas/pages/norma-formulario/norma-formulario').then((m) => m.NormaFormulario),
      },
      {
        path: 'normas/:id',
        loadComponent: () => import('@features/normas/pages/norma-formulario/norma-formulario').then((m) => m.NormaFormulario),
      },
      {
        path: 'alcances',
        loadComponent: () => import('@features/alcances/pages/alcances-lista/alcances-lista').then((m) => m.AlcancesLista),
      },
      {
        path: 'alcances/nuevo',
        canActivate: [conPermiso('REG/REG/MOD')],
        loadComponent: () => import('@features/alcances/pages/alcance-formulario/alcance-formulario').then((m) => m.AlcanceFormulario),
      },
      {
        path: 'alcances/:id',
        loadComponent: () => import('@features/alcances/pages/alcance-formulario/alcance-formulario').then((m) => m.AlcanceFormulario),
      },
      {
        path: 'feriados',
        loadComponent: () => import('@features/feriados/pages/feriados-lista/feriados-lista').then((m) => m.FeriadosLista),
      },
      {
        path: 'feriados/nuevo',
        canActivate: [conPermiso('REG/REG/MOD')],
        loadComponent: () => import('@features/feriados/pages/feriado-formulario/feriado-formulario').then((m) => m.FeriadoFormulario),
      },
      {
        path: 'feriados/:id',
        loadComponent: () => import('@features/feriados/pages/feriado-formulario/feriado-formulario').then((m) => m.FeriadoFormulario),
      },
      {
        path: 'por-aprobar',
        canActivate: [conPermiso('REG/REG/APR', 'REG/REG/PUB')],
        loadComponent: () => import('@features/reglas/pages/por-aprobar/por-aprobar').then((m) => m.PorAprobar),
      },
      {
        path: 'bitacora',
        canActivate: [conPermiso('AUD/BIT/CON')],
        loadComponent: () => import('@features/bitacora/pages/bitacora/bitacora').then((m) => m.Bitacora),
      },
    ],
  },
  { path: '**', redirectTo: 'procesos' },
];
