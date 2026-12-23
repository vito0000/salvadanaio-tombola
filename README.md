<p align="center"><img src="public/logo.svg" width="180" alt="Il maialino salvadanaio"></p>

# Il salvadanaio della tombola

**La tombola senza monetine e senza contanti.**

A ogni tombolata è la stessa storia: chi non ha spiccioli, chi ha solo una banconota da 20, chi presta 50 centesimi e poi se li dimentica, il resto da fare a ogni partita e il mucchietto di monete da contare a ogni vincita.

Questo sito toglie di mezzo le monete. La tombola resta quella vera, con cartelle, tabellone e numeri sul tavolo; al posto dei contanti c'è un salvadanaio sul telefono:

- **per comprare le cartelle** basta un tocco: la spesa si scala dal tuo budget, senza spiccioli e senza resto;
- **quando qualcuno vince**, il premio è già calcolato e gli arriva subito sul saldo;
- **a fine serata** il sito ha fatto tutti i conti e dice a ognuno **a chi deve dare i soldi, o da chi li riceve, e quanto**.

Invece di decine di monete che girano per tutta la sera, resta un solo giro di pagamenti alla fine, in contanti o con l'app che preferite.

![Schermate: inizio, acquisto delle cartelle, vincita, conti](docs/schermate.png)

