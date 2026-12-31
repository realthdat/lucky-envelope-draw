import * as THREE from 'three'
import { canvasTexture } from './scene.js'
import drumUrl from './assets/drum.webp'

export const W = 0.62, H = 0.96
const WORDS = ['Lộc', 'Phúc', 'Thọ', 'An', 'Tài', 'Hỷ']

/* Tấm phẳng theo một hình bất kỳ, UV trải đúng khung w x h có gốc ở (x0, y0) */
function sheet(shape, x0, y0, w, h) {
  const g = new THREE.ShapeGeometry(shape, 8), p = g.attributes.position, uv = g.attributes.uv
  for (let i = 0; i < p.count; i++) uv.setXY(i, (p.getX(i) - x0) / w, (p.getY(i) - y0) / h)
  return g
}

function roundRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(-x - r, y).quadraticCurveTo(-x, y, -x, y + r)
  s.lineTo(-x, -y - r).quadraticCurveTo(-x, -y, -x - r, -y)
  s.lineTo(x + r, -y).quadraticCurveTo(x, -y, x, -y - r)
  s.lineTo(x, y + r).quadraticCurveTo(x, y, x + r, y)
  return s
}

const FLAP = 0.3
const flapShape = new THREE.Shape()
flapShape.moveTo(-W / 2, 0)
flapShape.lineTo(W / 2, 0)
flapShape.quadraticCurveTo(W / 2 - 0.02, -0.12, 0.08, -FLAP + 0.015)
flapShape.quadraticCurveTo(0, -FLAP - 0.015, -0.08, -FLAP + 0.015)
flapShape.quadraticCurveTo(-W / 2 + 0.02, -0.12, -W / 2, 0)

const BODY = sheet(roundRect(W, H, 0.03), -W / 2, -H / 2, W, H)
const FLAP_GEO = sheet(flapShape, -W / 2, -FLAP, W, FLAP)
const CARD = sheet(roundRect(W - 0.07, H - 0.08, 0.02), -(W - 0.07) / 2, -(H - 0.08) / 2, W - 0.07, H - 0.08)

/* Hoa mai năm cánh vẽ nét vàng */
function blossom(c, x, y, r) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2 - Math.PI / 2
    c.beginPath()
    c.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.42, 0, 7)
    c.stroke()
  }
  c.beginPath()
  c.arc(x, y, r * 0.16, 0, 7)
  c.fill()
}

function goldInk(c, w, h) {
  const g = c.createLinearGradient(0, 0, w, h)
  g.addColorStop(0, '#ffe29a')
  g.addColorStop(0.45, '#e2a83c')
  g.addColorStop(0.6, '#ffe6a6')
  g.addColorStop(1, '#c98a28')
  c.fillStyle = c.strokeStyle = g
}

const frontTexture = word => canvasTexture(512, 793, (c, w, h) => {
  c.fillStyle = '#b8141b'
  c.fillRect(0, 0, w, h)
  c.strokeStyle = 'rgba(90,0,8,.28)'
  c.lineWidth = 3
  for (let y = 0; y < h + 40; y += 40) for (let x = (y / 40) % 2 ? 0 : 40; x < w + 40; x += 80) for (const r of [40, 27, 14]) {
    c.beginPath()
    c.arc(x, y, r, Math.PI, 0)
    c.stroke()
  }
  goldInk(c, w, h)
  c.lineWidth = 7
  c.strokeRect(24, 24, w - 48, h - 48)
  c.lineWidth = 2.5
  c.strokeRect(38, 38, w - 76, h - 76)
  c.save()
  c.beginPath()
  c.arc(w / 2, h * 0.58, 140, 0, 7)
  c.fillStyle = '#9b0d14'
  c.fill()
  c.restore()
  c.lineWidth = 6
  c.beginPath()
  c.arc(w / 2, h * 0.58, 140, 0, 7)
  c.stroke()
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.font = '700 124px Charm'
  c.fillText(word, w / 2, h * 0.58)
  c.lineWidth = 4
  for (const [x, y, r] of [[92, h - 96, 34], [148, h - 72, 20], [w - 92, h - 96, 34], [w - 148, h - 72, 20]]) blossom(c, x, y, r)
})

let shared
function materials() {
  if (shared) return shared
  const paper = (map, k = 0.3) => new THREE.MeshStandardMaterial({ map, side: THREE.DoubleSide, roughness: 0.62, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: k })
  const flap = canvasTexture(512, 248, (c, w, h) => {
    c.fillStyle = '#9d0c14'
    c.fillRect(0, 0, w, h)
    goldInk(c, w, h)
    c.lineWidth = 6
    c.beginPath()
    c.moveTo(16, 0)
    c.quadraticCurveTo(28, h * 0.36, w / 2 - 62, h * 0.88)
    c.quadraticCurveTo(w / 2, h * 1.0, w / 2 + 62, h * 0.88)
    c.quadraticCurveTo(w - 28, h * 0.36, w - 16, 0)
    c.stroke()
    c.lineWidth = 5
    blossom(c, w / 2, h * 0.5, 50)
  })
  shared = { front: WORDS.map(w => paper(frontTexture(w))), flap: paper(flap), back: new THREE.MeshStandardMaterial({ color: 0x8c0c12, side: THREE.DoubleSide, roughness: 0.7, emissive: 0x4a0508 }) }
  return shared
}

