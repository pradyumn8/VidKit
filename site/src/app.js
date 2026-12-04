import { FFmpeg } from '@ffmpeg/ffmpeg';
import { toBlobURL } from '@ffmpeg/util';
import { icon, TOOL_ICONS } from './icons.js';

// Where the ffmpeg cores live. Self-hosted by default; set these env vars to
// load them from a CDN instead (see README).
const ST_BASE = (import.meta.env.VITE_FFMPEG_ST_BASE || '/ffmpeg/st').replace(/\/$/, '');
const MT_BASE = (import.meta.env.VITE_FFMPEG_MT_BASE || '/ffmpeg/mt').replace(/\/$/, '');
const MULTI_THREAD =
  globalThis.crossOriginIsolated === true &&
  typeof SharedArrayBuffer !== 'undefined' &&
  !new URLSearchParams(location.search).has('st'); // ?st forces single-thread (debugging)
const DEBUG = new URLSearchParams(location.search).has('debug'); // ?debug logs ffmpeg output

/* ------------------------------------------------------------------ utils */

const $ = (sel, root = document) => root.querySelector(sel);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function fmtBytes(n) {
  if (!Number.isFinite(n)) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 ** 2) return `${(n / 1024).toFixed(0)} KB`;
  if (n < 1024 ** 3) return `${(n / 1024 ** 2).toFixed(1)} MB`;
  return `${(n / 1024 ** 3).toFixed(2)} GB`;
}

