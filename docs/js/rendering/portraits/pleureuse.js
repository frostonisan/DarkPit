import { createMeshRenderer, make } from './mesh.js';

// Le motif et les mouvements sont ceux des 89 poses de la prière V4.
// Grille intérieure 31 × 29, déplacement (x, y) sur cinq composantes.
// La bordure fixe prolonge le voile et maintient l'appui au sol.
function prayer(habit, tears, motion, signal) {
  const src = make(576, 488).getContext('2d', { willReadFrequently: true });
  src.drawImage(habit, 0, 0);
  const array = src.getImageData(0, 0, 576, 488).data;
  for (let i = 0; i < array.length; i += 4) {
    const alpha = array[i + 3] / 255;
    array[i] *= alpha;
    array[i + 1] *= alpha;
    array[i + 2] *= alpha;
  }
  const n = 31 * 29 * 2;
  const basis = new Int8Array(motion, 0, n * 5);
  const weights = new Int16Array(motion, 5 * n, 89 * 5);
  const step = new Float32Array(n + 2);
  const vs = [], indices = [];
  for (let row = 0; row < 30; row++) {
    for (let col = 0; col < 33; col++) {
      const x = col === 0 ? 96 : col === 32 ? 672 : 228 + 12 * col;
      const y = row === 29 ? 800 : 312 + 12 * row;
      const k = col > 0 && col < 32 && row < 29 ? (31 * row + col - 1) * 2 : n;
      const j = vs.length;
      vs.push({ x, y, u: x - 96, v: y - 312, k });
      if (row && col) indices.push(j - 34, j - 33, j, j - 34, j, j - 1);
    }
  }
  const parts = { habit: { vs, ind: new Uint16Array(indices), xy: new Float32Array(5 * vs.length),
    array, w: 576, h: 488 } };
  const coord = (x, y, p) => [x + step[p.k], y + step[p.k + 1]];
  function animate(draw, index) {
    const j = index * 5;
    for (let i = 0; i < n; i++) {
      step[i] = (basis[i] * weights[j] + basis[i + n] * weights[j + 1]
        + basis[i + 2 * n] * weights[j + 2] + basis[i + 3 * n] * weights[j + 3]
        + basis[i + 4 * n] * weights[j + 4]) / 32768;
    }
    draw.start();
    draw('habit', coord);
    draw.end();
  }
  return createMeshRenderer(parts, signal, { size: 832, offsetX: 32, offsetY: 0 }, animate,
    (ctx, rig, index) => drawTears(ctx, tears, index, 448));
}

// Les gouttes qui dépassent sous la zone vidéo prolongent la planche de prière.
const drops = [90, 91, 92, 93, 94, 125, 126, 127, 128, 129, 130, 142, 143, 144, 145, 146, 147,
  199, 200, 201, 202, 203, 227, 228, 229, 230, 231];

function drawTears(ctx, tears, index, x) {
  ctx.drawImage(tears, index % 8 * 88, Math.floor(index / 8) * 140, 88, 140, x, 464, 176, 280);
}

// Un navigateur peut décoder le VP9 tout en ignorant le canal alpha.
// Tester un coin vide avant de remplacer la prière par l'apparition.
function prepare(video, url, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(failed, 8000);
    function done() {
      clearTimeout(timer);
      signal.removeEventListener('abort', failed);
      video.onloadeddata = video.onerror = null;
    }
    function failed() {
      done();
      reject(Error('Vidéo transparente indisponible'));
    }
    signal.addEventListener('abort', failed, { once: true });
    video.onerror = failed;
    video.onloadeddata = () => {
      done();
      try {
        const probe = make(1, 1).getContext('2d');
        probe.drawImage(video, 0, 0);
        // Le VP9 peut restituer 1/255 au lieu de zéro sur ce fond vide.
        if (probe.getImageData(0, 0, 1, 1).data[3] > 8) throw Error('Vidéo sans transparence');
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    video.muted = video.playsInline = true;
    video.preload = 'auto';
    video.src = url;
  });
}

// Le voile et les mains de l'étreinte s'occultent mutuellement. Conserver
// ensemble le haut de la scène et le spectre, avec un fondu sur le bas fixe.
function embrace(habit, tears) {
  let skirt, fade;
  return (ctx, video, frame) => {
    const size = ctx.canvas.width;
    const scale = size / 832;
    ctx.save();
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (skirt?.width !== size) {
      skirt = make(size, size);
      const base = skirt.getContext('2d');
      base.scale(scale, scale);
      base.drawImage(habit, 128, 312);
      const mask = base.createLinearGradient(0, 612, 0, 648);
      mask.addColorStop(0, '#fff0');
      mask.addColorStop(1, '#fff');
      base.globalCompositeOperation = 'destination-in';
      base.fillStyle = mask;
      base.fillRect(0, 0, 832, 832);
      fade = mask;
    }
    ctx.drawImage(video, 56, 0, 720, 648);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = fade;
    ctx.fillRect(0, 612, 832, 38);
    ctx.globalCompositeOperation = 'lighter';
    const y = Math.floor(612 * scale);
    ctx.drawImage(skirt, 0, y, size, size - y, 0, y / scale, 832, (size - y) / scale);
    ctx.globalCompositeOperation = 'source-over';
    const drop = drops.indexOf(frame);
    if (drop >= 0) drawTears(ctx, tears, drop + 88, 480);
    ctx.restore();
  };
}

export function createRenderer([habit, tears, motion], signal) {
  const pose = prayer(habit, tears, motion, signal);
  const apparition = embrace(habit, tears);
  let video, active = true, started = false;

  function release() {
    if (!video) return;
    video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video = null;
  }

  function draw(ctx, frame, special) {
    if (!special || frame < 88 || !video) {
      if (started && video) {
        video.pause();
        video.currentTime = 0;
        started = false;
      }
      const index = frame % 176;
      pose(ctx, Math.min(index, 176 - index));
      return;
    }
    // L'horloge du Codex reste maître après une pause ou un saut d'image.
    const time = (frame - 88) / 30;
    if (!video.seeking && Math.abs(video.currentTime - time) > 0.2) video.currentTime = time;
    if (active && !started) {
      started = true;
      video.play().catch(error => {
        if (started && video && error.name !== 'AbortError') release();
      });
    }
    apparition(ctx, video, frame);
  }

  draw.prepare = async url => {
    video = document.createElement('video');
    signal.addEventListener('abort', release, { once: true });
    try {
      await prepare(video, url, signal);
      video.onerror = release;
    } catch (error) {
      release();
      throw error;
    }
  };
  draw.setActive = value => {
    active = value;
    if (!active && started) {
      video?.pause();
      started = false;
    }
  };
  return draw;
}
