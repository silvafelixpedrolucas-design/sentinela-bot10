
require('dotenv').config();

const {
  Client,
  GatewayIntentBits,
  REST,
  Routes,
  SlashCommandBuilder,
  PermissionFlagsBits,
  EmbedBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent
  ]
});

const PREFIX = '!';
const avisos = new Map();

const comandos = [
  new SlashCommandBuilder()
    .setName('ping')
    .setDescription('Verifica a conexão do Sentinela'),

  new SlashCommandBuilder()
    .setName('ajuda')
    .setDescription('Mostra os comandos disponíveis'),

  new SlashCommandBuilder()
    .setName('clear')
    .setDescription('Apaga mensagens')
    .addIntegerOption(o => o.setName('quantidade').setDescription('Quantidade de mensagens').setRequired(true).setMinValue(1).setMaxValue(100))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageMessages),

  new SlashCommandBuilder()
    .setName('kick')
    .setDescription('Expulsa um membro')
    .addUserOption(o => o.setName('usuario').setDescription('Membro').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo')),

  new SlashCommandBuilder()
    .setName('ban')
    .setDescription('Bane um membro')
    .addUserOption(o => o.setName('usuario').setDescription('Membro').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo')),

  new SlashCommandBuilder()
    .setName('mute')
    .setDescription('Silencia um membro temporariamente')
    .addUserOption(o => o.setName('usuario').setDescription('Membro').setRequired(true))
    .addIntegerOption(o => o.setName('minutos').setDescription('Duração em minutos').setRequired(true).setMinValue(1).setMaxValue(40320))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo')),

  new SlashCommandBuilder()
    .setName('unmute')
    .setDescription('Retira o silêncio de um membro')
    .addUserOption(o => o.setName('usuario').setDescription('Membro').setRequired(true)),

  new SlashCommandBuilder()
    .setName('warn')
    .setDescription('Adiciona um aviso a um membro')
    .addUserOption(o => o.setName('usuario').setDescription('Membro').setRequired(true))
    .addStringOption(o => o.setName('motivo').setDescription('Motivo').setRequired(true)),

  new SlashCommandBuilder()
    .setName('avisos')
    .setDescription('Consulta os avisos de um membro')
    .addUserOption(o => o.setName('usuario').setDescription('Membro').setRequired(true)),

  new SlashCommandBuilder()
    .setName('lock')
    .setDescription('Tranca o canal atual'),

  new SlashCommandBuilder()
    .setName('unlock')
    .setDescription('Destranca o canal atual'),

  new SlashCommandBuilder()
    .setName('slowmode')
    .setDescription('Altera o modo lento do canal')
    .addIntegerOption(o => o.setName('segundos').setDescription('Segundos entre mensagens').setRequired(true).setMinValue(0).setMaxValue(21600))
].map(c => c.toJSON());

async function registrarComandos() {
  const rest = new REST({ version: '10' }).setToken(process.env.DISCORD_TOKEN);

  const rota = process.env.GUILD_ID
    ? Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID)
    : Routes.applicationCommands(process.env.CLIENT_ID);

  await rest.put(rota, { body: comandos });
  console.log('Comandos registrados.');
}

async function registrarLog(guild, titulo, descricao) {
  if (!process.env.LOG_CHANNEL_ID) return;

  try {
    const canal = await guild.channels.fetch(process.env.LOG_CHANNEL_ID);
    if (!canal || !canal.isTextBased()) return;

    const embed = new EmbedBuilder()
      .setColor(0x14532d)
      .setTitle(titulo)
      .setDescription(descricao)
      .setTimestamp();

    await canal.send({ embeds: [embed] });
  } catch (erro) {
    console.log('Não foi possível enviar o registro:', erro.message);
  }
}

function temPermissao(interaction, permissao) {
  return interaction.memberPermissions?.has(permissao);
}

async function buscarMembro(guild, user) {
  return guild.members.fetch(user.id).catch(() => null);
}

async function verificarAlvo(interaction, alvo) {
  const autor = await interaction.guild.members.fetch(interaction.user.id);

  if (alvo.id === interaction.user.id) {
    return 'Você não pode aplicar essa ação em si mesmo.';
  }

  if (alvo.id === interaction.guild.ownerId) {
    return 'Não é possível aplicar essa ação no dono do servidor.';
  }

  if (
    interaction.user.id !== interaction.guild.ownerId &&
    alvo.roles.highest.comparePositionTo(autor.roles.highest) >= 0
  ) {
    return 'Você não pode moderar alguém com cargo igual ou superior ao seu.';
  }

  if (
    alvo.roles.highest.comparePositionTo(interaction.guild.members.me.roles.highest) >= 0
  ) {
    return 'Meu cargo precisa estar acima do cargo desse membro.';
  }

  return null;
}

