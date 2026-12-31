import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const rand = (a, b) => a + Math.random() * (b - a)

/* Bộ sinh số có hạt giống, để cây đào luôn mọc cùng một dáng */
export function seeded(s) {
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return t
}

/* Bầu trời theo thời điểm day: 0 là đêm có trăng, 0.5 là bình minh, 1 là ban ngày.
   Mặt trăng và mặt trời đi chung một đường từ low (khuất sau núi) lên high */
export function createSky(calm) {
  const g = new THREE.Group()
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: { day: { value: 0 }, time: { value: 0 }, rise: { value: calm ? 1 : 0 }, size: { value: 0.045 }, low: { value: new THREE.Vector3(0.3, 0, -1) }, high: { value: new THREE.Vector3(0.3, 0.2, -1) } },
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec3 p; uniform float day, time, rise, size; uniform vec3 low, high;
      float hash(vec2 q){ return fract(sin(dot(q, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 q){
        vec2 i = floor(q), f = fract(q); f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.), f.x), f.y);
      }
      float cloud(vec2 q){ return noise(q) * .5 + noise(q * 2.1) * .27 + noise(q * 4.3) * .15 + noise(q * 8.7) * .08; }
      /* Tọa độ trên mặt phẳng nhìn của thiên thể tại s, bán kính đĩa bằng 1 */
      vec2 face(vec3 n, vec3 s){
        vec3 r = normalize(cross(s, vec3(0., 1., 0.)));
        return dot(n, s) < 0. ? vec2(99.) : vec2(dot(n, r), dot(n, cross(r, s))) / size;
      }
      void main(){
        vec3 n = normalize(p);
        float h = max(n.y, 0.);
        vec3 night = mix(vec3(.085,.06,.16), vec3(.018,.035,.12), smoothstep(0., .22, h));
        night = mix(night, vec3(.004,.009,.04), smoothstep(.15, .7, h)) + vec3(.16,.05,.05) * exp(-h * 16.);
        vec3 dawn = mix(vec3(.95,.42,.2), vec3(.42,.2,.36), smoothstep(0., .2, h));
        dawn = mix(dawn, vec3(.07,.1,.3), smoothstep(.12, .55, h));
        vec3 noon = mix(vec3(.86,.86,.74), vec3(.36,.66,.86), smoothstep(0., .26, h));
        noon = mix(noon, vec3(.12,.38,.72), smoothstep(.2, .8, h));
        vec3 c = mix(mix(night, dawn, smoothstep(0., .5, day)), noon, smoothstep(.45, 1., day));
        /* Trăng lặn trước nửa đầu, mặt trời mọc ở nửa sau */
        float up = smoothstep(.5, 0., day) * rise, dawnUp = smoothstep(.42, .95, day) * rise;
        vec2 m = face(n, normalize(mix(low, high, up))), q = face(n, normalize(mix(low, high, dawnUp)));
        float r = length(m), dark = smoothstep(.55, .2, day);
        c += (vec3(.3,.26,.2) * exp(-r * .7) + vec3(.09,.1,.16) * exp(-r * .18)) * dark * (.35 + .65 * up);
        c = mix(c, vec3(1.,.9,.62), smoothstep(1.015, .985, r) * dark);
        /* Mặt trời đỏ cam khi sát núi, vàng dần khi lên cao; tia sáng xoay chậm */
        r = length(q);
        float lit = smoothstep(.36, .55, day), a = atan(q.y, q.x);
        vec3 glow = mix(vec3(1.,.36,.12), vec3(1.,.66,.16), dawnUp);
        float rays = pow(.5 + .5 * sin(a * 12. + time * .12), 3.) * .6 + pow(.5 + .5 * sin(a * 7. - time * .08 + 1.), 4.) * .5;
        c += glow * (exp(-max(r - 1., 0.) * 1.1) * .3 + exp(-r * .2) * .22 + rays * exp(-r * .42) * .3 * smoothstep(1., 1.5, r)) * lit;
        vec3 disc = mix(vec3(1.5,.5,.14), vec3(1.02,.66,.07), dawnUp);
        c = mix(c, disc, smoothstep(1.02, .97, r) * lit);
        float k = smoothstep(.5, .78, cloud(vec2(n.x / (h + .22) * 1.5 + time * .008, 2.2 / (h + .22))));
        c = mix(c, mix(vec3(1.,.6,.42), vec3(.97), smoothstep(.5, 1., day)), k * .75 * smoothstep(.25, .8, day) * smoothstep(.02, .12, h) * (1. - .6 * smoothstep(1.3, .9, r) * lit));
        gl_FragColor = vec4(c, 1.);
      }`,
  })
  g.add(new THREE.Mesh(new THREE.SphereGeometry(120, 32, 24), mat))
  const pos = []
  for (let i = 0; i < 900; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(110)
    v.y = Math.abs(v.y) + 6
    pos.push(...v)
  }
  const dots = new THREE.BufferGeometry()
  dots.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  const stars = new THREE.Points(dots, new THREE.PointsMaterial({ color: 0xbfcaff, size: 1.6, sizeAttenuation: false, transparent: true }))
  g.add(stars)
  const { low, high, size, rise, time } = mat.uniforms, star = new THREE.Vector3(), way = new THREE.Vector3()
  /* Đặt đường mọc theo hai điểm trên vòm trời; sao nằm trên đường đó thì giấu xuống dưới đất để không đè lên trăng */
  g.userData.aim = (from, to, radius) => {
    low.value.copy(from).normalize()
    high.value.copy(to).normalize()
    size.value = radius
    for (let i = 0; i < pos.length; i += 3) {
      star.fromArray(pos, i).normalize()
      let near = false
      for (let k = 0; k <= 8; k++) near ||= way.lerpVectors(low.value, high.value, k / 8).normalize().distanceTo(star) < radius * 1.15
      dots.attributes.position.setY(i / 3, near ? -90 : pos[i + 1])
    }
    dots.attributes.position.needsUpdate = true
  }
  g.userData.update = t => {
    time.value = t
    if (!calm) rise.value = THREE.MathUtils.smootherstep(t, 0.4, 6)
  }
  g.userData.setDay = d => {
    mat.uniforms.day.value = d
    stars.material.opacity = 0.6 * Math.max(0, 1 - d * 2.5)
    stars.visible = d < 0.4
  }
  return g
}

/* Lưới nhỏ có màu theo đỉnh: points là [x, y, z, màu], faces là chỉ số tam giác */
function patch(points, faces) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(p => p.slice(0, 3)), 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(points.flatMap(p => p[3].toArray()), 3))
  g.setIndex(faces)
  return g
}
/* Một phiến cong mọc theo +y: rows là các dòng [dài, nửa rộng, độ nhô, màu gân giữa, màu mép], dip là độ lõm đầu cánh */
function blade(rows, curl, dip = 0) {
  const points = [], faces = []
  rows.forEach(([y, w, z, mid, side], i) => {
    const tip = i === rows.length - 1 ? dip : 0
    points.push([-w, y, z + w * curl, side], [0, y - tip, z, mid], [w, y, z + w * curl, side])
    if (i) for (const k of [0, 1]) { const a = i * 3 - 3 + k; faces.push(a, a + 1, a + 3, a + 1, a + 4, a + 3) }
  })
  return patch(points, faces)
}

/* Bông hoa: các lớp cánh khum, mỗi cánh lệch nhau một chút, và chùm nhị ở giữa.
   layers: [số cánh, dài, nửa rộng, độ khum] */
function flowerGeometry({ inner, outer, vein, anther, layers, stamens }) {
  const R = seeded(3), r = (a, b) => a + R() * (b - a), C = c => new THREE.Color(c)
  const [deep, pale, rib, tip] = [inner, outer, vein, anther].map(C), parts = []
  layers.forEach(([n, len, wide, cup], k) => {
    for (let i = 0; i < n; i++) {
      const l = len * r(0.92, 1.08), z = t => 0.04 * k + cup * t * t
      const rows = [[0, 0.07, z(0), deep, deep], [0.45 * l, 0.8 * wide, z(0.45), deep.clone().lerp(rib, 0.55), deep.clone().lerp(pale, 0.6)], [0.82 * l, wide, z(0.82), rib.clone().lerp(pale, 0.6), pale], [l, 0.5 * wide, z(1) - 0.05, pale, pale]]
      parts.push(blade(k ? [rows[0], rows[1], rows[3]] : rows, 0.28, 0.07).rotateY(r(-0.14, 0.14)).rotateZ(((i + k * 0.5) / n) * Math.PI * 2 + r(-0.09, 0.09)))
    }
  })
  /* Mỗi nhị là một tam giác loe về phía đầu phấn */
  for (let i = 0; i < stamens; i++) {
    const a = (i / stamens) * Math.PI * 2 + r(-0.2, 0.2), out = r(0.12, 0.3), [x, y, z] = [Math.cos(a) * out, Math.sin(a) * out, r(0.24, 0.36)]
    parts.push(patch([[0, 0, 0.03, deep], [x - Math.sin(a) * 0.045, y + Math.cos(a) * 0.045, z, tip], [x + Math.sin(a) * 0.045, y - Math.cos(a) * 0.045, z, tip]], [0, 1, 2]))
  }
  const g = mergeGeometries(parts)
  g.computeVertexNormals()
  return g
}
/* Nụ hoa có đài sẫm ở gốc; phần cánh để trắng, nhuộm bằng màu vật liệu */
function budGeometry() {
  const g = new THREE.SphereGeometry(0.5, 7, 6).scale(0.78, 1.15, 0.78).translate(0, 0.5, 0), p = g.attributes.position, c = new THREE.Color(), col = []
  for (let i = 0; i < p.count; i++) col.push(...c.set('#4a3a2a').lerp(new THREE.Color(1, 1, 1), THREE.MathUtils.smoothstep(p.getY(i), 0.15, 0.45)).toArray())
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.deleteAttribute('uv')
  return g
}
/* Lá thuôn nhọn, cong nhẹ, gân sáng, đầu lá non ánh đồng */
function leafGeometry() {
  const [dark, mid, rib, bronze] = ['#3f7a1e', '#69a532', '#a8cf5c', '#b9803a'].map(c => new THREE.Color(c))
  const g = blade([[0, 0.03, 0, rib, dark], [0.28, 0.17, 0.05, rib, dark], [0.62, 0.19, 0.03, rib, mid], [0.86, 0.1, -0.05, mid, mid.clone().lerp(bronze, 0.5)], [1.05, 0.005, -0.13, bronze, bronze]], 0.45)
  g.computeVertexNormals()
  return g
}
/* Vỏ cây: các đường nứt chạy dọc thân, lặp lại liền mạch */
function barkTexture() {
  const R = seeded(21), r = (a, b) => a + R() * (b - a)
  const t = canvasTexture(512, 512, (c, w, h) => {
    c.fillStyle = '#c3b5a6'
    c.fillRect(0, 0, w, h)
    c.lineCap = 'round'
    for (let i = 0; i < 620; i++) {
      const x = r(0, w), y = r(0, h), len = r(30, 150), bend = r(-14, 14), light = R() < 0.4
      c.strokeStyle = light ? `rgba(238,226,208,${r(0.12, 0.4)})` : `rgba(48,32,26,${r(0.12, 0.5)})`
      c.lineWidth = light ? r(2, 7) : r(1, 4.5)
      for (const dx of [-w, 0]) for (const dy of [-h, 0, h]) {
        c.beginPath()
        c.moveTo(x + dx, y + dy)
        c.quadraticCurveTo(x + dx + len / 2, y + dy + bend, x + dx + len, y + dy + r(-3, 3))
        c.stroke()
      }
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  return t
}

/* Dáng cây: cả hai xòe ngang, mai tán rộng và thấp hơn đào */
const DAO = { out: 1.5, spread: 0.95, lift: 0, rad: 1 }
const MAI = { out: 1.7, spread: 1.05, lift: 0, rad: 0.87 }

/* Mọc bộ cành theo một dáng. Mọi dáng dùng chung hạt giống nên có cùng số đỉnh và biến hình qua lại được */
function growBranches(style) {
  const R = seeded(11), r = (a, b) => a + R() * (b - a)
  const R2 = seeded(29), q = (a, b) => a + R2() * (b - a)
  const tubes = [], twigs = [], hooks = [], limbs = [], sprigs = []
  /* Ống gỗ: phình ở chỗ nối với cành mẹ, thon dần và bo tròn đầu cành; gốc cây xòe thành rễ */
  const tube = (curve, len, rad, depth) => {
    const [seg, sides] = [[44, 26], [26, 14], [12, 8], [8, 6], [7, 5], [3, 3]][depth], thin = [0.42, 0.42, 0.45, 0.5, 0.72, 0.6][depth]
    const g = new THREE.TubeGeometry(curve, seg, 1, sides), { position: p, uv, normal } = g.attributes, v = new THREE.Vector3(), e = new THREE.Vector3(), row = sides + 1
    for (let i = 0; i <= seg; i++) {
      const t = i / seg, c = curve.getPointAt(t), far = t * len
      const neck = depth ? 0.55 * Math.exp(-((far / (rad * 2.4)) ** 2)) : 0, cap = Math.sqrt(1 - THREE.MathUtils.clamp((t - 0.94) / 0.062, 0, 1) ** 2)
      for (let j = 0; j <= sides; j++) {
        const n = i * row + j, a = (j / sides) * Math.PI * 2
        /* Thân và cành lớn có múi xoắn nhẹ và bướu */
        const knots = depth > 1 ? 0 : 0.075 * Math.sin(a * 3 + far * 1.9) + 0.045 * Math.sin(a * 5 - far * 3.1 + 1) + 0.05 * Math.sin(far * 5.3 + a)
        const roots = depth ? 0 : Math.exp(-far / 0.34) * (0.75 + 0.6 * Math.cos(a * 5 + 0.6) + 0.25 * Math.cos(a * 2))
        v.fromBufferAttribute(p, n).sub(c).multiplyScalar(rad * (1 - thin * t) * (1 + neck + knots + roots) * cap).add(c)
        p.setXYZ(n, v.x, v.y, v.z)
        uv.setXY(n, far * 0.55, (j / sides) * Math.max(1, Math.round(rad * 7)))
      }
    }
    g.computeVertexNormals()
    /* Nối mượt đường may dọc ống */
    for (let i = 0; i <= seg; i++) {
      const a = i * row, b = a + sides
      v.fromBufferAttribute(normal, a).add(e.fromBufferAttribute(normal, b)).normalize()
      normal.setXYZ(a, v.x, v.y, v.z)
      normal.setXYZ(b, v.x, v.y, v.z)
    }
    tubes.push(g)
  }
  const grow = (from, dir, len, rad, depth) => {
    const pts = [from.clone()], d = dir.clone()
    for (let i = 0; i < 4; i++) {
      d.add(new THREE.Vector3(r(-0.3, 0.3), r(-0.12, 0.24), r(-0.3, 0.3))).normalize()
      pts.push(pts[i].clone().addScaledVector(d, len / 4))
    }
    const curve = new THREE.CatmullRomCurve3(pts)
    tube(curve, len, rad, depth)
    if (depth < 4) limbs.push({ curve, rad })
    if (depth >= 2) {
      twigs.push(curve)
      hooks.push(curve.getPoint(0.3), curve.getPoint(0.6), curve.getPoint(0.95))
    }
    /* Nhánh tơ ở đầu cành, chỗ hoa và nụ đậu nhiều nhất */
    if (depth > 2) for (let i = 0; i < 3; i++) {
      const at = curve.getPoint(q(0.35, 1)), side = d.clone().multiplyScalar(0.7).add(new THREE.Vector3(q(-0.9, 0.9), q(-0.1, 0.8), q(-0.9, 0.9))).normalize(), l = q(0.2, 0.42)
      const end = at.clone().addScaledVector(side, l), sprig = new THREE.QuadraticBezierCurve3(at, at.clone().addScaledVector(side, l * 0.5).add(new THREE.Vector3(q(-0.05, 0.05), -0.05, q(-0.05, 0.05))), end)
      tube(sprig, l, 0.013, 5)
      sprigs.push(sprig)
    }
    if (depth === 4) return
    const n = depth === 0 ? 5 : 3, turn = r(0, 6.28)
    for (let i = 0; i < n; i++) {
      const a = turn + (i / n) * Math.PI * 2 + r(-0.3, 0.3), out = depth === 0 ? style.out : style.spread
      const nd = d.clone().multiplyScalar(0.62).add(new THREE.Vector3(Math.cos(a) * out, r(0.15, 0.6) + style.lift, Math.sin(a) * out * 0.8)).normalize()
      grow(curve.getPoint(depth === 0 ? r(0.72, 1) : r(0.5, 1)), nd, len * (depth === 0 ? r(0.95, 1.15) : r(0.7, 0.86)), rad * 0.56, depth + 1)
    }
  }
  grow(new THREE.Vector3(0, 0.45, 0), new THREE.Vector3(0.12, 1, 0), 2, 0.34 * style.rad, 0)
  return { wood: mergeGeometries(tubes), twigs: [...twigs, ...sprigs], hooks, limbs }
}

/* Cây trên gò đất: ban đêm là đào, ban ngày là mai. hooks là các điểm treo, mỗi điểm có vị trí trên cả hai dáng */
export function createTree(calm) {
  const dao = growBranches(DAO), mai = growBranches(MAI)
  const R = seeded(5), r = (a, b) => a + R() * (b - a)
  const tree = new THREE.Group()

  const wood = dao.wood
  wood.morphAttributes.position = [mai.wood.attributes.position]
  wood.morphAttributes.normal = [mai.wood.attributes.normal]
  /* Gió nhẹ: cành, hoa và lá cùng đu theo một nhịp, càng lên cao càng nhiều; riêng hoa lá rung thêm */
  const wind = { time: { value: 0 }, gust: { value: 0 } }
  const windy = m => {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, wind)
      s.vertexShader = `uniform float time, gust;
        vec3 sway(vec3 p){ return vec3(sin(time * 1.1 + p.x * .5 + p.y * .4), .4 * sin(time * 1.6 + p.x), .6 * cos(time * .9 + p.z)) * (.022 + .05 * gust) * smoothstep(1.5, 6., p.y); }
        ` + s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = vec4(transformed, 1.);
        #ifdef USE_INSTANCING
          vec3 root = instanceMatrix[3].xyz;
          float beat = time * 2.3 + dot(root, vec3(7., 11., 5.));
          mvPosition.xyz += vec3(sin(beat), 0., cos(beat * .8)) * mvPosition.y * (.07 + .2 * gust);
          mvPosition = instanceMatrix * mvPosition;
          mvPosition.xyz += sway(root);
        #else
          mvPosition.xyz += sway(transformed);
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`)
    }
    return m
  }
  tree.userData.update = (t, gust) => { wind.time.value = calm ? 0 : t; wind.gust.value = calm ? 0 : gust }

  const rough = barkTexture()
  const bark = windy(new THREE.MeshStandardMaterial({ color: 0x4a2c24, roughness: 0.95, map: rough, bumpMap: rough, bumpScale: 2.5 }))
  const trunk = new THREE.Mesh(wood, bark)
  trunk.frustumCulled = false
  tree.add(trunk)

  const COUNT = 2600, BUDS = 800, LEAVES = 1300
  const instanced = (geo, emissive, n) => {
    const m = new THREE.InstancedMesh(geo, windy(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.75, emissive, emissiveIntensity: 0.12 })), n)
    m.frustumCulled = false
    tree.add(m)
    return m
  }
  /* Đào cánh kép, mai năm cánh tròn */
  const pink = instanced(flowerGeometry({ inner: '#d8285f', outer: '#ffb9cc', vein: '#f0638f', anther: '#ffd76a', layers: [[5, 1, 0.44, 0.3], [5, 0.66, 0.32, 0.5]], stamens: 9 }), 0xff5c86, COUNT)
  const gold = instanced(flowerGeometry({ inner: '#f2a200', outer: '#ffdc3a', vein: '#ffc411', anther: '#c4521a', layers: [[5, 1, 0.5, 0.22]], stamens: 14 }), 0xffb000, COUNT)
  const bud = instanced(budGeometry(), 0x000000, BUDS), leaf = instanced(leafGeometry(), 0x4f8a1c, LEAVES)

  /* Một chỗ đậu trên cành: at là vị trí trên hai dáng cây, out là hướng mọc ra khỏi cành */
  const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1)
  const perch = (from = 0.15) => {
    const i = (R() * dao.twigs.length) | 0, t = r(from, 1)
    return { a: dao.twigs[i].getPoint(t), b: mai.twigs[i].getPoint(t) }
  }
  const sit = ({ a, b }, gap) => {
    const out = new THREE.Vector3(r(-1, 1), r(-0.7, 1), r(-1, 1)).normalize()
    return { a: a.clone().addScaledVector(out, gap), b: b.clone().addScaledVector(out, gap), out }
  }
  const spin = () => new THREE.Quaternion().setFromAxisAngle(FRONT, r(0, 6.28))
  const tint = new THREE.Color(), core = new THREE.Vector3(0, 4.6, 0)
  let nest
  const flowers = Array.from({ length: COUNT }, (_, i) => {
    /* Hoa mọc thành chùm bốn bông, xòe ra khỏi cành và hơi ngả về phía người xem */
    if (i % 4 === 0) nest = perch()
    const f = { ...sit(nest, r(0.03, 0.1)), s: r(0.075, 0.165), ring: r(1.6, 4.4), h: r(0.8, 7.4) }
    f.q = new THREE.Quaternion().setFromUnitVectors(FRONT, f.out.clone().add(new THREE.Vector3(0, 0.25, 0.85)).normalize()).multiply(spin())
    f.wait = THREE.MathUtils.clamp(1 - (f.a.y - 2.5) / 5 + r(-0.15, 0.15), 0, 1)
    f.turn = Math.atan2(f.a.z, f.a.x)
    /* Hoa trong lòng tán sẫm hơn hoa ngoài rìa, sắc đậm nhạt xen nhau */
    const k = THREE.MathUtils.mapLinear(Math.min(4, f.a.distanceTo(core)), 0, 4, 0.66, 1.04) * r(0.9, 1.08), fade = r(0.78, 1.12)
    pink.setColorAt(i, tint.setRGB(k, k * fade, k * fade))
    gold.setColorAt(i, tint.setRGB(k, k * r(0.88, 1.04), k * fade))
    return f
  })
  const upright = (f, lift) => new THREE.Quaternion().setFromUnitVectors(UP, f.out.clone().add(lift).normalize())
  const buds = Array.from({ length: BUDS }, () => { const f = sit(perch(0.5), 0.012); return { ...f, q: upright(f, new THREE.Vector3(0, 0.7, 0)), s: r(0.035, 0.075) } })
  const leaves = Array.from({ length: LEAVES }, (_, i) => {
    const f = sit(perch(0.3), 0.01)
    leaf.setColorAt(i, tint.setRGB(r(0.8, 1.25), r(0.8, 1.1), r(0.7, 1)))
    /* Một phần ba số lá là lá non, có cả trên cây đào */
    return { ...f, q: upright(f, new THREE.Vector3(0, 0.35, 0.2)).multiply(new THREE.Quaternion().setFromAxisAngle(UP, r(0, 6.28))), s: r(0.13, 0.27), wait: R(), young: i % 3 ? 0 : 0.6 }
  })

  const { smoothstep, clamp } = THREE.MathUtils
  const o = new THREE.Object3D(), swirl = new THREE.Vector3()
  const barkNight = new THREE.Color(0x7d4d3e), barkDay = new THREE.Color(0xa98a70), budNight = new THREE.Color(0xe0386c), budDay = new THREE.Color(0xe8b81c)

  /* Đặt cây ở thời điểm d: 0 là đào, 1 là mai, ở giữa là hoa đang cuốn theo gió */
  tree.userData.setDay = d => {
    trunk.morphTargetInfluences[0] = smoothstep(d, 0.2, 0.8)
    bark.color.lerpColors(barkNight, barkDay, d)
    flowers.forEach((f, i) => {
      const u = clamp(d * 1.35 - f.wait * 0.35, 0, 1)
      const fly = calm ? 0 : smoothstep(u, 0, 0.35) * (1 - smoothstep(u, 0.65, 1))
      const m = smoothstep(u, 0.4, 0.6), a = f.turn + u * Math.PI * 3
      swirl.set(Math.cos(a) * f.ring, f.h + Math.sin(a * 2) * 0.25, Math.sin(a) * f.ring)
      o.position.lerpVectors(f.a, f.b, smoothstep(u, 0, 1)).lerp(swirl, fly)
      o.quaternion.copy(f.q)
      o.rotateX(fly * u * 9)
      o.rotateY(fly * u * 7)
      o.scale.setScalar(f.s * (1 - m))
      o.updateMatrix()
      pink.setMatrixAt(i, o.matrix)
      o.scale.setScalar(f.s * 1.08 * m)
      o.updateMatrix()
      gold.setMatrixAt(i, o.matrix)
    })
    leaves.forEach((f, i) => {
      o.position.lerpVectors(f.a, f.b, smoothstep(d, 0.2, 0.8))
      o.quaternion.copy(f.q)
      o.scale.setScalar(f.s * Math.max(f.young, smoothstep(d, 0.62 + f.wait * 0.2, 0.8 + f.wait * 0.2)))
      o.updateMatrix()
      leaf.setMatrixAt(i, o.matrix)
    })
    bud.material.color.lerpColors(budNight, budDay, smoothstep(d, 0.3, 0.7))
    buds.forEach((f, i) => {
      o.position.lerpVectors(f.a, f.b, smoothstep(d, 0.2, 0.8))
      o.quaternion.copy(f.q)
      o.scale.setScalar(f.s)
      o.updateMatrix()
      bud.setMatrixAt(i, o.matrix)
    })
    pink.visible = d < 1
    gold.visible = d > 0
    for (const x of [pink, gold, bud, leaf]) x.instanceMatrix.needsUpdate = true
  }

  const ground = new THREE.MeshStandardMaterial({ color: 0x27382a, roughness: 1 })
  const mound = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(2.7, 0.55, 1.9), ground)
  const rocks = []
  for (let i = 0; i < 30; i++) {
    const a = (i / 30) * Math.PI * 2
    rocks.push(new THREE.DodecahedronGeometry(r(0.17, 0.36)).scale(1.3, 0.75, 1).rotateY(r(0, 6)).translate(Math.cos(a) * 2.65, 0.02, Math.sin(a) * 1.85))
  }
  const isle = new THREE.Group()
  isle.add(mound, new THREE.Mesh(mergeGeometries(rocks), new THREE.MeshStandardMaterial({ color: 0x565064, roughness: 1, flatShading: true })))
  const grassNight = new THREE.Color(0x27382a), grassDay = new THREE.Color(0x5f8f3c)
  isle.userData.setDay = d => ground.color.lerpColors(grassNight, grassDay, d)
  return { tree, isle, limbs: { a: dao.limbs, b: mai.limbs }, hooks: dao.hooks.map((a, i) => ({ a, b: mai.hooks[i] })) }
}

