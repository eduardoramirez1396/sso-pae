import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { quitarComillasGuardadas } from './app/nucleo/persistencia';

quitarComillasGuardadas();

bootstrapApplication(App, appConfig)
  .catch((err) => console.error(err));
