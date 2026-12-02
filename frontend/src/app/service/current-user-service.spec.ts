import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { CurrentUserService } from './current-user-service';
import { ApiService } from './api-service';
import { UserCreatePayload } from '../core/models/user-create-payload';

describe('CurrentUserService', () => {
  let apiService: {
    login: ReturnType<typeof vi.fn>;
    registerUser: ReturnType<typeof vi.fn>;
    getAllUsers: ReturnType<typeof vi.fn>;
  };

  function createService(): CurrentUserService {
    apiService = {
      login: vi.fn(),
      registerUser: vi.fn(),
      getAllUsers: vi.fn(),
    };

    TestBed.configureTestingModule({
      providers: [{ provide: ApiService, useValue: apiService }],
    });

    return TestBed.inject(CurrentUserService);
  }

  beforeEach(() => {
    sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('starts signed out when nothing is cached in sessionStorage', () => {
    const service = createService();
    expect(service.currentUser()).toBeNull();
  });

  it('restores the signed-in user from sessionStorage on startup', () => {
    sessionStorage.setItem('currentUserId', '7');
    sessionStorage.setItem('currentUserName', 'Max Mustermann');
    sessionStorage.setItem('currentUserEmail', 'max@example.com');

    const service = createService();

    expect(service.currentUser()).toEqual({ id: 7, name: 'Max Mustermann', email: 'max@example.com' });
  });

  it('login() signs the user in and caches the account', () => {
    const service = createService();
    const user = { id: 3, name: 'Erika Muster', email: 'erika@example.com' };
    apiService.login.mockReturnValue(of(user));

    service.login('Erika Muster', 'erika@example.com').subscribe();

    expect(apiService.login).toHaveBeenCalledWith('Erika Muster', 'erika@example.com');
    expect(service.currentUser()).toEqual(user);
    expect(sessionStorage.getItem('currentUserId')).toBe('3');
    expect(sessionStorage.getItem('currentUserName')).toBe('Erika Muster');
    expect(sessionStorage.getItem('currentUserEmail')).toBe('erika@example.com');
  });

  it('register() creates the account and signs it in right away', () => {
    const service = createService();
    const user = { id: 9, name: 'Neuer User', email: 'neu@example.com' };
    apiService.registerUser.mockReturnValue(of(user));
    const payload: UserCreatePayload = {
      name: 'Neuer User',
      email: 'neu@example.com',
      company: {
        logo: '', name: 'Muster GmbH', street: 'Musterstraße', houseNumber: '1',
        city: 'Steyr', postalCode: '4400', country: 'AUT',
        website: '', email: '', phone: '', additionalText: '', taxNumber: '', vatId: '',
      },
      accentColor: '#ff701a',
    };

    service.register(payload).subscribe();

    expect(apiService.registerUser).toHaveBeenCalledWith(payload);
    expect(service.currentUser()).toEqual(user);
  });

  it('logout() clears the signed-in user and its cache', () => {
    const service = createService();
    apiService.login.mockReturnValue(of({ id: 1, name: 'A', email: 'a@example.com' }));
    service.login('A', 'a@example.com').subscribe();
    expect(service.currentUser()).not.toBeNull();

    service.logout();

    expect(service.currentUser()).toBeNull();
    expect(sessionStorage.getItem('currentUserId')).toBeNull();
    expect(sessionStorage.getItem('currentUserName')).toBeNull();
    expect(sessionStorage.getItem('currentUserEmail')).toBeNull();
  });

  describe('resolveCurrentUserId()', () => {
    it('returns the signed-in user id without calling the backend', () => {
      const service = createService();
      apiService.login.mockReturnValue(of({ id: 5, name: 'A', email: 'a@example.com' }));
      service.login('A', 'a@example.com').subscribe();

      service.resolveCurrentUserId().subscribe(id => {
        expect(id).toBe(5);
      });

      expect(apiService.getAllUsers).not.toHaveBeenCalled();
    });

    it('falls back to the first user in the database when nobody is signed in', () => {
      const service = createService();
      apiService.getAllUsers.mockReturnValue(of([{ id: 42, name: 'Fallback', email: 'fallback@example.com' }]));

      service.resolveCurrentUserId().subscribe(id => {
        expect(id).toBe(42);
      });

      expect(apiService.getAllUsers).toHaveBeenCalled();
    });
  });
});
