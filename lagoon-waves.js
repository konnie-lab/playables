function createLagoonWaves(canvas, foreground) {
  const water = new Image();
  const front = foreground.getContext('2d');
  let gl, timeUniform;
  let running = false;
  let ready = false;
  let frame = 0;
  let previous = 0;
  let seconds = 0;

  function initialize() {
    if (!gl || gl.isContextLost()) return;
    const program = gl.createProgram();
    const vertex = `#version 300 es
      out vec2 uv;
      void main() {
        vec2 corner = vec2(gl_VertexID == 1 ? 2.0 : 0.0, gl_VertexID == 2 ? 2.0 : 0.0);
        uv = vec2(corner.x, 1.0 - corner.y);
        gl_Position = vec4(corner * 2.0 - 1.0, 0.0, 1.0);
      }`;
    const fragment = `#version 300 es
      precision highp float;
      in vec2 uv;
      uniform sampler2D water;
      uniform float time;
      out vec4 color;
      void main() {
        float radius = length((uv - vec2(0.5, 0.50)) / vec2(0.485, 0.455));
        float interior = 1.0 - smoothstep(0.73, 0.96, radius);
        vec2 phase = vec2(dot(uv, vec2(21.0, 9.0)) - time * 1.4,
                          dot(uv, vec2(-13.0, 17.0)) + time * 1.05);
        vec2 slope = vec2(sin(phase.x) + 0.45 * sin(phase.y),
                          cos(phase.y) + 0.35 * cos(phase.x));
        vec2 refraction = slope * vec2(0.0055, 0.013) * interior;
        vec3 surface = texture(water, uv + refraction).rgb;
        float glint = pow(max(0.0, 0.54 * cos(phase.x) + 0.46 * cos(phase.y)), 5.0);
        color = vec4(surface + vec3(0.045, 0.075, 0.08) * glint, interior);
      }`;
    for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    timeUniform = gl.getUniformLocation(program, 'time');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, water);
    ready = true;
    if (running) frame = requestAnimationFrame(draw);
  }

  // Sample the very same water in front of the hull so ripples meet across its silhouette.
  function drawForeground() {
    if (!front) return;
    const { width, height } = foreground;
    front.clearRect(0, 0, width, height);
    front.save();
    front.beginPath();
    for (let x = 0; x <= width; x += 2) {
      const u = x / width;
      const swell = Math.sin(19 * u - 1.4 * seconds) * 0.028;
      const ripple = Math.sin(39 * u + 1.05 * seconds) * 0.016;
      const y = height * (0.48 + 0.045 * Math.sin(u * Math.PI) + swell + ripple);
      if (x === 0) front.moveTo(x, y);
      else front.lineTo(x, y);
    }
    front.lineTo(width, height);
    front.lineTo(0, height);
    front.closePath();
    front.clip();
    front.drawImage(water, 0, 0, width, height);
    front.drawImage(canvas, 0, 0, width, height);
    front.restore();
    foreground.classList.add('is-rendered');
  }

  function draw(now) {
    if (previous === 0 || now - previous >= 1000 / 30) {
      if (previous) seconds += Math.min(now - previous, 100) / 1000;
      previous = now;
      gl.uniform1f(timeUniform, seconds);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      drawForeground();
    }
    frame = requestAnimationFrame(draw);
  }

  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    cancelAnimationFrame(frame);
    ready = false;
    front?.clearRect(0, 0, foreground.width, foreground.height);
    foreground.classList.remove('is-rendered');
    previous = 0;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    if (water.naturalWidth) initialize();
  });
  water.onload = initialize;

  return {
    setRunning(value) {
      if (value === running) return;
      running = value;
      cancelAnimationFrame(frame);
      previous = 0;
      if (!running) return;
      if (ready) frame = requestAnimationFrame(draw);
      else if (!water.src) {
        gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: false, depth: false, antialias: false });
        if (gl) water.src = 'assets/fish-workshop/lagoon-water.webp';
      }
    }
  };
}