**Indice:** [Metterlo online](#metterlo-online) · [Come si usa](#come-si-usa) · [Come fa i conti](#come-fa-i-conti) · [Prima di usarlo](#prima-di-usarlo)

## Metterlo online

Serve un account Cloudflare, che ospita il sito. Basta il [piano gratuito](https://dash.cloudflare.com/sign-up): ha dei [limiti giornalieri](https://developers.cloudflare.com/workers/platform/limits/), larghi per delle tombolate tra amici. Scegli uno dei due modi.

### Modo 1: con un pulsante, senza installare niente

Serve anche un account GitHub.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/vito0000/salvadanaio-tombola)

1. Premi il pulsante e accedi a Cloudflare.
2. Collega il tuo account GitHub: Cloudflare ci crea una tua copia del progetto.
3. Lascia le impostazioni proposte e conferma.
4. Alla fine compare un indirizzo che termina con `workers.dev`: è il tuo sito.

### Modo 2: dal computer

1. Installa [Node.js](https://nodejs.org), versione 22 o più recente.
2. Scarica il progetto: in questa pagina premi **Code**, poi **Download ZIP**, ed estrai la cartella.
3. Apri il terminale **dentro quella cartella**. Su Windows: aprila in Esplora file, scrivi `cmd` nella barra dell'indirizzo e premi Invio.
4. Scrivi questi due comandi, uno alla volta:

   ```sh
   npm install
   npm run deploy
   ```

5. La prima volta si apre il browser: accedi a Cloudflare e premi **Allow**. Se il terminale ti chiede di scegliere un nome per l'indirizzo `workers.dev`, scrivine uno a piacere.
6. Quando finisce, il terminale mostra il link del sito, tipo `https://salvadanaio-tombola.tuonome.workers.dev`. Aprilo: se vedi il maialino, è fatta.

### Dopo

- **Provarlo solo sul tuo computer:** `npm run dev`, poi apri l'indirizzo che compare nel terminale.
- **Cambiare il nome nell'indirizzo:** modifica `name` in `wrangler.jsonc` prima di pubblicare.
- **Aggiornarlo:** modifica i file e rilancia `npm run deploy`. Tavoli e saldi restano.
- **Toglierlo:** `npx wrangler delete`. Cancella anche tutti i tavoli.

### Se qualcosa non va

| Problema | Cosa fare |
|---|---|
| `npm` non è riconosciuto | Installa Node.js, poi chiudi e riapri il terminale |
| Si è collegato all'account Cloudflare sbagliato | `npx wrangler logout`, poi di nuovo `npm run deploy` |
| Il link non si apre subito | La prima volta può volerci qualche minuto |
| Un telefono mostra la versione vecchia | Ricarica la pagina |

## Come si usa

Servono la tombola vera e un telefono a testa. Non c'è niente da installare.

### Per cominciare

1. Uno apre il sito e preme **Crea un tavolo**. Il tavolo ha un codice di 6 caratteri.
2. Ognuno entra dal link, dal QR o scrivendo il codice, poi mette **nome, cellulare e budget**. Il budget è il massimo che vuoi giocarti: non versi niente.
3. Decidete insieme **chi tiene il tabellone** e toccate il suo nome. Solo a quella persona compare la scheda **Cassa**.

### A ogni partita

| Chi tiene il tabellone | Tutti gli altri |
|---|---|
| In **Cassa** fissa il prezzo della cartella e preme **Apri la vendita** | In **Gioco** scelgono quante cartelle prendere e premono **Metti** |
| Preme **Chiudi le vendite e gioca** ed estrae i numeri | Giocano con le cartelle vere |
| Quando uno vince, preme **Assegna** e tocca il suo nome | Chi vince lo grida, poi vede la vincita sul telefono |

- **Più vincitori con lo stesso numero:** si toccano tutti i nomi e il premio si divide.
- **Premio dato per sbaglio:** *Annulla premio*, poi si riassegna.
- **Soldi finiti:** *Ricarica*. Non cambia quanto devi: alla fine conta solo quanto hai vinto o perso.
- **Qualcuno non ha il telefono:** chi gestisce lo aggiunge dalla Cassa e gli segna le cartelle.
- **Cambio di mano:** finita la partita, il tabellone può restare alla stessa persona o passare a un'altra.

Se non cambi le quote, il montepremi si divide così: terno 10%, quaterna 15%, cinquina 25%, tombola 50%. Si possono cambiare a ogni partita e aggiungere ambo e tombolino, purché facciano 100%.

### A fine serata

Aprite **Conti**. Ognuno trova la sua frase:

- riquadro **rosa**, *"Finora devi dare 4,00 €"*: sotto c'è a chi;
- riquadro **verde**, *"Finora devi ricevere 5,00 €"*: sotto c'è da chi.

Pagate una volta sola, guardando il totale: somma già tutte le partite. Lo storico più in basso serve solo a vedere com'è andata ogni partita. Quando avete finito, chi gestisce può premere **Cancella tutto**.

## Come fa i conti

Per ogni persona: **risultato = premi presi − soldi spesi in cartelle**, sommando tutte le partite finite. La somma di tutti i risultati è sempre zero, perché quello che entra nel salvadanaio viene vinto da qualcuno.

Per i pagamenti, chi deve dare di più viene abbinato a chi deve ricevere di più, finché sono tutti pari. I passaggi sono al massimo uno in meno del numero dei giocatori. Gli importi sono in centesimi interi; quelli che avanzano dalle percentuali vanno alla tombola.

`npm test` gioca serate intere su tre tavoli insieme, da 10, 15 e 50 persone, e rifà ogni conto da zero.

## Com'è fatto

| Cartella | Contenuto |
|---|---|
| `src/worker.js` | Il server: un Durable Object per ogni tavolo |
| `public/` | Le pagine, in HTML, CSS e JavaScript senza framework |
| `test/` | La simulazione delle serate |

Il numero massimo di persone, i giorni di conservazione e gli altri limiti sono in cima a `src/worker.js`. Quelli sulle richieste sono in `wrangler.jsonc`.

## Prima di usarlo

- **Dati personali.** Il sito salva nome e cellulare. Il numero lo vede solo chi tiene il tabellone e serve per rientrare e per i messaggi WhatsApp. Un tavolo fermo da 30 giorni viene cancellato; chi gestisce può farlo prima con *Cancella tutto*. Se lo metti online per altri, di quei dati rispondi tu.
- **Accesso semplice.** Non ci sono password né codici di verifica: chi conosce il codice del tavolo, il nome e il numero di un giocatore può entrare al suo posto. Va bene tra persone che si fidano.
- **Niente soldi veri.** Il sito fa solo i conti, non riceve e non invia denaro. È pensato per tombolate private tra amici e parenti: il gioco a soldi aperto al pubblico ha regole proprie.

## Licenza

[MIT](LICENSE). Il carattere Bricolage Grotesque è distribuito con licenza [SIL OFL](licenze/Bricolage-Grotesque-OFL.txt); il generatore di QR è di [Kazuhiko Arase](https://github.com/kazuhikoarase/qrcode-generator), licenza MIT.
