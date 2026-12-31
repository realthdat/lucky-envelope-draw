import * as THREE from 'three'
import { height } from './meadow.js'
import { drumMap } from './lixi.js'
import { canvasTexture } from './scene.js'

const { lerp, damp, smoothstep, clamp } = THREE.MathUtils
const rand = (a, b) => a + Math.random() * (b - a)
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
const SIDE = V(0, 0, 1)

/* Bộ xương: tên, xương cha, vị trí khớp ở tư thế đứng. Đầu dê hướng về +x */
const BONES = [
  ['body', null, V(0, 0.75)],
  ['neck', 'body', V(0.36, 0.82)], ['nape', 'neck', V(0.55, 1)], ['head', 'nape', V(0.67, 1.17)],
  ['jaw', 'head', V(0.7, 1.1)], ['earL', 'head', V(0.64, 1.21, 0.07)], ['earR', 'head', V(0.64, 1.21, -0.07)],
  ['eyes', 'head', V(0.746, 1.158)],
  ['tail', 'body', V(-0.5, 0.88)],
  ['armL', 'body', V(0.29, 0.68, 0.11)], ['shinL', 'armL', V(0.29, 0.43, 0.11)],
  ['armR', 'body', V(0.29, 0.68, -0.11)], ['shinR', 'armR', V(0.29, 0.43, -0.11)],
  ['hipL', 'body', V(-0.35, 0.7, 0.11)], ['hockL', 'hipL', V(-0.44, 0.39, 0.11)],
  ['hipR', 'body', V(-0.35, 0.7, -0.11)], ['hockR', 'hipR', V(-0.44, 0.39, -0.11)],
]
const ID = Object.fromEntries(BONES.map(([name], i) => [name, i]))

/* Đốm loang tự nhiên trên lông */
const blotch = p => Math.sin(p.x * 6.1 + 1.3 * Math.sin(p.y * 5)) + Math.sin(p.z * 9 + p.x * 3.7) * 0.8 + Math.sin(p.y * 8.3 + p.z * 4) * 0.6

/* Nặn một con dê: mọi phần gộp vào một lưới, mỗi đỉnh biết mình bám xương nào.
   grand: bản dê vàng nhiều chi tiết, dùng cho cảnh quay cận mặt */
