const {
  Client,
  GatewayIntentBits,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionsBitField
} = require('discord.js');

const config = require('../config.json');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildVoiceStates
  ]
});

// ===== ESTADO =====
let fila = [];
let filaMsg = null;
let inicioFila = null;
let ready = [];
let modo = '5v5';
let callsAtivas = [];
let partidaAtiva = false;

// ===== MODOS =====
const MODOS = {
  "5v5": {
    max: 10,
    limites: { goleiro: 2, zagueiro: 4, meio: 2, atacante: 2, sa: 2 }
  },
  "3v3": {
    max: 6,
    limites: { goleiro: 2, zagueiro: 2, meio: 0, atacante: 2, sa: 2 }
  }
};

// ===== NOMES =====
const nomes = {
  goleiro: '🧤 Goleiro',
  zagueiro: '🛡 Zagueiro',
  meio: '🎯 Meio',
  atacante: '⚽ Atacante',
  sa: '🔥 Segundo Atacante (SA)'
};

// ===== PAINEL =====
function painel() {
  const cont = pos => fila.filter(p => p.posicao === pos).length;

  const tempo = inicioFila
    ? Math.floor((Date.now() - inicioFila) / 1000) + 's'
    : '0s';

  const lista = fila.length
    ? fila.map(p => `👤 __${p.username}__ - ${nomes[p.posicao]}`).join('\n')
    : 'Nenhum jogador';

  return new EmbedBuilder()
    .setTitle(`🔥 FACEIT HUB (${modo})`)
    .setDescription(lista)
    .addFields(
      { name: '👥 Jogadores', value: `${fila.length}/${MODOS[modo].max}` },
      { name: '⏱ Tempo', value: tempo },
      { name: '🧤 Goleiros', value: `${cont('goleiro')}/${MODOS[modo].limites.goleiro}`, inline: true },
      { name: '🛡 Zagueiros', value: `${cont('zagueiro')}/${MODOS[modo].limites.zagueiro}`, inline: true },
      { name: '🎯 Meio', value: `${cont('meio')}/${MODOS[modo].limites.meio}`, inline: true },
      { name: '⚽ Atacantes', value: `${cont('atacante')}/${MODOS[modo].limites.atacante}`, inline: true },
      { name: '🔥 SA', value: `${cont('sa')}/${MODOS[modo].limites.sa}`, inline: true }
    )
    .setColor(0x00ff00);
}

// ===== BOTÕES =====
function botoes() {
  return [
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('goleiro').setLabel('🧤').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('zagueiro').setLabel('🛡').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('meio').setLabel('🎯').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('atacante').setLabel('⚽').setStyle(ButtonStyle.Primary),
      new ButtonBuilder().setCustomId('sa').setLabel('🔥 SA').setStyle(ButtonStyle.Success)
    ),
    new ActionRowBuilder().addComponents(
      new ButtonBuilder().setCustomId('sair').setLabel('❌').setStyle(ButtonStyle.Danger),
      new ButtonBuilder().setCustomId('fechar').setLabel('🔒 Mod').setStyle(ButtonStyle.Secondary)
    )
  ];
}

// ===== ATUALIZAR =====
async function atualizar() {
  if (!filaMsg) return;
  await filaMsg.edit({ embeds: [painel()], components: botoes() });
}

// ===== TIMES =====
function montarTimes() {
  const shuffle = arr => arr.sort(() => Math.random() - 0.5);

  const gk = shuffle(fila.filter(p => p.posicao === 'goleiro'));
  const zag = shuffle(fila.filter(p => p.posicao === 'zagueiro'));
  const mid = shuffle(fila.filter(p => p.posicao === 'meio'));

  const atk = shuffle([
    ...fila.filter(p => p.posicao === 'atacante'),
    ...fila.filter(p => p.posicao === 'sa')
  ]);

  let t1 = [], t2 = [];

  if (modo === '5v5') {
    t1 = [gk[0], zag[0], zag[1], mid[0], atk[0]];
    t2 = [gk[1], zag[2], zag[3], mid[1], atk[1]];
  } else {
    t1 = [gk[0], zag[0], atk[0]];
    t2 = [gk[1], zag[1], atk[1]];
  }

  return { t1, t2 };
}

