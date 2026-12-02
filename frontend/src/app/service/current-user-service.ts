import {inject, Injectable, signal} from '@angular/core';
import {map, Observable, of, tap} from 'rxjs';
import {ApiService} from './api-service';
import {UserSummaryDto} from '../core/models/user-summary-dto';
import {UserCreatePayload} from '../core/models/user-create-payload';

// keys under which the signed-in user is cached in sessionStorage, so a page reload doesn't sign
// the user back out
const CURRENT_USER_ID_KEY = 'currentUserId';
const CURRENT_USER_NAME_KEY = 'currentUserName';
const CURRENT_USER_EMAIL_KEY = 'currentUserEmail';

@Injectable({ providedIn: 'root' })
export class CurrentUserService {
  private http = inject(ApiService);

  // The signed-in user, restored from sessionStorage on startup; null if nobody is signed in.
  readonly currentUser = signal<UserSummaryDto | null>(this.readCachedUser());

  private readCachedUser(): UserSummaryDto | null {
    const id = sessionStorage.getItem(CURRENT_USER_ID_KEY);
    const name = sessionStorage.getItem(CURRENT_USER_NAME_KEY);
    const email = sessionStorage.getItem(CURRENT_USER_EMAIL_KEY);
    if (id === null || name === null || email === null) {
      return null;
    }
    return { id: Number(id), name, email };
  }

  private cacheUser(user: UserSummaryDto): void {
    sessionStorage.setItem(CURRENT_USER_ID_KEY, String(user.id));
    sessionStorage.setItem(CURRENT_USER_NAME_KEY, user.name);
    sessionStorage.setItem(CURRENT_USER_EMAIL_KEY, user.email);
    this.currentUser.set(user);
  }

  /** Signs in with name + email (no password) and caches the matching account as the current user. */
  login(name: string, email: string): Observable<UserSummaryDto> {
    return this.http.login(name, email).pipe(tap(user => this.cacheUser(user)));
  }

  /** Creates a new account (with its starter personalization) and signs it in right away. */
  register(payload: UserCreatePayload): Observable<UserSummaryDto> {
    return this.http.registerUser(payload).pipe(tap(user => this.cacheUser(user)));
  }

  /** Signs the current user out again. */
  logout(): void {
    sessionStorage.removeItem(CURRENT_USER_ID_KEY);
    sessionStorage.removeItem(CURRENT_USER_NAME_KEY);
    sessionStorage.removeItem(CURRENT_USER_EMAIL_KEY);
    this.currentUser.set(null);
  }

  // TODO: once routes are actually guarded behind sign-in, this fallback (taking the first user in
  // the database) can be removed - it only exists so pages built before the login flow (customize,
  // invoice-overview) keep working for now if nobody has explicitly signed in yet.
  resolveCurrentUserId(): Observable<number> {
    const signedIn = this.currentUser();
    if (signedIn !== null) {
      return of(signedIn.id);
    }

    return this.http.getAllUsers().pipe(map(users => users[0].id));
  }
}
