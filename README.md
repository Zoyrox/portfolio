# Portfolio di Nikol Inozemtseva

Sito portfolio (cinema, grafica, fotografia) con una home 3D: una pellicola 35 mm realistica vista da vicino, con perforazioni, codici di bordo e profondità di campo, e un faro teatrale bianco che illumina la voce al centro. Cliccando una voce la camera si tuffa nel fotogramma e si entra nel portfolio di quella categoria. Il sito è statico: si può pubblicare su GitHub Pages, su Vercel o su un hosting classico come Tophost, senza cambiare il codice.

Tecnologie: Next.js (App Router, esportazione statica), TypeScript, React Three Fiber (three.js), GSAP, Supabase (Auth, database, Storage).

## 1. Provarlo sul proprio computer

Servono Node.js 20 o più recente e npm.

1. Installa le dipendenze con `npm install`.
2. Avvia il sito con `npm run dev` e apri http://localhost:3000.

Senza Supabase il sito parte in **modalità demo**: mostra lavori di esempio, segnaposto evidenti con la scritta "SEGNAPOSTO", e in basso compare l'etichetta "Modalità demo". Il pannello `/admin` in questa modalità spiega che manca la configurazione.

Altri comandi utili:
- `npm run build` crea la cartella `out/` con il sito pronto da pubblicare.
- `npm run typecheck` controlla i tipi TypeScript.

Parametri utili nell'indirizzo, per fare delle prove: `?q=low` forza la qualità ridotta, `?q=high` quella alta (e disattiva l'adattamento automatico).

## 2. Come si usa il sito

Nella home i comandi sono: rotella del mouse, trackpad, trascinamento con il mouse, swipe sul telefono, frecce della tastiera. La pellicola si aggancia sempre a un fotogramma. Un clic su una voce laterale la porta al centro, un clic su quella centrale la apre (anche Invio o Spazio). Il pulsante IT/EN cambia lingua, l'altoparlante attiva o disattiva i suoni (la scelta viene ricordata).

Altre cose da sapere sul sito: al primo accesso compare un conto alla rovescia da pellicola (5-4-3-2-1) mentre la scena si prepara; su PC il cursore diventa un mirino e sopra le immagini del portfolio compare una lente d'ingrandimento; sul telefono, inclinando il dispositivo, pellicola e primo piano si muovono leggermente (su iPhone chiede il consenso al primo tocco); il colore del bagliore del portfolio si adatta ai colori dell'immagine che stai guardando. I suoni (scatto della pellicola, otturatore, diapositiva, ciak e un leggero ronzio di proiettore) si regolano dal menu accanto all'altoparlante: volume e ronzio si possono spegnere, e la scelta viene ricordata.

Le pagine Fotografia, Cinema e Grafica mostrano un lavoro alla volta in primo piano, come una stampa vintage (o uno schermo da proiezione per i video), sopra la pellicola 3D sfocata. Si passa al lavoro successivo con la rotella, lo swipe verticale, le frecce su/giù o toccando la striscia di miniature in basso; se un lavoro ha più immagini si scorrono di lato. Le immagini non vengono mai ritagliate. I video sono solo link YouTube o Vimeo: si vede la miniatura e il player parte al clic.

## 3. Cambiare colori e resa vintage

Tutto è in un unico file: `src/config/theme.ts`.
- Colori del bagliore e delle pagine: Fotografia `#3B82F6`, Cinema `#F59E0B`, Grafica `#EC4899`, Chi sono `#8B5CF6`, Contatti `#2DD4BF`.
- Sezione `grade`: saturazione, grana, sbavature di luce, vignettatura e toni della scena 3D (si applica a home e portfolio).
- Sezione `spotlight`: intensità del faro bianco (`opacity` per il cono, `pool` per la macchia sul fotogramma).

Nome, scuola e indirizzo di studio sono in `src/config/site.ts`.

## 4. Creare il progetto Supabase

1. Crea un account su https://supabase.com e un nuovo progetto (piano gratuito). Scegli una regione europea e annota la password del database.
2. Nel progetto apri **SQL Editor**, crea una nuova query, incolla tutto il contenuto di `supabase/schema.sql` e premi **Run**. Crea tabelle, regole di sicurezza (RLS) e il bucket di archiviazione `portfolio`.
3. Crea l'amministratore: **Authentication > Users > Add user > Create new user**. Inserisci email e password e spunta **Auto Confirm User**.
4. Registralo come amministratore: torna nel SQL Editor ed esegui questa query, con la tua email al posto di quella di esempio.

   `insert into public.admins (user_id) select id from auth.users where email = 'LA-TUA-EMAIL@esempio.it';`

