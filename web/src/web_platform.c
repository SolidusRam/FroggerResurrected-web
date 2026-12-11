/* web_platform.c — ciò che nel browser sostituisce il sistema operativo.
 *
 * 1) Audio: sostituisce ver_thread/src/audio.c.
 *
 * La versione originale usa fork()+aplay, che nel browser non esistono.
 * Qui la stessa interfaccia (audio.h) suona i .wav con Web Audio.
 * Le chiamate arrivano dai thread di gioco (Web Worker), dove AudioContext
 * non esiste: MAIN_THREAD_ASYNC_EM_ASM inoltra il codice al thread
 * principale della pagina senza bloccare il chiamante. */
#include "../../singleplayer/ver_thread/include/audio.h"
#include <emscripten.h>
#include <stdlib.h>

/* 2) Dimensione del "terminale": PDCurses la legge da queste variabili
 * d'ambiente in initscr(). Il costruttore gira prima di main(), così
 * main.c resta quello originale. */
__attribute__((constructor))
static void web_terminal_size(void) {
    setenv("PDC_LINES", "24", 1);
    setenv("PDC_COLS", "80", 1);
}

void play_sound(SoundType sound) {
    MAIN_THREAD_ASYNC_EM_ASM({
        if (globalThis.froggerAudio) globalThis.froggerAudio.play($0);
    }, (int)sound);
}

void toggle_background_music(bool play) {
    MAIN_THREAD_ASYNC_EM_ASM({
        if (globalThis.froggerAudio) globalThis.froggerAudio.music($0);
    }, play ? 1 : 0);
}

void cleanup_audio(void) {
    toggle_background_music(false);
}

/* 3) Tastiera.
 *
 * SDL2 riceve i tasti sul thread che ha chiamato SDL_Init, cioè quello di
 * main() che chiama initscr(). In ver_thread quel thread resta fermo in
 * pthread_join() per tutta la partita: un Web Worker bloccato non legge la
 * sua coda di messaggi, quindi i tasti (e mouse, resize, ...) resterebbero
 * in coda per sempre, accumulandosi in memoria.
 *
 * Soluzione: subito dopo initscr() togliamo tutti gli ascoltatori registrati
 * da SDL e ne mettiamo uno nostro che gira sul thread principale della
 * pagina e consegna i tasti a SDL con SDL_PushEvent (thread-safe). Il
 * player_thread li riceve poi da getch() come in ncurses.
 * Il Makefile compila main.c con -Dinitscr=web_initscr. */
#include <curses.h>
#include <emscripten/html5.h>
#include <SDL.h>
#include <string.h>

static void push_text(const char* key) {
    SDL_Event ev;
    memset(&ev, 0, sizeof(ev));
    ev.type = SDL_TEXTINPUT;
    ev.text.timestamp = SDL_GetTicks();
    strncpy(ev.text.text, key, sizeof(ev.text.text) - 1);
    SDL_PushEvent(&ev);
}

static void push_keydown(SDL_Keycode sym) {
    SDL_Event ev;
    memset(&ev, 0, sizeof(ev));
    ev.type = SDL_KEYDOWN;
    ev.key.timestamp = SDL_GetTicks();
    ev.key.state = SDL_PRESSED;
    ev.key.keysym.sym = sym;
    ev.key.keysym.scancode = SDL_GetScancodeFromKey(sym);
    SDL_PushEvent(&ev);
}

static EM_BOOL on_keydown(int type, const EmscriptenKeyboardEvent* e, void* user) {
    (void)type; (void)user;
    if (e->ctrlKey || e->metaKey || e->altKey) return EM_FALSE; /* scorciatoie del browser */

    SDL_Keycode sym = 0;
    if      (!strcmp(e->key, "ArrowUp"))    sym = SDLK_UP;
    else if (!strcmp(e->key, "ArrowDown"))  sym = SDLK_DOWN;
    else if (!strcmp(e->key, "ArrowLeft"))  sym = SDLK_LEFT;
    else if (!strcmp(e->key, "ArrowRight")) sym = SDLK_RIGHT;
    else if (!strcmp(e->key, "Enter"))      sym = SDLK_RETURN;
    else if (!strcmp(e->key, "Escape"))     sym = SDLK_ESCAPE;

    if (sym) { push_keydown(sym); return EM_TRUE; }
    if (strlen(e->key) == 1) { push_text(e->key); return EM_TRUE; } /* EM_TRUE: niente scroll con spazio */
    return EM_FALSE;
}

WINDOW* web_initscr(void) {
    WINDOW* w = initscr();
    emscripten_html5_remove_all_event_listeners();
    emscripten_set_keydown_callback_on_thread(EMSCRIPTEN_EVENT_TARGET_WINDOW, NULL, EM_TRUE,
                                              on_keydown, EM_CALLBACK_THREAD_CONTEXT_MAIN_BROWSER_THREAD);
    return w;
}
