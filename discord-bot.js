require('dotenv').config();

const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
const {Client,GatewayIntentBits,PermissionFlagsBits,REST,Routes,SlashCommandBuilder}=require('discord.js');

const token=process.env.DISCORD_BOT_TOKEN;
const clientId=process.env.DISCORD_CLIENT_ID;
const guildId=process.env.DISCORD_GUILD_ID;
const installsFile=process.env.SOUNDERS_INSTALLS_FILE||path.join(os.homedir(),'.sounders-app','installations.json');

if(!token||!clientId) {
  console.error('Sätt DISCORD_BOT_TOKEN och DISCORD_CLIENT_ID för att starta Discord-boten.');
  process.exit(1);
}

async function readInstallCount() {
  const apiUrl=process.env.SOUNDERS_API_URL||
    (process.env.SOUNDERS_SITE_URL?process.env.SOUNDERS_SITE_URL.replace(/\/+$/,'')+'/api/installs':'https://www.soundersapp.se/api/installs');
  try {
    const response=await fetch(apiUrl,{headers:{Accept:'application/json'},cache:'no-store'});
    if(!response.ok) throw new Error('Installation API returned '+response.status+'.');
    const body=await response.json();
    if(!Number.isSafeInteger(body.count)||body.count<0) throw new Error('Installation API returned an invalid count.');
    return body.count;
  } catch(apiError) {
    console.error('Could not read installation API, trying local file:',apiError.message);
  }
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
const messageCommand=new SlashCommandBuilder()
  .setName('meddelande')
  .setDescription('Visa ett meddelande i appen nästa gång användarna öppnar den')
  .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
  .addStringOption(option=>option
    .setName('text')
    .setDescription('Texten som visas i appen')
    .setMaxLength(1500)
    .setRequired(true))
  .addStringOption(option=>option
    .setName('rubrik')
    .setDescription('Valfri rubrik till rutan')
    .setMaxLength(100)
    .setRequired(false))
  .toJSON();

async function registerCommands() {
  const rest=new REST({version:'10'}).setToken(token);
  if(guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId,guildId),{body:[command.toJSON(),messageCommand]});
  } else {
    await rest.put(Routes.applicationCommands(clientId),{body:[command.toJSON(),messageCommand]});
  }
}

const client=new Client({intents:[GatewayIntentBits.Guilds]});
client.once('ready',()=>console.log('Discord-bot klar som '+client.user.tag));
client.on('error',error=>{
  console.error('Discord-klientfel:',error);
});
client.on('shardError',error=>{
  console.error('Discord-shardfel:',error);
});
client.on('interactionCreate',async interaction=>{
  if(!interaction.isChatInputCommand()) return;
  try{
  if(interaction.commandName==='nedladdningar') {
    try {
      await interaction.deferReply();
      const count=await readInstallCount();
      await interaction.editReply('Sounders-appen har installerats **'+count.toLocaleString('sv-SE')+'** gånger.');
    } catch(err) {
      console.error('Could not read installation count:',err);
      if(interaction.deferred) await interaction.editReply('Kunde inte läsa installationsräknaren just nu.');
    }
  }
  if(interaction.commandName==='meddelande'){
    try{
      await interaction.deferReply();
    }catch(error){
      console.error('Could not acknowledge app message command:',error);
      return;
    }
    const title=interaction.options.getString('rubrik')||'Meddelande från Sounders';
    const message=interaction.options.getString('text');
    const messageUrl=process.env.MESSAGE_API_URL||'https://www.soundersapp.se/api/message';
    const secret=process.env.NOTIFY_API_SECRET;
    if(!secret){
      await interaction.editReply('Meddelandet kunde inte publiceras: `NOTIFY_API_SECRET` saknas i botens miljö.');
      return;
    }
    try{
      const response=await fetch(messageUrl,{
        method:'POST',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},
        body:JSON.stringify({title,message}),
      });
      const result=await response.json().catch(()=>({}));
      if(response.status===401){
        throw new Error('Botens `NOTIFY_API_SECRET` godkändes inte av appens server. Kontrollera att samma värde används i botens `.env` och Vercels Production-miljö.');
      }
      if(response.status===503&&result.error?.includes('NOTIFY_API_SECRET')){
        throw new Error('`NOTIFY_API_SECRET` saknas i appens servermiljö.');
      }
      if(!response.ok)throw new Error(result.error||'Appens server svarade med '+response.status+'.');
      if(typeof result.announcement?.id!=='string')throw new Error('Appens server returnerade inget bekräftat meddelande.');
      await interaction.editReply('Meddelandet är publicerat. Det visas en gång per enhet nästa gång appen öppnas.');
    }catch(error){
      console.error('Could not publish app message:',error);
      await interaction.editReply('Kunde inte publicera appmeddelandet: '+error.message);
    }
  }
  }catch(error){
    if(error.code===10062){
      console.warn('Discord-interaktionen hade redan löpt ut.');
      return;
    }
    console.error('Discord-interaktionsfel:',error);
  }
});

registerCommands().then(()=>client.login(token)).catch(err=>{
  console.error('Kunde inte starta Discord-boten:',err);
  process.exit(1);
});
