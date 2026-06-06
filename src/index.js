import 'dotenv/config';
import { Client, Collection, Events, GatewayIntentBits } from 'discord.js';
import { commands, handleSubmitComponent, handleSubmitModal } from './commands/index.js';
import { errorEmbed } from './lib/embeds.js';

const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.commands = new Collection();
for (const cmd of commands) client.commands.set(cmd.data.name, cmd);

client.once(Events.ClientReady, c => console.log(`Logged in as ${c.user.tag}`));

client.on(Events.InteractionCreate, async interaction => {
  try {
    if (interaction.isChatInputCommand()) {
      const command = client.commands.get(interaction.commandName);
      if (!command) return;
      await command.execute(interaction);
      return;
    }

    if (interaction.isButton() || interaction.isStringSelectMenu()) {
      await handleSubmitComponent(interaction);
      return;
    }

    if (interaction.isModalSubmit()) {
      await handleSubmitModal(interaction);
      return;
    }
  } catch (err) {
    console.error(err);
    const payload = { embeds: [errorEmbed(err.message || 'Unknown error')] };
    if (interaction.deferred || interaction.replied) await interaction.editReply(payload);
    else await interaction.reply({ ...payload, ephemeral: true });
  }
});

if (!process.env.DISCORD_TOKEN) throw new Error('Missing DISCORD_TOKEN in .env');
client.login(process.env.DISCORD_TOKEN);
