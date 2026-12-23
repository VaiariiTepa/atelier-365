(function () {
  'use strict';
  const theory = window.AtlasIntervals;
  if (!theory) return;
  const $ = id => document.getElementById(id);
  const root = $('root-note'), interval = $('interval-size');
  const names = [$('pitch-a'), $('pitch-b')], noteCards = [$('pitch-card-a'), $('pitch-card-b')];
  const hz = [$('hz-a'), $('hz-b')], size = $('distance'), name = $('result-name'), ratio = $('ratio');
  const stop = $('stop'), hint = $('feedback'), announce = $('announcement');
  const play = { sequence: $('play-sequence'), harmonic: $('play-harmonic') };
  const meter = $('ticks');
  const fmtHz = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtRatio = new Intl.NumberFormat('fr-FR', { minimumFractionDigits: 4, maximumFractionDigits: 4 });

  root.replaceChildren(...theory.roots.map(n => new Option(n.name, String(n.midi), n.midi === theory.START, n.midi === theory.START)));
  interval.replaceChildren(...theory.intervals.map(n => new Option(n.label, String(n.semitones), n.semitones === theory.GAP, n.semitones === theory.GAP)));
  const ticks = Array.from({ length: 13 }, () => document.createElement('i'));
  meter.replaceChildren(...ticks);
  let active = null, current = null, engine = null, raf = 0, generation = 0, lastControl = null;
  const playingNodes = new Set();

  function showPlaying(a, b) {
    [a, b].forEach((value, i) => noteCards[i].classList.toggle('sounding', value));
  }
  function refreshPlayback(isPlaying, mode) {
    if (!isPlaying && !stop.disabled && document.activeElement === stop) (lastControl || play.sequence).focus();
    stop.disabled = !isPlaying;
    for (const [key, button] of Object.entries(play)) button.dataset.active = String(isPlaying && key === mode);
  }
  function detach(pair) {
    pair.osc.onended = null;
    pair.osc.disconnect();
    pair.gain.disconnect();
  }
  function cancel(message, moveFocus = false) {
    generation += 1;
    cancelAnimationFrame(raf);
    active = null;
    showPlaying(false, false);
    for (const pair of playingNodes) {
      // Each click replaces the prior schedule, even a future note from a sequential play.
      const now = engine.currentTime;
      if (!document.hidden && engine.state === 'running' && now >= pair.begin && now < pair.end) {
        try {
          const level = pair.gain.gain;
          if (typeof level.cancelAndHoldAtTime === 'function') level.cancelAndHoldAtTime(now);
          else level.cancelScheduledValues(now);
          level.setTargetAtTime(.00005, now, .004);
          pair.osc.onended = () => detach(pair);
          pair.osc.stop(now + .020);
          continue;
        } catch { /* Fall through to a disconnect if the node ended. */ }
      }
      // A future, hidden-tab, or suspended note cannot resume after cancellation.
      try { pair.osc.stop(now); } catch { /* An oscillator may already have ended. */ }
      detach(pair);
    }
    playingNodes.clear();
    if (moveFocus) (lastControl || play.sequence).focus();
    refreshPlayback(false);
    if (message) hint.textContent = message;
    return generation;
  }

  function getSelection() {
    try { return theory.selection(root.value, interval.value); }
    catch {
      // Browsers and assistive devices can briefly leave a select without a selected option.
      root.value = String(theory.START);
      interval.value = String(theory.GAP);
      return theory.selection();
    }
  }
  function renderChoice(initial) {
    current = getSelection();
    const { interval: chosen, root: a, target: b } = current;
    name.textContent = chosen.label;
    const steps = chosen.semitones;
    const gapText = `${steps} demi-ton${steps > 1 ? 's' : ''}`;
    size.textContent = gapText;
    [a,b].forEach((n, i) => {
      names[i].textContent = n.name;
      names[i].setAttribute('aria-label', n.verbal);
      hz[i].textContent = `${fmtHz.format(n.hz)} Hz`;
    });
    ratio.textContent = fmtRatio.format(current.ratio);
    ticks.forEach((el, i) => {
      el.classList.toggle('start', i === 0);
      el.classList.toggle('travelled', i > 0 && i < steps);
      el.classList.toggle('end', i === steps);
    });
    if (!initial) announce.textContent = `${chosen.label}. Départ : ${a.verbal}. Arrivée : ${b.verbal}. ${gapText}.`;
  }

  function voice(note, startTime) {
    const osc = engine.createOscillator(), gain = engine.createGain();
    const begin = startTime + note.start, end = startTime + note.end;
    const pair = { osc, gain, begin, end };
    playingNodes.add(pair);
    osc.type = 'sine';
    osc.frequency.setValueAtTime(note.hz, begin);
    // A short attack and tail avoid transients. Maximum scheduled linear gain is 0.224.
    gain.gain.setValueAtTime(.00005, begin);
    gain.gain.exponentialRampToValueAtTime(note.gain, begin + .043);
    gain.gain.setValueAtTime(note.gain, end - .11);
    gain.gain.exponentialRampToValueAtTime(.00005, end);
    osc.connect(gain).connect(engine.destination);
    osc.onended = () => {
      if (!playingNodes.delete(pair)) return;
      detach(pair);
    };
    osc.start(begin);
    osc.stop(end + .003);
  }
  function playbackClock(startTime, generationId, schedule, mode) {
    if (generation !== generationId) return;
    if (engine.state !== 'running') {
      cancel('Écoute interrompue. Appuie de nouveau pour réessayer.');
      return;
    }
    const now = engine.currentTime - startTime;
    const sounds = pair => now >= pair[0] && now < pair[1];
    showPlaying(sounds(schedule.markerA), sounds(schedule.markerB));
    if (now < schedule.finished) {
      raf = requestAnimationFrame(() => playbackClock(startTime, generationId, schedule, mode));
    } else {
      active = null;
      showPlaying(false, false);
      refreshPlayback(false);
      hint.textContent = mode === 'sequence' ? 'Écoute à la suite terminée.' : 'Écoute ensemble terminée.';
    }
  }
  async function begin(mode, event) {
    if (!event.isTrusted) return;
    const key = play[mode];
    const token = cancel();
    lastControl = key;
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) {
      hint.textContent = 'Le son n’est pas disponible dans ce navigateur. Les notes restent consultables.';
      return;
    }
    let timer;
    try {
      if (!engine || engine.state === 'closed') engine = new AudioContext();
      active = token;
      refreshPlayback(true, mode);
      // resume() is initiated inside the actual click, before awaiting anything.
      if (engine.state !== 'running') {
        hint.textContent = 'Préparation de l’écoute…';
        await Promise.race([
          engine.resume(),
          new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Audio inactif')), 1300); }),
        ]);
      }
      if (token !== generation) return;
      if (engine.state !== 'running') throw new Error('Audio inactif');
      const schedule = theory.playPlan(current, mode);
      const now = engine.currentTime;
      for (const note of schedule.notes) voice(note, now);
      hint.textContent = mode === 'sequence'
        ? `Écoute à la suite : ${current.root.verbal}, puis ${current.target.verbal}.`
        : `Écoute ensemble : ${current.root.verbal} et ${current.target.verbal}.`;
      playbackClock(now, token, schedule, mode);
    } catch {
      if (token === generation) cancel('Le son n’a pas démarré. Réessaie avec un bouton d’écoute.');
    } finally { clearTimeout(timer); }
  }

  for (const control of [root, interval]) control.addEventListener('change', () => {
    cancel('Appuie sur un bouton pour écouter le nouvel intervalle.');
    renderChoice(false);
  });
  for (const [mode, button] of Object.entries(play)) button.addEventListener('click', event => { void begin(mode, event); });
  stop.addEventListener('click', () => cancel('Écoute arrêtée.', true));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && active !== null) cancel('Écoute arrêtée.');
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && active !== null) cancel('Écoute arrêtée pendant le changement d’onglet.');
  });
  window.addEventListener('pagehide', () => {
    cancel();
    if (engine && engine.state !== 'closed') void engine.close().catch(() => {});
  });
  renderChoice(true);
}());
