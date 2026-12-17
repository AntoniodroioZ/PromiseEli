import * as THREE from 'three';

/**
 * Anillo de Promesa hecho 100% de estrellas y polvo estelar en 3D (sin mallas sólidas):
 * - Nube luminosa de estrellas plateadas/blanco estelar formando el aro fino del anillo.
 * - Hilera curva de ~22 cúmulos de estrellas rosa intenso (estilo pavé de la referencia)
 *   integrados en el borde exterior del aro, con destellos en cruz.
 * - Halo ambiental de estrellas bokeh flotando suavemente alrededor.
 */
export function createStarRing() {
  const group = new THREE.Group();

  const COUNT = 4200;
  const scatterPos = new Float32Array(COUNT * 3);
  const ringPos = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const phases = new Float32Array(COUNT);
  // 0 = estrellas de la banda plateada, 1 = cúmulos de estrellas rosas pavé, 2 = estrellas ambientales
  const roles = new Float32Array(COUNT);

  // Paleta estelar fiel al anillo: plata brillante / hielo estelar + cristales rosas luminosos
  const silverWhite = new THREE.Color('#eef5ff');
  const silverBright = new THREE.Color('#c8daf5');
  const silverSoft = new THREE.Color('#95b2dc');

  const pinkDeep = new THREE.Color('#db2777');
  const pinkVivid = new THREE.Color('#ec4899');
  const pinkRose = new THREE.Color('#f472b6');
  const pinkSoft = new THREE.Color('#f9a8d4');
  const lavenderStar = new THREE.Color('#c4b5fd');

  // Proporciones esbeltas y bien encuadradas entre el título y el botón de 3s
  const R = 1.32;
  const rTube = 0.115;
  const bandDepthScale = 1.25;

  const GEM_COUNT = 22;
  const GEM_ARC_START = -Math.PI * 0.56;
  const GEM_ARC_END = Math.PI * 0.56;
  const GEM_CLUSTER_RADIUS = 0.088;

  const bandCount = 2400;
  const particlesPerGem = 62;
  const gemTotalCount = GEM_COUNT * particlesPerGem;

  for (let i = 0; i < COUNT; i++) {
    // 1. Posición dispersa en nebulosa cósmica antes de converger
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const dist = 4.0 + Math.random() * 9.2;
    scatterPos[i * 3] = dist * Math.sin(phi) * Math.cos(theta);
    scatterPos[i * 3 + 1] = dist * Math.sin(phi) * Math.sin(theta) * 0.78;
    scatterPos[i * 3 + 2] = (Math.random() - 0.5) * 9.8;

    let rx = 0;
    let ry = 0;
    let rz = 0;
    let c = silverBright;
    let size = 5.5;
    let role = 0;

    if (i < bandCount) {
      // A) Banda del anillo hecha de una nube orgánica de estrellas plateadas
      role = 0;
      const u = Math.random() * Math.PI * 2;
      const v = Math.random() * Math.PI * 2;
      const radialSpread = Math.pow(Math.random(), 0.42);
      const localR = rTube * radialSpread;

      rx = (R + localR * Math.cos(v)) * Math.cos(u);
      ry = (R + localR * Math.cos(v)) * Math.sin(u);
      rz = localR * Math.sin(v) * bandDepthScale;

      const pick = Math.random();
      c = pick < 0.34 ? silverWhite : pick < 0.76 ? silverBright : silverSoft;
      size = 3.8 + Math.random() * 6.2;
    } else if (i < bandCount + gemTotalCount) {
      // B) Cúmulos de estrellas rosas formando la hilera de cristales en el arco exterior
      const localIdx = i - bandCount;
      const gemIndex = Math.floor(localIdx / particlesPerGem);
      const inGemIdx = localIdx % particlesPerGem;

      const tGem = GEM_COUNT > 1 ? gemIndex / (GEM_COUNT - 1) : 0.5;
      const angle = GEM_ARC_START + tGem * (GEM_ARC_END - GEM_ARC_START);

      const radialDirX = Math.cos(angle);
      const radialDirY = Math.sin(angle);
      const tangentX = -Math.sin(angle);
      const tangentY = Math.cos(angle);

      const gemCenterR = R + rTube * 0.78;
      const cx = radialDirX * gemCenterR;
      const cy = radialDirY * gemCenterR;

      if (inGemIdx < 6) {
        // Pequeños destellos plateados entre cada piedra (efecto pavé)
        role = 0;
        const sideT = inGemIdx % 2 === 0 ? -1 : 1;
        const sideZ = inGemIdx < 3 ? -1 : 1;
        rx = cx + tangentX * (sideT * GEM_CLUSTER_RADIUS * 0.85);
        ry = cy + tangentY * (sideT * GEM_CLUSTER_RADIUS * 0.85);
        rz = sideZ * GEM_CLUSTER_RADIUS * 0.65;
        c = silverWhite;
        size = 3.6 + Math.random() * 3.8;
      } else {
        // Nube densa de estrellas rosas formando cada cristal
        role = 1;
        const a = Math.random() * Math.PI * 2;
        const rNorm = Math.pow(Math.random(), 0.55);
        const diskR = GEM_CLUSTER_RADIUS * rNorm;
        const outward = (1 - rNorm * 0.6) * 0.075 + (Math.random() - 0.5) * 0.03;

        rx = cx + tangentX * (Math.cos(a) * diskR) + radialDirX * outward;
        ry = cy + tangentY * (Math.cos(a) * diskR) + radialDirY * outward;
        rz = Math.sin(a) * diskR;

        const pPick = Math.random();
        if (pPick < 0.38) {
          c = pinkDeep;
        } else if (pPick < 0.74) {
          c = pinkVivid;
        } else if (pPick < 0.92) {
          c = pinkRose;
        } else {
          c = pinkSoft;
        }
        size = 4.6 + Math.random() * 6.8;
      }
    } else {
      // C) Estrellas bokeh flotando alrededor del anillo
      role = 2;
      const a = Math.random() * Math.PI * 2;
      const rad = R + 0.42 + Math.random() * 1.45;
      rx = Math.cos(a) * rad;
      ry = Math.sin(a) * rad;
      rz = (Math.random() - 0.5) * 1.6;

      const hPick = Math.random();
      c = hPick < 0.38 ? pinkRose : hPick < 0.74 ? silverBright : lavenderStar;
      size = 3.8 + Math.random() * 6.8;
    }

    ringPos[i * 3] = rx;
    ringPos[i * 3 + 1] = ry;
    ringPos[i * 3 + 2] = rz;

    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

    sizes[i] = size;
    phases[i] = Math.random() * Math.PI * 2;
    roles[i] = role;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(ringPos, 3));
  geometry.setAttribute('aScatterPos', new THREE.BufferAttribute(scatterPos, 3));
  geometry.setAttribute('aRingPos', new THREE.BufferAttribute(ringPos, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  geometry.setAttribute('aRole', new THREE.BufferAttribute(roles, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uMorph: { value: 0 },
      uCharge: { value: 0 },
      uBurst: { value: 0 },
      uOpacity: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uMorph;
      uniform float uCharge;
      uniform float uBurst;
      uniform float uPixelRatio;

      attribute vec3 aScatterPos;
      attribute vec3 aRingPos;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      attribute float aRole;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vRole;

      mat2 rot2(float a) {
        float s = sin(a);
        float c = cos(a);
        return mat2(c, -s, s, c);
      }

      void main() {
        float stagger = fract(aPhase * 0.37) * 0.22;
        float localMorph = clamp((uMorph - stagger) / (1.0 - stagger), 0.0, 1.0);
        float eased = 1.0 - pow(1.0 - localMorph, 3.0);

        vec3 scatter = aScatterPos;
        float swirlAngle = (1.0 - eased) * 2.15;
        scatter.xz = rot2(swirlAngle) * scatter.xz;

        vec3 pos = mix(scatter, aRingPos, eased);

        // Movimiento suave de constelación viva
        float floatAmp = aRole > 1.5 ? 0.16 : (0.016 * (1.0 - uCharge * 0.55));
        pos.x += sin(uTime * 1.45 + aPhase) * floatAmp;
        pos.y += cos(uTime * 1.25 + aPhase * 1.3) * floatAmp;

        // Durante los 3 segundos de mantener presionado, el halo se acerca y el anillo pulsa
        if (aRole > 1.5) {
          pos *= (1.0 - uCharge * 0.26);
        } else {
          pos += normalize(pos + vec3(0.0001)) * sin(uTime * 14.0 + aPhase) * 0.025 * uCharge;
        }

        // Lluvia expansiva suave al aceptar la promesa
        if (uBurst > 0.001) {
          vec3 burstDir = normalize(aScatterPos + vec3(0.001, 0.2, 0.0));
          float burstFactor = aRole > 1.5 ? 4.2 : 1.9;
          pos += burstDir * uBurst * burstFactor;
        }

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkleSpeed = aRole > 0.5 && aRole < 1.5 ? (3.0 + uCharge * 5.0) : (2.4 + uCharge * 4.2);
        float twinkle = 0.58 + 0.42 * sin(uTime * twinkleSpeed + aPhase * 4.2);

        float roleBoost = aRole > 0.5 && aRole < 1.5
          ? (1.16 + uCharge * 0.48)
          : (1.0 + uCharge * 0.38);

        gl_PointSize = aSize * roleBoost * uPixelRatio * (10.6 / max(1.2, -mvPosition.z));

        // Alpha calibrada: sensación abundante de nube estelar manteniendo el rosa vivo sin quemarse
        float baseAlpha = aRole > 1.5 ? 0.72 : (aRole > 0.5 ? 0.48 : 0.36);
        float chargeBoost = 1.0 + uCharge * 0.85;

        vec3 chargedTarget = aRole > 0.5 && aRole < 1.5
          ? vec3(1.0, 0.76, 0.90)
          : vec3(0.96, 0.98, 1.0);

        vColor = mix(aColor, chargedTarget, uCharge * 0.48);
        vRole = aRole;
        vAlpha = baseAlpha * chargeBoost * twinkle * (0.28 + 0.72 * eased) * (1.0 - uBurst * 0.55);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      uniform float uCharge;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vRole;

      void main() {
        vec2 uv = gl_PointCoord - vec2(0.5);
        float d = length(uv);
        if (d > 0.5) discard;

        // Bokeh circular suave de estrella (igual a la vibra original)
        float core = pow(max(0.0, 1.0 - d * 2.0), 2.35);
        float crossStar = 0.0;

        // Destellos delicados en cruz en las estrellas rosas pavé
        if (vRole > 0.5 && vRole < 1.5) {
          float gx = exp(-abs(uv.x) * 20.0) * exp(-abs(uv.y) * 5.8);
          float gy = exp(-abs(uv.y) * 20.0) * exp(-abs(uv.x) * 5.8);
          crossStar = (gx + gy) * (0.36 + uCharge * 0.58);
        }

        float finalGlow = clamp(core + crossStar, 0.0, 1.0);
        gl_FragColor = vec4(vColor, finalGlow * vAlpha * uOpacity);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);
  group.add(points);

  // Inclinación inicial 3/4 elegante
  points.rotation.x = 0.22;
  points.rotation.z = -0.16;
  let spinAngle = -0.75;

  const update = (time, dt, { morph, charge, burst, opacity }) => {
    const safeMorph = Math.max(0, Math.min(1, morph));
    const safeCharge = Math.max(0, Math.min(1, charge));
    const safeBurst = Math.max(0, Math.min(1, burst));
    const safeOpacity = Math.max(0, Math.min(1, opacity));

    material.uniforms.uTime.value = time;
    material.uniforms.uMorph.value = safeMorph;
    material.uniforms.uCharge.value = safeCharge;
    material.uniforms.uBurst.value = safeBurst;
    material.uniforms.uOpacity.value = safeOpacity;

    const angularSpeed = 0.38 + safeCharge * 2.7;
    spinAngle += dt * angularSpeed;
    points.rotation.y = spinAngle;
    points.rotation.x = 0.22 + Math.sin(time * 0.68) * 0.09 * (1 - safeCharge * 0.6);

    const scale = 1.0 + safeCharge * 0.14;
    points.scale.setScalar(scale);

    group.visible = safeOpacity > 0.005;
  };

  const dispose = () => {
    geometry.dispose();
    material.dispose();
  };

  return { group, update, dispose };
}
