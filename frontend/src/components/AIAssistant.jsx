import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'

const CASUAL = ['Noted!', 'Got it!', 'Done!', 'All set!', 'Okay, logged!', 'Sure thing!']

function speakText(text, intent, onStart, onEnd) {
  if (!window.speechSynthesis) return
  window.speechSynthesis.cancel()
  if (intent === 'error') return
  const msg = intent === 'record' ? CASUAL[Math.floor(Math.random() * CASUAL.length)] : text
  const u = new SpeechSynthesisUtterance(msg)
  u.lang = 'en-IN'; u.rate = 1.05
  const voices = window.speechSynthesis.getVoices()
  const pick = voices.find(v => v.lang.startsWith('en') && v.name.includes('Google')) || voices.find(v => v.lang.startsWith('en'))
  if (pick) u.voice = pick
  u.onstart = onStart; u.onend = onEnd; u.onerror = onEnd
  setTimeout(() => window.speechSynthesis.speak(u), 80)
}

function mat(color, metal = 0.9, rough = 0.1, emissive = null, emInt = 0) {
  return new THREE.MeshStandardMaterial({
    color, metalness: metal, roughness: rough,
    ...(emissive ? { emissive: new THREE.Color(emissive), emissiveIntensity: emInt } : {})
  })
}

