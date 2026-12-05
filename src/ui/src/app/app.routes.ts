import { Routes } from '@angular/router';
import { MapPageComponent } from './modules/map/components/map-page/map-page.component';
import { PanelWindowComponent } from './modules/map/components/panel-window/panel-window.component';

export const routes: Routes = [
  { path: '', component: MapPageComponent },
  { path: 'panel/:panel', component: PanelWindowComponent },
];
