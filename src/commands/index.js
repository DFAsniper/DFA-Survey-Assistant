import {
  SlashCommandBuilder,
  PermissionFlagsBits,
  ChannelType,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  StringSelectMenuBuilder
} from 'discord.js';
import { getStats, searchSystems, recentSystems, validateGlyph, decodeGlyph, checkDuplicate } from '../lib/haven.js';
import { getGuildSettings, setGuildSettings } from '../lib/storage.js';
import { basicEmbed, errorEmbed, codeBlock } from '../lib/embeds.js';
import { formatSystemEntry, formatPlanetEntry } from '../lib/formatters.js';

const surveySessions = new Map();
const sessionKey = interaction => `${interaction.guildId}:${interaction.user.id}`;

function textInput(id, label, style = TextInputStyle.Short, required = true, placeholder = '') {
  return new ActionRowBuilder().addComponents(
    new TextInputBuilder()
      .setCustomId(id)
      .setLabel(label)
      .setStyle(style)
      .setRequired(required)
      .setPlaceholder(placeholder)
  );
}

function submitChoiceRows() {
  return [
    new ActionRowBuilder().addComponents(
      new StringSelectMenuBuilder()
        .setCustomId('submit:choose')
        .setPlaceholder('Choose what you are submitting')
        .addOptions(
          { label: 'Planet / Moon', value: 'planet', emoji: '🪐', description: 'Quick planet or moon survey report' },
          { label: 'System', value: 'system', emoji: '🌌', description: 'System-only report or full system survey' }
        )
    )
  ];
}

function systemModeRows() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('submit:system:report').setLabel('Report System Only').setEmoji('🌌').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('submit:system:full').setLabel('Full System Survey').setEmoji('📋').setStyle(ButtonStyle.Success)
    )
  ];
}

function fullSurveyRows() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('submit:full:add_planet').setLabel('Add Planet').setEmoji('➕').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('submit:full:add_moon').setLabel('Add Moon').setEmoji('🌙').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('submit:full:finish').setLabel('Finish Survey').setEmoji('✅').setStyle(ButtonStyle.Success),
      new ButtonBuilder().setCustomId('submit:full:cancel').setLabel('Cancel').setEmoji('🗑️').setStyle(ButtonStyle.Danger)
    )
  ];
}

function planetModal(customId, title = 'Planet / Moon Submission') {
  return new ModalBuilder()
    .setCustomId(customId)
    .setTitle(title)
    .addComponents(
      textInput('planet_name', 'Planet / Moon Name', TextInputStyle.Short, true, 'Ihull'),
      textInput('planet_type', 'Planet Type', TextInputStyle.Short, true, 'Fungal Planet / Freezing Moon'),
      textInput('resources', 'Resources', TextInputStyle.Paragraph, true, 'Salt, Gold, Copper'),
      textInput('conditions', 'Weather | Sentinels | Flora | Fauna', TextInputStyle.Paragraph, true, 'Crimson Heat | Attentive | Unusual | Lost'),
      textInput('sky_notes', 'Sky Colour + Notes', TextInputStyle.Paragraph, false, 'Pale yellow-green sky. Notes...')
    );
}

function systemIdentityModal(customId, title = 'System Identity') {
  return new ModalBuilder()
    .setCustomId(customId)
    .setTitle(title)
    .addComponents(
      textInput('system_name', 'System Name', TextInputStyle.Short, true, 'Errhagit'),
      textInput('star_spectral', 'Star Color | Spectral Class', TextInputStyle.Short, true, 'Red | F0'),
      textInput('body_counts', 'Number of Planets | Moons', TextInputStyle.Short, true, '3 | 1'),
      textInput('glyphs', 'System Glyphs', TextInputStyle.Short, false, 'Use attached glyph banner / 123456789ABC'),
      textInput('coordinates', 'System Coordinates', TextInputStyle.Short, false, 'Euclid, ~710,581 LY from Galactic Core')
    );
}

