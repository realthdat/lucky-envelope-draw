import '@fontsource/charm/vietnamese-400.css'
import '@fontsource/charm/latin-400.css'
import '@fontsource/charm/vietnamese-700.css'
import '@fontsource/charm/latin-700.css'
import '@fontsource/be-vietnam-pro/vietnamese-400.css'
import '@fontsource/be-vietnam-pro/latin-400.css'
import '@fontsource/be-vietnam-pro/vietnamese-600.css'
import '@fontsource/be-vietnam-pro/latin-600.css'
import './style.css'
import * as THREE from 'three'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { createSky, createTree, createPetals, createSwallows, createGreeting, createBlast, createSparks, createFireworks } from './scene.js'
import { createLixi, printCard, H } from './lixi.js'
import { createMeadow, createFireflies } from './meadow.js'
import { createBackdrop } from './backdrop.js'
import { createEmblem } from './emblem.js'
import { createGoats, createGoldenGoat } from './goats.js'
import { createFamily } from './family.js'
import { createDecor, scrollAnchors } from './decor.js'
import { WISHES } from './wishes.js'
import * as sfx from './sfx.js'

const TOTAL = 12
/* Mệnh giá trong bao; nhiều bao hơn mệnh giá thì lặp lại từ đầu danh sách */
const MONEY = [10000, 20000, 30000, 40000, 50000, 100000, 200000, 300000, 500000, 1000000]
const GRAND = Math.max(...MONEY)
const HOLD_Z = -4.6
const GREETING = 'Chúc Mừng Năm Mới'
const $ = id => document.getElementById(id)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
const V = (x, y, z) => new THREE.Vector3(x, y, z)

/* Texture chữ vẽ bằng canvas nên phải chờ font tải xong */
await Promise.all([document.fonts.load('700 40px Charm', 'Lộc số 1'), document.fonts.load('400 40px Charm', 'Lộc'), document.fonts.load('40px "UTM ThuPhap"', GREETING)])

const renderer = new THREE.WebGLRenderer({ canvas: $('scene'), powerPreference: 'high-performance' })
renderer.toneMapping = THREE.NeutralToneMapping
const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 300)
scene.add(camera)

const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }))
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.55, 0.6, 1)
composer.addPass(new RenderPass(scene, camera))
composer.addPass(bloom)
composer.addPass(new OutputPass())

/* Cảnh nền */
const meadow = createMeadow(15000), fireflies = createFireflies(70), goats = createGoats(calm), family = createFamily(calm)
const plant = createTree(calm), { tree, isle, hooks } = plant
const petals = createPetals(calm ? 40 : 130)
const sky = createSky(calm), backdrop = createBackdrop(), swallows = createSwallows(7)
const sparks = createSparks()
const fireworks = createFireworks(sparks)
scene.add(sky, backdrop, swallows, meadow, goats, family, fireflies, isle, tree, petals, sparks)

const ambient = new THREE.HemisphereLight()
const sun = new THREE.DirectionalLight(0xfff0d0, 0)
sun.position.set(-5, 8, 7)
const warm = new THREE.PointLight(0xffb06a, 95, 30)
warm.position.set(-3.5, 6, 7)
const rim = new THREE.PointLight(0xff6a4a, 60, 25)
rim.position.set(3, 7, -5)
scene.add(ambient, sun, warm, rim)

/* Tấm tối phía sau bao đang mở */
const dim = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ color: 0x050a20, transparent: true, opacity: 0, depthWrite: false }))
dim.position.z = HOLD_Z - 1.2
const lamp = new THREE.PointLight(0xffe0b8, 5, 7)
lamp.position.set(-0.6, 0.9, -1.6)
camera.add(dim, lamp)

const greeting = createGreeting(GREETING)
greeting.position.z = -32
const emblem = createEmblem()
emblem.position.z = greeting.position.z
camera.add(greeting, emblem)
const blast = createBlast(HOLD_Z)
camera.add(blast)
const champion = createGoldenGoat()
camera.add(champion)

