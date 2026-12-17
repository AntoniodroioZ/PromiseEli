import * as THREE from 'three';

/**
 * Construye una Tierra 3D estilizada y oscura con luces cálidas de ciudad
 * (con brillo especial sobre México) y un halo atmosférico Fresnel azul-violeta.
 * 100% procedural en GLSL para carga instantánea sin texturas pesadas.
 */
export function createCosmicEarth() {
  const group = new THREE.Group();

  const earthGeometry = new THREE.SphereGeometry(2.15, 64, 64);

  const earthMaterial = new THREE.ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vWorldNormal;
      varying vec3 vPosition;
      varying vec3 vViewDir;

      void main() {
        vPosition = position;
        vNormal = normalize(normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vWorldNormal;
      varying vec3 vPosition;
      varying vec3 vViewDir;

      // Ruido 3D ligero para continentes sutiles y nubes tenues
      float hash(vec3 p) {
        p = fract(p * 0.3183099 + 0.1);
        p *= 17.0;
        return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
      }

      float noise(vec3 x) {
        vec3 i = floor(x);
        vec3 f = fract(x);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(mix(hash(i + vec3(0,0,0)), hash(i + vec3(1,0,0)), f.x),
              mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
          mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
              mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y),
          f.z
        );
      }

      float fbm(vec3 p) {
        float v = 0.0;
        float a = 0.5;
        for (int i = 0; i < 4; i++) {
          v += a * noise(p);
          p *= 2.05;
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec3 n = normalize(vNormal);
        float landNoise = fbm(n * 2.9 + vec3(0.4, 0.2, 0.8));
        float landMask = smoothstep(0.47, 0.58, landNoise);

        float cloudNoise = fbm(n * 4.2 + vec3(uTime * 0.018, 0.0, -uTime * 0.012));
        float clouds = smoothstep(0.56, 0.78, cloudNoise) * 0.16;

        // Paleta nocturna elegante (océano profundo + continentes índigo oscuro)
        vec3 oceanColor = vec3(0.025, 0.055, 0.145);
        vec3 landColor = vec3(0.065, 0.105, 0.215);
        vec3 baseColor = mix(oceanColor, landColor, landMask);

        // Iluminación direccional suave
        vec3 lightDir = normalize(vec3(0.55, 0.45, 0.7));
        float diff = max(dot(vWorldNormal, lightDir), 0.0);
        baseColor *= (0.45 + 0.75 * diff);

        // Luces cálidas de ciudades en los continentes
        float citySpark = smoothstep(0.68, 0.86, noise(n * 19.0)) * landMask;
        baseColor += vec3(0.96, 0.80, 0.48) * citySpark * 0.55;

        // Destello especial en la zona frontal (referencia simbólica a México / punto de partida)
        float homeSpot = exp(-length(n - normalize(vec3(0.04, 0.26, 0.96))) * 9.5);
        float pulse = 0.75 + 0.25 * sin(uTime * 2.6);
        baseColor += vec3(0.98, 0.85, 0.52) * homeSpot * 1.1 * pulse;
        baseColor += vec3(0.38, 0.90, 0.85) * homeSpot * 0.35;

        // Nubes tenues iluminadas por luz estelar
        baseColor += vec3(0.55, 0.72, 0.98) * clouds;

        // Rim atmosférico Fresnel en azul/cian aurora
        float fresnel = pow(1.0 - max(dot(normalize(vWorldNormal), normalize(vViewDir)), 0.0), 3.1);
        vec3 rimColor = mix(vec3(0.32, 0.62, 0.98), vec3(0.45, 0.92, 0.86), fresnel);
        baseColor += rimColor * fresnel * 1.15;

        gl_FragColor = vec4(baseColor, uOpacity);
      }
    `,
  });

  const earthMesh = new THREE.Mesh(earthGeometry, earthMaterial);
  group.add(earthMesh);

  // Halo atmosférico exterior
  const atmoGeometry = new THREE.SphereGeometry(2.42, 48, 48);
  const atmoMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.BackSide,
    uniforms: {
      uOpacity: { value: 1 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vNormal = normalize(mat3(modelMatrix) * normal);
        vViewDir = normalize(cameraPosition - worldPos.xyz);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vNormal;
      varying vec3 vViewDir;
      void main() {
        float intensity = pow(0.66 - dot(vNormal, vViewDir), 3.6);
        intensity = clamp(intensity, 0.0, 1.0);
        vec3 color = mix(vec3(0.28, 0.56, 0.98), vec3(0.42, 0.92, 0.84), intensity);
        gl_FragColor = vec4(color, intensity * 0.68 * uOpacity);
      }
    `,
  });

  const atmoMesh = new THREE.Mesh(atmoGeometry, atmoMaterial);
  group.add(atmoMesh);

  const setOpacity = (alpha) => {
    earthMaterial.uniforms.uOpacity.value = alpha;
    atmoMaterial.uniforms.uOpacity.value = alpha;
    group.visible = alpha > 0.005;
  };

  const update = (time) => {
    earthMaterial.uniforms.uTime.value = time;
    earthMesh.rotation.y = time * 0.045;
  };

  const dispose = () => {
    earthGeometry.dispose();
    earthMaterial.dispose();
    atmoGeometry.dispose();
    atmoMaterial.dispose();
  };

  return { group, setOpacity, update, dispose };
}