function systemDetailsModal(customId, title = 'System Details') {
  return new ModalBuilder()
    .setCustomId(customId)
    .setTitle(title)
    .addComponents(
      textInput('economy_type', 'Economy Type', TextInputStyle.Short, true, 'Advanced Materials'),
      textInput('economy_tier', 'Economy Level / Tier', TextInputStyle.Short, true, 'Comfortable'),
      textInput('dominant_lifeform', 'Dominant Lifeform', TextInputStyle.Short, true, 'Korvax'),
      textInput('conflict_level', 'Conflict Level', TextInputStyle.Short, true, 'High'),
      textInput('description', 'Description', TextInputStyle.Paragraph, false, 'Compact red-star survey system...')
    );
}

function systemContinueRows(mode) {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId(`submit:system:details:${mode}`)
        .setLabel('Continue to System Details')
        .setEmoji('➡️')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('submit:system:cancel')
        .setLabel('Cancel')
        .setEmoji('🗑️')
        .setStyle(ButtonStyle.Danger)
    )
  ];
}

function parsePiped(value = '', expected = 3) {
  const parts = value.split('|').map(s => s.trim()).filter(Boolean);
  while (parts.length < expected) parts.push('Unknown');
  return parts;
}

function parseConditions(value = '') {
  const [weather, sentinel_level, flora, fauna] = parsePiped(value, 4);
  return { weather, sentinel_level, flora, fauna };
}

function parseSkyNotes(value = '') {
  const [sky_colour, ...noteParts] = value.split('|').map(s => s.trim());
  return { sky_colour: sky_colour || 'Unknown', notes: noteParts.join(' | ') || value || 'No notes provided.' };
}

async function publishOrReply(interaction, content) {
  const settings = await getGuildSettings(interaction.guildId);
  const channelId = settings.announcement_channel_id;
  if (channelId) {
    const channel = await interaction.client.channels.fetch(channelId).catch(() => null);
    if (channel?.isTextBased()) {
      await channel.send(codeBlock(content));
      return interaction.reply({ content: `✅ Posted to <#${channelId}>`, ephemeral: true });
    }
  }
  return interaction.reply(codeBlock(content));
}

function systemIdentityFromModal(interaction) {
  const [star_color, spectral_class] = parsePiped(interaction.fields.getTextInputValue('star_spectral'), 2);
  const [planet_count, moon_count] = parsePiped(interaction.fields.getTextInputValue('body_counts'), 2);
  return {
    system_name: interaction.fields.getTextInputValue('system_name'),
    star_color,
    spectral_class,
    planet_count,
    moon_count,
    body_count: `${planet_count} Planets / ${moon_count} Moons`,
    glyphs: interaction.fields.getTextInputValue('glyphs') || '[Use attached glyph banner]',
    coordinates: interaction.fields.getTextInputValue('coordinates') || 'Unknown'
  };
}

function systemDetailsFromModal(interaction) {
  return {
    economy_type: interaction.fields.getTextInputValue('economy_type'),
    economy_tier: interaction.fields.getTextInputValue('economy_tier'),
    dominant_lifeform: interaction.fields.getTextInputValue('dominant_lifeform'),
    conflict_level: interaction.fields.getTextInputValue('conflict_level'),
    description: interaction.fields.getTextInputValue('description') || 'No description provided.'
  };
}

async function planetDataFromModal(interaction, forcedKind = 'Planet') {
  const defaults = await getGuildSettings(interaction.guildId);
  const conditions = parseConditions(interaction.fields.getTextInputValue('conditions'));
  const skyNotes = parseSkyNotes(interaction.fields.getTextInputValue('sky_notes') || '');
  return {
    planet_name: interaction.fields.getTextInputValue('planet_name'),
    planet_type: interaction.fields.getTextInputValue('planet_type'),
    resources: interaction.fields.getTextInputValue('resources'),
    galaxy: defaults.default_galaxy,
    discovered_by: defaults.community_tag || 'DFA',
    ...conditions,
    ...skyNotes,
    kind: forcedKind
  };
}

