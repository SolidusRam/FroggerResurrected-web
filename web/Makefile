# Build web di Frogger Resurrected (strada A: codice di ver_thread quasi
# invariato + PDCurses/SDL2 + pthread di Emscripten).
#
#   source ~/.local/share/emsdk/emsdk_env.sh
#   make            -> dist/
#   make serve      -> http://localhost:8000 (con gli header COOP/COEP)

EMCC     ?= emcc
GAME_DIR  = ../singleplayer/ver_thread
PDC_DIR   = third_party/PDCurses
BUILD     = build
DIST      = dist

# Sorgenti del gioco: tutti quelli di ver_thread tranne audio.c (fork+aplay)
GAME_SRCS = $(filter-out $(GAME_DIR)/src/audio.c,$(wildcard $(GAME_DIR)/src/*.c))
WEB_SRCS  = src/web_platform.c
PDC_SRCS  = $(wildcard $(PDC_DIR)/pdcurses/*.c) $(wildcard $(PDC_DIR)/sdl2/pdc*.c)

COMMON  = -O2 -pthread -sUSE_SDL=2
CFLAGS  = $(COMMON) -Iinclude -I$(PDC_DIR) -I$(GAME_DIR)/include -Wall -Wno-unused-parameter
PDC_CFLAGS = $(COMMON) -I$(PDC_DIR) -I$(PDC_DIR)/sdl2 -w

LDFLAGS = $(COMMON) \
  -sPROXY_TO_PTHREAD \
  -sPTHREAD_POOL_SIZE=40 \
  -sINITIAL_MEMORY=128MB \
  -sENVIRONMENT=web,worker \
  --shell-file shell/index.html

GAME_OBJS = $(patsubst $(GAME_DIR)/src/%.c,$(BUILD)/game/%.o,$(GAME_SRCS))
WEB_OBJS  = $(patsubst src/%.c,$(BUILD)/web/%.o,$(WEB_SRCS))
PDC_OBJS  = $(patsubst $(PDC_DIR)/%.c,$(BUILD)/pdc/%.o,$(PDC_SRCS))

PDC_TAG   = 3.9

all: $(PDC_DIR)/curses.h
	$(MAKE) $(DIST)/index.html

# PDCurses (pubblico dominio) non è nel repo: si scarica alla prima build.
$(PDC_DIR)/curses.h:
	git clone --depth 1 --branch $(PDC_TAG) https://github.com/wmcbrine/PDCurses.git $(PDC_DIR)

$(DIST)/index.html: $(GAME_OBJS) $(WEB_OBJS) $(PDC_OBJS) shell/index.html shell/frogger.js
	@mkdir -p $(DIST)/audio
	$(EMCC) -o $@ $(GAME_OBJS) $(WEB_OBJS) $(PDC_OBJS) $(LDFLAGS)
	cp shell/frogger.js shell/coi-serviceworker.js $(DIST)/
	cp ../audio/*.wav $(DIST)/audio/

$(BUILD)/game/%.o: $(GAME_DIR)/src/%.c
	@mkdir -p $(dir $@)
	$(EMCC) $(CFLAGS) -c $< -o $@

# main.c: initscr() passa da web_initscr() (vedi src/web_platform.c, tastiera)
$(BUILD)/game/main.o: $(GAME_DIR)/src/main.c Makefile
	@mkdir -p $(dir $@)
	$(EMCC) $(CFLAGS) -Dinitscr=web_initscr -c $< -o $@

$(BUILD)/web/%.o: src/%.c
	@mkdir -p $(dir $@)
	$(EMCC) $(CFLAGS) -c $< -o $@

$(BUILD)/pdc/%.o: $(PDC_DIR)/%.c
	@mkdir -p $(dir $@)
	$(EMCC) $(PDC_CFLAGS) -c $< -o $@

serve: all
	python3 tools/serve.py $(DIST)

# Pubblica dist/ sul ramo gh-pages (GitHub Pages, nessuna build in CI)
publish: all
	tools/publish.sh

clean:
	rm -rf $(BUILD) $(DIST)

.PHONY: all serve publish clean
