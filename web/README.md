# Frogger Resurrected nel browser

La versione `singleplayer/ver_thread` compilata in WebAssembly con
[Emscripten](https://emscripten.org). Il codice C del gioco è lo stesso
della versione da terminale; cambia solo ciò che nel browser non esiste.

| Nel terminale | Nel browser |
|---|---|
| ncurses | [PDCurses](https://pdcurses.org) 3.9 con backend SDL2 (stesso API) |
| pthread | pthread di Emscripten: ogni thread è un Web Worker con memoria condivisa |
| `fork()` + `aplay` per l'audio | Web Audio (`src/web_platform.c`, `shell/frogger.js`) |
| `execl()` per ricominciare | un ciclo in `main.c` (`#ifdef __EMSCRIPTEN__`) |
| tastiera del terminale | un ascoltatore sulla pagina che passa i tasti a SDL (vedi sotto) |

## Compilare e provare

```sh
# una volta: Emscripten nella home
git clone https://github.com/emscripten-core/emsdk.git ~/.local/share/emsdk
~/.local/share/emsdk/emsdk install latest && ~/.local/share/emsdk/emsdk activate latest

source ~/.local/share/emsdk/emsdk_env.sh
make            # scarica PDCurses la prima volta, produce dist/
make serve      # http://localhost:8000
```

`dist/` è un sito statico: si pubblica così com'è. Su GitHub Pages è
servito dal ramo `gh-pages`, che contiene solo `dist/` compilato in locale
(Emscripten 7.0.5), senza build in CI. Per aggiornarlo: `make publish`. Aprire `index.html` dal
disco (`file://`) non funziona.

**Prova automatica** (Chromium headless, solo swiftshader):

```sh
tools/prova-browser.sh /tmp/prova           # avvio, tasti, pausa: foto in /tmp/prova
DURATA=90 tools/prova-browser.sh /tmp/prova # partita lunga: conta i Web Worker nel tempo
```

## Cose da sapere

- **Header COOP/COEP.** I pthread usano `SharedArrayBuffer`, che il browser
  concede solo alle pagine "cross-origin isolated". `tools/serve.py` manda gli
  header. Sugli hosting statici che non li permettono (GitHub Pages)
  `coi-serviceworker.js` li aggiunge al primo caricamento, che si ricarica
  una volta da solo.
- **Tastiera.** SDL riceve i tasti sul thread che ha chiamato `initscr()`, cioè
  `main()`, che però resta fermo in `pthread_join()` per tutta la partita. Un
  worker bloccato non legge la sua coda, quindi i tasti non arriverebbero mai.
  `web_initscr()` toglie gli ascoltatori di SDL e ne registra uno sul thread
  della pagina che usa `SDL_PushEvent()`. `main.c` viene compilato con
  `-Dinitscr=web_initscr`.
- **Un worker per thread.** 16 coccodrilli, il giocatore, il gioco e un
  thread per ogni proiettile: `PTHREAD_POOL_SIZE=40` prepara i worker in
  anticipo, gli altri si creano al bisogno.

## Correzioni al codice di ver_thread emerse nel porting

Valgono anche per la versione da terminale:

1. **Deadlock a tempo scaduto** (`game.c`): `game_thread` chiamava
   `reset_player_safely()` tenendo `game_mutex`, che la funzione blocca di
   nuovo. Il gioco si bloccava la prima volta che il tempo finiva.
2. **Thread dei proiettili mai raccolti** (`projectiles.c`, `main.c`): senza
   join né detach ogni proiettile lasciava un thread zombie. Nel browser erano
   circa 100 Web Worker in più al minuto. Ora i proiettili sono detached e un
   contatore atomico dice a `run_game()` quando sono usciti tutti.
3. **Doppio free degli argomenti dei coccodrilli** (`crocodile.c`): il thread
   liberava `arg` uscendo da solo, e `run_game()` lo liberava di nuovo.
4. **Prototipi mancanti** (`game.h`, `buffer.c`, `player.c`): `buffer_*`,
   `usleep` e `draw_game_state` erano usate senza dichiarazione. Clang lo
   considera un errore.
