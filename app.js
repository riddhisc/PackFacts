'use strict';
const $ = s => document.querySelector(s);
const video = $('#video'), canvas = document.createElement('canvas');
const ctx = canvas.getContext('2d', { willReadFrequently: true });
const detector = 'BarcodeDetector' in window ? new BarcodeDetector({ formats: ['qr_code'] }) : null;
let stream, cams = [], camIdx = 0, running = false, lastValue = '', lastTime = 0, torchOn = false;
const KEY = 'qr-history';

const say = t => { $('#status').textContent = t; };
const show = (el, v) => { el.hidden = !v; };

async function decode(src, w, h) {
  if (detector) {
    try { const r = await detector.detect(src); if (r[0]) return r[0].rawValue; } catch {}
  }
  if (!window.jsQR) return null;
  canvas.width = w; canvas.height = h;
  ctx.drawImage(src, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h);
  const c = jsQR(d.data, w, h, { inversionAttempts: 'attemptBoth' });
  return c ? c.data : null;
}

async function startCamera() {
  try {
    stream?.getTracks().forEach(t => t.stop());
    const video_c = cams.length ? { deviceId: { exact: cams[camIdx].deviceId } } : { facingMode: 'environment' };
    stream = await navigator.mediaDevices.getUserMedia({ video: video_c, audio: false });
    cams = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
    video.srcObject = stream; await video.play();
    running = true;
    ['#idle'].forEach(s => show($(s), false));
    show(video, true); show($('.frame'), true); show($('#stop'), true);
    show($('#switch'), cams.length > 1);
    const caps = stream.getVideoTracks()[0].getCapabilities?.() || {};
    show($('#torch'), !!caps.torch);
    say('Point the camera at a QR code'); loop();
  } catch (e) {
    say(e.name === 'NotAllowedError' ? 'Camera permission denied. Allow it in your browser settings, or scan an image instead.' : 'Camera unavailable: ' + e.message);
  }
}
function stopCamera() {
  running = false; stream?.getTracks().forEach(t => t.stop()); video.srcObject = null;
  show(video, false); show($('.frame'), false); show($('#idle'), true);
  ['#stop', '#switch', '#torch'].forEach(s => show($(s), false)); say('');
}
async function loop() {
  if (!running) return;
  if (video.readyState >= 2) {
    const v = await decode(video, video.videoWidth, video.videoHeight);
    if (v && (v !== lastValue || Date.now() - lastTime > 3000)) { lastValue = v; lastTime = Date.now(); navigator.vibrate?.(60); handle(v); }
  }
  setTimeout(() => requestAnimationFrame(loop), 120);
}

async function scanFile(file) {
  if (!file || !file.type.startsWith('image/')) return say('Please choose an image file.');
  try {
    const bmp = await createImageBitmap(file);
    const v = await decode(bmp, bmp.width, bmp.height);
    v ? handle(v) : say('No QR code found in that image.');
  } catch { say('Could not read that image.'); }
}

function parse(t) {
  if (/^https?:\/\//i.test(t)) return { type: 'Link', fields: { URL: t }, url: t };
  if (/^WIFI:/i.test(t)) {
    const g = k => (t.match(new RegExp('(?:^|;|:)' + k + ':((?:\\\\.|[^;])*)', 'i')) || [])[1]?.replace(/\\(.)/g, '$1');
    return { type: 'Wi-Fi', fields: { Network: g('S'), Security: g('T') || 'none', Password: g('P') || '' } };
  }
  if (/^BEGIN:VCARD/i.test(t)) {
    const g = k => (t.match(new RegExp('^' + k + '[^:]*:(.*)$', 'im')) || [])[1];
    return { type: 'Contact', fields: { Name: g('FN'), Phone: g('TEL'), Email: g('EMAIL'), Org: g('ORG') } };
  }
  if (/^mailto:/i.test(t)) return { type: 'Email', fields: { Address: t.slice(7) } };
  if (/^tel:/i.test(t)) return { type: 'Phone', fields: { Number: t.slice(4) } };
  return { type: 'Text', fields: {} };
}

function handle(text) {
  const p = parse(text);
  $('#type').textContent = p.type;
  const f = $('#fields'); f.replaceChildren();
  const dl = document.createElement('dl');
  for (const [k, v] of Object.entries(p.fields)) {
    if (!v) continue;
    const dt = document.createElement('dt'), dd = document.createElement('dd');
    dt.textContent = k; dd.textContent = v; dl.append(dt, dd);
  }
  f.append(dl);
  $('#raw').textContent = text;
  const a = $('#open'); a.hidden = !p.url; if (p.url) a.href = p.url;
  show($('#result'), true); $('#result').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  say('Scanned ' + p.type.toLowerCase());
  save(text); renderHistory();
}

function load() { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch { return []; } }
function save(t) { try { localStorage.setItem(KEY, JSON.stringify([t, ...load().filter(x => x !== t)].slice(0, 20))); } catch {} }
function renderHistory() {
  const ul = $('#history'); ul.replaceChildren();
  const items = load();
  if (!items.length) { const li = document.createElement('li'); li.textContent = 'Nothing scanned yet.'; li.style.color = 'var(--muted)'; ul.append(li); }
  items.forEach(t => { const li = document.createElement('li'), b = document.createElement('button'); b.textContent = t; b.onclick = () => handle(t); li.append(b); ul.append(li); });
}

$('#start').onclick = startCamera; $('#stop').onclick = stopCamera;
$('#switch').onclick = () => { camIdx = (camIdx + 1) % cams.length; startCamera(); };
$('#torch').onclick = async () => { torchOn = !torchOn; try { await stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: torchOn }] }); } catch { say('Torch not supported.'); } };
$('#file').onchange = e => { scanFile(e.target.files[0]); e.target.value = ''; };
$('#copy').onclick = async () => { try { await navigator.clipboard.writeText($('#raw').textContent); say('Copied'); } catch { say('Copy failed'); } };
$('#clear').onclick = () => { try { localStorage.removeItem(KEY); } catch {} renderHistory(); };
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drag'); });
addEventListener('dragleave', () => document.body.classList.remove('drag'));
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('drag'); scanFile(e.dataTransfer.files[0]); });
addEventListener('paste', e => { const f = [...e.clipboardData.files][0]; if (f) scanFile(f); });
document.addEventListener('visibilitychange', () => { if (document.hidden && running) stopCamera(); });
if (!navigator.mediaDevices?.getUserMedia) { $('#start').disabled = true; say('Camera needs HTTPS and a supported browser. You can still scan images.'); }
renderHistory();