/* Khung nhìn: màn ngang đặt cây lệch phải, màn dọc đặt cây ở nửa trên */
const view = { shift: 1, dist: 14, x: 0, y: 0 }
function resize() {
  const w = innerWidth, h = innerHeight, ratio = Math.min(devicePixelRatio, 1.75)
  renderer.setPixelRatio(ratio)
  renderer.setSize(w, h, false)
  composer.setPixelRatio(ratio)
  composer.setSize(w, h)
  camera.aspect = w / h
  const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
  /* Khớp với mốc max-aspect-ratio trong style.css; màn dọc lùi camera để trên cây còn chỗ cho dòng chữ */
  const wide = camera.aspect > 1.2
  view.dist = wide ? Math.max(12.5, 7.6 / (half * camera.aspect)) : Math.max(27.5, 4.4 / (half * camera.aspect))
  view.x = wide ? -0.17 : 0
  view.y = wide ? -0.075 : 0.06
  /* Dòng chữ gắn theo camera nên phải bù lại độ lệch của khung nhìn */
  const tall = 2 * half * -greeting.position.z, broad = tall * camera.aspect
  /* Màn hình ngang: dòng chữ thẳng lề trái với tựa đề, số 2027 nằm giữa bên dưới, cả hai chừa tán cây */
  const left = Math.min(96, Math.max(24, w * 0.06)), long = wide ? Math.min(w * 0.48, h * 0.74) : Math.min(w * 0.86, h * 0.5), mark = h * (wide ? 0.3 : 0.145)
  const middle = wide ? left + long / 2 : w / 2, crown = w * (0.5 - view.x) - h * 0.5
  const put = (o, size, x, y) => {
    o.scale.setScalar((tall * size) / h)
    o.position.x = broad * (x / w + view.x - 0.5)
    o.position.y = tall * (0.5 - y - view.y)
  }
  /* Cả nhà đứng bên trái gốc cây; màn dọc thì đứng phía trước vì hai bên không đủ chỗ */
  if (wide) family.userData.place(-4.1, -1.1, true)
  else family.userData.place(-1.85, 3.2, false)
  put(greeting, long, middle, wide ? 0.115 : 0.105)
  put(emblem, mark, wide ? Math.min(middle, crown - mark / 2) : middle, wide ? 0.292 : 0.2)
  sparks.material.uniforms.scale.value = (h * ratio) / (2 * half)
}
addEventListener('resize', () => { resize(); aimSky() })
resize()

const pointer = new THREE.Vector2(), look = new THREE.Vector2()
function placeCamera(t) {
  look.lerp(pointer, 0.04)
  const sway = calm ? 0 : 1, w = innerWidth, h = innerHeight
  camera.position.set((look.x * 0.7 + Math.sin(t * 0.17) * 0.25) * sway, 3.1 + look.y * 0.25 * sway, view.dist)
  camera.lookAt(0, 3.55, 0)
  /* quake làm rung cả màn hình khi bao nổ */
  const q = quake * h * 0.028
  camera.rotateZ(Math.sin(t * 67) * 0.022 * quake)
  camera.setViewOffset(w, h, w * view.x * view.shift + Math.sin(t * 83) * q, h * view.y * view.shift + Math.sin(t * 97 + 1) * q, w, h)
  camera.updateMatrixWorld()
}

/* Mặt trời, mặt trăng mọc sau dãy núi bên phải; tính từ vị trí mong muốn trên màn hình ra điểm trên vòm trời */
function aimSky() {
  const wide = camera.aspect > 1.2, shift = view.shift
  view.shift = 1
  placeCamera(0)
  const dome = (x, y) => {
    const d = V(x * 2 - 1, 1 - y * 2, 0.5).unproject(camera).sub(camera.position).normalize(), b = d.dot(camera.position)
    return d.multiplyScalar(-b + Math.sqrt(b * b - camera.position.lengthSq() + 120 ** 2)).add(camera.position)
  }
  const x = wide ? 0.925 : 0.84, y = wide ? 0.285 : 0.18, r = wide ? 0.066 : 0.036, top = dome(x, y)
  sky.userData.aim(dome(x + 0.03, y + (wide ? 0.24 : 0.16)), top, top.clone().normalize().distanceTo(dome(x, y - r).normalize()))
  view.shift = shift
}