/* Đàn én chỉ bay về vào ban ngày */
export function createSwallows(n) {
  const wing = new THREE.BufferGeometry()
  wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.16, 0, 0, 0.14, 0.42, 0.04, -0.02, 0.42, 0.04, -0.02, 0, 0, 0.14, 0.95, 0, 0.3], 3))
  const tail = new THREE.BufferGeometry()
  tail.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.42, 0.07, 0, 0, -0.07, 0, 0, 0.07, 0, 0, 0.16, 0, 0.62, -0.07, 0, 0, -0.07, 0, 0, 0.07, 0, 0, -0.16, 0, 0.62], 3))
  const mat = new THREE.MeshBasicMaterial({ color: 0x1b2a44, side: THREE.DoubleSide })
  const flock = new THREE.Group()
  for (let i = 0; i < n; i++) {
    const bird = new THREE.Group(), left = new THREE.Mesh(wing, mat), right = new THREE.Mesh(wing, mat)
    right.scale.x = -1
    bird.add(left, right, new THREE.Mesh(tail, mat))
    bird.scale.setScalar(rand(0.5, 0.75))
    bird.userData = { left, right, p: i * 1.13, rx: rand(8, 13), h: rand(8, 10.6), v: rand(0.22, 0.3) }
    flock.add(bird)
  }
  flock.userData.update = (t, d) => {
    flock.visible = d > 0.55
    if (!flock.visible) return
    flock.position.x = (1 - THREE.MathUtils.smoothstep(d, 0.55, 1)) * -32
    for (const b of flock.children) {
      const { left, right, p, rx, h, v } = b.userData, a = t * v + p
      b.position.set(Math.cos(a) * rx, h + Math.sin(a * 3) * 0.6, -13 + Math.sin(a) * 6)
      b.rotation.set(0.25, Math.atan2(Math.sin(a) * rx, -Math.cos(a) * 6), 0, 'YXZ')
      const flap = Math.sin(t * 9 + p * 5) * 0.55 * Math.max(0, Math.sin(t * 0.9 + p)) + 0.15
      left.rotation.z = flap
      right.rotation.z = -flap
    }
  }
  return flock
}

