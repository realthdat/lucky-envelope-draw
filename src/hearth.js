import * as THREE from 'three'
import { chung, tet } from './decor.js'
import { shell, ball, tube, bar, fuse, small } from './shapes.js'

const NOISE = `float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 q){ vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y); }`

/* Bếp củi đêm giao thừa: nồi bánh trên ba hòn kê, lửa, khói, mẹt bánh và đống củi */
export function createHearth(material) {
  const g = new THREE.Group(), u = { time: { value: 0 }, power: { value: 1 }, scale: { value: 800 } }, v = (x, y, z) => new THREE.Vector3(x, y, z)
  const soot = p => new THREE.Color('#5a3222').lerp(new THREE.Color('#a9abb2'), THREE.MathUtils.smoothstep(p.y + Math.sin(Math.atan2(p.x, p.z) * 5) * 0.04, 0.3, 0.72)).multiplyScalar(0.62 + 0.5 * Math.max(0, Math.cos(Math.atan2(p.x, p.z) - 0.7)) ** 3)
  const parts = [
    shell([[0.21, 0.02, 0.02], [0.215, 0.36, 0.36], [0.26, 0.41, 0.41], [0.86, 0.42, 0.42], [0.875, 0.45, 0.45], [0.9, 0.45, 0.45], [0.905, 0.4, 0.4]], { color: soot, steps: 40, sides: 44 }),
    /* Vung hé một bên cho hơi bay ra */
    shell([[0, 0.45, 0.45], [0.02, 0.45, 0.45], [0.06, 0.32, 0.32], [0.09, 0.05, 0.05], [0.13, 0.045, 0.045], [0.14, 0.004, 0.004]], { color: '#a9adb4', steps: 20, sides: 40 }).rotateZ(-0.1).translate(0.03, 0.935, 0),
  ]
  for (const s of [-1, 1]) parts.push(tube([v(s * 0.41, 0.7, -0.09), v(s * 0.52, 0.71, -0.06), v(s * 0.52, 0.71, 0.06), v(s * 0.41, 0.7, 0.09)], 0.016, '#6c6f75'))
  for (const a of [0.5, 2.6, 4.7]) parts.push(bar(0.2, 0.22, 0.15, 0, 0, 0, '#7a3a28').rotateY(a).translate(Math.sin(a) * 0.36, 0.11, Math.cos(a) * 0.36))
  const log = (x, y, z, turn, len, r = 0.045) => [
    tube([v(-len / 2, 0, 0), v(0, 0.012, 0.01), v(len / 2, 0, 0)], r, '#5b3a24', 6).rotateY(turn).translate(x, y, z),
    ...[-1, 1].map(s => ball(s * len / 2, 0, 0, 0.008, r, r, '#c89a62').rotateY(turn).translate(x, y, z)),
  ]
  parts.push(...log(-0.2, 0.05, 0.38, 1.1, 0.75), ...log(0.22, 0.05, 0.4, 2.1, 0.75), ...log(0.02, 0.09, 0.42, 1.55, 0.7))
  for (const [i, y] of [[-1, 0.05], [0, 0.05], [1, 0.05], [-0.5, 0.13], [0.5, 0.13], [0, 0.21]]) parts.push(...log(0.82, y, 1.12 + i * 0.1, -0.1 + i * 0.05, 0.5))
  /* Chõng tre thấp, trên là mẹt bày bánh đã vớt */
  parts.push(shell([[0.02, 0.3, 0.3], [0.03, 0.36, 0.36], [0.07, 0.38, 0.38], [0.075, 0.35, 0.35], [0.045, 0.3, 0.3], [0.046, 0.003, 0.003]], { color: p => new THREE.Color((Math.floor(p.x * 28) + Math.floor(p.z * 28)) % 2 ? '#d9b06a' : '#b98842'), steps: 22, sides: 44 }).translate(-0.72, 0.2, 1.15))
  const cake = (list, k, x, y, z) => small(list, k).map(m => m.translate(x, y + 0.2, z))
  parts.push(bar(0.84, 0.03, 0.66, -0.72, 0.19, 1.15, '#a9743c'), ...[-1, 1].flatMap(a => [-1, 1].map(c => bar(0.04, 0.18, 0.04, -0.72 + a * 0.38, 0.09, 1.15 + c * 0.28, '#7d5228'))))
  parts.push(...cake(chung(0, 0, 0, 0.3), 0.5, -0.84, 0.1, 1.13), ...cake(chung(0, 0, 0, -0.2), 0.5, -0.84, 0.2, 1.13), ...cake(tet(0, 0, 0, 0.5), 0.55, -0.57, 0.105, 1.08), ...cake(tet(0, 0, 0, 0.5), 0.55, -0.58, 0.105, 1.22))
  g.add(new THREE.Mesh(fuse(parts), material))

  /* Lửa: hai lớp, lớp sau bị nồi che, lớp trước liếm quanh đáy nồi */
  const flame = new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 q; varying float seed; void main(){ q = uv; seed = modelMatrix[3].z; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q; varying float seed; uniform float time, power; ${NOISE}
      void main(){
        float x = q.x * 2. - 1., n = noise(vec2(x * 3.2 + seed, q.y * 2.6 - time * 2.3)) * .65 + noise(vec2(x * 7., q.y * 5. - time * 3.9 + seed)) * .35;
        float tongue = .42 + .58 * noise(vec2(x * 3.6 + seed * 3., time * 1.5));
        float body = (1. - x * x) * tongue - q.y + (n - .5) * .55;
        float a = smoothstep(0., .22, body) * smoothstep(1., .75, abs(x)) * smoothstep(0., .05, q.y);
        vec3 c = mix(vec3(.85, .1, .015), vec3(1.25, .45, .07), smoothstep(.05, .4, body));
        c = mix(c, vec3(1.35, .95, .36), smoothstep(.4, .75, body));
        gl_FragColor = vec4(c * a * power, 1.);
      }`,
  })
  for (const [z, w, h] of [[0.5, 0.95, 0.5], [0.3, 1.25, 0.62], [-0.2, 1.3, 0.75]]) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0), flame)
    m.position.set(0, 0.03, z)
    m.renderOrder = 2
    g.add(m)
  }

  /* Quầng sáng ấm trên cỏ */
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.6).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 q; void main(){ q = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 q; uniform float time, power; void main(){ float r = length(q); gl_FragColor = vec4(vec3(.42, .17, .04) * pow(max(0., 1. - r), 2.) * power * (.9 + .1 * sin(time * 9.) * sin(time * 5.3)), 1.); }`,
  }))
  pool.position.set(0, 0.12, 0.2)
  g.add(pool)

  /* Hơi nước bốc từ nồi (kind 0) và tàn lửa bay lên (kind 1) */
  const seeds = [], kind = [], N = 40
  for (let i = 0; i < N; i++) { seeds.push(Math.random(), Math.random(), Math.random()); kind.push(i < 16 ? 0 : 1) }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(seeds, 3))
  geo.setAttribute('kind', new THREE.Float32BufferAttribute(kind, 1))
  const puffs = new THREE.Points(geo, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: `attribute float kind; uniform float time, scale; varying float k, f;
      void main(){
        k = kind; f = fract(time * mix(.16, .38 + position.x * .2, kind) + position.y);
        float a = position.x * 40.;
        vec3 p = kind < .5 ? vec3(-.25 + (position.z - .5) * .3 + sin(f * 5. + a) * .12 * f, .95 + f * 1.25, 0.)
                           : vec3((position.z - .5) * .9 + sin(f * 7. + a) * .16, .25 + f * 1.9, .35 + cos(a) * .25);
        vec4 v = modelViewMatrix * vec4(p, 1.);
        gl_PointSize = scale * mix(.22 + f * .55, .035 * (1. - f * .6), kind) / -v.z;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying float k, f; uniform float power;
      void main(){
        float r = length(gl_PointCoord - .5) * 2., fade = smoothstep(0., .15, f) * smoothstep(1., .4, f) * power;
        if (k < .5) { float a = pow(max(0., 1. - r), 1.6) * fade * .2; gl_FragColor = vec4(vec3(.95, .82, .72) * a, a); }
        else gl_FragColor = vec4(vec3(2.4, .95, .25) * smoothstep(1., .2, r) * fade, 0.);
      }`,
  }))
  puffs.frustumCulled = false
  puffs.renderOrder = 3
  g.add(puffs)

  const light = new THREE.PointLight(0xff9a4a, 0, 4.6)
  light.position.set(0, 1.05, 0.75)
  g.add(light)
  g.userData = {
    uniforms: u,
    update(t, calm) {
      u.time.value = calm ? t * 0.35 : t
      light.intensity = u.power.value * (5 + (calm ? 0 : Math.sin(t * 11) * 0.5 + Math.sin(t * 6.3 + 1) * 0.7))
    },
  }
  return g
}
