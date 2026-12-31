import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasTexture, seeded } from './scene.js'

const { smoothstep } = THREE.MathUtils
const RED = '#c4161c', GOLD = '#f0b437', DEEP = '#8f0d13'

/* Tô một màu cho khối và bỏ phần thừa để gộp được với khối khác */
export function paint(geo, color) {
  const g = geo.index ? geo.toNonIndexed() : geo, c = new THREE.Color(color), n = g.attributes.position.count
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  g.setAttribute('color', new THREE.Float32BufferAttribute(Array(n).fill([c.r, c.g, c.b]).flat(), 3))
  return g
}
const rod = (r, h, x, y, z, color, sides = 6) => paint(new THREE.CylinderGeometry(r, r, h, sides).translate(x, y, z), color)
const thread = len => rod(0.006, len, 0, -len / 2, 0, '#d9a441', 4)
const tassel = (y, len, color) => [
  paint(new THREE.SphereGeometry(0.028, 8, 6).translate(0, y, 0), GOLD),
  paint(new THREE.CylinderGeometry(0.014, 0.04, len, 8).translate(0, y - len / 2, 0), color),
]

/* Mọi món treo đều có gốc ở đầu dây, thân hướng xuống */
function lantern() {
  const pts = [[0.05, -0.15], [0.12, -0.12], [0.165, 0], [0.12, 0.12], [0.05, 0.15]].map(p => new THREE.Vector2(...p))
  const body = paint(new THREE.LatheGeometry(pts, 24), '#ffffff'), p = body.attributes.position, c = body.attributes.color
  const dark = new THREE.Color('#8f0c0c'), hot = new THREE.Color('#ff6a2c'), mix = new THREE.Color()
  for (let i = 0; i < p.count; i++) {
    /* Bụng đèn sáng hơn hai đầu, xen kẽ các nan sẫm */
    const rib = Math.floor(i / 6 + 0.01) % 2 ? 1 : 0.78
    mix.lerpColors(hot, dark, Math.min(1, Math.abs(p.getY(i)) / 0.16)).multiplyScalar(rib)
    c.setXYZ(i, mix.r, mix.g, mix.b)
  }
  return mergeGeometries([thread(0.14), body.translate(0, -0.31, 0), rod(0.06, 0.03, 0, -0.15, 0, GOLD, 10), rod(0.06, 0.03, 0, -0.47, 0, GOLD, 10), ...tassel(-0.5, 0.15, GOLD)])
}

function firecrackers() {
  const parts = [thread(0.8), paint(new THREE.SphereGeometry(0.045, 10, 8).translate(0, -0.12, 0), GOLD)]
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) {
    const tilt = g => g.rotateZ(s * 0.85).translate(s * 0.065, -0.2 - i * 0.068, (i % 2) * 0.03)
    parts.push(paint(tilt(new THREE.CylinderGeometry(0.026, 0.026, 0.13, 7)), i % 2 ? RED : '#e02a24'))
    parts.push(paint(tilt(new THREE.CylinderGeometry(0.028, 0.028, 0.022, 7).translate(0, -0.05, 0)), GOLD))
  }
  return mergeGeometries([...parts, ...tassel(-0.83, 0.12, RED)])
}

function coins() {
  const coin = new THREE.Shape().absarc(0, 0, 0.115, 0, Math.PI * 2), hole = new THREE.Path()
  hole.moveTo(-0.035, -0.035).lineTo(-0.035, 0.035).lineTo(0.035, 0.035).lineTo(0.035, -0.035).lineTo(-0.035, -0.035)
  coin.holes.push(hole)
  const parts = [thread(0.75)]
  for (const [y, turn] of [[-0.24, 0.25], [-0.5, -0.25]]) {
    parts.push(paint(new THREE.ExtrudeGeometry(coin, { depth: 0.02, bevelEnabled: false, curveSegments: 14 }).rotateY(turn).translate(0, y, 0), GOLD))
    parts.push(paint(new THREE.TorusGeometry(0.115, 0.012, 5, 22).rotateY(turn).translate(0, y, 0.01), '#d18f1f'))
  }
  parts.push(paint(new THREE.OctahedronGeometry(0.05).translate(0, -0.09, 0), RED))
  return mergeGeometries([...parts, ...tassel(-0.66, 0.2, RED)])
}

/* Quả cầu giấy xếp nếp: bán kính nhấp nhô theo múi */
function paperBall() {
  const g = new THREE.SphereGeometry(0.17, 32, 12), p = g.attributes.position, v = new THREE.Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i)
    const k = 1 - 0.13 * Math.abs(Math.sin(Math.atan2(v.z, v.x) * 8))
    p.setXYZ(i, v.x * k, v.y, v.z * k)
  }
  return mergeGeometries([thread(0.16), paint(g.translate(0, -0.31, 0), '#d81e28'), ...tassel(-0.49, 0.18, GOLD)])
}