/* Cánh hoa bay theo gió, rơi hết thì quay lại phía trên */
export function createPetals(n) {
  const white = new THREE.Color(1, 1, 1), g = blade([[0, 0.012, 0], [0.07, 0.048, 0.012], [0.125, 0.056, 0.03], [0.155, 0.026, 0.05]].map(p => [...p, white, white]), 0.3, 0.012).translate(0, -0.075, 0).scale(0.75, 0.75, 0.75)
  const m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xf39ab2, side: THREE.DoubleSide }), n)
  const list = Array.from({ length: n }, () => ({ x: rand(-9, 9), y: rand(0, 8), z: rand(-5, 6), p: rand(0, 6.28), v: rand(0.25, 0.6) }))
  const o = new THREE.Object3D()
  m.frustumCulled = false
  const pink = new THREE.Color(0xf39ab2), gold = new THREE.Color(0xffc928)
  m.userData.setDay = d => m.material.color.lerpColors(pink, gold, THREE.MathUtils.smoothstep(d, 0.35, 0.65))
  m.userData.update = (t, dt, gust) => {
    list.forEach((s, i) => {
      s.y -= s.v * dt
      s.x += (0.35 + Math.sin(t * 0.7 + s.p) * 0.4 + gust * 3) * dt
      if (s.y < 0 || s.x > 12) Object.assign(s, { y: rand(6, 8.5), x: rand(-10, 7) })
      o.position.set(s.x, s.y, s.z + Math.sin(t + s.p) * 0.3)
      o.rotation.set(t * s.v * 2 + s.p, t + s.p, s.p)
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
    })
    m.instanceMatrix.needsUpdate = true
  }
  return m
}