/* Hàng chờ chuyển động: gọi step(0..1) mỗi khung hình trong ms */
const tweens = new Set()
const ease = u => (u < 0.5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2)
const backOut = u => 1 + 2.2 * (u - 1) ** 3 + 1.2 * (u - 1) ** 2
const run = (ms, step, curve = ease) => new Promise(done => tweens.add({ t: 0, ms, step, curve, done }))

const anchors = scrollAnchors(plant.limbs)

/* Chọn điểm treo: ưu tiên phía trước và trên cao để bao xen kẽ cao thấp, không để hai bao che nhau ở cả dáng đào lẫn dáng mai */
function hangSpots() {
  const got = []
  const fits = p => p.y > 3.8 && p.y < 7 && Math.abs(p.x) < 3.9 && p.z > -0.8
  const clear = (p, q) => Math.abs(q.x - p.x) > 0.7 || Math.abs(q.y - p.y) > 1.1
  const rank = p => p.a.z + p.b.z + 0.6 * (p.a.y + p.b.y)
  /* Chừa khoảng trống cho đôi liễn hai bên thân */
  const free = (p, s) => Math.abs(p.x - s.x) > 0.58 || p.y - 1.12 > s.y - 0.24
  for (const p of hooks.filter(p => fits(p.a) && fits(p.b) && anchors.every(s => free(p.a, s.a) && free(p.b, s.b))).sort((p, q) => rank(q) - rank(p))) {
    if (got.length < TOTAL && got.every(q => clear(p.a, q.a) && clear(p.b, q.b))) got.push(p)
  }
  return got
}
const spots = hangSpots()
const decor = createDecor(plant, spots, anchors)

/* Thời điểm trong ngày: 0 là đêm (cây đào), 1 là ngày (cây mai) */
let day = 0, dayGoal = 0, time = 0
const mix = (a, b, t) => a + (b - a) * t
const SKY = [0x8296e0, 0xdcecff].map(c => new THREE.Color(c)), EARTH = [0x2a1420, 0x8a7a50].map(c => new THREE.Color(c))

/* Đưa toàn bộ cảnh về thời điểm d */
function applyDay(d) {
  for (const o of [sky, backdrop, meadow, goats, family, fireflies, isle, tree, petals, greeting, emblem]) o.userData.setDay(d)
  decor.setDay(d)
  ambient.color.lerpColors(...SKY, d)
  ambient.groundColor.lerpColors(...EARTH, d)
  ambient.intensity = mix(1.1, 1.7, d)
  sun.intensity = mix(0, 1.9, THREE.MathUtils.smoothstep(d, 0.4, 1))
  warm.intensity = mix(95, 18, d)
  rim.intensity = mix(60, 10, d)
  bloom.strength = mix(0.55, 0.3, d)
  for (const b of hanging) hangAt(b.userData.pivot, b.userData.spot, d)
  document.body.classList.toggle('day', d > 0.5)
}

const hangAt = (pivot, p, d) => pivot.position.lerpVectors(p.a, p.b, THREE.MathUtils.smoothstep(d, 0.2, 0.8))

/* Đổi biểu tượng của nút; tên nút hiện khi rê chuột và cho trình đọc màn hình */
function setTool(id, on, label) {
  $(id).classList.toggle('is-on', !!on)
  $(id).title = label
  $(id).setAttribute('aria-label', label)
}