function sculpt({ coat, spot, face, sock, horn, kid, far, grand }) {
  const pos = [], nor = [], col = [], bone = [], weight = [], index = []
  const C = c => new THREE.Color(c)
  const base = C(coat), patch = C(spot ?? coat), faceC = C(face), sockC = C(sock), hornC = C(horn), dark = C(grand ? '#5e1a10' : '#1c1411')
  const tmp = new THREE.Color(), tipC = C('#fff0b8')

  const push = (p, n, c, w) => {
    pos.push(p.x, p.y, p.z)
    nor.push(n.x, n.y, n.z)
    col.push(c.r, c.g, c.b)
    for (let i = 0; i < 4; i++) {
      bone.push(w[i] ? ID[w[i][0]] : 0)
      weight.push(w[i] ? w[i][1] : 0)
    }
    return pos.length / 3 - 1
  }

  /* Bọc da qua một chuỗi vòng: c là tâm, u và v là hai trục của vòng với bán kính a và b */
  const skin = (rings, sides, colorAt, weightAt, bend, carve) => {
    const P = [], tri = []
    rings.forEach(({ c, u, v, a, b }) => {
      for (let j = 0; j < sides; j++) {
        const t = (j / sides) * Math.PI * 2
        const p = c.clone().addScaledVector(u, Math.cos(t) * a).addScaledVector(v, Math.sin(t) * b)
        carve?.(p, c)
        P.push(p)
      }
    })
    for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides, [a, b, c, d] = [i * sides + j, i * sides + k, (i + 1) * sides + j, (i + 1) * sides + k]
      tri.push(a, c, b, b, c, d)
    }
    const first = P.push(rings[0].c.clone()) - 1, last = P.push(rings.at(-1).c.clone()) - 1, end = (rings.length - 1) * sides
    for (let j = 0; j < sides; j++) { const k = (j + 1) % sides; tri.push(first, j, k, last, end + k, end + j) }
    const N = P.map(() => V(0, 0)), e1 = V(0, 0), e2 = V(0, 0)
    for (let i = 0; i < tri.length; i += 3) {
      const [a, b, c] = [P[tri[i]], P[tri[i + 1]], P[tri[i + 2]]]
      e1.subVectors(b, a).cross(e2.subVectors(c, a))
      for (let k = 0; k < 3; k++) N[tri[i + k]].add(e1)
    }
    /* Nếu lưới bị lộn trong ra ngoài thì đảo lại */
    let out = 0
    rings.forEach((r, i) => { for (let j = 0; j < sides; j++) out += N[i * sides + j].dot(e2.subVectors(P[i * sides + j], r.c)) })
    const flip = out < 0 ? -1 : 1
    const ids = P.map((p, i) => {
      const r = Math.min(rings.length - 1, i >= P.length - 2 ? (i === first ? 0 : rings.length - 1) : Math.floor(i / sides))
      N[i].normalize().multiplyScalar(flip)
      bend?.(N[i], p)
      return push(p, N[i], colorAt(p, r, N[i]), weightAt(r, p))
    })
    for (let i = 0; i < tri.length; i += 3) index.push(ids[tri[i]], ids[tri[i + (flip > 0 ? 1 : 2)]], ids[tri[i + (flip > 0 ? 2 : 1)]])
    return { P, N, rings: rings.length, sides }
  }
  /* Bọc da dọc theo đường cong, bán kính đổi theo t */
  const sweep = (points, steps, sides, radius, color, w, flat = 1, ref) => {
    const curve = new THREE.CatmullRomCurve3(points)
    const rings = Array.from({ length: steps + 1 }, (_, i) => {
      const t = i / steps, d = curve.getTangent(t), u = d.clone().cross(ref ?? SIDE).normalize(), r = radius(t)
      return { c: curve.getPoint(t), u, v: u.clone().cross(d).normalize(), a: r * flat, b: r }
    })
    return skin(rings, sides, typeof color === 'function' ? color : () => color, () => w)
  }
  const blob = (c, r, sx, sy, sz, color, w) => skin(
    Array.from({ length: grand ? 14 : 7 }, (_, i, n = grand ? 14 : 7) => { const t = ((i + 0.5) / n) * Math.PI; return { c: c.clone().add(V(-Math.cos(t) * r * sx, 0)), u: V(0, 1), v: SIDE, a: Math.sin(t) * r * sy, b: Math.sin(t) * r * sz } }),
    grand ? 18 : 8, () => color, () => w)

  /* Lông: các sợi nhọn mọc từ mặt da, rủ về phía sau và xuống dưới */
  const hair = (at, n, dir, len, wide, color, w, end = grand ? color.clone().lerp(tipC, 0.45) : color) => {
    const across = dir.clone().cross(n).normalize().multiplyScalar(wide), tip = at.clone().addScaledVector(dir, len)
    const a = push(at.clone().add(across), n, color, w), b = push(at.clone().sub(across), n, color, w), c = push(tip, n, end, w)
    index.push(a, b, c, a, c, b)
  }

  /* Lọn lông dài của đàn dê: cong dần xuống, gốc sẫm ngọn sáng để nhìn ra độ dày */
  const lock = (at, n, dir, len, wide, color, w) => {
    const across = dir.clone().cross(n).normalize().multiplyScalar(wide), root = color.clone().multiplyScalar(0.7), end = color.clone().multiplyScalar(1.14)
    const mid = at.clone().addScaledVector(dir, len * 0.5), tip = mid.clone().addScaledVector(dir.clone().add(V(0, -0.55)).normalize(), len * 0.5)
    const [a, b, c, e, f] = [[at, 1, root], [at, -1, root], [mid, 0.8, color], [mid, -0.8, color], [tip, 0, end]].map(([p, k, tone]) => push(p.clone().addScaledVector(across, k), n, tone, w))
    index.push(a, b, c, b, e, c, c, e, f, a, c, b, b, c, e, c, f, e)
  }
  /* Lấy một điểm bất kỳ trên mặt da, giữa vòng from và vòng to */
  const pick = (hull, from, to) => {
    const r = rand(from, to), r0 = Math.floor(r), j = (Math.random() * hull.sides) | 0, k = (j + 1) % hull.sides, f = r - r0, g = Math.random()
    const mix = arr => arr[r0 * hull.sides + j].clone().lerp(arr[r0 * hull.sides + k], g).lerp(arr[(r0 + 1) * hull.sides + j].clone().lerp(arr[(r0 + 1) * hull.sides + k], g), f)
    return { p: mix(hull.P), n: mix(hull.N).normalize(), ring: f < 0.5 ? r0 : r0 + 1 }
  }

  const furColor = (p, light = 1) => {
    const c = tmp.copy(base)
    if (spot) c.lerp(patch, smoothstep(blotch(p), 0.3, 0.42))
    /* Sống lưng sẫm, bụng nhạt */
    c.multiplyScalar(light * (1 - 0.16 * smoothstep(p.y, 0.88, 0.99) + 0.06 * smoothstep(0.72 - p.y, 0, 0.12)))
    return c.clone()
  }

  /* Thân và cổ liền một khối: x, y, nửa cao, nửa rộng, góc nghiêng, xương */
  const trunk = [
    [-0.535, 0.82, 0.04, 0.035, 0], [-0.51, 0.81, 0.12, 0.095, 0], [-0.45, 0.785, 0.185, 0.145, 0], [-0.34, 0.775, 0.222, 0.172, 0], [-0.2, 0.745, 0.222, 0.19, 0],
    [-0.04, 0.71, 0.24, 0.212, 0], [0.12, 0.714, 0.242, 0.2, 0], [0.25, 0.75, 0.242, 0.17, 5], [0.34, 0.785, 0.212, 0.15, 18], [0.42, 0.85, 0.175, 0.118, 38],
    [0.485, 0.925, 0.138, 0.094, 48], [0.545, 1.0, 0.112, 0.079, 52], [0.6, 1.075, 0.096, 0.07, 54], [0.65, 1.14, 0.086, 0.065, 52], [0.69, 1.185, 0.07, 0.055, 50],
  ]
  const trunkW = [...Array(8).fill([['body', 1]]), [['body', 0.75], ['neck', 0.25]], [['body', 0.35], ['neck', 0.65]], [['neck', 0.9], ['nape', 0.1]], [['neck', 0.5], ['nape', 0.5]], [['nape', 0.9], ['neck', 0.1]], [['nape', 0.7], ['head', 0.3]], [['head', 0.8], ['nape', 0.2]]]
  /* Chia nhỏ các vòng thân để đường cong và đốm lông mịn hơn */
  const N = 48, smooth = pick => new THREE.CatmullRomCurve3(trunk.map(pick), false, 'catmullrom')
  const spine = smooth(([x, y, , , deg]) => V(x, y, deg)), girth = smooth(([, , h, w]) => V(h, w))
  const hullW = Array.from({ length: N + 1 }, (_, i) => {
    const at = (i / N) * (trunk.length - 1), k = Math.min(trunk.length - 2, Math.floor(at)), sum = {}
    for (const [list, f] of [[trunkW[k], 1 - at + k], [trunkW[k + 1], at - k]]) for (const [name, v] of list) sum[name] = (sum[name] ?? 0) + v * f
    return Object.entries(sum)
  })
  const hull = skin(hullW.map((_, i) => {
    const { x, y, z } = spine.getPoint(i / N), size = girth.getPoint(i / N), a = THREE.MathUtils.degToRad(z)
    return { c: V(x, y), u: V(-Math.sin(a), Math.cos(a)), v: SIDE, a: Math.max(0.03, size.x), b: Math.max(0.028, size.y) }
  }), 28, p => furColor(p), i => hullW[i])

  for (let i = 0; i < (grand ? 15000 : (kid ? 4200 : 9000) * (far ? 0.5 : 1)); i++) {
    const { p, n, ring } = pick(hull, 3, hull.rings - 6), belly = Math.max(0, -n.y), front = smoothstep(p.x, 0.3, 0.5) * Math.max(0, n.x - n.y * 0.5)
    const dir = V(-0.75, -0.5 - belly * 0.7).add(V(rand(-0.2, 0.2), rand(-0.15, 0.1), rand(-0.2, 0.2)))
    /* Lông đàn dê rẽ ngôi dọc sống lưng rồi rủ xuống hai bên sườn */
    if (!grand) dir.add(V(0.35, -0.45, (Math.sign(p.z) || 1) * Math.max(0, n.y) * 0.9))
    /* Sợi nào đâm vào da thì ép nằm xuôi theo mặt da */
    dir.addScaledVector(n, (grand ? 0.16 : 0.24) - Math.min(0, dir.dot(n))).normalize()
    p.addScaledVector(n, -0.004)
    if (grand) { hair(p, n, dir, 0.042 * rand(0.7, 1.3) + 0.07 * belly * Math.random() + 0.1 * front, 0.0042, furColor(p, rand(0.86, 1.08)), hullW[ring]); continue }
    /* Dài nhất ở sườn dưới, bụng, ức và mông; ngắn lại quanh vòng cổ để không che chuông */
    const skirt = smoothstep(0.8 - p.y, 0, 0.2) * smoothstep(0.42 - p.x, 0, 0.12), rump = smoothstep(-p.x, 0.36, 0.5), collar = Math.exp(-(((p.x - 0.55) ** 2 + (p.y - 0.99) ** 2) / 0.012))
    const len = (0.06 + 0.085 * skirt + 0.09 * front + 0.035 * rump) * (1 - 0.6 * collar) * rand(0.7, 1.25) * (kid ? 0.72 : 1)
    lock(p, n, dir, len, (kid ? 0.0065 : 0.0075) * (far ? 1.5 : 1), furColor(p, rand(0.86, 1.1)), hullW[ring])
  }

  /* Đầu: s chạy từ gáy tới mũi, up là hướng trán */
  const P = V(0.67, 1.17), d = V(0.82, -0.572), up = V(0.572, 0.82), H = [['head', 1]]
  const onHead = (s, u, z = 0) => P.clone().addScaledVector(d, s).addScaledVector(up, u).add(V(0, 0, z))
  const skull = [[-0.075, 0.01, 0.03, 0.03], [-0.05, 0.012, 0.07, 0.06], [0, 0.012, 0.093, 0.08], [0.05, 0.014, 0.091, 0.083], [0.1, 0.008, 0.077, 0.07], [0.15, 0, 0.064, 0.056], [0.2, -0.006, 0.054, 0.047], [0.25, -0.01, 0.048, 0.044], [0.285, -0.013, 0.042, 0.042], [0.31, -0.017, 0.029, 0.031], [0.318, -0.018, 0.012, 0.014]]
  if (grand) {
    /* Nặn mặt: mỗi dòng là [dọc mặt, hướng trán, ngang, độ lồi lõm, bán kính] */
    const BUMPS = [
      [0.056, 0.068, 0.058, 0.02, 0.021], [0.078, 0.036, 0.08, -0.012, 0.021], [0.115, -0.004, 0.062, 0.011, 0.028], [0.17, 0.062, 0, 0.009, 0.034], [0.23, 0.05, 0, 0.007, 0.03],
      [0.185, 0.026, 0.046, -0.007, 0.024], [0.292, 0.012, 0.03, 0.011, 0.014], [0.306, 0.006, 0.026, -0.012, 0.0065], [0.275, -0.034, 0.028, 0.009, 0.018], [0.314, -0.022, 0, -0.008, 0.009], [0.04, -0.05, 0.055, 0.01, 0.03],
    ]
    const local = p => { const q = p.clone().sub(P); return V(q.dot(d), q.dot(up), p.z) }
    const near = (q, s, u, z, r) => Math.exp(-((q.x - s) ** 2 + (q.y - u) ** 2 + (Math.abs(q.z) - z) ** 2) / (r * r))
    const form = i => new THREE.CatmullRomCurve3(skull.map(k => V(k[0], k[1 + i] ?? 0)), false, 'catmullrom'), FINE = 64
    const [mid, tall, broad] = [form(0), form(1), form(2)]
    const head = skin(Array.from({ length: FINE + 1 }, (_, i) => {
      const a = mid.getPoint(i / FINE)
      return { c: onHead(a.x, a.y), u: up, v: SIDE, a: Math.max(0.006, tall.getPoint(i / FINE).y), b: Math.max(0.006, broad.getPoint(i / FINE).y) }
    }), 56, p => {
      const q = local(p), c = faceC.clone()
      c.lerp(tipC, 0.75 * smoothstep(q.x, 0.2, 0.28)).lerp(base, 0.5 * near(q, 0.17, 0.06, 0, 0.07))
      c.lerp(C('#c9573a'), 0.75 * smoothstep(q.x, 0.292, 0.31))
      return c.lerp(dark, Math.min(1, 1.2 * near(q, 0.306, 0.006, 0.026, 0.011) + 0.8 * near(q, 0.078, 0.036, 0.08, 0.026) + 0.5 * near(q, 0.314, -0.022, 0, 0.007)))
    }, () => H, null, (p, c) => {
      const q = local(p), out = p.clone().sub(c).normalize()
      p.addScaledVector(out, BUMPS.reduce((sum, [s, u, z, k, r]) => sum + k * near(q, s, u, z, r), 0))
    })
    /* Lông mặt ngắn, mọc xuôi từ mũi về sau */
    for (let i = 0; i < 8000; i++) {
      const j = Math.floor(rand(8, 54)) * 56 + ((Math.random() * 56) | 0), p = head.P[j], n = head.N[j], q = local(p)
      if (near(q, 0.078, 0.036, 0.08, 0.03) > 0.35) continue
      const at = p.clone().add(V(rand(-0.004, 0.004), rand(-0.004, 0.004), rand(-0.004, 0.004)))
      hair(at, n, d.clone().multiplyScalar(-1).addScaledVector(n, 0.22).add(V(0, rand(-0.45, 0), rand(-0.2, 0.2))).normalize(), rand(0.012, 0.026), 0.0024, faceC.clone().multiplyScalar(rand(0.84, 1.08)).lerp(tipC, 0.6 * smoothstep(q.x, 0.18, 0.28)), H, faceC.clone().lerp(tipC, 0.18 + 0.6 * smoothstep(q.x, 0.16, 0.28)))
    }
  } else {
    const head = skin(skull.map(([s, u, h, w]) => ({ c: onHead(s, u), u: up, v: SIDE, a: h, b: w })), 14, (p, r) => {
    const c = faceC.clone()
    if (r >= 9) c.lerp(dark, 0.6)
    return c.multiplyScalar(r > 1 && r < 5 ? 1.06 : 1)
  }, () => H)
    /* Lông mặt ngắn dần về phía mũi, má và gáy xù hơn, chừa quanh mắt */
    for (let i = 0; i < (kid ? 700 : 1100) * (far ? 0.4 : 1); i++) {
      const { p, n } = pick(head, 1, 7.5), q = p.clone().sub(P), s = q.dot(d), u = q.dot(up)
      if (Math.hypot(s - 0.07, u - 0.036) < 0.036 && Math.abs(p.z) > 0.03) continue
      const dir = d.clone().multiplyScalar(-1).add(V(rand(-0.15, 0.15), rand(-0.7, -0.2), rand(-0.2, 0.2)))
      dir.addScaledVector(n, 0.22 - Math.min(0, dir.dot(n))).normalize()
      lock(p.addScaledVector(n, -0.002), n, dir, (0.018 + 0.036 * smoothstep(0.09 - s, 0, 0.12)) * rand(0.7, 1.3), 0.0045, faceC.clone().multiplyScalar(rand(0.88, 1.1)), H)
    }
  }
  skin([[0.06, 0.02, 0.03], [0.12, 0.026, 0.036], [0.2, 0.022, 0.034], [0.26, 0.018, 0.028], [0.285, 0.006, 0.012]].map(([s, h, w], i) => ({ c: onHead(s, -0.046 + i * 0.003), u: up, v: SIDE, a: h, b: w })), grand ? 28 : 10, () => faceC.clone().multiplyScalar(0.92), () => [['jaw', 1]])

  const amber = C('#c98a2b'), white = C('#ffffff')
  for (const z of [1, -1]) {
    const ear = z > 0 ? 'earL' : 'earR'
    /* Mắt hổ phách, con ngươi ngang đặc trưng của dê, mí mắt và chấm sáng */
    if (grand) {
      /* Mí trên dày, mí dưới mảnh và hàng mi; con mắt là lưới riêng trong createGoldenGoat */
      const look = V(0.62, 0.12, z * 0.77).normalize(), side = V(0, 1).cross(look).normalize(), top = look.clone().cross(side), eye = onHead(0.076, 0.036, z * 0.07)
      const slant = side.dot(d) > 0 ? -1 : 1
      const lid = (from, to, r, thick, high) => sweep(Array.from({ length: 9 }, (_, i) => { const a = lerp(from, to, i / 8); return eye.clone().addScaledVector(look, 0.013).addScaledVector(side, Math.cos(a) * r * 1.12).addScaledVector(top, Math.sin(a) * r * high + Math.cos(a) * slant * 0.007) }), 24, 10, t => thick * (0.35 + Math.sin(t * Math.PI) * 0.65), dark.clone().lerp(faceC, 0.45), H, 1, look)
      lid(-0.15, Math.PI + 0.15, 0.0245, 0.0125, 0.68)
      lid(Math.PI, Math.PI * 2, 0.0245, 0.0055, 0.78)
      for (let i = 0; i < 34; i++) {
        const a = lerp(0.35, Math.PI - 0.35, i / 33), out = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(top, Math.sin(a) * 0.9)
        hair(eye.clone().addScaledVector(look, 0.018).addScaledVector(out, 0.0225), look, out.clone().addScaledVector(look, 0.9).normalize(), rand(0.016, 0.024), 0.0016, dark, H, dark)
      }
    } else {
    blob(onHead(0.065, 0.034, z * 0.068), 0.026, 1.1, 1, 0.75, faceC.clone().multiplyScalar(0.6), H)
    blob(onHead(0.069, 0.034, z * 0.075), 0.02, 1, 1, 0.8, amber, [['eyes', 1]])
    blob(onHead(0.071, 0.034, z * 0.0885), 0.011, 1.25, 0.55, 0.4, dark, [['eyes', 1]])
    blob(onHead(0.074, 0.042, z * 0.091), 0.0035, 1, 1, 1, white, [['eyes', 1]])
    blob(onHead(0.303, -0.002, z * 0.021), 0.0085, 1.2, 0.8, 0.7, dark, H)
    }

    /* Tai lá rủ ngang, mặt trong hồng */
    const earC = faceC.clone().multiplyScalar(0.92), pinkC = faceC.clone().lerp(C('#e29a8c'), 0.5)
    const leaf = sweep([V(0.645, 1.215, z * 0.062), V(0.62, 1.215, z * 0.12), V(0.6, 1.192, z * 0.18), V(0.59, 1.155, z * 0.235)], grand ? 40 : 12, grand ? 28 : 10, t => (grand ? 0.001 : 0.006) + 0.04 * Math.sin(Math.PI * Math.min(1, t * 0.9 + 0.08)) ** 0.8, (p, r, n) => (n.x > 0.35 && r > 1 && r < (grand ? 40 : 11) ? pinkC : earC), [[ear, 1]], 0.26, V(0.5, 0.86))

    if (grand) {
      /* Lông viền và lông tơ trong tai */
      for (let i = 0; i < 900; i++) {
        const j = Math.floor(rand(2, 39)) * 28 + ((Math.random() * 28) | 0), n = leaf.N[j], inside = n.x > 0.35
        hair(leaf.P[j], n, V(-0.12, -0.35, z).addScaledVector(n, 0.25).add(V(rand(-0.2, 0.2), rand(-0.3, 0.3), 0)).normalize(), rand(0.012, 0.03), 0.0024, (inside ? pinkC.clone().lerp(tipC, 0.35) : earC.clone()).multiplyScalar(rand(0.85, 1.1)), [[ear, 1]])
      }
      /* Sừng lớn cuộn ra hai bên, gờ nổi đều, khuyên vàng ở gốc và gần ngọn */
      const RIDGES = 27, STEPS = 324, ridge = t => (0.5 + 0.5 * Math.cos(t * RIDGES * Math.PI * 2)) ** 3, ringAt = t => Math.max(Math.exp(-(((t - 0.075) / 0.02) ** 2)), Math.exp(-(((t - 0.62) / 0.012) ** 2)))
      sweep([V(0.65, 1.225, z * 0.04), V(0.665, 1.35, z * 0.062), V(0.615, 1.47, z * 0.1), V(0.5, 1.545, z * 0.158), V(0.375, 1.53, z * 0.222), V(0.31, 1.45, z * 0.278), V(0.33, 1.365, z * 0.312), V(0.395, 1.335, z * 0.335)], STEPS, 26,
        t => 0.043 * (1 - t) ** 0.72 * (1 + (0.17 * ridge(t) + 0.018 * Math.sin(t * 430)) * (1 - t * 0.6)) + 0.007 * ringAt(t) + 0.0015,
        (p, r) => {
          const t = r / STEPS
          return hornC.clone().lerp(C('#a8641c'), 0.8 * (1 - ridge(t)) * (1 - t * 0.7)).multiplyScalar(0.94 + 0.06 * Math.sin(t * 430)).lerp(C('#ffb524'), Math.max(ringAt(t), smoothstep(t, 0.8, 1)))
        }, H, 1.12)
      continue
    }
    /* Sừng cong ra sau, có gờ vòng */
    const full = new THREE.CatmullRomCurve3([V(0.655, 1.235, z * 0.034), V(0.645, 1.36, z * 0.05), V(0.575, 1.47, z * 0.078), V(0.46, 1.52, z * 0.115), V(0.35, 1.475, z * 0.15)])
    const grow = kid ? 0.3 : 0.84
    sweep(Array.from({ length: 6 }, (_, i) => full.getPoint((i / 5) * grow)), kid ? 10 : 34, 9, t => (kid ? 0.017 : 0.03) * (1 - t * 0.86) * (1 + (kid ? 0 : 0.13) * Math.sin(t * 62) * (1 - t)), (p, r) => hornC.clone().multiplyScalar(0.72 + (r % 3) * 0.13), H, 1.15)
  }

  /* Râu cằm và chỏm lông trán */
  for (let i = 0; i < (kid ? 8 : grand ? 420 : 46); i++) {
    const at = onHead(rand(0.14, 0.25), -0.062, rand(-0.02, 0.02))
    hair(at, V(rand(-0.3, 0.6), 0.2, rand(-1, 1)).normalize(), V(rand(-0.35, 0.05), -1, rand(-0.12, 0.12)).normalize(), rand(0.09, grand ? 0.15 : 0.19) * (kid ? 0.35 : 1), grand ? 0.0032 : 0.007, (grand ? tipC.clone().lerp(base, rand(0, 0.35)) : base.clone().lerp(white, 0.25).multiplyScalar(rand(0.8, 1.05))), [['jaw', 1]])
  }
  for (let i = 0; i < (grand ? 0 : 110); i++) {
    const at = onHead(rand(-0.04, 0.04), 0.095, rand(-0.04, 0.04))
    lock(at, V(0.4, 0.9, rand(-0.3, 0.3)).normalize(), d.clone().add(V(rand(-0.3, 0.3), rand(-0.1, 0.35), rand(-0.45, 0.45))).normalize(), rand(0.05, 0.11) * (kid ? 0.7 : 1), 0.007, furColor(P, rand(0.8, 1.1)), H)
  }

  /* Chân: tâm x, y, nửa dài, nửa rộng. Đầu gối và khớp sau nối mềm giữa hai xương */
  const front = [[0.29, 0.8, 0.07, 0.03], [0.29, 0.72, 0.098, 0.056], [0.29, 0.62, 0.08, 0.055], [0.29, 0.53, 0.055, 0.045], [0.292, 0.47, 0.044, 0.04], [0.295, 0.43, 0.043, 0.041], [0.29, 0.385, 0.034, 0.033], [0.288, 0.28, 0.027, 0.026], [0.288, 0.17, 0.026, 0.025], [0.292, 0.12, 0.033, 0.031], [0.3, 0.08, 0.03, 0.03], [0.303, 0.06, 0.03, 0.03]]
  const hind = [[-0.33, 0.83, 0.09, 0.03], [-0.345, 0.74, 0.135, 0.066], [-0.34, 0.64, 0.12, 0.066], [-0.35, 0.55, 0.086, 0.055], [-0.385, 0.47, 0.058, 0.043], [-0.43, 0.405, 0.044, 0.036], [-0.44, 0.35, 0.035, 0.031], [-0.428, 0.26, 0.028, 0.026], [-0.418, 0.17, 0.027, 0.025], [-0.41, 0.12, 0.034, 0.031], [-0.4, 0.08, 0.031, 0.03], [-0.397, 0.06, 0.03, 0.03]]
  for (const [rings, top, low, joint] of [[front, 'arm', 'shin', 0.43], [hind, 'hip', 'hock', 0.4]]) for (const [z, side] of [[0.11, 'L'], [-0.11, 'R']]) {
    const LS = grand ? 28 : 12
    const w = r => {
      const y = rings[r][1], k = smoothstep(joint + 0.055 - y, 0, 0.11)
      if (y > 0.76) return [['body', 0.75], [top + side, 0.25]]
      if (y > 0.7) return [['body', 0.35], [top + side, 0.65]]
      return [[top + side, 1 - k], [low + side, k]]
    }
    const shape = skin(rings.map(([x, y, a, b]) => ({ c: V(x, y, z * (y > 0.7 ? 0.95 : 1)), u: V(1, 0), v: SIDE, a, b })), LS, p => furColor(p).lerp(sockC, smoothstep(0.5 - p.y, 0, 0.25)), w, (n, p) => n.lerp(V(0, (p.y - 0.74) * 4, Math.sign(z)), 0.85 * smoothstep(p.y, 0.56, 0.72)).normalize())
    for (let i = 0; i < (kid ? 380 : grand ? 2200 : 800) * (far ? 0.5 : 1); i++) {
      const q = LS * (1 + Math.floor(Math.random() * (grand ? 8.9 : 4.4))) + ((Math.random() * LS) | 0), p = shape.P[q].clone().add(V(rand(-0.01, 0.01), rand(-0.04, 0.03), 0)), n = shape.N[q]
      const dir = V(-0.3, -1).addScaledVector(n, 0.2).add(V(rand(-0.15, 0.15), 0, rand(-0.15, 0.15))).normalize(), tone = furColor(p, rand(0.82, 1.08)).lerp(sockC, smoothstep(0.5 - p.y, 0, 0.25)), wt = w(Math.floor(q / LS))
      /* Đùi trên lông dài như ống quần, xuống gối thì ngắn lại */
      if (grand) hair(p, n, dir, rand(0.03, 0.06), 0.0036, tone, wt)
      else lock(p, n, dir, lerp(0.04, 0.1, smoothstep(p.y, 0.45, 0.68)) * rand(0.7, 1.2) * (kid ? 0.7 : 1), 0.0075, tone, wt)
    }
    /* Móng chẻ đôi */
    const [hx] = rings.at(-1)
    for (const toe of [-1, 1]) skin([[0.068, 0.024, 0.013, 0], [0.04, 0.032, 0.0165, 0.006], [0.008, 0.038, 0.0185, 0.012], [0, 0.036, 0.0175, 0.012]].map(([y, a, b, x]) => ({ c: V(hx + x, y, z + toe * 0.0175), u: V(1, 0), v: SIDE, a, b })), grand ? 20 : 8, () => dark, () => [[low + side, 1]])
    /* Vòng vàng ở cổ chân */
    if (grand) skin([[0.088, 0.034], [0.094, 0.043], [0.108, 0.045], [0.114, 0.036]].map(([y, r]) => ({ c: V(hx - 0.006, y, z), u: V(1, 0), v: SIDE, a: r, b: r })), 24, () => C('#ffb524'), () => [[low + side, 1]])
  }

  /* Đuôi ngắn vểnh, có túm lông */
  sweep([V(-0.5, 0.88), V(-0.57, 0.95), V(-0.64, 0.96), V(-0.69, 0.92)], 6, 7, t => 0.032 * (1 - t * 0.7), p => furColor(p), [['tail', 1]])
  for (let i = 0; i < (grand ? 60 : 200); i++) {
    const t = Math.random(), at = V(lerp(-0.53, -0.69, t), 0.925 + Math.sin(t * Math.PI) * 0.035, rand(-0.02, 0.02))
    ;(grand ? hair : lock)(at, V(-0.3, 0.7, rand(-1, 1)).normalize(), V(-0.8, rand(-0.5, 0.25), rand(-0.35, 0.35)).normalize(), rand(0.05, 0.1), 0.008, furColor(at, rand(0.85, 1.1)), [['tail', 1]])
  }

  /* Vòng cổ đỏ và chuông vàng ngày Tết */
  const ang = THREE.MathUtils.degToRad(50), nu = V(-Math.sin(ang), Math.cos(ang)), nc = V(0.515, 0.962), red = C('#c4161c'), gold = C(grand ? '#ffbe32' : '#f0b437'), NW = [['neck', 0.7], ['nape', 0.3]]
  const loop = new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => nc.clone().addScaledVector(nu, Math.cos((i / 16) * Math.PI * 2) * 0.138).addScaledVector(SIDE, Math.sin((i / 16) * Math.PI * 2) * 0.1)), true)
  const along = V(Math.cos(ang), Math.sin(ang))
  skin(Array.from({ length: 29 }, (_, i) => {
    const c = loop.getPoint((i % 28) / 28), out = c.clone().sub(nc).normalize()
    return { c, u: along, v: out, a: 0.02, b: 0.011 }
  }), 6, () => red, () => NW)
  if (grand) {
    /* Chuỗi hạt vàng quanh cổ, hai chuông nhỏ, tua lụa đỏ và viên ngọc trên trán */
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI * 2
      blob(nc.clone().addScaledVector(nu, Math.cos(a) * 0.158).addScaledVector(SIDE, Math.sin(a) * 0.12).addScaledVector(along, 0.012), 0.0115, 1, 1, 1, gold, NW)
    }
    for (const z of [-1, 1]) {
      const b = V(0.648, 0.868, z * 0.082)
      blob(b, 0.025, 1, 1, 1, gold, NW)
      blob(b.clone().add(V(0.012, -0.02)), 0.0085, 1, 1, 1, dark, NW)
    }
    for (let i = 0; i < 240; i++) hair(V(0.668 + rand(-0.008, 0.008), 0.742, rand(-0.014, 0.014)), V(1, 0, rand(-0.6, 0.6)).normalize(), V(rand(-0.06, 0.06), -1, rand(-0.12, 0.12)).normalize(), rand(0.1, 0.17), 0.0028, red.clone().multiplyScalar(rand(0.7, 1.2)), NW, C('#ff5a3c'))
    blob(V(0.668, 0.745), 0.018, 1, 0.8, 1, gold, NW)
    const brow = onHead(0.052, 0.112)
    blob(brow, 0.021, 1, 1.25, 1, C('#e0101c'), H)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; blob(brow.clone().addScaledVector(d, Math.cos(a) * 0.03).add(V(0, 0, Math.sin(a) * 0.025)), 0.0065, 1, 1, 1, gold, H) }
    for (const z of [-1, 1]) for (let i = 1; i < 7; i++) blob(onHead(0.052 - i * 0.004, 0.112 - i * i * 0.0014, z * (0.022 + i * 0.0105)), 0.0062, 1, 1, 1, gold, H)
  } else {
  const bell = nc.clone().addScaledVector(nu, -0.172)
  blob(bell, 0.034, 1, 1, 1, gold, NW)
  blob(bell.clone().addScaledVector(nu, -0.026), 0.012, 1, 1, 1, dark, NW)
  }

  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(bone, 4))
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(weight, 4))
  g.setIndex(index)
  return g
}

