# Checklist regressione EFFE OS

Da eseguire dopo modifiche a pagamenti, pacchetti, clienti, dashboard, statistiche o preventivi.

## 1. Accesso

- Login con password corretta
- Password errata rifiutata
- Logout elimina la sessione
- Sessione scaduta riporta al login

## 2. Cliente e pacchetto

Creare o usare un cliente test.

Verificare:

- Stato = Attivo
- Canone mensile = 500 €
- Pagamenti automatici = Attivi
- Data inizio pacchetto valida
- Salvataggio senza errori

Atteso: la rata del mese viene generata una sola volta.

## 3. Acconto

Su una rata da 500 €:

1. registra acconto 200 €;
2. verifica stato `Parzialmente pagato`;
3. verifica Incassato = 200 €;
4. verifica Residuo = 300 €;
5. verifica movimento Entrata = 200 €.

## 4. Secondo acconto

Registra altri 100 €.

Atteso:

- Incassato totale = 300 €
- Residuo = 200 €
- una sola rata nella sezione Pagamenti
- due movimenti distinti negli incassi

## 5. Conferma incasso

Premi Conferma incasso.

Atteso:

- viene registrato soltanto il residuo di 200 €
- stato = Pagato
- residuo = 0 €
- totale incassato = 500 €
- nessun doppio movimento

## 6. Sync pagamenti

Eseguire o provocare il sync.

Atteso:

- la rata pagata non cambia;
- gli acconti restano;
- nessuna rata duplicata per lo stesso cliente/mese.

## 7. Cliente disattivato

Portare il cliente a Disattivato/Pausa/Terminato.

Atteso:

- nessuna nuova rata aperta;
- storico pagato conservato;
- statistiche aggregate escludono il cliente non attivo secondo la logica prevista.

## 8. Riattivazione

Riportare il cliente ad Attivo.

Atteso:

- il sync rigenera soltanto le rate dovute e mancanti;
- nessun duplicato.

## 9. Sospensione canone

Sospendere un mese futuro.

Atteso:

- nessuna rata automatica aperta nel mese sospeso;
- rate già pagate o con acconti non vengono eliminate;
- alla riattivazione il sync torna coerente.

## 10. Dashboard

Verificare:

- Previsto mese = totale nominale rate del mese;
- Incassato mese = incassi effettivi sulle rate del mese;
- Da incassare mese = somma residui;
- arretrati = residui reali, non importi nominali.

## 11. Preventivi

Creare un preventivo con:

- voce una tantum;
- voce mensile;
- sconto % su una voce;
- sconto € su un'altra voce.

Atteso:

- totale riga corretto;
- IVA applicata dopo lo sconto;
- riepilogo una tantum / ricorrente corretto;
- anteprima uguale al contenuto salvato;
- duplicazione conserva le voci;
- conversione a pacchetto usa gli importi scontati previsti.

## 12. Integrità sistema

Aprire:

`Impostazioni → Integrità sistema → Esegui controllo`

Atteso in condizioni normali:

- overpaid = 0
- paid_with_residual = 0
- invalid_partial_status = 0
- duplicate_auto_periods = 0
- orphan_receipts = 0

Qualsiasi valore > 0 va analizzato prima di ulteriori modifiche ai dati.


## 13. Più servizi sullo stesso cliente

Configurare sullo stesso cliente:

- Gestione Social — Ricorrente mensile — 450 €
- Meta Ads — Ricorrente mensile — 150 €
- Sito Web — Progetto — 1.200 €

Atteso:

- MRR equivalente = 600 €
- due rate ricorrenti distinte ogni mese
- una rata progetto distinta per il sito
- nessuna fusione degli importi
- ogni riga Pagamenti mostra il proprio servizio

## 14. Migrazione cliente legacy

Su un cliente con una rata legacy già Pagata o Parzialmente pagata nel mese corrente, aggiungere servizi v32.

Atteso:

- la rata storica resta intatta
- non viene generata una seconda rata ricorrente per lo stesso mese durante la migrazione
- dai mesi successivi i pagamenti vengono generati per servizio

## 15. Stato servizio

Provare:

- Attivo → Sospeso
- Attivo → Terminato
- Ricorrente → Progetto

Atteso:

- rate completamente aperte non più dovute vengono eliminate
- rate pagate/parziali restano nello storico
- cambio Ricorrente → Progetto genera una sola rata progetto coerente

## 16. Preventivo → Lead → Cliente

Creare un preventivo scegliendo **Nuovo contatto**.

Atteso:

1. viene creato automaticamente un Lead;
2. il preventivo compare nella scheda Lead;
3. Segna inviato registra la data;
4. Accetta registra la data di accettazione;
5. Converti in cliente mantiene preventivo e appuntamenti collegati;
6. Attiva servizi crea una voce cliente separata per ogni riga del preventivo;
7. i pagamenti vengono generati separatamente per servizio.

## 17. Calendario

Verificare:

- Mese / Settimana / Giorno
- doppio click su giorno
- doppio click su slot orario
- modifica evento
- collegamento a cliente
- collegamento a lead
- drag & drop su altro giorno
- drag & drop su altro orario
- durata mantenuta dopo lo spostamento
- eventi sovrapposti visibili affiancati

## 18. Scheda cliente

Verificare dalla sola scheda cliente:

- modifica anagrafica
- aggiungi/modifica/rimuovi servizio
- nuovo preventivo
- nuovo appuntamento
- pagamenti
- fatture
- contratti
- report
- storico documenti
- KPI economici aggiornati

## 19. Scheda lead

Verificare:

- modifica anagrafica
- follow-up
- nuovo preventivo
- nuovo appuntamento
- storico preventivi/appuntamenti
- conversione a cliente
- collegamenti conservati dopo conversione
