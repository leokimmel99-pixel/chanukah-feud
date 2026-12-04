/* Survey game: stage fit, host, voice, mic, answer matching, rounds, speed round, sounds. */
(() => {
'use strict';

const $ = s => document.querySelector(s);
const stage = $('#stage'), board = $('#board'), bonusBoard = $('#bonusBoard'), bigx = $('#bigx'), titleEl = $('#title'), shoutEl = $('#shout');
const bankEl = $('#bank'), multEl = $('#mult'), timerEl = $('#timer'), micEl = $('#mic');
const bubble = $('#bubble'), bubbleText = $('#bubbleText'), hostWrap = $('#hostWrap'), topicEl = $('#topic');
const helpEl = $('#help'), gate = $('#gate'), fx = $('#fx'), fixEl = $('#fix'), fixIn = $('#fix input');
const teamEl = [$('#t0'), $('#t1')], scoreEl = teamEl.map(t => t.querySelector('.score'));
const strikeEls = [...document.querySelectorAll('#strikes span')];

const FAST = Math.max(1, +new URLSearchParams(location.search).get('fast') || 1); // tests only: ?fast=4
const TEAM_COLOR = ['var(--punch)', 'var(--paper)'], TEAM_NAME = ['Blue', 'White'];
const SPEED_WIN = 200, MULTS = [1, 1, 2, 3];
const ANSWER_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', 'x'];

let cur = null, mult = 1, bank = 0, score = [0, 0], phase = 'start', lastQ = '';

// ---------- stage ----------
function fit() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  stage.style.transform = `translate(${(innerWidth - 1920 * s) / 2}px,${(innerHeight - 1080 * s) / 2}px) scale(${s})`;
}
addEventListener('resize', fit);
fit();

let idle = 0;
addEventListener('mousemove', () => {
  document.body.style.cursor = '';
  clearTimeout(idle);
  idle = setTimeout(() => { document.body.style.cursor = 'none'; }, 2500);
});

// ---------- flow ----------
// N skips ahead: every wait checks this flag and throws ABORT up to the round.
const ABORT = new Error('skip');
let abortFlag = false;
const check = () => { if (abortFlag) throw ABORT; };
const rawSleep = ms => new Promise(r => setTimeout(r, ms));
const sleep = ms => rawSleep(ms / FAST).then(check);
const pick = list => list[Math.floor(Math.random() * list.length)];

// ---------- sounds (made here, no files) ----------
const AC = window.AudioContext || window.webkitAudioContext;
const ac = AC ? new AC() : null;
let out = null, noise = null;
if (ac) {
  out = ac.createGain();
  out.gain.value = 0.6;
  out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
}
function tone(f, at, dur, type = 'sine', vol = 0.25) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at;
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function hiss(at, dur, f0, f1, vol) {
  const s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), t = ac.currentTime + at;
  s.buffer = noise;
  b.type = 'bandpass';
  b.Q.value = 1.4;
  b.frequency.setValueAtTime(f0, t);
  b.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(b).connect(g).connect(out);
  s.start(t);
  s.stop(t + dur + 0.05);
}
const SFX = {
  flip: () => hiss(0, 0.32, 2600, 500, 2),
  ding: () => { tone(1046.5, 0, 0.9, 'sine', 0.66); tone(1568, 0.08, 1.2, 'sine', 0.52); tone(3136, 0.08, 0.4, 'sine', 0.11); },
  top: () => { [784, 1046.5, 1318.5, 1568].forEach((f, i) => tone(f, i * 0.07, 0.8, 'triangle', 0.49)); tone(2093, 0.28, 1.4, 'sine', 0.44); },
  buzz: () => { tone(92, 0, 0.8, 'sawtooth', 0.89); tone(97, 0, 0.8, 'square', 0.45); hiss(0, 0.5, 300, 200, 0.54); },
  nope: () => { tone(180, 0, 0.16, 'square', 0.72); tone(180, 0.2, 0.16, 'square', 0.72); },
  tick: () => tone(2100, 0, 0.05, 'square', 0.05),
  blip: () => tone(1500 + Math.random() * 300, 0, 0.05, 'square', 0.04),
  sting: () => { [392, 523.25, 659.25, 783.99].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.79)); hiss(0, 0.5, 800, 4000, 0.35); },
  win: () => [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.13, i === 5 ? 1.6 : 0.4, 'triangle', 0.88)),
};
function sfx(name) {
  if (!ac || ac.state !== 'running') return;
  try { SFX[name](); } catch (e) { /* a sound never stops the game */ }
}

// ---------- host voice + speech bubble ----------
const synth = window.speechSynthesis;
const VOICES = [/Andrew.*Online/i, /Guy.*Online/i, /Christopher.*Online/i, /Eric.*Online/i, /Brian.*Online/i,
  /Roger.*Online/i, /Steffan.*Online/i, /Microsoft David/i, /Microsoft Mark/i, /Online \(Natural\)/i, /Google US English/i, /Daniel/i];
let voice = null, utter = null, skipLine = null, skipAll = false, quietAt = 0;
function pickVoice() {
  const en = synth.getVoices().filter(v => /^en/i.test(v.lang));
  voice = null;
  for (const re of VOICES) if ((voice = en.find(v => re.test(v.name)))) break;
  if (!voice) voice = en.find(v => /en.US/i.test(v.lang)) || en[0] || null;
}
if (synth) { pickVoice(); synth.addEventListener('voiceschanged', pickVoice); }

