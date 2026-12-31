import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const { lerp, clamp } = THREE.MathUtils
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z)
export const TURN = Math.PI * 2

/* Bọc một mặt cong quanh trục đứng. profile: các dòng [y, nửa rộng, nửa dày, lệch trước];
   arc(t) cho góc đầu và cuối, góc 0 là chính diện; lift đẩy mặt ra ngoài lớp bên dưới */
export function shell(profile, { color = '#ffffff', arc, lift = 0, steps = 24, sides = 28, from, to, bend } = {}) {
  const low = profile[0][0], high = profile.at(-1)[0], y0 = from ?? low, y1 = to ?? high
  const pos = [], uv = [], index = []
  const at = y => {
    let i = 0
    while (i < profile.length - 2 && (profile[i + 1][0] - y) * Math.sign(high - low) < 0) i++
    const p = profile[Math.max(0, i - 1)], q = profile[i], r = profile[i + 1], s = profile[Math.min(profile.length - 1, i + 2)]
    const t = clamp((y - q[0]) / (r[0] - q[0]), 0, 1), h = r[0] - q[0]
    return [1, 2, 3].map(k => {
      const slope = (a, b) => (b[0] === a[0] ? 0 : (((b[k] ?? 0) - (a[k] ?? 0)) / (b[0] - a[0])) * h)
      const a = q[k] ?? 0, b = r[k] ?? 0, m = slope(p, r), n = slope(q, s)
      return (2 * t ** 3 - 3 * t * t + 1) * a + (t ** 3 - 2 * t * t + t) * m + (3 * t * t - 2 * t ** 3) * b + (t ** 3 - t * t) * n
    })
  }
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, y = lerp(y0, y1, t), [w, d, cz] = at(y), [a0, a1] = arc ? arc(t) : [Math.PI, Math.PI * 3]
    for (let j = 0; j <= sides; j++) {
      const a = lerp(a0, a1, j / sides), p = V(Math.sin(a) * (Math.max(w, 0.002) + lift), y, Math.cos(a) * (Math.max(d, 0.002) + lift) + cz)
      bend?.(p, a, t)
      pos.push(p.x, p.y, p.z)
      uv.push((a / TURN) * 4, y / 0.25)
      if (i < steps && j < sides) {
        const k = i * (sides + 1) + j, up = k + sides + 1
        if (y1 > y0) index.push(k, k + 1, up, up, k + 1, up + 1)
        else index.push(k, up, k + 1, up, up + 1, k + 1)
      }
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  if (!arc) {
    /* Nối mượt đường may sau lưng */
    const n = g.attributes.normal, s = V(0, 0), e = V(0, 0)
    for (let i = 0; i <= steps; i++) {
      const a = i * (sides + 1), b = a + sides
      s.fromBufferAttribute(n, a).add(e.fromBufferAttribute(n, b)).normalize()
      n.setXYZ(a, s.x, s.y, s.z)
      n.setXYZ(b, s.x, s.y, s.z)
    }
  }
  return dye(g, color)
}

/* Nhuộm một màu, hoặc màu theo vị trí, và giữ nguyên pháp tuyến */
export function dye(g, color) {
  const p = g.attributes.position, out = new Float32Array(p.count * 3), c = new THREE.Color(), v = V(0, 0)
  for (let i = 0; i < p.count; i++) (typeof color === 'function' ? c.copy(color(v.fromBufferAttribute(p, i))) : c.set(color)).toArray(out, i * 3)
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  return g
}
export const ball = (x, y, z, rx, ry, rz, color, turn = 0) => dye(new THREE.SphereGeometry(1, 18, 12).scale(rx, ry, rz).rotateZ(turn).translate(x, y, z), color)
export const tube = (points, r, color, seg = 14) => dye(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), seg, r, 7), color)
export const bar = (w, h, d, x, y, z, color) => dye(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color)
/* Các món của decor.js không có uv; thêm vào để gộp chung được */
const plain = g => { if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g }
export const fuse = parts => mergeGeometries(parts.map(g => plain(g.index ? g.toNonIndexed() : g)))
/* Thu nhỏ cả cụm khối */
export const small = (parts, k) => parts.map(g => g.scale(k, k, k))