/* Đổi ngày đêm; bấm lại giữa chừng thì cảnh quay ngược từ chỗ đang dở */
function setTheme(goal) {
  dayGoal = goal
  setTool('theme', goal, goal ? 'Về đêm giao thừa' : 'Sang sáng mùng Một')
  document.querySelector('meta[name=theme-color]').content = goal ? '#8ec3dc' : '#0a1230'
  try { localStorage.setItem('hai-loc-theme', goal ? 'day' : 'night') } catch { /* trình duyệt chặn lưu trữ */ }
}

const shuffle = a => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

let hanging = [], money = [], wishes = [], held = null, busy = false, shake = 0, quake = 0, charging = false

/* Treo đầy cây và trộn lại mệnh giá */
function hangAll() {
  money = shuffle(spots.map((_, i) => MONEY[i % MONEY.length]))
  /* Chỉ khi chạy npm run dev: mở trang với #giai-lon để bao đầu tiên là giải lớn nhất */
  if (import.meta.env.DEV && location.hash === '#giai-lon') money.sort((a, b) => a - b)
  wishes = shuffle([...WISHES])
  hanging = spots.map((p, i) => {
    const pivot = new THREE.Group(), bag = createLixi(i), drop = 0.16
    hangAt(pivot, p, day)
    const thread = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, drop, 4).translate(0, -drop / 2, 0), new THREE.MeshBasicMaterial({ color: 0xd9a441 }))
    bag.position.y = -drop - H / 2
    bag.userData.pivot = pivot
    bag.userData.spot = p
    bag.userData.phase = i * 1.7
    pivot.rotation.y = Math.sin(i * 2.4) * 0.28
    pivot.add(thread, bag)
    tree.add(pivot)
    return bag
  })
  counter()
}

/* Cập nhật nút hái lộc theo số bao còn lại */
function counter() {
  const n = hanging.length, el = $('pick')
  el.classList.toggle('is-empty', !n)
  el.style.setProperty('--hp', n / spots.length)
  /* Mỗi bao còn lại là một khấc sáng trên vòng */
  el.querySelector('.ring').style.strokeDasharray = '.8 .2 '.repeat(n) + '0 99'
  el.title = n ? `Hái giúp tôi một bao (còn ${n} bao trên cành)` : 'Cành đã hết lộc, treo lại từ đầu'
  el.setAttribute('aria-label', el.title)
}

const GOLD = ['#ffcf6a', '#ffe9b0', '#ff9d5c'].map(c => new THREE.Color(c))
function goldBurst(at, n, power) {
  const v = V(0, 0, 0)
  for (let i = 0; i < n; i++) sparks.userData.emit(at, v.randomDirection().multiplyScalar(power * (0.3 + Math.random() * 0.8)), GOLD[i % 3], 0.8 + Math.random() * 1.2, 0.025 + Math.random() * 0.025, 1.1)
}

const PAPER = ['#ff4a3d', '#ffcf6a', '#ff8fb4', '#ffe9b0'].map(c => new THREE.Color(c))
/* Hạt giấy đỏ vàng bắn lên rồi rơi chậm */
function confetti(at, n) {
  const v = V(0, 0, 0)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.4 + Math.random() * 2.6
    sparks.userData.emit(at, v.set(Math.cos(a) * r, 1.5 + Math.random() * 4, Math.sin(a) * r * 0.5), PAPER[i % 4], 1.6 + Math.random() * 1.6, 0.05 + Math.random() * 0.04, 3.4)
  }
}