/* Bể hạt sáng dùng chung cho pháo hoa và bụi vàng khi mở lộc */
export function createSparks(max = 6000) {
  const pos = new Float32Array(max * 3), col = new Float32Array(max * 3), size = new Float32Array(max)
  const vel = new Float32Array(max * 3), base = new Float32Array(max * 3)
  const life = new Float32Array(max), span = new Float32Array(max).fill(1), full = new Float32Array(max), fall = new Float32Array(max)
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('color', new THREE.BufferAttribute(col, 3))
  g.setAttribute('size', new THREE.BufferAttribute(size, 1))
  const mat = new THREE.ShaderMaterial({
    uniforms: { scale: { value: 800 } },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: `attribute float size; attribute vec3 color; varying vec3 c; uniform float scale;
      void main(){ c = color; vec4 m = modelViewMatrix * vec4(position, 1.); gl_PointSize = size * scale / -m.z; gl_Position = projectionMatrix * m; }`,
    fragmentShader: `varying vec3 c;
      void main(){ float a = max(0., 1. - length(gl_PointCoord - .5) * 2.); gl_FragColor = vec4(c * a * a * 5., 1.); }`,
  })
  const points = new THREE.Points(g, mat)
  points.frustumCulled = false
  points.renderOrder = 10
  let head = 0
  points.userData.emit = (p, v, c, sec, sz, gravity) => {
    const i = head, j = i * 3
    head = (head + 1) % max
    pos.set([p.x, p.y, p.z], j)
    vel.set([v.x, v.y, v.z], j)
    base.set([c.r, c.g, c.b], j)
    life[i] = span[i] = sec
    full[i] = sz
    fall[i] = gravity
  }
  points.userData.update = dt => {
    const drag = Math.exp(-1.5 * dt)
    for (let i = 0; i < max; i++) {
      if (life[i] <= 0) { size[i] = 0; continue }
      life[i] -= dt
      const j = i * 3, k = Math.max(0, life[i] / span[i])
      vel[j + 1] -= fall[i] * dt
      for (let a = 0; a < 3; a++) {
        vel[j + a] *= drag
        pos[j + a] += vel[j + a] * dt
        col[j + a] = base[j + a] * k
      }
      size[i] = full[i] * (0.4 + k * 0.6)
    }
    for (const n of ['position', 'color', 'size']) g.attributes[n].needsUpdate = true
  }
  return points
}

