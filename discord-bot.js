require('dotenv').config();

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
const notifyCommand=new SlashCommandBuilder()
  .setName('appnotis')
  .setDescription('Skicka en appnotis till alla användare som aktiverat notiser')
  .addStringOption(option=>option
    .setName('meddelande')
    .setDescription('Texten som ska visas i appnotisen')
    .setRequired(true))
  .addStringOption(option=>option
    .setName('titel')
    .setDescription('Rubriken i appnotisen')
    .setRequired(false));

async function registerCommands() {
  const rest=new REST({version:'10'}).setToken(token);
  if(guildId) {
    await rest.put(Routes.applicationGuildCommands(clientId,guildId),{body:[command.toJSON(),notifyCommand.toJSON()]});
  } else {
    await rest.put(Routes.applicationCommands(clientId),{body:[command.toJSON(),notifyCommand.toJSON()]});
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
  if(interaction.commandName==='appnotis'){
    try{
      await interaction.deferReply();
    }catch(error){
      console.error('Could not acknowledge app notification command:',error);
      return;
    }
    const title=interaction.options.getString('titel')||'Sounders';
    const notificationText=interaction.options.getString('meddelande');
    const notifyUrl=(process.env.NOTIFY_API_URL||'https://www.soundersapp.se/api/push');
    const secret=process.env.NOTIFY_API_SECRET;
    if(!secret){
      await interaction.editReply('Meddelandet kunde inte skickas: `NOTIFY_API_SECRET` saknas i botens miljö.');
      return;
    }
    try{
      const response=await fetch(notifyUrl,{
        method:'POST',
        headers:{'Content-Type':'application/json',Authorization:'Bearer '+secret},
        body:JSON.stringify({action:'notify',title,body:notificationText,url:'https://www.soundersapp.se/'}),
      });
      const result=await response.json().catch(()=>({}));
      if(response.status===401){
        throw new Error('NOTIFY_API_SECRET i botens .env matchar inte värdet i Vercel-projektet som publicerar www.soundersapp.se. Synka värdena och starta om boten.');
      }
      if(response.status===503&&result.error?.includes('NOTIFY_API_SECRET')){
        throw new Error('NOTIFY_API_SECRET saknas i Vercel-projektet som publicerar www.soundersapp.se.');
      }
      if(!response.ok)throw new Error(result.error||'Notifieringstjänsten svarade med '+response.status+'.');
      if(!Number.isSafeInteger(result.sent)||!Number.isSafeInteger(result.total)||!Number.isSafeInteger(result.failed)){
        throw new Error('Notifieringstjänsten returnerade inget giltigt prenumerationsresultat. Kontrollera att appen är uppdaterad.');
      }
      if(result.total===0){
        await interaction.editReply('Ingen enhet är registrerad för appnotiser ännu (**0 prenumeranter**). Öppna appen på mobilen → Mer → Appnotiser → Aktivera appnotiser. Om aviseringar är blockerade behöver du först tillåta dem i telefonens inställningar.');
      }else if(result.sent===0){
        await interaction.editReply('Hittade **'+result.total+'** prenumerationer, men ingen notis kunde levereras ('+result.failed+' misslyckade). Kontrollera att VAPID-nycklarna i driftsmiljön är samma som när enheten prenumererade.'+(result.removed?' '+result.removed+' utgångna prenumerationer togs bort.':''));
      }else{
        await interaction.editReply('Appnotisen levererades till **'+result.sent+' av '+result.total+'** prenumeranter.'+(result.failed?' '+result.failed+' leveranser misslyckades.':'')+(result.removed?' '+result.removed+' utgångna prenumerationer togs bort.':''));
      }
    }catch(error){
      console.error('Could not send app notification:',error);
      await interaction.editReply('Kunde inte skicka appnotisen: '+error.message);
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
