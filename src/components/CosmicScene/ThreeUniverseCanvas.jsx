import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { createCosmicEarth } from './earthBuilder';
import { createAuroraPath } from './auroraPathBuilder';
import { createStarRing } from './starRingBuilder';

/**
 * Crea un campo estelar profundo distribuido a lo largo de todo el viaje 3D.
 */
function createStarfield() {
  const COUNT = 2400;
  const positions = new Float32Array(COUNT * 3);
  const colors = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const phases = new Float32Array(COUNT);

  const starPalette = [
    new THREE.Color('#ffffff'),
    new THREE.Color('#e2eeff'),
    new THREE.Color('#93c5fd'),
    new THREE.Color('#ddd6fe'),
    new THREE.Color('#f5d796'),
  ];

  for (let i = 0; i < COUNT; i++) {
    // Distribución cilíndrica amplia alrededor del corredor Z (+12 hasta -145)
    const angle = Math.random() * Math.PI * 2;
    const radius = 5.0 + Math.pow(Math.random(), 0.75) * 42.0;
    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = Math.sin(angle) * radius;
    positions[i * 3 + 2] = 12 - Math.random() * 158;

    const c = starPalette[Math.floor(Math.random() * starPalette.length)];
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;

    sizes[i] = 2.8 + Math.random() * 6.8;
    phases[i] = Math.random() * Math.PI * 2;
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));

  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
    },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uPixelRatio;
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aPhase;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        gl_PointSize = clamp(aSize * uPixelRatio * (18.0 / max(2.0, -mvPosition.z)), 1.2, 16.0);
        vColor = aColor;
        vTwinkle = 0.45 + 0.55 * sin(uTime * 1.6 + aPhase * 3.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.1);
        gl_FragColor = vec4(vColor, glow * vTwinkle * 0.9 * uOpacity);
      }
    `,
  });

  const points = new THREE.Points(geometry, material);

  return {
    points,
    update: (time, opacity) => {
      material.uniforms.uTime.value = time;
      material.uniforms.uOpacity.value = opacity;
    },
    dispose: () => {
      geometry.dispose();
      material.dispose();
    },
  };
}

/**
 * Canvas WebGL unificado (Three.js) para:
 * - Fondo estelar sutil en bienvenida
 * - Transición Tierra 3D saliendo de Acto 1
 * - Acto 2: Vuelo a lo largo del camino cósmico de aurora boreal
 * - Acto 3: Convergencia de partículas en el Anillo de Estrellas + carga 3s + destello final
 */
export default function ThreeUniverseCanvas({
  sceneStateRef,
  opacity = 1,
  active = true,
  onReady,
}) {
  const mountRef = useRef(null);
  const activeRef = useRef(active);
  activeRef.current = active;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2('#05070e', 0.0115);

    const camera = new THREE.PerspectiveCamera(
      55,
      container.clientWidth / Math.max(1, container.clientHeight),
      0.1,
      260
    );
    camera.position.set(0, 0.2, 5.2);

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: false,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      onReady?.();
      return undefined;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setClearColor(0x05070e, 0);
    container.appendChild(renderer.domElement);

    // 1. Campo estelar
    const starfield = createStarfield();
    scene.add(starfield.points);

    // 2. Planeta Tierra 3D (transición Acto 1 -> Acto 2)
    const earth = createCosmicEarth();
    earth.group.position.set(0, -0.1, -2.2);
    scene.add(earth.group);

    // 3. Camino de luz Aurora Boreal (Acto 2)
    const aurora = createAuroraPath();
    scene.add(aurora.group);

    // 4. Anillo de Estrellas 3D (Acto 3)
    const starRing = createStarRing();
    starRing.group.position.set(0, 0.35, -108.5);
    scene.add(starRing.group);

    // Render de calentamiento para compilar shaders antes de que el usuario avance
    renderer.render(scene, camera);
    onReady?.();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth;
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let rafId = 0;
    let lastTime = performance.now();
    let elapsed = 0;

    // Valores suavizados internamente para evitar micro-tirones al scrollear en móvil
    let smoothEarthExit = 0;
    let smoothAuroraProgress = 0;
    let smoothRingMorph = 0;
    let smoothCharge = 0;
    let smoothBurst = 0;

    const lookTarget = new THREE.Vector3();
    const camPos = new THREE.Vector3();

    const animate = (now) => {
      rafId = requestAnimationFrame(animate);

      if (!activeRef.current) {
        lastTime = now;
        return;
      }

      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;
      elapsed += dt;

      const s = sceneStateRef.current;
      const lerpRate = Math.min(1, dt * 7.5);

      smoothEarthExit += (s.earthExit - smoothEarthExit) * lerpRate;
      smoothAuroraProgress += (s.auroraProgress - smoothAuroraProgress) * lerpRate;
      smoothRingMorph += (s.ringMorph - smoothRingMorph) * lerpRate;
      smoothCharge += (s.holdCharge - smoothCharge) * Math.min(1, dt * 11.0);
      smoothBurst += (s.promiseBurst - smoothBurst) * Math.min(1, dt * 4.5);

      if (s.mode === 'welcome') {
        // Modo bienvenida: cielo estrellado sereno respirando suavemente
        earth.setOpacity(0);
        aurora.update(elapsed, 0, 0);
        starRing.update(elapsed, dt, { morph: 0, charge: 0, burst: 0, opacity: 0 });
        starfield.update(elapsed, 0.95);

        camera.position.set(
          Math.sin(elapsed * 0.14) * 0.4,
          Math.cos(elapsed * 0.12) * 0.25,
          6.0
        );
        camera.lookAt(0, 0, -25);
        renderer.render(scene, camera);
        return;
      }

      starfield.update(elapsed, 1.0);

      // Fase Tierra 3D: visible en transición Acto 1 -> Acto 2 y se aleja hacia abajo-atrás
      const earthAlpha = Math.max(0, 1 - smoothEarthExit * 1.15) * (1 - Math.min(1, smoothAuroraProgress * 5.0));
      earth.setOpacity(earthAlpha);
      earth.update(elapsed);
      earth.group.position.set(
        0,
        -0.1 - smoothEarthExit * 2.2,
        -2.2 - smoothEarthExit * 4.5
      );
      const earthScale = Math.max(0.28, 1.0 - smoothEarthExit * 0.58);
      earth.group.scale.setScalar(earthScale);

      // Fase Aurora Boreal (Acto 2): visible desde el inicio del vuelo hasta que converge el anillo
      const auroraReveal = Math.min(
        1.05,
        Math.max(0, smoothEarthExit - 0.15) * 0.28 + smoothAuroraProgress * 1.12
      );
      const auroraPresence = Math.max(
        Math.min(1, smoothEarthExit * 1.8),
        Math.min(1, smoothAuroraProgress * 8.0)
      );
      const auroraOpacity = auroraPresence * (1 - smoothRingMorph * 0.82);
      aurora.update(elapsed, auroraReveal, auroraOpacity);

      // Fase Anillo de Estrellas (Acto 3): aparece únicamente cuando inicia el tramo del anillo
      const ringOpacity = Math.min(
        1,
        Math.max(0, (smoothAuroraProgress - 0.88) * 4.5 + smoothRingMorph * 2.5)
      );
      starRing.update(elapsed, dt, {
        morph: smoothRingMorph,
        charge: smoothCharge,
        burst: smoothBurst,
        opacity: ringOpacity,
      });

      // Trayectoria cinematográfica unificada de la cámara:
      // 1. Transición desde la Tierra hacia el inicio del camino (smoothEarthExit: 0 -> 1)
      // 2. Vuelo completo sobre la curva de aurora (smoothAuroraProgress: 0 -> 1)
      // 3. Encuadre centrado frente al Anillo de Estrellas (solo al entrar a Acto 3: smoothRingMorph: 0 -> 1)
      const curveT = Math.max(0.001, Math.min(0.992, smoothAuroraProgress * 0.96));
      const curvePt = aurora.curve.getPointAt(curveT);
      const lookAheadT = Math.min(0.999, curveT + 0.14);
      const curveAhead = aurora.curve.getPointAt(lookAheadT);

      // Posición inicial frente a la Tierra
      const earthCamX = 0;
      const earthCamY = 0.2;
      const earthCamZ = 5.4;

      // Posición volando sobre la aurora (cámara ligeramente más baja para lucir la cinta luminosa)
      const flightCamX = curvePt.x * 0.62 + Math.sin(elapsed * 0.35) * 0.12;
      const flightCamY = curvePt.y + 1.85;
      const flightCamZ = curvePt.z + 5.6;

      // Posición final frente al Anillo de Estrellas (responsive para móvil vertical y escritorio)
      const isNarrow = container.clientWidth < 500;
      const ringCamX = Math.sin(elapsed * 0.32) * 0.14 * (1 - smoothCharge * 0.7);
      const ringCamY = 0.32 + Math.cos(elapsed * 0.26) * 0.07;
      const ringCamZ = (isNarrow ? -102.0 : -103.0) + smoothCharge * 0.55;

      // Mezcla suave Tierra -> Vuelo Aurora
      const toFlight = Math.min(1, Math.max(0, smoothEarthExit * 0.6 + smoothAuroraProgress * 3.2));
      const easeFlight = toFlight * toFlight * (3 - 2 * toFlight);

      camPos.set(
        THREE.MathUtils.lerp(earthCamX, flightCamX, easeFlight),
        THREE.MathUtils.lerp(earthCamY, flightCamY, easeFlight),
        THREE.MathUtils.lerp(earthCamZ, flightCamZ, easeFlight)
      );

      // Mezcla suave Vuelo Aurora -> Anillo (únicamente al avanzar hacia Acto 3)
      const toRing = Math.max(0, Math.min(1, smoothRingMorph * 1.15));
      const easeRing = toRing * toRing * (3 - 2 * toRing);

      camPos.x = THREE.MathUtils.lerp(camPos.x, ringCamX, easeRing);
      camPos.y = THREE.MathUtils.lerp(camPos.y, ringCamY, easeRing);
      camPos.z = THREE.MathUtils.lerp(camPos.z, ringCamZ, easeRing);

      camera.position.copy(camPos);

      // LookAt interpolado
      const earthLook = new THREE.Vector3(0, -0.1, -6.0);
      const flightLook = new THREE.Vector3(curveAhead.x * 0.65, curveAhead.y + 0.35, curveAhead.z - 6.0);
      const ringLook = new THREE.Vector3(0, 0.32, -108.5);

      lookTarget.lerpVectors(earthLook, flightLook, easeFlight);
      lookTarget.lerp(ringLook, easeRing);
      camera.lookAt(lookTarget);

      renderer.render(scene, camera);
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      earth.dispose();
      aurora.dispose();
      starRing.dispose();
      starfield.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, [sceneStateRef]);

  return (
    <div
      ref={mountRef}
      className="fixed inset-0 z-20 pointer-events-none transition-opacity duration-500"
      style={{ opacity }}
      aria-hidden="true"
    />
  );
}
