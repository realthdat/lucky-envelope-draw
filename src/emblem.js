import * as THREE from 'three'
import { canvasTexture, inkPlane } from './scene.js'

const W = 1480, H = 960
const RED = '#f00', DARK = '#0f0'

/* Vẽ biểu tượng 2027, số 2 đầu là con dê. Kênh đỏ là nét chính, kênh lục là nét phụ */
export function drawEmblem(c) {
  /* Nét cọ: đường cong qua các điểm [x, y, bề rộng], hai đầu vuốt nhọn, có viền hở tách khỏi nét bên dưới */
  const brush = (color, points, gap = 9) => {
    const line = new THREE.CatmullRomCurve3(points.map(([x, y, w]) => new THREE.Vector3(x, y, w)), false, 'centripetal')
    const edge = extra => {
      const left = [], right = []
      for (let i = 0; i <= 90; i++) {
        const p = line.getPoint(i / 90), d = line.getTangent(i / 90), l = Math.hypot(d.x, d.y) || 1, r = Math.max(0.5, p.z / 2) + extra
        left.push([p.x - (d.y / l) * r, p.y + (d.x / l) * r])
        right.unshift([p.x + (d.y / l) * r, p.y - (d.x / l) * r])
      }
      c.beginPath()
      for (const p of [...left, ...right]) c.lineTo(...p)
      c.closePath()
    }
    if (gap) {
      c.globalCompositeOperation = 'destination-out'
      edge(gap)
      c.fill()
      c.globalCompositeOperation = 'source-over'
    }
    if (!color) return
    c.fillStyle = color
    edge(0)
    c.fill()
  }
  const cut = (points, w = 0) => brush(null, points, w || 0.01)
  const shape = (color, path) => {
    const p = new Path2D(path)
    c.globalCompositeOperation = 'destination-out'
    c.lineWidth = 16
    c.lineJoin = 'round'
    c.stroke(p)
    c.fill(p)
    c.globalCompositeOperation = 'source-over'
    if (!color) return
    c.fillStyle = color
    c.fill(p)
  }
  const hole = path => {
    c.globalCompositeOperation = 'destination-out'
    c.fill(new Path2D(path))
    c.globalCompositeOperation = 'source-over'
  }

  /* Nét chân kéo dài làm nền cho cả dãy số */
  brush(DARK, [[70, 872, 2], [250, 822, 26], [520, 800, 44], [820, 818, 40], [1080, 862, 22], [1300, 930, 2]])

  /* Cổ dê uốn thành thân số 2 */
  brush(DARK, [[528, 226, 3], [574, 290, 34], [606, 390, 52], [545, 540, 46], [420, 670, 34], [270, 780, 16], [180, 822, 2]])
  brush(RED, [[355, 235, 60], [455, 275, 112], [500, 390, 142], [440, 520, 132], [325, 640, 98], [205, 755, 56], [85, 850, 3]])
  brush(RED, [[205, 806, 3], [400, 748, 34], [560, 752, 26], [690, 772, 3]])
  cut([[400, 262, 2], [462, 350, 14], [452, 460, 17], [360, 580, 12], [235, 700, 2]])
  cut([[505, 330, 2], [518, 420, 9], [470, 520, 9], [390, 610, 2]])

  /* Bờm lượn trước cổ */
  brush(DARK, [[352, 330, 4], [398, 392, 26], [382, 462, 24], [318, 490, 12], [290, 462, 2]])
  brush(RED, [[330, 372, 3], [340, 420, 16], [306, 438, 2]])

  /* Hai sừng vuốt ra sau, có khía */
  brush(RED, [[352, 190, 40], [402, 122, 40], [492, 92, 32], [590, 122, 18], [650, 190, 2]])
  brush(DARK, [[300, 182, 46], [336, 98, 50], [430, 38, 42], [560, 36, 26], [690, 106, 2]])
  for (const [x, y, dx, dy] of [[300, 132, 48, 16], [324, 84, 42, 32], [362, 46, 32, 42], [412, 20, 18, 46], [466, 10, 6, 44]]) cut([[x, y, 1], [x + dx / 2 + 3, y + dy / 2, 7], [x + dx, y + dy, 1]])

  /* Tai lá */
  shape(RED, 'M368 214 C410 176 486 180 548 236 C490 262 420 262 368 214 Z')
  hole('M404 216 C440 200 480 208 512 232 C474 240 436 238 404 216 Z')

  /* Đầu nhìn nghiêng: trán, sống mũi, mõm, hàm */
  shape(RED, 'M304 162 C346 156 382 184 386 230 C390 280 358 318 312 328 C276 336 250 334 226 350 C208 364 186 366 172 356 C160 350 142 354 124 350 C98 344 88 326 98 306 C112 284 150 276 184 250 C222 218 256 170 304 162 Z')
  /* Má, sống mũi và miệng tách bằng nét hở */
  cut([[98, 330, 3], [138, 329, 5], [178, 316, 6], [214, 318, 1]])
  cut([[360, 214, 2], [352, 264, 9], [310, 298, 10], [262, 300, 2]])
  cut([[214, 238, 2], [188, 272, 6], [206, 296, 2]])
  hole('M114 306 C120 297 134 295 140 301 C134 311 122 313 114 306 Z')
  /* Mắt và nét mày sẫm */
  hole('M236 242 C250 218 280 212 304 224 C288 246 260 254 236 242 Z')
  c.fillStyle = DARK
  c.fill(new Path2D('M258 234 C260 222 282 220 284 230 C280 244 262 246 258 234 Z'))
  c.fill(new Path2D('M214 236 C236 192 288 180 326 214 C288 202 246 206 214 236 Z'))

  /* Chòm râu */
  brush(DARK, [[190, 368, 24], [180, 428, 28], [206, 492, 18], [250, 520, 2]], 5)
  brush(RED, [[232, 356, 20], [228, 410, 20], [254, 458, 12], [286, 470, 2]], 5)

  /* Số 0 */
  brush(DARK, [[894, 470, 2], [918, 580, 30], [858, 706, 34], [748, 768, 18], [660, 750, 2]])
  brush(RED, [[846, 470, 4], [806, 416, 26], [730, 414, 46], [650, 500, 76], [626, 626, 74], [700, 716, 42], [800, 672, 46], [852, 560, 48], [836, 452, 30], [778, 396, 3]])
  cut([[664, 500, 2], [634, 580, 11], [650, 668, 2]])

  /* Số 2 */
  brush(DARK, [[1140, 420, 2], [1160, 500, 26], [1118, 590, 26], [1020, 694, 2]])
  brush(RED, [[944, 512, 3], [968, 438, 30], [1042, 402, 44], [1096, 470, 60], [1056, 578, 56], [978, 676, 40], [914, 744, 6]])
  brush(RED, [[902, 752, 3], [980, 712, 40], [1062, 744, 44], [1160, 706, 3]])
  cut([[1080, 440, 2], [1086, 506, 9], [1036, 590, 2]])

  /* Số 7 */
  brush(DARK, [[1454, 372, 2], [1392, 520, 26], [1330, 650, 28], [1298, 800, 2]])
  brush(RED, [[1418, 384, 8], [1352, 510, 44], [1286, 640, 60], [1248, 790, 3]])
  brush(RED, [[1184, 478, 3], [1232, 412, 42], [1332, 424, 42], [1462, 348, 3]])
  brush(RED, [[1228, 588, 3], [1318, 566, 26], [1426, 578, 2]])
}

/* Tấm biểu tượng 2027 đặt dưới dòng chúc mừng, hiện dần từ trái sang phải */
export const createEmblem = () => inkPlane(canvasTexture(W, H, drawEmblem), H / W, [1.15, 0.16, 0.07], [0.46, 0.01, 0.016], [1.06, 0.66, 0.2], [0.78, 0.36, 0.02])