const COATS = [
  { coat: '#f3ecdf', face: '#efe3cf', sock: '#dccdb6', horn: '#a8906c' },
  { coat: '#a86a3c', face: '#8a5530', sock: '#4a2f20', horn: '#5d4936' },
  { coat: '#f0e8d8', spot: '#94592f', face: '#94592f', sock: '#e6dac6', horn: '#8a7456' },
  { coat: '#54433b', spot: '#dccfbd', face: '#43352e', sock: '#d3c5b2', horn: '#8d7c64' },
]
const GOLDEN = COATS.push({ coat: '#e8981c', face: '#f2ac33', sock: '#ffe7ae', horn: '#ffeec4', grand: true }) - 1
/* Vị trí từng con: x, z, cỡ, màu, có phải dê con không */
const HERD = [
  [4.1, -0.7, 0.95, 1], [3.8, 1, 0.53, 1, 1], [6, -5, 1, 0], [-9.6, -6, 1, 3], [2.2, -9.5, 1, 2],
]

const cache = {}
let hide
/* Một con dê có xương; trả về lưới và bảng xương theo tên. far: bản ít lông cho dê đứng xa */
export function createGoat(look, kid, far) {
  hide ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, emissive: 0x20202c, emissiveIntensity: 0.5 })
  const geo = (cache[`${look}${kid ? 'k' : ''}${far ? 'f' : ''}`] ??= sculpt({ ...COATS[look], kid, far }))
  const mesh = new THREE.SkinnedMesh(geo, hide), rig = {}
  for (const [name, parent, at] of BONES) {
    const b = (rig[name] = new THREE.Bone())
    b.position.copy(at)
    if (parent) { b.position.sub(BONES[ID[parent]][2]); rig[parent].add(b) } else mesh.add(b)
  }
  mesh.updateMatrixWorld(true)
  mesh.bind(new THREE.Skeleton(BONES.map(([name]) => rig[name])))
  mesh.frustumCulled = false
  if (kid) rig.head.scale.setScalar(1.22)
  return { mesh, rig }
}

