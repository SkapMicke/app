const form=document.querySelector('#admin-login');
const passwordInput=document.querySelector('#admin-password');
const result=document.querySelector('#admin-result');
const count=document.querySelector('#install-count');
const updated=document.querySelector('#updated-at');
const status=document.querySelector('#admin-status');
let password='';

async function loadCount() {
  status.textContent='Hämtar statistik…';
  try {
    const response=await fetch('./api/installs',{
      headers:{Authorization:'Bearer '+password},
      cache:'no-store',
    });
    const body=await response.json();
    if(!response.ok) {
      if(response.status===401) {
        password='';
        result.hidden=true;
        form.hidden=false;
      }
      throw new Error(body.error||'Kunde inte hämta statistiken.');
    }
    if(!Number.isSafeInteger(body.count)||body.count<0) throw new Error('Servern skickade ett ogiltigt antal.');
    count.textContent=body.count.toLocaleString('sv-SE');
    updated.textContent='Senast uppdaterad '+new Intl.DateTimeFormat('sv-SE',{dateStyle:'short',timeStyle:'short'}).format(new Date());
    form.hidden=true;
    result.hidden=false;
    status.textContent='';
  } catch(err) {
    status.textContent=err.message;
  }
}

form.addEventListener('submit',event=>{
  event.preventDefault();
  password=passwordInput.value;
  passwordInput.value='';
  loadCount();
});
document.querySelector('#refresh-count').addEventListener('click',loadCount);
document.querySelector('#admin-logout').addEventListener('click',()=>{
  password='';
  result.hidden=true;
  form.hidden=false;
  status.textContent='Du har loggat ut.';
});
