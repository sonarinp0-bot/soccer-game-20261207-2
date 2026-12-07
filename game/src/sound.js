// Sunset Strikers — synthesised sounds, no audio files.
// Everything is a small WebAudio oscillator blip, built lazily on the first
// sound so a headless run (or a browser with no audio) never breaks: every
// call is guarded, and a missing AudioContext just means silence.

export function createSounds() {
  let ctx = null;

  function audio() {
    try {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') void ctx.resume();
      return ctx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur, type, gain, slideTo) {
    const c = audio();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const amp = c.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      amp.gain.setValueAtTime(gain || 0.08, c.currentTime);
      amp.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      osc.connect(amp);
      amp.connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + dur);
    } catch {
      // Audio is decoration: a failure here must never stop the match.
    }
  }

  return {
    // A boot or a tackle: a short low thud that falls away.
    kick() {
      tone(165, 0.09, 'square', 0.09, 70);
    },
    // A UI click on the title screen.
    click() {
      tone(660, 0.05, 'sine', 0.07);
    },
    // A save: a quick rising chirp.
    save() {
      tone(300, 0.12, 'sine', 0.07, 540);
    },
    // The referee's whistle: one peep, or three for full time.
    whistle(times) {
      for (let i = 0; i < (times || 1); i++) {
        setTimeout(() => tone(2100, 0.17, 'square', 0.04), i * 230);
      }
    },
    // A goal: a little rising arpeggio over the crowd.
    goal() {
      [523, 659, 784, 1047].forEach((freq, i) => {
        setTimeout(() => tone(freq, 0.2, 'triangle', 0.09), i * 95);
      });
    },
  };
}