function fmtTime(sec, decimals = 1) {
  if (!Number.isFinite(sec)) return '—';
  // Round first so we never print things like "4:60".
  const f = 10 ** decimals;
  sec = Math.round(Math.max(0, sec) * f) / f;
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = (sec % 60).toFixed(decimals).padStart(decimals ? 3 + decimals : 2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${s}` : `${m}:${s}`;
}

// Accepts "75", "75.5", "1:15", "1:15.5", "0:01:15"
function parseTime(str) {
  const parts = String(str).trim().split(':').map(Number);
  if (!parts.length || parts.some((n) => !Number.isFinite(n) || n < 0)) return NaN;
  return parts.reduce((acc, n) => acc * 60 + n, 0);
}

const even = (n) => Math.max(2, Math.round(n / 2) * 2);
const baseName = (name) => name.replace(/\.[^.]+$/, '') || 'video';
const extOf = (name) => (name.match(/\.([a-z0-9]{1,5})$/i)?.[1] || 'mp4').toLowerCase();

/* --------------------------------------------------------------- engine */

let ffmpeg = null;
let loadingPromise = null;
const logListeners = new Set();

function getFFmpeg(onDownload) {
  if (ffmpeg) return Promise.resolve(ffmpeg);
  if (!loadingPromise) {
    loadingPromise = (async () => {
      const f = new FFmpeg();
      f.on('log', ({ message }) => {
        if (DEBUG) console.log('[ffmpeg]', message);
        logListeners.forEach((fn) => fn(message));
      });
      // Multi-threaded core is several times faster but needs SharedArrayBuffer,
      // which browsers only enable on cross-origin-isolated pages (COOP/COEP).
      const mt = MULTI_THREAD;
      const base = mt ? MT_BASE : ST_BASE;
      const coreURL = await toBlobURL(`${base}/ffmpeg-core.js`, 'text/javascript');
      const wasmURL = await toBlobURL(`${base}/ffmpeg-core.wasm`, 'application/wasm', true, (e) =>
        loadProgress.forEach((fn) => fn(e))
      );
      const workerURL = mt ? await toBlobURL(`${base}/ffmpeg-core.worker.js`, 'text/javascript') : undefined;
      await f.load({ coreURL, wasmURL, workerURL });
      ffmpeg = f;
      return f;
    })().finally(() => {
      loadingPromise = null;
    });
  }
  if (onDownload) loadProgress.add(onDownload);
  return loadingPromise.finally(() => onDownload && loadProgress.delete(onDownload));
}
const loadProgress = new Set();

function killFFmpeg() {
  try {
    ffmpeg?.terminate();
  } catch {}
  ffmpeg = null;
}

// Run ffmpeg and capture its log output for this call only.
async function execWithLog(f, args, onLine) {
  const lines = [];
  const fn = (m) => {
    lines.push(m);
    if (lines.length > 400) lines.shift();
    onLine?.(m);
  };
  logListeners.add(fn);
  try {
    const code = await f.exec(args);
    return { code, lines };
  } finally {
    logListeners.delete(fn);
  }
}

// Read duration / dimensions / audio presence from ffmpeg's own header dump.
async function probe(f, path) {
  const { lines } = await execWithLog(f, ['-hide_banner', '-i', path]);
  const text = lines.join('\n');
  const info = { duration: NaN, width: 0, height: 0, hasAudio: /Stream #.*Audio:/.test(text), hasVideo: false };
  const d = text.match(/Duration:\s*(\d+):(\d+):([\d.]+)/);
  if (d) info.duration = +d[1] * 3600 + +d[2] * 60 + +d[3];
  const v = text.match(/Stream #.*Video:.*?\b(\d{2,5})x(\d{2,5})\b/);
  if (v) {
    info.hasVideo = true;
    info.width = +v[1];
    info.height = +v[2];
  }
  const rot = text.match(/rotation of (-?[\d.]+)/) || text.match(/rotate\s*:\s*(-?\d+)/);
  if (rot && Math.abs(Math.round(+rot[1])) % 180 === 90) [info.width, info.height] = [info.height, info.width];

  // Some files (browser/screen recordings, live WebM) have no duration in the
  // header. Measure it with a fast stream-copy pass — no decoding needed.
  if (!Number.isFinite(info.duration) || info.duration <= 0) {
    const { lines: l2 } = await execWithLog(f, ['-hide_banner', '-i', path, '-map', '0:v:0?', '-map', '0:a:0?', '-c', 'copy', '-f', 'null', '-']);
    let last = NaN;
    for (const line of l2) {
      const m = line.match(/time=\s*(\d+):(\d+):([\d.]+)/);
      if (m) last = +m[1] * 3600 + +m[2] * 60 + +m[3];
    }
    if (last > 0) info.duration = last;
  }
  return info;
}

/* ------------------------------------------------------------ tool specs */

// passthrough keeps variable-frame-rate sources (screen/browser recordings)
// from being padded out to a huge constant frame rate.
const H264 = ['-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-threads', '4', '-fps_mode', 'passthrough'];
const MP4_OUT = ['-movflags', '+faststart'];

// Pick a resolution that suits the available video bitrate.
function heightForBitrate(kbps) {
  if (kbps >= 5000) return 2160;
  if (kbps >= 2500) return 1080;
  if (kbps >= 1200) return 720;
  if (kbps >= 700) return 540;
  if (kbps >= 400) return 480;
  if (kbps >= 200) return 360;
  return 240;
}

// Scale so the SHORT side is at most `target` (works for portrait + landscape).
function scaleFilter(info, target) {
  const short = Math.min(info.width, info.height);
  if (!short || short <= target) return null;
  return info.width >= info.height ? `scale=-2:${even(target)}` : `scale=${even(target)}:-2`;
}

function compressPlan(info, o) {
  const dur = info.duration;
  const targetBytes = o.targetMB * 1e6 * (o.squeeze ?? 0.94);
  const totalKbps = (targetBytes * 8) / 1000 / dur;
  const audioKbps = o.noaudio || !info.hasAudio ? 0 : totalKbps < 300 ? 48 : totalKbps < 1000 ? 64 : totalKbps < 3000 ? 96 : 128;
  const videoKbps = Math.floor(totalKbps - audioKbps);
  return { videoKbps, audioKbps, height: heightForBitrate(videoKbps) };
}

const TOOLS = {
  compress: {
    options(p) {
      const sizes = [8, 10, 16, 20, 25, 50, 100, 200];
      const target = p.targetMB || 25;
      if (!sizes.includes(target)) sizes.push(target);
      sizes.sort((a, b) => a - b);
      const mode = p.mode || 'quality';
      return `
        <div class="field">
          <span class="label">Compress by</span>
          <div class="seg">
            <label><input type="radio" name="mode" value="size" ${mode === 'size' ? 'checked' : ''}><span>Target size</span></label>
            <label><input type="radio" name="mode" value="quality" ${mode === 'quality' ? 'checked' : ''}><span>Quality</span></label>
          </div>
        </div>
        <div class="field" data-show="mode=size">
          <label class="label" for="opt-target">Target size</label>
          <select id="opt-target" name="target">
            ${sizes.map((s) => `<option value="${s}" ${s === target ? 'selected' : ''}>Under ${s} MB</option>`).join('')}
            <option value="custom">Custom…</option>
          </select>
          <input type="number" name="custom" min="1" step="1" placeholder="MB" data-show="target=custom" class="small-input">
        </div>
        <div class="field" data-show="mode=quality">
          <label class="label" for="opt-quality">Quality</label>
          <select id="opt-quality" name="crf">
            <option value="23">High (bigger file)</option>
            <option value="28" selected>Balanced</option>
            <option value="32">Small file</option>
          </select>
        </div>
        <div class="field" data-show="mode=quality">
          <label class="label" for="opt-maxh">Max resolution</label>
          <select id="opt-maxh" name="maxh">
            <option value="0">Keep original</option>
            <option value="1080">1080p</option><option value="720">720p</option>
            <option value="480">480p</option><option value="360">360p</option>
          </select>
        </div>
        <label class="check"><input type="checkbox" name="noaudio"> Remove audio (more room for the picture)</label>
        <p class="hint" data-estimate></p>`;
    },
    read(fd) {
      const mode = fd.get('mode');
      const t = fd.get('target');
      return {
        mode,
        targetMB: t === 'custom' ? Number(fd.get('custom')) : Number(t),
        crf: Number(fd.get('crf')),
        maxh: Number(fd.get('maxh')),
        noaudio: fd.get('noaudio') === 'on',
      };
    },
    estimate(meta, o) {
      if (o.mode !== 'size' || !Number.isFinite(meta.duration) || meta.duration <= 0) return '';
      if (!(o.targetMB > 0)) return 'Enter a target size in MB.';
      if (meta.size && meta.size <= o.targetMB * 1e6)
        return `Your file is already under ${o.targetMB} MB — it will be re-encoded anyway, which may make it smaller still.`;
      const p = compressPlan({ ...meta, hasAudio: true }, o);
      if (p.videoKbps < 60) return `⚠ ${fmtTime(meta.duration, 0)} is too long to fit in ${o.targetMB} MB. Choose a bigger size or trim it first.`;
      const h = Math.min(p.height, Math.min(meta.width, meta.height) || p.height);
      return `Estimated: ~${p.videoKbps.toLocaleString()} kbps video at up to ${h}p.`;
    },
    validate(meta, o) {
      if (o.mode === 'size' && !(o.targetMB > 0)) return 'Please enter a target size in MB.';
    },
    async run(ctx, o) {
      const { info, input, file } = ctx;
      const out = 'out.mp4';
      const name = `${baseName(file.name)}-compressed.mp4`;
      const audio = (kbps) => (o.noaudio || !info.hasAudio ? ['-an'] : ['-c:a', 'aac', '-b:a', `${kbps}k`]);

      if (o.mode === 'quality') {
        const vf = o.maxh ? scaleFilter(info, o.maxh) : null;
        const args = ['-i', input, '-map', '0:v:0', '-map', '0:a:0?', ...(vf ? ['-vf', vf] : []), ...H264, '-crf', String(o.crf), ...audio(128), ...MP4_OUT, out];
        return ctx.encode(args, out, info.duration, name, 'video/mp4');
      }

      if (!Number.isFinite(info.duration) || info.duration <= 0) throw new Error('Could not read the video length, so a target size cannot be calculated. Try “Quality” mode.');
      const limit = o.targetMB * 1e6;
      let squeeze = 0.94;
      for (let attempt = 1; attempt <= 3; attempt++) {
        const plan = compressPlan(info, { ...o, squeeze });
        if (plan.videoKbps < 60) throw new Error(`This video is too long to fit in ${o.targetMB} MB at a watchable quality. Choose a bigger size or trim it first.`);
        const vf = scaleFilter(info, plan.height);
        const v = plan.videoKbps;
        const args = [
          '-i', input, '-map', '0:v:0', '-map', '0:a:0?',
          ...(vf ? ['-vf', vf] : []),
          ...H264, '-b:v', `${v}k`, '-maxrate', `${Math.round(v * 1.4)}k`, '-bufsize', `${v * 2}k`,
          ...audio(plan.audioKbps), ...MP4_OUT, out,
        ];
        ctx.setPhase(attempt === 1 ? 'Compressing' : `Result was slightly too big — re-encoding (pass ${attempt})`);
        const result = await ctx.encode(args, out, info.duration, name, 'video/mp4');
        if (result.blob.size <= limit || attempt === 3) return result;
        squeeze *= (limit / result.blob.size) * 0.95;
      }
    },
  },

  mp3: {
    options(p) {
      const br = p.bitrate || 192;
      return `
        <div class="field">
          <label class="label" for="opt-br">MP3 quality</label>
          <select id="opt-br" name="bitrate">
            ${[[128, 'Good (speech)'], [192, 'Great (music)'], [256, 'Excellent'], [320, 'Best']]
              .map(([v, l]) => `<option value="${v}" ${v === br ? 'selected' : ''}>${v} kbps — ${l}</option>`).join('')}
          </select>
        </div>`;
    },
    read: (fd) => ({ bitrate: Number(fd.get('bitrate')) }),
    async run(ctx, o) {
      const { info, input, file } = ctx;
      if (!info.hasAudio) throw new Error('This video has no audio track, so there is nothing to convert to MP3.');
      const args = ['-i', input, '-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-b:a', `${o.bitrate}k`, 'out.mp3'];
      return ctx.encode(args, 'out.mp3', info.duration, `${baseName(file.name)}.mp3`, 'audio/mpeg');
    },
  },

  trim: {
    needsPlayer: true,
    options() {
      return `
        <div class="field-row">
          <div class="field">
            <label class="label" for="opt-start">Start</label>
            <div class="time-input"><input id="opt-start" name="start" value="0:00.0" inputmode="decimal">
            <button type="button" class="btn ghost" data-set="start" title="Use the current player position">${icon('crosshair')}Use player</button></div>
          </div>
          <div class="field">
            <label class="label" for="opt-end">End</label>
            <div class="time-input"><input id="opt-end" name="end" value="" inputmode="decimal">
            <button type="button" class="btn ghost" data-set="end" title="Use the current player position">${icon('crosshair')}Use player</button></div>
          </div>
        </div>
        <label class="check"><input type="checkbox" name="exact"> Exact cut (re-encodes — slower, frame-accurate)</label>
        <p class="hint" data-estimate></p>`;
    },
    onMeta(form, meta) {
      if (!form.end.value && meta.duration) form.end.value = fmtTime(meta.duration);
    },
    read: (fd) => ({ start: parseTime(fd.get('start')), end: parseTime(fd.get('end')), exact: fd.get('exact') === 'on' }),
    estimate(meta, o) {
      if (!(o.end > o.start)) return '⚠ End must be after start.';
      return `Clip length: ${fmtTime(o.end - o.start)}`;
    },
    validate(meta, o) {
      if (!Number.isFinite(o.start) || !Number.isFinite(o.end)) return 'Enter start and end times like 1:05 or 65.';
      if (o.end <= o.start) return 'The end time must be after the start time.';
    },
    async run(ctx, o) {
      const { info, input, file } = ctx;
      const end = Number.isFinite(info.duration) ? Math.min(o.end, info.duration) : o.end;
      const dur = end - o.start;
      if (dur <= 0) throw new Error('The start time is past the end of the video.');
      const seek = ['-ss', o.start.toFixed(3), '-i', input, '-t', dur.toFixed(3)];
      if (o.exact) {
        const args = [...seek, '-map', '0:v:0?', '-map', '0:a:0?', ...H264, '-crf', '20', '-c:a', 'aac', '-b:a', '160k', ...MP4_OUT, 'out.mp4'];
        return ctx.encode(args, 'out.mp4', dur, `${baseName(file.name)}-trimmed.mp4`, 'video/mp4');
      }
      const ext = extOf(file.name);
      const out = `out.${ext}`;
      const args = [...seek, '-map', '0:v?', '-map', '0:a?', '-c', 'copy', '-avoid_negative_ts', 'make_zero', out];
      return ctx.encode(args, out, dur, `${baseName(file.name)}-trimmed.${ext}`, file.type || 'video/mp4');
    },
  },

  gif: {
    needsPlayer: true,
    options(p) {
      return `
        <div class="field-row">
          <div class="field">
            <label class="label" for="opt-start">Start</label>
            <div class="time-input"><input id="opt-start" name="start" value="0:00.0" inputmode="decimal">
            <button type="button" class="btn ghost" data-set="start" title="Use the current player position">${icon('crosshair')}Use player</button></div>
          </div>
          <div class="field">
            <label class="label" for="opt-dur">Length (seconds)</label>
            <input id="opt-dur" name="duration" type="number" min="0.5" max="60" step="0.5" value="${p.duration || 5}">
          </div>
        </div>
        <div class="field-row">
          <div class="field">
            <label class="label" for="opt-w">Width</label>
            <select id="opt-w" name="width">
              ${[240, 320, 480, 640, 800].map((w) => `<option value="${w}" ${w === (p.width || 480) ? 'selected' : ''}>${w}px</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label class="label" for="opt-fps">Frame rate</label>
            <select id="opt-fps" name="fps">
              ${[8, 10, 12, 15, 20, 25].map((f) => `<option value="${f}" ${f === (p.fps || 12) ? 'selected' : ''}>${f} fps</option>`).join('')}
            </select>
          </div>
        </div>
        <p class="hint" data-estimate></p>`;
    },
    read: (fd) => ({ start: parseTime(fd.get('start')), duration: Number(fd.get('duration')), width: Number(fd.get('width')), fps: Number(fd.get('fps')) }),
    estimate(meta, o) {
      if (o.duration > 15) return '⚠ Long GIFs get very large. Under 10 seconds is recommended.';
      return '';
    },
    validate(meta, o) {
      if (!Number.isFinite(o.start)) return 'Enter a start time like 0:05 or 5.';
      if (!(o.duration > 0)) return 'Enter a length in seconds.';
    },
    async run(ctx, o) {
      const { info, input, file } = ctx;
      const dur = Number.isFinite(info.duration) ? Math.min(o.duration, Math.max(0.1, info.duration - o.start)) : o.duration;
      const vf = `fps=${o.fps},scale=${o.width}:-1:flags=lanczos,split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`;
      const args = ['-ss', o.start.toFixed(3), '-t', dur.toFixed(3), '-i', input, '-vf', vf, '-loop', '0', 'out.gif'];
      return ctx.encode(args, 'out.gif', dur, `${baseName(file.name)}.gif`, 'image/gif');
    },
  },

  mute: {
    options: () => `<p class="hint">The audio track is removed and the video is copied without re-encoding — no quality loss, usually done in seconds.</p>`,
    read: () => ({}),
    async run(ctx) {
      const { info, input, file } = ctx;
      const ext = extOf(file.name);
      const args = ['-i', input, '-map', '0:v', '-c', 'copy', '-an', `out.${ext}`];
      return ctx.encode(args, `out.${ext}`, info.duration, `${baseName(file.name)}-muted.${ext}`, file.type || 'video/mp4');
    },
  },

  resize: {
    options(p) {
      const h = p.height || 720;
      return `
        <div class="field">
          <label class="label" for="opt-h">Resolution</label>
          <select id="opt-h" name="height">
            ${[[2160, '4K (2160p)'], [1440, '1440p'], [1080, '1080p Full HD'], [720, '720p HD'], [480, '480p'], [360, '360p'], [240, '240p']]
              .map(([v, l]) => `<option value="${v}" ${v === h ? 'selected' : ''}>${l}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label class="label" for="opt-q">Quality</label>
          <select id="opt-q" name="crf">
            <option value="20">High</option><option value="23" selected>Standard</option><option value="28">Smaller file</option>
          </select>
        </div>
        <p class="hint" data-estimate></p>`;
    },
    read: (fd) => ({ height: Number(fd.get('height')), crf: Number(fd.get('crf')) }),
    estimate(meta, o) {
      const short = Math.min(meta.width, meta.height);
      if (!short) return '';
      if (o.height > short) return `⚠ Your video is ${short}p — upscaling will not add detail, only file size.`;
      if (o.height === short) return `Your video is already ${short}p — it will only be re-encoded.`;
      return `${meta.width}×${meta.height} → ${meta.width >= meta.height ? `${even((meta.width * o.height) / meta.height)}×${o.height}` : `${o.height}×${even((meta.height * o.height) / meta.width)}`}`;
    },
    async run(ctx, o) {
      const { info, input, file } = ctx;
      const short = Math.min(info.width, info.height);
      const vf = !short ? `scale=-2:${o.height}` : info.width >= info.height ? `scale=-2:${o.height}` : `scale=${o.height}:-2`;
      const args = ['-i', input, '-map', '0:v:0', '-map', '0:a:0?', '-vf', vf, ...H264, '-crf', String(o.crf), '-c:a', 'aac', '-b:a', '128k', ...MP4_OUT, 'out.mp4'];
      return ctx.encode(args, 'out.mp4', info.duration, `${baseName(file.name)}-${o.height}p.mp4`, 'video/mp4');
    },
  },
};

/* -------------------------------------------------------------------- UI */

function mount(root) {
  const tool = TOOLS[root.dataset.tool];
  if (!tool) return;
  const preset = JSON.parse(root.dataset.preset || '{}');
  const buttonLabel = root.dataset.button || 'Start';

  root.innerHTML = `
    <div class="drop" tabindex="0" role="button" aria-label="Choose a video file">
      <input type="file" accept="video/*,.mkv,.avi,.mov,.flv,.wmv,.3gp,.m4v,.ts,.mts" hidden>
      <span class="drop-icon">${icon('upload')}</span>
      <p class="drop-title">Drop your video here</p>
      <p class="drop-sub">or</p>
      <span class="btn primary lg drop-btn">${icon(TOOL_ICONS[root.dataset.tool] || 'film')}Choose video</span>
      <p class="drop-foot">${icon('lock')}MP4, MOV, WebM, MKV, AVI… · never leaves your device</p>
    </div>
    <div class="work" hidden>
      <div class="file-row">
        <span class="file-icon">${icon('film')}</span>
        <div class="file-meta"><strong class="fname"></strong><span class="fdetails"></span></div>
        <button type="button" class="btn ghost change">${icon('refresh')}Change</button>
      </div>
      <video class="preview" controls playsinline preload="metadata"></video>
      <form class="opts" novalidate>${tool.options(preset)}</form>
      <div class="actions">
        <button type="button" class="btn primary lg go">${icon(TOOL_ICONS[root.dataset.tool] || 'zap')}${esc(buttonLabel)}</button>
      </div>
      <div class="progress" hidden>
        <div class="bar"><span></span></div>
        <div class="progress-row"><span class="ptext">Starting…</span><button type="button" class="btn ghost cancel">${icon('x')}Cancel</button></div>
      </div>
      <div class="error" role="alert" hidden></div>
      <div class="result" hidden></div>
    </div>`;

  const drop = $('.drop', root);
  const input = $('input[type=file]', root);
  const work = $('.work', root);
  const video = $('video', root);
  const form = $('form', root);
  const goBtn = $('.go', root);
  const progress = $('.progress', root);
  const bar = $('.bar span', root);
  const ptext = $('.ptext', root);
  const errorBox = $('.error', root);
  const resultBox = $('.result', root);

  let file = null;
  let fileURL = null;
  let resultURL = null;
  let meta = { duration: NaN, width: 0, height: 0, size: 0 };
  let busy = false;
  let cancelled = false;

  if (!tool.needsPlayer) video.classList.add('compact');

  /* --- option visibility + estimates */
  function refresh() {
    const fd = new FormData(form);
    form.querySelectorAll('[data-show]').forEach((el) => {
      const [k, v] = el.dataset.show.split('=');
      el.hidden = fd.get(k) !== v;
    });
    const est = $('[data-estimate]', form);
    if (est && tool.estimate) est.textContent = tool.estimate(meta, tool.read(fd)) || '';
  }
  form.addEventListener('input', refresh);
  form.addEventListener('change', refresh);
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-set]');
    if (!btn) return;
    form.elements[btn.dataset.set].value = fmtTime(video.currentTime);
    refresh();
  });

  /* --- file selection */
  drop.addEventListener('click', () => input.click());
  drop.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.click()));
  input.addEventListener('change', () => input.files[0] && openFile(input.files[0]));
  ['dragenter', 'dragover'].forEach((t) => drop.addEventListener(t, (e) => (e.preventDefault(), drop.classList.add('over'))));
  ['dragleave', 'drop'].forEach((t) => drop.addEventListener(t, () => drop.classList.remove('over')));
  drop.addEventListener('drop', (e) => {
    e.preventDefault();
    const f = e.dataTransfer.files[0];
    if (f) openFile(f);
  });
  $('.change', root).addEventListener('click', () => !busy && input.click());

  function openFile(f) {
    if (busy) return;
    file = f;
    if (fileURL) URL.revokeObjectURL(fileURL);
    fileURL = URL.createObjectURL(f);
    meta = { duration: NaN, width: 0, height: 0, size: f.size };
    clearResult();
    hideError();
    drop.hidden = true;
    work.hidden = false;
    video.hidden = false;
    video.src = fileURL;
    $('.fname', root).textContent = f.name;
    updateDetails();
    if (f.size > 1.5 * 1024 ** 3)
      showError(`This file is ${fmtBytes(f.size)}. Browsers limit memory to about 2 GB, so very large files may fail — a desktop browser gives the best chance.`);
    refresh();
    // Warm up the engine in the background so it's ready when they click.
    getFFmpeg().catch(() => {});
    input.value = '';
  }

  function updateDetails() {
    const bits = [fmtBytes(file.size)];
    if (Number.isFinite(meta.duration)) bits.push(fmtTime(meta.duration, 0));
    if (meta.width) bits.push(`${meta.width}×${meta.height}`);
    $('.fdetails', root).textContent = bits.join(' · ');
  }

  video.addEventListener('loadedmetadata', () => {
    // WebM without a duration header reports Infinity; seeking far past the
    // end makes the browser scan the file and fire durationchange.
    if (video.duration === Infinity) {
      video.currentTime = 1e101;
      video.addEventListener(
        'durationchange',
        function fix() {
          if (!Number.isFinite(video.duration)) return;
          video.removeEventListener('durationchange', fix);
          video.currentTime = 0;
          applyMeta();
        }
      );
    }
    applyMeta();
  });
  function applyMeta() {
    meta.duration = video.duration;
    meta.width = video.videoWidth;
    meta.height = video.videoHeight;
    updateDetails();
    tool.onMeta?.(form, meta);
    refresh();
  }
  // Browser can't play it (e.g. AVI/WMV) — ffmpeg can still process it.
  video.addEventListener('error', () => {
    if (!file) return;
    video.hidden = true;
    if (tool.needsPlayer) {
      const est = $('[data-estimate]', form);
      if (est) est.textContent = 'Preview not supported for this format in your browser — type times manually.';
    }
  });

  /* --- progress */
  function setProgress(ratio, text) {
    progress.hidden = false;
    if (ratio == null) bar.parentElement.classList.add('indeterminate');
    else {
      bar.parentElement.classList.remove('indeterminate');
      bar.style.width = `${Math.min(100, Math.max(0, ratio * 100)).toFixed(1)}%`;
    }
    if (text) ptext.textContent = text;
  }

  function showError(msg) {
    errorBox.innerHTML = `${icon('alert')}<span></span>`;
    errorBox.lastChild.textContent = msg;
    errorBox.hidden = false;
  }
  function hideError() {
    errorBox.hidden = true;
  }
  function clearResult() {
    resultBox.hidden = true;
    resultBox.innerHTML = '';
    if (resultURL) URL.revokeObjectURL(resultURL);
    resultURL = null;
  }

  $('.cancel', root).addEventListener('click', () => {
    if (!busy) return;
    cancelled = true;
    killFFmpeg();
  });

  /* --- run */
  goBtn.addEventListener('click', async () => {
    if (busy || !file) return;
    const opts = tool.read(new FormData(form));
    const problem = tool.validate?.(meta, opts);
    if (problem) return showError(problem);

    busy = true;
    cancelled = false;
    hideError();
    clearResult();
    goBtn.disabled = true;
    root.classList.add('busy');
    let f;
    let mounted = false;

    try {
      setProgress(null, 'Loading video engine…');
      f = await getFFmpeg(({ received, total }) => {
        if (total > 0) setProgress(received / total, `Loading video engine… ${fmtBytes(received)} / ${fmtBytes(total)} (one-time, then cached)`);
      });

      // Expose the file to ffmpeg without copying it into memory when possible.
      const inName = `input.${extOf(file.name)}`;
      const named = new File([file], inName, { type: file.type });
      let inputPath = `/in/${inName}`;
      try {
        await f.createDir('/in').catch(() => {});
        await f.unmount('/in').catch(() => {});
        await f.mount('WORKERFS', { files: [named] }, '/in');
        mounted = true;
      } catch {
        inputPath = inName;
        await f.writeFile(inName, new Uint8Array(await file.arrayBuffer()));
      }

      setProgress(null, 'Reading video…');
      const info = await probe(f, inputPath);
      if (!info.hasVideo && root.dataset.tool !== 'mp3') throw new Error('No video stream found in this file. Is it a video?');
      if (!Number.isFinite(info.duration) && Number.isFinite(meta.duration)) info.duration = meta.duration;
      if (!info.width && meta.width) Object.assign(info, { width: meta.width, height: meta.height });

      let phase = 'Processing';
      const ctx = {
        file,
        info,
        input: inputPath,
        setPhase: (p) => (phase = p),
        async encode(args, out, expectedDur, downloadName, mime) {
          const started = performance.now();
          setProgress(0, `${phase}…`);
          const onLine = (line) => {
            const m = line.match(/time=\s*(-?\d+):(\d+):([\d.]+)/);
            if (!m || !(expectedDur > 0)) return;
            const t = +m[1] * 3600 + +m[2] * 60 + +m[3];
            const r = Math.min(0.999, Math.max(0, t / expectedDur));
            const elapsed = (performance.now() - started) / 1000;
            const eta = r > 0.03 ? (elapsed * (1 - r)) / r : NaN;
            if (r >= 0.99) return setProgress(1, `${phase}… finishing up`);
            setProgress(r, `${phase}… ${Math.round(r * 100)}%${Number.isFinite(eta) && eta >= 1 ? ` · about ${fmtTime(eta, 0)} left` : ''}`);
          };
          const { code, lines } = await execWithLog(f, ['-hide_banner', '-y', ...args], onLine);
          let data;
          try {
            data = await f.readFile(out);
          } catch {}
          await f.deleteFile(out).catch(() => {});
          if (code !== 0 || !data?.length) {
            const tail = lines.filter((l) => /error|invalid|not|fail|unsupported/i.test(l)).slice(-3).join('\n');
            throw new Error(`Processing failed.${tail ? `\n${tail}` : ''}`);
          }
          return { blob: new Blob([data], { type: mime }), name: downloadName, mime };
        },
      };

      const result = await tool.run(ctx, opts);
      setProgress(1, 'Done');
      showResult(result);
    } catch (err) {
      if (cancelled) showError('Cancelled.');
      else {
        console.error(err);
        const msg = String(err?.message || err);
        showError(/memory|OOM|Aborted/i.test(msg) ? 'Your browser ran out of memory. Try a smaller file, or use a desktop browser.' : msg);
        killFFmpeg(); // reset to a clean engine after a failure
      }
    } finally {
      if (mounted && ffmpeg) await ffmpeg.unmount('/in').catch(() => {});
      busy = false;
      goBtn.disabled = false;
      root.classList.remove('busy');
      progress.hidden = true;
    }
  });

  function showResult({ blob, name, mime }) {
    resultURL = URL.createObjectURL(blob);
    const delta = file.size ? Math.round((1 - blob.size / file.size) * 100) : 0;
    const sizeNote =
      delta > 0 ? `${fmtBytes(blob.size)} <span class="good">−${delta}%</span>` : `${fmtBytes(blob.size)}`;
    const preview = mime.startsWith('image/')
      ? `<img src="${resultURL}" alt="Result preview">`
      : mime.startsWith('audio/')
        ? `<audio controls src="${resultURL}"></audio>`
        : `<video controls playsinline src="${resultURL}"></video>`;
    resultBox.innerHTML = `
      <div class="result-head">
        <span class="result-icon">${icon('check')}</span>
        <div><strong>Your file is ready</strong><span class="result-meta">${esc(name)} · ${fmtBytes(file.size)} → ${sizeNote}</span></div>
      </div>
      <div class="result-preview">${preview}</div>
      <div class="actions">
        <a class="btn primary lg" href="${resultURL}" download="${esc(name)}">${icon('download')}Download</a>
        <button type="button" class="btn secondary lg another">${icon('refresh')}Process another file</button>
      </div>`;
    resultBox.hidden = false;
    $('.another', resultBox).addEventListener('click', () => input.click());
    resultBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }
}

const root = document.getElementById('tool');
if (root) {
  if (typeof WebAssembly === 'undefined') {
    root.innerHTML = '<p class="error">Your browser does not support WebAssembly, which this tool needs. Please use a recent version of Chrome, Edge, Firefox or Safari.</p>';
  } else {
    mount(root);
  }
}
