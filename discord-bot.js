const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {Client,GatewayIntentBits,REST,Routes,SlashCommandBuilder}=require('discord.js');

const token=process.env.DISCORD_BOT_TOKEN;
const clientId=process.env.DISCORD_CLIENT_ID;
const guildId=process.env.DISCORD_GUILD_ID;
const installsFile=process.env.SOUNDERS_INSTALLS_FILE||path.join(os.homedir(),'.sounders-app','installations.json');

if(!token||!clientId) {
  console.error('Sätt DISCORD_BOT_TOKEN och DISCORD_CLIENT_ID för att starta Discord-boten.');
  process.exit(1);
}

async function readInstallCount() {
  try {
    const ids=JSON.parse(await fs.readFile(installsFile,'utf8'));
    return Array.isArray(ids)?ids.length:0;
  } catch(err) {
    if(err.code==='ENOENT') return 0;
    throw err;
  }
}

const command=new SlashCommandBuilder()
  .setName('nedladdningar')
  .setDescription('Visar hur många gånger Sounders-appen har installerats');

async function registerCommands() {
  const rest=new REST({version:'10'}).setToken(token);
  if(guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId,guildId),{body:[command.toJSON()]});
  } else {
    await rest.put(Routes.applicationCommands(clientId),{body:[command.toJSON()]});
  }
}

const client=new Client({intents:[GatewayIntentBits.Guilds]});
client.once('ready',()=>console.log('Discord-bot klar som '+client.user.tag));
client.on('interactionCreate',async interaction=>{
  if(!interaction.isChatInputCommand()) return;
  if(interaction.commandName==='nedladdningar') {
    await interaction.deferReply();
    try {
      const count=await readInstallCount();
      await interaction.editReply('Sounders-appen har installerats **'+count.toLocaleString('sv-SE')+'** gånger.');
    } catch(err) {
      console.error('Could not read installation count:',err);
      await interaction.editReply('Kunde inte läsa installationsräknaren just nu.');
    }
  }
});

registerCommands().then(()=>client.login(token)).catch(err=>{
  console.error('Kunde inte starta Discord-boten:',err);
  process.exit(1);
});
