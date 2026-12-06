import { bootstrapApplication } from '@angular/platform-browser';
import { quitarComillasGuardadas } from '@core/almacenamiento/almacenamiento.util';
import { appConfig } from './app/app.config';
import { App } from './app/app';

quitarComillasGuardadas();

bootstrapApplication(App, appConfig).catch((err) => console.error(err));