/* Tạo dáng: down là mức cúi gặm cỏ, stride là mức đang bước, hop là tiến độ cú nhảy, rest là mức nằm xuống, doze là mức ngủ gục */
export function poseGoat(rig, { t, p, down, stride, step, hop, rest = 0, doze = 0 }) {
  const air = Math.sin(hop * Math.PI), breath = Math.sin(t * 1.7 + p), chew = Math.sin(t * 6.5 + p)
  rig.body.position.y = 0.75 + air * 0.5 + Math.abs(Math.sin(step)) * 0.018 * stride - down * 0.012
  rig.body.rotation.set(Math.sin(step) * 0.025 * stride, 0, Math.sin(hop * Math.PI * 2) * 0.25 - down * 0.045)
  const look = 1 - down, sway = Math.sin(t * 0.45 + p) * 0.4 + Math.sin(t * 0.19 + p * 2) * 0.35
  rig.neck.rotation.set(0, sway * 0.4 * look, lerp(breath * 0.02, -1.55 + Math.sin(t * 0.8 + p) * 0.06, down) + Math.sin(step * 2) * 0.05 * stride)
  rig.nape.rotation.set(0, sway * 0.4 * look + Math.sin(t * 0.6 + p) * 0.16 * down, lerp(0.05, -0.62, down))
  rig.head.rotation.set(sway * 0.12 * look, sway * 0.5 * look, lerp(-breath * 0.03, 1.42, down) + chew * 0.035 * down)
  rig.jaw.rotation.set(0, chew * 0.07, -Math.max(0, chew) * 0.13)
  /* Tai và đuôi thỉnh thoảng phẩy một hồi */
  const flick = Math.max(0, Math.sin(t * 0.8 + p * 3) - 0.8) * 5, wag = Math.max(0, Math.sin(t * 0.55 + p) - 0.55) * 2.2
  rig.earL.rotation.x = -0.1 * look + Math.sin(t * 24) * 0.28 * flick
  rig.earR.rotation.x = 0.1 * look - Math.sin(t * 24 + 1) * 0.28 * flick
  rig.tail.rotation.set(0, Math.sin(t * 15 + p) * 0.6 * wag, 0.15 - down * 0.2)
  for (const [top, low, phase, bend, rest] of [['armL', 'shinL', 0, -0.95, 0.13], ['armR', 'shinR', Math.PI, -0.95, -0.12], ['hipL', 'hockL', Math.PI, 0.6, -0.08], ['hipR', 'hockR', 0, 0.6, 0.08]]) {
    const a = step + phase, fore = top[0] === 'a'
    rig[top].rotation.z = Math.sin(a) * 0.36 * stride + rest * (1 - stride) * Math.sin(p * 7) + air * (fore ? 0.7 : -0.6) + down * 0.045
    rig[low].rotation.z = Math.max(0, Math.cos(a)) * bend * stride + air * (fore ? -1.1 : 0.35)
  }
  const blink = Math.sin(t * 0.9 + p * 5) > 0.985 ? 1 : 0, shut = Math.max(doze, blink)
  rig.eyes.scale.set(1, 1 - shut * 0.7, 1 - shut * 0.08)
  if (rest < 0.001) return
  /* Nằm: hạ thân, gập bốn chân dưới bụng, gục đầu nghiêng một bên và thở chậm */
  const side = Math.sin(p * 7) > 0 ? 1 : -1, mix = (o, axis, v, k) => { o.rotation[axis] = lerp(o.rotation[axis], v, k) }
  const slow = Math.sin(t * 1.1 + p)
  rig.body.position.y = lerp(rig.body.position.y, 0.305 + slow * 0.006, rest)
  mix(rig.body, 'x', side * 0.07, rest)
  mix(rig.neck, 'z', -0.98 + slow * 0.025, doze)
  mix(rig.neck, 'y', side * 0.45, doze)
  mix(rig.nape, 'z', -0.32, doze)
  mix(rig.nape, 'y', side * 0.35, doze)
  mix(rig.head, 'z', 1.5, doze)
  mix(rig.head, 'y', 0, doze)
  mix(rig.jaw, 'z', 0, doze)
  for (const [k, z] of [['L', 1], ['R', -1]]) {
    mix(rig['arm' + k], 'z', 1.15, rest)
    mix(rig['shin' + k], 'z', -2.72, rest)
    mix(rig['hip' + k], 'z', 1.42, rest)
    mix(rig['hock' + k], 'z', 0, rest)
    rig['hip' + k].rotation.y = -z * 0.22 * rest
  }
}

