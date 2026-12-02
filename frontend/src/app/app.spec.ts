import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';

import { App } from './app';

@Component({ template: '' })
class FakePageComponent {}

function signIn(): { id: number; name: string; email: string } {
  const user = { id: 1, name: 'Max Mustermann', email: 'max.mustermann@bmd.at' };
  sessionStorage.setItem('currentUserId', String(user.id));
  sessionStorage.setItem('currentUserName', user.name);
  sessionStorage.setItem('currentUserEmail', user.email);
  return user;
}

describe('App', () => {
  beforeEach(async () => {
    sessionStorage.clear();

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideRouter([
          { path: '', component: FakePageComponent },
          { path: 'customize', component: FakePageComponent },
          { path: 'login', component: FakePageComponent },
          { path: 'invoice/:id', component: FakePageComponent },
        ]),
      ],
    }).compileComponents();
  });

  afterEach(() => {
    sessionStorage.clear();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    expect(fixture.componentInstance).toBeTruthy();
  });

  it('shows the navigation bar on regular routes', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/customize');
    fixture.detectChanges();

    expect(fixture.componentInstance.isNavVisible).toBe(true);
    expect(fixture.nativeElement.querySelector('nav.navbar')).toBeTruthy();
  });

  it('hides the navigation bar on invoice routes', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/invoice/123');
    fixture.detectChanges();

    expect(fixture.componentInstance.isNavVisible).toBe(false);
    expect(fixture.nativeElement.querySelector('nav.navbar')).toBeFalsy();
  });

  it('shows the navigation bar again after leaving an invoice route', async () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/invoice/123');
    await router.navigateByUrl('/');
    fixture.detectChanges();

    expect(fixture.componentInstance.isNavVisible).toBe(true);
  });

  it('still shows the profile button when nobody is signed in', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.componentInstance.currentUser()).toBeNull();
    expect(fixture.nativeElement.querySelector('.profile-button')).toBeTruthy();
  });

  it('shows an "Anmelden" entry in the profile menu when nobody is signed in', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    fixture.componentInstance.toggleProfileMenu();
    fixture.detectChanges();

    const menu: HTMLElement = fixture.nativeElement.querySelector('.profile-menu');
    expect(menu.textContent).toContain('Anmelden');
    expect(menu.querySelector('.profile-menu-user')).toBeFalsy();
  });

  it('hides "Personalisieren" and "Übersicht" from the nav while signed out', () => {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.nav-links')).toBeFalsy();
  });

  it('shows "Personalisieren" and "Übersicht" in the nav once signed in', () => {
    signIn();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const navLinksText: string = fixture.nativeElement.querySelector('.nav-links').textContent;
    expect(navLinksText).toContain('Personalisieren');
    expect(navLinksText).toContain('Übersicht');
  });

  it('opens the profile menu when the profile button is clicked', () => {
    signIn();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.profile-button');
    button.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.profileMenuOpen()).toBe(true);
    expect(fixture.nativeElement.querySelector('.profile-menu')).toBeTruthy();
  });

  it('shows the signed-in user in the profile menu', () => {
    const user = signIn();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    fixture.componentInstance.toggleProfileMenu();
    fixture.detectChanges();

    const menuText: string = fixture.nativeElement.querySelector('.profile-menu-user').textContent;
    expect(menuText).toContain(user.name);
    expect(menuText).toContain(user.email);
  });

  it('closes the profile menu on an outside click', () => {
    signIn();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    fixture.componentInstance.toggleProfileMenu();
    fixture.detectChanges();
    expect(fixture.componentInstance.profileMenuOpen()).toBe(true);

    document.body.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.profileMenuOpen()).toBe(false);
  });

  it('signs out, closes the profile menu and offers "Anmelden" again when "Abmelden" is clicked', () => {
    signIn();
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();

    fixture.componentInstance.toggleProfileMenu();
    fixture.detectChanges();

    const logoutButton: HTMLButtonElement = fixture.nativeElement.querySelector('.profile-menu-item');
    logoutButton.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.profileMenuOpen()).toBe(false);
    expect(fixture.componentInstance.currentUser()).toBeNull();

    fixture.componentInstance.toggleProfileMenu();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.profile-menu').textContent).toContain('Anmelden');
  });
});