client.once('ready', async () => {
  console.log('============================');
  console.log('SENTINELA ONLINE');
  console.log(`Conectado como ${client.user.tag}`);
  console.log('============================');

  try {
    await registrarComandos();
  } catch (erro) {
    console.error('Erro ao registrar comandos:', erro);
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isChatInputCommand()) return;

  const { commandName, guild } = interaction;

  try {
    if (commandName === 'ping') {
      return interaction.reply({
        content: `🏓 Pong! Latência: ${client.ws.ping}ms`,
        ephemeral: true
      });
    }

    if (commandName === 'ajuda') {
      const embed = new EmbedBuilder()
        .setColor(0x14532d)
        .setTitle('SENTINELA | CENTRAL DE COMANDOS')
        .setDescription(
          '**GERAIS**\n' +
          '`/ping` - Verificar conexão\n' +
          '`/ajuda` - Mostrar comandos\n\n' +
          '**MODERAÇÃO**\n' +
          '`/clear` - Apagar mensagens\n' +
          '`/kick` - Expulsar membro\n' +
          '`/ban` - Banir membro\n' +
          '`/mute` - Silenciar membro\n' +
          '`/unmute` - Retirar silêncio\n' +
          '`/warn` - Aplicar aviso\n' +
          '`/avisos` - Consultar avisos\n\n' +
          '**CANAL**\n' +
          '`/lock` - Trancar canal\n' +
          '`/unlock` - Destrancar canal\n' +
          '`/slowmode` - Alterar modo lento'
        )
        .setFooter({ text: 'Sentinela • Sistema de segurança' });

      return interaction.reply({ embeds: [embed], ephemeral: true });
    }

    if (commandName === 'clear') {
      if (!temPermissao(interaction, PermissionFlagsBits.ManageMessages)) {
        return interaction.reply({ content: 'Você não tem permissão para isso.', ephemeral: true });
      }

      const quantidade = interaction.options.getInteger('quantidade');

      if (!interaction.channel.bulkDelete) {
        return interaction.reply({ content: 'Este canal não permite apagar mensagens em massa.', ephemeral: true });
      }

      const apagadas = await interaction.channel.bulkDelete(quantidade, true);

      await interaction.reply({
        content: `${apagadas.size} mensagens apagadas.`,
        ephemeral: true
      });

      await registrarLog(guild, 'Mensagens apagadas', `${interaction.user.tag} apagou ${apagadas.size} mensagens.`);
      return;
    }

    if (commandName === 'kick' || commandName === 'ban') {
      const permissao = commandName === 'kick'
        ? PermissionFlagsBits.KickMembers
        : PermissionFlagsBits.BanMembers;

      if (!temPermissao(interaction, permissao)) {
        return interaction.reply({ content: 'Você não tem permissão para isso.', ephemeral: true });
      }

      const usuario = interaction.options.getUser('usuario');
      const motivo = interaction.options.getString('motivo') || 'Não informado';
      const alvo = await buscarMembro(guild, usuario);

      if (!alvo) {
        return interaction.reply({ content: 'Membro não encontrado no servidor.', ephemeral: true });
      }

      const erroAlvo = await verificarAlvo(interaction, alvo);

      if (erroAlvo) {
        return interaction.reply({ content: erroAlvo, ephemeral: true });
      }

      if (commandName === 'kick') {
        if (!alvo.kickable) {
          return interaction.reply({ content: 'Não consigo expulsar esse membro.', ephemeral: true });
        }

        await alvo.kick(motivo);
        await interaction.reply({ content: `👢 ${usuario.tag} foi expulso. Motivo: ${motivo}` });
        await registrarLog(guild, 'Membro expulso', `${usuario.tag}\nResponsável: ${interaction.user.tag}\nMotivo: ${motivo}`);
      } else {
        if (!alvo.bannable) {
          return interaction.reply({ content: 'Não consigo banir esse membro.', ephemeral: true });
        }

        await alvo.ban({ reason: motivo });
        await interaction.reply({ content: `🔨 ${usuario.tag} foi banido. Motivo: ${motivo}` });
        await registrarLog(guild, 'Membro banido', `${usuario.tag}\nResponsável: ${interaction.user.tag}\nMotivo: ${motivo}`);
      }

      return;
    }

    if (commandName === 'mute' || commandName === 'unmute') {
      if (!temPermissao(interaction, PermissionFlagsBits.ModerateMembers)) {
        return interaction.reply({ content: 'Você não tem permissão para isso.', ephemeral: true });
      }

      const usuario = interaction.options.getUser('usuario');
      const alvo = await buscarMembro(guild, usuario);

      if (!alvo) {
        return interaction.reply({ content: 'Membro não encontrado.', ephemeral: true });
      }

      const erroAlvo = await verificarAlvo(interaction, alvo);

      if (erroAlvo) {
        return interaction.reply({ content: erroAlvo, ephemeral: true });
      }

      if (!alvo.moderatable) {
        return interaction.reply({ content: 'Não consigo alterar o silêncio desse membro.', ephemeral: true });
      }

      if (commandName === 'mute') {
        const minutos = interaction.options.getInteger('minutos');
        const motivo = interaction.options.getString('motivo') || 'Não informado';

        await alvo.timeout(minutos * 60 * 1000, motivo);

        await interaction.reply({
          content: `🔇 ${usuario.tag} foi silenciado por ${minutos} minutos.`
        });

        await registrarLog(guild, 'Membro silenciado', `${usuario.tag}\nDuração: ${minutos} minutos\nMotivo: ${motivo}`);
      } else {
        await alvo.timeout(null);

        await interaction.reply({
          content: `🔊 O silêncio de ${usuario.tag} foi retirado.`
        });

        await registrarLog(guild, 'Silêncio retirado', `${usuario.tag}\nResponsável: ${interaction.user.tag}`);
      }

      return;
    }

    if (commandName === 'warn') {
      if (!temPermissao(interaction, PermissionFlagsBits.ModerateMembers)) {
        return interaction.reply({ content: 'Você não tem permissão para isso.', ephemeral: true });
      }

      const usuario = interaction.options.getUser('usuario');
      const motivo = interaction.options.getString('motivo');
      const chave = `${guild.id}-${usuario.id}`;

      if (!avisos.has(chave)) avisos.set(chave, []);

      avisos.get(chave).push({
        motivo,
        moderador: interaction.user.tag,
        data: new Date().toLocaleString('pt-BR')
      });

      await interaction.reply({
        content: `⚠️ ${usuario.tag} recebeu um aviso.\nMotivo: ${motivo}`
      });

      await registrarLog(guild, 'Aviso aplicado', `${usuario.tag}\nMotivo: ${motivo}\nResponsável: ${interaction.user.tag}`);
      return;
    }

    if (commandName === 'avisos') {
      const usuario = interaction.options.getUser('usuario');
      const lista = avisos.get(`${guild.id}-${usuario.id}`) || [];

      if (lista.length === 0) {
        return interaction.reply({ content: `${usuario.tag} não possui avisos registrados.`, ephemeral: true });
      }

      const descricao = lista.map((a, i) =>
        `**${i + 1}.** ${a.motivo}\nResponsável: ${a.moderador}\nData: ${a.data}`
      ).join('\n\n');

      return interaction.reply({
        embeds: [
          new EmbedBuilder()
            .setColor(0xf59e0b)
            .setTitle(`Avisos de ${usuario.tag}`)
            .setDescription(descricao)
        ],
        ephemeral: true
      });
    }

    if (commandName === 'lock' || commandName === 'unlock') {
      if (!temPermissao(interaction, PermissionFlagsBits.ManageChannels)) {
        return interaction.reply({ content: 'Você não tem permissão para isso.', ephemeral: true });
      }

      const trancar = commandName === 'lock';

      await interaction.channel.permissionOverwrites.edit(guild.roles.everyone, {
        SendMessages: !trancar
      });

      await interaction.reply({
        content: trancar ? '🔒 Canal trancado.' : '🔓 Canal destrancado.'
      });

      await registrarLog(guild, trancar ? 'Canal trancado' : 'Canal destrancado', `Canal: ${interaction.channel.name}\nResponsável: ${interaction.user.tag}`);
      return;
    }

    if (commandName === 'slowmode') {
      if (!temPermissao(interaction, PermissionFlagsBits.ManageChannels)) {
        return interaction.reply({ content: 'Você não tem permissão para isso.', ephemeral: true });
      }

      const segundos = interaction.options.getInteger('segundos');

      await interaction.channel.setRateLimitPerUser(segundos);

      return interaction.reply({
        content: segundos === 0
          ? 'Modo lento desativado.'
          : `Modo lento definido para ${segundos} segundos.`
      });
    }
  } catch (erro) {
    console.error('Erro no comando:', erro);

    const resposta = {
      content: 'Ocorreu um erro ao executar o comando. Verifique minhas permissões.',
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(resposta).catch(() => {});
    } else {
      await interaction.reply(resposta).catch(() => {});
    }
  }
});