/* Dê vàng của giải lớn nhất, quay mặt về người xem.
   pose(gait, leap): gait là nhịp phi nước đại, leap là mức vươn người trong cú nhảy */
export function createGoldenGoat() {
  const { mesh, rig } = createGoat(GOLDEN), g = new THREE.Group()
  mesh.material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, transparent: true })
  /* Tự sáng theo màu lông và viền sáng vàng quanh thân */
  mesh.material.onBeforeCompile = s => {
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      float rimLight = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
      totalEmissiveRadiance += diffuseColor.rgb * .28 + vec3(1.5, .8, .22) * rimLight * .75;`)
  }
  /* Vẽ sau tấm tối và xóa độ sâu để cây cối không che mất dê */
  mesh.renderOrder = 4
  mesh.onBeforeRender = r => r.clearDepth()
  mesh.rotation.y = -Math.PI / 2
  /* Mắt: mống vàng rực có tia, con ngươi nằm ngang */
  const iris = canvasTexture(512, 256, (c, w, h) => {
    const x = w / 4, y = h / 2
    c.fillStyle = '#3a0d06'
    c.fillRect(0, 0, w, h)
    const glow = c.createRadialGradient(x, y, 6, x, y, 54)
    glow.addColorStop(0, '#fff6c0')
    glow.addColorStop(0.55, '#ffc02e')
    glow.addColorStop(1, '#c24a08')
    c.fillStyle = glow
    c.beginPath()
    c.arc(x, y, 54, 0, 7)
    c.fill()
    for (let i = 0; i < 90; i++) {
      const a = (i / 90) * Math.PI * 2
      c.strokeStyle = i % 2 ? 'rgba(120,40,0,.4)' : 'rgba(255,250,200,.45)'
      c.beginPath()
      c.moveTo(x + Math.cos(a) * 20, y + Math.sin(a) * 20)
      c.lineTo(x + Math.cos(a) * 52, y + Math.sin(a) * 52)
      c.stroke()
    }
    c.fillStyle = '#1a0402'
    c.beginPath()
    c.roundRect(x - 34, y - 11, 68, 22, 10)
    c.fill()
    c.fillStyle = '#fff'
    c.beginPath()
    c.arc(x + 16, y - 24, 8, 0, 7)
    c.fill()
  })
  const glare = new THREE.MeshBasicMaterial({ map: iris, color: new THREE.Color(1.5, 1.4, 1.2), transparent: true })
  for (const z of [-1, 1]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0235, 40, 28), glare)
    eye.position.set(0.007, 0, z * 0.07)
    eye.quaternion.setFromUnitVectors(SIDE, V(0.78, 0.04, z * 0.62).normalize())
    eye.renderOrder = 5
    rig.eyes.add(eye)
  }
  /* Mặt trống đồng đeo trước ngực */
  const medal = new THREE.Group(), disc = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.066, 0.012, 48).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6e0a10, roughness: 0.4, emissive: 0x2a0204, transparent: true }))
  const edge = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0075, 12, 48), new THREE.MeshStandardMaterial({ color: 0xffb524, roughness: 0.3, emissive: 0x7a4300, transparent: true }))
  const motif = new THREE.Mesh(new THREE.CircleGeometry(0.06, 48), new THREE.MeshBasicMaterial({ map: drumMap, color: new THREE.Color(1.3, 1, 0.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  motif.position.z = 0.0075
  medal.add(disc, edge, motif)
  medal.children.forEach((m, i) => { m.renderOrder = 5 + (i === 2) })
  medal.position.copy(V(0.678, 0.818)).sub(V(0.36, 0.82))
  medal.quaternion.setFromUnitVectors(SIDE, V(0.98, -0.12).normalize())
  rig.neck.add(medal)
  g.add(mesh)
  g.visible = false
  g.userData.pose = (gait, leap) => {
    const beat = Math.sin(gait), mix = (run, jump) => lerp(run, jump, leap)
    rig.body.position.y = 0.75 + mix(Math.max(0, Math.sin(gait + 1)) * 0.16, 0.1)
    rig.body.rotation.z = mix(Math.sin(gait + 0.6) * 0.17, 0.22)
    rig.neck.rotation.z = mix(-0.2 - beat * 0.14, -0.3)
    rig.nape.rotation.z = mix(-0.1, -0.12)
    rig.head.rotation.z = mix(0.12 + beat * 0.1, 0.02)
    rig.jaw.rotation.z = -0.22 * leap
    rig.earL.rotation.x = -0.35 - beat * 0.12
    rig.earR.rotation.x = 0.35 + beat * 0.12
    rig.tail.rotation.z = -0.5
    for (const [k, lag] of [['L', 0], ['R', -0.55]]) {
      const fore = gait + lag, hind = gait + 2.7 + lag * 0.6
      rig['arm' + k].rotation.z = mix(0.15 + Math.sin(fore) * 0.85, 1.25 + lag * 0.3)
      rig['shin' + k].rotation.z = mix(-1.4 * Math.max(0, Math.cos(fore)), -1.7)
      rig['hip' + k].rotation.z = mix(Math.sin(hind) * 0.8, -1 + lag * 0.2)
      rig['hock' + k].rotation.z = mix(0.9 * Math.max(0, Math.cos(hind)), 0.1)
    }
  }
  return g
}

/* Chữ z bay lên từ đầu dê đang ngủ, mỗi con ba chữ nối nhau */
function createZzz(n) {
  const g = new THREE.BufferGeometry(), at = new Float32Array(n * 9), power = new Float32Array(n * 3)
  g.setAttribute('position', new THREE.BufferAttribute(at, 3))
  g.setAttribute('power', new THREE.BufferAttribute(power, 1))
  g.setAttribute('phase', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => (i % 3) / 3 + Math.floor(i / 3) * 0.37), 1))
  const u = { time: { value: 0 }, scale: { value: 800 } }
  const m = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    vertexShader: `attribute float power, phase; uniform float time, scale; varying float k, turn;
      void main(){
        float f = fract(time * .22 + phase);
        k = clamp(power, 0., 1.) * smoothstep(0., .15, f) * smoothstep(1., .65, f);
        turn = sin(f * 6. + phase * 9.) * .3;
        vec4 v = viewMatrix * vec4(position + vec3(f * .4 + sin(f * 6.) * .07, .22 + f * 1.15, 0.), 1.);
        gl_PointSize = scale * (.16 + f * .26) * min(power, 1.) / -v.z;
        gl_Position = projectionMatrix * v;
      }`,
    fragmentShader: `varying float k, turn;
      float bar(vec2 p, vec2 a, vec2 b){ vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0., 1.)); }
      void main(){
        vec2 p = (gl_PointCoord - .5) * vec2(1., -1.);
        p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
        float r = min(bar(p, vec2(-.23, .26), vec2(.23, .26)), min(bar(p, vec2(.23, .26), vec2(-.23, -.26)), bar(p, vec2(-.23, -.26), vec2(.23, -.26))));
        float a = smoothstep(.085, .05, r) * k;
        if (a < .01) discard;
        gl_FragColor = vec4(.86, .91, 1., a);
      }`,
  }))
  m.frustumCulled = false
  return { m, u, set(i, bone, v) {
    const e = bone.matrixWorld.elements
    for (let j = i * 3; j < i * 3 + 3; j++) { at.set([e[12], e[13], e[14]], j * 3); power[j] = v }
    g.attributes.position.needsUpdate = g.attributes.power.needsUpdate = true
  } }
}

/* Đàn dê: ban ngày gặm cỏ, ngẩng nhìn, đi vài bước quanh chỗ của mình; ban đêm nằm ngủ */
export function createGoats(calm) {
  const herd = new THREE.Group()
  const shade = new THREE.MeshBasicMaterial({ color: 0x03100a, transparent: true, opacity: 0.38, depthWrite: false })
  const disc = new THREE.CircleGeometry(0.62, 20).rotateX(-Math.PI / 2).scale(1.1, 1, 0.5)
  const goats = HERD.map(([x, z, size, look, kid]) => {
    const g = new THREE.Group(), { mesh, rig } = createGoat(look, kid, z < -3), shadow = new THREE.Mesh(disc, shade), face = rand(0, 6.28)
    shadow.position.y = 0.03
    g.add(mesh, shadow)
    g.scale.setScalar(size)
    herd.add(g)
    return { g, rig, shadow, kid, x, z, home: { x, z }, face, turn: face, mood: 'graze', left: rand(1, 7), down: 1, stride: 0, step: rand(0, 6), hop: 1, p: rand(0, 9), rest: 0, doze: 0, wait: 0, alert: 0, puff: 0 }
  })
  const zzz = createZzz(goats.length)
  herd.add(zzz.m)
  let asleep = null
  /* Ba lượt ngáy: mỗi lượt chọn ngẫu nhiên một con, ngáy vài giây, nghỉ một nhịp rồi đổi con khác */
  const turns = [0, 2.5, 5].map(left => ({ goat: null, left }))
  const snore = dt => {
    for (const s of turns) {
      s.left -= dt
      if (s.left > 0) continue
      if (s.goat) { s.goat = null; s.left = rand(2, 4.5); continue }
      const free = goats.filter(b => b.doze > 0.9 && b.puff < 0.01 && !turns.some(o => o.goat === b))
      s.goat = free[Math.floor(Math.random() * free.length)] ?? null
      s.left = s.goat ? rand(5, 8) : 1
    }
  }

  const next = b => {
    if (b.mood !== 'graze') { b.mood = 'graze'; b.left = rand(4, 10) } else if (Math.random() < 0.45) { b.mood = 'look'; b.left = rand(2, 4.5) } else {
      b.mood = 'walk'
      b.left = rand(1.5, 3.5)
      const gone = Math.hypot(b.x - b.home.x, b.z - b.home.z)
      b.turn = gone > 0.7 ? Math.atan2(b.z - b.home.z, b.home.x - b.x) + rand(-0.4, 0.4) : b.face + rand(-1.2, 1.2)
    }
    if (b.kid && !calm && Math.random() < 0.5) b.hop = 0
  }

  herd.userData = {
    uniforms: zzz.u,
    /* Tối thì đi ngủ, sáng thì dậy, mỗi con lệch nhau một chút */
    setDay(d) {
      const night = d < 0.5
      if (night === asleep) return
      for (const b of goats) {
        if (asleep === null) b.rest = b.doze = night ? 1 : 0
        b.wait = asleep === null ? 0 : rand(0, 2.5)
        b.alert = 0
      }
      asleep = night
    },
    /* Cả đàn ngẩng đầu khi có tiếng nổ, dê con nhảy lên; con đang ngủ thì tỉnh một lúc rồi ngủ lại */
    startle() {
      for (const b of goats) {
        b.alert = rand(2.5, 5)
        if (asleep) continue
        b.mood = 'look'
        b.left = rand(2, 4)
        if (b.kid && !calm) b.hop = 0
      }
    },
    update(t, dt) {
      zzz.u.time.value = t
      snore(dt)
      goats.forEach((b, i) => {
        b.wait -= dt
        b.alert -= dt
        const bed = b.wait > 0 ? !asleep : asleep
        if (bed) { b.mood = 'look'; b.left = rand(0.5, 2) }
        /* Nằm xuống xong mới gục đầu, tỉnh dậy xong mới đứng lên */
        b.rest = damp(b.rest, bed && b.stride < 0.1 || b.doze > 0.3 ? 1 : 0, 2.2, dt)
        b.doze = damp(b.doze, bed && b.rest > 0.85 && b.alert < 0 ? 1 : 0, b.alert > 0 ? 7 : 1.8, dt)
        if (!bed && b.rest < 0.05) b.left -= dt
        if (b.left < 0) next(b)
        b.down = damp(b.down, b.mood === 'graze' ? 1 : b.mood === 'walk' ? 0.25 : 0, 2.6, dt)
        b.stride = damp(b.stride, b.mood === 'walk' && !calm ? 1 : 0, 4, dt)
        const delta = Math.atan2(Math.sin(b.turn - b.face), Math.cos(b.turn - b.face))
        b.face += delta * Math.min(1, dt * 1.6) * b.stride
        b.x += Math.cos(b.face) * 0.42 * b.stride * dt
        b.z -= Math.sin(b.face) * 0.42 * b.stride * dt
        /* Không cho dê bước vào gò đất quanh gốc cây */
        const inside = Math.hypot(b.x / 3.5, b.z / 2.7)
        if (inside < 1) { b.x /= inside; b.z /= inside }
        b.step += dt * (b.kid ? 9 : 5.6) * b.stride
        b.hop = clamp(b.hop + dt * 2.2, 0, 1)
        b.g.position.set(b.x, height(b.x, b.z), b.z)
        b.g.rotation.y = b.face
        b.shadow.scale.setScalar(1 - Math.sin(b.hop * Math.PI) * 0.25)
        poseGoat(b.rig, { ...b, t })
        b.puff = damp(b.puff, turns.some(s => s.goat === b) ? 1 : 0, 3, dt)
        zzz.set(i, b.rig.head, b.puff * smoothstep(b.doze, 0.75, 0.98) * (b.kid ? 0.7 : 1))
      })
    },
  }
  return herd
}
