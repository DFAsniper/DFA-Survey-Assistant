import 'dotenv/config';
import { REST, Routes } from 'discord.js';
import { commands } from './commands/index.js';

if (!process.env.DISCORD_TOKEN) throw new Error('Missing DISCORD_TOKEN');
if (!process.env.DISCORD_CLIENT_ID) throw new Error('Missing DISCORD_CLIENT_ID');

const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);
const body = commands.map(c => c.data.toJSON());

const route = process.env.DISCORD_GUILD_ID
  ? Routes.applicationGuildCommands(process.env.DISCORD_CLIENT_ID, process.env.DISCORD_GUILD_ID)
  : Routes.applicationCommands(process.env.DISCORD_CLIENT_ID);

console.log(`Deploying ${body.length} commands...`);
await rest.put(route, { body });
console.log('Done.');
