import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { CurrentUserService } from '../../service/current-user-service';

interface ReceiptLine {
  qty: string;
  label: string;
  tax: string;
  price: string;
}

interface Step {
  number: string;
  title: string;
  text: string;
}

interface Feature {
  label: string;
  text: string;
}

/** Landing page shown at the application root. */
@Component({
  selector: 'app-startpage',
  imports: [RouterLink],
  templateUrl: './startpage.html',
  styleUrl: './startpage.css',
})
export class Startpage {
  private readonly currentUserService = inject(CurrentUserService);

  // The CTAs below route to /login instead while nobody is signed in
  readonly currentUser = this.currentUserService.currentUser;

  // Static demo content for the hero's receipt visual (mirrors the real invoice preview's layout
  // and columns - Anz./Bezeichnung/USt./Gesamt - just with placeholder data).
  readonly receiptLines: ReceiptLine[] = [
    { qty: '1', label: 'Kaffee to go', tax: '20%', price: '3,20' },
    { qty: '1', label: 'Buttercroissant', tax: '10%', price: '2,90' },
    { qty: '2', label: 'Mineralwasser 0,33l', tax: '20%', price: '4,40' },
  ];

  readonly receiptTotal = '10,50';

  readonly steps: Step[] = [
    {
      number: '01',
      title: 'QR-Code scannen',
      text: 'An der Kasse erscheint statt des Papierbons ein QR-Code auf dem Bildschirm.'
    },
    {
      number: '02',
      title: 'Beleg ansehen',
      text: 'Der gescannte Code öffnet die Rechnung direkt im Browser - fertig personalisiert.'
    },
    {
      number: '03',
      title: 'Speichern & teilen',
      text: 'Als PDF herunterladen oder per WhatsApp und E-Mail weiterleiten - ganz ohne Papier.'
    },
  ];

  readonly features: Feature[] = [
    {
      label: 'INDIVIDUELLES BRANDING',
      text: 'Logo, Firmeninformationen, Akzentfarbe und eigene Textbausteine.'
    },
    {
      label: 'RKSV-KONFORM',
      text: 'Die fiskalrechtliche Signatur bleibt als verifizierbarer QR-Code erhalten.'
    },
    {
      label: 'PAPIERLOS & NACHHALTIG',
      text: 'Kein Bonpapier, kein Verblassen, kein Verlust.'
    },
  ];
}
