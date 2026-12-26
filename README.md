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

I data.js finns listan EVENTS. Varje spelning har datum (ÅÅÅÅ-MM-DD), spelställe, ort, tid, källnyckel och eventuell anteckning. Lägg till, ändra eller ta bort en rad. Lägg helst nya spelningar sist och använd samma befintliga ordning tills datamodellen har permanenta unika ID:n, eftersom sparade favoriter i originalversionen använder radindex som ID.

Ändra bandmedlemmarna i MEMBERS. Bilderna måste ligga i assets/ och filnamnen i data.js måste överensstämma.

När du publicerar en ändrad version bör du byta CACHE-värdet i sw.js (till exempel sounders-v2) så att äldre offlinefiler ersätts.

## Publicering och installation

Publicera filerna i rotmappen på en HTTPS-webbserver. Chrome på Android och Safari på iPhone kan sedan erbjuda installation eller Lägg till på hemskärmen. Webbappen är i sig inte en Android APK/AAB eller en iOS-app. För att distribuera via en appbutik behövs ett separat bygg- och publiceringssteg.

Den lokala kopian är inte automatiskt kopplad till den tidigare publicerade webbappen: ändringar i filerna måste publiceras separat.

## Admin och installationsräknare

Adminsidan nås med knappen **Admin** längst ner i appens sidfot eller direkt via `/admin.html`. Den kräver ett lösenord som inte sparas i webbläsaren. Starta den lokala servern så här:

```powershell
npm start
```

Om `ADMIN_PASSWORD` inte är satt skapar servern ett slumpmässigt lösenord första gången och visar det i terminalen. Det sparas privat i `%USERPROFILE%\.sounders-app\admin-password`. Du kan också ange ett eget lösenord innan `npm start` med `$env:ADMIN_PASSWORD = "ditt-lösenord"`. Den lokala servern sparar installations-id:n i samma katalog. `python -m http.server` kan visa själva appen men har inte API:t för räknaren.

På Vercel kan räknaren använda en direkt Redis-anslutning via `REDIS_URL` (`redis://` eller `rediss://`), eller Redis REST med `KV_REST_API_URL` och `KV_REST_API_TOKEN`. Lägg in anslutningsuppgifterna som hemliga miljövariabler i Vercel, aldrig i källkoden, och ange även `ADMIN_PASSWORD`.

Räknaren registrerar bekräftade PWA-installationer när webbläsaren signalerar en installation eller när appen öppnas fristående från hemskärmen. Den mäter inte unika personer; om webbläsarens webbplatsdata rensas kan samma installation räknas igen.

## Källor och bilder

- https://www.sounders.se/medlemmar/ – medlemsuppgifter och porträtt
- https://www.sounders.se/galleri/ – arkivfoto från 2022
- https://www.sounders.se/spelplan/ – officiell spelplan
- https://danzkartan.se/band/sounders – kompletterande spelningar
- https://v2020.danslogen.se/dansband/spelplan/sounders/ – kompletterande spelningar

Uppgifterna sammanställdes 24 december 2026. Spelplanen uppdateras inte automatiskt. Innan en offentlig publicering behöver bandet godkänna aktuella uppgifter, bildanvändning och eventuell officiell varumärkesprofil.