const FIRE = ['#ffc65c', '#ff5a5a', '#ff8fb4', '#7fe0b0', '#ffe9b8'].map(c => new THREE.Color(c))

/* Pháo hoa: bắn quả pháo lên, tới đỉnh thì nổ thành chùm */
export function createFireworks(sparks) {
  const { emit } = sparks.userData
  const shells = [], v = new THREE.Vector3(), trail = new THREE.Color('#ffb25c')
  let wait = 0.6
  const launch = () => shells.push({ p: new THREE.Vector3(rand(-20, 20), 1, rand(-34, -26)), top: rand(11, 17), c: FIRE[(Math.random() * FIRE.length) | 0] })
  const burst = s => {
    const power = rand(6, 9.5), two = FIRE[(Math.random() * FIRE.length) | 0]
    for (let i = 0; i < 220; i++) {
      v.randomDirection().multiplyScalar(power * (i % 3 ? 1 : 0.55) * rand(0.92, 1.05))
      emit(s.p, v, i % 3 ? s.c : two, rand(1.5, 2.6), 0.38, 1.6)
    }
  }
  return {
    launch,
    update(dt, dark) {
      if (dark) wait -= dt
      if (wait < 0) { launch(); wait = rand(1.6, 3.6) }
      for (let i = shells.length - 1; i >= 0; i--) {
        const s = shells[i]
        s.p.y += (4 + (s.top - s.p.y) * 1.5) * dt
        for (let k = 0; k < 4; k++) emit({ x: s.p.x, y: s.p.y - k * 0.12, z: s.p.z }, v.set(rand(-0.3, 0.3), -1, 0), trail, 0.6, 0.2, 1)
        if (s.p.y >= s.top) { burst(s); shells.splice(i, 1) }
      }
    },
  }
}