5. Disattiva la registrazione pubblica: **Authentication > Sign In / Providers** (in alcune versioni **Authentication > Providers > Email**) e spegni **Allow new users to sign up**. Anche se restasse attiva, un nuovo utente non sarebbe amministratore e non potrebbe scrivere nulla, ma è meglio chiuderla.
6. Copia le due chiavi da **Project Settings > API**: **Project URL** e la chiave **anon / public**. Non usare mai la chiave `service_role` e non metterla in nessun file del sito.

Sicurezza: la chiave `anon` è pubblica per natura e finisce nel sito. A proteggere i dati sono le regole RLS: il pubblico legge solo i lavori pubblicati, scrive solo l'utente registrato in `admins`. Le immagini si caricano direttamente dal browser a Supabase Storage, quindi il limite di 4,5 MB delle funzioni di Vercel non c'entra.

## 5. Variabili d'ambiente

Copia `.env.example` in `.env.local` e compila:
- `NEXT_PUBLIC_SUPABASE_URL`: il Project URL.
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`: la chiave anon.
- `NEXT_PUBLIC_BASE_PATH`: lascia vuoto in locale, su Vercel e su Tophost. Su GitHub Pages è il nome del repository con la barra davanti (per questo repository `/portfolio`); il workflow lo imposta da solo.

Le variabili `NEXT_PUBLIC_*` vengono inserite nel sito al momento della build: se le cambi, devi rifare la build e ripubblicare.

## 6. Pubblicare il sito

### GitHub Pages (consigliato per iniziare)

1. Porta il codice sul ramo `main` del repository.
2. Nel repository apri **Settings > Pages** e in **Source** scegli **GitHub Actions**.
3. Apri **Settings > Secrets and variables > Actions > New repository secret** e crea `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY` con i valori di Supabase. Vanno bene sia come secret del repository sia come secret dell'ambiente `github-pages`: il workflow legge entrambi.
4. A ogni aggiornamento di `main` il workflow `.github/workflows/pages.yml` costruisce e pubblica il sito su `https://<utente>.github.io/<repository>/`.

Se in futuro userai un dominio personalizzato alla radice, apri `pages.yml` e imposta `NEXT_PUBLIC_BASE_PATH` come stringa vuota.

### Vercel

1. Su https://vercel.com scegli **Add New > Project** e importa il repository.
2. Il framework viene riconosciuto come Next.js. Aggiungi le due variabili `NEXT_PUBLIC_SUPABASE_URL` e `NEXT_PUBLIC_SUPABASE_ANON_KEY`. Non impostare `NEXT_PUBLIC_BASE_PATH`.
3. Premi **Deploy**. Ogni push aggiorna il sito.

### Tophost (o altro hosting classico)

1. Sul tuo computer crea `.env.local` con le variabili Supabase (senza `NEXT_PUBLIC_BASE_PATH`) ed esegui `npm run build`.
2. Con un client FTP carica **il contenuto** della cartella `out/` nella cartella pubblica del dominio (di solito `public_html`). Il file `.htaccess` incluso imposta la pagina 404 e la cache.
3. Per ogni aggiornamento del codice ripeti build e caricamento. I contenuti (lavori, foto, testi) invece si cambiano da `/admin` e compaiono subito, senza rifare la build.

Se il sito sta in una sottocartella del dominio, imposta `NEXT_PUBLIC_BASE_PATH=/nome-sottocartella` prima della build.

## 7. Il pannello /admin

Apri `https://tuo-sito/admin/` e accedi con l'email e la password create su Supabase. Funziona anche da telefono.

