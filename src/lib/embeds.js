import { EmbedBuilder } from 'discord.js';

export function basicEmbed(title, description) {
  return new EmbedBuilder().setTitle(title).setDescription(description).setColor(0x36c5f0).setTimestamp();
}

export function errorEmbed(message) {
  return new EmbedBuilder().setTitle('⚠️ Something went sideways').setDescription(message).setColor(0xff5555);
}

export function codeBlock(text) {
  return '```text\n' + text.slice(0, 3900) + '\n```';
}