/* Hạc giấy gấp từ các mảnh tam giác */
function crane() {
  const tri = (pts, color) => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flat(), 3))
    g.setAttribute('uv', new THREE.Float32BufferAttribute(new Array((pts.length) * 2).fill(0), 2))
    return paint(g, color)
  }
  const a = [-0.13, 0, 0], b = [0.13, 0, 0], low = [0, -0.1, 0], f = [0, 0.02, 0.05], k = [0, 0.02, -0.05]
  return mergeGeometries([
    thread(0.3),
    ...[
      tri([a, low, f, b, f, low], RED), tri([a, k, low, b, low, k], DEEP),
      tri([[-0.09, 0, 0.03], [0.09, 0, 0.03], [0.02, 0.13, 0.27]], '#ef3a34'), tri([[-0.09, 0, -0.03], [0.02, 0.13, -0.27], [0.09, 0, -0.03]], '#ef3a34'),
      tri([a, [-0.09, -0.04, 0], [-0.27, 0.17, 0]], RED), tri([[-0.27, 0.17, 0], [-0.24, 0.12, 0], [-0.35, 0.1, 0]], GOLD),
      tri([b, [0.09, -0.04, 0], [0.29, 0.16, 0]], RED),
    ].map(g => g.scale(1.15, 1.15, 1.15).rotateY(0.55).translate(0, -0.36, 0)),
    ...tassel(-0.5, 0.13, GOLD),
  ])
}

/* Thỏi vàng hình thuyền: hai đầu vểnh, giữa nổi u tròn */
function ingotShape(s) {
  const g = new THREE.SphereGeometry(1, 20, 10).scale(0.3, 0.09, 0.15), p = g.attributes.position
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + p.getX(i) ** 2 * 1.7)
  return [paint(g.scale(s, s, s), GOLD), paint(new THREE.SphereGeometry(0.105, 14, 8).scale(1.1, 0.8, 0.9).translate(0, 0.06, 0).scale(s, s, s), '#ffcf55')]
}
const hangingIngot = () => mergeGeometries([thread(0.26), ...ingotShape(0.62).map(g => g.translate(0, -0.33, 0)), ...tassel(-0.42, 0.18, RED)])

/* Bánh chưng: khối lá dong buộc lạt, dán giấy đỏ trên mặt */
export function chung(x, y, z, turn) {
  const parts = [paint(new THREE.BoxGeometry(0.52, 0.2, 0.52), '#3f7a33')]
  for (const o of [-0.1, 0.1]) {
    parts.push(paint(new THREE.BoxGeometry(0.022, 0.212, 0.532).translate(o, 0, 0), '#e6d59a'))
    parts.push(paint(new THREE.BoxGeometry(0.532, 0.212, 0.022).translate(0, 0, o), '#e6d59a'))
  }
  parts.push(paint(new THREE.BoxGeometry(0.17, 0.01, 0.17).rotateY(Math.PI / 4).translate(0, 0.108, 0), RED))
  parts.push(paint(new THREE.BoxGeometry(0.17, 0.17, 0.01).rotateZ(Math.PI / 4).translate(0, 0, 0.267), RED))
  return parts.map(g => g.rotateY(turn).translate(x, y, z))
}

/* Bánh tét: đòn tròn nằm ngang, buộc lạt theo khoanh */
export function tet(x, y, z, turn) {
  const parts = [paint(new THREE.CapsuleGeometry(0.105, 0.5, 4, 12), '#4b8a3a')]
  for (let i = -2; i <= 2; i++) parts.push(paint(new THREE.TorusGeometry(0.108, 0.01, 5, 16).rotateX(Math.PI / 2).translate(0, i * 0.115, 0), '#e6d59a'))
  return parts.map(g => g.rotateZ(Math.PI / 2).rotateY(turn).translate(x, y, z))
}

/* Mâm quà dưới gốc cây */
function groundGifts() {
  const top = (x, z) => 0.55 * Math.sqrt(1 - (x / 2.7) ** 2 - (z / 1.9) ** 2)
  const ingot = (x, z, turn, s, lift = 0) => ingotShape(s).map(g => g.rotateY(turn).translate(x, top(x, z) + 0.06 * s + lift, z))
  return mergeGeometries([
    ...chung(0.95, top(0.95, 0.95) + 0.09, 0.95, 0.3), ...chung(1.5, top(1.5, 0.75) + 0.1, 0.75, -0.25), ...chung(1.2, top(1.2, 0.85) + 0.31, 0.85, 0.05),
    ...tet(0.42, top(0.42, 1.3) + 0.09, 1.3, 0.25), ...tet(0.36, top(0.36, 1.08) + 0.09, 1.06, 0.25),
    ...ingot(-0.95, 1.2, 0.3, 0.85), ...ingot(-0.45, 1.3, -0.3, 0.75), ...ingot(-0.72, 1.22, 0.05, 0.75, 0.15),
  ])
}