// The host's own recordings (voice/lines.js, made by tts/make_lines.py), looked up by a sentence's words.
// An iPhone keeps the browser's voice: its deaf-mic fix (lineSince) was found with that voice.
const VOICE = window.VOICE || {};
function clipsFor(text) {
  if (IOS) return null;
  const w = text.toLowerCase().replace(/’/g, "'").replace(/[^a-z0-9' ]/g, ' ').split(' ').filter(Boolean);
  if (VOICE[w.join(' ')]) return [VOICE[w.join(' ')]];
  // The award is two recordings: "Blue team gets" and "35 points".
  for (let i = 1; i < w.length; i++) {
    const a = VOICE[w.slice(0, i).join(' ')], b = VOICE[w.slice(i).join(' ')];
    if (a && b) return [a, b];
  }
  return null;
}
// The recordings and the sounds play out of the projector (HDMI) when it is plugged in, else the usual speaker.
// Device names show only once the mic is allowed, so unlock() calls this after asking for it.
let speaker = '';
function pickSpeaker() {
  navigator.mediaDevices.enumerateDevices().then(all => {
    const d = all.find(d => d.kind === 'audiooutput' && !/^(default|communications)$/.test(d.deviceId) && /HDMI|Display Audio/i.test(d.label));
    speaker = d ? d.deviceId : '';
    if (ac && ac.setSinkId) ac.setSinkId(speaker).catch(() => {});
  }, () => {});
}

function sentences(text) {
  const list = [], re = /[^.!?]+[.!?]*\s*/g;
  let m;
  while ((m = re.exec(text))) list.push({ text: m[0].trim(), start: m.index, end: m.index + m[0].length });
  return list;
}
function showLine(text) {
  bubbleText.textContent = '';
  bubble.style.fontSize = text.length > 130 ? '40px' : '';
  const words = [], re = /\S+/g;
  let m;
  while ((m = re.exec(text))) {
    const el = document.createElement('span');
    el.className = 'w';
    el.textContent = m[0];
    bubbleText.append(el, ' ');
    words.push({ el, at: m.index });
  }
  bubble.classList.add('show');
  return words;
}
// Speak a line one sentence at a time; each word shows in the bubble as it is said.
async function say(text, o = {}) {
  check();
  micOff();
  skipAll = false;
  // big: the line is up in the banner (shout), so the bubble keeps what it shows.
  const words = o.big ? [] : showLine(text);
  hostWrap.classList.toggle('up', text.includes('!'));
  for (const s of sentences(text)) {
    if (skipAll) break;
    await speakOne(s, words.filter(w => w.at >= s.start && w.at < s.end), o.rate || 1, o.pitch || 1);
  }
  words.forEach(w => w.el.classList.add('on'));
  talk(false);
  quietAt = performance.now();
  lineSince = true;
  check();
  await sleep(o.after ?? 260);
  // In a round the question bar sits under the bubble; uncover it once the line is done.
  if (topicEl.classList.contains('on')) bubble.classList.remove('show');
}
function speakOne(s, words, rate, pitch) {
  const clips = clipsFor(s.text);
  const est = (clips ? clips.reduce((t, c) => t + c[1], 0)
    : (400 + words.length * 330 + (s.text.match(/[,.!?]/g) || []).length * 160) / rate) / FAST;
  const len = Math.max(1, s.end - s.start);
  return new Promise(done => {
    let t0 = 0, byWord = false, over = false, tick = 0, guard = 0, kick = 0, playing = [];
    const show = upTo => words.forEach(w => { if (w.at <= upTo) w.el.classList.add('on'); });
    const stopClips = () => { playing.forEach(a => { a.onended = a.onerror = null; a.pause(); }); playing = []; };
    const finish = () => {
      if (over) return;
      over = true;
      clearInterval(tick);
      clearTimeout(guard);
      clearTimeout(kick);
      stopClips();
      skipLine = null;
      show(Infinity);
      talk(false);
      done();
    };
    const begin = () => {
      if (t0) return;
      t0 = performance.now();
      talk(true);
      tick = setInterval(() => { if (!byWord) show(s.start + len * (performance.now() - t0) / est); }, 50);
    };
    // The browser's voice, for a line with no recording or one that won't play.
    const speak = () => {
      skipLine = () => { try { synth.cancel(); } catch (e) {} finish(); };
      if (!synth) { begin(); clearTimeout(guard); guard = setTimeout(finish, est); return; }
      const u = utter = new SpeechSynthesisUtterance(s.text); // kept in a variable: Chrome drops onend for collected utterances
      if (voice) { u.voice = voice; u.lang = voice.lang; } else u.lang = 'en-US';
      u.rate = rate;
      u.pitch = pitch;
      u.onstart = begin;
      u.onboundary = e => {
        if (e.name && e.name !== 'word') return;
        byWord = true;
        begin();
        show(s.start + e.charIndex);
      };
      u.onend = finish;
      u.onerror = e => {
        if (e.error === 'interrupted' || e.error === 'canceled') return finish();
        // No sound came out: keep the words up as long as the line would have taken.
        begin();
        clearTimeout(guard);
        guard = setTimeout(finish, Math.max(300, est - (performance.now() - t0)));
      };
      if (synth.speaking || synth.pending) synth.cancel();
      synth.speak(u);
    };
    kick = setTimeout(begin, 1200 / FAST);
    guard = setTimeout(finish, est * 2 + 4000 / FAST);
    if (!clips) return speak();
    // The host's own recordings, one after the other, out of the speaker pickSpeaker() chose.
    playing = clips.map(c => new Audio('voice/' + c[0]));
    const fail = () => { if (!over && playing.length) { stopClips(); speak(); } };
    let i = 0;
    const next = () => {
      if (over) return;
      if (i === playing.length) return finish();
      const a = playing[i++];
      a.onplaying = begin;
      a.onended = next;
      a.onerror = fail;
      a.playbackRate = FAST;
      (speaker && a.setSinkId ? a.setSinkId(speaker) : Promise.resolve()).then(() => over || a.play()).catch(fail);
    };
    skipLine = finish;
    next();
  });
}

// ---------- mic ----------
const Rec = window.SpeechRecognition || window.webkitSpeechRecognition;
// iPhone and iPad (an iPad's Safari says it is a Mac).
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const TROUBLE = {
  none: "This browser can't hear the mic. Open me in Edge or Chrome. Until then, the number keys work.",
  blocked: "I'm not allowed to use the mic. Allow it, then start me again. Until then, the number keys work.",
  nomic: "I can't find a mic. Check that it's plugged in.",
  net: "I can't reach the listening service. Check the internet connection.",
};
// On an iPhone only Safari can listen, it needs Dictation on, and there are no number keys.
if (IOS) Object.assign(TROUBLE, {
  none: "This browser can't hear the mic. Open me in Safari.",
  blocked: "I'm not allowed to use the mic. Open me in Safari, allow the mic, and turn on Dictation in Settings. Then start me again.",
});
// A Bluetooth speaker plays the host's voice late; the mic waits this long after a line so it doesn't hear it.
const ECHO = 700;
let rec = null, recOn = false, want = false, armed = false, netFails = 0, waiting = null;
// The stand mic (a USB mic). Chrome hears a mic track only at 16 kHz (at 48 kHz every result comes back empty),
// so the recognizer gets the stand mic through a 16 kHz audio context. With no USB mic it uses the browser's own.
let micTrack = null, micSrc = null, micCtx = null;
function standMic() {
  return navigator.mediaDevices.enumerateDevices().then(all => {
    const d = all.find(d => d.kind === 'audioinput' && !/^(default|communications)$/.test(d.deviceId) && /USB/i.test(d.label));
    if (!d) return;
    return navigator.mediaDevices.getUserMedia({ audio: { deviceId: { exact: d.deviceId },
      echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } }).then(s => {
      const c = new AC({ sampleRate: 16000 }), out = c.createMediaStreamDestination();
      c.createMediaStreamSource(s).connect(out);
      c.resume().catch(() => {});
      micCtx = c;
      micSrc = s.getAudioTracks()[0];
      micTrack = out.stream.getAudioTracks()[0];
    });
  }).catch(() => {});
}
// On an iPhone a session started with no host line since the last one comes back deaf (a WebKit bug),
// so there every session gets a new recognizer, and the host says a short line first when nothing was said.
let lineSince = true, nudgedAt = 0;
let micBad = Rec ? '' : 'none', micTold = '';
function micTrouble(kind) {
  if (micBad === kind) return;
  micBad = kind;
  if (waiting) waiting.done({ type: 'trouble' });
}
function makeRec() {
  const r = new Rec();
  r.lang = 'en-US';
  // Chrome often sends an empty final just as speech starts. On a laptop that no longer ends the session, so the answer is not lost.
  r.continuous = !IOS;
  r.interimResults = true;
  r.maxAlternatives = 5;
  r.onaudiostart = () => { if (want && r === rec) micEl.classList.add('on'); };
  r.onspeechstart = () => { if (r === rec) micEl.classList.add('heard'); };
  r.onresult = e => {
    if (r !== rec) return;
    netFails = 0;
    if (micBad === 'net' || micBad === 'nomic') micBad = micTold = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const r = e.results[i];
      if (!r.isFinal) { micEl.classList.add('heard'); continue; }
      const alts = Array.from(r, a => a.transcript.trim()).filter(Boolean);
      if (alts.length) heard(alts);
      else micEl.classList.remove('heard');
    }
  };
  r.onerror = e => {
    if (r !== rec) return;
    if (e.error === 'not-allowed' || e.error === 'service-not-allowed') micTrouble('blocked');
    else if (e.error === 'audio-capture') micTrouble('nomic');
    else if (e.error === 'network' && ++netFails >= 4) micTrouble('net');
  };
  r.onend = () => {
    if (r !== rec) return;
    recOn = false;
    micEl.classList.remove('heard');
    if (!want) micEl.classList.remove('on');
    else if (IOS) { micEl.classList.remove('on'); nudge(); }
    else if (micBad !== 'blocked') setTimeout(startRec, micBad ? 3000 : netFails ? 1200 : 80);
  };
  return r;
}
if (Rec) rec = makeRec();
function startRec() {
  if (!rec || !want || recOn || micBad === 'blocked') return;
  if (IOS) { rec = makeRec(); lineSince = false; }
  // The stand mic was unplugged: look for it again, and use the browser's own mic meanwhile.
  if (micSrc && micSrc.readyState === 'ended') { micCtx.close().catch(() => {}); micSrc = micTrack = null; standMic(); }
  // A stopped audio context passes only silence, so then the browser's own mic listens.
  try { micTrack && micCtx.state === 'running' ? rec.start(micTrack) : rec.start(); } catch (e) {
    // Already running (onend restarts it), or the browser refused the track: then its own mic.
    if (micTrack && e.name !== 'InvalidStateError') { micTrack = null; try { rec.start(); } catch (e) {} }
  }
  recOn = true;
}
function micOn(team) {
  if (team != null) stage.style.setProperty('--team', TEAM_COLOR[team]);
  if (IOS && !lineSince && rec && micBad !== 'blocked') { nudge(); return; }
  want = true;
  micEl.classList.remove('heard', 'wait');
  if (rec && micBad !== 'blocked') setTimeout(startRec, Math.max(0, quietAt + ECHO / FAST - performance.now()));
  else micEl.classList.add('on');
}
function micOff() {
  want = false;
  micEl.classList.remove('on', 'heard', 'wait');
  if (recOn) try { rec.abort(); } catch (e) {}
}
// iPhone: the host's short line before a session that would otherwise start with nothing said.
async function nudge() {
  const w = waiting;
  if (!w) return;
  const wait = nudgedAt + 8000 / FAST - performance.now();
  if (wait > 0) await rawSleep(wait);
  if (waiting !== w || (w.until && w.until - performance.now() < 2500 / FAST)) return;
  nudgedAt = performance.now();
  try { await say(w.team == null ? 'Go ahead.' : `${TEAM_NAME[w.team]} team?`); } catch (e) { return; }
  if (waiting === w) micOn(w.team);
}
function heard(alts) {
  if (waiting) waiting.done({ type: 'speech', alts });
}
// Resolves with speech, an operator key, a timeout, or a mic problem.
function listen(team, ms, keys = [], mic = true) {
  check();
  return new Promise((resolve, reject) => {
    const t = ms ? setTimeout(() => w.done({ type: 'timeout' }), ms / FAST) : 0;
    const end = () => { clearTimeout(t); if (waiting === w) waiting = null; micOff(); };
    const w = waiting = {
      keys, team, mic, until: ms ? performance.now() + ms / FAST : 0,
      done: v => { if (waiting !== w) return; end(); resolve(v); },
      fail: e => { if (waiting !== w) return; end(); reject(e); },
    };
    // On a laptop nothing listens until Space (armed); on an iPhone the mic opens by itself.
    if (mic && (IOS || armed)) micOn(team);
    else if (mic) micEl.classList.add('wait');
  });
}

// ---------- operator keys ----------
addEventListener('keydown', e => {
  if (gate.classList.contains('on') || e.repeat || e.target === fixIn) return;
  const k = e.key.toLowerCase();
  if (k === ' ') {
    // Space opens the mic for one answer; pressed again while it is open, it closes it.
    // Pressed while the host is still talking, it opens the mic as soon as he is done.
    e.preventDefault();
    if (IOS) return;
    if (!waiting || !waiting.mic) { armed = true; return; }
    if (waiting.keys.includes(' ')) { armed = true; waiting.done({ type: 'key', key: ' ' }); }
    else if (armed) { armed = false; waiting.done({ type: 'pause' }); }
    else { armed = true; micOn(waiting.team); }
  } else if (k === 'enter') {
    skipAll = true;
    if (skipLine) skipLine();
  } else if (k === 'f') {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  } else if (k === 'h') helpEl.classList.toggle('show');
  else if (k === 'n') {
    abortFlag = true;
    skipAll = true;
    if (skipLine) skipLine();
    if (waiting) waiting.fail(ABORT);
    if (fixWant) fixText(null);
  } else if (waiting && (k === 'r' || waiting.keys.includes(k))) waiting.done({ type: 'key', key: k });
});

// ---------- take back an X ----------
// When the mic heard wrong, clicking the X (a lit strike box, or the big X while it shows) takes it back
// and opens a box for the real answer; control() picks it up before the next answer.
let fixWant = false, fixText = null, fixP = null;
const nextFix = () => (fixP = new Promise(r => { fixText = r; }));
stage.addEventListener('click', e => {
  if (phase !== 'control' || fixWant || !e.target.closest('#strikes span.on, #bigx svg')) return;
  if (!waiting && !bigx.firstChild) return;
  fixWant = true;
  nextFix();
  fixIn.value = '';
  fixEl.classList.add('on');
  fixIn.focus();
  if (waiting) waiting.done({ type: 'fix' });
});
// Enter sends what was typed (blank just removes the X); Esc keeps the X.
fixIn.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== 'Escape') return;
  e.preventDefault();
  fixText(e.key === 'Enter' ? fixIn.value.trim() : null);
});
function closeFix() {
  fixWant = false;
  fixEl.classList.remove('on');
  fixIn.blur();
}

