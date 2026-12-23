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

## Come si usa

1. Uno crea un tavolo e manda agli altri il link, il QR o il codice di 6 caratteri.
2. Ognuno entra con nome, cellulare e budget. Il budget è solo un limite: nessuno versa niente.
3. Si sceglie chi tiene il tabellone. Quella persona apre le partite, fissa il prezzo della cartella e assegna i premi.
4. Si gioca con la tombola vera. Chi vince riceve la somma sul suo saldo; a pari merito si divide.
5. In **Conti** ognuno legge a chi deve dare i soldi o da chi li riceve. Si paga una volta sola, a fine serata.

Ogni tavolo è separato dagli altri e accoglie fino a 50 persone. Tra una partita e l'altra il tabellone può passare di mano.

## Metterlo online

Serve un account [Cloudflare](https://dash.cloudflare.com/sign-up); basta il piano gratuito, che ha dei limiti giornalieri di utilizzo.

[![Deploy to Cloudflare](https://deploy.workers.cloudflare.com/button)](https://deploy.workers.cloudflare.com/?url=https://github.com/vito0000/salvadanaio-tombola)

Oppure dal terminale, con Node.js 22 o più recente:

```sh
git clone https://github.com/vito0000/salvadanaio-tombola.git
cd salvadanaio-tombola
npm install
npm run deploy
```

Per provarlo sul proprio computer: `npm run dev`.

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