/* Một tấm liễn đỏ, chữ viết dọc */
function scroll(text) {
  const w = 0.46, h = 1.6
  const map = canvasTexture(276, 960, (c, W, H) => {
    c.fillStyle = '#b8141b'
    c.fillRect(0, 0, W, H)
    c.strokeStyle = c.fillStyle = '#f4c55c'
    c.lineWidth = 7
    c.strokeRect(14, 14, W - 28, H - 28)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    const words = text.split(' ')
    words.forEach((word, i) => {
      c.font = '140px "UTM ThuPhap"'
      c.font = `${Math.min(140, (140 * (W - 56)) / c.measureText(word).width)}px "UTM ThuPhap"`
      c.fillText(word, W / 2, 40 + ((i + 0.5) * (H - 80)) / words.length)
    })
  })
  const g = new THREE.Group()
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(0, -h / 2 - 0.24, 0), new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.7, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.28 }))
  const bar = y => paint(new THREE.CylinderGeometry(0.024, 0.024, w + 0.12, 8).rotateZ(Math.PI / 2).translate(0, y, 0), GOLD)
  const cord = s => paint(new THREE.CylinderGeometry(0.006, 0.006, 0.33, 4).rotateZ(s * 0.75).translate(s * 0.112, -0.12, 0), '#d9a441')
  g.add(cloth, new THREE.Mesh(mergeGeometries([bar(-0.24), bar(-0.24 - h), cord(1), cord(-1)]), shiny()))
  return g
}

let common
const shiny = () => (common ??= new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.45, metalness: 0.1, emissive: 0x3a1408, emissiveIntensity: 0.5 }))

/* Dây đèn nháy quấn quanh cành, đi theo cành khi cây đổi dáng */
function createLeds(limbs, n) {
  const R = seeded(21), a = [], b = [], seed = [], up = new THREE.Vector3(0, 1, 0)
  const total = limbs.a.reduce((s, l) => s + l.curve.getLength(), 0)
  limbs.a.forEach((l, i) => {
    const count = Math.max(3, Math.round((n * l.curve.getLength()) / total))
    for (let k = 0; k < count; k++) {
      const t = (k + 0.5) / count, turn = k * 1.9 + i
      for (const [side, list] of [[limbs.a[i], a], [limbs.b[i], b]]) {
        const p = side.curve.getPoint(t), d = side.curve.getTangent(t), u = d.clone().cross(up).normalize(), v = u.clone().cross(d)
        const r = side.rad * (1 - 0.42 * t) + 0.05
        p.addScaledVector(u, Math.cos(turn) * r).addScaledVector(v, Math.sin(turn) * r)
        list.push(p.x, p.y, p.z)
      }
      seed.push(R())
    }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(a, 3))
  g.setAttribute('other', new THREE.Float32BufferAttribute(b, 3))
  g.setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1))
  const uniforms = { time: { value: 0 }, shape: { value: 0 }, power: { value: 1 }, scale: { value: 800 } }
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 other; attribute float seed; uniform float time, shape, power, scale; varying vec3 c;
      void main(){
        float blink = .45 + .55 * smoothstep(-.3, .6, sin(time * (1.1 + seed) + seed * 40.));
        c = mix(vec3(1., .62, .2), vec3(1., .85, .55), step(.6, seed)) * blink * power;
        vec4 m = modelViewMatrix * vec4(mix(position, other, shape), 1.);
        gl_PointSize = scale * .15 / -m.z;
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `varying vec3 c;
      void main(){ float r = length(gl_PointCoord - .5) * 2.; float a = smoothstep(.34, .2, r) * 2.2 + pow(max(0., 1. - r), 2.) * .7; gl_FragColor = vec4(c * a, 1.); }`,
  }))
  m.frustumCulled = false
  m.userData.uniforms = uniforms
  return m
}

/* Chỗ treo đôi liễn hai bên thân: điểm trên cành lớn gần vị trí mong muốn nhất ở cả hai dáng cây */
export function scrollAnchors(limbs) {
  return [-1.25, 1.25].map(x => {
    let best = null, miss = Infinity
    limbs.a.forEach((l, k) => {
      for (let t = 0; t <= 1; t += 0.05) {
        const a = l.curve.getPoint(t), b = limbs.b[k].curve.getPoint(t)
        const off = p => Math.abs(p.x - x) * 3 + Math.abs(p.y - 2.75) + Math.abs(p.z - 0.5) * 0.5
        if (off(a) + off(b) < miss) { miss = off(a) + off(b); best = { a, b } }
      }
    })
    return best
  })
}