client.on('messageCreate', async message => {
  if (message.author.bot || !message.guild) return;
  if (!message.content.startsWith(PREFIX)) return;

  const args = message.content.slice(PREFIX.length).trim().split(/ +/);
  const comando = args.shift()?.toLowerCase();

  if (comando === 'ping') {
    return message.reply(`🏓 Pong! ${client.ws.ping}ms`);
  }

  if (comando === 'ajuda') {
    return message.reply(
      '**SENTINELA | COMANDOS**\n' +
      '`!ping` - Ver conexão\n' +
      '`!ajuda` - Ajuda\n' +
      '`!limpar quantidade` - Apagar mensagens\n' +
      '`!expulsar @membro` - Expulsar membro\n' +
      '`!banir @membro` - Banir membro'
    );
  }

  if (comando === 'limpar') {
    if (!message.member.permissions.has(PermissionFlagsBits.ManageMessages)) {
      return message.reply('Você não tem permissão.');
    }

    const quantidade = Number(args[0]);

    if (!Number.isInteger(quantidade) || quantidade < 1 || quantidade > 100) {
      return message.reply('Informe uma quantidade entre 1 e 100.');
    }

    const apagadas = await message.channel.bulkDelete(quantidade, true);
    const aviso = await message.channel.send(`${apagadas.size} mensagens apagadas.`);
    setTimeout(() => aviso.delete().catch(() => {}), 4000);
    return;
  }

  if (comando === 'expulsar' || comando === 'banir') {
    const permissao = comando === 'expulsar'
      ? PermissionFlagsBits.KickMembers
      : PermissionFlagsBits.BanMembers;

    if (!message.member.permissions.has(permissao)) {
      return message.reply('Você não tem permissão.');
    }

    const usuario = message.mentions.users.first();

    if (!usuario) {
      return message.reply('Mencione um membro.');
    }

    const alvo = await buscarMembro(message.guild, usuario);

    if (!alvo) {
      return message.reply('Membro não encontrado.');
    }

    const autor = message.member;

    if (
      usuario.id === message.author.id ||
      usuario.id === message.guild.ownerId ||
      (message.author.id !== message.guild.ownerId &&
        alvo.roles.highest.comparePositionTo(autor.roles.highest) >= 0) ||
      alvo.roles.highest.comparePositionTo(message.guild.members.me.roles.highest) >= 0
    ) {
      return message.reply('Não posso aplicar essa ação nesse membro. Verifique a hierarquia dos cargos.');
    }

    const motivo = args.slice(1).join(' ') || 'Não informado';

    try {
      if (comando === 'expulsar') {
        if (!alvo.kickable) return message.reply('Não consigo expulsar esse membro.');
        await alvo.kick(motivo);
        await message.reply(`${usuario.tag} foi expulso. Motivo: ${motivo}`);
      } else {
        if (!alvo.bannable) return message.reply('Não consigo banir esse membro.');
        await alvo.ban({ reason: motivo });
        await message.reply(`${usuario.tag} foi banido. Motivo: ${motivo}`);
      }

      await registrarLog(
        message.guild,
        comando === 'expulsar' ? 'Membro expulso' : 'Membro banido',
        `${usuario.tag}\nResponsável: ${message.author.tag}\nMotivo: ${motivo}`
      );
    } catch (erro) {
      console.error(erro);
      await message.reply('Não foi possível executar essa ação.');
    }
  }
});

client.on('error', erro => {
  console.error('Erro do Discord:', erro);
});

process.on('unhandledRejection', erro => {
  console.error('Erro não tratado:', erro);
});

if (!process.env.DISCORD_TOKEN || !process.env.CLIENT_ID) {
  console.error('Configure DISCORD_TOKEN e CLIENT_ID nas variáveis de ambiente.');
  process.exit(1);
}

client.login(process.env.DISCORD_TOKEN);
