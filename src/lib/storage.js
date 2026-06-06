import { promises as fs } from 'fs';
import path from 'path';

const DATA_DIR = path.resolve('data');
const GUILDS_FILE = path.join(DATA_DIR, 'guilds.json');

async function ensureFile() {
  await fs.mkdir(DATA_DIR, { recursive: true });
  try {
    await fs.access(GUILDS_FILE);
  } catch {
    await fs.writeFile(GUILDS_FILE, JSON.stringify({}, null, 2));
  }
}

export async function getGuildSettings(guildId) {
  await ensureFile();
  const raw = await fs.readFile(GUILDS_FILE, 'utf8');
  const all = JSON.parse(raw || '{}');
  return all[guildId] || {
    community_tag: 'personal',
    default_galaxy: 'Euclid',
    default_reality: 'Normal',
    announcement_channel_id: null
  };
}

export async function setGuildSettings(guildId, updates) {
  await ensureFile();
  const raw = await fs.readFile(GUILDS_FILE, 'utf8');
  const all = JSON.parse(raw || '{}');
  all[guildId] = { ...(all[guildId] || {}), ...updates };
  await fs.writeFile(GUILDS_FILE, JSON.stringify(all, null, 2));
  return all[guildId];
}