/* Trang trí cây: spots là chỗ treo bao lì xì cần chừa ra. tree nhận đồ treo, isle nhận đồ đặt đất */
export function createDecor({ tree, isle, hooks, limbs }, spots, anchors) {
  const lit = new THREE.MeshBasicMaterial({ vertexColors: true })
  const kinds = {
    lantern: [lantern(), lit, 0.68], phao: [firecrackers(), shiny(), 0.98], coins: [coins(), shiny(), 0.88],
    ball: [paperBall(), shiny(), 0.7], crane: [crane(), shiny(), 0.66], ingot: [hangingIngot(), shiny(), 0.64],
  }
  const night = ['lantern', 'phao', 'coins'], noon = ['ball', 'crane', 'ingot']

  /* Hai món không được đè lên nhau khi nhìn từ phía trước */
  const apart = (p, w, h, q, qw, qh) => Math.abs(p.x - q.x) > w + qw || p.y - h > q.y || q.y - qh > p.y
  const taken = spots.map(s => ({ s, w: 0.31, h: 1.12 })), items = []
  for (const s of anchors) taken.push({ s, w: 0.26, h: 2 })
  for (const s of [...hooks].sort((p, q) => q.a.z + q.b.z - p.a.z - p.b.z)) {
    if (items.length >= 30) break
    if (Math.min(s.a.z, s.b.z) < -1.4 || Math.min(s.a.y, s.b.y) < 3.1) continue
    const i = (items.length / 2) % 3, pair = [night[i], noon[i]], h = Math.max(kinds[pair[0]][2], kinds[pair[1]][2])
    if (!taken.every(t => apart(s.a, 0.15, h, t.s.a, t.w, t.h) && apart(s.b, 0.15, h, t.s.b, t.w, t.h))) continue
    taken.push({ s, w: 0.17, h })
    pair.forEach((kind, day) => {
      const [geo, mat] = kinds[kind], m = new THREE.Mesh(geo, mat)
      m.rotation.y = Math.sin(items.length * 2.1) * 0.5
      items.push({ m, s, day, p: items.length * 0.8 })
      tree.add(m)
    })
  }

  const scrolls = ['An Khang Thịnh Vượng', 'Vạn Sự Như Ý'].map((text, i) => {
    const m = scroll(text), cord = new THREE.Mesh(rod(0.007, 1, 0, 0.5, 0, '#d9a441', 4), shiny())
    m.add(cord)
    tree.add(m)
    return { m, cord, s: anchors[i], p: i * 2 }
  })

  const leds = createLeds(limbs, 330)
  tree.add(leds)

  const gifts = new THREE.Mesh(groundGifts(), shiny())
  const lampLit = new THREE.Color(1.5, 1.3, 1.1), lampOff = new THREE.Color(0.85, 0.8, 0.8)
  const floorLamp = new THREE.Mesh(kinds.lantern[0], lit)
  floorLamp.scale.setScalar(1.7)
  floorLamp.position.set(-1.6, 1.25, 0.85)
  const pole = new THREE.Mesh(mergeGeometries([rod(0.022, 1.2, -1.85, 0.8, 0.8, '#5a3a22'), paint(new THREE.CylinderGeometry(0.018, 0.018, 0.34, 6).rotateZ(-1.35).translate(-1.7, 1.31, 0.82), '#5a3a22')]), shiny())
  isle.add(gifts, floorLamp, pole)

  return {
    leds,
    setDay(d) {
      const k = smoothstep(d, 0.2, 0.8), swap = smoothstep(d, 0.42, 0.58)
      for (const { m, s, day } of items) {
        const size = day ? swap : 1 - swap
        m.position.lerpVectors(s.a, s.b, k)
        m.visible = size > 0.01
        m.scale.setScalar(Math.max(size, 0.01))
      }
      /* Hạ hai tấm liễn xuống cùng một độ cao, phần chênh lệch là dây treo */
      for (const { m, s } of scrolls) m.position.lerpVectors(s.a, s.b, k)
      const level = Math.min(...scrolls.map(x => x.m.position.y))
      for (const { m, cord } of scrolls) {
        cord.scale.y = Math.max(0.001, m.position.y - level)
        m.position.y = level
      }
      lit.color.lerpColors(lampLit, lampOff, d)
      leds.userData.uniforms.shape.value = k
      leds.userData.uniforms.power.value = 1 - d * 0.72
    },
    update(t, wild) {
      for (const { m, p } of items) if (m.visible) m.rotation.z = Math.sin(t * 1.3 + p) * (0.05 + wild * 0.16)
      for (const { m, p } of scrolls) m.rotation.z = Math.sin(t * 0.8 + p) * (0.012 + wild * 0.05)
      leds.userData.uniforms.time.value = t
    },
  }
}
