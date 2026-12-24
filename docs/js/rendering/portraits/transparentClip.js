// Un navigateur peut décoder le VP9 tout en ignorant le canal alpha.
// Tester un coin vide avant de quitter la boucle de repos.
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
        const sample = document.createElement('canvas');
        sample.width = sample.height = 1;
        const probe = sample.getContext('2d');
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

// L'horloge du Codex commande la lecture. Un extrait partiel est composé
// dans le canevas. Une séquence complète peut être affichée directement.
export function withTransparentClip(signal, { first, fps, idle, composite }) {
  let video, active = true, started = false;

  function detach() {
    draw.overlay?.remove();
    draw.overlay = null;
  }

  function release() {
    if (!video) return;
    detach();
    started = false;
    video.onerror = null;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video = null;
  }

  function draw(ctx, frame, special) {
    if (!special || frame < first || !video) {
      if (started || draw.overlay) {
        video.pause();
        video.currentTime = 0;
        started = false;
        detach();
      }
      idle(ctx, frame);
      return;
    }
    const time = (frame - first) / fps;
    if (!video.seeking && Math.abs(video.currentTime - time) > 0.13) video.currentTime = time;
    if (!composite && !draw.overlay) {
      // Même repère, mêmes marges et même transparence aux dépôts que le canevas.
      video.className = ctx.canvas.className;
      video.setAttribute('aria-hidden', 'true');
      video.style.cssText = ctx.canvas.style.cssText;
      ctx.canvas.after(video);
      draw.overlay = video;
    }
    if (active && !started) {
      started = true;
      video.play().catch(error => {
        if (started && error.name !== 'AbortError') release();
      });
    }
    composite?.(ctx, video, frame);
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
      video.pause();
      started = false;
    }
  };
  return draw;
}