/* Bao rung mạnh dần, hút hạt sáng vào trong, rồi co lại một nhịp trước khi bung */
async function charge(bag) {
  const s0 = bag.scale.x, fx = blast.userData.state, { flap } = bag.userData, at = V(0, 0, 0), v = V(0, 0, 0)
  sfx.roll()
  sfx.riser(1.7)
  navigator.vibrate?.([30, 90, 40, 70, 50, 50, 70, 40, 90, 30, 120, 20, 200])
  charging = true
  await run(1700, u => {
    const k = calm ? 0 : u * u
    bag.rotation.z = Math.sin(time * 88) * 0.17 * k
    bag.rotation.y = Math.sin(time * 61) * 0.3 * k
    bag.position.x = Math.sin(time * 103) * 0.075 * k
    bag.position.y = -0.1 + Math.sin(time * 79) * 0.055 * k
    bag.scale.setScalar(s0 * (1 + 0.12 * u + Math.sin(time * 40) * 0.025 * k))
    flap.rotation.x = -0.02 - Math.abs(Math.sin(time * 47)) * 0.3 * k
    fx.glow = u * 0.9
    quake = k * 0.4
    if (calm) return
    bag.getWorldPosition(at)
    for (let i = 0; i < 1 + u * 7; i++) {
      const a = Math.random() * Math.PI * 2, r = 1 + Math.random() * 1.1
      v.set(Math.cos(a) * r, Math.sin(a) * r, 0)
      sparks.userData.emit(v.clone().add(at), v.multiplyScalar(-2.7), GOLD[i % 3], 0.5, 0.05, 0)
    }
  }, u => u)
  bag.rotation.set(0, 0, 0)
  bag.position.set(0, -0.1, HOLD_Z)
  await run(130, u => {
    bag.scale.set(s0 * (1.12 + u * 0.1), s0 * (1.12 - u * 0.3), s0)
    flap.rotation.x = -0.02
  })
  charging = false
  run(420, u => { bag.scale.set(s0 * (1.22 - u * 0.22), s0 * (0.82 + u * 0.18), s0) }, backOut)
}

/* Vụn vàng bay từ sâu trong màn hình về phía người xem */
function goldStream(n, from) {
  const p = V(0, 0, 0), v = V(0, 0, 0)
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, r = 0.8 + Math.random() * 3
    camera.localToWorld(p.set(Math.cos(a) * r, Math.sin(a) * r * 0.8, from * (0.4 + Math.random() * 0.6)))
    v.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 14 + Math.random() * 10).applyQuaternion(camera.quaternion)
    sparks.userData.emit(p, v, GOLD[i % 3], 0.9, 0.05, 0)
  }
}

/* Mưa vàng rơi trong lúc xem giải lớn nhất */
function goldRain(ms) {
  const p = V(0, 0, 0), v = V(0, 0, 0)
  return run(ms, () => {
    for (let i = 0; i < 5; i++) {
      const z = -2.5 - Math.random() * 4
      camera.localToWorld(p.set((Math.random() - 0.5) * -z * 1.5 * Math.max(0.6, camera.aspect), -z * 0.5, z))
      sparks.userData.emit(p, v.set((Math.random() - 0.5) * 0.6, -0.6, 0), i % 2 ? GOLD[i % 3] : PAPER[i % 4], 2.6, 0.05 + Math.random() * 0.05, 1.7)
    }
  }, u => u)
}

/* Cảnh riêng của giải lớn nhất: màn hình tối lại, bao bị hút vào một đốm sáng,
   dê vàng phi từ đó ra, nhảy chậm qua người xem rồi bao bật trở lại */
