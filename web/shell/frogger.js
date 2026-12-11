// frogger.js — audio del gioco con Web Audio.
// Gli indici corrispondono a SoundType in singleplayer/ver_thread/include/audio.h.
(function () {
  var FILES = ['background.wav', 'blip.wav', 'winning.wav', 'fall.wav'];
  var ctx = null, buffers = [], musicOn = false, musicNode = null;

  function ensureContext() {
    if (ctx) return ctx;
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    FILES.forEach(function (name, i) {
      fetch('audio/' + name)
        .then(function (r) { return r.arrayBuffer(); })
        .then(function (data) { return ctx.decodeAudioData(data); })
        .then(function (buf) { buffers[i] = buf; if (i === 0) startMusic(); })
        .catch(function (e) { console.warn('audio', name, e); });
    });
    return ctx;
  }

  function startMusic() {
    if (!musicOn || musicNode || !buffers[0] || !ctx) return;
    musicNode = ctx.createBufferSource();
    musicNode.buffer = buffers[0];
    musicNode.loop = true;
    musicNode.connect(ctx.destination);
    musicNode.start();
  }

  // I browser avviano l'audio solo dopo un gesto dell'utente.
  function unlock() {
    ensureContext();
    if (ctx.state === 'suspended') ctx.resume();
    startMusic();
  }
  ['keydown', 'pointerdown'].forEach(function (ev) {
    window.addEventListener(ev, unlock, { capture: true });
  });

  globalThis.froggerAudio = {
    play: function (i) {
      // Come l'originale: il suono 0 (background) non si suona con play_sound
      if (i <= 0 || !ctx || !buffers[i]) return;
      var src = ctx.createBufferSource();
      src.buffer = buffers[i];
      src.connect(ctx.destination);
      src.start();
    },
    music: function (on) {
      musicOn = !!on;
      if (musicOn) startMusic();
      else if (musicNode) { musicNode.stop(); musicNode = null; }
    }
  };
})();
