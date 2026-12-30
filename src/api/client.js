const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');

function buildQuery(params = {}) {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([key, val]) => {
    if (val === undefined || val === null || val === '') return;
    if (Array.isArray(val)) {
      if (val.length > 0) qs.set(key, val.join(','));
    } else {
      qs.set(key, String(val));
    }
  });
  const str = qs.toString();
  return str ? `?${str}` : '';
}

async function apiGet(path, params = {}) {
  const url = `${API_BASE}${path}${buildQuery(params)}`;
  const res = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error) msg = errBody.error;
    } catch {
      // ignore non-JSON errors
    }
    throw new Error(msg);
  }
  return res.json();
}

export const api = {
  meta: () => apiGet('/api/dashboard/meta'),
  filters: () => apiGet('/api/dashboard/filters'),
  kpis: (filters) => apiGet('/api/dashboard/kpis', filters),
  trend: (filters) => apiGet('/api/dashboard/trend', filters),
  zoneTrend: (filters) => apiGet('/api/dashboard/zone-trend', filters),
  hubs: (params) => apiGet('/api/dashboard/hubs', params),
  statuses: (filters) => apiGet('/api/dashboard/statuses', filters),
  statusTrend: (filters) => apiGet('/api/dashboard/status-trend', filters),
  unmapped: (range) => apiGet('/api/dashboard/unmapped', range),
  ingestExcel: async (file, reportDate, adminKey) => {
    const form = new FormData();
    form.append('file', file);
    form.append('report_date', reportDate);
    const res = await fetch(`${API_BASE}/api/internal/ingest-excel`, {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'X-Admin-Key': adminKey || '',
      },
      body: form,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Upload failed (${res.status})`);
    }
    return data;
  },
  triggerIngest: async (body, adminKey) => {
    const res = await fetch(`${API_BASE}/api/internal/trigger-ingest`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
        'X-Admin-Key': adminKey || '',
      },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error || `Trigger failed (${res.status})`);
    }
    return data;
  },
};