async function stampede(bag, size) {
  const fx = blast.userData.state, fov = camera.fov, { pose } = champion.userData, scale = 1.25, STRIDE = 0.36
  document.body.classList.add('cinema')
  await run(550, u => { dim.material.opacity = 0.62 + u * 0.33 })
  sfx.riser(0.6)
  await run(600, u => {
    bag.scale.setScalar(size * Math.max(0.001, 1 - u))
    bag.rotation.z = u * 5
    fx.glow = 0.4 + u
  }, u => u ** 3)
  bag.visible = false
  bag.rotation.set(0, 0, 0)

  champion.scale.setScalar(scale)
  champion.visible = true
  fx.raysTo = 0.24
  let gait = 0, then = time
  const stride = rate => { gait += ((time - then) / STRIDE) * Math.PI * 2 * rate; then = time }
  sfx.gallop(2.3, STRIDE)
  await run(2300, u => {
    stride(1)
    pose(gait, 0)
    champion.position.set(Math.sin(u * 5) * 0.25 * (1 - u), -1.55, mix(-34, -6.4, u))
    camera.fov = fov + 14 * u
    fx.glow = 0.3 + u * 0.15
    quake = 0.06 + u * u * 0.4
    goldStream(1 + u * 6, -26)
  }, u => 1 - (1 - u) ** 1.6)

  sfx.whoosh(1.9)
  navigator.vibrate?.([20, 60, 30, 60, 40, 60, 260])
  await run(1900, u => {
    stride(0.25)
    pose(gait, THREE.MathUtils.smoothstep(u, 0, 0.35))
    champion.position.set(0, -1.55 + u ** 3 * 0.9, mix(-6.4, -0.6, u))
    camera.fov = fov + 14 * (1 - u * 0.6)
    fx.glow = 0.45
    /* Chớp sáng nuốt trọn khung hình ngay khi đầu dê chạm vào màn hình */
    fx.flash = 2.4 * THREE.MathUtils.smoothstep(u, 0.84, 0.97)
    quake = 0.1
    goldStream(3, -9)
  }, u => u + (0.86 * Math.sin(u * Math.PI * 2)) / (Math.PI * 2))

  champion.visible = false
  camera.fov = fov
  fx.flash = 2.2
  document.body.classList.remove('cinema')
  dim.material.opacity = 0.62
  bag.visible = true
  await run(260, u => { bag.scale.setScalar(size * (0.15 + u * 0.85)) }, backOut)
}

/* Hái một bao: rung cành, bay về trước mặt, mở nắp, rút thẻ lộc */
async function pick(bag) {
  if (busy) return
  busy = true
  hanging.splice(hanging.indexOf(bag), 1)
  document.body.classList.add('picking')
  const { flap, card, pivot } = bag.userData, wish = wishes.pop() ?? WISHES[hanging.length % WISHES.length]
  const prize = money.pop(), grand = prize === GRAND
  printCard(card, prize, grand)
  sfx.pluck()
  shake = calm ? 0 : 1
  goldBurst(bag.getWorldPosition(V(0, 0, 0)), 40, 1.4)
  bag.rotation.set(0, 0, 0)
  camera.attach(bag)
  tree.remove(pivot)
  held = bag

  const p0 = bag.position.clone(), q0 = bag.quaternion.clone(), hold = V(0, -0.1, HOLD_Z)
  const q1 = new THREE.Quaternion(), spin = new THREE.Quaternion(), up = V(0, 1, 0), turns = calm ? 0 : Math.PI * 2
  const size = Math.min(1.5, camera.aspect * 2.2)
  await run(1300, u => {
    bag.position.lerpVectors(p0, hold, u)
    bag.position.y += Math.sin(u * Math.PI) * 0.35
    bag.quaternion.slerpQuaternions(q0, q1, u).multiply(spin.setFromAxisAngle(up, u * turns))
    bag.scale.setScalar(1 + (size - 1) * u)
    dim.material.opacity = u * 0.62
    view.shift = 1 - u
  })
  await charge(bag)
  if (grand && !calm) await stampede(bag, size)

  card.visible = true
  const mouth = bag.localToWorld(V(0, H / 2, 0.1))
  sfx.boom()
  goats.userData.startle()
  if (grand) sfx.victory()
  else sfx.gong()
  navigator.vibrate?.(260)
  if (calm) blast.userData.state.raysTo = 0.42
  else { blast.userData.boom(); quake = 1 }
  goldBurst(mouth, calm ? 60 : 420, 5.2)
  confetti(mouth, calm ? 20 : 160)
  if (day < 0.5 || grand) for (let i = 0; i < (grand ? 9 : 4); i++) fireworks.launch()
  if (grand && !calm) {
    confetti(mouth, 420)
    goldRain(7000)
  }
  await Promise.all([
    run(620, u => { flap.rotation.x = -0.02 - u * Math.PI * 1.06 }, backOut),
    run(560, u => {
      card.position.y = u * H * 0.98
      bag.position.y = -0.1 - u * 0.42
    }, backOut),
  ])
  const y0 = card.position.y
  await run(700, u => {
    card.position.set(0, y0 * (1 - u), u * 0.2)
    bag.position.y = -0.52 + u * 0.66
    card.scale.setScalar(1 + u * 0.14)
  }, backOut)
  $('wish').textContent = wish
  $('result').hidden = false
  $('next').focus({ preventScroll: true })
  /* Chờ một nhịp để cú chạm dồn lúc mở bao không cất thẻ ngay */
  await run(500, () => {})
  busy = false
}

