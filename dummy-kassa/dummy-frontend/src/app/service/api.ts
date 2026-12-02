import {inject, Injectable} from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {TriggerResponse} from '../models/triggerResponse';

// Relative path, proxied to dummy-server by nginx (see docker/nginx.conf) - works
// regardless of the host/IP the app is actually served from.
const API_BASE = '/api';

@Injectable({ providedIn: 'root' })
export class ApiService {
  http = inject(HttpClient);

  // send invoice data
  createInvoice(id: number, personalizationCode: string | null) {
    let url = `${API_BASE}/trigger/${id}`;
    if (personalizationCode !== null && personalizationCode !== '') {
      url += `?personalizationCode=${encodeURIComponent(personalizationCode)}`;
    }
    return this.http.post<TriggerResponse>(url, null);
  }
}