// ---------- host ----------
function pose(name, ms) {
  hostWrap.classList.remove('read', 'point', 'cheer', 'wince');
  if (!name) return;
  hostWrap.classList.add(name);
  if (ms) setTimeout(() => hostWrap.classList.remove(name), ms);
}
const talk = on => hostWrap.classList.toggle('talk', on);
(function blink() {
  hostWrap.classList.add('blink');
  setTimeout(() => hostWrap.classList.remove('blink'), 120);
  setTimeout(blink, 1800 + Math.random() * 3600);
})();

// ---------- board, bank, scores ----------
function renderBoard(answers) {
  board.style.display = '';
  bonusBoard.classList.remove('on');
  board.textContent = '';
  for (let i = 0; i < 8; i++) {
    const a = answers[i], tile = document.createElement('div');
    tile.className = a ? 'tile' : 'tile empty';
    tile.style.setProperty('--i', (i % 4) * 2 + (i >> 2));
    tile.innerHTML = '<div class="inner"><div class="face front"></div><div class="face back"></div></div>';
    if (a) {
      tile.querySelector('.front').innerHTML = `<b>${i + 1}</b>`;
      const back = tile.querySelector('.back');
      back.innerHTML = '<span class="ans"></span><span class="pts"></span>';
      back.firstChild.textContent = a.text;
      back.lastChild.textContent = a.pts;
    }
    board.append(tile);
  }
  board.querySelectorAll('.ans').forEach(el => { shrink(el); if (el.scrollWidth > el.clientWidth + 1) wrap(el); });
}
function shrink(el) {
  el.style.fontSize = '';
  let px = parseFloat(getComputedStyle(el).fontSize);
  while (el.scrollWidth > el.clientWidth + 1 && px > 30) el.style.fontSize = (px -= 3) + 'px';
}
// An answer too long for one line even at 30px goes onto more lines, as big as still fits the tile.
function wrap(el) {
  el.classList.add('wrap');
  el.style.fontSize = '';
  let px = parseFloat(getComputedStyle(el).fontSize);
  while ((el.scrollWidth > el.clientWidth + 1 || el.offsetHeight > el.parentNode.clientHeight - 10) && px > 18) el.style.fontSize = (px -= 2) + 'px';
}
function flip(i, missed) {
  const tile = board.children[i];
  if (!tile || tile.classList.contains('open')) return;
  if (missed) tile.classList.add('missed');
  tile.classList.add('open');
  sfx('flip');
}
const X_SVG = '<svg viewBox="0 0 100 100"><path d="M20 4 50 34 80 4 96 20 66 50 96 80 80 96 50 66 20 96 4 80 34 50 4 20Z" fill="#1F5EFF" stroke="#1A1033" stroke-width="5"/></svg>';
async function showX(n) {
  bigx.classList.remove('fade');
  bigx.innerHTML = X_SVG.repeat(n);
  sfx('buzz');
  pose('wince', 700);
  await sleep(1250);
  bigx.classList.add('fade');
  await sleep(380);
  bigx.textContent = '';
  bigx.classList.remove('fade');
}
function countTo(el, from, to, ms = 700) {
  return new Promise(res => {
    const t0 = performance.now();
    const iv = setInterval(() => {
      const p = Math.min(1, (performance.now() - t0) / (ms / FAST));
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 3)));
      if (p === 1) { clearInterval(iv); res(); }
    }, 30);
  });
}
function bump(el) {
  el.classList.remove('bump');
  void el.offsetWidth;
  el.classList.add('bump');
}
function addBank(pts) {
  const from = bank;
  bank += pts;
  bump(bankEl);
  return countTo(bankEl, from, bank);
}
const setStrikes = n => strikeEls.forEach((s, i) => s.classList.toggle('on', i < n));
function setActive(team) {
  teamEl.forEach((t, i) => t.classList.toggle('active', i === team));
  if (team != null) stage.style.setProperty('--team', TEAM_COLOR[team]);
}
function tidy() {
  micOff();
  titleEl.classList.remove('on');
  shoutEl.classList.remove('on');
  showTopic('');
  bigx.textContent = '';
  bigx.classList.remove('fade');
  closeFix();
  timerEl.classList.remove('on', 'low');
  pose(null);
  talk(false);
  setActive(null);
}
function confetti() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const g = fx.getContext('2d'), colors = ['#1F5EFF', '#FFC917', '#FFFDF5', '#1A1033'];
  const bits = Array.from({ length: 220 }, (_, i) => ({
    x: 960 + (Math.random() - 0.5) * 900, y: 1100 + Math.random() * 80,
    vx: (Math.random() - 0.5) * 16, vy: -(20 + Math.random() * 16),
    a: Math.random() * 6.3, va: (Math.random() - 0.5) * 0.35,
    w: 14 + Math.random() * 16, h: 8 + Math.random() * 10, c: colors[i % 4],
  }));
  let last = performance.now();
  const end = last + 5500;
  const frame = now => {
    const dt = Math.min(2.5, (now - last) / 16.7);
    last = now;
    g.clearRect(0, 0, 1920, 1080);
    for (const b of bits) {
      b.vy += 0.6 * dt;
      b.vx *= Math.pow(0.99, dt);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.a += b.va * dt;
      g.save();
      g.translate(b.x, b.y);
      g.rotate(b.a);
      g.fillStyle = b.c;
      g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h * Math.abs(Math.cos(b.a * 1.7)));
      g.restore();
    }
    if (now < end) requestAnimationFrame(frame);
    else g.clearRect(0, 0, 1920, 1080);
  };
  requestAnimationFrame(frame);
}