/* Cất bao vừa mở và quay lại cành đào */
async function putAway() {
  if (busy || !held) return
  busy = true
  const bag = held, y = bag.position.y, s = bag.scale.x
  $('result').hidden = true
  blast.userData.state.raysTo = 0
  await run(650, u => {
    bag.position.y = y - u * 2.6
    bag.scale.setScalar(s * (1 - u * 0.5))
    dim.material.opacity = 0.62 * (1 - u)
    view.shift = u
  })
  camera.remove(bag)
  bag.userData.card.traverse(({ material }) => {
    material.map.dispose()
    material.dispose()
  })
  held = null
  busy = false
  counter()
  document.body.classList.remove('picking')
  $('pick').focus({ preventScroll: true })
}

/* Tìm bao lì xì nằm dưới con trỏ */
const ray = new THREE.Raycaster()
function bagAt(e) {
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera)
  let o = ray.intersectObjects(hanging, true)[0]?.object
  while (o && !hanging.includes(o)) o = o.parent
  return o
}

let hover = null
addEventListener('pointermove', e => {
  pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2)
  hover = !busy && !held && e.target === renderer.domElement ? bagAt(e) : null
  renderer.domElement.style.cursor = hover ? 'pointer' : ''
})
renderer.domElement.addEventListener('click', e => {
  sfx.wake()
  if (busy || held) return
  const bag = bagAt(e)
  if (!bag) return touch.matches && tap()
  clearTimeout(tapTimer)
  taps = 0
  pick(bag)
})

/* Cử chỉ ẩn trên màn hình cảm ứng: chạm liền 2 lần vào chỗ trống để đổi ngày đêm, 3 lần để bật tắt âm thanh */
const touch = matchMedia('(hover: none) and (pointer: coarse)')
let taps = 0, tapTimer
function tap() {
  clearTimeout(tapTimer)
  taps++
  tapTimer = setTimeout(() => {
    const n = taps
    taps = 0
    if (busy || held) return
    if (n === 2) $('theme').click()
    if (n === 3) {
      $('sound').click()
      navigator.vibrate?.(25)
      sfx.pluck()
    }
  }, 350)
}
$('pick').onclick = () => {
  sfx.wake()
  if (busy || held) return
  if (hanging.length) pick(hanging[(Math.random() * hanging.length) | 0])
  else hangAll()
}
/* Đang xem thẻ thì chạm bất kỳ đâu, trừ hai nút góc phải, để cất bao */
addEventListener('click', e => { if (!e.target.closest('.tools')) putAway() })
const showSound = on => setTool('sound', on, on ? 'Tắt âm thanh' : 'Bật âm thanh')
showSound(true)
$('sound').onclick = () => showSound(sfx.toggle())

hangAll()
if (calm) for (const o of [greeting, emblem]) o.userData.show(1)
else run(3600, greeting.userData.show, u => u).then(() => run(1600, emblem.userData.show, u => u))

let saved = null
try { saved = localStorage.getItem('hai-loc-theme') } catch { /* trình duyệt chặn lưu trữ */ }
setTheme(saved === 'day' ? 1 : 0)
day = dayGoal
aimSky()
applyDay(day)
$('theme').onclick = () => {
  sfx.wake()
  sfx.wind()
  setTheme(dayGoal ? 0 : 1)
}

