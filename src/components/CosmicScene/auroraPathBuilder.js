import * as THREE from 'three';

/**
 * Construye el camino de luz cósmico estilo aurora boreal (Acto 2):
 * 1. Curva 3D sinuosa (CatmullRomCurve3) que guía la cámara hacia el anillo.
 * 2. Cinta luminosa principal con ondas de aurora (cian, azul, violeta, núcleo dorado).
 * 3. Dos cortinas verticales de aurora flotando a los lados del camino.
 * 4. Polvo estelar ascendente a lo largo de toda la trayectoria.
 */
export function createAuroraPath() {
  const group = new THREE.Group();

  // Puntos de la trayectoria desde el espacio cercano a la Tierra hasta el claro del anillo
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.0, -2.0, -10),
    new THREE.Vector3(-1.35, -1.7, -26),
    new THREE.Vector3(1.55, -1.4, -44),
    new THREE.Vector3(-1.25, -1.2, -64),
    new THREE.Vector3(0.95, -1.35, -82),
    new THREE.Vector3(0.0, -1.5, -100),
  ]);

  const SEGMENTS = 220;

  // Helper para construir una cinta 3D a lo largo de la curva
  function buildRibbonGeometry(width, verticalOffset = 0, isVerticalCurtain = false, lateralShift = 0) {
    const positions = new Float32Array((SEGMENTS + 1) * 2 * 3);
    const uvs = new Float32Array((SEGMENTS + 1) * 2 * 2);
    const indices = [];

    const up = new THREE.Vector3(0, 1, 0);
    const side = new THREE.Vector3();

    for (let i = 0; i <= SEGMENTS; i++) {
      const t = i / SEGMENTS;
      const point = curve.getPointAt(t);
      const tangent = curve.getTangentAt(t).normalize();
      side.crossVectors(tangent, up).normalize();

      const base = point.clone().addScaledVector(side, lateralShift);
      base.y += verticalOffset;

      let leftPt;
      let rightPt;

      if (isVerticalCurtain) {
        const waveShift = Math.sin(t * Math.PI * 6.0) * 0.35;
        const pBottom = base.clone().addScaledVector(side, waveShift);
        const pTop = pBottom.clone();
        pTop.y += width;
        leftPt = pBottom;
        rightPt = pTop;
      } else {
        // Ancho ligeramente más generoso en el centro del recorrido
        const w = width * (0.72 + 0.38 * Math.sin(t * Math.PI));
        leftPt = base.clone().addScaledVector(side, -w * 0.5);
        rightPt = base.clone().addScaledVector(side, w * 0.5);
      }

      const vIdx = i * 2;
      positions[vIdx * 3] = leftPt.x;
      positions[vIdx * 3 + 1] = leftPt.y;
      positions[vIdx * 3 + 2] = leftPt.z;

      positions[(vIdx + 1) * 3] = rightPt.x;
      positions[(vIdx + 1) * 3 + 1] = rightPt.y;
      positions[(vIdx + 1) * 3 + 2] = rightPt.z;

      uvs[vIdx * 2] = 0;
      uvs[vIdx * 2 + 1] = t;
      uvs[(vIdx + 1) * 2] = 1;
      uvs[(vIdx + 1) * 2 + 1] = t;

      if (i < SEGMENTS) {
        const a = vIdx;
        const b = vIdx + 1;
        const c = vIdx + 2;
        const d = vIdx + 3;
        indices.push(a, b, c, b, d, c);
      }
    }

    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    return geometry;
  }

  // 1. Cinta principal del camino de luz (más luminosa y visible en móvil y escritorio)
  const bridgeGeometry = buildRibbonGeometry(4.1, 0, false, 0);
  const bridgeMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float wave = sin(uv.y * 22.0 - uTime * 1.4 + uv.x * 3.14) * 0.14;
        pos.y += wave;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        // Máscara progresiva según el scroll (uReveal)
        float revealMask = 1.0 - smoothstep(uReveal - 0.11, uReveal + 0.02, vUv.y);
        if (revealMask <= 0.001) discard;

        // Suavizado en inicio y fin del camino
        float startFade = smoothstep(0.0, 0.06, vUv.y);
        float endFade = 1.0 - smoothstep(0.92, 1.0, vUv.y);

        // Perfil transversal suave (centro luminoso -> bordes difuminados)
        float distFromCenter = abs(vUv.x - 0.5) * 2.0;
        float edgeMask = pow(max(0.0, 1.0 - distFromCenter), 1.65);
        float coreLine = exp(-pow(distFromCenter * 4.5, 2.0));

        // Bandas de aurora boreal fluyendo hacia adelante
        float flow1 = 0.5 + 0.5 * sin(vUv.y * 28.0 - uTime * 1.8 + sin(vUv.x * 6.0));
        float flow2 = 0.5 + 0.5 * cos(vUv.y * 16.0 - uTime * 1.15 - vUv.x * 5.0);

        vec3 cyanAurora = vec3(0.32, 0.92, 0.84);
        vec3 blueAurora = vec3(0.36, 0.62, 0.98);
        vec3 violetAurora = vec3(0.62, 0.45, 0.98);
        vec3 warmGold = vec3(0.98, 0.86, 0.58);

        vec3 auroraColor = mix(cyanAurora, blueAurora, flow1);
        auroraColor = mix(auroraColor, violetAurora, flow2 * 0.65);
        auroraColor = mix(auroraColor, warmGold, coreLine * 0.62);

        // Destello en la punta delantera mientras se dibuja
        float headGlow = exp(-pow((vUv.y - uReveal) * 22.0, 2.0)) * 0.65;
        auroraColor += warmGold * headGlow;

        float alpha = (edgeMask * 0.68 + coreLine * 0.62 + headGlow * 0.42)
          * revealMask * startFade * endFade * uOpacity;

        gl_FragColor = vec4(auroraColor, clamp(alpha, 0.0, 0.96));
      }
    `,
  });

  const bridgeMesh = new THREE.Mesh(bridgeGeometry, bridgeMaterial);
  group.add(bridgeMesh);

  // 2. Cortinas verticales de aurora boreal en los flancos
  const leftCurtainGeo = buildRibbonGeometry(3.4, 0.05, true, -1.65);
  const rightCurtainGeo = buildRibbonGeometry(3.2, 0.05, true, 1.65);

  const curtainMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        // Ondulación vertical tipo cortina de aurora
        float sway = sin(uv.y * 18.0 - uTime * 1.0) * 0.28 * uv.x;
        pos.x += sway;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uOpacity;
      varying vec2 vUv;

      void main() {
        float revealMask = 1.0 - smoothstep(uReveal - 0.14, uReveal + 0.01, vUv.y);
        if (revealMask <= 0.001) discard;

        // vUv.x va de 0 (base) a 1 (altura máxima)
        float verticalFade = smoothstep(0.0, 0.16, vUv.x) * pow(max(0.0, 1.0 - vUv.x), 1.85);
        float streaks = 0.55 + 0.45 * sin(vUv.y * 55.0 - uTime * 1.3 + sin(vUv.y * 12.0));
        float startFade = smoothstep(0.0, 0.08, vUv.y);
        float endFade = 1.0 - smoothstep(0.90, 1.0, vUv.y);

        vec3 lowCol = vec3(0.32, 0.90, 0.82);
        vec3 highCol = vec3(0.58, 0.44, 0.96);
        vec3 col = mix(lowCol, highCol, vUv.x);

        float alpha = verticalFade * streaks * 0.28 * revealMask * startFade * endFade * uOpacity;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });

  const leftCurtain = new THREE.Mesh(leftCurtainGeo, curtainMaterial);
  const rightCurtain = new THREE.Mesh(rightCurtainGeo, curtainMaterial);
  group.add(leftCurtain, rightCurtain);

  // 3. Partículas luminosas flotando a lo largo del camino
  const PARTICLE_COUNT = 1100;
  const pPos = new Float32Array(PARTICLE_COUNT * 3);
  const pT = new Float32Array(PARTICLE_COUNT);
  const pSize = new Float32Array(PARTICLE_COUNT);
  const pPhase = new Float32Array(PARTICLE_COUNT);
  const pColor = new Float32Array(PARTICLE_COUNT * 3);

  const palette = [
    new THREE.Color('#5eead4'),
    new THREE.Color('#60a5fa'),
    new THREE.Color('#c4b5fd'),
    new THREE.Color('#f5d796'),
    new THREE.Color('#ffffff'),
  ];

  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3();

  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const t = Math.random();
    const basePt = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    side.crossVectors(tangent, up).normalize();

    const spreadX = (Math.random() - 0.5) * 4.4;
    const spreadY = Math.random() * 2.4 - 0.25;
    const pt = basePt.clone().addScaledVector(side, spreadX);
    pt.y += spreadY;

    pPos[i * 3] = pt.x;
    pPos[i * 3 + 1] = pt.y;
    pPos[i * 3 + 2] = pt.z;

    pT[i] = t;
    pSize[i] = 4.5 + Math.random() * 11.5;
    pPhase[i] = Math.random() * Math.PI * 2;

    const c = palette[Math.floor(Math.random() * palette.length)];
    pColor[i * 3] = c.r;
    pColor[i * 3 + 1] = c.g;
    pColor[i * 3 + 2] = c.b;
  }

  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
  pGeo.setAttribute('aT', new THREE.BufferAttribute(pT, 1));
  pGeo.setAttribute('aSize', new THREE.BufferAttribute(pSize, 1));
  pGeo.setAttribute('aPhase', new THREE.BufferAttribute(pPhase, 1));
  pGeo.setAttribute('aColor', new THREE.BufferAttribute(pColor, 3));

  const pMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uReveal: { value: 0 },
      uOpacity: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uReveal;
      uniform float uPixelRatio;
      attribute float aT;
      attribute float aSize;
      attribute float aPhase;
      attribute vec3 aColor;
      varying vec3 vColor;
      varying float vAlpha;

      void main() {
        float revealMask = 1.0 - smoothstep(uReveal - 0.08, uReveal + 0.03, aT);
        vec3 pos = position;
        pos.y += sin(uTime * 0.9 + aPhase) * 0.22;
        pos.x += cos(uTime * 0.65 + aPhase) * 0.12;

        vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPos;

        float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + aPhase * 3.0);
        gl_PointSize = aSize * uPixelRatio * (14.0 / max(1.0, -mvPos.z));
        vColor = aColor;
        vAlpha = revealMask * twinkle;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, glow * vAlpha * 0.85 * uOpacity);
      }
    `,
  });

  const particles = new THREE.Points(pGeo, pMat);
  group.add(particles);

  const update = (time, reveal, opacity) => {
    const safeReveal = Math.max(0, Math.min(1.05, reveal));
    const safeOpacity = Math.max(0, Math.min(1, opacity));
    bridgeMaterial.uniforms.uTime.value = time;
    bridgeMaterial.uniforms.uReveal.value = safeReveal;
    bridgeMaterial.uniforms.uOpacity.value = safeOpacity;

    curtainMaterial.uniforms.uTime.value = time;
    curtainMaterial.uniforms.uReveal.value = safeReveal;
    curtainMaterial.uniforms.uOpacity.value = safeOpacity;

    pMat.uniforms.uTime.value = time;
    pMat.uniforms.uReveal.value = safeReveal;
    pMat.uniforms.uOpacity.value = safeOpacity;

    group.visible = safeOpacity > 0.005 && safeReveal > 0.005;
  };

  const dispose = () => {
    bridgeGeometry.dispose();
    bridgeMaterial.dispose();
    leftCurtainGeo.dispose();
    rightCurtainGeo.dispose();
    curtainMaterial.dispose();
    pGeo.dispose();
    pMat.dispose();
  };

  return { group, curve, update, dispose };
}
