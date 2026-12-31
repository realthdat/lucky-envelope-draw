import * as THREE from 'three'
import { shell, dye, ball, tube, bar, fuse, TURN } from './shapes.js'

const V = (x, y, z) => new THREE.Vector3(x, y, z)
const WOOD = '#6b3218', DARK = '#4a200f', PEARL = '#f1dcae', RED = '#b3151b', GOLD = '#e5b34a'

/* Chỗ ngồi quanh bàn [x, z, hướng nhìn, độ cao mặt ghế]; bàn nằm ở gốc tọa độ, mặt trước để trống cho dễ nhìn */
export const CHAIRS = {
  ong: [0.4, -1.2, 0, 0.56], ba: [-0.4, -1.2, 0, 0.56],
  cha: [-1.34, -0.36, 1.45, 0.56], me: [-1.42, 0.46, 1.25, 0.56],
  trai: [1.14, -0.36, -1.3, 0.5], gai: [1.52, 0.5, -1.1, 0.46],
}

/* Ghế gỗ có tựa và tay vịn; rộng w thì thành trường kỷ với nhiều ô tựa */
function chair(w, h, panels) {
  const x = w / 2, d = 0.27, parts = [
    bar(w, 0.05, d * 2, 0, h - 0.065, 0, WOOD), bar(w - 0.06, 0.05, d * 2 - 0.05, 0, h - 0.025, 0.01, RED), bar(w - 0.05, 0.012, d * 2 - 0.04, 0, h - 0.03, 0.01, GOLD),
    bar(w - 0.1, 0.05, 0.02, 0, h - 0.115, d - 0.02, DARK),
    /* Thanh đỉnh cong nhẹ và hoa khảm giữa */
    tube([V(-x - 0.03, h + 0.62, -d - 0.07), V(-x * 0.5, h + 0.66, -d - 0.06), V(0, h + 0.7, -d - 0.05), V(x * 0.5, h + 0.66, -d - 0.06), V(x + 0.03, h + 0.62, -d - 0.07)], 0.032, WOOD, 24),
    bar(w - 0.04, 0.03, 0.03, 0, h + 0.1, -d - 0.005, WOOD),
  ]
  for (const s of [-1, 1]) {
    parts.push(tube([V(s * (x - 0.02), 0, -d + 0.02), V(s * (x - 0.02), h, -d + 0.02), V(s * (x - 0.02), h + 0.35, -d - 0.02), V(s * (x - 0.02), h + 0.63, -d - 0.07)], 0.027, WOOD, 16))
    parts.push(tube([V(s * (x - 0.02), h - 0.05, d - 0.03), V(s * (x - 0.035), h * 0.5, d - 0.02), V(s * (x - 0.01), 0, d + 0.01)], 0.029, WOOD, 12))
    parts.push(tube([V(s * (x - 0.02), h + 0.3, -d - 0.01), V(s * (x + 0.01), h + 0.28, 0), V(s * (x + 0.01), h + 0.25, d - 0.04), V(s * x, h + 0.2, d), V(s * (x - 0.02), h - 0.03, d - 0.04)], 0.022, WOOD, 20))
  }
  const cell = (w - 0.06) / panels
  for (let i = 0; i < panels; i++) {
    const cx = (i - (panels - 1) / 2) * cell, z = -d - 0.028
    parts.push(bar(cell * 0.56, 0.5, 0.018, cx, h + 0.37, z, DARK), bar(cell * 0.46, 0.42, 0.024, cx, h + 0.37, z, WOOD))
    parts.push(ball(cx, h + 0.4, z + 0.013, 0.03, 0.03, 0.006, GOLD))
    for (let k = 0; k < 6; k++) parts.push(ball(cx + Math.cos((k / 6) * TURN) * 0.052, h + 0.4 + Math.sin((k / 6) * TURN) * 0.052, z + 0.012, 0.026, 0.026, 0.005, PEARL))
    for (const s of [-1, 1]) parts.push(ball(cx, h + 0.4 + s * 0.13, z + 0.012, 0.012, 0.034, 0.005, PEARL))
  }
  return parts
}

/* Đôn tròn có nệm cho hai bé */
const stool = h => [
  shell([[0, 0.17, 0.17], [0.03, 0.19, 0.19], [h * 0.5, 0.235, 0.235], [h - 0.09, 0.2, 0.2], [h - 0.05, 0.21, 0.21], [h - 0.049, 0.002, 0.002]], { color: p => new THREE.Color(Math.abs(p.y - h * 0.46) < 0.09 && Math.floor((Math.atan2(p.x, p.z) / TURN) * 12 + 24) % 2 ? DARK : WOOD), steps: 26, sides: 48 }),
  shell([[h - 0.06, 0.2, 0.2], [h - 0.03, 0.215, 0.215], [h, 0.19, 0.19], [h + 0.006, 0.002, 0.002]], { color: RED, steps: 12, sides: 32 }),
  dye(new THREE.TorusGeometry(0.212, 0.01, 6, 32).rotateX(Math.PI / 2).translate(0, h - 0.045, 0), GOLD),
]

