// Cookie: a splat model rebuilt from phone footage, as one ordinary three.js object.
// Usage: const cookie = await loadCookie(THREE, 'cookie.bin', 'cookie.json'); scene.add(cookie.group);
//        every frame: cookie.update(seconds, camera, renderer);
// Units are metres, y is up, his paws rest on y = 0 and he faces +z.
export async function loadCookie(THREE, binUrl, metaUrl, onProgress = () => {}) {
  const meta = await (await fetch(metaUrl)).json();
  const res = await fetch(binUrl);
  if (!res.ok) throw new Error('model file missing');
  const chunks = [], reader = res.body.getReader();
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value); got += value.length; onProgress(got / meta.bytes);
  }
  const buf = new Uint8Array(got);
  chunks.reduce((o, c) => (buf.set(c, o), o + c.length), 0);
  return buildCookie(THREE, buf.buffer, meta);
}

export function buildCookie(THREE, buffer, meta) {
  // 4 texels per splat: position+opacity, covariance xx xy xz yy, yz zz head tail, rgb+breath
  const n = meta.count, W = 512, H = Math.ceil(n * 4 / W);
  const src = new Float32Array(buffer), data = new Float32Array(W * H * 4);
  data.set(src.subarray(0, n * 16));
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.FloatType);
  tex.needsUpdate = true;

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const order = new THREE.InstancedBufferAttribute(new Float32Array(n), 1);
  order.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('order', order);
  geo.instanceCount = n;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(...meta.center), meta.radius);

  const v3 = a => new THREE.Vector3(...a);
  const uniforms = {
    data: { value: tex }, viewport: { value: new THREE.Vector2(1, 1) },
    headRot: { value: new THREE.Matrix3() }, headPivot: { value: v3(meta.headPivot) }, headMove: { value: new THREE.Vector3() },
    tailRot: { value: new THREE.Matrix3() }, tailPivot: { value: v3(meta.tailPivot) },
    breath: { value: 0 }, bodyCenter: { value: v3(meta.bodyCenter) },
    tint: { value: new THREE.Color(1, 1, 1) }, linearOutput: { value: 0 }, showInvented: { value: 0 },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms, glslVersion: THREE.GLSL3, transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendEquation: THREE.AddEquation,
    vertexShader: `
      precision highp float; precision highp int; precision highp sampler2D;
      uniform sampler2D data; uniform vec2 viewport; uniform mat3 headRot, tailRot;
      uniform vec3 headPivot, headMove, tailPivot, bodyCenter; uniform float breath, showInvented;
      in float order; out vec2 vP; out vec4 vC;
      vec4 px(int i){ return texelFetch(data, ivec2(i % 512, i / 512), 0); }
      void main(){
        int i = int(order + .5) * 4;
        vec4 a = px(i), b = px(i + 1), c = px(i + 2), d = px(i + 3);
        mat3 S = mat3(b.x, b.y, b.z,  b.y, b.w, c.x,  b.z, c.x, c.y);
        vec3 p = a.xyz;
        p += (p - bodyCenter) * vec3(1., 1.15, .25) * breath * d.w;
        mat3 T = mat3(1.) * (1. - c.w) + tailRot * c.w;
        p = tailPivot + T * (p - tailPivot);
        mat3 R = mat3(1.) * (1. - c.z) + headRot * c.z;
        p = headPivot + R * (p - headPivot) + headMove * c.z;
        mat3 M = mat3(modelViewMatrix) * R * T;
        S = M * S * transpose(M);
        vec4 q = modelViewMatrix * vec4(p, 1.);
        vec4 clip = projectionMatrix * q;
        float inv = step(1.5, a.w); a.w -= 2. * inv;  // opacity above 2 marks a splat the phone never saw
        vP = position.xy * 2.9; vC = vec4(mix(d.rgb, d.rgb * .7 + vec3(.62, .12, .34), inv * showInvented), a.w);
        if (q.z > -.02 || a.w < .004) { gl_Position = vec4(2., 2., 2., 1.); return; }
        vec2 f = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * viewport * .5 / -q.z;
        vec3 j0 = vec3(f.x, 0., f.x * q.x / -q.z), j1 = vec3(0., f.y, f.y * q.y / -q.z);
        float A = dot(j0, S * j0) + .2, B = dot(j0, S * j1), C = dot(j1, S * j1) + .2;
        float m = .5 * (A + C), r = sqrt(max(.25 * (A - C) * (A - C) + B * B, 1e-9));
        float l1 = m + r, l2 = max(m - r, .05);
        vec2 e = abs(B) < 1e-6 ? (A >= C ? vec2(1., 0.) : vec2(0., 1.)) : normalize(vec2(B, l1 - A));
        vec2 o = (vP.x * sqrt(l1)) * e + (vP.y * sqrt(l2)) * vec2(-e.y, e.x);
        gl_Position = vec4(clip.xy + o / viewport * 2. * clip.w, clip.zw);
      }`,
    fragmentShader: `
      precision highp float;
      uniform vec3 tint; uniform float linearOutput; in vec2 vP; in vec4 vC; out vec4 outColor;
      void main(){
        float r = dot(vP, vP); if (r > 8.4) discard;
        float al = vC.a * exp(-.5 * r); vec3 c = vC.rgb * tint;
        if (linearOutput > .5) c = pow(max(c, 0.), vec3(2.2));
        outColor = vec4(c * al, al);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'Cookie';
  const group = new THREE.Group();
  group.add(mesh);

  // painter's order, far to near, by counting sort on view depth
  const depth = new Float32Array(n), key = new Uint16Array(n), count = new Uint32Array(65537), mv = new THREE.Matrix4();
  const last = new THREE.Vector4(9, 9, 9, 9), hr = uniforms.headRot.value.elements;
  function sort(camera, force) {
    mv.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld);
    const e = mv.elements, now = new THREE.Vector4(e[2], e[6], e[10], hr[6] + hr[7]);
    if (!force && last.sub(now).lengthSq() < 1e-5 && (last.copy(now), true)) return;
    last.copy(now);
    const P = uniforms.headPivot.value;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < n; i++) {
      const k = i * 16; let x = data[k], y = data[k + 1], z = data[k + 2]; const w = data[k + 10];
      if (w > .02) {
        const a = x - P.x, b = y - P.y, c = z - P.z;
        x += w * (hr[0] * a + hr[3] * b + hr[6] * c - a); y += w * (hr[1] * a + hr[4] * b + hr[7] * c - b); z += w * (hr[2] * a + hr[5] * b + hr[8] * c - c);
      }
      const v = e[2] * x + e[6] * y + e[10] * z; depth[i] = v;
      if (v < lo) lo = v; if (v > hi) hi = v;
    }
    const s = 65535 / (hi - lo || 1);
    count.fill(0);
    for (let i = 0; i < n; i++) { key[i] = (depth[i] - lo) * s; count[key[i] + 1]++; }
    for (let i = 0; i < 65536; i++) count[i + 1] += count[i];
    for (let i = 0; i < n; i++) order.array[count[key[i]]++] = i;
    order.needsUpdate = true;
  }

  const api = {
    group, mesh, uniforms, sort, meta,
    alive: true, follow: true, wag: 1, yaw: 0, pitch: 0, roll: 0,
    update(t, camera, renderer) {
      if (renderer) renderer.getDrawingBufferSize(uniforms.viewport.value);
      group.updateMatrixWorld(true); camera.updateMatrixWorld();
      const dt = Math.min(.1, Math.max(0, t - (api._t ?? t))); api._t = t;
      const L = meta.look; let ty = 0, tp = 0;
      if (api.follow) {
        const c = group.worldToLocal(new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld)).sub(uniforms.headPivot.value);
        const y = Math.atan2(c.x, c.z), up = Math.atan2(c.y, Math.hypot(c.x, c.z));
        // outside the range he turned to in the footage he looks ahead again, he does not twist his neck
        const back = Math.max(0, 1 - Math.max(0, Math.abs(y) - 1.5) / .9);
        ty = Math.max(-L.yaw, Math.min(L.yaw, y * .6)) * back;
        tp = Math.max(L.down, Math.min(L.up, up - L.restPitch)) * .5 * back;
      }
      const a = api.alive ? 1 : 0;
      ty += a * (.035 * Math.sin(t * .53) + .02 * Math.sin(t * 1.31 + 1)); tp += a * .02 * Math.sin(t * .81 + 2);
      const k = a ? 1 - Math.exp(-dt * 3.2) : 1;
      api.yaw += (ty - api.yaw) * k; api.pitch += (tp - api.pitch) * k;
      // now and then he tilts his head
      const tilt = a * .16 * Math.pow(Math.max(0, Math.sin(t * .37 + .6)), 14) * Math.sign(Math.sin(t * .185 + .3));
      api.roll += (tilt - api.roll) * k;
      const m4 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-api.pitch, api.yaw, api.roll, 'YXZ'));
      uniforms.headRot.value.setFromMatrix4(m4);
      uniforms.headMove.value.set(0, a * .0012 * Math.sin(t * 2.3), 0);
      const burst = .35 + .65 * Math.pow(Math.max(0, Math.sin(t * .45)), 3);
      m4.makeRotationFromEuler(new THREE.Euler(0, 0, a * api.wag * .09 * burst * Math.sin(t * 9)));
      uniforms.tailRot.value.setFromMatrix4(m4);
      uniforms.breath.value = a * .018 * Math.sin(t * 2.3);
      sort(camera);
    },
    dispose() { geo.dispose(); mat.dispose(); tex.dispose(); },
  };
  return api;
}