// ---------- hearing answers ----------
const NUM = 'zero one two three four five six seven eight nine ten eleven twelve'.split(' ');
const LEADIN = /\b(i think( it'?s)?|i'?d say|i would say|i'?ll say|i will say|i say|we say|we'?ll say|we will say|(i'?m|we'?re) (gonna|going to) say|(gonna|going to) say|(let'?s )?go with|going with|let'?s say|(our|my|the) answer is|how about|what about|is it|it'?s|kind of|sort of|kinda|sorta|survey says|show me)\b/g;
const FILLER = new Set('a an the um umm uh uhh er erm ah oh hmm hm like maybe probably perhaps so well okay ok just please yeah some my our your their its i'.split(' '));
const REPEAT = /\b(repeat|say (that|it) again|what was the question|what'?s the question|read it again)\b/i;
const YES = /\b(yes|yeah|yep|yup|sure|again|okay|ok|let'?s go|absolutely|of course|play)\b/i;
function words(s) {
  return s.toLowerCase().replace(/[‘’]/g, "'").replace(/\d+/g, d => NUM[+d] || d).replace(LEADIN, ' ')
    .replace(/'/g, '').replace(/[^a-z0-9]+/g, ' ').trim().split(' ').filter(Boolean);
}
// "TVs" -> "tv", "budgies" and "budgie" -> "budgy", so both sides of a match reduce the same way.
const stem = w => (w.length > 2 ? w.replace(/ies$/, 'y').replace(/(ss|sh|ch|x|z)es$/, '$1').replace(/([^s])s$/, '$1').replace(/ie$/, 'y') : w);
function norm(s) {
  const w = words(s);
  return { full: w.map(stem).join(' '), core: w.filter(x => !FILLER.has(x)).map(stem).join(' ') };
}
// What the player said minus the "um, I think it's" part, for spotting repeats and the speed-round board.
function clean(s) {
  const w = words(s);
  while (w.length && FILLER.has(w[0])) w.shift();
  while (w.length && FILLER.has(w[w.length - 1])) w.pop();
  return w.join(' ');
}
function lev(a, b) {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = row;
  }
  return prev[b.length];
}
// Roughly how a word sounds: vowels blur together, doubled letters count once, and sh/ch/kh spellings agree.
function sound(w) {
  return w.replace(/ph/g, 'f').replace(/sc?h/g, 'S').replace(/[ck]h|ck|c|q/g, 'k').replace(/(.)\1+/g, '$1').replace(/h$/, '').replace(/[aeiouy]+/g, 'a');
}
function likeness(h, c) {
  if (!c.core) return h.full === c.full ? 1 : 0;
  if (!h.core) return 0;
  if (h.core === c.core) return 1;
  if (h.core.replace(/ /g, '') === c.core.replace(/ /g, '')) return 0.97;
  const H = ` ${h.core} `, C = ` ${c.core} `;
  if (H.includes(C)) return 0.9 + Math.min(c.core.length, 20) / 400;
  // Part of a longer answer counts only from two words up: "talking politics", not "talking".
  if (h.core.includes(' ') && C.includes(H)) return 0.84;
  if (c.core.includes(' ')) {
    const r = 1 - lev(h.core, c.core) / Math.max(h.core.length, c.core.length);
    return r >= 0.78 ? r * 0.95 : 0;
  }
  if (c.core.length < 4) return 0;
  const ws = h.core.split(' ');
  let best = 0;
  if (!c.name) {
    // Ordinary words only take another ending ("balanced", "lovin"), so "live" stays off "love" and "show" off "slow".
    for (const w of ws) {
      const [a, b] = w.length < c.core.length ? [w, c.core] : [c.core, w];
      if (a.length >= 4 && b.length - a.length <= 2 && b.startsWith(a)) best = Math.max(best, 0.86 - (b.length - a.length) * 0.02);
    }
    return best;
  }
  // Names also take close spellings. Each word, plus each pair run together: the mic splits names it doesn't know ("shy tell", "Moe Shay").
  const cs = sound(c.core);
  for (const w of [...ws, ...ws.slice(1).map((x, j) => ws[j] + x)]) {
    if (w.length < 3 || w[0] !== c.core[0]) continue; // keeps "know" off "snow", "potato" off "tomato"
    const d = lev(w, c.core), ds = lev(sound(w), cs);
    // Short names need one letter off and the same sound: "Moshy" yes, "most" and "more" no.
    if (c.core.length < 7) { if (d <= 1 && !ds) best = Math.max(best, 0.86 - d * 0.02); continue; }
    if (d <= 2) best = Math.max(best, 0.86 - d * 0.02);
    if (cs.length < 5) continue; // same sound, other spelling ("hula kick" for halachic)
    if (ds <= (cs.length >= 7 ? 1 : 0)) best = Math.max(best, 0.85 - ds * 0.02);
  }
  return best;
}
// Best board answer across the recognizer's guesses; i = -1 when nothing is close enough.
function match(alts, answers) {
  let best = { i: -1, score: 0.8, said: '' };
  alts.slice(0, 5).forEach((alt, k) => {
    const h = norm(alt);
    answers.forEach((a, i) => a.forms.forEach(f => {
      const s = likeness(h, f) - k * 0.03;
      if (s > best.score) best = { i, score: s, said: clean(alt) };
    }));
  });
  return best.i >= 0 ? best : { i: -1, said: clean(alts[0]) };
}
// ---------- questions ----------
// Main questions play in the order they are written: round n (from 0) gets question n, starting over past the end.
// Speed-round questions (no n) come at random, none repeated until all have been used.
function take(kind, n) {
  const list = window.BANK[kind], key = 'surveygame.used.' + kind;
  let i = n;
  if (n == null) {
    let used = [];
    try { used = JSON.parse(localStorage.getItem(key)) || []; } catch (e) {}
    let free = list.map((_, i) => i).filter(i => !used.includes(i));
    if (!free.length) { used = []; free = list.map((_, i) => i); }
    i = pick(free);
    used.push(i);
    try { localStorage.setItem(key, JSON.stringify(used)); } catch (e) {}
  }
  const q = list[i % list.length];
  return {
    q: q.q,
    shout: q.shout,
    answers: q.a.map(([text, pts, alias = []]) => ({ text, pts, open: false, forms: [text, ...alias].map(f => ({ ...norm(f), name: f[0] === '~' })) }))
      .sort((a, b) => b.pts - a.pts).slice(0, 8),
  };
}

// ---------- host lines ----------
// Besides the questions and round calls ("Kids round!"), this is all the host says: whose turn it is, "Survey says!", points and the winner.
const call = (team, line) => { setActive(team); return say(`${TEAM_NAME[team]} team, ${line}`); };
// The words the mic heard go up in the bubble first, written only; the host never says them back.
const reveal = async heard => {
  if (heard) { showLine(`“${heard}”`).forEach(w => w.el.classList.add('on')); await sleep(1400); }
  return say('Survey says!', { after: 750 });
};
// A round call: big words over the board, said slower and lower. The bubble keeps the question.
async function shout(text) {
  shoutEl.firstChild.textContent = text;
  shoutEl.classList.add('on');
  pose('cheer', 1200);
  await say(text, { rate: 0.8, pitch: 0.4, big: true, after: 900 });
  shoutEl.classList.remove('on');
}

// Listen until there is something to act on: real words or an operator key.
async function hear(team, keys) {
  for (let quiet = 0; ;) {
    if (micBad && micBad !== micTold) { micTold = micBad; await say(TROUBLE[micBad]); }
    // On a laptop the mic opens only on Space, so no quiet timer: it cut answers off mid-word.
    const r = await listen(team, IOS && quiet < 2 ? 18000 : 0, keys);
    if (r.type === 'trouble' || r.type === 'pause') continue;
    if (r.type === 'timeout') { quiet++; continue; }
    if ((r.type === 'key' && r.key === 'r') || (r.type === 'speech' && REPEAT.test(r.alts[0]))) {
      if (lastQ) await say(lastQ);
      continue;
    }
    if (r.type === 'speech' && !r.alts.some(clean)) continue;
    armed = false;
    return r;
  }
}

// ---------- main rounds ----------
async function intro(again) {
  phase = 'intro';
  renderBoard([]);
  const shown = titleEl.classList.contains('on');
  if (shown) bump(titleEl); else titleEl.classList.add('on');
  sfx('sting');
  pose('cheer', 1200);
  await sleep(shown ? 900 : 1500);
  titleEl.classList.remove('on');
}

async function playRound(n) {
  phase = 'round';
  cur = take('main', n);
  mult = MULTS[Math.min(n, 3)];
  bank = 0;
  bankEl.textContent = '0';
  setStrikes(0);
  setActive(null);
  multEl.textContent = 'x' + mult;
  multEl.classList.toggle('on', mult > 1);
  renderBoard(cur.answers);
  sfx('sting');
  await sleep(900);
  pose('read');
  lastQ = cur.q;
  await say(cur.q);
  pose(null);
  if (cur.shout) await shout(cur.shout);
  showTopic(cur.q);
  // Blue starts round 1, then the teams take turns starting. Each team keeps what it turns over.
  const first = n % 2;
  const cleared = await control(first, "you're up!");
  await award(first);
  if (!cleared) {
    await control(1 - first, 'your turn!');
    await award(1 - first);
  }
  await revealRest();
  showTopic('');
}

// After the question is read, the bubble shrinks into a bar that keeps it up all round.
function showTopic(text) {
  topicEl.textContent = text;
  topicEl.classList.toggle('on', !!text);
  bubble.classList.remove('show');
}

// One answer from a team; i is the board index, -1 when it is not up there.
async function getAnswer(team) {
  setActive(team);
  for (;;) {
    const r = await hear(team, ANSWER_KEYS);
    if (r.type === 'fix') return null;
    let res = { i: -1, said: '' };
    if (r.type === 'speech') { res = match(r.alts, cur.answers); res.heard = res.said; }
    else if (r.key !== 'x') {
      const i = +r.key - 1;
      if (!cur.answers[i]) continue;
      res = { i, said: cur.answers[i].text };
    }
    if (res.i >= 0 && cur.answers[res.i].open) {
      sfx('nope');
      continue;
    }
    return res;
  }
}

// Survey says, a pause, then flip the tile or stamp the X.
async function crowdSays(res, xs) {
  pose('point');
  await reveal(res.heard);
  pose(null);
  if (res.i < 0) return showX(xs);
  const a = cur.answers[res.i];
  a.open = true;
  flip(res.i);
  await sleep(200);
  sfx(res.i === 0 ? 'top' : 'ding');
  pose(res.i === 0 ? 'cheer' : 'point', 1100);
  await addBank(a.pts * mult);
}

// A team answers until the board is clear (true) or it has 3 wrong (false). No clock.
// An X clicked away (see take back) is dealt with before the next answer.
async function control(team, line) {
  phase = 'control';
  let strikes = 0;
  setStrikes(0);
  await call(team, line);
  for (;;) {
    if (fixWant) strikes = await takeBack(strikes);
    if (cur.answers.every(a => a.open)) {
      pose('cheer', 1400);
      sfx('win');
      return true;
    }
    if (strikes === 3) {
      // A short wait after the third X, in case it gets clicked away.
      await listen(team, 2500, [], false);
      if (fixWant) continue;
      return false;
    }
    const res = await getAnswer(team);
    if (!res) continue;
    await crowdSays(res, strikes + 1);
    if (res.i < 0) setStrikes(++strikes);
  }
}

// Removes the last X, then judges the typed answer like a spoken one.
// Blank just leaves the X off; Esc puts it back; an answer already on the board buzzes and the box stays.
async function takeBack(strikes) {
  setStrikes(--strikes);
  for (;;) {
    const text = await fixP;
    if (!text) {
      closeFix();
      if (text === null) setStrikes(++strikes);
      return strikes;
    }
    const res = match([text], cur.answers);
    res.heard = res.said;
    if (res.i >= 0 && cur.answers[res.i].open) {
      sfx('nope');
      nextFix();
      fixIn.select();
      continue;
    }
    closeFix();
    await crowdSays(res, strikes + 1);
    if (res.i < 0) setStrikes(++strikes);
    return strikes;
  }
}

async function revealRest() {
  const rest = cur.answers.map((a, i) => (a.open ? -1 : i)).filter(i => i >= 0);
  if (!rest.length) return;
  phase = 'rest';
  for (const i of rest) {
    cur.answers[i].open = true;
    flip(i, true);
    await sleep(420);
  }
  await sleep(600);
}

async function award(team) {
  phase = 'award';
  setActive(team);
  if (!bank) return;
  pose('cheer', 1200);
  const from = score[team], won = bank;
  await say(`${TEAM_NAME[team]} team gets ${won} point${won === 1 ? '' : 's'}!`);
  score[team] += won;
  bank = 0;
  bump(teamEl[team]);
  sfx('top');
  await Promise.all([countTo(bankEl, won, 0, 900), countTo(scoreEl[team], from, score[team], 900)]);
  await sleep(500);
}

async function gameWon(team) {
  phase = 'won';
  setActive(team);
  pose('cheer', 2400);
  sfx('win');
  confetti();
  await sleep(700);
  await say(`${TEAM_NAME[team]} team wins!`);
  await sleep(1400);
}

// ---------- speed round ----------
const cellAt = (row, col, pts) => bonusBoard.children[row * 4 + col * 2 + (pts ? 1 : 0)];
const isPass = alt => /^(pass|skip|next|past|pas)( it)?$/.test(clean(alt));
const sameAnswer = (a, b) => (a.i >= 0 && a.i === b.i) || (!!b.said && norm(a.said).core === norm(b.said).core);
function coverFirst(on) {
  for (let r = 0; r < 5; r++) {
    cellAt(r, 0, 0).classList.toggle('cover', on);
    cellAt(r, 0, 1).classList.toggle('cover', on);
  }
}
function clock(ms) {
  const t0 = performance.now();
  let last = -1;
  const iv = setInterval(() => {
    const s = Math.max(0, Math.ceil((ms - (performance.now() - t0) * FAST) / 1000));
    if (s === last) return;
    last = s;
    timerEl.textContent = s;
    timerEl.classList.toggle('low', s <= 5);
    if (s && s <= 5) sfx('tick');
  }, 100);
  return () => clearInterval(iv);
}

async function speedRound(team) {
  phase = 'speed';
  const qs = [0, 1, 2, 3, 4].map(() => take('bonus'));
  board.style.display = 'none';
  bonusBoard.textContent = '';
  for (let i = 0; i < 20; i++) {
    const c = document.createElement('div');
    c.className = i % 2 ? 'cell p' : 'cell';
    bonusBoard.append(c);
  }
  bonusBoard.classList.add('on');
  bank = 0;
  bankEl.textContent = '0';
  setStrikes(0);
  multEl.classList.remove('on');
  setActive(team);
  await hear(team, ['p']);
  const first = await speedRun(qs, 20, null, 0, team);
  await speedReveal(qs, first, 0);
  if (bank >= SPEED_WIN) return speedWon();
  coverFirst(true);
  bubble.classList.remove('show');
  await hear(team, ['p']);
  const second = await speedRun(qs, 25, first, 1, team);
  coverFirst(false);
  await speedReveal(qs, second, 1);
  if (bank >= SPEED_WIN) return speedWon();
  pose('wince', 900);
}

// The clock only runs while the mic is open, never while the host reads.
async function speedRun(qs, secs, prev, col, team) {
  phase = col ? 'speed2' : 'speed1';
  const got = [null, null, null, null, null], todo = [0, 1, 2, 3, 4];
  let left = secs * 1000;
  timerEl.textContent = secs;
  timerEl.classList.add('on');
  while (todo.length && left > 0) {
    const k = todo.shift(), q = qs[k];
    lastQ = q.q;
    await say(q.q, { rate: 1.1, after: 120 });
    for (;;) {
      // On a laptop the clock waits for Space (R still repeats the question); one press keeps the mic open for the whole clock.
      while (!IOS && !armed) {
        const w = await listen(team, 0, [' ']);
        if (w.type === 'key' && w.key === 'r') await say(q.q, { rate: 1.1, after: 120 });
      }
      const t0 = performance.now(), stop = clock(left);
      const r = await listen(team, left, [...ANSWER_KEYS, 'o']);
      stop();
      left -= (performance.now() - t0) * FAST;
      if (r.type === 'timeout' || left <= 0) { left = 0; break; }
      if (r.type === 'trouble' || r.type === 'pause') continue;
      if (r.type === 'key' && r.key === 'r') { await say(q.q, { rate: 1.1, after: 120 }); continue; }
      let a;
      if (r.type === 'key') {
        if (r.key === 'o') a = 'pass';
        else if (r.key === 'x') a = { i: -1, said: '' };
        else if (q.answers[+r.key - 1]) a = { i: +r.key - 1, said: q.answers[+r.key - 1].text };
        else continue;
      } else if (isPass(r.alts[0])) a = 'pass';
      else {
        a = match(r.alts, q.answers);
        if (!a.said) continue;
      }
      if (a === 'pass') { todo.push(k); break; }
      if (prev && prev[k] && sameAnswer(prev[k], a)) {
        sfx('nope');
        continue;
      }
      got[k] = a;
      const c = cellAt(k, col, 0);
      c.textContent = a.said;
      shrink(c);
      c.classList.add('pop');
      sfx('blip');
      break;
    }
  }
  timerEl.classList.remove('on', 'low');
  armed = false;
  if (left <= 0) sfx('buzz');
  return got;
}

async function speedReveal(qs, got, col) {
  phase = 'speedreveal';
  for (let k = 0; k < 5; k++) {
    const a = got[k], c = cellAt(k, col, 1);
    if (!a || !a.said) { c.textContent = '0'; continue; }
    await reveal();
    const pts = a.i >= 0 ? qs[k].answers[a.i].pts : 0;
    c.textContent = pts;
    c.classList.add('pop');
    sfx(pts ? 'ding' : 'buzz');
    await addBank(pts);
  }
}

async function speedWon() {
  pose('cheer', 2600);
  sfx('win');
  confetti();
}

async function outro() {
  phase = 'outro';
  setActive(null);
  bubble.classList.remove('show');
  for (;;) {
    const r = await hear(null, ['p']);
    if (r.type === 'key' || r.alts.some(a => YES.test(a))) break;
  }
}

// ---------- start ----------
// Play.cmd opens the browser with sound allowed. Anywhere else, the first tap unlocks sound, mic and full screen.
async function unlock() {
  if (ac && ac.state !== 'running') {
    await Promise.race([ac.resume().catch(() => {}), rawSleep(700)]);
  }
  if (ac && ac.state !== 'running') {
    gate.classList.add('on');
    titleEl.classList.add('on');
    showLine('Tap anywhere to start.').forEach(w => w.el.classList.add('on'));
    await new Promise(go => {
      const start = e => {
        // A phone counts a touch as a tap only when the finger lifts; sound can't start on the press.
        if (e.type === 'pointerdown' && e.pointerType !== 'mouse') return;
        e.stopPropagation();
        removeEventListener('pointerdown', start, true);
        removeEventListener('touchend', start, true);
        removeEventListener('keydown', start, true);
        // Safari keeps the host silent unless something is spoken inside a tap; this silent space opens his voice.
        // It goes before full screen, which uses up the tap, and the mic waits until it has finished.
        if (IOS && window.speechSynthesis) {
          const u = new SpeechSynthesisUtterance(' ');
          u.volume = 0;
          u.onend = u.onerror = go;
          speechSynthesis.speak(u);
          rawSleep(1000).then(go);
        } else go();
        ac.resume().catch(() => {});
        if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => {});
      };
      addEventListener('pointerdown', start, true);
      addEventListener('touchend', start, true);
      addEventListener('keydown', start, true);
    });
    gate.classList.remove('on');
    bubble.classList.remove('show');
  }
  // Asks for the mic early. Not on an iPhone: there a second mic stream can deafen the listening.
  // The game waits for the stand mic a little, so the first listening already uses it.
  if (navigator.mediaDevices && !IOS) {
    await Promise.race([navigator.mediaDevices.getUserMedia({ audio: true })
      .then(s => { s.getTracks().forEach(t => t.stop()); pickSpeaker(); return standMic(); }, () => {}), rawSleep(4000)]);
    navigator.mediaDevices.addEventListener('devicechange', pickSpeaker);
  }
}

// Before the first game the mic sits big on the board with a level bar that jumps with the room's sound.
// The first words it hears start the game; N skips the check.
async function micCheck() {
  if (!rec) return;
  phase = 'check';
  stage.classList.add('check');
  titleEl.classList.add('on');
  const stop = meter();
  // On a laptop Space starts the game; on an iPhone the first words do.
  try { await hear(null, [' ']); } finally { stop(); stage.classList.remove('check'); }
}
function meter() {
  let stream = null, raf = 0, off = false, lvl = 0;
  // No level bar on an iPhone, for the same reason as in unlock(); there the ringing mic shows it is listening.
  if (IOS) micEl.querySelector('i').hidden = true;
  if (ac && navigator.mediaDevices && !IOS) navigator.mediaDevices.getUserMedia({ audio: true }).then(s => {
    if (off) return s.getTracks().forEach(t => t.stop());
    stream = s;
    const an = ac.createAnalyser();
    an.fftSize = 1024;
    ac.createMediaStreamSource(s).connect(an);
    const buf = new Float32Array(an.fftSize);
    const tick = () => {
      an.getFloatTimeDomainData(buf);
      let sum = 0;
      for (const v of buf) sum += v * v;
      const db = 20 * Math.log10(Math.sqrt(sum / buf.length) + 1e-6);
      lvl = Math.max(Math.min(1, Math.max(0, (db + 60) / 42)), lvl * 0.9);
      micEl.style.setProperty('--lvl', lvl.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    tick();
  }, () => {});
  return () => {
    off = true;
    cancelAnimationFrame(raf);
    if (stream) stream.getTracks().forEach(t => t.stop());
    micEl.style.removeProperty('--lvl');
  };
}

async function skippable(fn) {
  abortFlag = false;
  try { await fn(); } catch (e) {
    if (e !== ABORT) throw e;
    abortFlag = false;
    armed = false;
    tidy();
  }
}
async function game(again) {
  score = [0, 0];
  scoreEl.forEach(e => { e.textContent = '0'; });
  await skippable(() => intro(again));
  let n = 0, winner = -1;
  // Both teams can score in a round: once every question has been played, the higher score wins and a tie plays on.
  while (winner < 0) {
    await skippable(() => playRound(n++));
    if (n >= window.BANK.main.length && score[0] !== score[1]) winner = score[0] > score[1] ? 0 : 1;
  }
  await skippable(async () => { await gameWon(winner); if (window.BANK.bonus.length) await speedRound(winner); });
  await skippable(outro);
}
async function main() {
  await Promise.race([Promise.all([document.fonts.load('800 62px Shoulders'), document.fonts.load('700 48px Atkinson')]), rawSleep(2500)]).catch(() => {});
  renderBoard([]);
  // No questions yet: the title stays up and nothing starts.
  if (!window.BANK.main.length) { titleEl.classList.add('on'); return; }
  await unlock();
  await skippable(micCheck);
  for (let again = false; ; again = true) {
    try { await game(again); } catch (e) {
      console.error(e);
      abortFlag = false;
      tidy();
      await rawSleep(1500);
    }
  }
}

// The launcher shuts its little server down once these stop.
if (/^https?:$/.test(location.protocol)) {
  const ping = () => fetch('/ping', { cache: 'no-store' }).catch(() => {});
  ping();
  setInterval(ping, 5000);
}

// Test hooks: __say('pizza') answers as if spoken into the mic.
window.__say = text => heard([].concat(text));
window.__game = () => ({
  phase, listening: !!waiting, armed, keys: waiting ? waiting.keys : [], score: score.slice(), bank,
  line: bubbleText.textContent.trim(), board: cur ? cur.answers.map(a => [a.text, a.pts, a.open]) : [],
});

main();
})();