function createRobot() {
  const chrome   = mat(0xd0e8ff, 0.95, 0.05)
  const darkMet  = mat(0x1a1f3a, 0.85, 0.15)
  const midMet   = mat(0x2a3060, 0.8, 0.2)
  const glowCyan = mat(0x000000, 0, 1, 0x00eeff, 3)
  const glowGreen= mat(0x000000, 0, 1, 0x00ff88, 3.5)
  const glowOrange=mat(0x000000, 0, 1, 0xff6600, 4)
  const glowRed  = mat(0x000000, 0, 1, 0xff1155, 3)
  const glowPurple=mat(0x000000, 0, 1, 0xaa44ff, 3)

  const root = new THREE.Group()

  // ── HEAD ──
  const head = new THREE.Group()
  head.position.set(0, 2.2, 0)

  // Skull — rounded box via sphere-scaled
  const skull = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.05, 0.95, 2, 2, 2), chrome)
  skull.castShadow = true
  head.add(skull)

  // Visor band
  const visor = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.32, 0.98),
    new THREE.MeshStandardMaterial({ color: 0x001a2a, metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.92 }))
  visor.position.set(0, 0.1, 0.0)
  head.add(visor)

  // Eyes — layered glow orbs
  const eyes = []
  for (const sx of [-0.26, 0.26]) {
    const eyeG = new THREE.Group()
    eyeG.position.set(sx, 0.1, 0.48)
    const outer = new THREE.Mesh(new THREE.SphereGeometry(0.14, 20, 20), glowCyan.clone())
    const inner = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 12),
      new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0xaaffff), emissiveIntensity: 6 }))
    inner.position.z = 0.07
    eyeG.add(outer, inner)
    head.add(eyeG)
    eyes.push(outer)
  }

  // Mouth LED strip
  const mouthLEDs = []
  for (let i = 0; i < 7; i++) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.06, 0.03), glowCyan.clone())
    led.position.set(-0.27 + i * 0.09, -0.25, 0.48)
    head.add(led)
    mouthLEDs.push(led)
  }

  // Ears (side panels)
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.5, 0.55), darkMet)
    ear.position.set(sx * 0.62, 0, 0)
    head.add(ear)
    const earTrim = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.18, 0.18), glowCyan.clone())
    earTrim.position.set(sx * 0.66, 0, 0)
    head.add(earTrim)
  }

  // Antenna
  const aStick = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.6, 10), midMet)
  aStick.position.set(0, 0.82, 0)
  head.add(aStick)
  const aBall = new THREE.Mesh(new THREE.SphereGeometry(0.10, 20, 20), glowOrange.clone())
  aBall.position.set(0, 1.15, 0)
  head.add(aBall)

  // Crown ridge
  const crown = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.7), midMet)
  crown.position.set(0, 0.56, 0)
  head.add(crown)

  root.add(head)

  // ── NECK ──
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.19, 0.3, 14), darkMet)
  neck.position.set(0, 1.55, 0)
  root.add(neck)

  // ── TORSO ──
  const torso = new THREE.Mesh(new THREE.BoxGeometry(1.55, 1.65, 1.05, 2, 2, 2), chrome)
  torso.position.set(0, 0.74, 0)
  torso.castShadow = true
  root.add(torso)

  // Chest panel
  const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.05),
    new THREE.MeshStandardMaterial({ color: 0x050a1a, metalness: 0.3, roughness: 0.05, transparent: true, opacity: 0.95 }))
  chestPanel.position.set(0, 0.9, 0.54)
  root.add(chestPanel)

  // Chest LEDs
  const chestLEDs = []
  const ledCols = [glowRed.clone(), glowGreen.clone(), glowCyan.clone(), glowOrange.clone()]
  for (let i = 0; i < 4; i++) {
    const led = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 10), ledCols[i])
    led.position.set(-0.19 + i * 0.13, 0.72, 0.58)
    root.add(led)
    chestLEDs.push(led)
  }

  // Chest arc reactor
  const reactorRing = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.025, 12, 40), glowCyan.clone())
  reactorRing.position.set(0, 0.95, 0.55)
  root.add(reactorRing)
  const reactorCore = new THREE.Mesh(new THREE.SphereGeometry(0.065, 14, 14),
    new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: new THREE.Color(0x00eeff), emissiveIntensity: 8 }))
  reactorCore.position.set(0, 0.95, 0.57)
  root.add(reactorCore)

  // Shoulder pads
  for (const sx of [-1, 1]) {
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), chrome)
    pad.position.set(sx * 0.88, 1.42, 0)
    pad.rotation.z = sx * 0.3
    root.add(pad)
  }

  // ── ARMS ──
  const arms = {}
  function makeArm(side) {
    const g = new THREE.Group()
    g.position.set(side * 1.0, 1.35, 0)
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.82, 12), chrome)
    upper.position.y = -0.41
    g.add(upper)
    const elbow = new THREE.Group()
    elbow.position.y = -0.82
    const joint = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 12), darkMet)
    elbow.add(joint)
    const fore = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.12, 0.72, 12), midMet)
    fore.position.y = -0.41
    elbow.add(fore)
    const hand = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.26, 0.32), chrome)
    hand.position.y = -0.83
    elbow.add(hand)
    // Wrist glow strip
    const wrist = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.02, 8, 30), glowPurple.clone())
    wrist.position.y = -0.77
    elbow.add(wrist)
    g.add(elbow)
    root.add(g)
    return { arm: g, elbow }
  }
  arms.lArm = makeArm(-1)
  arms.rArm = makeArm(1)

  // ── LEGS ──
  const legs = {}
  function makeLeg(side) {
    const g = new THREE.Group()
    g.position.set(side * 0.44, 0.07, 0)
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.92, 12), chrome)
    upper.position.y = -0.46
    g.add(upper)
    const knee = new THREE.Group()
    knee.position.y = -0.92
    const kneePad = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), darkMet)
    knee.add(kneePad)
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.82, 12), midMet)
    lower.position.y = -0.46
    knee.add(lower)
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.18, 0.62), chrome)
    foot.position.set(0, -0.98, 0.09)
    knee.add(foot)
    // Ankle glow
    const ankle = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.02, 8, 30), glowCyan.clone())
    ankle.position.y = -0.93
    knee.add(ankle)
    g.add(knee)
    root.add(g)
    return { leg: g, knee }
  }
  legs.lLeg = makeLeg(-1)
  legs.rLeg = makeLeg(1)

  // ── HOLOGRAPHIC ORBIT RINGS ──
  const orbitRings = []
  const orbitConfigs = [
    { radius: 1.75, tube: 0.016, color: 0x00eeff, tiltX:  0.45, tiltZ:  0.2,  speed:  0.50 },
    { radius: 2.20, tube: 0.012, color: 0xaa44ff, tiltX: -0.70, tiltZ:  0.55, speed: -0.35 },
    { radius: 2.70, tube: 0.009, color: 0x00ff88, tiltX:  1.20, tiltZ: -0.3,  speed:  0.22 },
  ]
  orbitConfigs.forEach(cfg => {
    const ringMesh = new THREE.Mesh(
      new THREE.TorusGeometry(cfg.radius, cfg.tube, 8, 120),
      new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.5 })
    )
    ringMesh.rotation.x = cfg.tiltX
    ringMesh.rotation.z = cfg.tiltZ
    ringMesh.position.y = 0.3
    ringMesh.userData.speed = cfg.speed
    root.add(ringMesh)
    orbitRings.push(ringMesh)
  })

  // ── THRUSTER FLARE (NEW 3D FX) ──
  const thrusterRings = []
  for (let i = 0; i < 3; i++) {
    const tRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.35 - i * 0.08, 0.015, 8, 30),
      new THREE.MeshBasicMaterial({ color: 0x00eeff, transparent: true, opacity: 0.8 - i * 0.2 })
    )
    tRing.position.set(0, -0.4 - i * 0.25, 0)
    tRing.rotation.x = Math.PI / 2
    root.add(tRing)
    thrusterRings.push(tRing)
  }

  return { root, head, aBall, eyes, mouthLEDs, chestLEDs, reactorCore, orbitRings, thrusterRings, ...arms, ...legs }
}

