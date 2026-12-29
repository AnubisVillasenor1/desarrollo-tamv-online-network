import * as THREE from 'three';

/**
 * Atmospheric slate-obsidian studio gradient sky dome.
 */
export function createSkyDomeMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      uZenith: { value: new THREE.Color(0x070a0f) },
      uHorizon: { value: new THREE.Color(0x111822) },
      uNadir: { value: new THREE.Color(0x05070b) },
      uGlow: { value: new THREE.Color(0xc29c52) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vWorldDir;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldDir = normalize(wp.xyz);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uZenith;
      uniform vec3 uHorizon;
      uniform vec3 uNadir;
      uniform vec3 uGlow;
      varying vec3 vWorldDir;
      void main() {
        float h = vWorldDir.y;
        vec3 col = h >= 0.0
          ? mix(uHorizon, uZenith, pow(clamp(h, 0.0, 1.0), 0.7))
          : mix(uHorizon, uNadir, pow(clamp(-h, 0.0, 1.0), 0.6));
        float horizonBand = exp(-pow(h * 6.0, 2.0));
        col += uGlow * horizonBand * 0.014;
        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
}

/**
 * Architectural semi-translucent optical shell for the central MD-X4 / HyperCore hub.
 * Uses NormalBlending to keep internal brushed-gold crystal & rings razor sharp.
 */
export function createFresnelCoreMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uColorInner: { value: new THREE.Color(0x94a3b8) },
      uColorRim: { value: new THREE.Color(0xd4a853) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vLocalPos = position;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColorInner;
      uniform vec3 uColorRim;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      varying vec3 vLocalPos;
      void main() {
        vec3 V = normalize(vViewPos);
        float fresnel = pow(1.0 - max(dot(normalize(vNormal), V), 0.0), 2.8);
        float latLine = smoothstep(0.92, 1.0, abs(sin(vLocalPos.y * 9.0)));
        vec3 col = mix(uColorInner * 0.35, uColorRim * 0.92, clamp(fresnel * 1.1, 0.0, 1.0));
        float alpha = clamp(0.06 + fresnel * 0.36 + latLine * 0.05, 0.0, 0.48);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}

/**
 * Precision fiber-optic conduit shader with crisp silhouette, restrained pulse,
 * and uDim isolation uniform so selected causal chains stand out cleanly.
 */
export function createConduitShaderMaterial(
  hexColor: number,
  speed: number,
  baseOpacity: number
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uTime: { value: 0 },
      uColor: { value: new THREE.Color(hexColor) },
      uSpeed: { value: speed },
      uOpacity: { value: baseOpacity },
      uBlocked: { value: 0 },
      uBoosted: { value: 0 },
      uDim: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uSpeed;
      uniform float uOpacity;
      uniform float uBlocked;
      uniform float uBoosted;
      uniform float uDim;
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        float facing = abs(dot(normalize(vNormal), normalize(vViewPos)));
        float coreMask = pow(facing, 0.45);

        // Clean directional traveling pulse (no harsh neon washout)
        float flow1 = fract(vUv.x * 1.5 - uTime * uSpeed * 0.8);
        float pulse1 = exp(-pow((flow1 - 0.5) * 9.0, 2.0));

        float baseLine = 0.42 + 0.22 * uBoosted;
        float energy = baseLine + pulse1 * (1.0 - uBlocked) * (0.42 + 0.35 * uBoosted);

        // Blocked dashed warning marker (calm steady cadence)
        float dash = step(0.42, fract(vUv.x * 18.0));
        float pulseWarn = 0.72 + 0.28 * sin(uTime * 4.5);
        float blockedEnergy = (0.28 + 0.68 * dash) * pulseWarn;

        float finalEnergy = mix(energy, blockedEnergy, uBlocked);
        float dimFactor = mix(1.0, 0.11, clamp(uDim, 0.0, 1.0));
        float boostLift = 1.0 + uBoosted * 0.2;

        vec3 baseCol = mix(uColor * 0.82, mix(uColor, vec3(0.95, 0.92, 0.84), 0.38), pulse1 * (1.0 - uBlocked));
        float alpha = clamp(coreMask * uOpacity * finalEnergy * boostLift * dimFactor, 0.0, 0.92);
        gl_FragColor = vec4(baseCol, alpha);
      }
    `,
  });
}

/**
 * Precision etched concentric ring marker beneath each Federation tower on the deck.
 */
export function createGroundPoolMaterial(hexColor: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    uniforms: {
      uColor: { value: new THREE.Color(hexColor) },
      uIntensity: { value: 0.42 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float shadowDisc = smoothstep(0.68, 0.0, d) * 0.28;
        float ringOuter = exp(-pow((d - 0.66) * 32.0, 2.0)) * 0.85;
        float ringInner = exp(-pow((d - 0.44) * 38.0, 2.0)) * 0.35;
        float ringAlpha = (ringOuter + ringInner) * uIntensity;
        vec3 col = mix(vec3(0.02, 0.03, 0.04), uColor * 0.9, clamp(ringAlpha * 2.2, 0.0, 1.0));
        float alpha = clamp(shadowDisc + ringAlpha, 0.0, 0.42);
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
}
