const ICONS={home:'<path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z"/>',calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18M8 15h2m4 0h2"/>',users:'<circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2M16 5a3 3 0 0 1 0 6m5 9v-2a5 5 0 0 0-4-5"/>',heart:'<path d="M20.8 8.6c0 3.3-3.1 6.5-8.8 11.4C6.3 15.1 3.2 11.9 3.2 8.6A4.6 4.6 0 0 1 12 6.7a4.6 4.6 0 0 1 8.8 1.9Z"/>',more:'<circle cx="5" cy="12" r="1.5"/><circle cx="12" cy="12" r="1.5"/><circle cx="19" cy="12" r="1.5"/>',download:'<path d="M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4"/>',pin:'<path d="M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',search:'<circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4 4"/>',close:'<path d="m6 6 12 12M6 18 18 6"/>',mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',phone:'<path d="M7 3H4a1 1 0 0 0-1 1c0 9 8 17 17 17a1 1 0 0 0 1-1v-3l-5-2-2 2c-3-1-6-4-7-7l2-2z"/>',external:'<path d="M14 4h6v6m0-6-9 9M12 4H5v15h15v-7"/>',music:'<path d="M9 18V5l12-2v13M9 9l12-2"/><ellipse cx="6" cy="18" rx="3" ry="2"/><ellipse cx="18" cy="16" rx="3" ry="2"/>',spotify:'<circle cx="12" cy="12" r="9"/><path d="M7.5 10c3.4-1 6.7-.7 9.5.8M8.2 13c2.8-.8 5.5-.5 7.8.8m-7 1.8c2-.5 4-.3 5.7.7"/>',facebook:'<path d="M14 8h2V5h-2a4 4 0 0 0-4 4v2H8v3h2v5h3v-5h2.5l.5-3h-3V9a1 1 0 0 1 1-1z"/>',globe:'<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>',share:'<path d="M12 15V3m-4 4 4-4 4 4M5 11H3v10h18V11h-2"/>',image:'<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="m21 15-5-5L5 20"/>',history:'<path d="M3 12a9 9 0 1 0 3-6.7M3 4v5h5"/><path d="M12 7v5l3 2"/>',bell:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9Z"/><path d="M10 21h4"/>'};
const ico=n=>'<span class="icon" aria-hidden="true"><svg viewBox="0 0 24 24">'+(ICONS[n]||'')+'</svg></span>';
document.querySelectorAll('[data-icon]').forEach(x=>{x.innerHTML=ico(x.dataset.icon)});
const app=document.querySelector('#app'),dialog=document.querySelector('#dialog'),dialogContent=document.querySelector('#dialog-content');
const sourceNames={official:'Sounders officiella spelplan',danz:'Danzkartan',danslogen:'Danslogen'};
const today=()=>{const p=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Stockholm',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>p.find(x=>x.type===k).value).join('-')};
const dateObj=s=>new Date(s+'T12:00:00');
const fmt=(s,opts)=>new Intl.DateTimeFormat('sv-SE',opts).format(dateObj(s));
const upcoming=()=>EVENTS.filter(e=>e.date>=today());
const months=['jan','feb','mar','apr','maj','jun','jul','aug','sep','okt','nov','dec'];
let mode='upcoming',year='all',query='',installPrompt=null,toastTimer,tab='hem',notificationTask=null,notificationRegistration='idle',notificationPromptShown=false;
const toast=msg=>{const el=document.querySelector('#toast');el.textContent=msg;el.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2100)};
const downloadOnly = () => document.body.classList.contains('download-only');
if (isInstalled()) document.body.classList.add('installed');
function eventCard(e){const d=dateObj(e.date);return '<article class="event"><div class="datebox"><strong>'+d.getDate()+'</strong>'+months[d.getMonth()]+'<span>'+d.getFullYear()+'</span></div><button class="event-main" data-event="'+e.id+'"><h3>'+e.venue+'</h3><div class="meta">'+ico('pin')+e.town+(e.time?' · '+e.time:'')+'</div>'+(e.note?'<span class="eventnote">'+e.note+'</span>':'')+'</button></article>'}
function memberCard(m,i){return '<button class="member" data-member="'+i+'"><img src="./assets/'+m.img+'" alt="'+m.name+'" loading="lazy"><div class="member-info"><h3>'+m.name+'</h3>'+(m.role?'<p>'+m.role+'</p>':'')+'</div></button>'}
function footer(){return '<footer class="footer"><span class="watermark">Appen är gjord av Simonsdansmedia</span><span>Sounders officiella app</span></footer>'}
function home(){let next=upcoming(),first=next[0];return '<section class="hero"><div class="hero-copy"><div class="kicker">Från Västsverige sedan 1975</div><h1><img src="./assets/sounders.png" alt="Sounders"><span>Vi ses på dansgolvet!</span></h1><p>Hitta nästa danskväll, lär känna musikerna och ha spelplanen nära till hands.</p></div><div class="hero-pictures">'+MEMBERS.map(m=>'<div class="hero-pic"><img src="./assets/'+m.img+'" alt="'+m.name+'"><span>'+m.name.split(' ')[0]+'</span></div>').join('')+'</div></section><div class="home-grid"><section class="section"><div class="section-head"><h2>Kommande spelningar</h2><a href="#spelplan">Visa alla</a></div><div class="eventlist">'+(next.length?next.slice(0,4).map(eventCard).join(''):'<div class="empty">Inga kommande spelningar finns i appen just nu.</div>')+'</div></section><section class="section"><div class="section-head"><h2>På gång</h2></div><div class="spotlight"><div class="kicker">'+ico('calendar')+' '+(first?'Nästa spelning':'Spelplanen')+'</div><h3>'+(first?first.venue:'Följ Sounders')+'</h3><p>'+(first?fmt(first.date,{weekday:'long',day:'numeric',month:'long'})+' · '+first.town:'Se bandets hemsida för nya datum.')+'</p>'+(first?'<div class="actions"><button class="primary" data-event="'+first.id+'">Läs mer</button></div>':'<div class="actions"><a class="primary" href="'+SOURCES.official+'" target="_blank" rel="noopener">Aktuell spelplan</a></div>')+'<div class="stats"><div class="stat"><strong>'+next.length+'</strong><span>Kommande i appen</span></div><div class="stat"><strong>1975</strong><span>Bandet bildades</span></div></div></div></section></div><section class="section"><div class="section-head"><h2>Möt Sounders</h2><a href="#bandet">Om musikerna</a></div><div class="member-grid">'+MEMBERS.map(memberCard).join('')+'</div></section><section class="section"><div class="section-head"><h2>Följ Sounders</h2></div><div class="panel"><p>Hitta bandets musik och följ de senaste uppdateringarna.</p><div class="linklist"><a class="linkrow" href="https://www.sounders.se/" target="_blank" rel="noopener">'+ico('globe')+' Officiell hemsida'+ico('external')+'</a><a class="linkrow" href="https://open.spotify.com/search/Sounders" target="_blank" rel="noopener">'+ico('spotify')+' Sök Sounders på Spotify'+ico('external')+'</a><a class="linkrow" href="https://www.facebook.com/profile.php?id=100063927751076" target="_blank" rel="noopener">'+ico('facebook')+' Facebook-sida'+ico('external')+'</a></div></div></section>'+footer()}
function schedule(){return '<div class="page-head"><h1>Spelplan</h1><p>Hitta danskvällar och lägg till dem i din kalender.</p></div><div class="filterbar"><label class="search">'+ico('search')+'<input id="search" type="search" placeholder="Sök ort eller spelställe" aria-label="Sök ort eller spelställe" value="'+escapeHtml(query)+'"></label><select id="year" aria-label="Välj år"><option value="all" '+(year==='all'?'selected':'')+'>Alla år</option><option value="2026" '+(year==='2026'?'selected':'')+'>2026</option><option value="2027" '+(year==='2027'?'selected':'')+'>2027</option></select></div><div class="chips" aria-label="Visa spelningar"><button class="chip '+(mode==='upcoming'?'active':'')+'" data-mode="upcoming">Kommande</button><button class="chip '+(mode==='past'?'active':'')+'" data-mode="past">Tidigare</button><button class="chip '+(mode==='all'?'active':'')+'" data-mode="all">Alla</button></div><section id="tour" aria-label="Spelställen på kartan"><div class="tour-head"><strong></strong><button class="secondary sweden">Hela Sverige</button><button class="secondary venues">Visa nålar</button></div><div id="tour-map" aria-label="Karta över spelställen"></div><p>Tryck på en nål för datum eller en siffra för att se fler nålar. Nälarna visar ungefärliga lägen. Utan internet visas en översiktskarta från <a href="https://www.naturalearthdata.com/" target="_blank" rel="noopener">Natural Earth</a>.</p></section><div id="results"></div>'+footer()}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function grouped(rows){if(!rows.length)return '<div class="empty">'+ico('calendar')+'<h3>Inga spelningar hittades</h3><p>Ändra dina filter eller prova en annan sökning.</p></div>';let month='',out='';rows.forEach(e=>{let m=e.date.slice(0,7);if(m!==month){if(month)out+='</div>';month=m;out+='<div class="month-heading">'+fmt(e.date,{month:'long',year:'numeric'})+'</div><div class="eventlist">'}out+=eventCard(e)});return out+'</div>'}
function renderResults(){const r=document.querySelector('#results');if(!r)return;const q=query.trim().toLocaleLowerCase('sv-SE');let rows=EVENTS.filter(e=>(mode==='all'||(mode==='upcoming'?e.date>=today():e.date<today()))&&(year==='all'||e.date.startsWith(year))&&(!q||(e.venue+' '+e.town+' '+e.note).toLocaleLowerCase('sv-SE').includes(q)));if(mode==='past')rows=rows.reverse();drawScheduleMap(rows);r.innerHTML='<div class="meta">'+rows.length+' spelningar</div>'+grouped(rows)}
function band(){return '<div class="page-head"><h1>Möt bandet</h1><p>Fyra musiker och ett gemensamt mål – en riktigt bra danskväll.</p></div><div class="member-grid">'+MEMBERS.map(memberCard).join('')+'</div><section class="section moregrid"><div class="panel"><div class="kicker">Sedan 1975</div><h2 style="margin-top:12px">En lång historia</h2><p>Sounders har sina rötter i Västsverige. Orkestern har genom åren spelat i Sverige, Norge och Danmark, medverkat i radio och tv och gett ut 16 fullängdsproduktioner.</p><div class="linklist"><a class="linkrow" href="#historia">Läs hela historien'+ico('external')+'</a></div></div><div class="panel"><h2>Ur bildarkivet</h2><img class="archive" alt="Sounders arkivbild från 2022" src="./assets/archive.jpg"><p class="caption">Sounders nuvarande uppsättning av gubbar.</p></div></section><p class="source-note">Porträtt och medlemsuppgifter: <a href="'+SOURCES.members+'" target="_blank" rel="noopener">sounders.se/medlemmar</a>.</p>'+footer()}
async function loadHistory(){const el=document.querySelector('#history-content');if(!el)return;try{const response=await fetch('./history.txt',{cache:'no-store'});if(!response.ok)throw new Error('Historietexten kunde inte hämtas.');const text=await response.text();if(!text.trim())throw new Error('Ingen historik hittades.');el.innerHTML=text.split(/\r?\n/).map(raw=>{const line=raw.trim();if(!line||/^#+\s*$/.test(line))return '';if(/^##\s+/.test(line))return '<h2>'+escapeHtml(line.replace(/^##\s+/,'').replace(/\*\*/g,'').trim())+'</h2>';const fullHeading=line.match(/^\*\*(.+)\*\*$/);if(fullHeading)return '<h3>'+escapeHtml(fullHeading[1])+'</h3>';const formatted=escapeHtml(line).replace(/\*\*(.+?)\*\*/g,'<strong>$1</strong>');return '<p>'+formatted+'</p>';}).join('')}catch(error){el.innerHTML='<div class="empty"><h3>Historien kunde inte laddas</h3><p>'+escapeHtml(error.message)+'</p><a class="primary" href="https://www.sounders.se/historia/" target="_blank" rel="noopener">Öppna hemsidans historia</a></div>'}}
function history(){const shell='<div class="page-head"><h1>Sounders historia</h1><p>1975 fram till 2013 – berättelsen från början.</p></div><div id="history-content" class="history"><div class="gallery-loading">Laddar historien…</div></div>'+footer();setTimeout(loadHistory,0);return shell}
function gallery(){const shell='<div class="page-head"><h1>Bildgalleri</h1><p>Fotografier från Sounders officiella hemsida.</p></div><div id="gallery-grid" class="gallery-grid"><div class="gallery-loading">Hämtar bilder från Sounders…</div></div>'+footer();setTimeout(loadGallery,0);return shell}
async function loadGallery(){const grid=document.querySelector('#gallery-grid');if(!grid)return;try{const response=await fetch('./api/gallery',{cache:'no-store'});if(!response.ok)throw new Error('Kunde inte hämta galleriet.');const body=await response.json();galleryImages=body.images||[];if(!galleryImages.length)throw new Error('Inga bilder hittades.');grid.innerHTML=galleryImages.map((src,i)=>'<button class="gallery-item" data-gallery="'+i+'" aria-label="Visa bild '+(i+1)+'"><img src="'+escapeHtml(src)+'" loading="lazy" alt="Bild från Sounders officiella galleri"></button>').join('')}catch(error){grid.innerHTML='<div class="empty"><h3>Galleriet kunde inte laddas</h3><p>'+escapeHtml(error.message)+'</p><a class="primary" href="https://www.sounders.se/galleri/" target="_blank" rel="noopener">Öppna officiellt galleri</a></div>'}}
let galleryImages=[];
async function openGalleryImage(index){if(!galleryImages.length){const response=await fetch('./api/gallery',{cache:'no-store'});const body=await response.json();galleryImages=body.images||[]}const src=galleryImages[index];if(src)modal('<div class="kicker">Sounders · Bildgalleri</div><img class="gallery-modal-image" src="'+escapeHtml(src)+'" alt="Bild från Sounders officiella galleri"><a class="primary" href="https://www.sounders.se/galleri/" target="_blank" rel="noopener">Se originalgalleriet</a>')}
function more(){return '<div class="page-head"><h1>Mer om Sounders</h1><p>Håll kontakten och upptäck bandets musik och historia.</p></div><div class="moregrid"><section class="panel"><h2>Kontakt och bokning</h2><p>För frågor om bandet eller bokning av en spelning.</p><div class="linklist"><a class="linkrow" href="mailto:info@sounders.se">'+ico('mail')+' info@sounders.se</a><a class="linkrow" href="tel:+46709574770">'+ico('phone')+' 070-957 47 70</a><a class="linkrow" href="https://www.sounders.se/kontakt/" target="_blank" rel="noopener">Alla bokningskontakter'+ico('external')+'</a></div></section><section class="panel"><h2>Följ bandet</h2><div class="linklist"><a class="linkrow" href="https://www.sounders.se/" target="_blank" rel="noopener">'+ico('globe')+' Officiell hemsida'+ico('external')+'</a><a class="linkrow" href="https://www.sounders.se/diskografi/" target="_blank" rel="noopener">'+ico('music')+' Diskografi'+ico('external')+'</a><a class="linkrow" href="'+SOURCES.official+'" target="_blank" rel="noopener">'+ico('calendar')+' Officiell spelplan'+ico('external')+'</a><a class="linkrow" href="#galleri">'+ico('globe')+' Bildgalleri</a></div></section><section class="panel install-panel"><h2>Installera appen</h2><p>Lägg Sounders på din hemskärm så att du snabbt hittar spelplanen.</p><button class="primary" data-install>'+ico('download')+' Installera app</button></section><section class="panel"><h2>Appnotiser</h2><p data-notification-status></p><button class="primary" data-notifications hidden></button></section></div>'+footer()}
function render(){removeScheduleMap();if(downloadOnly())return;const allowed=['hem','spelplan','bandet','historia','galleri','mer','installera'];let hash=location.hash.slice(1);tab=allowed.includes(hash)?hash:'hem';if(tab==='installera')tab='hem';closeMenu();document.querySelectorAll('[data-tab]').forEach(a=>{const on=a.dataset.tab===tab;a.classList.toggle('active',on);on?a.setAttribute('aria-current','page'):a.removeAttribute('aria-current')});app.innerHTML=({hem:home,spelplan:schedule,bandet:band,historia:history,galleri:gallery,mer:more}[tab]||home)();if(tab==='spelplan'){renderResults();document.querySelector('#search').addEventListener('input',e=>{query=e.target.value;renderResults()});document.querySelector('#year').addEventListener('change',e=>{year=e.target.value;renderResults()})}if(tab==='mer')updateNotificationStatus();if(hash==='installera')showInstall();if(isInstalled())document.querySelector('.header .install').hidden=true}
function modal(html){dialogContent.innerHTML='<div class="modal-inner"><button class="modal-close" data-close aria-label="Stäng">'+ico('close')+'</button>'+html+'</div>';if(!dialog.open)dialog.showModal()}
function showEvent(e){const name=sourceNames[e.source],maps='https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(e.venue+' '+e.town),pre=e.note==='Preliminärt';modal('<div class="kicker">Sounders · Spelning</div><h2>'+e.venue+'</h2><p>'+e.town+'</p>'+(e.note?'<p class="eventnote">'+e.note+'</p>':'')+'<div class="details-meta"><div class="meta">'+ico('calendar')+fmt(e.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})+'</div><div class="meta">'+ico('clock')+(e.time||'Tid ej angiven')+'</div><div class="meta">'+ico('pin')+e.town+'</div></div><p class="sourceflag">'+(pre?'Preliminär spelning. ':'')+'Kontrollera alltid aktuell tid och biljetter hos arrangören. Källa: <a class="link" href="'+SOURCES[e.source]+'" target="_blank" rel="noopener">'+name+'</a>.</p><button class="primary" data-ics="'+e.id+'">'+ico('calendar')+' Lägg till i kalender</button><a class="secondary" href="'+maps+'" target="_blank" rel="noopener">'+ico('pin')+' Hitta spelstället</a>')}
function showMember(i){
  const m=MEMBERS[i];
  const hobbies=m.likes?'<p><strong>På fritiden:</strong> '+m.likes+'</p>':'';
  const source=m.source || (m.likes && SOURCES.members);
  const link=source?'<p class="caption">Källa: <a class="link" href="'+source+'" target="_blank" rel="noopener">Sounders</a></p>':'';
  modal('<div class="kicker">Medlem i Sounders</div><h2>'+m.name+'</h2><p>'+m.role+' · ”'+m.nick+'”</p><img class="detail-image" src="./assets/'+m.img+'" alt="'+m.name+'"><p>'+m.bio+'</p>'+hobbies+link);
}
function installationComplete(){
  installPrompt=null;
  if(dialog.open) dialog.close();
  document.body.classList.add('installed');
  reportInstallation();
  enableNotifications();
  if(downloadOnly()){
    document.querySelector('.header-inner').innerHTML='<p role="status">Öppna Sounders från startskärmen eller applistan.</p>';
  }
}
async function reportInstallation(){
  let id;
  try{
    id=localStorage.getItem('sounders-installation-id');
    if(!id){
      id=crypto.randomUUID();
      localStorage.setItem('sounders-installation-id',id);
    }
  }catch(err){
    console.error('Could not prepare app installation report.',err);
    return;
  }
  try{
    const response=await fetch('./api/installs',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id}),
      cache:'no-store',
    });
    if(!response.ok) throw new Error('Installation counter returned '+response.status+'.');
    localStorage.setItem('sounders-installation-reported','true');
  }catch(err){
    console.error('Could not report app installation.',err);
  }
}
async function install(){
  if(!installPrompt) return showInstall();
  const request=installPrompt;
  installPrompt=null;
  try{
    await request.prompt();
    const choice=await request.userChoice;
    if(choice.outcome==='accepted') installationComplete();
  }catch{showInstall()}
}
function base64UrlToUint8Array(value){
  const padding='='.repeat((4-value.length%4)%4);
  const base=atob((value+padding).replace(/-/g,'+').replace(/_/g,'/'));
  const bytes=new Uint8Array(base.length);
  for(let i=0;i<base.length;i++)bytes[i]=base.charCodeAt(i);
  return bytes;
}
function enableNotifications(requestPermission=false){
  if(notificationTask)return notificationTask;
  notificationTask=registerNotifications(requestPermission).finally(()=>{notificationTask=null});
  return notificationTask;
}
async function registerNotifications(requestPermission){
  if(!('serviceWorker' in navigator)||!('PushManager' in window)||!('Notification' in window)){
    updateNotificationStatus();
    toast('Pushnotiser stöds inte i den här webbläsaren.');
    return;
  }
  let permission=Notification.permission;
  if(permission==='denied'){
    updateNotificationStatus();
    return;
  }
  if(permission!=='granted'){
    if(!requestPermission){
      updateNotificationStatus();
      return;
    }
    try{
      permission=await Notification.requestPermission();
    }catch(error){
      console.error('Could not request notification permission:',error);
      notificationRegistration='failed';
      updateNotificationStatus();
      toast('Kunde inte begära tillstånd för appnotiser: '+error.message);
      return;
    }
  }
  if(permission!=='granted'){
    updateNotificationStatus();
    toast(permission==='denied'
      ?'Aviseringar är blockerade i telefonens inställningar.'
      :'Inget tillstånd gavs för appnotiser.');
    return;
  }
  notificationRegistration='pending';
  updateNotificationStatus();
  try{
    const keyResponse=await fetch('./api/push',{cache:'no-store'});
    const keyBody=await keyResponse.json();
    if(!keyResponse.ok)throw new Error(keyBody.error||'Kunde inte hämta notiskonfiguration.');
    const {publicKey}=keyBody;
    if(typeof publicKey!=='string'||!publicKey)throw new Error('Notistjänsten saknar sin publika nyckel.');
    const registration=await navigator.serviceWorker.ready;
    let subscription=await registration.pushManager.getSubscription();
    if(!subscription){
      subscription=await registration.pushManager.subscribe({
        userVisibleOnly:true,
        applicationServerKey:base64UrlToUint8Array(publicKey),
      });
    }
    const response=await fetch('./api/push',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify({action:'subscribe',subscription:subscription.toJSON()}),
    });
    if(!response.ok){
      const responseBody=await response.json().catch(()=>({}));
      throw new Error(responseBody.error||'Kunde inte registrera appen för notiser.');
    }
    notificationRegistration='ready';
    updateNotificationStatus();
    toast('Appnotiser är aktiverade på den här enheten.');
  }catch(error){
    console.error('Could not enable notifications:',error);
    notificationRegistration='failed';
    updateNotificationStatus();
    toast('Kunde inte registrera appnotiser: '+error.message);
  }
}
function updateNotificationStatus(){
  const status=document.querySelector('[data-notification-status]');
  const button=document.querySelector('[data-notifications]');
  if(!status&&!button)return;
  if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)){
    const text='Pushnotiser stöds inte i denna webbläsare';
    if(status)status.textContent=text;
    if(button){button.hidden=true}
  }else if(Notification.permission==='granted'){
    const text=notificationRegistration==='ready'
      ?'Appnotiser är aktiverade på den här enheten.'
      :notificationRegistration==='pending'
        ?'Registrerar den här enheten för appnotiser…'
        :notificationRegistration==='failed'
          ?'Tillståndet är tillåtet, men enheten kunde inte registreras. Försök igen.'
          :'Tillståndet är tillåtet. Registrera den här enheten för appnotiser.';
    if(status)status.textContent=text;
    if(button){
      button.hidden=notificationRegistration==='ready'||notificationRegistration==='pending';
      button.innerHTML=ico('bell')+' '+(notificationRegistration==='failed'?'Försök igen':'Registrera appnotiser');
    }
  }else if(Notification.permission==='denied'){
    const text='Aviseringar är blockerade. Tillåt notiser för Sounders i webbläsarens webbplatsinställningar. På iPhone/iPad måste appen vara tillagd på hemskärmen; kontrollera sedan Inställningar → Notiser → Sounders.';
    if(status)status.textContent=text;
    if(button)button.hidden=true;
  }else{
    const text='Aktivera appnotiser på den här enheten.';
    if(status)status.textContent=text;
    if(button){button.hidden=false;button.innerHTML=ico('bell')+' Aktivera appnotiser'}
  }
}
function showNotificationPrompt(){
  if(notificationPromptShown||dialog.open||downloadOnly())return;
  if(!('Notification' in window)||!('serviceWorker' in navigator)||!('PushManager' in window)||Notification.permission!=='default')return;
  notificationPromptShown=true;
  modal('<div class="kicker">Sounders · Appnotiser</div><h2>Vill du aktivera notiser?</h2><p>Få en notis när Sounders delar ny information.</p><button class="primary" data-notifications>'+ico('bell')+' Ja, aktivera</button><button class="secondary" data-close>Nej tack</button>');
}
function showInstall(){
  if(isInstalled()) return;
  let steps;
  if(appleMobile){
    steps='<li>Öppna länken i Safari och tryck på <strong>Dela</strong>. Knappen kan finnas under <strong>…</strong>.</li><li>Välj <strong>Lägg till på hemskärmen</strong>.</li><li>Slå på <strong>Öppna som webbapp</strong> om valet visas och tryck på <strong>Lägg till</strong>.</li>';
  }else if(mobileBrowser){
    steps='<li>Öppna länken i Chrome och tryck på <strong>⋮</strong>.</li><li>Välj <strong>Lägg till på startskärmen</strong> eller <strong>Installera app</strong> och bekräfta.</li>';
  }else{
    steps='<li>Öppna länken i Chrome eller Edge.</li><li>Välj installationsikonen i adressfältet eller installera via webbläsarens meny.</li>';
  }
  modal('<h2>Sounders på din hemskärm</h2><div id="install-options">'+
    (installPrompt?'<button class="primary" data-prompt>Ladda ner app</button>':'<ol>'+steps+'</ol>')+'</div>');
}
function exportICS(e){const esc=s=>s.replace(/\\/g,'\\\\').replace(/\r?\n/g,'\\n').replace(/,/g,'\\,').replace(/;/g,'\\;');const date=e.date.replaceAll('-',''),time=e.time.split('–');const plus=new Date(dateObj(e.date).getTime()+86400000).toISOString().slice(0,10).replaceAll('-','');let lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Sounders fanapp//Spelplan//SV','CALSCALE:GREGORIAN','BEGIN:VEVENT','UID:sounders-'+date+'-'+e.id+'@sounders-app','DTSTAMP:'+new Date().toISOString().replace(/[-:]|\.\d{3}/g,''),'SUMMARY:'+esc('Sounders – '+e.venue),'LOCATION:'+esc(e.venue+', '+e.town),'DESCRIPTION:'+esc((e.note?e.note+'\n':'')+'Kontrollera spelningen hos arrangören. Källa: '+SOURCES[e.source])];if(time.length===2){let endDate=time[1]=== '00:00'||time[1]<time[0]?plus:date;lines.push('DTSTART:'+date+'T'+time[0].replace(':','')+'00','DTEND:'+endDate+'T'+time[1].replace(':','')+'00')}else{lines.push('DTSTART;VALUE=DATE:'+date,'DTEND;VALUE=DATE:'+plus)}if(e.note==='Preliminärt')lines.push('STATUS:TENTATIVE');lines.push('END:VEVENT','END:VCALENDAR');let url=URL.createObjectURL(new Blob([lines.join('\r\n')+'\r\n'],{type:'text/calendar;charset=utf-8'})),a=document.createElement('a');a.href=url;a.download='Sounders-'+e.date+'.ics';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000);toast('Kalenderfilen har skapats')}
document.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;const d=b.dataset;if('close' in d){dialog.close();return}if('install' in d||'prompt' in d){install();return}if('notifications' in d){enableNotifications(true);if(dialog.open)dialog.close();return}if('event' in d){const e=EVENTS.find(e=>e.id===d.event);if(e)showEvent(e);return}if('member' in d){showMember(Number(d.member));return}if('gallery' in d){openGalleryImage(Number(d.gallery));return}if('mode' in d){mode=d.mode;document.querySelectorAll('[data-mode]').forEach(el=>el.classList.toggle('active',el.dataset.mode===mode));renderResults();return}if('ics' in d){exportICS(EVENTS.find(e=>e.id===d.ics));return}});
function openMenu(){document.body.classList.add('menu-open');const button=document.querySelector('[data-menu]');if(button)button.setAttribute('aria-expanded','true')}
function closeMenu(){document.body.classList.remove('menu-open');const button=document.querySelector('[data-menu]');if(button)button.setAttribute('aria-expanded','false')}
document.querySelectorAll('[data-menu]').forEach(button=>button.addEventListener('click',()=>document.body.classList.contains('menu-open')?closeMenu():openMenu()));
document.querySelectorAll('[data-menu-close]').forEach(button=>button.addEventListener('click',closeMenu));
document.querySelectorAll('.nav-drawer a').forEach(link=>link.addEventListener('click',closeMenu));
document.addEventListener('keydown',event=>{if(event.key==='Escape')closeMenu()});
window.addEventListener('hashchange',()=>{if(dialog.open)dialog.close();render();window.scrollTo(0,0)});
dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;if(dialog.open&&document.querySelector('#install-options'))showInstall()});
window.addEventListener('appinstalled',installationComplete);
window.addEventListener('pageshow',()=>{if(isInstalled()){reportInstallation();enableNotifications()}showNotificationPrompt()});
if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{});if(isInstalled())enableNotifications()} )}
render();
showNotificationPrompt();
if(isInstalled()){
  reportInstallation();
  enableNotifications();
}
