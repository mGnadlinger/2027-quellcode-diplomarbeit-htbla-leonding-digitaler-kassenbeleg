import { CanDeactivateFn } from '@angular/router';
import { Customize } from './customize';

// Shows the unsaved-changes dialog before leaving the Personalisieren page, the same way it's
// already shown when switching between personalizations within the page (see Customize.canDeactivate()).
export const canDeactivateCustomize: CanDeactivateFn<Customize> = (component) => component.canDeactivate();