export async function handleSubmitComponent(interaction) {
  if (!interaction.customId?.startsWith('submit:')) return;

  if (interaction.isStringSelectMenu() && interaction.customId === 'submit:choose') {
    const choice = interaction.values[0];
    if (choice === 'planet') return interaction.showModal(planetModal('submit:modal:planet', 'Planet / Moon Submission'));
    if (choice === 'system') return interaction.update({ content: 'System submission selected. Are you reporting the system only, or doing a full system survey?', components: systemModeRows(), embeds: [] });
  }

  if (interaction.customId === 'submit:system:report') return interaction.showModal(systemIdentityModal('submit:modal:system_report_step1', 'System Report - Identity'));
  if (interaction.customId === 'submit:system:full') return interaction.showModal(systemIdentityModal('submit:modal:system_full_step1', 'Full Survey - System Identity'));

  if (interaction.customId === 'submit:system:details:report') return interaction.showModal(systemDetailsModal('submit:modal:system_report_step2', 'System Report - Details'));
  if (interaction.customId === 'submit:system:details:full') return interaction.showModal(systemDetailsModal('submit:modal:system_full_step2', 'Full Survey - System Details'));
  if (interaction.customId === 'submit:system:cancel') {
    surveySessions.delete(key);
    return interaction.update({ content: '🗑️ System submission cancelled.', components: [], embeds: [] });
  }

  const key = sessionKey(interaction);
  const session = surveySessions.get(key);

  if (interaction.customId === 'submit:full:add_planet') {
    if (!session) return interaction.reply({ content: 'No active full system survey. Start with `/submit` first.', ephemeral: true });
    return interaction.showModal(planetModal('submit:modal:full_planet', 'Add Planet to Full Survey'));
  }

  if (interaction.customId === 'submit:full:add_moon') {
    if (!session) return interaction.reply({ content: 'No active full system survey. Start with `/submit` first.', ephemeral: true });
    return interaction.showModal(planetModal('submit:modal:full_moon', 'Add Moon to Full Survey'));
  }

  if (interaction.customId === 'submit:full:finish') {
    if (!session) return interaction.reply({ content: 'No active full system survey to finish.', ephemeral: true });
    const bodyText = session.bodies.map((body, i) => `${body.kind?.toUpperCase() || 'PLANET'} ENTRY - ${body.planet_name}\n\n${formatPlanetEntry(body)}`).join('\n\n═══════════════════════════════════════\n\n');
    const finalText = `${formatSystemEntry({ ...session.system, body_count: `${session.bodies.length} Surveyed Bodies` })}\n\n═══════════════════════════════════════\n\n${bodyText || 'No planets/moons added.'}`;
    surveySessions.delete(key);
    return publishOrReply(interaction, finalText);
  }

  if (interaction.customId === 'submit:full:cancel') {
    surveySessions.delete(key);
    return interaction.update({ content: '🗑️ Full system survey cancelled.', components: [], embeds: [] });
  }
}

