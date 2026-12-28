// Les portraits articulés partagent le rendu des triangles texturés.
// Chaque vue garde un seul tampon, redimensionné avec sa surface.
const { abs, ceil, floor, max, min } = Math;
export const make = (w, h) => {
  let c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
};

// Échantillonnage bilinéaire prémultiplié. Le même maillage sert au rendu hors ligne et au tampon 2D.
function moteur(ctx, parts, { size, height = size, offsetX, offsetY }) {
  let w, h, img, buf, sz, sy;
  function start() {
    if (w !== ctx.canvas.width || h !== ctx.canvas.height) {
      w = ctx.canvas.width;
      h = ctx.canvas.height;
      img = ctx.createImageData(w, h);
      buf = img.data;
      sz = w / size;
      sy = h / height;
    } else buf.fill(0);
  }
  function dessine(id, fn) {
    const {
      vs,
      xy,
      ind,
      source,
      array: texture
    } = parts[id];
    // Pour une pose intermédiaire en mode logiciel, lire uniquement le
    // dessin précédent avec un pixel de marge pour le filtre bilinéaire.
    let tw = parts[id].w, th = parts[id].h, left = 0, top = 0;
    let array = texture;
    if (source) {
      left = source.x - 1;
      top = source.y - 1;
      tw = source.w + 2;
      th = source.h + 2;
      array = source.ctx.getImageData(left, top, tw, th).data;
      for (let i = 0; i < array.length; i += 4) {
        if (array[i + 3] === 255 || !array[i + 3]) continue;
        const alpha = array[i + 3] / 255;
        array[i] *= alpha;
        array[i + 1] *= alpha;
        array[i + 2] *= alpha;
      }
    }
    for (let k = 0, i = 0; k < vs.length; k++, i += 5) {
      const n = vs[k],
        pt = fn(n.x, n.y, n);
      xy[i] = (pt[0] + offsetX) * sz - .5;
      xy[i + 1] = (pt[1] + offsetY) * sy - .5;
      xy[i + 2] = n.u - left - .5;
      xy[i + 3] = n.v - top - .5;
      xy[i + 4] = pt[2] ?? 1;
    }
    for (let k = 0; k < ind.length; k += 3) {
      const a = ind[k] * 5,
        b = ind[k + 1] * 5,
        c = ind[k + 2] * 5,
        ax = xy[a],
        ay = xy[a + 1],
        bx = xy[b],
        by = xy[b + 1],
        cx = xy[c],
        cy = xy[c + 1];
      if (source && (max(xy[a+2], xy[b+2], xy[c+2]) < 0 || min(xy[a+2], xy[b+2], xy[c+2]) >= tw ||
        max(xy[a+3], xy[b+3], xy[c+3]) < 0 || min(xy[a+3], xy[b+3], xy[c+3]) >= th)) continue;
      let det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (abs(det) < .00001) continue;
      let x0 = max(0, ceil(min(ax, bx, cx))),
        x1 = min(w - 1, floor(max(ax, bx, cx))),
        y0 = max(0, ceil(min(ay, by, cy))),
        y1 = min(h - 1, floor(max(ay, by, cy)));
      let dbx = (cy - ay) / det,
        dby = (ax - cx) / det,
        dcx = (ay - by) / det,
        dcy = (bx - ax) / det;
      const u0 = xy[a + 2],
        ub = xy[b + 2] - u0,
        uc = xy[c + 2] - u0,
        v0 = xy[a + 3],
        vb = xy[b + 3] - v0,
        vc = xy[c + 3] - v0,
        l0 = xy[a + 4],
        lb = xy[b + 4] - l0,
        lc = xy[c + 4] - l0;
      for (let y = y0; y <= y1; y++) {
        let B = (x0 - ax) * dbx + (y - ay) * dby,
          C = (x0 - ax) * dcx + (y - ay) * dcy;
        for (let x = x0; x <= x1; x++, B += dbx, C += dcx) {
          if (B < -1e-6 || C < -1e-6 || B + C > 1.000001) continue;
          let u = u0 + ub * B + uc * C,
            v = v0 + vb * B + vc * C;
          const ix = u | 0,
            iy = v | 0;
          if (ix < 0 || ix >= tw - 1 || iy < 0 || iy >= th - 1) continue;
          let f = u - ix,
            g = v - iy,
            i = (iy * tw + ix) * 4,
            j = i + tw * 4,
            F = (1 - f) * (1 - g),
            G = f * (1 - g),
            H = (1 - f) * g,
            I = f * g;
          let alpha = F * array[i + 3] + G * array[i + 7] + H * array[j + 3] + I * array[j + 7];
          if (alpha < 1) continue;
          const pos = (y * w + x) * 4,
            inverse = 1 - alpha / 255,
            output = alpha + buf[pos + 3] * inverse,
            lum = (l0 + lb * B + lc * C) * 255 / output,
            prev = buf[pos + 3] * inverse / output;
          buf[pos] = (F * array[i] + G * array[i + 4] + H * array[j] + I * array[j + 4]) * lum + buf[pos] * prev;
          buf[pos + 1] = (F * array[i + 1] + G * array[i + 5] + H * array[j + 1] + I * array[j + 5]) * lum + buf[pos + 1] * prev;
          buf[pos + 2] = (F * array[i + 2] + G * array[i + 6] + H * array[j + 2] + I * array[j + 6]) * lum + buf[pos + 2] * prev;
          buf[pos + 3] = output;
        }
      }
    }
  }
  dessine.start = start;
  dessine.end = () => ctx.putImageData(img, 0, 0);
  return dessine;
}
function acceleration(ctx, parts, signal, { size, height = size, offsetX, offsetY }) {
  const target = make(ctx.canvas.width, ctx.canvas.height);
  const gl = target.getContext('webgl', {
    alpha: true,
    antialias: false,
    premultipliedAlpha: true,
    depth: false,
    stencil: false,
    failIfMajorPerformanceCaveat: true
  });
  if (!gl) return null;
  const liberer = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  try {
    function shader(kind, src) {
      const sh = gl.createShader(kind);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh));
      return sh;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, 'uniform vec2 offset; uniform vec2 halfSize; attribute vec2 pos; attribute vec3 uv; varying highp vec3 tex; void main(){gl_Position=vec4((pos.x+offset.x)/halfSize.x-1.,1.-(pos.y+offset.y)/halfSize.y,0.,1.);tex=uv;}'));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, 'precision highp float;uniform sampler2D skin; varying highp vec3 tex;void main(){ vec4 a=texture2D(skin,tex.xy);gl_FragColor=vec4(min(a.rgb*tex.z,vec3(a.a)),a.a);}'));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.uniform2f(gl.getUniformLocation(program, 'offset'), offsetX, offsetY);
    gl.uniform2f(gl.getUniformLocation(program, 'halfSize'), size / 2, height / 2);
    const pos = gl.getAttribLocation(program, 'pos'),
      uv = gl.getAttribLocation(program, 'uv');
    gl.enableVertexAttribArray(pos);
    gl.enableVertexAttribArray(uv);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.clearColor(0, 0, 0, 0);
    const cache = {};
    for (let [key, piece] of Object.entries(parts)) {
      let vbo = gl.createBuffer(),
        idx = gl.createBuffer(),
        tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const pixels = piece.source ? null : new Uint8Array(piece.array.buffer, piece.array.byteOffset, piece.array.byteLength);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, piece.w, piece.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, piece.ind, gl.STATIC_DRAW);
      cache[key] = {
        vbo,
        idx,
        tex
      };
    }
    if (gl.getError() !== gl.NO_ERROR) throw Error('Textures du portrait indisponibles');
    function draw(id, fn) {
      const {
          vs,
          xy,
          w,
          h,
          ind
        } = parts[id],
        {
          tex,
          vbo,
          idx
        } = cache[id];
      for (let i = 0, k = 0; i < vs.length; i++, k += 5) {
        let n = vs[i],
          pt = fn(n.x, n.y, n);
        xy[k] = pt[0];
        xy[k + 1] = pt[1];
        xy[k + 2] = n.u / w;
        xy[k + 3] = n.v / h;
        xy[k + 4] = pt[2] ?? 1;
      }
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (parts[id].source) {
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, parts[id].source.ctx.canvas);
      }
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, xy, gl.STREAM_DRAW);
      gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 20, 0);
      gl.vertexAttribPointer(uv, 3, gl.FLOAT, false, 20, 8);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx);
      gl.drawElements(gl.TRIANGLES, ind.length, gl.UNSIGNED_SHORT, 0);
    }
    draw.start = () => {
      if (target.width !== ctx.canvas.width || target.height !== ctx.canvas.height) {
        target.width = ctx.canvas.width;
        target.height = ctx.canvas.height;
        gl.viewport(0, 0, target.width, target.height);
      }
      gl.clear(gl.COLOR_BUFFER_BIT);
    };
    draw.end = () => ctx.drawImage(target, 0, 0);
    draw.lost = () => gl.isContextLost();
    signal?.addEventListener('abort', liberer, {
      once: true
    });
    return draw;
  } catch (error) {
    liberer();
    console.warn('Portrait articulé, repli sur le dessin 2D', error);
    return null;
  }
}

export function createMeshRenderer(parts, signal, layout, animate, effects) {
  let draw;
  return (ctx, pose) => {
    if (!draw) draw = acceleration(ctx, parts, signal, layout) || moteur(ctx, parts, layout);
    if (draw.lost?.()) draw = moteur(ctx, parts, layout);
    ctx.save();
    ctx.resetTransform();
    const rig = animate(draw, pose);
    const scale = ctx.canvas.width / layout.size;
    ctx.scale(scale, ctx.canvas.height / (layout.height ?? layout.size));
    ctx.translate(layout.offsetX, layout.offsetY);
    ctx.lineCap = 'round';
    effects?.(ctx, rig, pose);
    ctx.restore();
  };
}
