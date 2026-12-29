import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createBrushedRoughnessTexture,
  createFloorDeckTextures,
} from './proceduralTextures';
import { CAMERA_PRESETS, buildTopologyGraph } from './topologyData';
import {
  createConduitShaderMaterial,
  createFresnelCoreMaterial,
  createGroundPoolMaterial,
  createSkyDomeMaterial,
} from './topologyShaders';
import type {
  CameraPresetId,
  LayerFilter,
  ProjectedLabel,
  TopologyEdgeSpec,
  TopologyLiveInputs,
  TopologyNodeSpec,
  TrkiSubsystemSummary,
} from './topologyTypes';

// Pre-allocated math helpers (zero GC inside animation loop)
const _p0 = new THREE.Vector3();
const _p1 = new THREE.Vector3();
const _tangent = new THREE.Vector3();
const _up = new THREE.Vector3(0, 1, 0);
const _quat = new THREE.Quaternion();
const _scale = new THREE.Vector3();
const _mat4 = new THREE.Matrix4();
const _color = new THREE.Color();
const _proj = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();

function detectSoftwareGl(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

function createExtrudedBladeGeometry(): THREE.ExtrudeGeometry {
  const w = 0.88;
  const d = 0.48;
  const ch = 0.16;
  const shape = new THREE.Shape();
  shape.moveTo(-w + ch, -d);
  shape.lineTo(w - ch, -d);
  shape.lineTo(w, -d + ch);
  shape.lineTo(w, d - ch);
  shape.lineTo(w - ch, d);
  shape.lineTo(-w + ch, d);
  shape.lineTo(-w, d - ch);
  shape.lineTo(-w, -d + ch);
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.34,
    bevelEnabled: true,
    bevelThickness: 0.055,
    bevelSize: 0.045,
    bevelSegments: 2,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, -0.17, 0);
  geo.computeVertexNormals();
  return geo;
}

function createSteppedPedestalGeometry(baseR: number, topR: number, height: number): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(baseR, 0),
    new THREE.Vector2(baseR, height * 0.25),
    new THREE.Vector2(baseR * 0.9, height * 0.38),
    new THREE.Vector2(baseR * 0.9, height * 0.56),
    new THREE.Vector2(topR * 1.08, height * 0.72),
    new THREE.Vector2(topR, height),
    new THREE.Vector2(0, height),
  ];
  return new THREE.LatheGeometry(pts, 12);
}

interface NodeVisual {
  spec: TopologyNodeSpec;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  emissiveMats: THREE.MeshStandardMaterial[];
  poolMat?: THREE.ShaderMaterial;
  spinPart?: THREE.Object3D;
  spinPart2?: THREE.Object3D;
  baseY: number;
  baseScale: number;
}

interface EdgeVisual {
  spec: TopologyEdgeSpec;
  curve: THREE.CatmullRomCurve3;
  mesh: THREE.Mesh;
  material: THREE.ShaderMaterial;
  blocked: boolean;
  boosted: boolean;
  active: boolean;
}

interface PacketSlot {
  edgeIdx: number;
  t: number;
  speed: number;
  colorHex: number;
  scale: number;
}

interface BurstPacket {
  active: boolean;
  edgeIdx: number;
  t: number;
  speed: number;
  colorHex: number;
  scale: number;
}

export interface TopologySceneController {
  updateLiveState: (inputs: TopologyLiveInputs) => void;
  setFilter: (filter: LayerFilter) => void;
  setCameraPreset: (preset: CameraPresetId) => void;
  resetCamera: () => void;
  focusNode: (id: string) => void;
  setIsolateMode: (isolate: boolean) => void;
  setPlaying: (playing: boolean) => void;
  setSpeed: (speed: number) => void;
  setShowLabels: (show: boolean) => void;
  setSelectedId: (id: string | null) => void;
  setHcuScenarioFactor: (factor: number) => void;
  fireBurst: (targetNodeId?: string, kind?: 'normal' | 'fault' | 'causal') => void;
  getNodes: () => TopologyNodeSpec[];
  getEdges: () => TopologyEdgeSpec[];
  dispose: () => void;
}

export interface TopologySceneOptions {
  container: HTMLElement;
  subsystems?: TrkiSubsystemSummary[];
  repoCount?: number;
  onSelectNode: (node: TopologyNodeSpec | null) => void;
  onHoverNode?: (node: TopologyNodeSpec | null) => void;
  onLabelsUpdate: (labels: ProjectedLabel[]) => void;
  onContextLost?: () => void;
  onStats?: (stats: { activePackets: number; activeEdges: number; blockedEdges: number; isSoftwareGl: boolean }) => void;
}

function circuitHex(state?: string): number {
  if (state === 'abierto') return 0xff5a66;
  if (state === 'semiabierto') return 0xffb340;
  return 0x35e6cf;
}

function ssacHex(state?: string, fallback = 0x35e6cf): number {
  if (state === 'QUARANTINED') return 0xff5a66;
  if (state === 'ISLAND') return 0xf2c266;
  if (state === 'DEGRADED') return 0xffb340;
  if (state === 'RECOVERY_PENDING') return 0x4cc9ff;
  return fallback;
}

function nodeMatchesFilter(spec: TopologyNodeSpec, filter: LayerFilter): boolean {
  if (filter === 'all') return true;
  if (spec.kind === 'core') return true;
  if (filter === 'purpose') {
    return (
      spec.kind === 'user' ||
      spec.kind === 'intake' ||
      spec.kind === 'openscience' ||
      spec.kind === 'outcome' ||
      spec.kind === 'causal' ||
      spec.kind === 'external'
    );
  }
  if (filter === 'causal') {
    return (
      spec.kind === 'causal' ||
      spec.kind === 'federation' ||
      spec.kind === 'user' ||
      spec.kind === 'intake' ||
      spec.kind === 'openscience' ||
      spec.kind === 'outcome'
    );
  }
  if (filter === 'federations') return spec.kind === 'federation' || spec.kind === 'runtime';
  if (filter === 'runtimes') return spec.kind === 'runtime' || spec.kind === 'federation';
  if (filter === 'subsystems') return spec.kind === 'subsystem' || spec.kind === 'federation';
  if (filter === 'hcu') return spec.kind === 'hcu' || spec.kind === 'federation';
  if (filter === 'external') {
    return (
      spec.kind === 'external' ||
      spec.kind === 'user' ||
      spec.kind === 'intake' ||
      spec.kind === 'openscience' ||
      spec.kind === 'outcome' ||
      spec.kind === 'federation' ||
      spec.kind === 'causal'
    );
  }
  return true;
}