export async function handleSubmitModal(interaction) {
  if (!interaction.customId?.startsWith('submit:modal:')) return;

  if (interaction.customId === 'submit:modal:planet') {
    const data = await planetDataFromModal(interaction);
    return publishOrReply(interaction, formatPlanetEntry(data));
  }

  if (interaction.customId === 'submit:modal:system_report_step1' || interaction.customId === 'submit:modal:system_full_step1') {
    const mode = interaction.customId.includes('system_full') ? 'full' : 'report';
    const identity = systemIdentityFromModal(interaction);
    surveySessions.set(sessionKey(interaction), { mode, system: identity, bodies: [] });
    return interaction.reply({
      content: `✅ Saved identity info for **${identity.system_name}**. Continue to system details.`,
      components: systemContinueRows(mode),
      ephemeral: true
    });
  }

  if (interaction.customId === 'submit:modal:system_report_step2') {
    const key = sessionKey(interaction);
    const session = surveySessions.get(key);
    if (!session) return interaction.reply({ content: 'No active system report. Start with `/submit` first.', ephemeral: true });
    const data = { ...session.system, ...systemDetailsFromModal(interaction) };
    surveySessions.delete(key);
    return publishOrReply(interaction, formatSystemEntry(data));
  }

  if (interaction.customId === 'submit:modal:system_full_step2') {
    const key = sessionKey(interaction);
    const session = surveySessions.get(key);
    if (!session) return interaction.reply({ content: 'No active full system survey. Start with `/submit` first.', ephemeral: true });
    const data = { ...session.system, ...systemDetailsFromModal(interaction) };
    surveySessions.set(key, { mode: 'full', system: data, bodies: [] });
    return interaction.reply({
      content: `📋 Full survey started for **${data.system_name}**. Add planets/moons, then hit **Finish Survey** when complete.`,
      components: fullSurveyRows(),
      ephemeral: true
    });
  }

  if (interaction.customId === 'submit:modal:full_planet' || interaction.customId === 'submit:modal:full_moon') {
    const key = sessionKey(interaction);
    const session = surveySessions.get(key);
    if (!session) return interaction.reply({ content: 'No active full system survey. Start with `/submit` first.', ephemeral: true });
    const kind = interaction.customId.endsWith('full_moon') ? 'Moon' : 'Planet';
    const data = await planetDataFromModal(interaction, kind);
    session.bodies.push(data);
    surveySessions.set(key, session);
    return interaction.reply({
      content: `✅ Added **${data.planet_name}** as ${kind} ${session.bodies.length}. Add another body or finish the survey.`,
      components: fullSurveyRows(),
      ephemeral: true
    });
  }
}