/* Bóng lời thoại đi theo đầu người nói, không tràn khỏi mép màn hình */
const mouth = V(0, 0, 0), above = V(0, 0, 0), words = document.createRange()
function showSpeech() {
  const el = $('speech'), text = busy || held ? null : family.userData.speech(mouth, above)
  el.hidden = !text
  if (!text) return
  if (el.textContent !== text) el.textContent = text
  mouth.project(camera)
  above.project(camera)
  const x = ((mouth.x + 1) / 2) * innerWidth, y = ((1 - mouth.y) / 2) * innerHeight, base = Math.min(y - 10, ((1 - above.y) / 2) * innerHeight), half = el.offsetWidth / 2
  /* Màn ngang thì né sang phải chữ Hái Lộc, miễn là đuôi bóng vẫn chỉ đúng người */
  words.selectNodeContents($('intro').querySelector('h1'))
  const title = words.getBoundingClientRect(), beside = title.top < base && title.right < x
  const low = beside ? Math.min(title.right + 10 + half, x + half - 28) : half + 10
  const left = THREE.MathUtils.clamp(x, low, innerWidth - half - 10)
  el.style.translate = `calc(${left}px - 50%) calc(${base}px - 100%)`
  el.style.setProperty('--tail', `${half + x - left}px`)
  el.style.setProperty('--reach', `${y - base}px`)
}

let last = performance.now()
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, Math.max(0, now - last) / 1000)
  last = now
  time += dt
  for (const w of tweens) {
    w.t = Math.min(1, w.t + (dt * 1000) / w.ms)
    w.step(w.curve(w.t))
    if (w.t === 1) { tweens.delete(w); w.done() }
  }
  if (held && !calm) held.userData.card.userData.drum.rotation.z -= dt * 0.2
  if (day !== dayGoal) {
    const step = dt / (calm ? 0.8 : 5)
    day = dayGoal ? Math.min(1, day + step) : Math.max(0, day - step)
    applyDay(day)
  }
  const gust = calm ? 0 : 4 * day * (1 - day)
  shake *= Math.exp(-3 * dt)
  if (!charging) quake *= Math.exp(-3.4 * dt)
  blast.userData.update(time, dt, charging)
  /* Dê càng gần đèn càng dịu để mặt không bị cháy sáng */
  lamp.intensity = champion.visible
    ? Math.min(6, 0.5 + (champion.position.z + 1.1) ** 2 * 0.22)
    : 5 + blast.userData.state.flash * 30 + blast.userData.state.glow * 5
  tree.rotation.z = Math.sin(time * 26) * 0.012 * shake + Math.sin(time * 0.6) * 0.004 + Math.sin(time * 3.1) * 0.014 * gust
  for (const b of hanging) {
    b.userData.pivot.rotation.z = Math.sin(time * 1.1 + b.userData.phase) * (calm ? 0.01 : 0.05 + gust * 0.14) + Math.sin(time * 19 + b.userData.phase) * 0.12 * shake
    b.scale.setScalar(THREE.MathUtils.lerp(b.scale.x, b === hover ? 1.15 : 1, 0.15))
  }
  meadow.userData.update(time, gust)
  tree.userData.update(time, calm ? 0 : gust)
  backdrop.userData.update(time)
  goats.userData.update(time, dt)
  family.userData.update(time, dt, busy || held)
  fireflies.userData.uniforms.time.value = time
  decor.update(time, calm ? 0 : gust + shake)
  petals.userData.update(time, dt, gust)
  sky.userData.update(time)
  swallows.userData.update(time, day)
  fireworks.update(dt, day < 0.3)
  sparks.userData.update(dt)
  greeting.userData.fade(view.shift)
  emblem.userData.fade(view.shift)
  placeCamera(time)
  showSpeech()
  goats.userData.uniforms.scale.value = family.userData.uniforms.scale.value = fireflies.userData.uniforms.scale.value = decor.leds.userData.uniforms.scale.value = sparks.material.uniforms.scale.value
  composer.render(dt)
})