export function createTopologyScene(options: TopologySceneOptions): TopologySceneController {
  const { container, onSelectNode, onHoverNode, onLabelsUpdate, onContextLost, onStats } = options;
  const isSoftwareGl = detectSoftwareGl();

  const width = Math.max(container.clientWidth, 320);
  const height = Math.max(container.clientHeight, 320);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl,
    powerPreference: 'high-performance',
    alpha: false,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.98;
  renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
  renderer.setSize(width, height);
  renderer.shadowMap.enabled = !isSoftwareGl;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0f16);
  scene.fog = new THREE.FogExp2(0x0b0f16, 0.0085);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.5, 220);
  camera.position.set(...CAMERA_PRESETS[0].position);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(...CAMERA_PRESETS[0].target);
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.06;
  controls.minDistance = 5.5;
  controls.maxDistance = 46;
  controls.maxPolarAngle = Math.PI * 0.54;
  controls.autoRotate = false;
  controls.update();

  // Disposables registry
  const geometriesToDispose: THREE.BufferGeometry[] = [];
  const materialsToDispose: THREE.Material[] = [];
  const texturesToDispose: THREE.Texture[] = [envTex];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometriesToDispose.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materialsToDispose.push(m);
    return m;
  };
  const trackTex = <T extends THREE.Texture>(t: T): T => {
    texturesToDispose.push(t);
    return t;
  };

  // Atmospheric gradient sky dome
  const skyGeo = trackGeo(new THREE.SphereGeometry(95, 32, 24));
  const skyMat = trackMat(createSkyDomeMaterial());
  scene.add(new THREE.Mesh(skyGeo, skyMat));

  // Balanced architectural 3-point lighting rig (crisp metallic form, zero washout)
  const hemi = new THREE.HemisphereLight(0xb8cbe0, 0x161d26, 0.85);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfff4e4, 2.2);
  keyLight.position.set(16, 26, 15);
  if (!isSoftwareGl) {
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 2;
    keyLight.shadow.camera.far = 70;
    keyLight.shadow.camera.left = -22;
    keyLight.shadow.camera.right = 22;
    keyLight.shadow.camera.top = 22;
    keyLight.shadow.camera.bottom = -22;
    keyLight.shadow.bias = -0.0004;
    keyLight.shadow.normalBias = 0.02;
  }
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x7cb8d9, 0.95);
  rimLight.position.set(-20, 12, -16);
  scene.add(rimLight);

  const fillLight = new THREE.DirectionalLight(0x9b8655, 0.42);
  fillLight.position.set(0, -8, 18);
  scene.add(fillLight);

  const coreLight = new THREE.PointLight(0xd4a853, 2.8, 16, 2.0);
  coreLight.position.set(0, 1.8, 0);
  scene.add(coreLight);

  // Procedural high-resolution textures
  const deckTex = createFloorDeckTextures();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  deckTex.map.anisotropy = maxAniso;
  deckTex.roughnessMap.anisotropy = maxAniso;
  deckTex.bumpMap.anisotropy = maxAniso;
  trackTex(deckTex.map);
  trackTex(deckTex.roughnessMap);
  trackTex(deckTex.bumpMap);

  const brushedRough = trackTex(createBrushedRoughnessTexture());

  // Calibrated Architectural PBR Materials (matte graphite, satin titanium, brushed champagne gold)
  const titaniumMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f4c5c,
      metalness: 0.78,
      roughness: 0.36,
      roughnessMap: brushedRough,
      envMapIntensity: 0.95,
    })
  );
  const graphiteMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x1a212b,
      metalness: 0.35,
      roughness: 0.72,
      envMapIntensity: 0.7,
    })
  );
  const brushedGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xc9a050,
      metalness: 0.88,
      roughness: 0.28,
      envMapIntensity: 1.05,
    })
  );
  const edgeGoldMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0xc9a050,
      transparent: true,
      opacity: 0.34,
    })
  );
  const edgeTealMat = trackMat(
    new THREE.LineBasicMaterial({
      color: 0x5aa8a0,
      transparent: true,
      opacity: 0.3,
    })
  );
  const hitProxyMat = trackMat(new THREE.MeshBasicMaterial({ visible: false }));

  // Sculpted 2-Tier Machined Orbital Dais Platform (grounds entire Heptafederation!)
  const daisGroup = new THREE.Group();
  daisGroup.position.y = -4.9;

  const mainSlabGeo = trackGeo(new THREE.CylinderGeometry(14.5, 15.1, 0.55, 64));
  const mainSlabMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x182334,
      metalness: 0.68,
      roughness: 0.42,
      envMapIntensity: 1.25,
    })
  );
  const mainSlab = new THREE.Mesh(mainSlabGeo, mainSlabMat);
  mainSlab.position.y = -0.32;
  mainSlab.receiveShadow = true;
  daisGroup.add(mainSlab);

  const deckDiscGeo = trackGeo(new THREE.CircleGeometry(14.35, 96));
  const deckDiscMat = trackMat(
    new THREE.MeshStandardMaterial({
      map: deckTex.map,
      roughnessMap: deckTex.roughnessMap,
      bumpMap: deckTex.bumpMap,
      bumpScale: 0.04,
      metalness: 0.52,
      roughness: 0.45,
      envMapIntensity: 1.35,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    })
  );
  const deckDisc = new THREE.Mesh(deckDiscGeo, deckDiscMat);
  deckDisc.rotation.x = -Math.PI / 2;
  deckDisc.position.y = -0.02;
  deckDisc.receiveShadow = true;
  daisGroup.add(deckDisc);

  // Outer machined champagne-gold bezel ring & subtle slate rim hairline
  const outerBezelGeo = trackGeo(new THREE.TorusGeometry(14.48, 0.12, 16, 128));
  const outerBezel = new THREE.Mesh(outerBezelGeo, brushedGoldMat);
  outerBezel.rotation.x = Math.PI / 2;
  outerBezel.position.y = -0.02;
  daisGroup.add(outerBezel);

  const outerGlowRingGeo = trackGeo(new THREE.TorusGeometry(14.85, 0.03, 10, 128));
  const outerGlowRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0x4b7580,
      transparent: true,
      opacity: 0.36,
    })
  );
  const outerGlowRing = new THREE.Mesh(outerGlowRingGeo, outerGlowRingMat);
  outerGlowRing.rotation.x = Math.PI / 2;
  outerGlowRing.position.y = -0.22;
  daisGroup.add(outerGlowRing);

  // Subtle architectural upper halo ring tying the 5 causal stages together
  const upperRingGeo = trackGeo(new THREE.TorusGeometry(9.65, 0.022, 8, 96));
  const upperRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xc9a050,
      transparent: true,
      opacity: 0.18,
    })
  );
  const upperRing = new THREE.Mesh(upperRingGeo, upperRingMat);
  upperRing.rotation.x = Math.PI / 2;
  upperRing.position.y = 4.75;
  daisGroup.add(upperRing);

  scene.add(daisGroup);

  // Build graph data
  const graph = buildTopologyGraph(options.subsystems, options.repoCount);
  const nodeVisuals = new Map<string, NodeVisual>();
  const hitMeshes: THREE.Mesh[] = [];
  const edgeVisuals: EdgeVisual[] = [];
  const fresnelCoreMat = trackMat(createFresnelCoreMaterial());
  const coreSpinParts: { obj: THREE.Object3D; axis: 'x' | 'y' | 'z'; rate: number }[] = [];

  // Shared precision geometries
  const hitSphereGeo = trackGeo(new THREE.SphereGeometry(1, 10, 10));
  const fedPedGeo = trackGeo(createSteppedPedestalGeometry(1.18, 0.72, 0.62));
  const fedSpireGeo = trackGeo(new THREE.CylinderGeometry(0.46, 0.66, 1.9, 6));
  const fedSpireEdge = trackGeo(new THREE.EdgesGeometry(fedSpireGeo, 15));
  const fedCrownGeo = trackGeo(createSteppedPedestalGeometry(0.68, 0.34, 0.34));
  const fedStripGeo = trackGeo(new THREE.BoxGeometry(0.08, 1.48, 0.08));
  const fedCollarGeo = trackGeo(new THREE.TorusGeometry(0.7, 0.075, 14, 42));
  const fedHaloGeo = trackGeo(new THREE.TorusGeometry(1.12, 0.028, 10, 56));
  const fedFinGeo = trackGeo(new THREE.BoxGeometry(0.1, 1.5, 0.38));

  const causalBladeGeo = trackGeo(createExtrudedBladeGeometry());
  const causalEdgeGeo = trackGeo(new THREE.EdgesGeometry(causalBladeGeo, 18));
  const causalGlassGeo = trackGeo(new THREE.BoxGeometry(1.24, 0.08, 0.6));
  const causalClampGeo = trackGeo(new THREE.BoxGeometry(0.18, 0.56, 0.96));
  const causalBarGeo = trackGeo(new THREE.BoxGeometry(1.24, 0.095, 0.09));
  const causalCrystalGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 0));

  const rtPedGeo = trackGeo(createSteppedPedestalGeometry(0.44, 0.3, 0.36));
  const rtCoreGeo = trackGeo(new THREE.CylinderGeometry(0.28, 0.32, 0.58, 6));
  const rtRingGeo = trackGeo(new THREE.TorusGeometry(0.5, 0.055, 12, 32));
  const rtBeaconGeo = trackGeo(new THREE.OctahedronGeometry(0.18, 0));

  const subBaseGeo = trackGeo(createSteppedPedestalGeometry(0.44, 0.28, 0.22));
  const subPrismGeo = trackGeo(new THREE.OctahedronGeometry(0.24, 0));

  const hcuCoreGeo = trackGeo(new THREE.OctahedronGeometry(0.32, 0));
  const hcuRingGeo = trackGeo(new THREE.TorusGeometry(0.48, 0.032, 8, 28));

  const extCoreGeo = trackGeo(new THREE.IcosahedronGeometry(0.58, 1));
  const extRingAGeo = trackGeo(new THREE.TorusGeometry(0.95, 0.055, 12, 48));
  const extRingBGeo = trackGeo(new THREE.TorusGeometry(1.26, 0.032, 10, 64));
  const poolGeo = trackGeo(new THREE.PlaneGeometry(3.8, 3.8));

  // Construct sculpted composite 3D node assemblies (clean matte-metallic, zero glow blobs)
  for (const spec of graph.nodes) {
    const group = new THREE.Group();
    group.position.set(...spec.position);
    const emissiveMats: THREE.MeshStandardMaterial[] = [];
    let poolMat: THREE.ShaderMaterial | undefined;
    let spinPart: THREE.Object3D | undefined;
    let spinPart2: THREE.Object3D | undefined;
    let hitRadius = 1.1;

    const accentMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: spec.accentHex,
        emissive: spec.accentHex,
        emissiveIntensity: spec.kind === 'core' ? 0.36 : 0.24,
        metalness: 0.48,
        roughness: 0.34,
      })
    );
    emissiveMats.push(accentMat);

    if (spec.kind === 'core') {
      // Cathedral stepped obsidian + gold plinth
      const plinth = new THREE.Mesh(
        trackGeo(createSteppedPedestalGeometry(2.85, 1.75, 1.15)),
        graphiteMat
      );
      plinth.position.y = -1.7;
      plinth.receiveShadow = true;
      group.add(plinth);

      const plinthTrim = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(2.38, 0.08, 12, 48)),
        brushedGoldMat
      );
      plinthTrim.rotation.x = Math.PI / 2;
      plinthTrim.position.y = -1.1;
      group.add(plinthTrim);

      // Brushed champagne-gold inner geodesic crystal
      const innerCrystal = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.84, 0)),
        trackMat(
          new THREE.MeshStandardMaterial({
            color: 0xd9b366,
            emissive: 0xc29542,
            emissiveIntensity: 0.34,
            metalness: 0.72,
            roughness: 0.26,
          })
        )
      );
      innerCrystal.position.y = 0.32;
      group.add(innerCrystal);
      coreSpinParts.push({ obj: innerCrystal, axis: 'y', rate: 0.55 });

      // Fresnel holographic energy sphere
      const fresnelOrb = new THREE.Mesh(trackGeo(new THREE.SphereGeometry(1.38, 36, 28)), fresnelCoreMat);
      fresnelOrb.position.y = 0.32;
      fresnelOrb.renderOrder = 3;
      group.add(fresnelOrb);

      // Wireframe geodesic cage
      const cageGeo = trackGeo(new THREE.IcosahedronGeometry(1.56, 1));
      const cageLines = new THREE.LineSegments(trackGeo(new THREE.EdgesGeometry(cageGeo)), edgeTealMat);
      cageLines.position.y = 0.32;
      group.add(cageLines);
      coreSpinParts.push({ obj: cageLines, axis: 'y', rate: -0.25 });

      // Triple counter-rotating precision astrolabe gimbals
      const g1 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.05, 0.095, 16, 72)), brushedGoldMat);
      g1.position.y = 0.32;
      g1.rotation.x = Math.PI * 0.4;
      group.add(g1);
      coreSpinParts.push({ obj: g1, axis: 'z', rate: 0.32 });

      const g2 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.48, 0.058, 12, 72)), accentMat);
      g2.position.y = 0.32;
      g2.rotation.x = -Math.PI * 0.32;
      group.add(g2);
      coreSpinParts.push({ obj: g2, axis: 'y', rate: -0.24 });

      const g3 = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.85, 0.036, 10, 84)), brushedGoldMat);
      g3.position.y = 0.32;
      g3.rotation.y = Math.PI * 0.2;
      g3.rotation.x = Math.PI * 0.18;
      group.add(g3);
      coreSpinParts.push({ obj: g3, axis: 'x', rate: 0.18 });

      // 6 vertical machined pylons framing the core
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const pylon = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.16, 2.0, 0.26)), titaniumMat);
        pylon.position.set(Math.cos(a) * 1.9, -0.05, Math.sin(a) * 1.9);
        pylon.rotation.y = -a;
        group.add(pylon);
      }

      // Grounded etched marker beneath core
      poolMat = trackMat(createGroundPoolMaterial(0xd4a853));
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.scale.setScalar(1.9);
      pool.position.y = -4.9 - spec.position[1] + 0.04;
      group.add(pool);

      hitRadius = 2.85;
    } else if (spec.kind === 'federation') {
      // Sculpted Federation Tower with crisp gold architectural edges & ground pool
      const ped = new THREE.Mesh(fedPedGeo, graphiteMat);
      ped.position.y = -1.2;
      ped.receiveShadow = true;
      group.add(ped);

      const spire = new THREE.Mesh(fedSpireGeo, titaniumMat);
      spire.position.y = 0.25;
      spire.castShadow = !isSoftwareGl;
      group.add(spire);

      const spireOutline = new THREE.LineSegments(fedSpireEdge, edgeGoldMat);
      spireOutline.position.y = 0.25;
      group.add(spireOutline);

      // 3 vertical recessed glowing fiber-optic strips
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        const strip = new THREE.Mesh(fedStripGeo, accentMat);
        strip.position.set(Math.cos(a) * 0.56, 0.22, Math.sin(a) * 0.56);
        strip.rotation.y = -a;
        group.add(strip);
      }

      const crown = new THREE.Mesh(fedCrownGeo, brushedGoldMat);
      crown.position.y = 1.22;
      group.add(crown);

      const collar = new THREE.Mesh(fedCollarGeo, accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.72;
      group.add(collar);

      const finL = new THREE.Mesh(fedFinGeo, titaniumMat);
      finL.position.set(-0.76, 0.16, 0);
      group.add(finL);
      const finR = new THREE.Mesh(fedFinGeo, titaniumMat);
      finR.position.set(0.76, 0.16, 0);
      group.add(finR);

      const halo = new THREE.Mesh(fedHaloGeo, accentMat);
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 1.56;
      group.add(halo);
      spinPart = halo;

      // Vertical support pillar down to orbital dais
      const dropH = spec.position[1] - -4.9;
      if (dropH > 0.2) {
        const stalk = new THREE.Mesh(
          trackGeo(new THREE.CylinderGeometry(0.14, 0.24, dropH - 1.0, 8)),
          graphiteMat
        );
        stalk.position.y = -1.2 - (dropH - 1.0) / 2;
        group.add(stalk);
      }

      // Grounded radial ambient glow pool on the dais
      poolMat = trackMat(createGroundPoolMaterial(spec.accentHex));
      const pool = new THREE.Mesh(poolGeo, poolMat);
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = -4.9 - spec.position[1] + 0.04;
      group.add(pool);

      hitRadius = 1.5;
    } else if (spec.kind === 'causal') {
      // Precision Beveled Extruded Console Blade
      const blade = new THREE.Mesh(causalBladeGeo, titaniumMat);
      blade.castShadow = !isSoftwareGl;
      group.add(blade);

      const outline = new THREE.LineSegments(causalEdgeGeo, edgeGoldMat);
      group.add(outline);

      const glassCap = new THREE.Mesh(causalGlassGeo, graphiteMat);
      glassCap.position.y = 0.25;
      group.add(glassCap);

      const clampL = new THREE.Mesh(causalClampGeo, brushedGoldMat);
      clampL.position.x = -0.92;
      group.add(clampL);
      const clampR = new THREE.Mesh(causalClampGeo, brushedGoldMat);
      clampR.position.x = 0.92;
      group.add(clampR);

      const statusBar = new THREE.Mesh(causalBarGeo, accentMat);
      statusBar.position.set(0, 0.03, 0.52);
      group.add(statusBar);

      const gem = new THREE.Mesh(causalCrystalGeo, accentMat);
      gem.position.y = 0.78;
      group.add(gem);
      spinPart = gem;

      hitRadius = 1.3;
    } else if (spec.kind === 'runtime') {
      // Dual Runtime Orbital Capsule
      const ped = new THREE.Mesh(rtPedGeo, graphiteMat);
      ped.position.y = -0.45;
      group.add(ped);

      const body = new THREE.Mesh(rtCoreGeo, titaniumMat);
      group.add(body);

      const ring = new THREE.Mesh(rtRingGeo, accentMat);
      ring.rotation.x = Math.PI * 0.44;
      group.add(ring);
      spinPart = ring;

      const beacon = new THREE.Mesh(rtBeaconGeo, spec.pole === 'A' ? brushedGoldMat : accentMat);
      beacon.position.y = 0.55;
      group.add(beacon);
      spinPart2 = beacon;

      hitRadius = 0.78;
    } else if (spec.kind === 'subsystem') {
      // Machined 2-Part TRKI Subsystem Node anchored directly near deck
      const ped = new THREE.Mesh(subBaseGeo, graphiteMat);
      ped.position.y = -0.18;
      group.add(ped);

      const prism = new THREE.Mesh(subPrismGeo, accentMat);
      prism.position.y = 0.2;
      group.add(prism);
      spinPart = prism;

      hitRadius = 0.58;
    } else if (spec.kind === 'hcu') {
      // Synthetic-provisional HCU atom crystal with subtle tilted orbit ring
      const crystal = new THREE.Mesh(hcuCoreGeo, accentMat);
      group.add(crystal);
      spinPart = crystal;

      const ring = new THREE.Mesh(hcuRingGeo, brushedGoldMat);
      ring.rotation.x = Math.PI * 0.36;
      group.add(ring);
      spinPart2 = ring;

      hitRadius = 0.68;
    } else if (spec.kind === 'external') {
      // Orbital Relay Satellite (Drive, GitHub, TSLEP/TAMV-IW)
      const body = new THREE.Mesh(extCoreGeo, titaniumMat);
      group.add(body);

      const r1 = new THREE.Mesh(extRingAGeo, accentMat);
      r1.rotation.x = Math.PI * 0.34;
      group.add(r1);
      spinPart = r1;

      const r2 = new THREE.Mesh(extRingBGeo, brushedGoldMat);
      r2.rotation.y = Math.PI * 0.28;
      r2.rotation.x = -Math.PI * 0.24;
      group.add(r2);
      spinPart2 = r2;

      const mast = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.05, 0.08, 1.55, 8)), brushedGoldMat);
      mast.position.y = -0.95;
      group.add(mast);

      hitRadius = 1.35;
    } else if (spec.kind === 'user') {
      // Sculpted Human / Sovereign Citizen Anchor (front-center focal point)
      const base = new THREE.Mesh(
        trackGeo(createSteppedPedestalGeometry(1.38, 0.96, 0.56)),
        graphiteMat
      );
      base.position.y = -0.92;
      group.add(base);

      const compassRing = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(1.24, 0.045, 12, 48)),
        brushedGoldMat
      );
      compassRing.rotation.x = Math.PI / 2;
      compassRing.position.y = -0.58;
      group.add(compassRing);

      // Abstract architectural figure silhouette (matte titanium torso + brass crown head)
      const torso = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.32, 0.52, 1.05, 8)),
        titaniumMat
      );
      torso.position.y = 0.14;
      group.add(torso);

      const head = new THREE.Mesh(
        trackGeo(new THREE.IcosahedronGeometry(0.34, 1)),
        brushedGoldMat
      );
      head.position.y = 0.98;
      group.add(head);

      const halo = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.86, 0.032, 10, 48)),
        accentMat
      );
      halo.rotation.x = Math.PI * 0.42;
      halo.position.y = 0.42;
      group.add(halo);
      spinPart = halo;

      hitRadius = 1.65;
    } else if (spec.kind === 'intake') {
      // External Intake & Verification Gate (dual filter frame + inspection prism)
      const base = new THREE.Mesh(
        trackGeo(createSteppedPedestalGeometry(1.05, 0.72, 0.42)),
        graphiteMat
      );
      base.position.y = -0.95;
      group.add(base);

      const pillarL = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.68, 0.32)), titaniumMat);
      pillarL.position.set(-0.68, 0.05, 0);
      group.add(pillarL);
      const pillarR = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.24, 1.68, 0.32)), titaniumMat);
      pillarR.position.set(0.68, 0.05, 0);
      group.add(pillarR);

      const lintel = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(1.66, 0.22, 0.38)), brushedGoldMat);
      lintel.position.y = 0.95;
      group.add(lintel);

      const filterCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.46, 0)), accentMat);
      filterCore.position.y = 0.1;
      group.add(filterCore);
      spinPart = filterCore;

      const scanCollar = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(0.62, 0.03, 8, 32)), accentMat);
      scanCollar.rotation.x = Math.PI / 2;
      scanCollar.position.y = 0.1;
      group.add(scanCollar);
      spinPart2 = scanCollar;

      hitRadius = 1.5;
    } else if (spec.kind === 'openscience') {
      // Global Open Science Observatory Armillary Sphere (FAIR / DOI / ORCID / Peer Review)
      const core = new THREE.Mesh(trackGeo(new THREE.IcosahedronGeometry(0.56, 1)), graphiteMat);
      group.add(core);

      const meridianA = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.04, 0.042, 12, 56)), accentMat);
      group.add(meridianA);
      spinPart = meridianA;

      const meridianB = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.22, 0.034, 10, 56)), brushedGoldMat);
      meridianB.rotation.y = Math.PI / 2;
      group.add(meridianB);
      spinPart2 = meridianB;

      const equator = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(1.38, 0.026, 10, 64)), titaniumMat);
      equator.rotation.x = Math.PI / 2;
      group.add(equator);

      // 4 cardinal index nodes representing FAIR principles
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        const pip = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(0.11, 0)), brushedGoldMat);
        pip.position.set(Math.cos(a) * 1.38, 0, Math.sin(a) * 1.38);
        group.add(pip);
      }

      hitRadius = 1.65;
    } else if (spec.kind === 'outcome') {
      // Verifiable Outcome Obelisk / Proof Seal Monument
      const plinth = new THREE.Mesh(
        trackGeo(createSteppedPedestalGeometry(1.12, 0.72, 0.48)),
        graphiteMat
      );
      plinth.position.y = -0.92;
      group.add(plinth);

      const column = new THREE.Mesh(
        trackGeo(new THREE.CylinderGeometry(0.36, 0.56, 1.35, 6)),
        titaniumMat
      );
      column.position.y = 0.0;
      group.add(column);

      const sealBand = new THREE.Mesh(
        trackGeo(new THREE.TorusGeometry(0.56, 0.055, 10, 32)),
        brushedGoldMat
      );
      sealBand.rotation.x = Math.PI / 2;
      sealBand.position.y = 0.28;
      group.add(sealBand);

      const capStone = new THREE.Mesh(
        trackGeo(new THREE.OctahedronGeometry(0.38, 0)),
        accentMat
      );
      capStone.position.y = 1.02;
      group.add(capStone);
      spinPart = capStone;

      hitRadius = 1.5;
    }

    const hitMesh = new THREE.Mesh(hitSphereGeo, hitProxyMat);
    hitMesh.scale.setScalar(hitRadius);
    hitMesh.layers.set(1);
    hitMesh.userData.nodeId = spec.id;
    group.add(hitMesh);
    hitMeshes.push(hitMesh);

    scene.add(group);
    nodeVisuals.set(spec.id, {
      spec,
      group,
      hitMesh,
      emissiveMats,
      poolMat,
      spinPart,
      spinPart2,
      baseY: spec.position[1],
      baseScale: 1,
    });
  }

  // Build GLSL Flowing Fiber-Optic Conduits
  const nodePosById = new Map<string, THREE.Vector3>();
  graph.nodes.forEach((n) => nodePosById.set(n.id, new THREE.Vector3(...n.position)));

  for (const edge of graph.edges) {
    const start = nodePosById.get(edge.from);
    const end = nodePosById.get(edge.to);
    if (!start || !end) continue;

    const mid = new THREE.Vector3().addVectors(start, end).multiplyScalar(0.5);
    mid.y += edge.arcHeight;
    if (edge.channel === 'feedback') mid.z -= 2.6;

    const curve = new THREE.CatmullRomCurve3([start.clone(), mid, end.clone()]);
    const tubularSegments = edge.channel === 'subsystem' ? 16 : edge.channel === 'feedback' ? 52 : 34;
    const thickness = edge.thickness * 0.96;
    const tubeGeo = trackGeo(new THREE.TubeGeometry(curve, tubularSegments, thickness, 8, false));
    const baseOpacity =
      edge.channel === 'causal'
        ? 0.84
        : edge.channel === 'user' || edge.channel === 'outcome'
        ? 0.8
        : edge.channel === 'intake' || edge.channel === 'openscience'
        ? 0.76
        : edge.channel === 'federation'
        ? 0.72
        : edge.channel === 'tslep'
        ? 0.64
        : edge.channel === 'subsystem'
        ? 0.26
        : 0.5;

    const tubeMat = trackMat(createConduitShaderMaterial(edge.colorHex, edge.baseSpeed * 1.4, baseOpacity));
    const mesh = new THREE.Mesh(tubeGeo, tubeMat);
    mesh.renderOrder = 2;
    scene.add(mesh);

    edgeVisuals.push({
      spec: edge,
      curve,
      mesh,
      material: tubeMat,
      blocked: false,
      boosted: false,
      active: true,
    });
  }

  // Dual-Layer Comet Photon Packets (bright spearhead core + additive trailing streak)
  const packetSlots: PacketSlot[] = [];
  edgeVisuals.forEach((ev, edgeIdx) => {
    const count =
      ev.spec.channel === 'causal'
        ? 4
        : ev.spec.channel === 'federation' || ev.spec.channel === 'tslep'
        ? 3
        : ev.spec.packetsCount;
    for (let i = 0; i < count; i++) {
      packetSlots.push({
        edgeIdx,
        t: i / count,
        speed: ev.spec.baseSpeed * (0.9 + ((i * 29 + edgeIdx * 11) % 7) * 0.035),
        colorHex: ev.spec.colorHex,
        scale:
          ev.spec.channel === 'causal'
            ? 1.32
            : ev.spec.channel === 'federation'
            ? 1.05
            : ev.spec.channel === 'subsystem'
            ? 0.6
            : 0.85,
      });
    }
  });

  const BURST_POOL_SIZE = 72;
  const burstPool: BurstPacket[] = Array.from({ length: BURST_POOL_SIZE }, () => ({
    active: false,
    edgeIdx: 0,
    t: 0,
    speed: 0.78,
    colorHex: 0xffe49e,
    scale: 1.55,
  }));

  const totalInstances = packetSlots.length + BURST_POOL_SIZE;

  const headGeo = trackGeo(new THREE.OctahedronGeometry(0.105, 0));
  headGeo.scale(0.85, 1.65, 0.85);
  const headMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
    })
  );
  const headMesh = new THREE.InstancedMesh(headGeo, headMat, totalInstances);
  headMesh.frustumCulled = false;
  headMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  const tailGeo = trackGeo(new THREE.CylinderGeometry(0.052, 0.006, 0.72, 6));
  tailGeo.translate(0, -0.38, 0);
  const tailMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.48,
      blending: THREE.NormalBlending,
      depthWrite: false,
    })
  );
  const tailMesh = new THREE.InstancedMesh(tailGeo, tailMat, totalInstances);
  tailMesh.frustumCulled = false;
  tailMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);

  for (let i = 0; i < totalInstances; i++) {
    _mat4.makeScale(0, 0, 0);
    headMesh.setMatrixAt(i, _mat4);
    tailMesh.setMatrixAt(i, _mat4);
    _color.setHex(0xffffff);
    headMesh.setColorAt(i, _color);
    tailMesh.setColorAt(i, _color);
  }
  headMesh.instanceMatrix.needsUpdate = true;
  tailMesh.instanceMatrix.needsUpdate = true;
  if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
  if (tailMesh.instanceColor) tailMesh.instanceColor.needsUpdate = true;
  scene.add(headMesh);
  scene.add(tailMesh);

  // Runtime state
  let playing = true;
  let speedMultiplier = 1.0;
  let hcuScenarioFactor = 1.0;
  let showLabels = true;
  let isolateSelected = false;
  let currentFilter: LayerFilter = 'all';
  let hoveredNodeId: string | null = null;
  let selectedNodeId: string | null = null;
  const connectedNodeIds = new Set<string>();
  let transitioningCamera = false;
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let elapsed = 0;
  let lastLabelPush = 0;
  let lastStatsPush = 0;
  let lastRaycastMs = 0;
  let lastLedgerCount = -1;
  let lastRunId: string | null = null;

  const raycaster = new THREE.Raycaster();
  raycaster.layers.set(1);
  const pointer = new THREE.Vector2();
  let pointerDownX = 0;
  let pointerDownY = 0;

  controls.addEventListener('start', () => {
    transitioningCamera = false;
  });

  function spawnBurst(edgeIdx: number, colorHex: number, speed = 0.78, scale = 1.55, offset = 0) {
    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      const slot = burstPool[i];
      if (!slot.active) {
        slot.active = true;
        slot.edgeIdx = edgeIdx;
        slot.t = offset;
        slot.speed = speed;
        slot.colorHex = colorHex;
        slot.scale = scale;
        return;
      }
    }
  }

  function fireBurst(targetNodeId?: string, kind: 'normal' | 'fault' | 'causal' = 'normal') {
    const color = kind === 'fault' ? 0xff5a66 : kind === 'causal' ? 0xffe08a : 0x35e6cf;
    edgeVisuals.forEach((ev, idx) => {
      if (kind === 'causal' && ev.spec.channel === 'causal') {
        spawnBurst(idx, 0xffe08a, 0.88, 1.65, 0);
        spawnBurst(idx, 0x35e6cf, 0.72, 1.4, 0.14);
      } else if (!targetNodeId) {
        if (
          ev.spec.channel === 'causal' ||
          ev.spec.channel === 'federation' ||
          ev.spec.channel === 'tslep' ||
          ev.spec.channel === 'external'
        ) {
          spawnBurst(idx, color, 0.76 + (idx % 3) * 0.11, 1.42, 0);
        }
      } else if (ev.spec.from === targetNodeId || ev.spec.to === targetNodeId) {
        spawnBurst(idx, color, 0.84, 1.55, 0);
        spawnBurst(idx, color, 0.66, 1.3, 0.2);
      }
    });
  }

  function rebuildNeighborhood() {
    connectedNodeIds.clear();
    if (!selectedNodeId) return;
    connectedNodeIds.add(selectedNodeId);
    for (const ev of edgeVisuals) {
      if (ev.spec.from === selectedNodeId) connectedNodeIds.add(ev.spec.to);
      if (ev.spec.to === selectedNodeId) connectedNodeIds.add(ev.spec.from);
    }
  }

  function applyEdgeDimming() {
    for (const ev of edgeVisuals) {
      const touchesSelection =
        selectedNodeId !== null &&
        (ev.spec.from === selectedNodeId || ev.spec.to === selectedNodeId);
      const dimmed = selectedNodeId !== null && !touchesSelection;
      ev.material.uniforms.uDim.value = dimmed ? 1.0 : 0.0;
      ev.material.uniforms.uBoosted.value = touchesSelection ? 1.0 : ev.boosted ? 1.0 : 0.0;
      if (isolateSelected && selectedNodeId !== null) {
        ev.mesh.visible = ev.active && touchesSelection;
      } else {
        ev.mesh.visible = ev.active;
      }
    }
  }

  function applyFilterVisibility() {
    rebuildNeighborhood();
    nodeVisuals.forEach((nv) => {
      const filterOk = nodeMatchesFilter(nv.spec, currentFilter);
      if (isolateSelected && selectedNodeId !== null) {
        nv.group.visible = filterOk && connectedNodeIds.has(nv.spec.id);
      } else {
        nv.group.visible = filterOk;
      }
    });
    edgeVisuals.forEach((ev) => {
      const fromVis = nodeVisuals.get(ev.spec.from)?.group.visible ?? false;
      const toVis = nodeVisuals.get(ev.spec.to)?.group.visible ?? false;
      ev.active = fromVis && toVis;
    });
    applyEdgeDimming();
  }

  function updateLiveState(inputs: TopologyLiveInputs) {
    const { kernel, activeRun, running, trki, haal } = inputs;
    const nodeByFed = new Map(kernel.nodos.map((n) => [n.id, n]));
    const stepMap = new Map(activeRun?.traza.map((t) => [t.etapa, t.estado]) ?? []);
    const ssacStates = trki?.ssac?.states ?? {};
    const runtimeById = new Map((haal?.runtimes ?? []).map((r) => [r.id, r]));

    if (lastLedgerCount !== -1 && kernel.ledger.length > lastLedgerCount) {
      fireBurst(undefined, 'causal');
    }
    lastLedgerCount = kernel.ledger.length;

    if (activeRun && activeRun.id !== lastRunId) {
      lastRunId = activeRun.id;
      fireBurst(undefined, activeRun.resultado === 'bloqueada' ? 'fault' : 'causal');
    }

    nodeVisuals.forEach((nv) => {
      if (nv.spec.kind === 'federation' && nv.spec.federationId) {
        const fn = nodeByFed.get(nv.spec.federationId);
        const col = circuitHex(fn?.estado);
        nv.emissiveMats.forEach((m) => {
          m.color.setHex(col);
          m.emissive.setHex(col);
          m.emissiveIntensity = fn?.estado === 'abierto' ? 0.85 : fn?.estado === 'semiabierto' ? 0.56 : 0.28;
        });
        if (nv.poolMat) nv.poolMat.uniforms.uColor.value.setHex(col);
      } else if (nv.spec.kind === 'runtime') {
        const st = ssacStates[nv.spec.id];
        const rt = runtimeById.get(nv.spec.id);
        const col = ssacHex(st, nv.spec.accentHex);
        nv.emissiveMats.forEach((m) => {
          m.color.setHex(col);
          m.emissive.setHex(col);
          m.emissiveIntensity =
            st === 'QUARANTINED' ? 0.82 : st === 'ISLAND' ? 0.58 : (rt?.activeSlots ?? 0) > 0 ? 0.5 : 0.22;
        });
      } else if (nv.spec.kind === 'causal' && nv.spec.stageKey) {
        const st = stepMap.get(nv.spec.stageKey);
        const col =
          st === 'bloqueado' || st === 'error'
            ? 0xff5a66
            : st === 'ok'
            ? 0x35e6cf
            : running
            ? 0xe8c772
            : nv.spec.accentHex;
        nv.emissiveMats.forEach((m) => {
          m.color.setHex(col);
          m.emissive.setHex(col);
          m.emissiveIntensity = st === 'bloqueado' || st === 'error' ? 0.84 : running ? 0.6 : st ? 0.44 : 0.24;
        });
      } else if (nv.spec.kind === 'core') {
        const isEmergency = haal && haal.emergencyPlan !== 'NORMAL';
        const col = isEmergency ? 0xe59c3c : 0x35c9b6;
        nv.emissiveMats.forEach((m) => {
          m.color.setHex(col);
          m.emissive.setHex(col);
          m.emissiveIntensity = isEmergency ? 0.62 : 0.34;
        });
        if (nv.poolMat) nv.poolMat.uniforms.uColor.value.setHex(isEmergency ? 0xe55a66 : 0xc9a050);
      }
    });

    edgeVisuals.forEach((ev) => {
      let blocked = false;
      let boosted = false;
      let col = ev.spec.colorHex;

      if (ev.spec.federationId) {
        const fn = nodeByFed.get(ev.spec.federationId);
        if (fn?.estado === 'abierto') {
          blocked = true;
          col = 0xff3b4a;
        } else if (fn?.estado === 'semiabierto') {
          col = 0xffb340;
        }
      }

      const toSsac = ssacStates[ev.spec.to];
      const fromSsac = ssacStates[ev.spec.from];
      if (toSsac === 'QUARANTINED' || fromSsac === 'QUARANTINED') {
        blocked = true;
        col = 0xff3b4a;
      }

      if (ev.spec.stagePair) {
        const [a, b] = ev.spec.stagePair;
        const sa = stepMap.get(a);
        const sb = stepMap.get(b);
        if (sb === 'bloqueado' || sb === 'error') {
          blocked = true;
          col = 0xff3b4a;
        } else if (running || (sa === 'ok' && sb === 'ok')) {
          boosted = true;
          col = running ? 0xffe08a : 0x35e6cf;
        }
      }

      ev.blocked = blocked;
      ev.boosted = boosted;
      ev.material.uniforms.uColor.value.setHex(col);
      ev.material.uniforms.uBlocked.value = blocked ? 1.0 : 0.0;
    });
    applyEdgeDimming();
  }

  function updatePointerFromEvent(e: PointerEvent) {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function pickNode(e: PointerEvent): TopologyNodeSpec | null {
    updatePointerFromEvent(e);
    raycaster.setFromCamera(pointer, camera);
    const visibleHits = hitMeshes.filter((h) => h.parent?.visible);
    const hits = raycaster.intersectObjects(visibleHits, false);
    if (!hits.length) return null;
    const nodeId = hits[0].object.userData.nodeId as string | undefined;
    return nodeId ? nodeVisuals.get(nodeId)?.spec ?? null : null;
  }

  function onPointerMove(e: PointerEvent) {
    const now = performance.now();
    if (now - lastRaycastMs < 50) return;
    lastRaycastMs = now;
    const hit = pickNode(e);
    const nextHover = hit?.id ?? null;
    if (nextHover !== hoveredNodeId) {
      hoveredNodeId = nextHover;
      renderer.domElement.style.cursor = hit ? 'pointer' : 'grab';
      onHoverNode?.(hit);
    }
  }

  function onPointerDown(e: PointerEvent) {
    pointerDownX = e.clientX;
    pointerDownY = e.clientY;
  }

  function onPointerUp(e: PointerEvent) {
    const dx = e.clientX - pointerDownX;
    const dy = e.clientY - pointerDownY;
    if (dx * dx + dy * dy > 36) return;
    const hit = pickNode(e);
    selectedNodeId = hit?.id ?? null;
    applyFilterVisibility();
    onSelectNode(hit);
    if (hit) fireBurst(hit.id, 'normal');
  }

  function onContextLostEvt(e: Event) {
    e.preventDefault();
    onContextLost?.();
  }

  renderer.domElement.addEventListener('pointermove', onPointerMove);
  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('webglcontextlost', onContextLostEvt);

  const resizeObserver = new ResizeObserver(() => {
    if (disposed) return;
    const w = Math.max(container.clientWidth, 320);
    const h = Math.max(container.clientHeight, 320);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resizeObserver.observe(container);

  if (!isSoftwareGl) renderer.compile(scene, camera);

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    } else {
      frameId = window.setTimeout(cb, 80);
    }
  }

  function placePacket(index: number, curve: THREE.CatmullRomCurve3, t: number, colorHex: number, scale: number) {
    const clampedT = THREE.MathUtils.clamp(t, 0, 0.998);
    curve.getPointAt(clampedT, _p0);
    curve.getTangentAt(clampedT, _tangent);
    _quat.setFromUnitVectors(_up, _tangent);
    _scale.set(scale, scale, scale);
    _mat4.compose(_p0, _quat, _scale);
    headMesh.setMatrixAt(index, _mat4);
    tailMesh.setMatrixAt(index, _mat4);
    _color.setHex(0xfff7e6);
    headMesh.setColorAt(index, _color);
    _color.setHex(colorHex);
    tailMesh.setColorAt(index, _color);
  }

  function hidePacket(index: number) {
    _mat4.makeScale(0, 0, 0);
    headMesh.setMatrixAt(index, _mat4);
    tailMesh.setMatrixAt(index, _mat4);
  }

  function pushLabels() {
    if (!showLabels) {
      onLabelsUpdate([]);
      return;
    }
    const w = container.clientWidth;
    const h = container.clientHeight;
    const out: ProjectedLabel[] = [];
    nodeVisuals.forEach((nv) => {
      if (!nv.group.visible) return;
      // Keep label layer uncluttered and neighbor-aware when a node is selected
      const isDirectNeighbor = selectedNodeId !== null && connectedNodeIds.has(nv.spec.id);
      if (nv.spec.kind === 'subsystem' && currentFilter !== 'subsystems' && !isDirectNeighbor) return;
      if (
        nv.spec.kind === 'hcu' &&
        currentFilter !== 'hcu' &&
        selectedNodeId !== nv.spec.id &&
        hoveredNodeId !== nv.spec.id &&
        !isDirectNeighbor
      ) {
        return;
      }
      if (
        nv.spec.kind === 'runtime' &&
        currentFilter !== 'runtimes' &&
        selectedNodeId !== nv.spec.id &&
        hoveredNodeId !== nv.spec.id &&
        !isDirectNeighbor
      ) {
        return;
      }
      _p1.copy(nv.group.position);
      _p1.y +=
        nv.spec.kind === 'core'
          ? 2.85
          : nv.spec.kind === 'federation'
          ? 2.15
          : nv.spec.kind === 'user' || nv.spec.kind === 'openscience' || nv.spec.kind === 'outcome'
          ? 1.95
          : nv.spec.kind === 'intake'
          ? 1.75
          : nv.spec.kind === 'causal'
          ? 1.38
          : 1.05;
      _proj.copy(_p1).project(camera);
      const visible =
        _proj.z >= -1 &&
        _proj.z <= 1 &&
        _proj.x >= -0.96 &&
        _proj.x <= 0.96 &&
        _proj.y >= -0.92 &&
        _proj.y <= 0.92;
      const sx = (_proj.x * 0.5 + 0.5) * w;
      const sy = (-_proj.y * 0.5 + 0.5) * h;
      const dimmed =
        selectedNodeId !== null &&
        !isDirectNeighbor;
      out.push({
        id: nv.spec.id,
        label: nv.spec.shortLabel,
        sub:
          nv.spec.kind === 'federation' ||
          nv.spec.kind === 'causal' ||
          nv.spec.kind === 'user' ||
          nv.spec.kind === 'intake' ||
          nv.spec.kind === 'openscience' ||
          nv.spec.kind === 'outcome'
            ? nv.spec.subLabel
            : '',
        kind: nv.spec.kind,
        x: sx,
        y: sy,
        visible,
        color: `#${nv.spec.accentHex.toString(16).padStart(6, '0')}`,
        dimmed,
      });
    });
    onLabelsUpdate(out);
  }

  function tick() {
    if (disposed) return;
    const now = performance.now();
    const dt = Math.min((now - lastTime) / 1000, 0.08);
    lastTime = now;
    if (playing) elapsed += dt * speedMultiplier;

    if (transitioningCamera) {
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _camTargetPos.x, 4.2, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _camTargetPos.y, 4.2, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _camTargetPos.z, 4.2, dt);
      controls.target.x = THREE.MathUtils.damp(controls.target.x, _camTargetLook.x, 4.2, dt);
      controls.target.y = THREE.MathUtils.damp(controls.target.y, _camTargetLook.y, 4.2, dt);
      controls.target.z = THREE.MathUtils.damp(controls.target.z, _camTargetLook.z, 4.2, dt);
      if (
        camera.position.distanceToSquared(_camTargetPos) < 0.02 &&
        controls.target.distanceToSquared(_camTargetLook) < 0.02
      ) {
        transitioningCamera = false;
      }
    }

    controls.update();

    // Animate custom GLSL shaders
    fresnelCoreMat.uniforms.uTime.value = elapsed;
    for (const ev of edgeVisuals) {
      if (ev.active) ev.material.uniforms.uTime.value = elapsed;
    }

    for (const part of coreSpinParts) {
      part.obj.rotation[part.axis] += dt * part.rate * (playing ? speedMultiplier : 0.12);
    }

    nodeVisuals.forEach((nv, id) => {
      if (!nv.group.visible) return;
      const isActive = id === selectedNodeId || id === hoveredNodeId;
      const targetScale = isActive ? 1.15 : 1.0;
      nv.baseScale = THREE.MathUtils.damp(nv.baseScale, targetScale, 8, dt);
      nv.group.scale.setScalar(nv.baseScale);
      if (nv.spinPart) nv.spinPart.rotation.y += dt * (isActive ? 1.5 : 0.52);
      if (nv.spinPart2) nv.spinPart2.rotation.z -= dt * (isActive ? 1.2 : 0.36);
      if (nv.spec.kind === 'causal' || nv.spec.kind === 'external') {
        nv.group.position.y = nv.baseY + Math.sin(elapsed * 1.1 + nv.spec.position[0] * 0.3) * 0.1;
      }
    });

    // Update continuous photon packets
    let activePackets = 0;
    for (let i = 0; i < packetSlots.length; i++) {
      const slot = packetSlots[i];
      const ev = edgeVisuals[slot.edgeIdx];
      if (!ev || !ev.active || !ev.mesh.visible || ev.blocked) {
        hidePacket(i);
        continue;
      }
      if (
        selectedNodeId !== null &&
        ev.spec.from !== selectedNodeId &&
        ev.spec.to !== selectedNodeId
      ) {
        hidePacket(i);
        continue;
      }
      if (playing) {
        const boost = ev.boosted ? 1.75 : 1.0;
        const hcuScale = ev.spec.channel === 'hcu' ? hcuScenarioFactor : 1.0;
        slot.t = (slot.t + dt * slot.speed * speedMultiplier * boost * hcuScale) % 1;
      }
      const pColor = ev.boosted ? 0xffe08a : slot.colorHex;
      const packetScale = ev.boosted
        ? slot.scale * 1.28
        : ev.spec.channel === 'hcu'
        ? slot.scale * (0.8 + 0.25 * hcuScenarioFactor)
        : slot.scale;
      placePacket(i, ev.curve, slot.t, pColor, packetScale);
      activePackets++;
    }

    // Update dynamic burst packets
    const baseOffset = packetSlots.length;
    for (let i = 0; i < BURST_POOL_SIZE; i++) {
      const b = burstPool[i];
      const instIdx = baseOffset + i;
      if (!b.active) {
        hidePacket(instIdx);
        continue;
      }
      const ev = edgeVisuals[b.edgeIdx];
      if (!ev || !ev.active) {
        b.active = false;
        hidePacket(instIdx);
        continue;
      }
      if (playing) b.t += dt * b.speed * speedMultiplier;
      if (b.t >= 1) {
        b.active = false;
        hidePacket(instIdx);
        continue;
      }
      placePacket(instIdx, ev.curve, b.t, b.colorHex, b.scale);
      activePackets++;
    }

    headMesh.instanceMatrix.needsUpdate = true;
    tailMesh.instanceMatrix.needsUpdate = true;
    if (headMesh.instanceColor) headMesh.instanceColor.needsUpdate = true;
    if (tailMesh.instanceColor) tailMesh.instanceColor.needsUpdate = true;

    renderer.render(scene, camera);

    if (now - lastLabelPush > (isSoftwareGl ? 150 : 48)) {
      lastLabelPush = now;
      pushLabels();
    }

    if (onStats && now - lastStatsPush > 600) {
      lastStatsPush = now;
      const activeEdges = edgeVisuals.filter((e) => e.active && !e.blocked).length;
      const blockedEdges = edgeVisuals.filter((e) => e.active && e.blocked).length;
      onStats({ activePackets, activeEdges, blockedEdges, isSoftwareGl });
    }

    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }

  tick();

  return {
    updateLiveState,
    setFilter(filter) {
      currentFilter = filter;
      applyFilterVisibility();
      pushLabels();
    },
    setCameraPreset(presetId) {
      const p = CAMERA_PRESETS.find((x) => x.id === presetId) ?? CAMERA_PRESETS[0];
      _camTargetPos.set(...p.position);
      _camTargetLook.set(...p.target);
      transitioningCamera = true;
    },
    resetCamera() {
      const p = CAMERA_PRESETS[0];
      _camTargetPos.set(...p.position);
      _camTargetLook.set(...p.target);
      transitioningCamera = true;
    },
    focusNode(id) {
      const nv = nodeVisuals.get(id);
      if (!nv) return;
      const dist =
        nv.spec.kind === 'core'
          ? 12.5
          : nv.spec.kind === 'federation' || nv.spec.kind === 'external'
          ? 9.2
          : nv.spec.kind === 'causal'
          ? 8.5
          : 6.8;
      _camTargetLook.set(nv.group.position.x, nv.group.position.y + 0.35, nv.group.position.z);
      const dir = new THREE.Vector3().subVectors(camera.position, controls.target);
      if (dir.lengthSq() < 0.01) dir.set(0.7, 0.5, 1);
      dir.normalize();
      _camTargetPos.copy(_camTargetLook).addScaledVector(dir, dist);
      _camTargetPos.y = Math.max(_camTargetPos.y, nv.group.position.y + 2.2);
      transitioningCamera = true;
    },
    setIsolateMode(isolate) {
      isolateSelected = isolate;
      applyFilterVisibility();
      pushLabels();
    },
    setPlaying(p) {
      playing = p;
    },
    setSpeed(s) {
      speedMultiplier = s;
    },
    setShowLabels(show) {
      showLabels = show;
      pushLabels();
    },
    setSelectedId(id) {
      selectedNodeId = id;
      applyFilterVisibility();
      pushLabels();
    },
    setHcuScenarioFactor(factor) {
      hcuScenarioFactor = factor;
      edgeVisuals.forEach((ev) => {
        if (ev.spec.channel === 'hcu') {
          ev.material.uniforms.uBoosted.value = factor > 1.02 ? 1.0 : 0.0;
        }
      });
      nodeVisuals.forEach((nv) => {
        if (nv.spec.kind === 'hcu') {
          nv.emissiveMats.forEach((m) => {
            m.emissiveIntensity = 0.22 + factor * 0.24;
          });
        }
      });
    },
    fireBurst,
    getNodes: () => graph.nodes,
    getEdges: () => graph.edges,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLostEvt);
      controls.dispose();
      geometriesToDispose.forEach((g) => g.dispose());
      materialsToDispose.forEach((m) => m.dispose());
      texturesToDispose.forEach((t) => t.dispose());
      renderer.dispose();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