// ===== CALL SYSTEM =====
async function criarCalls(guild, t1, t2) {
  partidaAtiva = true;

  const call1 = await guild.channels.create({
    name: '🔵 Time 1',
    type: 2
  });

  const call2 = await guild.channels.create({
    name: '🔴 Time 2',
    type: 2
  });

  callsAtivas = [call1, call2];

  for (const p of [...t1, ...t2]) {
    try {
      const member = await guild.members.fetch(p.id);

      if (member.voice.channel) {
        if (t1.includes(p)) {
          await member.voice.setChannel(call1);
        } else {
          await member.voice.setChannel(call2);
        }
      }
    } catch {}
  }
}

// ===== FINALIZAR =====
async function finalizarPartida() {
  partidaAtiva = false;

  for (const ch of callsAtivas) {
    try {
      await ch.delete();
    } catch {}
  }

  callsAtivas = [];
}

// ===== READY CHECK =====
async function iniciarReady(channel) {
  ready = [];

  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId('ready').setLabel('✅ PRONTO').setStyle(ButtonStyle.Success)
  );

  await channel.send({ content: '🚨 READY CHECK', components: [row] });

  setTimeout(() => {
    if (ready.length < MODOS[modo].max) {
      channel.send('❌ Cancelado');
      fila = [];
      atualizar();
    }
  }, 20000);
}

// ===== READY =====
client.once('clientReady', () => {
  console.log('🔥 FACEIT HUB ONLINE');
});

// ===== COMANDOS =====
client.on('messageCreate', async msg => {
  if (msg.author.bot) return;

  if (msg.content === '!startfila') modo = '5v5';
  if (msg.content === '!startfila3v3') modo = '3v3';

  if (msg.content.startsWith('!startfila')) {
    fila = [];
    inicioFila = Date.now();

    filaMsg = await msg.channel.send({
      embeds: [painel()],
      components: botoes()
    });
  }

  if (msg.content === '!end') {
    if (!msg.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return msg.reply('❌ Sem permissão');
    }

    await finalizarPartida();
    msg.reply('🏁 Partida finalizada + calls deletadas');
  }
});

// ===== INTERAÇÕES =====
client.on('interactionCreate', async i => {
  if (!i.isButton()) return;

  const user = i.user;
  const id = i.customId;

  if (modo === '3v3' && id === 'meio') {
    return i.reply({ content: '❌ Sem meio no 3v3', ephemeral: true });
  }

  if (id === 'ready') {
    if (!ready.includes(user.id)) ready.push(user.id);

    if (ready.length === MODOS[modo].max) {
      const { t1, t2 } = montarTimes();

      const texto = `
🏆 TIMES (${modo})

🔵 TIME 1
${t1.map(p => `${p.username} - ${nomes[p.posicao]}`).join('\n')}

🔴 TIME 2
${t2.map(p => `${p.username} - ${nomes[p.posicao]}`).join('\n')}
`;

      i.channel.send(texto);

      [...t1, ...t2].forEach(async p => {
        try {
          const u = await client.users.fetch(p.id);
          u.send(texto);
        } catch {}
      });

      await criarCalls(i.guild, t1, t2);

      fila = [];
      atualizar();
    }

    return i.reply({ content: '✅ Confirmado', ephemeral: true });
  }

  if (id === 'fechar') {
    if (!i.member.permissions.has(PermissionsBitField.Flags.Administrator)) {
      return i.reply({ content: '❌ Apenas mod', ephemeral: true });
    }

    fila = [];
    atualizar();
    return i.reply('🔒');
  }

  if (id === 'sair') {
    fila = fila.filter(p => p.id !== user.id);
    atualizar();
    return i.reply({ content: '❌ Saiu', ephemeral: true });
  }

  if (fila.find(p => p.id === user.id)) {
    return i.reply({ content: '⚠️ Já está na fila', ephemeral: true });
  }

  const count = fila.filter(p => p.posicao === id).length;
  if (MODOS[modo].limites[id] !== undefined && count >= MODOS[modo].limites[id]) {
    return i.reply({ content: '🚫 Posição cheia', ephemeral: true });
  }

  if (fila.length >= MODOS[modo].max) {
    return i.reply({ content: '🚫 Fila cheia', ephemeral: true });
  }

  fila.push({ id: user.id, username: user.username, posicao: id });

  atualizar();

  if (fila.length === MODOS[modo].max) {
    i.channel.send('🔥 Fila completa!');
    iniciarReady(i.channel);
  }

  i.reply({
    content: `✅ Você entrou como **${nomes[id]}**`,
    ephemeral: true
  });
});

client.login(config.token);