import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasTexture } from './scene.js'
import { height } from './meadow.js'

const { lerp, smoothstep } = THREE.MathUtils
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)

/* Nhiễu mượt hai chiều, giá trị 0..1 */
const hash = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function noise(x, y) {
  const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g)
  return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v)
}
/* Sống núi sắc: chồng nhiều lớp nhiễu gấp nếp */
function ridge(x, y) {
  let sum = 0, amp = 0.55, keep = 1
  for (let o = 0; o < 5; o++) {
    const n = (1 - Math.abs(noise(x, y) * 2 - 1)) ** 2
    sum += n * amp * keep
    keep = Math.min(1, n * 1.6)
    ;[x, y] = [x * 1.7 + y * 1.1 + 5.2, y * 1.7 - x * 1.1 + 1.3]
    amp *= 0.5
  }
  return sum
}
/* Độ cao núi: đồi thấp phía trước, dãy núi đá phía sau */
const land = (x, z) => {
  const far = -z, hill = smoothstep(far, 47, 62), peak = smoothstep(far, 62, 92)
  return height(x, z) * (1 - hill) - 0.15 + hill * (0.6 + noise(x * 0.09, z * 0.09) * 4.2 + noise(x * 0.3, z * 0.3) * 0.7) + peak * (ridge(x * 0.034 + 3, z * 0.04) * 20 + 0.5)
}