/* Dòng chữ thư pháp trên nền trời, hiện dần từ trái sang phải như đang viết */
export function createGreeting(text) {
  const font = '200px "UTM ThuPhap"', probe = document.createElement('canvas').getContext('2d')
  probe.font = font
  const box = probe.measureText(text), pad = 40
  const w = Math.ceil(box.actualBoundingBoxLeft + box.actualBoundingBoxRight) + pad * 2
  const h = Math.ceil(box.actualBoundingBoxAscent + box.actualBoundingBoxDescent) + pad * 2
  const map = canvasTexture(w, h, c => {
    c.font = font
    c.fillStyle = '#f00'
    c.fillText(text, pad + box.actualBoundingBoxLeft, pad + box.actualBoundingBoxAscent)
  })
  return inkPlane(map, h / w, [1.06, 0.66, 0.2], [0.42, 0.012, 0.016])
}

/* Tấm mực viết dần từ trái sang: kênh đỏ của ảnh tô màu chính, kênh lục tô màu phụ, mỗi màu có bản đêm và bản ngày */
export function inkPlane(map, ratio, night, noon, night2 = night, noon2 = noon) {
  const uniforms = { map: { value: map }, shown: { value: 0 }, fade: { value: 1 }, tint: { value: new THREE.Color() }, extra: { value: new THREE.Color() } }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, ratio), new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform sampler2D map; uniform float shown, fade; uniform vec3 tint, extra; varying vec2 u;
      void main(){
        vec4 t = texture2D(map, u);
        gl_FragColor = vec4(mix(tint, extra, t.g / max(.001, t.r + t.g)), t.a * smoothstep(0., .06, shown * 1.06 - u.x) * fade);
      }`,
  }))
  const [a, b, c, d] = [night, noon, night2, noon2].map(k => new THREE.Color(...k))
  m.userData.setDay = k => {
    const t = THREE.MathUtils.smoothstep(k, 0.35, 0.75)
    uniforms.tint.value.lerpColors(a, b, t)
    uniforms.extra.value.lerpColors(c, d, t)
  }
  m.userData.show = k => { uniforms.shown.value = k }
  m.userData.fade = k => { uniforms.fade.value = k }
  return m
}

/* Vụ nổ sáng sau lưng bao lì xì: quầng sáng, tia sáng xoay, hai vòng xung kích và một lần chớp */
export function createBlast(z) {
  const u = { time: { value: 0 }, glow: { value: 0 }, rays: { value: 0 }, ring: { value: 1 } }
  const back = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: 'varying vec2 p; void main(){ p = uv * 2. - 1.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 p; uniform float time, glow, rays, ring;
      float hoop(float r, float at, float w){ float d = (r - at) / w; return exp(-d * d); }
      void main(){
        float r = length(p), a = atan(p.y, p.x), edge = smoothstep(1., .55, r);
        float beam = pow(.5 + .5 * sin(a * 9. + time * .5), 3.) * .7 + pow(.5 + .5 * sin(a * 14. - time * .7), 5.) * .6;
        vec3 c = vec3(1., .62, .22) * exp(-r * 5.) * glow * 2.4;
        c += vec3(1., .66, .26) * beam * exp(-r * 2.6) * rays * 1.5;
        float left = 1. - ring;
        c += vec3(1.5, 1.05, .5) * hoop(r, ring * 1.05, .035) * left * 1.6;
        c += vec3(1.4, .4, .25) * hoop(r, ring * .68, .05) * left;
        gl_FragColor = vec4(c * edge, 1.);
      }`,
  }))
  back.position.z = z - 0.5
  const flash = new THREE.Mesh(new THREE.PlaneGeometry(20, 20), new THREE.MeshBasicMaterial({ color: 0, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }))
  flash.position.z = -1
  flash.renderOrder = 20
  const g = new THREE.Group()
  g.add(back, flash)

  /* glow, rays: độ sáng hiện tại; raysTo: mức tia sáng giữ lại khi xem lộc */
  const s = { glow: 0, rays: 0, raysTo: 0, flash: 0, ring: 1 }
  g.userData = {
    state: s,
    boom() { Object.assign(s, { glow: 1.6, rays: 1.5, raysTo: 0.42, flash: 0.85, ring: 0 }) },
    update(t, dt, charging) {
      if (!charging) s.glow *= Math.exp(-2.6 * dt)
      s.rays += (s.raysTo - s.rays) * (1 - Math.exp(-2.4 * dt))
      s.flash *= Math.exp(-10 * dt)
      s.ring = Math.min(1, s.ring + dt / 0.9)
      u.time.value = t
      u.glow.value = s.glow
      u.rays.value = s.rays
      u.ring.value = 1 - (1 - s.ring) ** 2
      back.visible = s.glow > 0.01 || s.rays > 0.01 || s.ring < 1
      flash.visible = s.flash > 0.01
      flash.material.color.setRGB(s.flash, s.flash * 0.86, s.flash * 0.58)
    },
  }
  return g
}
