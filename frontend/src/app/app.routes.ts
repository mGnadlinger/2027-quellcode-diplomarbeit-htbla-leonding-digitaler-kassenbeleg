import {Routes} from '@angular/router';
import {Invoice} from './components/invoice/invoice';
import {ErrorPage} from './components/error-page/error-page';
import {Startpage} from './components/startpage/startpage';
import {Customize} from './components/customize/customize';
import {canDeactivateCustomize} from './components/customize/customize.guard';
import {InvoiceOverview} from './components/invoice-overview/invoice-overview';
import {Login} from './components/login/login';

export const routes: Routes = [
  // Digital receipt view for a specific invoice, e.g. opened via a shared link or QR code
  {
    path: 'invoice',
    component: Invoice,
    title: 'Invoice'
  },
  {
    path: 'customize',
    component: Customize,
    title: 'Personalisieren',
    canDeactivate: [canDeactivateCustomize]
  },
  {
    path: '',
    component: Startpage,
    title: 'Digitaler Kassenbeleg'
  },
  // Combined sign-in/sign-up window: /login defaults to sign-in, /register starts in sign-up mode
  {
    path: 'login',
    component: Login,
    title: 'Anmelden',
    data: { mode: 'signin' }
  },
  {
    path: 'register',
    component: Login,
    title: 'Registrieren',
    data: { mode: 'signup' }
  },
  // Personalization form for branding an invoice (logo, company info, accent color, custom elements)
  {
    path: 'invoice/:id',
    component: Invoice,
    title: 'Invoice'
  },
  {
    path: 'invoice-overview',
    component: InvoiceOverview,
    title: 'Übersicht'
  },
  {
    path: 'page-not-found',
    component: ErrorPage,
    title: '404'
  },
  // Wildcard fallback: any unmatched route also lands on the error page
  {
    path: '**',
    component: ErrorPage,
    title: '404'
  }
];