/* Dãy núi: sườn đá lộ ở chỗ dốc, rừng phủ chỗ thoải, sương đọng dưới thung lũng */
function createMountains() {
  const geo = new THREE.PlaneGeometry(210, 66, 260, 80).rotateX(-Math.PI / 2).translate(0, 0, -79), p = geo.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, land(p.getX(i), p.getZ(i)))
  geo.computeVertexNormals()
  const day = { value: 0 }, time = { value: 0 }
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
    uniforms: { day, time },
    vertexShader: 'varying vec3 w, n; void main(){ w = position; n = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 w, n; uniform float day, time;
      float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 q){
        vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
      }
      void main(){
        vec3 v = normalize(n);
        float far = smoothstep(50., 108., -w.z);
        /* Tán rừng lổn nhổn và thớ đá dọc */
        vec2 q = w.xz * vec2(1.5, 1.1) + w.y * .8;
        float leaf = noise(q), leaf2 = noise(q * 2.3), strata = noise(vec2(w.x * 1.6 + w.z, w.y * .5));
        float rock = smoothstep(.8, .6, v.y + (strata - .5) * .28) * smoothstep(4., 9., w.y);
        vec3 b = normalize(v + vec3(leaf - .5, 0., leaf2 - .5) * mix(.75, .35, rock));
        float lit = max(0., dot(b, normalize(vec3(-.62, .62, .48))));
        vec3 wood = mix(vec3(.035,.13,.035), vec3(.13,.27,.06), noise(w.xz * .16) * .7 + leaf * .3);
        vec3 stone = mix(vec3(.16,.19,.19), vec3(.38,.39,.35), strata);
        vec3 c = mix(wood, stone, rock);
        vec3 noon = c * (vec3(.3,.42,.55) + vec3(1.75,1.55,1.2) * lit);
        vec3 night = c * (vec3(.09,.12,.3) + vec3(.1,.14,.34) * lit);
        float mist = smoothstep(7.5, .5, w.y + (noise(vec2(w.x * .09 + time * .02, w.z * .12)) - .5) * 5.) * smoothstep(58., 74., -w.z);
        noon = mix(noon, vec3(.5,.68,.74), far * .62);
        noon = mix(noon, vec3(.8,.87,.85), mist * .72);
        night = mix(night, vec3(.022,.03,.085), far * .7);
        night = mix(night, vec3(.05,.045,.1), mist * .7);
        vec3 dawn = mix(night * 1.5, noon * vec3(1.05,.68,.6), .5);
        vec3 col = mix(mix(night, dawn, smoothstep(.1, .5, day)), noon, smoothstep(.45, 1., day));
        gl_FragColor = vec4(col, 1.);
      }`,
  }))
  m.userData = { setDay: d => { day.value = d }, update: t => { time.value = t } }
  return m
}

/* Tô một màu cho cả khối */
function tint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color)
  g.deleteAttribute('uv')
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array(g.attributes.position.count).fill([c.r, c.g, c.b]).flat(), 3))
  return g
}
const box = (w, h, d, x, y, z, color) => tint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color)
const tube = (points, r, color, steps = 24) => tint(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), steps, r, 6), color)

const RED = '#8e2219', DARK = '#4a1712', GOLD = '#d9a544', STONE = '#b9ad98', STONE2 = '#978b78', RIDGE = '#d8c9a8'

/* Mái ngói bốn phía, võng ở giữa và hất cong ở bốn góc đao. half, deep là nửa rộng và nửa sâu của diềm mái */
function roof({ y, half, deep, rise, top, tiles, trim, crest }) {
  const at = (side, s, v) => {
    const lift = Math.abs(s) ** 5 * 1.0 * v ** 3, flare = 1 + lift * 0.05, h = y + rise * (1 - v) ** 1.55 + lift
    return side < 2 ? V(lerp(s * top, s * half * flare, v), h, (side ? -1 : 1) * deep * v * flare) : V((side === 2 ? 1 : -1) * lerp(top, half * flare, v), h, s * deep * v * flare)
  }
  const N = 36, M = 12
  for (let side = 0; side < 4; side++) {
    const pos = [], uv = [], index = [], wide = side < 2 ? half : deep
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) {
      const s = (i / N) * 2 - 1, v = j / M
      pos.push(...at(side, s, v))
      uv.push((s * lerp(side < 2 ? top : 0, wide, v)) / 0.3, (v * Math.hypot(deep, rise)) / 0.34)
      if (i < N && j < M) { const a = j * (N + 1) + i; index.push(a, a + N + 1, a + 1, a + 1, a + N + 1, a + N + 2) }
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(index)
    g.computeVertexNormals()
    /* Mặt mái luôn sáng từ phía trên */
    const n = g.attributes.normal
    if (n.getY(Math.floor(n.count / 2)) < 0) for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i))
    tiles.push(g)
    /* Diềm mái và hàng đầu ngói */
    trim.push(tube(Array.from({ length: 25 }, (_, i) => at(side, i / 12 - 1, 1).add(V(0, -0.06, 0))), 0.085, GOLD, 48))
    if (side === 0) for (let x = -half + 0.3; x < half - 0.2; x += 0.3) trim.push(tint(new THREE.SphereGeometry(0.075, 6, 5).translate(...at(0, x / half, 1).add(V(0, -0.02, 0.07))), RIDGE))
  }
  /* Bờ dải chạy xuống góc, đầu đao cuộn ngược lên */
  for (const sx of [1, -1]) for (const s of [1, -1]) {
    const line = Array.from({ length: 9 }, (_, i) => at(sx > 0 ? 2 : 3, s, i / 8).add(V(0, 0.08, 0))), e = line.at(-1)
    trim.push(tube([...line, V(e.x + sx * 0.35, e.y + 0.35, e.z + s * 0.12), V(e.x + sx * 0.42, e.y + 0.72, e.z + s * 0.14), V(e.x + sx * 0.18, e.y + 0.82, e.z + s * 0.08)], 0.1, RIDGE, 40))
  }
  if (!crest) return
  /* Bờ nóc với đôi rồng chầu mặt nguyệt */
  const r = y + rise
  trim.push(box(top * 2 + 0.3, 0.34, 0.3, 0, r + 0.12, 0, RIDGE), box(top * 2 + 0.5, 0.09, 0.38, 0, r + 0.32, 0, GOLD))
  trim.push(tint(new THREE.TorusGeometry(0.3, 0.06, 8, 24).translate(0, r + 0.75, 0), GOLD), tint(new THREE.SphereGeometry(0.2, 14, 10).translate(0, r + 0.75, 0), '#c8321e'))
  for (const a of [0.4, 0.95, 1.57, 2.19, 2.74]) trim.push(tint(new THREE.ConeGeometry(0.06, 0.26, 5).translate(0, 0.45, 0).rotateZ(a - 1.57).translate(0, r + 0.75, 0), GOLD))
  for (const s of [1, -1]) {
    trim.push(tube([V(s * top, r + 0.45), V(s * (top - 0.15), r + 1.05), V(s * (top - 0.6), r + 0.85), V(s * (top - 1), r + 0.5), V(s * (top - 1.4), r + 0.75), V(s * (top - 1.75), r + 0.5), V(s * 0.95, r + 0.6), V(s * 0.72, r + 0.95), V(s * 0.5, r + 0.88)], 0.085, GOLD, 60))
    for (let i = 0; i < 6; i++) trim.push(tint(new THREE.ConeGeometry(0.05, 0.2, 4).translate(s * (top - 0.35 - i * 0.24), r + 0.95 - (i % 3) * 0.08, 0), GOLD))
    trim.push(tint(new THREE.TorusGeometry(0.22, 0.07, 6, 16, 4.6).rotateZ(s > 0 ? -0.8 : 3.4).translate(s * (top + 0.12), r + 0.5, 0), RIDGE))
  }
}

/* Ngôi đình hai tầng mái: thềm đá, bậc tam cấp, hàng cột, cửa bức bàn, hoành phi và đèn lồng */
function createTemple() {
  const g = new THREE.Group(), solid = [], tiles = [], panes = [], lamps = []
  /* Thềm đá và lan can */
  solid.push(box(17.6, 0.8, 7.4, 0, 0.3, 0, STONE2), box(17.9, 0.12, 7.7, 0, 0.72, 0, STONE), box(15.8, 0.6, 6.2, 0, 1.0, 0, STONE2), box(16, 0.12, 6.4, 0, 1.34, 0, STONE))
  for (let i = 0; i < 26; i++) if (Math.abs(i - 12.5) > 3.4) solid.push(box(0.05, 0.62, 0.05, -8.6 + i * 0.688, 0.4, 3.72, '#857a68'))
  for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) {
      const x = s * (2.5 + i * 1.06)
      solid.push(box(0.17, 0.72, 0.17, x, 1.7, 3.02, STONE), tint(new THREE.SphereGeometry(0.12, 8, 6).translate(x, 2.13, 3.02), RIDGE))
    }
    solid.push(box(5.35, 0.09, 0.1, s * 5.15, 1.95, 3.02, STONE), box(5.35, 0.07, 0.08, s * 5.15, 1.68, 3.02, STONE))
    /* Thành bậc uốn cuộn và đôi trụ đèn đá */
    solid.push(tube([V(s * 2.2, 2.0, 3.1), V(s * 2.2, 1.6, 3.9), V(s * 2.2, 0.8, 4.9), V(s * 2.2, 0.55, 5.4), V(s * 2.2, 0.8, 5.65), V(s * 2.2, 0.95, 5.4)], 0.16, STONE, 30))
    solid.push(box(0.6, 0.3, 0.6, s * 3.4, 0.1, 5.5, STONE2), box(0.26, 1, 0.26, s * 3.4, 0.7, 5.5, STONE), box(0.62, 0.12, 0.62, s * 3.4, 1.22, 5.5, STONE), tint(new THREE.ConeGeometry(0.56, 0.4, 4).rotateY(Math.PI / 4).translate(s * 3.4, 1.9, 5.5), STONE2))
    lamps.push(new THREE.BoxGeometry(0.36, 0.42, 0.36).toNonIndexed().translate(s * 3.4, 1.5, 5.5))
  }
  for (let i = 0; i < 7; i++) solid.push(box(4.2, 0.2 * (7 - i), 0.36, 0, 0.1 * (7 - i) - 0.05, 3.3 + i * 0.32, i % 2 ? STONE : '#c6bba7'))

  /* Tầng dưới: hai hàng cột, xà ngang, cửa */
  const floor = 1.4, pane = (w, h, x, y, z, n) => {
    const p = new THREE.PlaneGeometry(w, h).translate(x, y, z), uv = p.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * n)
    panes.push(p)
  }
  solid.push(box(12.4, 2.4, 3.4, 0, floor + 1.2, -0.1, DARK))
  pane(12.2, 1.95, 0, floor + 1.02, 1.62, 14)
  for (let i = 0; i < 8; i++) {
    const x = -6.4 + (i * 12.8) / 7
    for (const [z, r] of [[2.45, 0.17], [1.66, 0.12]]) solid.push(tint(new THREE.CylinderGeometry(r * 0.88, r, 2.3, 10).translate(x, floor + 1.15, z), RED))
    solid.push(tint(new THREE.CylinderGeometry(0.24, 0.3, 0.18, 10).translate(x, floor + 0.09, 2.45), STONE), tint(new THREE.CylinderGeometry(0.19, 0.19, 0.08, 10).translate(x, floor + 1.92, 2.45), GOLD))
    solid.push(box(0.75, 0.16, 0.16, x, floor + 2.18, 2.45, GOLD), box(0.16, 0.16, 1.5, x, floor + 2.05, 2.7, RED))
    if (i < 7) {
      const c = x + 6.4 / 7
      solid.push(tube([V(x + 0.15, floor + 1.72, 2.45), V(c - 0.4, floor + 1.95, 2.45), V(c, floor + 1.99, 2.45), V(c + 0.4, floor + 1.95, 2.45), V(x + 12.8 / 7 - 0.15, floor + 1.72, 2.45)], 0.05, GOLD, 16))
      if (i !== 3) {
        lamps.push(new THREE.SphereGeometry(0.24, 12, 8).scale(1, 0.88, 1).toNonIndexed().translate(c, floor + 1.58, 2.75))
        solid.push(box(0.03, 0.34, 0.03, c, floor + 1.25, 2.75, GOLD), box(0.17, 0.05, 0.17, c, floor + 1.8, 2.75, GOLD))
      }
    }
  }
  solid.push(box(13.3, 0.24, 0.2, 0, floor + 2.02, 2.45, RED), box(13.3, 0.06, 0.24, 0, floor + 2.16, 2.46, GOLD))
  const trim = solid
  roof({ y: 3.5, half: 8.1, deep: 4.1, rise: 2.5, top: 3.6, tiles, trim })

  /* Tầng trên */
  solid.push(box(7.4, 1.8, 2.8, 0, 5.75, 0, DARK))
  pane(7.1, 1.05, 0, 5.85, 1.42, 9)
  for (let i = 0; i < 6; i++) solid.push(tint(new THREE.CylinderGeometry(0.11, 0.12, 1.5, 9).translate(-3.6 + i * 1.44, 5.85, 1.6), RED), box(0.5, 0.12, 0.12, -3.6 + i * 1.44, 6.5, 1.62, GOLD))
  solid.push(box(7.7, 0.08, 0.1, 0, 5.42, 1.72, GOLD), box(7.7, 0.16, 0.16, 0, 6.38, 1.62, RED))
  for (let i = 0; i < 26; i++) solid.push(box(0.045, 0.3, 0.045, -3.75 + i * 0.3, 5.26, 1.72, RED))
  roof({ y: 6.55, half: 5.5, deep: 3.1, rise: 2.3, top: 2.9, tiles, trim, crest: true })

  /* Ngói âm dương: từng hàng ống tròn, mỗi viên có mép tối */
  const tile = canvasTexture(64, 64, (c, w, h) => {
    const l = c.createLinearGradient(0, 0, w, 0)
    for (const [k, v] of [[0, '#5a2114'], [0.18, '#a84c2c'], [0.38, '#d9774a'], [0.6, '#a04527'], [0.75, '#5a2114'], [0.88, '#7a3019'], [1, '#5a2114']]) l.addColorStop(k, v)
    c.fillStyle = l
    c.fillRect(0, 0, w, h)
    const s = c.createLinearGradient(0, 0, 0, h)
    s.addColorStop(0, 'rgba(30,6,4,.6)')
    s.addColorStop(0.22, 'rgba(30,6,4,0)')
    s.addColorStop(0.9, 'rgba(255,200,150,.12)')
    c.fillStyle = s
    c.fillRect(0, 0, w, h)
  })
  tile.wrapS = tile.wrapT = THREE.RepeatWrapping
  /* Cửa bức bàn: ô kính giấy phía trên, ván gỗ chạm phía dưới */
  const door = canvasTexture(128, 256, (c, w, h) => {
    c.fillStyle = '#5a2413'
    c.fillRect(0, 0, w, h)
    const l = c.createLinearGradient(0, 0, 0, h * 0.7)
    l.addColorStop(0, '#ffc873')
    l.addColorStop(1, '#ff9a3c')
    c.fillStyle = l
    c.fillRect(10, 12, w - 20, h * 0.62)
    c.strokeStyle = '#4a1a0d'
    c.lineWidth = 4
    c.beginPath()
    for (let i = 1; i < 5; i++) { c.moveTo(10 + (i * (w - 20)) / 5, 12); c.lineTo(10 + (i * (w - 20)) / 5, 12 + h * 0.62) }
    for (let i = 1; i < 7; i++) { c.moveTo(10, 12 + (i * h * 0.62) / 7); c.lineTo(w - 10, 12 + (i * h * 0.62) / 7) }
    c.stroke()
    c.strokeStyle = '#a5552a'
    c.strokeRect(16, h * 0.72, w - 32, h * 0.22)
    c.beginPath()
    c.ellipse(w / 2, h * 0.83, 24, 14, 0, 0, 7)
    c.stroke()
    c.fillStyle = '#35110a'
    c.fillRect(0, 0, 5, h)
    c.fillRect(w - 5, 0, 5, h)
  })
  door.wrapS = THREE.RepeatWrapping
  const sign = canvasTexture(512, 144, (c, w, h) => {
    c.fillStyle = '#7c120f'
    c.fillRect(0, 0, w, h)
    c.strokeStyle = c.fillStyle = '#f4c45a'
    c.lineWidth = 10
    c.strokeRect(9, 9, w - 18, h - 18)
    c.font = '84px "UTM ThuPhap"'
    c.textAlign = 'center'
    c.fillText('Phúc Lộc Thọ', w / 2, 100, w - 70)
  })

  const wood = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, emissive: 0x3a1610 })
  const clay = new THREE.MeshStandardMaterial({ map: tile, roughness: 0.85, side: THREE.DoubleSide, emissive: 0x2a1020 })
  const glass = new THREE.MeshBasicMaterial({ map: door }), silk = new THREE.MeshBasicMaterial(), board = new THREE.MeshBasicMaterial({ map: sign })
  const plaque = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 0.7), board)
  plaque.position.set(0, floor + 1.72, 2.66)
  plaque.rotation.x = 0.12
  g.add(new THREE.Mesh(mergeGeometries(solid), wood), new THREE.Mesh(mergeGeometries(tiles), clay), new THREE.Mesh(mergeGeometries(panes), glass), new THREE.Mesh(mergeGeometries(lamps), silk), plaque)
  const hue = [glass, silk, board].map((m, i) => [m, new THREE.Color(...[[1.5, 1.2, 0.95], [2.1, 0.5, 0.16], [1, 0.9, 0.75]][i]), new THREE.Color(...[[0.5, 0.42, 0.36], [0.72, 0.07, 0.035], [0.9, 0.9, 0.9]][i])])
  g.userData.setDay = d => {
    for (const [m, night, noon] of hue) m.color.lerpColors(night, noon, smoothstep(d, 0.2, 0.8))
    wood.emissiveIntensity = clay.emissiveIntensity = 1 - smoothstep(d, 0.1, 0.7)
  }
  return g
}

/* Toàn bộ hậu cảnh: núi và ngôi đình */
export function createBackdrop() {
  const g = new THREE.Group(), mountains = createMountains(), temple = createTemple()
  temple.position.set(-11, height(-11, -30) - 0.1, -34)
  g.add(mountains, temple)
  g.userData.setDay = d => { for (const o of [mountains, temple]) o.userData.setDay(d) }
  g.userData.update = mountains.userData.update
  return g
}