export default function AIAssistant({ isSpeaking, lastMessage, lastIntent, budgetStatus = 'safe' }) {
  const mountRef = useRef(null)
  const stateRef = useRef({ speaking: false, budgetStatus: 'safe' })
  const [actualSpeaking, setActualSpeaking] = useState(false)

  useEffect(() => {
    stateRef.current.budgetStatus = budgetStatus
  }, [budgetStatus])

  useEffect(() => {
    if (isSpeaking && lastMessage) {
      speakText(lastMessage, lastIntent,
        () => { stateRef.current.speaking = true; setActualSpeaking(true) },
        () => { stateRef.current.speaking = false; setActualSpeaking(false) })
    }
  }, [isSpeaking, lastMessage, lastIntent])

  useEffect(() => {
    const el = mountRef.current
    if (!el) return

    const scene = new THREE.Scene()
    scene.background = new THREE.Color(0x04040f)
    scene.fog = new THREE.FogExp2(0x04040f, 0.038)

    const bot = createRobot()
    scene.add(bot.root)

    // ── FLOOR ──
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 40),
      new THREE.MeshStandardMaterial({ color: 0x080818, metalness: 0.6, roughness: 0.3 })
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -2.45
    floor.receiveShadow = true
    scene.add(floor)

    const grid = new THREE.GridHelper(40, 40, 0x0a1a3a, 0x080f22)
    grid.position.y = -2.44
    scene.add(grid)

    // ── GLOW RINGS ON FLOOR ──
    const rings = []
    for (let i = 0; i < 3; i++) {
      const r = new THREE.Mesh(
        new THREE.RingGeometry(0.7 + i * 0.55, 0.85 + i * 0.55, 64),
        new THREE.MeshBasicMaterial({ color: i === 0 ? 0x00eeff : i === 1 ? 0x6633ff : 0x00ff88, side: THREE.DoubleSide, transparent: true, opacity: 0.18 - i * 0.04 })
      )
      r.rotation.x = -Math.PI / 2
      r.position.y = -2.43
      scene.add(r)
      rings.push(r)
    }

    // ── PARTICLES ──
    const pCount = 200
    const pPos = new Float32Array(pCount * 3)
    const pCol = new Float32Array(pCount * 3)
    for (let i = 0; i < pCount; i++) {
      pPos[i*3]   = (Math.random()-0.5)*24
      pPos[i*3+1] = (Math.random()-0.5)*14
      pPos[i*3+2] = (Math.random()-0.5)*14
      const c = new THREE.Color().setHSL(Math.random()*0.3 + 0.5, 1, 0.7)
      pCol[i*3]=c.r; pCol[i*3+1]=c.g; pCol[i*3+2]=c.b
    }
    const pGeo = new THREE.BufferGeometry()
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3))
    pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3))
    const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.07, vertexColors: true, transparent: true, opacity: 0.6 }))
    scene.add(particles)

    // Second particle ring — magenta accents orbiting at distance
    const pCount2 = 90
    const pPos2 = new Float32Array(pCount2 * 3)
    for (let i = 0; i < pCount2; i++) {
      const angle = (i / pCount2) * Math.PI * 2
      const rad = 5 + Math.random() * 7
      pPos2[i*3]   = Math.cos(angle) * rad
      pPos2[i*3+1] = (Math.random() - 0.5) * 9
      pPos2[i*3+2] = Math.sin(angle) * rad
    }
    const pGeo2 = new THREE.BufferGeometry()
    pGeo2.setAttribute('position', new THREE.BufferAttribute(pPos2, 3))
    const particles2 = new THREE.Points(pGeo2,
      new THREE.PointsMaterial({ color: 0xff44cc, size: 0.055, transparent: true, opacity: 0.55 }))
    scene.add(particles2)

    // ── ENERGY ORB (background) ──
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.9, 32, 32),
      new THREE.MeshStandardMaterial({ color: 0x001122, emissive: new THREE.Color(0x002244), emissiveIntensity: 1, transparent: true, opacity: 0.3 })
    )
    orb.position.set(0, 0.4, -3)
    scene.add(orb)

    // ── LIGHTS ──
    scene.add(new THREE.AmbientLight(0x0a0a22, 2))
    const keyLight = new THREE.DirectionalLight(0xc0d8ff, 3.5)
    keyLight.position.set(4, 8, 5); keyLight.castShadow = true
    scene.add(keyLight)
    const fillLight = new THREE.DirectionalLight(0x00eeff, 0.8)
    fillLight.position.set(-5, 3, 3)
    scene.add(fillLight)
    const rimLight = new THREE.DirectionalLight(0x6633ff, 1.4)
    rimLight.position.set(0, -2, -6)
    scene.add(rimLight)
    const floorLight = new THREE.PointLight(0x00ccff, 3.5, 10)
    floorLight.position.set(0, -2.0, 0)
    scene.add(floorLight)
    const reactorLight = new THREE.PointLight(0x00eeff, 2, 4)
    reactorLight.position.set(0, 0.95, 1)
    scene.add(reactorLight)
    const topLight = new THREE.PointLight(0xaa44ff, 1.5, 8)
    topLight.position.set(0, 5, 0)
    scene.add(topLight)

    let camera = null, renderer = null, raf = null
    let cleanupMouseListeners = null

    function startRendering(w, h) {
      camera = new THREE.PerspectiveCamera(52, w/h, 0.1, 100)
      camera.position.set(0, 1.4, 7.5)
      camera.lookAt(0, 0.8, 0)

      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false })
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
      renderer.setSize(w, h)
      renderer.shadowMap.enabled = true
      renderer.shadowMap.type = THREE.PCFSoftShadowMap
      renderer.toneMapping = THREE.ACESFilmicToneMapping
      renderer.toneMappingExposure = 1.2
      el.appendChild(renderer.domElement)

      // ── MOUSE INTERACTION ──
      const mouse = new THREE.Vector2(0, 0)
      let isDragging = false
      let prevMouseX = 0
      let targetRootRotY = Math.PI

      const onMouseMove = (e) => {
        const rect = el.getBoundingClientRect()
        mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
        mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
        if (isDragging) {
          const deltaX = e.clientX - prevMouseX
          targetRootRotY += deltaX * 0.007
          prevMouseX = e.clientX
        }
      }
      const onMouseDown = (e) => { isDragging = true; prevMouseX = e.clientX; el.style.cursor = 'grabbing' }
      const onMouseUp = () => { isDragging = false; el.style.cursor = 'grab' }
      
      el.addEventListener('mousemove', onMouseMove)
      el.addEventListener('mousedown', onMouseDown)
      window.addEventListener('mouseup', onMouseUp)
      cleanupMouseListeners = () => {
        el.removeEventListener('mousemove', onMouseMove)
        el.removeEventListener('mousedown', onMouseDown)
        window.removeEventListener('mouseup', onMouseUp)
      }
      el.style.cursor = 'grab'

      const clock = new THREE.Clock()

      function loop() {
        raf = requestAnimationFrame(loop)
        const t = clock.getElapsedTime()
        const spk = stateRef.current.speaking

        // Particles drift
        particles.rotation.y  =  t * 0.035
        particles.rotation.x  = Math.sin(t * 0.02) * 0.08
        particles2.rotation.y = -t * 0.022

        // Cinematic camera sway
        camera.position.x = Math.sin(t * 0.07) * 0.2
        camera.position.y = 1.4 + Math.sin(t * 0.055) * 0.22
        camera.lookAt(0, 0.8, 0)

        // Floor rings pulse
        rings.forEach((r, i) => {
          r.scale.setScalar(1 + Math.sin(t * 1.2 + i * 0.8) * 0.05)
          r.material.opacity = (spk ? 0.3 : 0.12) + Math.sin(t * 2 + i) * 0.06
        })

        // Holographic orbit rings spin
        bot.orbitRings.forEach(r => {
          r.rotation.y += r.userData.speed * 0.014
          r.material.opacity = spk
            ? 0.75 + Math.sin(t * 6) * 0.2
            : 0.42 + Math.sin(t * 1.4) * 0.1
        })

        // Reactor light flicker
        reactorLight.intensity = 2 + Math.sin(t * 4) * 0.5
        orb.material.emissiveIntensity = 0.8 + Math.sin(t * 0.9) * 0.4

        // Thruster rings pulse
        bot.thrusterRings.forEach((r, idx) => {
          r.scale.setScalar(0.9 + Math.sin(t * 15 + idx * 2.3) * 0.18)
          r.material.opacity = (0.5 + Math.sin(t * 22 + idx * 3) * 0.3)
        })

        // ── DYNAMIC COLOR TRANSITIONS BASED ON BUDGET STATUS ──
        const currStatus = stateRef.current.budgetStatus
        let targetColor = new THREE.Color(0x00eeff) // Safe: Cyan
        if (currStatus === 'danger') targetColor = new THREE.Color(0xff1155) // Danger: Red
        else if (currStatus === 'warning') targetColor = new THREE.Color(0xffaa00) // Warning: Amber

        bot.eyes.forEach(o => o.material.color.lerp(targetColor, 0.05))
        bot.aBall.material.color.lerp(targetColor, 0.05)
        bot.orbitRings.forEach(r => r.material.color.lerp(targetColor, 0.05))
        bot.thrusterRings.forEach(r => r.material.color.lerp(targetColor, 0.05))
        fillLight.color.lerp(targetColor, 0.05)
        floorLight.color.lerp(targetColor, 0.05)

        if (spk) {
          // TALKING
          bot.root.position.set(Math.sin(t*1.4)*0.15, Math.sin(t*5)*0.08, 0)
          if (!isDragging) bot.root.rotation.y += (targetRootRotY - bot.root.rotation.y) * 0.05
          else bot.root.rotation.y = targetRootRotY

          // Mouse tracking for head
          bot.head.rotation.y += (mouse.x * 0.45 - bot.head.rotation.y) * 0.1
          bot.head.rotation.x += (-mouse.y * 0.25 - bot.head.rotation.x) * 0.1

          bot.rArm.arm.rotation.z = Math.sin(t*4)*0.55 - 0.35
          bot.rArm.elbow.rotation.z = Math.sin(t*4+0.5)*0.45
          bot.lArm.arm.rotation.z = 0.12
          bot.lArm.arm.rotation.x = 0
          bot.rArm.arm.rotation.x = 0
          bot.lLeg.leg.rotation.x = 0; bot.rLeg.leg.rotation.x = 0
          bot.lLeg.knee.rotation.x = 0; bot.rLeg.knee.rotation.x = 0
          bot.mouthLEDs.forEach((led, i) => {
            led.scale.y = 1 + Math.abs(Math.sin(t*14+i*1.3))*3.5
            led.material.emissiveIntensity = 2.5 + Math.sin(t*11+i)*2
          })
          bot.eyes.forEach(o => { o.material.emissiveIntensity = 3 + Math.sin(t*7)*1.8 })
          bot.aBall.material.emissiveIntensity = 4 + Math.sin(t*13)*2.5
          bot.chestLEDs.forEach((l, i) => { l.material.emissiveIntensity = 3 + Math.sin(t*9+i*1.5)*2.5 })
          bot.reactorCore.material.emissiveIntensity = 8 + Math.sin(t*8)*3
          floorLight.intensity = 3.5 + Math.sin(t*5)*1.8
        } else {
          // IDLE walk
          const w2 = t * 0.32
          const horizontalRange = Math.min(0.55, Math.max(0.2, camera.aspect * 0.35))
          bot.root.position.set(Math.sin(w2)*horizontalRange, Math.sin(t*1.7)*0.06, Math.sin(w2*2)*0.25)
          
          if (!isDragging) {
            const dx = Math.cos(w2)*horizontalRange; const dz = Math.cos(w2*2)*0.5
            targetRootRotY = Math.atan2(dx, dz) + Math.PI
            bot.root.rotation.y += (targetRootRotY - bot.root.rotation.y) * 0.1
          } else {
            bot.root.rotation.y = targetRootRotY
          }

          // Mouse tracking for head
          bot.head.rotation.y += (mouse.x * 0.45 + Math.sin(t*0.55)*0.1 - bot.head.rotation.y) * 0.05
          bot.head.rotation.x += (-mouse.y * 0.25 + Math.sin(t*0.38)*0.07 - bot.head.rotation.x) * 0.05

          bot.lArm.arm.rotation.x = Math.sin(t*2.7)*0.48
          bot.rArm.arm.rotation.x = -Math.sin(t*2.7)*0.48
          bot.lArm.arm.rotation.z = 0.1; bot.rArm.arm.rotation.z = -0.1
          bot.lArm.elbow.rotation.z = 0; bot.rArm.elbow.rotation.z = 0
          bot.lLeg.leg.rotation.x = -Math.sin(t*2.7)*0.52
          bot.rLeg.leg.rotation.x = Math.sin(t*2.7)*0.52
          bot.lLeg.knee.rotation.x = Math.max(0, Math.sin(t*2.7+0.5))*0.38
          bot.rLeg.knee.rotation.x = Math.max(0, Math.sin(t*2.7+0.5+Math.PI))*0.38
          bot.mouthLEDs.forEach((led, i) => {
            led.scale.y = 1; led.material.emissiveIntensity = 0.9 + Math.sin(t*1.5+i*0.5)*0.5
          })
          bot.eyes.forEach(o => { o.material.emissiveIntensity = 2 + Math.sin(t*1.1)*0.6 })
          bot.aBall.material.emissiveIntensity = 3.5 + Math.sin(t*2)*1.2
          bot.chestLEDs.forEach((l, i) => { l.material.emissiveIntensity = 2 + Math.sin(t*0.9+i*0.9)*0.9 })
          bot.reactorCore.material.emissiveIntensity = 7 + Math.sin(t*1.4)*1.5
          floorLight.intensity = 2 + Math.sin(t*1.3)*0.5
        }

        renderer.render(scene, camera)
      }
      loop()
    }

    const ro = new ResizeObserver(entries => {
      for (const entry of entries) {
        const { width: w, height: h } = entry.contentRect
        if (w > 0 && h > 0) {
          if (!renderer) startRendering(w, h)
          else { camera.aspect = w/h; camera.updateProjectionMatrix(); renderer.setSize(w, h) }
        }
      }
    })
    ro.observe(el)

    return () => {
      ro.disconnect()
      if (cleanupMouseListeners) cleanupMouseListeners()
      if (raf) cancelAnimationFrame(raf)
      if (renderer) { renderer.dispose(); if (el.contains(renderer.domElement)) el.removeChild(renderer.domElement) }
    }
  }, [])

  return (
    <div className="assistant-page">
      <div ref={mountRef} className="three-canvas" />

      <div className={`avatar-status-badge${actualSpeaking ? ' talking' : ''}`}>
        <span className={`avatar-status-dot${actualSpeaking ? ' active' : ''}`} />
        {actualSpeaking ? '◈ Speaking' : '◌ Idle · Wandering'}
      </div>

      {lastMessage && (
        <div className={`avatar-speech-bubble${actualSpeaking ? ' visible' : ' fading'}`}>
          {lastIntent === 'record' && <span className="bubble-intent write">● write</span>}
          {lastIntent === 'query'  && <span className="bubble-intent read">● read</span>}
          <p>{lastMessage}</p>
        </div>
      )}

      <div className="avatar-footer">LEDGER-AI · v2 · 3D</div>
    </div>
  )
}