export const commands = [
  {
    data: new SlashCommandBuilder().setName('ping').setDescription('Check if the bot is alive.'),
    async execute(interaction) { await interaction.reply('DFA Survey Assistant online. 🚀'); }
  },
  {
    data: new SlashCommandBuilder()
      .setName('submit')
      .setDescription('Guided survey submission for a planet/moon or system.')
      .addStringOption(o => o.setName('type').setDescription('What are you submitting?').addChoices(
        { name: 'Planet / Moon', value: 'planet' },
        { name: 'System', value: 'system' }
      )),
    async execute(interaction) {
      const type = interaction.options.getString('type');
      if (type === 'planet') return interaction.showModal(planetModal('submit:modal:planet', 'Planet / Moon Submission'));
      if (type === 'system') return interaction.reply({ content: 'System submission selected. Are you reporting the system only, or doing a full system survey?', components: systemModeRows(), ephemeral: true });
      await interaction.reply({ content: 'What would you like to submit?', components: submitChoiceRows(), ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName('stats').setDescription('Show Haven public stats.'),
    async execute(interaction) {
      await interaction.deferReply();
      try {
        const data = await getStats();
        const lines = Object.entries(data).slice(0, 12).map(([k,v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`);
        await interaction.editReply({ embeds: [basicEmbed('📊 Haven Stats', codeBlock(lines.join('\n')))] });
      } catch (e) { await interaction.editReply({ embeds: [errorEmbed(e.message)] }); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('search').setDescription('Search Haven systems.').addStringOption(o=>o.setName('query').setDescription('System name, glyph code, galaxy, or description').setRequired(true)).addIntegerOption(o=>o.setName('limit').setDescription('Max results').setMinValue(1).setMaxValue(10)),
    async execute(interaction) {
      await interaction.deferReply();
      try {
        const q = interaction.options.getString('query');
        const limit = interaction.options.getInteger('limit') || 5;
        const data = await searchSystems(q, limit);
        const results = data.results || [];
        if (!results.length) return interaction.editReply('No matching systems found.');
        const text = results.map((s,i)=>`${i+1}. ${s.name} | ${s.glyph_code} | ${s.galaxy}/${s.reality}\n   ${s.star_type || '?'} star • ${s.economy_type || '?'} • Conflict: ${s.conflict_level || '?'} • Community: ${s.discord_tag || '?'}`).join('\n\n');
        await interaction.editReply({ embeds: [basicEmbed(`🔎 Haven Search: ${q}`, codeBlock(text))] });
      } catch (e) { await interaction.editReply({ embeds: [errorEmbed(e.message)] }); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('recent').setDescription('Show recently added/modified Haven systems.').addIntegerOption(o=>o.setName('limit').setDescription('Max results').setMinValue(1).setMaxValue(10)),
    async execute(interaction) {
      await interaction.deferReply();
      try {
        const limit = interaction.options.getInteger('limit') || 5;
        const data = await recentSystems(limit);
        const list = data.systems || data.results || data || [];
        const arr = Array.isArray(list) ? list : [];
        if (!arr.length) return interaction.editReply('No recent systems returned.');
        const text = arr.slice(0, limit).map((s,i)=>`${i+1}. ${s.name || s.system_name || 'Unknown'} | ${s.glyph_code || '?'} | ${s.galaxy || '?'}\n   Community: ${s.discord_tag || '?'} • Planets: ${s.planet_count ?? '?'}`).join('\n\n');
        await interaction.editReply({ embeds: [basicEmbed('🛰️ Recent Haven Systems', codeBlock(text))] });
      } catch (e) { await interaction.editReply({ embeds: [errorEmbed(e.message)] }); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('validate-glyph').setDescription('Validate a 12-character Haven glyph code.').addStringOption(o=>o.setName('glyph').setDescription('12-character hex glyph code').setRequired(true)),
    async execute(interaction) {
      await interaction.deferReply();
      try {
        const glyph = interaction.options.getString('glyph').toUpperCase().replace(/[^0-9A-F]/g, '');
        const data = await validateGlyph(glyph);
        await interaction.editReply({ embeds: [basicEmbed(data.valid ? '✅ Glyph Valid' : '❌ Glyph Invalid', codeBlock(JSON.stringify({ glyph, ...data }, null, 2)))] });
      } catch (e) { await interaction.editReply({ embeds: [errorEmbed(e.message)] }); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('decode-glyph').setDescription('Decode a 12-character Haven glyph code to coordinate data.').addStringOption(o=>o.setName('glyph').setDescription('12-character hex glyph code').setRequired(true)),
    async execute(interaction) {
      await interaction.deferReply();
      try {
        const glyph = interaction.options.getString('glyph').toUpperCase().replace(/[^0-9A-F]/g, '');
        const data = await decodeGlyph(glyph);
        await interaction.editReply({ embeds: [basicEmbed('🧭 Glyph Decode', codeBlock(JSON.stringify({ glyph, ...data }, null, 2)))] });
      } catch (e) { await interaction.editReply({ embeds: [errorEmbed(e.message)] }); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('check-duplicate').setDescription('API key required: check whether a system is already charted.').addStringOption(o=>o.setName('glyph').setDescription('12-character hex glyph code').setRequired(true)).addStringOption(o=>o.setName('galaxy').setDescription('Galaxy name')).addStringOption(o=>o.setName('reality').setDescription('Normal or Permadeath').addChoices({name:'Normal', value:'Normal'}, {name:'Permadeath', value:'Permadeath'})),
    async execute(interaction) {
      await interaction.deferReply();
      try {
        const defaults = await getGuildSettings(interaction.guildId);
        const glyph = interaction.options.getString('glyph').toUpperCase().replace(/[^0-9A-F]/g, '');
        const galaxy = interaction.options.getString('galaxy') || defaults.default_galaxy;
        const reality = interaction.options.getString('reality') || defaults.default_reality;
        const data = await checkDuplicate(glyph, galaxy, reality);
        await interaction.editReply({ embeds: [basicEmbed(data.exists ? '⚠️ Already Charted/Pending' : '✅ Available', codeBlock(JSON.stringify({ glyph, galaxy, reality, ...data }, null, 2)))] });
      } catch (e) { await interaction.editReply({ embeds: [errorEmbed(e.message)] }); }
    }
  },
  {
    data: new SlashCommandBuilder().setName('setup').setDescription('Set this server’s Haven/DOS defaults.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild).addStringOption(o=>o.setName('community_tag').setDescription('Example: DOS, DFA, Haven, personal')).addStringOption(o=>o.setName('default_galaxy').setDescription('Default galaxy').setAutocomplete(false)).addStringOption(o=>o.setName('default_reality').setDescription('Default reality').addChoices({name:'Normal', value:'Normal'}, {name:'Permadeath', value:'Permadeath'})).addChannelOption(o=>o.setName('announcement_channel').setDescription('Survey announcement/log channel').addChannelTypes(ChannelType.GuildText)),
    async execute(interaction) {
      const updates = {};
      const tag = interaction.options.getString('community_tag');
      const galaxy = interaction.options.getString('default_galaxy');
      const reality = interaction.options.getString('default_reality');
      const channel = interaction.options.getChannel('announcement_channel');
      if (tag) updates.community_tag = tag;
      if (galaxy) updates.default_galaxy = galaxy;
      if (reality) updates.default_reality = reality;
      if (channel) updates.announcement_channel_id = channel.id;
      const saved = await setGuildSettings(interaction.guildId, updates);
      await interaction.reply({ embeds: [basicEmbed('⚙️ Server Settings Saved', codeBlock(JSON.stringify(saved, null, 2)))], ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName('settings').setDescription('View this server’s Haven/DOS defaults.'),
    async execute(interaction) {
      const settings = await getGuildSettings(interaction.guildId);
      await interaction.reply({ embeds: [basicEmbed('⚙️ Server Settings', codeBlock(JSON.stringify(settings, null, 2)))], ephemeral: true });
    }
  },
  {
    data: new SlashCommandBuilder().setName('format-system').setDescription('Create a DOS-style system entry.').addStringOption(o=>o.setName('system_name').setDescription('System name').setRequired(true)).addStringOption(o=>o.setName('star_color').setDescription('Example: Red Stellar Region')).addStringOption(o=>o.setName('economy_type').setDescription('Example: Advanced Materials')).addStringOption(o=>o.setName('economy_tier').setDescription('Example: Comfortable')).addStringOption(o=>o.setName('conflict_level').setDescription('Example: High')).addStringOption(o=>o.setName('dominant_lifeform').setDescription('Korvax/Gek/Vy\'keen/etc')).addStringOption(o=>o.setName('spectral_class').setDescription('Example: F0')).addStringOption(o=>o.setName('body_count').setDescription('Example: 3 Planets / 1 Moon')).addStringOption(o=>o.setName('coordinates').setDescription('Example: Euclid, ~710,581 LY from Galactic Core')).addStringOption(o=>o.setName('description').setDescription('Optional description')),
    async execute(interaction) {
      const data = Object.fromEntries(interaction.options.data.map(o=>[o.name, o.value]));
      await interaction.reply(codeBlock(formatSystemEntry(data)));
    }
  },
  {
    data: new SlashCommandBuilder().setName('format-planet').setDescription('Create a DOS-style planet/moon entry.').addStringOption(o=>o.setName('planet_name').setDescription('Planet/moon name').setRequired(true)).addStringOption(o=>o.setName('discovered_by').setDescription('Discoverer')).addStringOption(o=>o.setName('planet_type').setDescription('Planet type')).addStringOption(o=>o.setName('galaxy').setDescription('Galaxy')).addStringOption(o=>o.setName('distance').setDescription('Distance from Aurelis Prime')).addStringOption(o=>o.setName('glyphs').setDescription('Glyph code or "Use attached glyph banner"')).addStringOption(o=>o.setName('resources').setDescription('Resources')).addStringOption(o=>o.setName('weather').setDescription('Weather')).addStringOption(o=>o.setName('sentinel_level').setDescription('Sentinel level')).addStringOption(o=>o.setName('flora').setDescription('Flora level')).addStringOption(o=>o.setName('fauna').setDescription('Fauna level')).addStringOption(o=>o.setName('sky_colour').setDescription('Sky colour')).addStringOption(o=>o.setName('notes').setDescription('Short notes')),
    async execute(interaction) {
      const defaults = await getGuildSettings(interaction.guildId);
      const data = { galaxy: defaults.default_galaxy, discovered_by: defaults.community_tag || 'DFA', ...Object.fromEntries(interaction.options.data.map(o=>[o.name, o.value])) };
      await interaction.reply(codeBlock(formatPlanetEntry(data)));
    }
  }
];
