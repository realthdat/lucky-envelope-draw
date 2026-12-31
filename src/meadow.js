import * as THREE from 'three'

const { smoothstep } = THREE.MathUtils
const rand = (a, b) => a + Math.random() * (b - a)

/* Độ cao mặt đất: phẳng quanh gốc cây, gợn sóng dần ra xa */
export const height = (x, z) => smoothstep(Math.hypot(x, z), 3, 12) * (Math.sin(x * 0.19 + 1) * Math.sin(z * 0.23 + 0.5) * 0.4 + Math.sin(x * 0.07 - z * 0.05) * 0.3)

/* Màu cỏ dùng chung cho mặt đất và ngọn cỏ, để hai lớp hòa vào nhau */
const GRASS = `uniform float day;
  float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 q){
    vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
    return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
  }
  vec3 grass(vec3 w, float tip){
    float patches = noise(w.xz * .35) * .65 + noise(w.xz * 1.3) * .35, r = length(w.xz * vec2(.8, 1.));
    vec3 noon = mix(vec3(.075,.2,.028), mix(vec3(.2,.42,.06), vec3(.42,.5,.1), patches), tip);
    vec3 night = mix(vec3(.007,.021,.024), mix(vec3(.018,.056,.05), vec3(.035,.075,.05), patches), tip);
    noon *= mix(.55, 1., smoothstep(1.8, 4.6, r));
    night += vec3(.11,.045,.012) * exp(-r * .42) * (.3 + tip);
    vec3 c = mix(night, noon, smoothstep(.1, .95, day));
    float far = smoothstep(18., 75., length(w.xz));
    return mix(c, mix(vec3(.03,.035,.07), vec3(.36,.56,.3), day), far * .8);
  }`

/* Đồng cỏ: mặt đất và các khóm cỏ đung đưa theo gió */
export function createMeadow(count) {
  const g = new THREE.Group(), day = { value: 0 }, time = { value: 0 }, wind = { value: 0 }
  const land = new THREE.PlaneGeometry(240, 160, 120, 80).rotateX(-Math.PI / 2).translate(0, 0, -40), p = land.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)))
  g.add(new THREE.Mesh(land, new THREE.ShaderMaterial({
    uniforms: { day },
    vertexShader: 'varying vec3 w; void main(){ w = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }',
    fragmentShader: `varying vec3 w; ${GRASS} void main(){ gl_FragColor = vec4(grass(w, .3 + noise(w.xz * 5.) * .35), 1.); }`,
  })))

  /* Một khóm gồm bốn lá cỏ nhọn, xòe ra các phía */
  const pos = []
  for (let i = 0; i < 4; i++) {
    const a = i * 1.7, c = Math.cos(a), s = Math.sin(a), h = 0.2 + (i % 3) * 0.06, w = 0.016, ox = c * 0.05, oz = s * 0.05
    const at = (side, y, lean) => [ox - s * w * side + c * lean, y, oz + c * w * side + s * lean]
    const [l0, r0, l1, r1, t] = [at(-1, 0, 0), at(1, 0, 0), at(-0.8, h * 0.55, 0.025), at(0.8, h * 0.55, 0.025), at(0, h, 0.09)]
    pos.push(...l0, ...r0, ...r1, ...l0, ...r1, ...l1, ...l1, ...r1, ...t)
  }
  const tuft = new THREE.BufferGeometry()
  tuft.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const blades = new THREE.InstancedMesh(tuft, new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { day, time, wind },
    vertexShader: `uniform float time, wind; varying vec3 w; varying float tip;
      void main(){
        w = (instanceMatrix * vec4(position, 1.)).xyz;
        tip = clamp(position.y / .3, 0., 1.);
        float gust = sin(w.x * .55 + w.z * .3 - time * 1.5) * .6 + sin(w.x * 1.7 - time * 2.9 + w.z) * .4;
        w.x += (gust * .5 + .5) * tip * tip * (.09 + wind * .2);
        gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.);
      }`,
    fragmentShader: `varying vec3 w; varying float tip; ${GRASS} void main(){ gl_FragColor = vec4(grass(w, .25 + tip * .85), 1.); }`,
  }), count)
  const o = new THREE.Object3D()
  for (let i = 0; i < count; i++) {
    let x, z
    do { z = 15 - 42 * Math.random(); x = rand(-1, 1) * (7 + (15 - z) * 0.62) } while ((x / 2.85) ** 2 + (z / 2.05) ** 2 < 1)
    o.position.set(x, height(x, z), z)
    o.rotation.y = rand(0, 6.28)
    o.scale.setScalar(rand(0.65, 1.25) * (1 + smoothstep(-z, 4, 25) * 0.7))
    o.updateMatrix()
    blades.setMatrixAt(i, o.matrix)
  }
  blades.frustumCulled = false
  g.add(blades)
  g.userData.setDay = d => { day.value = d }
  g.userData.update = (t, gust) => { time.value = t; wind.value = gust }
  return g
}

/* Đom đóm bay lập lòe trên cỏ vào ban đêm */
export function createFireflies(n) {
  const pos = [], seed = []
  for (let i = 0; i < n; i++) {
    const z = rand(-20, 7), x = rand(-1, 1) * (5 + (12 - z) * 0.5)
    pos.push(x, height(x, z) + rand(0.3, 1.7), z)
    seed.push(Math.random())
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1))
  const u = { time: { value: 0 }, power: { value: 1 }, scale: { value: 800 } }
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float time, power, scale; varying float k;
      void main(){
        float s = seed * 60.;
        vec3 p = position + vec3(sin(time * .4 + s) * .7, sin(time * .7 + s * 1.7) * .25, cos(time * .33 + s * 2.3) * .6);
        k = power * smoothstep(.0, .8, sin(time * (.8 + seed) + s));
        vec4 v = viewMatrix * vec4(p, 1.);
        gl_PointSize = scale * .26 / -v.z;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying float k;
      void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.85, 1., .32) * k * (smoothstep(.26, .1, r) * 2.4 + pow(max(0., 1. - r), 3.) * .6), 1.); }`,
  }))
  m.frustumCulled = false
  m.userData.uniforms = u
  m.userData.setDay = d => { u.power.value = Math.max(0, 1 - d * 2); m.visible = d < 0.5 }
  return m
}
