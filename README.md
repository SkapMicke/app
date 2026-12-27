# Sounders – Dansorkester

Detta är källkoden till den första versionen av Sounders-appen (PWA), med samtliga bilder och lokala filer från den publicerade appen. Projektet är fristående och använder vanlig HTML, CSS och JavaScript utan externa bibliotek.

## Starta projektet

1. Packa upp ZIP-filen.
2. Öppna mappen Sounders-App i exempelvis Visual Studio Code.
3. Öppna terminalen i mappen.
4. Kör `npm start` (kräver Node.js).
5. Öppna http://localhost:8080 i webbläsaren.

Du kan även köra `python -m http.server 8080` i mappen om du har Python installerat, eller förhandsvisa via Live Server i Visual Studio Code. För att prova installation och offlinefunktionen krävs localhost eller HTTPS; att dubbelklicka på index.html räcker inte för full PWA-funktion.

## Vad ska redigeras?

| Fil/mapp | Innehåll |
|---|---|
| index.html | Huvudstruktur, logotyptext och navigation |
| style.css | Färger, typografi, layout och mobilanpassning |
| app.js | Sidor, sökning, favoritspelningar och kalenderexport |
| data.js | Spelplan 2026–2027 och bandmedlemmarnas profiler |
| manifest.webmanifest | Appnamn, ikoner och installationsinställningar |
| sw.js | Service worker och offlinecache |
| assets/ | Fyra medlemsporträtt, arkivfoto och appikoner |
| server.js | Enkel lokal utvecklingsserver |
| package.json | Startkommando för Node.js |

## Ändra spelplanen

I data.js finns listan EVENTS. Varje spelning har datum (ÅÅÅÅ-MM-DD), spelställe, ort, tid, källnyckel och eventuell anteckning. Lägg till, ändra eller ta bort en rad. Lägg nya rader sist: ID:n sätts före den automatiska kronologiska sorteringen så att befintliga favoriter behåller sina ID:n.

Ändra bandmedlemmarna i MEMBERS. Bilderna måste ligga i assets/ och filnamnen i data.js måste överensstämma.

När du publicerar en ändrad version bör du byta CACHE-värdet i sw.js (till exempel sounders-v2) så att äldre offlinefiler ersätts.

## Publicering och installation

Publicera filerna i rotmappen på en HTTPS-webbserver. Chrome på Android och Safari på iPhone kan sedan erbjuda installation eller Lägg till på hemskärmen. Webbappen är i sig inte en Android APK/AAB eller en iOS-app. För att distribuera via en appbutik behövs ett separat bygg- och publiceringssteg.

Den lokala kopian är inte automatiskt kopplad till den tidigare publicerade webbappen: ändringar i filerna måste publiceras separat.

## Installationer och Discord

Den lokala servern sparar bekräftade installations-id:n i `%USERPROFILE%\.sounders-app\installations.json`.

För ett Discord-meddelande vid varje ny installation, skapa en webhook i önskad kanal och starta servern med:

```powershell
$env:DISCORD_WEBHOOK_URL="https://discord.com/api/webhooks/..."
npm start
```

För en Discord-slashbot:

```powershell
$env:DISCORD_BOT_TOKEN="bot-token"
$env:DISCORD_CLIENT_ID="applikations-id"
$env:DISCORD_GUILD_ID="server-id"
npm run discord
```

Använd kommandot `/nedladdningar` i Discord. `DISCORD_GUILD_ID` är valfritt för snabb registrering i en server; utan den registreras kommandot globalt.

Om appen är publicerad på en annan adress eller på Vercel, ange URL:en till appens räknar-API när du startar boten:

```powershell
$env:SOUNDERS_API_URL="https://din-app.se/api/installs"
npm run discord
```

Boten försöker först läsa `SOUNDERS_API_URL` eller `SOUNDERS_SITE_URL/api/installs`. Om den inte når API:t läser den den lokala installationsfilen som reserv.

På Vercel kan räknaren använda `REDIS_URL` eller både `KV_REST_API_URL` och `KV_REST_API_TOKEN`. Lägg in `DISCORD_WEBHOOK_URL` som en separat hemlig miljövariabel för automatiska meddelanden.

## Appnotiser

Appanvändare aktiverar notiser via **Mer → Appnotiser → Aktivera appnotiser**. Webbläsaren kräver ett uttryckligt godkännande; det går inte att prenumerera tyst automatiskt. Om notiser tidigare blockerats måste användaren först tillåta dem i telefonens webbplatsinställningar. På iPhone/iPad behöver appen vara tillagd på hemskärmen.

På samma driftsmiljö som `www.soundersapp.se` behövs följande miljövariabler:

- `VAPID_PUBLIC_KEY`
- `VAPID_PRIVATE_KEY`
- `NOTIFY_API_SECRET`
- `REDIS_URL` eller `KV_REST_API_URL` och `KV_REST_API_TOKEN` för lagring av prenumerationer

Använd samma VAPID-nycklar och prenumerationslager för både registrering och utskick. Ändras VAPID-nycklarna behöver användarnas enheter prenumerera på nytt.

Starta Discord-boten med samma `NOTIFY_API_SECRET` och publicerade appnotis-API:

```powershell
$env:NOTIFY_API_URL="https://www.soundersapp.se/api/push"
$env:NOTIFY_API_SECRET="hemlig-notifieringsnyckel"
npm run discord
```

Använd `/appnotis` i Discord. Den har två fält: `meddelande` och valfri `titel`.

## Källor och bilder

- https://www.sounders.se/medlemmar/ – medlemsuppgifter och porträtt
- https://www.sounders.se/galleri/ – arkivfoto från 2022
- https://www.sounders.se/spelplan/ – officiell spelplan
- https://danzkartan.se/band/sounders – kompletterande spelningar
- https://v2020.danslogen.se/dansband/spelplan/sounders/ – kompletterande spelningar

Uppgifterna sammanställdes 24 december 2026. Spelplanen uppdateras inte automatiskt. Innan en offentlig publicering behöver bandet godkänna aktuella uppgifter, bildanvändning och eventuell officiell varumärkesprofil.
