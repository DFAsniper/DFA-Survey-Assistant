import axios from 'axios';

const BASE_URL = process.env.HAVEN_BASE_URL || 'https://havenmap.online';

function client(auth = false) {
  const headers = {};
  if (auth && process.env.HAVEN_API_KEY) headers['X-API-Key'] = process.env.HAVEN_API_KEY;
  return axios.create({ baseURL: BASE_URL, headers, timeout: 12000 });
}

export async function getStats() {
  const { data } = await client().get('/api/stats');
  return data;
}

export async function searchSystems(q, limit = 10) {
  const { data } = await client().get('/api/systems/search', { params: { q, limit } });
  return data;
}

export async function recentSystems(limit = 10) {
  const { data } = await client().get('/api/systems/recent', { params: { limit } });
  return data;
}

export async function validateGlyph(glyph) {
  const { data } = await client().post('/api/validate_glyph', { glyph });
  return data;
}

export async function decodeGlyph(glyph) {
  const { data } = await client().post('/api/decode_glyph', { glyph });
  return data;
}

export async function checkDuplicate(glyph_code, galaxy = 'Euclid', reality = 'Normal') {
  if (!process.env.HAVEN_API_KEY) throw new Error('HAVEN_API_KEY is not set.');
  const { data } = await client(true).get('/api/check_duplicate', { params: { glyph_code, galaxy, reality } });
  return data;
}