/* Tạo một bao lì xì: thân hai lớp, nắp xoay theo mép trên, thẻ lộc nằm giữa */
export function createLixi(i) {
  const m = materials(), g = new THREE.Group()
  const back = new THREE.Mesh(BODY, m.back)
  back.position.z = -0.012
  const front = new THREE.Mesh(BODY, m.front[i % m.front.length])
  front.position.z = 0.012
  const flap = new THREE.Group()
  flap.add(new THREE.Mesh(FLAP_GEO, m.flap))
  flap.position.set(0, H / 2, 0.018)
  flap.rotation.x = -0.02
  const card = new THREE.Mesh(CARD, new THREE.MeshBasicMaterial({ color: 0xe9dcc0 }))
  card.visible = false
  g.add(back, front, flap, card)
  g.userData = { flap, card }
  return g
}

/* Một nét gấp khúc qua các điểm */
function line(c, points) {
  c.beginPath()
  for (const p of points) c.lineTo(...p)
  c.stroke()
}

/* Hồi văn ở hai góc trên của thẻ */
function corners(c, w, inset) {
  for (const side of [1, -1]) {
    c.save()
    c.translate(side > 0 ? inset : w - inset, inset)
    c.scale(side, 1)
    line(c, [[14, 84], [28, 84], [28, 104], [0, 104], [0, 0], [104, 0], [104, 28], [84, 28], [84, 14]])
    line(c, [[16, 62], [16, 16], [62, 16], [62, 38], [38, 38], [38, 62], [14, 62]])
    c.restore()
  }
}

export const drumMap = new THREE.TextureLoader().load(drumUrl)
drumMap.colorSpace = THREE.SRGBColorSpace
drumMap.anisotropy = 8
const DRUM = new THREE.CircleGeometry(((W - 0.07) * 195) / 512, 64)

const PLAIN = { title: 'Lộc Xuân', inner: '#fffaea', outer: '#f6dca6', ink: '#b8141b', halo: '#fffaea', frame: '#b8141b', wave: '#b8141b', crest: '#f0bf5c', gold: '#c98a28', petal: '#fff4d8', drum: 0xd6a878 }
/* Thẻ giải lớn nhất: nền đỏ, chữ vàng */
const GRAND = { title: 'Giải Đặc Biệt', inner: '#d3222a', outer: '#7c0710', ink: '#ffe08a', halo: '#7c0710', frame: '#ffd36b', wave: '#f2b63c', crest: '#a30f17', gold: '#ffd36b', petal: '#8f0b13', drum: 0xffc890 }

/* In mệnh giá lên thẻ lộc: giấy hoa văn, trống đồng xoay được ở giữa, chữ trên cùng */
export function printCard(card, money, grand) {
  const look = grand ? GRAND : PLAIN
  card.material.map = canvasTexture(1024, 1640, c => {
    const w = 512, h = 820
    c.scale(2, 2)
    const paper = c.createRadialGradient(w / 2, 410, 40, w / 2, 410, 520)
    paper.addColorStop(0, look.inner)
    paper.addColorStop(1, look.outer)
    c.fillStyle = paper
    c.fillRect(0, 0, w, h)

    /* Sóng nước dưới chân thẻ */
    c.save()
    c.beginPath()
    c.rect(40, 40, w - 80, h - 80)
    c.clip()
    c.lineWidth = 3
    for (let row = 0; row < 5; row++) for (let x = row % 2 ? 0 : 36; x < w + 36; x += 72) {
      const y = 706 + row * 22
      c.beginPath()
      c.arc(x, y, 36, 0, 7)
      c.fillStyle = look.wave
      c.fill()
      c.strokeStyle = look.crest
      for (const r of [34, 23, 12]) {
        c.beginPath()
        c.arc(x, y, r, 0, 7)
        c.stroke()
      }
    }
    c.restore()

    c.strokeStyle = look.frame
    c.lineWidth = 7
    c.strokeRect(22, 22, w - 44, h - 44)
    c.strokeStyle = look.gold
    c.lineWidth = 3
    c.strokeRect(34, 34, w - 68, h - 68)
    c.lineWidth = 4
    corners(c, w, 50)

    c.lineWidth = 5
    for (const [x, y, r] of [[w / 2, 648, 40], [w / 2 - 84, 658, 24], [w / 2 + 84, 658, 24]]) {
      c.fillStyle = look.petal
      c.beginPath()
      c.arc(x, y, r * 1.02, 0, 7)
      c.fill()
      c.strokeStyle = c.fillStyle = look.gold
      blossom(c, x, y, r)
    }
  })
  card.material.needsUpdate = true

  const words = canvasTexture(1024, 1640, c => {
    const w = 512
    c.scale(2, 2)
    /* Viền sáng quanh chữ để tách khỏi hoa văn */
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.strokeStyle = look.halo
    c.fillStyle = look.ink
    const write = (text, size, y) => {
      c.font = `700 ${size}px Charm`
      c.lineWidth = 14
      c.strokeText(text, w / 2, y)
      c.fillText(text, w / 2, y)
    }
    write(look.title, grand ? 62 : 76, 158)
    const text = money.toLocaleString('vi-VN')
    c.font = '700 100px Charm'
    write(text, Math.min(150, (100 * 404) / c.measureText(text).width), 400)
    write('đồng', 58, 510)
  })
  words.premultiplyAlpha = true
  const drum = new THREE.Mesh(DRUM, new THREE.MeshBasicMaterial({ map: drumMap, color: look.drum, transparent: true, depthWrite: false }))
  const text = new THREE.Mesh(CARD, new THREE.MeshBasicMaterial({ map: words, color: card.material.color, transparent: true, premultipliedAlpha: true, depthWrite: false }))
  drum.position.z = 0.003
  text.position.z = 0.006
  card.add(drum, text)
  card.userData.drum = drum
}