/* Bộ bàn ghế gỗ khảm cho sáu người: trường kỷ của ông bà, hai ghế tựa của ba mẹ, hai đôn của các bé, trên bàn có trà, mứt, dưa hấu */
export function createTable(material) {
  const top = 0.68, parts = [
    bar(1.46, 0.05, 1.16, 0, top - 0.025, 0, WOOD), bar(1.36, 0.012, 1.06, 0, top + 0.001, 0, '#7d3d1e'), bar(1.3, 0.09, 1, 0, top - 0.09, 0, DARK),
    /* Khăn trải giữa bàn */
    bar(0.5, 0.008, 1.18, 0, top + 0.008, 0, RED), bar(0.5, 0.2, 0.008, 0, top - 0.09, 0.588, RED), bar(0.5, 0.018, 0.012, 0, top - 0.18, 0.588, GOLD),
  ]
  for (const s of [-1, 1]) {
    parts.push(bar(0.014, 0.01, 1.18, s * 0.235, top + 0.01, 0, GOLD))
    for (const c of [-1, 1]) parts.push(tube([V(s * 0.6, top - 0.06, c * 0.46), V(s * 0.65, top * 0.7, c * 0.51), V(s * 0.6, top * 0.3, c * 0.46), V(s * 0.66, 0, c * 0.52)], 0.042, WOOD, 16))
    for (let i = -2; i <= 2; i++) parts.push(ball(i * 0.12 + s * 0.39 - i * 0.06, top - 0.09, 0.502, 0.016, 0.016, 0.004, PEARL))
  }
  const turn = (list, [x, z, face]) => list.map(m => m.rotateY(face).translate(x, 0, z))
  parts.push(...turn(chair(1.78, 0.56, 3), [0, CHAIRS.ong[1], 0]))
  for (const k of ['cha', 'me']) parts.push(...turn(chair(0.7, CHAIRS[k][3], 1), CHAIRS[k]))
  for (const k of ['trai', 'gai']) parts.push(...turn(stool(CHAIRS[k][3]), CHAIRS[k]))

  const on = (list, x, z) => list.map(m => m.translate(x, top + 0.01, z)), blue = '#2f5f9e', white = '#f6f2e6'
  /* Ấm trà và sáu chén */
  parts.push(...on([
    shell([[0, 0.05, 0.05], [0.05, 0.095, 0.095], [0.1, 0.085, 0.085], [0.13, 0.045, 0.045], [0.15, 0.04, 0.04], [0.16, 0.012, 0.012], [0.175, 0.016, 0.016], [0.185, 0.002, 0.002]], { color: p => new THREE.Color(p.y > 0.04 && p.y < 0.075 ? blue : white), steps: 30, sides: 28 }),
    tube([V(0.08, 0.05, 0), V(0.13, 0.07, 0), V(0.155, 0.125, 0)], 0.013, white, 10), tube([V(-0.08, 0.1, 0), V(-0.14, 0.1, 0), V(-0.14, 0.04, 0), V(-0.085, 0.04, 0)], 0.01, blue, 14),
  ], 0.02, -0.33))
  for (const [x, z] of [[0.42, -0.42], [-0.4, -0.42], [-0.55, -0.16], [-0.56, 0.28], [0.55, -0.14], [0.55, 0.24]]) parts.push(...on([
    shell([[0, 0.022, 0.022], [0.012, 0.03, 0.03], [0.055, 0.043, 0.043], [0.056, 0.037, 0.037], [0.044, 0.034, 0.034], [0.045, 0.002, 0.002]], { color: p => new THREE.Color(p.y > 0.0445 && Math.hypot(p.x, p.z) < 0.034 ? '#a86a1e' : p.y > 0.024 && p.y < 0.034 ? blue : white), steps: 22, sides: 20 }),
    shell([[0, 0.05, 0.05], [0.006, 0.066, 0.066], [0.007, 0.002, 0.002]], { color: white, steps: 6, sides: 22 }),
  ], x, z))
  /* Khay mứt sáu ngăn */
  parts.push(...on([shell([[0, 0.2, 0.2], [0.05, 0.225, 0.225], [0.055, 0.21, 0.21], [0.02, 0.2, 0.2], [0.021, 0.002, 0.002]], { color: '#8e1016', steps: 20, sides: 44 }), dye(new THREE.TorusGeometry(0.218, 0.007, 6, 44).rotateX(Math.PI / 2).translate(0, 0.053, 0), GOLD)], -0.08, 0.06))
  const sweets = ['#f7f3e4', '#f2b632', '#7fb24a', '#e8743a', '#f4a9b8', '#5a2f1c'], bits = []
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TURN
    bits.push(bar(0.006, 0.03, 0.14, 0, 0.034, 0.125, GOLD).rotateY(a + TURN / 12))
    for (let k = 0; k < 7; k++) { const r = 0.09 + (k % 3) * 0.035, b = a + ((k * 0.37) % 0.6) - 0.28; bits.push(ball(Math.sin(b) * r, 0.036 + (k > 4 ? 0.016 : 0), Math.cos(b) * r, 0.021, 0.014, 0.016, sweets[i])) }
  }
  for (let k = 0; k < 6; k++) bits.push(ball(Math.sin(k * 1.05) * 0.03, 0.04, Math.cos(k * 1.05) * 0.03, 0.014, 0.012, 0.014, '#c4161c'))
  parts.push(...on(bits, -0.08, 0.06))
  /* Đĩa dưa hấu đỏ */
  const slices = [shell([[0, 0.08, 0.08], [0.015, 0.15, 0.15], [0.02, 0.15, 0.15], [0.012, 0.002, 0.002]], { color: white, steps: 10, sides: 32 })]
  for (let i = 0; i < 5; i++) slices.push(shell([[0, 0.085, 0.017], [0.012, 0.085, 0.017], [0.03, 0.076, 0.015], [0.11, 0.004, 0.004]], { color: p => new THREE.Color(p.y < 0.01 ? '#1f6b2c' : p.y < 0.022 ? '#e8f0c0' : '#e0262b'), steps: 26, sides: 16 }).rotateX(-0.25).translate(0, 0.016, (i - 2) * 0.042))
  parts.push(...on(slices.map(m => m.rotateY(0.5)), 0.24, 0.36))
  return new THREE.Mesh(fuse(parts), material)
}
