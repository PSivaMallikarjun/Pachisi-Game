const API_BASE = import.meta.env.VITE_API_URL || '';

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.detail || `Request failed (${res.status})`);
  }
  return data;
}

export function createOnlineRoom(payload) {
  return request('/api/rooms/online', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function joinOnlineRoom(roomId, payload) {
  return request(`/api/rooms/${encodeURIComponent(roomId.trim().toUpperCase())}/join`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function createOfflineRoom(payload) {
  return request('/api/rooms/offline', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function updateLobbyConfig(roomId, payload) {
  return request(`/api/rooms/${encodeURIComponent(roomId)}/lobby`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export function getRoomState(roomId) {
  return request(`/api/rooms/${encodeURIComponent(roomId)}`);
}

export function buildWebSocketUrl(roomId, playerId) {
  if (API_BASE) {
    const wsBase = API_BASE.replace(/^http/i, 'ws');
    return `${wsBase}/ws/${encodeURIComponent(roomId)}?player_id=${encodeURIComponent(playerId || '')}`;
  }
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${proto}//${window.location.host}/ws/${encodeURIComponent(roomId)}?player_id=${encodeURIComponent(playerId || '')}`;
}
