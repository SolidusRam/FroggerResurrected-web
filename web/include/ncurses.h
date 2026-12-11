/* Shim per la build web: il codice di ver_thread include <ncurses.h>,
 * nel browser lo stesso API viene fornito da PDCurses (backend SDL2). */
#pragma once
#include <curses.h>
