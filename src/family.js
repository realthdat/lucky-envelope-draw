import * as THREE from 'three'
import { canvasTexture } from './scene.js'
import { height } from './meadow.js'
import { chung, tet } from './decor.js'
import { shell, dye, ball, tube, bar, fuse, small, TURN } from './shapes.js'
import { createHearth } from './hearth.js'
import { createTable, CHAIRS } from './table.js'

const { lerp, damp, smoothstep, clamp } = THREE.MathUtils
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
const DOWN = V(0, -1), GOLD = '#f0b437', RED = '#c4161c'

/* Hai bộ người: bộ ban ngày và bộ ban đêm. show: mức hiện ra (tan dần theo hạt), warm: ánh sáng ấm rọi riêng lên người */
const newSet = warm => ({ show: { value: 1 }, warm: { value: warm } })
const SETS = { day: newSet(0), night: newSet(0.6) }
const lit = (m, set) => {
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, set)
    s.fragmentShader = 'uniform float show, warm;\n' + s.fragmentShader
      .replace('#include <map_fragment>', `if (show < 1. && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) >= show) discard;
      #include <map_fragment>`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      totalEmissiveRadiance += diffuseColor.rgb * vec3(1., .74, .48) * warm * (.16 + .62 * max(0., dot(normal, normalize(vec3(.45, .35, .8)))));`)
  }
  return m
}
const plainStuff = set => lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, emissive: 0x20202c, emissiveIntensity: 0.5, side: THREE.DoubleSide }), set)

/* Vải gấm: nền trơn, hoa văn lặp lại. motif: tho (chữ thọ tròn) hoặc hoa */
const brocade = (ground, ink, motif, set = SETS.day) => {
  const map = canvasTexture(256, 256, (c, w) => {
    c.fillStyle = ground
    c.fillRect(0, 0, w, w)
    c.strokeStyle = c.fillStyle = ink
    c.lineWidth = 7
    const stamp = (x, y) => {
      c.save()
      c.translate(x, y)
      if (motif === 'tho') {
        c.beginPath(); c.arc(0, 0, 50, 0, 7); c.stroke()
        c.lineWidth = 6
        for (const k of [-26, -9, 9, 26]) { const s = Math.sqrt(40 * 40 - k * k); c.beginPath(); c.moveTo(-s, k); c.lineTo(s, k); c.stroke() }
        c.beginPath(); c.moveTo(0, -40); c.lineTo(0, 40); c.stroke()
      } else {
        for (let i = 0; i < 5; i++) { c.rotate(TURN / 5); c.beginPath(); c.ellipse(0, -21, 13, 18, 0, 0, 7); c.fill() }
        c.fillStyle = '#fff3c4'
        c.beginPath(); c.arc(0, 0, 9, 0, 7); c.fill()
      }
      c.restore()
    }
    stamp(64, 64)
    stamp(192, 192)
    c.globalAlpha = 0.45
    for (const [x, y] of [[192, 64], [64, 192]]) { c.beginPath(); c.arc(x, y, 9, 0, 7); c.fill() }
  })
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  return lit(new THREE.MeshStandardMaterial({ map, roughness: 0.62, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.07, side: THREE.DoubleSide }), set)
}

const SKULL = [[-0.01, 0.07, 0.07, 0.17], [0.05, 0.19, 0.2, 0.12], [0.17, 0.29, 0.32, 0.06], [0.33, 0.345, 0.4, 0.02], [0.5, 0.36, 0.43, 0], [0.66, 0.365, 0.44, -0.015], [0.8, 0.325, 0.4, -0.03], [0.93, 0.21, 0.27, -0.04], [1, 0.01, 0.01, -0.04]]

/* Đầu người: mốc 0 ở cằm, cao 1 đơn vị, mặt hướng +z. Trả về phần cố định và đôi mắt để chớp */
function sculptHead({ skin, hair, style, old, brow = hair, lips = '#b9483f' }) {
  const flesh = new THREE.Color(skin), blush = new THREE.Color('#e8705a'), parts = []
  parts.push(shell(SKULL, { steps: 30, sides: 36, color: p => flesh.clone().lerp(blush, 0.38 * Math.exp(-((Math.abs(p.x) - 0.2) ** 2 + (p.y - 0.29) ** 2) / 0.007) * (p.z > 0.1 ? 1 : 0)) }))
  parts.push(ball(0, 0.35, 0.43, 0.05, 0.05, 0.055, flesh.clone().lerp(blush, 0.12)), ball(0, 0.43, 0.42, 0.03, 0.1, 0.035, skin))
  parts.push(tube([V(-0.1, 0.22, 0.345), V(-0.05, 0.188, 0.38), V(0, 0.178, 0.39), V(0.05, 0.188, 0.38), V(0.1, 0.22, 0.345)], 0.017, lips))
  for (const s of [-1, 1]) {
    parts.push(ball(s * 0.365, 0.43, -0.02, 0.045, 0.1, 0.07, skin), ball(s * 0.385, 0.43, 0.005, 0.03, 0.06, 0.04, flesh.clone().lerp(blush, 0.3)))
    parts.push(tube([V(s * 0.075, 0.605, 0.425), V(s * 0.16, 0.635, 0.4), V(s * 0.245, 0.605, 0.335)], old ? 0.02 : 0.016, brow))
    if (old) {
      /* Mắt cười và nếp nhăn đuôi mắt */
      parts.push(tube([V(s * 0.085, 0.475, 0.412), V(s * 0.155, 0.52, 0.4), V(s * 0.225, 0.475, 0.355)], 0.016, '#2a1a14'))
      for (const k of [-1, 1]) parts.push(tube([V(s * 0.262, 0.485, 0.322), V(s * 0.3, 0.485 + k * 0.03, 0.262)], 0.007, flesh.clone().multiplyScalar(0.7), 3))
      parts.push(tube([V(s * 0.1, 0.33, 0.41), V(s * 0.155, 0.25, 0.365), V(s * 0.16, 0.19, 0.325)], 0.008, flesh.clone().multiplyScalar(0.75), 6))
    }
  }

  const eyes = old ? null : fuse([-1, 1].flatMap(s => [
    ball(s * 0.155, 0, 0, 0.072, 0.058, 0.03, '#fffaf2'), ball(s * 0.15, -0.002, 0.018, 0.041, 0.047, 0.018, '#2b1710'), ball(s * 0.137, 0.016, 0.034, 0.012, 0.012, 0.006, '#ffffff'),
    tube([V(s * 0.082, 0.012, 0.022), V(s * 0.15, 0.062, 0.022), V(s * 0.232, 0.018, -0.012)], 0.013, '#1c100c'),
  ]))

  /* Tóc ôm sọ: phần trước mặt thụt vào trong để lộ trán */
  const line = style === 'short' ? 0.8 : 0.77
  parts.push(shell(SKULL, {
    from: 0.12, to: 1, steps: 34, sides: 48, color: p => new THREE.Color(hair).multiplyScalar(0.88 + 0.16 * Math.sin(Math.atan2(p.x, p.z) * 26)),
    bend: (p, a) => {
      const turn = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))), edge = turn < 1.15 ? line - 0.1 * (turn / 1.15) ** 3 : lerp(0.68, style === 'short' ? 0.24 : 0.16, smoothstep(turn, 1.15, 1.75))
      const k = lerp(0.88, style === 'short' ? 1.1 : 1.13, smoothstep(p.y, edge - 0.035, edge + 0.035))
      p.x *= k
      p.z *= k
      p.y = p.y > 0.6 ? 0.6 + (p.y - 0.6) * 1.13 : p.y
    },
  }))
  if (style === 'short') parts.push(ball(0.09, 0.96, 0.17, 0.24, 0.09, 0.2, hair, -0.18), ball(-0.17, 0.92, 0.17, 0.12, 0.08, 0.17, hair, 0.35))
  if (style === 'long') {
    parts.push(shell([[-0.42, 0.3, 0.1, -0.28], [-0.3, 0.37, 0.2, -0.24], [0, 0.4, 0.3, -0.16], [0.4, 0.41, 0.42, -0.06], [0.75, 0.4, 0.46, -0.03]], { color: hair, arc: () => [1.3, TURN - 1.3], steps: 18 }))
    parts.push(ball(0.14, 0.86, 0.26, 0.2, 0.09, 0.17, hair, -0.5), ball(-0.2, 0.83, 0.23, 0.12, 0.09, 0.16, hair, 0.7))
  }
  if (style === 'bun') parts.push(ball(0, 0.42, -0.49, 0.19, 0.18, 0.15, hair))
  if (style === 'pair') for (const s of [-1, 1]) {
    parts.push(ball(s * 0.31, 1, -0.05, 0.17, 0.17, 0.17, hair), dye(new THREE.TorusGeometry(0.115, 0.035, 8, 20).rotateX(Math.PI / 2).rotateZ(-s * 0.65).translate(s * 0.235, 0.885, -0.045), '#e02a24'))
    for (const k of [-1, 1]) parts.push(ball(s * 0.27 + k * 0.075, 0.87, 0.11, 0.075, 0.045, 0.03, '#e02a24', k * 0.5))
    parts.push(ball(s * 0.27, 0.87, 0.125, 0.03, 0.03, 0.025, GOLD))
  }
  if (style === 'pair') for (let i = -3; i <= 3; i++) parts.push(ball(i * 0.062, 0.79 - Math.abs(i) * 0.012, 0.4 - i * i * 0.0125, 0.042, 0.095, 0.03, hair))
  return { parts, eyes }
}

/* Khăn đóng: nhiều nếp quấn đều. Khăn vấn: một vành tròn dày ôm quanh đầu */
const turban = (color, edge) => Array.from({ length: 6 }, (_, i) => dye(new THREE.TorusGeometry(1, 0.13, 8, 40).rotateX(Math.PI / 2).scale(0.385 + i * 0.006, 0.42, 0.45 + i * 0.006).translate(0, 0.69 + i * 0.058, -0.02), i === 5 ? edge : new THREE.Color(color).multiplyScalar(i % 2 ? 1 : 0.8))).concat(ball(0, 0.95, -0.02, 0.4, 0.07, 0.46, color))
const halo = (color, edge) => [
  dye(new THREE.TorusGeometry(0.42, 0.105, 14, 44).rotateX(Math.PI / 2).scale(1, 1.25, 1.1).rotateX(-0.3).translate(0, 0.86, -0.02), color),
  dye(new THREE.TorusGeometry(0.44, 0.022, 8, 44).rotateX(Math.PI / 2).scale(1, 1, 1.1).rotateX(-0.3).translate(0, 0.98, -0.055), edge),
]

/* Dáng người theo mét: nửa rộng và nửa dày của hông, eo, ngực, vai */
const BUILD = {
  man: { hip: [0.16, 0.11], waist: [0.15, 0.108], chest: [0.183, 0.122], top: [0.175, 0.088], neck: 0.055, arm: 0.052, leg: 0.078 },
  woman: { hip: [0.162, 0.112], waist: [0.116, 0.09], chest: [0.146, 0.12], top: [0.142, 0.078], neck: 0.044, arm: 0.042, leg: 0.07 },
  kid: { hip: [0.115, 0.09], waist: [0.108, 0.088], chest: [0.12, 0.09], top: [0.108, 0.066], neck: 0.038, arm: 0.036, leg: 0.054 },
}

/* Dựng một người có khớp, mặt hướng +z. dress: aodai, suit, blazer hoặc casual (đồ mặc nhà) */
function createPerson(stuff, { tall, face, build, head, dress, cloth, trousers, shoes, wear = [] }) {
  const b = BUILD[build], g = new THREE.Group(), rig = {}, kid = build === 'kid'
  const neckY = tall - face, shoulder = neckY - (kid ? 0.045 : 0.058), hip = tall * (kid ? 0.44 : 0.49), waist = lerp(hip, shoulder, 0.36), knee = hip * 0.53
  const joint = (name, parent, x, y, z = 0) => { const o = (rig[name] = new THREE.Group()); o.position.set(x, y, z); parent.add(o); return o }
  const put = (parent, parts, material = stuff) => { if (parts.length) parent.add(new THREE.Mesh(fuse(parts), material)) }
  const rel = (profile, y) => profile.map(([h, ...r]) => [h - y, ...r])

  const root = joint('root', g, 0, 0), spine = joint('spine', root, 0, waist)
  const torso = rel([[hip - 0.09, b.hip[0] * 0.93, b.hip[1] * 0.95], [hip, ...b.hip], [waist, ...b.waist], [lerp(waist, shoulder, 0.6), ...b.chest, 0.008], [shoulder - 0.01, ...b.top], [shoulder + 0.035, b.top[0] * 0.62, b.top[1] * 0.8], [neckY - 0.01, b.neck * 1.05, b.neck * 1.05], [neckY + face * 0.2, b.neck, b.neck]], waist)
  const S = shoulder - waist, NECK = neckY - waist, chestY = lerp(0, S, 0.6), body = [], silk = []
  const collar = (color, r = 1.28, up = 0.035) => shell([[NECK - 0.03, b.neck * r * 1.25, b.neck * r * 1.25], [NECK, b.neck * r, b.neck * r], [NECK + up, b.neck * r, b.neck * r]], { color, steps: 6 })
  body.push(shell(torso, { from: NECK - 0.02, to: torso.at(-1)[0], color: head.skin, steps: 10 }))

  if (dress === 'aodai') {
    silk.push(shell(torso, { to: NECK - 0.012, steps: 34, sides: 40 }), collar('#ffffff'))
    body.push(shell([[NECK + 0.03, b.neck * 1.3, b.neck * 1.3], [NECK + 0.04, b.neck * 1.32, b.neck * 1.32]], { color: GOLD, steps: 2 }))
    /* Đường tà chéo từ cổ xuống nách, viền vàng và khuy */
    const seam = t => -1.25 * (1 - t) ** 1.6 - 0.03
    body.push(shell(torso, { from: chestY, to: NECK - 0.012, lift: 0.004, color: GOLD, arc: t => [seam(t), seam(t) + 0.07], steps: 18, sides: 3 }))
    for (const t of [0.45, 0.72, 0.97]) {
      const y = lerp(chestY, S + 0.02, t), a = seam(t * 0.85), wide = lerp(b.chest[0], b.top[0] * 0.75, t), deep = lerp(b.chest[1], b.top[1] * 0.85, t)
      body.push(ball(Math.sin(a) * (wide + 0.006), y, Math.cos(a) * (deep + 0.01), 0.011, 0.011, 0.011, GOLD))
    }
    /* Hai tà áo trước và sau xẻ từ eo, đung đưa riêng */
    const hem = tall * (kid ? 0.17 : 0.16) - waist, flare = kid ? 1.34 : 1.24
    const skirt = [[0.02, b.waist[0] + 0.006, b.waist[1] + 0.006], [hip - waist, b.hip[0] + 0.014, b.hip[1] + 0.016], [lerp(hip - waist, hem, 0.5), b.hip[0] * 1.1, b.hip[1] * 1.22], [hem, b.hip[0] * flare, b.hip[1] * flare * 1.12]]
    for (const [name, mid] of [['front', 0], ['back', Math.PI]]) {
      const tail = joint(name, root, 0, waist), arc = t => { const w = lerp(1.57, 1.18, t); return [mid - w, mid + w] }
      const fold = (p, a, t) => { p.z += Math.sin((a - mid) * 9) * 0.009 * t }
      put(tail, [shell(skirt, { arc, steps: 20, sides: 26, bend: fold })], cloth)
      put(tail, [shell(skirt, { arc: () => arc(1), from: hem + 0.022, to: hem, steps: 3, sides: 26, lift: 0.003, color: GOLD, bend: (p, a) => fold(p, a, 1) })])
    }
  } else if (dress === 'casual') {
    /* Áo mặc nhà: thân suông phủ hông, cổ tròn, hàng khuy giữa nếu là áo cánh */
    const lay = cloth.print ? silk : body, tint = cloth.print ? '#ffffff' : cloth.main
    lay.push(shell(torso, { from: -0.04, to: NECK - 0.02, lift: 0.006, color: tint, steps: 30, sides: 40 }))
    lay.push(shell([[0.02, b.waist[0] + 0.01, b.waist[1] + 0.01], [hip - waist, b.hip[0] + 0.022, b.hip[1] + 0.03], [hip - waist - 0.05, b.hip[0] + 0.026, b.hip[1] + 0.036]], { color: tint, steps: 12, sides: 36 }))
    body.push(collar(cloth.trim, 1.3, 0.004))
    if (cloth.buttons) {
      body.push(shell(torso, { from: -0.03, to: NECK - 0.03, lift: 0.008, color: cloth.trim, arc: () => [-0.05, 0.05], steps: 20, sides: 2 }))
      for (let i = 0; i < 5; i++) body.push(ball(0, lerp(0.01, S - 0.02, i / 4), lerp(b.waist[1] + 0.018, b.top[1] + 0.022, i / 4), 0.009, 0.009, 0.006, '#f3e6c8'))
    }
    if (cloth.stripe) for (let i = 0; i < 4; i++) body.push(shell(torso, { from: 0.02 + i * 0.05, to: 0.04 + i * 0.05, lift: 0.009, color: cloth.stripe, steps: 3, sides: 36 }))
  } else {
    const main = cloth.main
    body.push(shell(torso, { to: NECK - 0.02, color: p => new THREE.Color(p.y < 0.03 && dress === 'suit' ? trousers : cloth.inner), steps: 34, sides: 40 }))
    if (dress === 'suit') {
      const open = t => 0.03 + 0.62 * t ** 1.2, coat = { from: -0.03, to: S + 0.05, lift: 0.012, steps: 30, sides: 44 }
      body.push(shell(torso, { ...coat, color: main, arc: t => { const w = open(clamp((t - 0.3) / 0.7, 0, 1)); return [w, TURN - w] } }))
      /* Vạt áo vest phủ hông */
      body.push(shell([[-0.02, b.waist[0] + 0.012, b.waist[1] + 0.012], [hip - waist, b.hip[0] + 0.018, b.hip[1] + 0.018], [hip - waist - 0.12, b.hip[0] + 0.03, b.hip[1] + 0.03]], { color: main, arc: t => [0.03 + t * t * 0.3, TURN - 0.03 - t * t * 0.3], sides: 40 }))
      for (const s of [-1, 1]) {
        body.push(shell(torso, { from: 0.06, to: S + 0.045, lift: 0.019, steps: 16, sides: 5, color: cloth.lapel, arc: t => { const w = open(clamp(t * 0.98, 0, 1)); return s > 0 ? [w, w + 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.06))] : [-w - 0.34 * Math.sin(Math.PI * Math.min(1, t * 0.72 + 0.06)), -w] } }))
        body.push(shell([[NECK - 0.035, b.neck * 1.7, b.neck * 1.6], [NECK + 0.018, b.neck * 1.22, b.neck * 1.22]], { color: '#ffffff', arc: () => (s > 0 ? [0.12, Math.PI] : [-Math.PI, -0.12]), steps: 5, sides: 14 }))
      }
      body.push(shell(torso, { from: 0.05, to: NECK - 0.03, lift: 0.01, steps: 16, sides: 4, color: cloth.tie, arc: t => { const w = lerp(0.2, 0.11, t); return [-w, w] } }), ball(0, NECK - 0.022, b.neck * 1.42, 0.02, 0.018, 0.013, cloth.tie))
      body.push(ball(0, 0.035, b.waist[1] + 0.016, 0.01, 0.01, 0.006, GOLD), ball(0, -0.03, b.waist[1] + 0.022, 0.01, 0.01, 0.006, GOLD), bar(0.05, 0.018, 0.012, b.chest[0] * 0.52, chestY, b.chest[1] * 0.93 + 0.016, '#ffffff'))
    } else {
      /* Váy liền dáng xòe nhẹ, áo khoác mở vạt, vòng ngọc trai */
      const hem = tall * 0.24 - waist
      const gown = joint('front', root, 0, waist)
      put(gown, [shell([[0.02, b.waist[0] + 0.004, b.waist[1] + 0.004], [hip - waist, b.hip[0] + 0.008, b.hip[1] + 0.012], [hem, b.hip[0] * 1.22, b.hip[1] * 1.4]], { color: cloth.inner, steps: 18, sides: 48, bend: (p, a, t) => { const k = 1 + Math.sin(a * 11) * 0.03 * t; p.x *= k; p.z *= k } })])
      body.push(shell(torso, { from: 0, to: S + 0.05, lift: 0.012, steps: 26, sides: 44, color: main, arc: t => [0.42 + 0.1 * t, TURN - 0.42 - 0.1 * t] }))
      body.push(shell([[0, b.waist[0] + 0.012, b.waist[1] + 0.012], [hip - waist - 0.03, b.hip[0] + 0.032, b.hip[1] + 0.036]], { color: main, arc: t => [0.42 + t * 0.2, TURN - 0.42 - t * 0.2], sides: 40 }))
      for (const s of [-1, 1]) body.push(shell(torso, { from: 0.01, to: S + 0.045, lift: 0.018, steps: 14, sides: 4, color: cloth.lapel, arc: t => { const a = 0.42 + 0.1 * t, w = 0.26 * Math.sin(Math.PI * Math.min(1, t * 0.7 + 0.1)); return s > 0 ? [a, a + w] : [-a - w, -a] } }))
      body.push(shell([[-0.012, b.waist[0] + 0.007, b.waist[1] + 0.007], [0.014, b.waist[0] + 0.007, b.waist[1] + 0.007]], { color: GOLD, steps: 2, sides: 30 }))
    }
  }
  if (wear.includes('shawl')) body.push(shell(torso, { from: chestY + 0.02, to: S + 0.05, lift: 0.024, color: p => new THREE.Color('#b9743a').multiplyScalar(0.8 + 0.25 * Math.abs(Math.sin(p.x * 60) * Math.sin(p.y * 60))), arc: t => [0.5 * (1 - t) + 0.12, TURN - 0.5 * (1 - t) - 0.12], steps: 14, sides: 40 }))
  if (wear.includes('pearls')) for (let i = 0; i < 25; i++) {
    const a = (i / 25) * TURN, k = (Math.cos(a) + 1) / 2
    body.push(ball(Math.sin(a) * b.neck * (1.55 + k * 0.55), NECK - 0.028 - k * 0.075, Math.cos(a) * (b.neck * 1.3 + k * 0.052), 0.0095, 0.0095, 0.0095, '#fff6e2'))
  }
  put(spine, body)
  if (silk.length) put(spine, silk, cloth.print ?? cloth)

  /* Đầu */
  const top = joint('head', spine, 0, NECK + 0.005, 0.004), made = sculptHead(head)
  if (wear.includes('turban')) made.parts.push(...turban(head.wrap, GOLD))
  if (wear.includes('halo')) made.parts.push(...halo(head.wrap, GOLD))
  if (wear.includes('beard')) {
    made.parts.push(shell([[0.2, 0.17, 0.05, 0.3], [0.08, 0.17, 0.12, 0.25], [-0.12, 0.13, 0.1, 0.27], [-0.4, 0.065, 0.05, 0.3], [-0.62, 0.008, 0.008, 0.31]], { color: p => new THREE.Color('#f4f1ea').multiplyScalar(0.9 + 0.1 * Math.sin(p.x * 160)), steps: 20, bend: (p, a, t) => { p.x += Math.sin(a * 8) * 0.012 * t } }))
    for (const s of [-1, 1]) made.parts.push(tube([V(s * 0.015, 0.275, 0.425), V(s * 0.09, 0.262, 0.4), V(s * 0.17, 0.16, 0.345)], 0.026, '#f7f4ee'))
  }
  if (wear.includes('earrings')) for (const s of [-1, 1]) made.parts.push(ball(s * 0.39, 0.3, 0, 0.03, 0.04, 0.03, '#fff6e2'))
  put(top, made.parts)
  if (made.eyes) put(joint('eyes', top, 0, 0.475, 0.385), [made.eyes])
  top.scale.setScalar(face)

  /* Tay: vai, khuỷu, bàn tay có ngón. Áo dài tay hơi loe ở cổ tay */
  const upper = (tall - face) * 0.2, fore = (tall - face) * 0.185, r = b.arm, hand = kid ? 0.72 : build === 'woman' ? 0.88 : 1
  rig.reach = [upper, fore + 0.045 * hand]
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const arm = joint('arm' + side, spine, s * (b.top[0] - 0.012), S - 0.022), elbow = joint('elbow' + side, arm, 0, -upper)
    const robe = dress === 'aodai', soft = dress === 'casual', end = robe ? r * 1.12 : r * (soft ? 0.95 : 0.72), mat = robe ? cloth : cloth.print ?? stuff, color = robe || cloth.print ? '#ffffff' : cloth.main
    put(arm, [shell([[r * 0.95, 0.003, 0.003], [r * 0.7, r * 0.75, r * 0.75], [0, r * 1.08, r * 1.08], [-upper, r * 0.88, r * 0.9], [-upper - r * 0.75, 0.004, 0.004]], { color, steps: 18, sides: 18 })], mat)
    put(elbow, [shell([[r * 0.8, 0.004, 0.004], [r * 0.2, r * 0.86, r * 0.88], [-fore * 0.5, r * 0.82, r * 0.84], [-fore, end, end * 1.05]], { color, steps: 14, sides: 18 })], mat)
    const w = hand, y = -fore, palm = [shell([[y + 0.03, r * 0.5, r * 0.5], [y - 0.01, 0.021 * w, 0.017 * w], [y - 0.045 * w, 0.034 * w, 0.016 * w], [y - 0.075 * w, 0.032 * w, 0.013 * w], [y - 0.08 * w, 0.004, 0.004]], { color: head.skin, steps: 12, sides: 14 })]
    for (let i = 0; i < 4; i++) palm.push(tube([V((i - 1.5) * 0.0165 * w, y - 0.07 * w), V((i - 1.5) * 0.0175 * w, y - 0.1 * w, 0.006), V((i - 1.5) * 0.0165 * w, y - (0.122 - Math.abs(i - 1.4) * 0.008) * w, 0.016)], 0.0085 * w, head.skin, 5))
    palm.push(tube([V(-s * 0.024 * w, y - 0.025 * w), V(-s * 0.046 * w, y - 0.05 * w, 0.01), V(-s * 0.044 * w, y - 0.08 * w, 0.02)], 0.0098 * w, head.skin, 5))
    palm.push(shell([[y + 0.004, end + 0.003, end * 1.05 + 0.003], [y - 0.002, end + 0.003, end * 1.05 + 0.003]], { color: robe ? GOLD : soft ? cloth.trim : '#ffffff', steps: 2, sides: 18 }))
    put(elbow, palm)
    joint('hand' + side, elbow, 0, -fore - 0.045 * hand)
  }

  /* Chân: đùi, cẳng chân, giày */
  const bare = dress === 'blazer', q = b.leg, tone = bare ? head.skin : trousers, slim = bare ? 0.62 : 0.9
  for (const [side, s] of [['L', 1], ['R', -1]]) {
    const leg = joint('leg' + side, root, s * b.hip[0] * 0.5, hip), shin = joint('knee' + side, leg, 0, knee - hip)
    put(leg, [shell([[0.03, q * 0.9, q * 1.1], [-0.1 * hip, q, q * 1.15], [knee - hip, q * slim * 0.8, q * slim * 0.86], [knee - hip - 0.04, q * 0.4, q * 0.4]], { color: tone, steps: 14, sides: 18 })])
    const foot = kid ? 0.72 : bare ? 0.86 : 1, cuff = bare ? q * 0.36 : q * 0.92
    const shoe = shell([[0, 0.043 * foot, 0.115 * foot, 0.045 * foot], [0.02, 0.046 * foot, 0.12 * foot, 0.045 * foot], [0.05 * foot, 0.036 * foot, 0.08 * foot, 0.02 * foot], [0.078 * foot, 0.026 * foot, 0.036 * foot, -0.012]], { color: shoes, steps: 10, sides: 24 }).translate(0, -knee, 0)
    put(shin, [shell([[0.03, q * slim * 0.7, q * slim * 0.76], [-0.03, q * slim * 0.8, q * slim * 0.86], [-knee * 0.4, bare ? q * 0.56 : q * 0.8, bare ? q * 0.66 : q * 0.88], [-knee + (bare ? 0.06 : 0.035), cuff, cuff]], { color: tone, steps: 14, sides: 18 }), shoe])
  }
  rig.g = g
  rig.hip = hip
  rig.thick = b.leg
  /* Dáng ngồi của tà áo và váy: phủ dọc theo đùi rồi buông xuống ở đầu gối */
  rig.drape = []
  for (const name of ['front', 'back']) for (const m of rig[name]?.children ?? []) {
    const p = m.geometry.attributes.position, low = hip - waist, thigh = hip - knee, seat = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) {
      const s = Math.max(0, low - p.getY(i)), z = p.getZ(i)
      let y = Math.max(p.getY(i), low), q = 0, a = 0
      if (name === 'back') { y -= Math.min(s, 0.05); q = -Math.min(s, 0.1) * 0.4 }
      else for (let k = 0; k < 40; k++) {
        const u = ((k + 0.5) / 40) * s
        a = (Math.PI / 2) * smoothstep(u, 0, 0.07) * (1 - smoothstep(u, thigh - 0.03, thigh + 0.07))
        y -= (Math.cos(a) * s) / 40
        q += (Math.sin(a) * s) / 40
      }
      if (name === 'front') { const u = s; a = (Math.PI / 2) * smoothstep(u, 0, 0.07) * (1 - smoothstep(u, thigh - 0.03, thigh + 0.07)) }
      seat.set([p.getX(i), y + z * Math.sin(a), q + z * Math.cos(a)], i * 3)
    }
    const sat = m.geometry.clone()
    sat.setAttribute('position', new THREE.BufferAttribute(seat, 3))
    sat.computeVertexNormals()
    m.geometry.morphAttributes = { position: [sat.attributes.position], normal: [sat.attributes.normal] }
    m.updateMorphTargets()
    m.frustumCulled = false
    rig.drape.push(m)
  }
  return rig
}

/* Đặt bàn tay vào điểm to (hệ của thân trên), khuỷu hướng về phía pole */
const s0 = V(0, 0), dir = V(0, 0), side = V(0, 0), mid = V(0, 0), qa = new THREE.Quaternion(), qb = new THREE.Quaternion()
function reach(rig, k, to, pole) {
  const arm = rig['arm' + k], [a, b] = rig.reach
  s0.copy(arm.position)
  dir.copy(to).sub(s0)
  const d = clamp(dir.length(), 0.05, (a + b) * 0.998)
  dir.normalize()
  const x = (a * a - b * b + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x))
  side.copy(pole).addScaledVector(dir, -pole.dot(dir)).normalize()
  mid.copy(dir).multiplyScalar(x).addScaledVector(side, h)
  arm.quaternion.copy(qa.setFromUnitVectors(DOWN, side.copy(mid).normalize()))
  dir.multiplyScalar(d).sub(mid).normalize()
  rig['elbow' + k].quaternion.copy(qa.invert()).multiply(qb.setFromUnitVectors(DOWN, dir))
}

/* Giỏ quà Tết: giỏ mây đan, rượu, trà, hộp mứt, cam quýt, nơ đỏ */
function giftBasket() {
  const weave = p => new THREE.Color((Math.floor(p.y / 0.018 + 50) + Math.floor((Math.atan2(p.x, p.z) / TURN) * 28 + 50)) % 2 ? '#c98f45' : '#8f5a24')
  const parts = [
    shell([[0, 0.12, 0.085], [0.05, 0.145, 0.1], [0.115, 0.165, 0.115]], { color: weave, steps: 14, sides: 56 }),
    shell([[0.1, 0.16, 0.11], [0.101, 0.002, 0.002]], { color: '#f6dfa0', steps: 2 }),
    dye(new THREE.TorusGeometry(1, 0.075, 8, 40).rotateX(Math.PI / 2).scale(0.166, 0.14, 0.117).translate(0, 0.118, 0), '#a86c2c'),
    tube(Array.from({ length: 9 }, (_, i) => V(-Math.cos((i / 8) * Math.PI) * 0.158, 0.115 + Math.sin((i / 8) * Math.PI) * 0.27)), 0.0095, '#a86c2c', 28),
  ]
  /* Chai rượu */
  parts.push(shell([[0.09, 0.03, 0.03], [0.22, 0.031, 0.031], [0.255, 0.013, 0.013], [0.3, 0.012, 0.012], [0.31, 0.002, 0.002]], { color: p => new THREE.Color(p.y > 0.258 ? GOLD : p.y > 0.13 && p.y < 0.2 ? '#fff1cf' : '#4a0d16'), steps: 26 }).translate(-0.045, 0, -0.03))
  /* Hộp trà, hộp mứt */
  parts.push(shell([[0.09, 0.036, 0.036], [0.215, 0.036, 0.036], [0.216, 0.038, 0.038], [0.24, 0.038, 0.038], [0.241, 0.002, 0.002]], { color: p => new THREE.Color(p.y > 0.21 || (p.y > 0.13 && p.y < 0.145) ? GOLD : RED), steps: 30 }).translate(0.045, 0, -0.03))
  parts.push(bar(0.075, 0.11, 0.04, 0.108, 0.15, 0, '#d8232a'), bar(0.077, 0.012, 0.042, 0.108, 0.16, 0, GOLD), bar(0.06, 0.09, 0.04, -0.112, 0.14, 0, '#1f7a4d'), bar(0.062, 0.012, 0.042, -0.112, 0.15, 0, GOLD))
  for (const [x, y, z] of [[-0.075, 0.13, 0.055], [-0.015, 0.135, 0.065], [0.048, 0.13, 0.055], [-0.045, 0.172, 0.045], [0.018, 0.175, 0.045]]) parts.push(ball(x, y, z, 0.034, 0.031, 0.034, '#ff8a1c'), ball(x, y + 0.031, z, 0.008, 0.005, 0.008, '#3f7a33'))
  /* Nơ */
  for (const s of [-1, 1]) parts.push(ball(s * 0.042, 0.07, 0.118, 0.042, 0.025, 0.016, '#e8242a', s * 0.35), tube([V(0, 0.065, 0.12), V(s * 0.025, 0.03, 0.125), V(s * 0.04, -0.015, 0.118)], 0.008, '#e8242a', 6))
  parts.push(ball(0, 0.07, 0.128, 0.016, 0.016, 0.012, GOLD))
  return fuse(parts)
}
/* Đôi bánh tét và cặp bánh chưng buộc lạt để xách tay; gốc ở quai xách */
const hangingTet = () => fuse([
  ...[-1, 1].flatMap(s => small(tet(0, 0, 0, 0), 0.46).map(g => g.rotateZ(Math.PI / 2 + s * 0.07).translate(s * 0.052, -0.3, 0))),
  ...[-1, 1].map(s => tube([V(0, 0), V(s * 0.02, -0.06), V(s * 0.045, -0.13)], 0.0045, '#e6d59a', 6)), ...[-1, 1].map(s => dye(new THREE.TorusGeometry(0.047, 0.012, 8, 18).rotateX(Math.PI / 2).scale(1, 2.2, 1).translate(s * 0.052, -0.3, 0), RED)),
])
const hangingChung = () => fuse([
  ...[0, 1].flatMap(i => small(chung(0, 0, 0, i * 0.06), 0.4).map(g => g.translate(0, -0.27 + i * 0.086, 0))),
  ...[-1, 1].flatMap(s => [tube([V(0, 0), V(s * 0.03, -0.07), V(s * 0.05, -0.145)], 0.0045, '#e6d59a', 6)]),
])
const envelopes = () => fuse([-1, 1].flatMap(s => [bar(0.055, 0.095, 0.004, 0, 0, 0, '#dc1c22'), bar(0.057, 0.006, 0.005, 0, 0.018, 0, GOLD), ball(0, -0.012, 0.003, 0.013, 0.013, 0.003, GOLD)].map(g => g.rotateZ(s * 0.24).translate(s * 0.022, -0.035, s * 0.006))))
/* Cành đào nhỏ cho bé gái */
const sprig = () => {
  const parts = [tube([V(0, -0.1), V(0.01, 0.06), V(-0.02, 0.2), V(0.02, 0.33)], 0.0055, '#5a3524'), tube([V(0, 0.09), V(0.05, 0.16), V(0.07, 0.24)], 0.004, '#5a3524'), tube([V(-0.01, 0.15), V(-0.06, 0.21), V(-0.075, 0.27)], 0.004, '#5a3524')]
  for (const [x, y, z] of [[0.02, 0.33, 0], [-0.015, 0.25, 0.01], [0.07, 0.24, 0], [0.045, 0.165, 0.012], [-0.075, 0.27, 0], [-0.05, 0.2, 0.012], [0.005, 0.12, 0.014]]) {
    for (let i = 0; i < 5; i++) { const a = (i / 5) * TURN; parts.push(ball(x + Math.cos(a) * 0.015, y + Math.sin(a) * 0.015, z, 0.013, 0.013, 0.005, '#ff7fa6')) }
    parts.push(ball(x, y, z + 0.004, 0.006, 0.006, 0.005, '#ffd75a'))
  }
  return fuse(parts)
}

/* Vị trí trong nhóm: x, z, hướng nhìn. Ông bà đứng bên phải, con cháu đến từ bên trái */
const PLACES = { ong: [1.62, -0.2, -0.62], ba: [0.98, -0.42, -0.5], trai: [0.42, 1.05, 1], gai: [-0.42, 1.25, 0.9], me: [-0.62, -0.42, 0.62], cha: [-1.32, -0.18, 0.72] }
const SCALE = 1.28, OUT = V(-4, 0, -0.5)

/* Lời thoại, tính bằng giây từ lúc con cháu bước tới nơi */
const LINES = [
  [1.8, 5.8, 'trai', 'Cháu chúc ông bà năm mới mạnh khỏe, sống lâu trăm tuổi ạ!'],
  [6.2, 10, 'gai', 'Cháu chúc ông bà luôn vui vẻ, an khang ạ!'],
  [10.6, 15, 'ba', 'Ông bà cảm ơn các cháu! Chúc hai đứa hay ăn chóng lớn, học giỏi nhé!'],
  [15.4, 19.4, 'ong', 'Chúc cả nhà mình năm mới an khang, vạn sự như ý!'],
]
const TALK = LINES.at(-1)[1] + 0.6

/* Chuyện trò khi đã ngồi vào bàn, tính bằng giây từ lúc mọi người ngồi xong; nói hết thì chỉ còn cử chỉ */
const CHAT = [
  [0.8, 4.6, 'ba', 'Vào đây uống chén trà, ăn miếng mứt gừng cho ấm nào!'],
  [5.2, 8, 'cha', 'Con mời ba mẹ dùng trà ạ!'],
  [8.8, 12, 'ong', 'Năm qua hai đứa học hành ra sao, kể ông nghe!'],
  [12.6, 15.4, 'gai', 'Cháu được cô khen hoài luôn ạ!'],
  [16, 18.8, 'trai', 'Cháu cũng được học sinh giỏi đó ông!'],
  [19.6, 23, 'me', 'Cả nhà mình sum vầy thế này là vui nhất!'],
]

/* Đường đi theo màn ngang và màn dọc: table là chỗ kê bàn, stand là chỗ đứng đặt quà, gift là chỗ quà nằm trên gò đất,
   via là các điểm vòng qua trước khi tới ghế của mình */
/* Chỗ đặt tay khi cầm quà */
const HOLD = { trai: [0.1, 0.11, 0.2], gai: [0.02, 0.095, 0.163], me: [0.27, -0.13, 0.12], cha: [0.165, 0.09, 0.27] }
const mound = (x, z) => 0.55 * Math.sqrt(1 - (x / 2.7) ** 2 - (z / 1.9) ** 2)
const ROUTES = {
  wide: {
    table: [-4.5, -2.65],
    trai: { stand: [-2.95, 0.8], gift: [-2.1, 0.5], via: [[-3.65, -1.35]] },
    gai: { stand: [-3.1, 0.1], gift: [-2.32, 0.02], via: [[-3.7, -1.3]] },
    me: { stand: [-2.75, -1.3], gift: [-2.12, -0.85], via: [[-4.2, -1.3], [-5.25, -1.5]] },
    cha: { stand: [-3.05, -0.65], gift: [-2.4, -0.42], via: [[-4.2, -1.2], [-5.25, -1.5]] },
    ong: { via: [[-2.5, -2.7], [-2.85, -3.42]] },
    ba: { via: [[-2.7, -2.5], [-2.85, -3.42]] },
  },
  tall: {
    table: [1.7, 3.15],
    trai: { stand: [-0.2, 2.5], gift: [-0.2, 1.62], via: [[0, 4.3], [2.5, 4.4]] },
    gai: { stand: [-0.8, 2.6], gift: [-0.8, 1.5], via: [[-0.4, 4.2], [2.5, 4.4]] },
    me: { stand: [-1.75, 2.05], gift: [-1.3, 1.25], via: [[-0.6, 3.6], [0.85, 4.35]] },
    cha: { stand: [-2.95, 0.8], gift: [-2.15, 0.4], via: [[-1.6, 2.6], [-0.5, 3.6], [0.85, 4.35]] },
    ong: { via: [[0.5, 2.25]] },
    ba: { via: [[-0.2, 2.3], [0.5, 2.25]] },
  },
}

/* Gia đình đi chúc Tết: con cháu bước vào, cúi chào, ông bà gật đầu và mừng tuổi */
export function createFamily(calm) {
  const crowd = new THREE.Group(), guests = new THREE.Group(), stuff = plainStuff(SETS.day), tan = '#e9b48c', fair = '#f3c6a2'
  const people = {
    ong: createPerson(stuff, { tall: 1.6, face: 0.275, build: 'man', dress: 'aodai', cloth: brocade('#1d3c7c', '#d9a83a', 'tho'), trousers: '#f4efe2', shoes: '#1a1412', head: { skin: '#dba57c', hair: '#e9e6df', brow: '#f4f1ea', style: 'short', old: true, wrap: '#18264f' }, wear: ['turban', 'beard'] }),
    ba: createPerson(stuff, { tall: 1.5, face: 0.265, build: 'woman', dress: 'aodai', cloth: brocade('#7a1638', '#e2b04a', 'tho'), trousers: '#f7efe0', shoes: '#5a1020', head: { skin: '#e3b088', hair: '#c9c5bf', brow: '#9b948c', style: 'bun', old: true, wrap: '#5c0f2c' }, wear: ['halo', 'pearls', 'earrings'] }),
    cha: createPerson(stuff, { tall: 1.72, face: 0.275, build: 'man', dress: 'suit', cloth: { main: '#2b3d63', lapel: '#1c2a48', inner: '#ffffff', tie: '#c4161c' }, trousers: '#26365a', shoes: '#17100d', head: { skin: tan, hair: '#1d1512', style: 'short' } }),
    me: createPerson(stuff, { tall: 1.6, face: 0.265, build: 'woman', dress: 'blazer', cloth: { main: '#f6e8d2', lapel: '#e4cfae', inner: '#0f7a68' }, shoes: '#d9a26a', head: { skin: fair, hair: '#2a1812', style: 'long', lips: '#c92f3a' }, wear: ['pearls', 'earrings'] }),
    trai: createPerson(stuff, { tall: 1.16, face: 0.24, build: 'kid', dress: 'aodai', cloth: brocade('#cf1f25', '#ffc94d', 'tho'), trousers: '#fff6e6', shoes: '#7a0f14', head: { skin: fair, hair: '#1d1512', style: 'short', wrap: '#b3151b' }, wear: ['turban'] }),
    gai: createPerson(stuff, { tall: 1.02, face: 0.235, build: 'kid', dress: 'aodai', cloth: brocade('#ffc23a', '#e8413c', 'hoa'), trousers: '#fff3ea', shoes: '#d8232a', head: { skin: '#f8cfae', hair: '#241510', style: 'pair', lips: '#d8443f' } }),
  }
  const shade = new THREE.MeshBasicMaterial({ color: 0x03100a, transparent: true, opacity: 0.38, depthWrite: false }), disc = new THREE.CircleGeometry(0.3, 20).rotateX(-Math.PI / 2)
  for (const p of Object.values(people)) {
    const shadow = new THREE.Mesh(disc, shade)
    shadow.position.y = 0.03
    p.g.add(shadow)
    p.g.scale.setScalar(SCALE)
    guests.add(p.g)
  }
  const table = createTable(stuff), carpet = new THREE.Mesh(new THREE.CircleGeometry(1, 32).rotateX(-Math.PI / 2).scale(1.75, 1, 1.35), shade)
  carpet.position.y = 0.04
  table.add(carpet)
  guests.add(table)
  const home = createReunion(calm)
  crowd.add(guests, home)
  const { ong, ba, cha, me, trai, gai } = people
  const give = (parent, geo, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, stuff); m.position.set(x, y, z); parent.add(m); return m }
  const basket = give(cha.spine, giftBasket(), 0, 0.02, 0.3), cake = give(trai.spine, fuse(small(chung(0, 0, 0, 0), 0.42)), 0, 0.12, 0.23)
  cake.rotation.x = 0.45
  const tetGift = give(me.root, hangingTet()), chungGift = give(me.root, hangingChung()), money = give(ba.handR, envelopes()), branch = give(gai.spine, sprig(), 0.02, 0.13, 0.17)
  branch.rotation.set(0.25, 0, -0.25)
  /* Gậy trúc của ông */
  const cane = give(ong.root, fuse([tube([V(0, 0), V(0.004, 0.4), V(0, 0.8)], 0.013, '#7a4a20'), tube([V(0, 0.8), V(0, 0.85, 0.02), V(0, 0.86, 0.07), V(0, 0.83, 0.1)], 0.014, '#5c3515'), ...[0.2, 0.42, 0.63].map(y => ball(0, y, 0, 0.017, 0.008, 0.017, '#5c3515'))]), -0.3, 0, 0.2)

  const L = V(0.4, -1, -0.6), R = V(-0.4, -1, -0.6), to = V(0, 0), hold2 = V(0, 0), at = V(0, 0)
  /* Đưa tay tới đích; khi ngồi thì đặt lên đùi, lúc nói thì tay phải diễn tả */
  const rest = V(0, 0), hand = (p, k, target, pole) => {
    const m = movers.find(o => o.p === p), s = k === 'L' ? 1 : -1, sit = smoothstep(m.sat, 0, 1), g = m.talk * (s < 0 ? 1 : 0.45)
    rest.set(s * (m.kid ? 0.065 : 0.1), m.kid ? -0.03 : -0.05, m.kid ? 0.18 : 0.28)
    rest.x += s * g * (0.07 + Math.sin(clock * 3.1) * 0.03)
    rest.y += g * (m.kid ? 0.13 : 0.17) + Math.sin(clock * 4.3) * 0.03 * g
    reach(p, k, target.lerp(rest, sit), pole)
  }
  const spot = { x: 0, z: 0 }
  let clock = 0, walk = calm ? 1 : 0, wait = 1.2, story = 0, chat = 0, route = ROUTES.wide
  const between = (a, b) => smoothstep(story, a, a + 0.8) * (1 - smoothstep(story, b, b + 0.9))

  /* Ông bà vào bàn trước, con cháu lần lượt đi đặt quà rồi vào sau. gifts: [món đang cầm, góc xoay khi đặt xuống, độ cao, lệch x, lệch z],
     pace là tốc độ đi, deep là độ khom người, sat là mức đã ngồi xuống (0 đứng, 1 ngồi) */
  const flat = -Math.PI / 2
  const movers = [
    { name: 'trai', gifts: [[cake, [0, 0.5, 0], 0.06, 0, 0]], delay: 1.6, pace: 1, deep: 1 },
    { name: 'gai', gifts: [[branch, [-1.35, 0, 0.7], 0.04, 0, 0]], delay: 2.4, pace: 0.95, deep: 1 },
    { name: 'me', gifts: [[tetGift, [flat, 0, 0], 0.07, -0.13, -0.38], [chungGift, [flat, 0, 0], 0.1, 0.16, -0.36]], delay: 3.2, pace: 0.8, deep: 0.75 },
    { name: 'cha', gifts: [[basket, [0, 1.1, 0], 0, 0, 0]], delay: 4.2, pace: 0.85, deep: 1 },
    { name: 'ba', gifts: [], delay: 0, pace: 0.62, deep: 0 },
    { name: 'ong', gifts: [], delay: 0.7, pace: 0.6, deep: 0 },
  ].map(k => ({ ...k, p: people[k.name], kid: k.name === 'trai' || k.name === 'gai', mode: 'greet', leg: 0, sat: 0, talk: 0, look: 0, x: 0, z: 0, face: 0, v: 0, step: 0, left: 0, down: 0, free: 0, goal: [0, 0],
    gifts: k.gifts.map(([gift, lay, lift, dx, dz]) => ({ gift, lift, dx, dz, lay: new THREE.Quaternion().setFromEuler(new THREE.Euler(...lay)), parent: gift.parent, at: gift.position.clone(), turn: gift.quaternion.clone() })) }))
  /* Sáng nào cũng đi chúc Tết lại từ đầu */
  const restart = () => {
    walk = calm ? 1 : 0
    wait = 1.2
    story = 0
    chat = 0
    for (const k of movers) {
      Object.assign(k, { mode: 'greet', leg: 0, sat: 0, talk: 0, look: 0, v: 0, left: 0, down: 0, free: 0 })
      for (const h of k.gifts) {
        h.parent.add(h.gift)
        h.gift.position.copy(h.at)
        h.gift.quaternion.copy(h.turn)
        h.gift.scale.setScalar(1)
      }
    }
  }
  const letGo = k => k.gifts.forEach(h => { if (h.gift.parent !== guests) guests.attach(h.gift) })
  /* Ghế của từng người ngoài sân, ahead là khoảng đứng phía trước ghế */
  const chairAt = (k, ahead = 0) => {
    const [x, z, face] = CHAIRS[k.name]
    return [route.table[0] + x + Math.sin(face) * ahead, route.table[1] + z + Math.cos(face) * ahead]
  }
  /* Cho ngồi ngay vào bàn, không diễn đoạn đi */
  const settle = k => { letGo(k); Object.assign(k, { mode: 'sit', sat: 1, free: 1, down: 0, v: 0, face: CHAIRS[k.name][2] }) }
  /* Bước về phía đích, chỉ tiến khi đã quay mặt đúng hướng; trả về true khi tới nơi */
  const stroll = (k, dt, speed, near = 0.12) => {
    const dx = k.goal[0] - k.x, dz = k.goal[1] - k.z, d = Math.hypot(dx, dz), there = d < near
    const turning = k.kid ? 5 : 2.6, off = Math.atan2(Math.sin(Math.atan2(dx, dz) - k.face), Math.cos(Math.atan2(dx, dz) - k.face))
    if (!there) k.face += clamp(off, -turning * dt, turning * dt)
    k.v = damp(k.v, there && near < 0.2 ? 0 : speed * Math.max(0.12, Math.cos(off)) * (near > 0.2 ? 1 : Math.min(1, d * 2 + 0.25)), 5, dt)
    if (!there) { k.x += (dx / d) * k.v * dt; k.z += (dz / d) * k.v * dt }
    k.step += k.v * dt * (k.kid ? 7 : 5.6)
    return there
  }
  const turnTo = (k, x, z, dt) => {
    const want = Math.atan2(x - k.x, z - k.z), off = Math.atan2(Math.sin(want - k.face), Math.cos(want - k.face))
    k.face += off * Math.min(1, dt * 5)
  }
  const act = (k, dt) => {
    const way = route[k.name]
    if (k.mode === 'greet') {
      const [px, pz, face] = PLACES[k.name]
      Object.assign(k, { x: spot.x + px, z: spot.z + pz, face })
      if (story < TALK + k.delay) return
      if (calm) return settle(k)
      k.leg = 0
      k.mode = way.stand ? 'carry' : 'go'
    }
    if (k.mode === 'carry') { k.goal = way.stand; if (stroll(k, dt, k.pace)) { k.mode = 'drop'; k.left = 2.4 } }
    if (k.mode === 'drop') {
      /* Khom người, thả quà ở nửa chừng rồi đứng dậy */
      k.left -= dt
      k.v = damp(k.v, 0, 6, dt)
      turnTo(k, ...way.gift, dt)
      k.down = Math.sin(clamp(1 - k.left / 2.4, 0, 1) * Math.PI) ** 0.8 * k.deep
      if (k.left < 1.2) letGo(k)
      if (k.left < 0) { k.mode = 'go'; k.down = 0 }
    }
    if (k.mode === 'go') {
      const last = k.leg >= way.via.length
      k.goal = last ? chairAt(k, 0.36) : way.via[k.leg]
      if (stroll(k, dt, k.pace, last ? 0.12 : 0.3)) { if (last) k.mode = 'sit'; else k.leg++ }
    }
    if (k.mode === 'sit') {
      /* Xoay lưng về phía ghế rồi mới hạ người */
      const face = CHAIRS[k.name][2], off = Math.atan2(Math.sin(face - k.face), Math.cos(face - k.face))
      k.v = damp(k.v, 0, 8, dt)
      k.face += off * Math.min(1, dt * 5)
      if (Math.abs(off) < 0.25) k.sat = Math.min(1, k.sat + dt / 1.3)
      const [x, z] = chairAt(k, 0.36 * (1 - smoothstep(k.sat, 0, 0.8))), soft = Math.min(1, dt * 6)
      k.x += (x - k.x) * soft
      k.z += (z - k.z) * soft
    }
    /* Không đi xuyên qua nhau */
    if (k.mode === 'carry' || k.mode === 'go') for (const o of movers) {
      const dx = k.x - o.x, dz = k.z - o.z, d = Math.hypot(dx, dz) || 1
      if (o !== k && o.mode !== 'greet' && o.mode !== 'sit' && d < 0.42) { k.x += (dx / d) * dt * 0.7; k.z += (dz / d) * dt * 0.7 }
    }
    for (const h of k.gifts) if (h.gift.parent === guests) {
      const [x, z] = way.gift, soft = Math.min(1, dt * 7)
      h.gift.position.lerp(at.set(x + h.dx, mound(x + h.dx, z) + h.lift, z + h.dz), soft)
      h.gift.quaternion.slerp(h.lay, soft)
    }
    if (k.gifts[0]?.gift.parent === guests) k.free = damp(k.free, 1, 4, dt)
  }

  crowd.userData = {
    /* Tâm nhóm trên mặt đất, đổi theo khung nhìn ngang hay dọc */
    place(x, z, wide) {
      spot.x = x
      spot.z = z
      home.position.set(x + (wide ? -0.15 : 0.95), height(x, z), z + (wide ? -0.15 : 0))
      const next = wide ? ROUTES.wide : ROUTES.tall
      const moved = next !== route
      route = next
      table.position.set(route.table[0], height(...route.table), route.table[1])
      if (moved) for (const k of movers) if (k.mode !== 'greet') settle(k)
    },
    /* Nửa ngày là lúc đổi cảnh: nhóm bên bếp lửa tan dần rồi nhóm chúc Tết hiện ra */
    setDay(d) {
      SETS.day.warm.value = 1 - d
      SETS.day.show.value = smoothstep(d, 0.5, 0.64)
      SETS.night.show.value = 1 - smoothstep(d, 0.36, 0.5)
      const dawn = SETS.day.show.value > 0
      if (dawn && !guests.visible) restart()
      guests.visible = dawn
      home.visible = SETS.night.show.value > 0
      shade.opacity = 0.38 * SETS.day.show.value
      home.userData.fade(SETS.night.show.value)
    },
    uniforms: home.userData.uniforms,
    /* Câu đang nói; đặt out vào điểm ngay trên đầu người nói, top vào điểm cao hơn đầu người lớn để bóng không che mặt ai */
    speech(out, top) {
      const now = chat || story, said = ([a, b]) => now >= a && now < b
      const line = walk < 1 || !guests.visible ? null : (chat ? CHAT : LINES).find(said)
      if (!line) return null
      people[line[2]].head.localToWorld(out.set(0, 1.3, 0))
      top.set(out.x, chat ? out.y : Math.max(out.y, height(spot.x, spot.z) + 2.5), out.z)
      return line[3]
    },
    /* hold: đang mở bao thì tạm dừng lời thoại, xong mới nói tiếp */
    update(t, dt, hold) {
      if (home.visible) home.userData.update(t)
      if (!guests.visible) return
      clock = calm ? 0 : t
      wait -= dt
      if (wait < 0) walk = Math.min(1, walk + dt / 6.5)
      if (walk === 1 && !(hold && story < TALK)) story += dt
      if (walk === 1) movers.forEach(k => act(k, dt))
      const seated = movers.every(k => k.sat === 1)
      if (seated && !(hold && chat < CHAT.at(-1)[1])) chat += dt
      /* Người đang nói: theo lời thoại, hết lời thì lần lượt đổi người */
      const line = CHAT.find(([a, b]) => chat >= a && chat < b), turnOf = Math.floor(chat / 3.6)
      const talker = !seated ? null : line ? line[2] : chat > CHAT.at(-1)[1] ? movers[(turnOf * 5 + Math.floor(turnOf / 6)) % 6].name : null
      for (const k of movers) {
        k.talk = damp(k.talk, k.name === talker ? 1 : 0, 4, dt)
        /* Người nghe nhìn người nói, người nói nhìn người đối diện */
        const [tx, tz] = CHAIRS[talker === null ? 'ong' : k.name !== talker ? talker : { ong: 'gai', ba: 'me', cha: 'ong', me: 'trai', trai: 'ong', gai: 'ba' }[k.name]], [x, z, face] = CHAIRS[k.name]
        const to = Math.atan2(tx - x, tz - z) - face
        k.look = damp(k.look, k.sat === 1 && (tx !== x || tz !== z) ? clamp(Math.atan2(Math.sin(to), Math.cos(to)), -1, 1) : 0, 3, dt)
      }
      Object.entries(people).forEach(([name, p], i) => {
        const [px, pz, face] = PLACES[name], old = p === ong || p === ba, mover = movers.find(k => k.p === p), kid = mover?.kid
        /* Con cháu đi vào lệch nhịp nhau, giảm bước khi gần tới nơi */
        const far = old ? 0 : 1 - smoothstep(walk, 0, 0.88 + (i % 3) * 0.06)
        let going = old || walk === 0 || walk === 1 ? 0 : clamp(Math.min(far * 9, (1 - far) * 12 + 0.25), 0, 1)
        let x = spot.x + px + OUT.x * far, z = spot.z + pz + OUT.z * far, turn = lerp(face, Math.atan2(-OUT.x, -OUT.z), going), step = t * (kid ? 9.5 : 6.6) + i * 1.3
        const roam = mover && walk === 1 && mover.mode !== 'greet'
        if (roam) { x = mover.x; z = mover.z; turn = mover.face; step = mover.step; going = Math.min(kid ? 1.25 : 1, mover.v / (kid ? 0.9 : 0.75)) }
        const down = mover.down, sit = smoothstep(mover.sat, 0, 1), talk = mover.talk, laugh = calm ? 0 : sit * Math.max(0, Math.sin(t * 0.43 + i * 1.9) - 0.82) * Math.sin(t * 13)
        p.g.position.set(x, lerp(height(x, z), table.position.y, sit) + Math.abs(Math.cos(step)) * 0.022 * going, z)
        p.g.rotation.y = turn
        p.root.position.y = -0.149 * p.hip * down + (CHAIRS[name][3] / SCALE + p.thick - p.hip) * sit
        for (const m of p.drape) m.morphTargetInfluences[0] = sit

        /* Con cháu cúi chào một lần khi tới nơi, ông bà gật đầu cảm ơn một lần */
        const bow = old ? between(10.6, 11.4) * 0.13 : between(0.2, 1.2) * (kid ? 0.55 : 0.34)
        const breath = calm ? 0 : Math.sin(t * 1.6 + i), glance = calm ? 0 : Math.sin(t * 0.5 + i * 2) * 0.12
        p.spine.rotation.set(bow + down * 0.8 + Math.sin(sit * Math.PI) * 0.35 + (old ? 0.09 : 0.01) + sit * 0.04 + talk * 0.05 + laugh * 0.12 + breath * 0.008, Math.sin(step) * 0.05 * going + mover.look * 0.25, 0)
        p.head.rotation.set(bow * 0.35 + (old ? 0.06 : kid ? (roam ? 0 : -0.14 * (1 - bow)) : 0.03) + breath * 0.012 + laugh * 0.2 + talk * Math.sin(t * 4.6) * 0.05 * (calm ? 0 : 1), glance * (1 - sit * 0.6) + mover.look * 0.75, Math.sin(t * 0.7 + i) * 0.03)
        if (p.eyes) p.eyes.scale.y = Math.sin(t * 0.9 + i * 4) > 0.985 ? 0.15 : 1

        for (const [k, phase] of [['L', 0], ['R', Math.PI]]) {
          const s = Math.sin(step + phase)
          p['leg' + k].rotation.x = -s * 0.42 * going - 0.8 * down - (Math.PI / 2) * sit
          p['knee' + k].rotation.x = Math.max(0, Math.cos(step + phase)) * 0.7 * going + 0.95 * down + (Math.PI / 2 + (kid && !calm ? Math.sin(t * 3 + phase + i) * 0.22 - 0.1 : 0)) * sit
        }
        const sway = calm ? 0 : Math.sin(t * 1.3 + i) * 0.02
        if (p.front) p.front.rotation.x = (1 - sit) * (p === me ? sway * 0.5 - down * 0.7 : -Math.abs(Math.sin(step)) * 0.24 * going - 0.02 + sway + bow * 0.1 - down * 0.45)
        if (p.back) p.back.rotation.x = (1 - sit) * (Math.abs(Math.cos(step)) * 0.22 * going + 0.02 + sway)

        /* Tay ôm hoặc xách quà, đưa xuống khi khom người; đặt xong thì vung tự nhiên theo bước */
        if (!HOLD[name]) return
        const [cx, cy, cz] = HOLD[name], [fx, fy, fz, wide] = kid ? [0.165, -0.12, 0.04, 0.13] : [0.25, -0.15, 0.05, 0.17]
        for (const [k, s, pole] of [['L', 1, L], ['R', -1, R]]) {
          const swing = -Math.sin(step + (s > 0 ? 0 : Math.PI)) * going
          to.set(p === gai ? 0.01 + s * 0.02 : s * cx, cy + (p === gai ? s * 0.025 : 0) - down * 0.06, cz + down * 0.1)
          hand(p, k, to.lerp(hold2.set(s * fx, fy + Math.abs(swing) * 0.04, fz + swing * wide), mover.free), pole)
        }
      })

      /* Bánh mẹ xách luôn treo thẳng đứng dưới bàn tay */
      for (const [k, s, gift] of [['L', 1, tetGift], ['R', -1, chungGift]]) {
        if (gift.parent === guests) continue
        me.g.updateWorldMatrix(true, true)
        gift.position.copy(me.root.worldToLocal(me['hand' + k].getWorldPosition(at)))
        gift.rotation.z = calm ? 0 : Math.sin(t * 2.1 + s) * 0.05
      }
      /* Bà đưa bao lì xì cho các cháu sau khi cháu chào, ông chống gậy và vẫy tay */
      const offer = between(10.8, 18)
      hand(ba, 'R', to.set(-0.1, 0.1 - offer * 0.04, 0.2 + offer * 0.2), R)
      hand(ba, 'L', to.set(lerp(0.03, 0.13, offer), 0.05, 0.17), L)
      const wave = walk < 1 ? 1 : Math.max(1 - smoothstep(story, 0, 0.8), between(15.4, 18.6))
      hand(ong, 'L', to.lerpVectors(hold2.set(0.2, -0.06, 0.2), at.set(0.36 + Math.sin(t * 6) * 0.05 * (calm ? 0 : 1), 0.45, 0.2), wave), L)
      /* Ông ngồi xuống thì dựa gậy vào tay ghế, bà cất bao lì xì đã phát */
      const seat = smoothstep(movers.find(k => k.p === ong).sat, 0, 1)
      cane.position.set(-0.27 - seat * 0.06, -ong.root.position.y, lerp(0.24, 0.3, seat))
      cane.rotation.x = -seat * 0.22
      money.visible = movers.find(k => k.p === ba).sat < 0.5
      ong.g.updateWorldMatrix(true, true)
      hand(ong, 'R', ong.spine.worldToLocal(cane.localToWorld(to.set(0, 0.85, 0.045))), R)
    },
  }
  return crowd
}

/* Chỗ ngồi quanh bếp: x, z, hướng nhìn */
const SEATS = { cha: [-1.78, 0.4, 1.25], me: [-1.68, -0.52, 0.85], gai: [-1.02, -1.08, 0.55], ba: [0.62, -0.92, -0.4], ong: [1.28, -0.45, -0.85], trai: [1.32, 0.62, -1.35] }

/* Đêm giao thừa: cả nhà mặc đồ thường ngày, ngồi ghế thấp quanh bếp canh nồi bánh chưng, bánh tét */
function createReunion(calm) {
  const g = new THREE.Group(), set = SETS.night, stuff = plainStuff(set), tan = '#e9b48c', fair = '#f3c6a2'
  const people = {
    ong: createPerson(stuff, { tall: 1.6, face: 0.275, build: 'man', dress: 'casual', cloth: { main: '#6b4a34', trim: '#54382a', buttons: true }, trousers: '#3b322e', shoes: '#2e211b', head: { skin: '#dba57c', hair: '#e9e6df', brow: '#f4f1ea', style: 'short', old: true }, wear: ['beard'] }),
    ba: createPerson(stuff, { tall: 1.5, face: 0.265, build: 'woman', dress: 'casual', cloth: { main: '#6d5a78', trim: '#574763', buttons: true }, trousers: '#2b2628', shoes: '#4a3328', head: { skin: '#e3b088', hair: '#c9c5bf', brow: '#9b948c', style: 'bun', old: true }, wear: ['shawl'] }),
    cha: createPerson(stuff, { tall: 1.72, face: 0.275, build: 'man', dress: 'casual', cloth: { main: '#5f7a6a', trim: '#4a6153' }, trousers: '#4a4640', shoes: '#33271f', head: { skin: tan, hair: '#1d1512', style: 'short' } }),
    me: createPerson(stuff, { tall: 1.6, face: 0.265, build: 'woman', dress: 'casual', cloth: { print: brocade('#b98a8f', '#e6cfc4', 'hoa', set), trim: '#a0747a' }, trousers: '#8d666c', shoes: '#6a4a3c', head: { skin: fair, hair: '#2a1812', style: 'long', lips: '#b9584f' } }),
    trai: createPerson(stuff, { tall: 1.16, face: 0.24, build: 'kid', dress: 'casual', cloth: { main: '#c9a24e', trim: '#8c6b2c', stripe: '#f0e2c0' }, trousers: '#4d5a70', shoes: '#3a3f4c', head: { skin: fair, hair: '#1d1512', style: 'short' } }),
    gai: createPerson(stuff, { tall: 1.02, face: 0.235, build: 'kid', dress: 'casual', cloth: { main: '#d59a94', trim: '#b5736e' }, trousers: '#8a7f95', shoes: '#7a5648', head: { skin: '#f8cfae', hair: '#241510', style: 'pair', lips: '#d8443f' } }),
  }
  const hearth = createHearth(lit(new THREE.MeshBasicMaterial({ vertexColors: true, color: 0xb8988a, side: THREE.DoubleSide }), set)), shade = new THREE.MeshBasicMaterial({ color: 0x03100a, transparent: true, opacity: 0.38, depthWrite: false }), disc = new THREE.CircleGeometry(0.36, 20).rotateX(-Math.PI / 2)
  g.add(hearth)
  for (const [name, p] of Object.entries(people)) {
    const [x, z, face] = SEATS[name], h = p.hip * 0.38, shadow = new THREE.Mesh(disc, shade), r = p.hip * 0.2
    /* Ghế đẩu gỗ thấp */
    const stool = [bar(r * 1.9, 0.028, r * 1.5, 0, h - 0.075, -0.02, '#8a5a32'), ...[-1, 1].flatMap(a => [-1, 1].map(c => bar(0.026, h - 0.09, 0.026, a * r * 0.78, (h - 0.09) / 2, c * r * 0.58 - 0.02, '#6d4526')))]
    p.g.add(new THREE.Mesh(fuse(stool), stuff), shadow)
    shadow.position.y = 0.03
    p.g.position.set(x, 0, z)
    p.g.rotation.y = face
    p.g.scale.setScalar(SCALE)
    p.root.position.y = h - p.hip
    for (const [k, s] of [['L', 1], ['R', -1]]) {
      p['leg' + k].rotation.set(-1.895, s * 0.14, 0, 'YXZ')
      p['knee' + k].rotation.x = 1.895
    }
    g.add(p.g)
  }
  const { ong, ba, cha, me, trai, gai } = people, L = V(0.7, -1, -0.4), R = V(-0.7, -1, -0.4), to = V(0, 0)
  const give = (parent, geo) => { const m = new THREE.Mesh(geo, stuff); parent.add(m); return m }
  /* Bố cời củi, ông cầm chén trà */
  const poker = give(cha.spine, fuse([tube([V(0, 0, -0.12), V(0, 0, 0.35), V(0.005, 0, 0.72)], 0.011, '#6b4526')]))
  const cup = give(ong.spine, fuse([shell([[0, 0.018, 0.018], [0.012, 0.03, 0.03], [0.05, 0.036, 0.036], [0.051, 0.03, 0.03], [0.045, 0.002, 0.002]], { color: p => new THREE.Color(p.y > 0.022 && p.y < 0.034 ? '#2f5f9e' : '#f4f1e8'), steps: 14, sides: 20 })]))

  g.userData = {
    uniforms: hearth.userData.uniforms,
    fade(k) { hearth.userData.uniforms.power.value = k; shade.opacity = 0.38 * k },
    update(t) {
      hearth.userData.update(t, calm)
      const move = calm ? 0 : 1
      Object.values(people).forEach((p, i) => {
        const breath = Math.sin(t * 1.5 + i * 1.7) * move
        p.spine.rotation.set((p === ong || p === ba ? 0.2 : 0.14) + breath * 0.012, 0, p === gai ? 0.1 : 0)
        /* Quay sang nhìn nhau trò chuyện, thỉnh thoảng gật gù */
        p.head.rotation.set(0.02 + breath * 0.02 + Math.max(0, Math.sin(t * 0.9 + i * 2.2) - 0.6) * Math.sin(t * 5) * 0.12 * move, (Math.sin(t * 0.33 + i * 2.1) * 0.32 + Math.sin(t * 0.71 + i) * 0.12) * move, p === gai ? 0.1 : Math.sin(t * 0.5 + i) * 0.04 * move)
        if (p.eyes) p.eyes.scale.y = Math.sin(t * 0.9 + i * 4) > 0.985 ? 0.15 : 1
      })
      const poke = Math.sin(t * 0.8) * 0.03 * move, sip = smoothstep(Math.sin(t * 0.35), 0.75, 0.95) * move, warm = Math.sin(t * 2.4) * 0.012 * move
      reach(cha, 'R', to.set(-0.1, 0.02, 0.33 + poke), R)
      poker.position.copy(to)
      poker.rotation.set(0.42, 0.12, 0)
      reach(cha, 'L', to.set(0.14, -0.06, 0.32), L)
      reach(ong, 'R', to.set(-0.07, lerp(0.06, 0.36, sip), lerp(0.29, 0.2, sip)), R)
      cup.position.copy(to).add(V(0.035, -0.01, 0.03))
      cup.rotation.x = -sip * 0.5
      reach(ong, 'L', to.set(0.13, -0.06, 0.31), L)
      /* Hơ tay bên bếp */
      for (const [p, lift] of [[ba, 0.04], [trai, 0.05]]) for (const [k, s, pole] of [['L', 1, L], ['R', -1, R]]) reach(p, k, to.set(s * (0.07 + warm), lift + s * warm, p === trai ? 0.27 : 0.36), pole)
      for (const [k, s, pole] of [['L', 1, L], ['R', -1, R]]) {
        reach(me, k, to.set(s * 0.05, -0.04, 0.31), pole)
        reach(gai, k, to.set(s * 0.045, 0.05 + warm * 0.5, 0.2), pole)
      }
    },
  }
  return g
}