- **Dashboard**: lavori totali, pubblicati, bozze, spazio usato, lavori per categoria, azioni rapide e ultime modifiche.
- **Lavori**: crea, modifica, duplica, sposta nel cestino e riordina (frecce su/giù oppure trascinamento). Per ogni lavoro: categoria, titolo e descrizione in italiano e inglese (se manca l'inglese si mostra l'italiano), anno, immagini, link video, copertina (stella) e stato Bozza/Pubblicato.
- **Anteprima dal vivo**: a destra dell'editor (su telefono con il pulsante Anteprima) vedi il lavoro con gli stessi componenti del sito, su telefono o PC, in italiano o inglese, mentre scrivi.
- **Salvataggio automatico**: una copia locale delle modifiche viene salvata mentre scrivi (se chiudi per sbaglio, alla riapertura puoi ripristinarla). I lavori in bozza vengono salvati in automatico anche su Supabase; i lavori già pubblicati non cambiano finché non premi **Salva**.
- **Cestino**: i lavori eliminati si possono ripristinare o cancellare per sempre (con i loro file). Il cestino richiede la colonna `deleted_at`: se il progetto Supabase esisteva già, riesegui `supabase/schema.sql` nello SQL Editor (si può rieseguire senza danni).
- **Immagini**: trascina anche più file insieme nell'area tratteggiata. Vengono ridimensionate nel browser (lato lungo 2400 px, formato WebP) e caricate direttamente su Supabase Storage, 3 alla volta, con la barra di avanzamento su ogni riquadro. Si riordinano trascinando (o con le frecce ‹ ›).
- **Video**: incolla un link YouTube o Vimeo. Per YouTube la miniatura è automatica; per Vimeo viene letta al salvataggio.
- **Chi sono**: foto, biografia (IT/EN), percorso e programmi usati.
- **Contatti**: email, Instagram e profilo YouTube/Vimeo. I campi vuoti non compaiono sul sito. Non c'è nessun modulo.
- **Password**: cambio della password.
- In alto vedi lo **spazio usato** rispetto a 1 GB del piano gratuito.

## 8. Se il progetto Supabase va in pausa

Sul piano gratuito Supabase mette in pausa i progetti senza attività per circa una settimana. Il sito in quel caso smette di caricare i contenuti.

Per riattivarlo: accedi a https://supabase.com/dashboard, apri il progetto e premi **Restore project**. I dati restano, ma un progetto in pausa si può ripristinare solo per un periodo limitato (oggi circa 90 giorni): non lasciarlo fermo a lungo. Dopo il ripristino ci vogliono alcuni minuti.

Per evitare la pausa, il repository include `.github/workflows/keepalive.yml`: due volte a settimana fa una piccola lettura al database. Funziona se hai creato i due secret di GitHub (punto 6). Puoi lanciarlo a mano da **Actions > Tieni attivo Supabase > Run workflow**.

## 9. Prestazioni, telefono e accessibilità

- La qualità si adatta al dispositivo: sui telefoni deboli si abbassa la risoluzione e si spegne il post-processing; se i fotogrammi al secondo sono bassi, la qualità scende da sola.
- Senza WebGL compare una versione 2D con le stesse icone e gli stessi comandi.
- Con `prefers-reduced-motion` la transizione "proiettore" diventa una semplice dissolvenza e la grana smette di animarsi.
- La transizione non supera 3 lampi al secondo (due leggeri sfarfallii e un lampo finale in 1,2 secondi).
- I suoni sono generati nel browser (Web Audio): nessun file, nessuna licenza. Partono solo dopo la prima interazione dell'utente.
- Le immagini si caricano quando servono; i player video solo al clic.

## 10. Struttura dei file

- `src/config/theme.ts`: colori, voci della home, resa vintage. `src/config/site.ts`: dati fissi.
- `src/app/`: pagine (home, categorie, chi sono, contatti, admin).
- `src/components/home/`: scena 3D della home (pellicola 35 mm in `film.ts`, faro e post-processing in `filmWorld.ts`), comandi del carosello, titolo.
- `src/components/transition/`: transizione "proiettore".
- `src/components/work/`: portfolio (scena 3D di sfondo, stampe in primo piano, navigazione). `src/components/pages/`: Chi sono e Contatti (stesso stile, con il ciak). `src/components/admin/`: pannello admin.
- `src/lib/`: Supabase, dati, lingue, audio, qualità, ridimensionamento immagini.
- `src/icons/icons.ts`: le cinque icone originali (fotocamera, cinepresa, penna Bézier, persona, busta).
- `src/data/sample.ts`: dati di esempio della modalità demo.
- `supabase/schema.sql`: tabelle, regole RLS, bucket.
- `.github/workflows/`: pubblicazione su GitHub Pages e anti-pausa Supabase.

## 11. Problemi comuni

- **Pagina bianca su GitHub Pages**: controlla che in **Settings > Pages** la sorgente sia **GitHub Actions** e che il workflow sia finito senza errori.
- **Il sito mostra "Modalità demo"**: le variabili Supabase non erano presenti durante la build. Impostale e ripubblica.
- **"Accesso non autorizzato" in /admin**: l'utente non è nella tabella `admins`. Rifai il punto 4 della sezione Supabase.
- **Le immagini non si caricano**: verifica che esista il bucket `portfolio` (esegui di nuovo lo schema) e di aver effettuato l'accesso come amministratore.
- **Scena 3D lenta**: prova `?q=low` nell'indirizzo; se così va bene, la qualità automatica sta sopravvalutando il dispositivo.
