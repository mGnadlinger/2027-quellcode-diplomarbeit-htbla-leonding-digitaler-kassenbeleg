import {Routes} from '@angular/router';
import {CashRegister} from './pages/cash-register/cash-register';

export const routes: Routes = [
  {
    path: 'cash-register',
    component: CashRegister,
    title: 'Kasse',
  },
  {
    path: '',
    component: CashRegister,
    title: 'Kasse',
  },
];
