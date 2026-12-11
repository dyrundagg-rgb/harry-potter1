import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { TriwizardAudio } from './audio';
import {
  createBroomRider,
  createDragon,
  createTriwizardArena,
  type ArenaBuildResult,
  type BroomRiderRig,
  type DragonRig,
} from './models';
import { createProceduralTextures, type ProceduralTextureSet } from './textures';
import type { EggStatus, GamePhase, HudSnapshot, InputState } from './types';

// Pre-allocated math helpers (zero GC inside tick)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _v4 = new THREE.Vector3();
const _dummy = new THREE.Object3D();

interface FireProjectile {
  active: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  scoredNearMiss: boolean;
}

interface LavaZone {
  active: boolean;
  pos: THREE.Vector3;
  radius: number;
  life: number;
  maxLife: number;
  mesh: THREE.Mesh;
  ringMesh: THREE.Mesh;
}

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  r: number;
  g: number;
  b: number;
}

const MAX_ADDITIVE_PARTICLES = 780;
const MAX_SMOKE_PARTICLES = 420;
const ARENA_RADIUS = 110;
const MAX_CONSECUTIVE_FAILS = 3;
const STORAGE_BEST_TIME = 'triwizard_best_time_v1';
const STORAGE_BEST_SCORE = 'triwizard_best_score_v1';
const STORAGE_CONSEC_FAILS = 'triwizard_consec_fails_v1';

export class TriwizardEngine {
  private container: HTMLElement;
  private onHudUpdate: (snapshot: HudSnapshot) => void;
  private onContextLostChange?: (lost: boolean) => void;

  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private textures: ProceduralTextureSet;
  public audio: TriwizardAudio;

  private arena: ArenaBuildResult;
  private broom: BroomRiderRig;
  private dragon: DragonRig;
  private hemiLight: THREE.HemisphereLight;
  private stadiumKeyLight: THREE.DirectionalLight;
  private stadiumRimLight: THREE.DirectionalLight;
  private stadiumFog = new THREE.FogExp2(0x2b313a, 0.0024);
  private stadiumBg = new THREE.Color(0x252b34);

  // Particle systems
  private addParticles: ParticleSlot[] = [];
  private addGeo: THREE.BufferGeometry;
  private addPoints: THREE.Points;
  private addCursor = 0;

  private smokeParticles: ParticleSlot[] = [];
  private smokeGeo: THREE.BufferGeometry;
  private smokePoints: THREE.Points;
  private smokeCursor = 0;

  // Rain system
  private rainGeo: THREE.BufferGeometry;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;

  // Projectiles & hazard pools
  private fireballs: FireProjectile[] = [];
  private lavaZones: LavaZone[] = [];

  // Input state
  public input: InputState = {
    forward: false,
    backward: false,
    left: false,
    right: false,
    up: false,
    down: false,
    boost: false,
    interact: false,
    joyX: 0,
    joyY: 0,
  };

  // Game State
  private phase: GamePhase = 'playing';
  private audioUnlocked = false;
  private health = 100;
  private maxHealth = 100;
  private stamina = 100;
  private eggStatus: EggStatus = 'unfound';
  private elapsedTime = 0;
  private score = 0;
  private dodges = 0;
  private damageFlash = 0;
  private celebrationTimer = 0;
  private celebrationFade = 0;
  private consecutiveFailures = 0;
  private invulnTimer = 0;
  private bannerMessage: string | null = null;
  private bannerTimer = 0;
  private guardWarnCooldown = 0;
  private shrineOpenNotified = false;
  private defeatReason = '';
  private crowdExcitement = 0.35;
  private bestTime: number | null = null;
  private bestScore = 0;

  // Player Physics
  private playerPos = new THREE.Vector3(0, 9.5, 68);
  private playerVel = new THREE.Vector3();
  private playerYaw = 0;
  private playerPitch = 0;
  private playerRoll = 0;
  private currentSpeed = 0;
  private camPos = new THREE.Vector3(0, 12.6, 78);
  private camLookAt = new THREE.Vector3(0, 12, 35);
  private camRoll = 0;

  // Fierce Dragon AI
  private dragonPos = new THREE.Vector3(0, 26, -54);
  private dragonVel = new THREE.Vector3(14, 0, 4);
  private dragonYaw = 0;
  private dragonPitch = 0;
  private dragonRoll = 0;
  private wingPhase = 0;
  private lastWingDown = false;
  private attackCooldown = 1.8;
  private fireChargeTimer = 0;
  private fireBurstRemaining = 0;
  private fireBurstInterval = 0;
  private lavaBombCooldown = 3.5;
  private flankSign = 1;
  private flankSwitchTimer = 4.2;

  // Loop management
  private clock = new THREE.Clock();
  private frameId = 0;
  private disposed = false;
  private hudEmitAccum = 0;
  private menuTimer = 0;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    onContextLostChange?: (lost: boolean) => void,
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onContextLostChange = onContextLostChange;
    this.audio = new TriwizardAudio();

    try {
      const bt = localStorage.getItem(STORAGE_BEST_TIME);
      if (bt) this.bestTime = parseFloat(bt);
      const bs = localStorage.getItem(STORAGE_BEST_SCORE);
      if (bs) this.bestScore = parseInt(bs, 10) || 0;
      const cf = localStorage.getItem(STORAGE_CONSEC_FAILS);
      if (cf) {
        this.consecutiveFailures = Math.min(MAX_CONSECUTIVE_FAILS, Math.max(0, parseInt(cf, 10) || 0));
      }
      if (this.consecutiveFailures >= MAX_CONSECUTIVE_FAILS) {
        this.phase = 'locked';
      }
    } catch {
      // ignore storage unavailability
    }

    // 1. Software WebGL detection
    this.isSoftwareGl = (() => {
      const probe = document.createElement('canvas').getContext('webgl2');
      if (!probe) return true;
      const ext = probe.getExtension('WEBGL_debug_renderer_info');
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
      const gpu = String(probe.getParameter(param));
      probe.getExtension('WEBGL_lose_context')?.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    })();

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;

    // 2. Renderer setup
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.setSize(width, height);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.addEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.addEventListener('webglcontextrestored', this.handleContextRestored);

    // 3. Scene, Camera & Atmospheric Scottish Highland Mist
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x252b34);
    this.scene.fog = new THREE.FogExp2(0x2b313a, 0.0024);

    this.camera = new THREE.PerspectiveCamera(62, width / height, 0.3, 750);

    // 4. Post-Processing Bloom on GPU (skipped cleanly on software WebGL)
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(width, height),
        0.44, // crisp realistic bloom strength
        0.4,  // tight halo radius
        0.8,  // threshold so only fires, egg & sunlight highlights bloom
      );
      this.composer.addPass(this.bloomPass);
      this.composer.addPass(new OutputPass());
    }

    // 5. Three-Point Cinematic Storm-Break Sunlight + Cool Sky Fill + Rim
    this.hemiLight = new THREE.HemisphereLight(0x8fa3bf, 0x241d19, 0.92);
    this.scene.add(this.hemiLight);

    this.stadiumKeyLight = new THREE.DirectionalLight(0xffd79e, 2.85);
    this.stadiumKeyLight.position.set(92, 124, -68);
    this.stadiumKeyLight.castShadow = !this.isSoftwareGl;
    this.stadiumKeyLight.shadow.mapSize.width = 2048;
    this.stadiumKeyLight.shadow.mapSize.height = 2048;
    this.stadiumKeyLight.shadow.camera.near = 10;
    this.stadiumKeyLight.shadow.camera.far = 350;
    const sd = 128;
    this.stadiumKeyLight.shadow.camera.left = -sd;
    this.stadiumKeyLight.shadow.camera.right = sd;
    this.stadiumKeyLight.shadow.camera.top = sd;
    this.stadiumKeyLight.shadow.camera.bottom = -sd;
    this.stadiumKeyLight.shadow.bias = -0.0005;
    this.stadiumKeyLight.shadow.normalBias = 0.02;
    this.scene.add(this.stadiumKeyLight);

    this.stadiumRimLight = new THREE.DirectionalLight(0x7aa0d4, 0.9);
    this.stadiumRimLight.position.set(-95, 55, 85);
    this.scene.add(this.stadiumRimLight);

    // 6. Photorealistic Textures, Natural Equirectangular Dusk IBL & Sculpted Models
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    const pmremGenerator = new THREE.PMREMGenerator(this.renderer);
    pmremGenerator.compileEquirectangularShader();
    this.scene.environment = pmremGenerator.fromEquirectangular(this.textures.stormEnvEquirect).texture;
    pmremGenerator.dispose();

    this.arena = createTriwizardArena(this.textures);
    this.scene.add(this.arena.group);

    this.broom = createBroomRider(this.textures);
    this.scene.add(this.broom.group);

    this.dragon = createDragon(this.textures);
    this.scene.add(this.dragon.group);

    // 7. Pooled Particle Systems
    const initParticles = (
      count: number,
      size: number,
      tex: THREE.CanvasTexture,
      blending: THREE.Blending,
    ) => {
      const slots: ParticleSlot[] = [];
      for (let i = 0; i < count; i++) {
        slots.push({ active: false, x: 0, y: -999, z: 0, vx: 0, vy: 0, vz: 0, life: 0, maxLife: 1, r: 1, g: 1, b: 1 });
      }
      const geo = new THREE.BufferGeometry();
      const posArr = new Float32Array(count * 3);
      const colArr = new Float32Array(count * 3);
      posArr.fill(-999);
      geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      geo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));

      const mat = new THREE.PointsMaterial({
        size,
        map: tex,
        vertexColors: true,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        blending,
        sizeAttenuation: true,
      });
      const pts = new THREE.Points(geo, mat);
      pts.frustumCulled = false;
      this.scene.add(pts);
      return { slots, geo, pts };
    };

    const addSys = initParticles(MAX_ADDITIVE_PARTICLES, 4.0, this.textures.fireParticle, THREE.AdditiveBlending);
    this.addParticles = addSys.slots;
    this.addGeo = addSys.geo;
    this.addPoints = addSys.pts;

    const smokeSys = initParticles(MAX_SMOKE_PARTICLES, 6.8, this.textures.smokeParticle, THREE.NormalBlending);
    this.smokeParticles = smokeSys.slots;
    this.smokeGeo = smokeSys.geo;
    this.smokePoints = smokeSys.pts;

    // 7b. Real-Time Highland Storm Rain Streaks (around active camera)
    const RAIN_COUNT = 550;
    this.rainPositions = new Float32Array(RAIN_COUNT * 6);
    for (let i = 0; i < RAIN_COUNT; i++) {
      const rx = (Math.random() - 0.5) * 110;
      const ry = Math.random() * 55;
      const rz = (Math.random() - 0.5) * 110;
      const idx = i * 6;
      this.rainPositions[idx] = rx;
      this.rainPositions[idx + 1] = ry;
      this.rainPositions[idx + 2] = rz;
      this.rainPositions[idx + 3] = rx + 0.14;
      this.rainPositions[idx + 4] = ry - 1.55;
      this.rainPositions[idx + 5] = rz + 0.08;
    }
    this.rainGeo = new THREE.BufferGeometry();
    this.rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xc2d5e8,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(this.rainGeo, rainMat);
    this.rainLines.frustumCulled = false;
    this.scene.add(this.rainLines);

    // 8. Volumetric-Looking Fireball & Lava Zone Pools
    const fbGeo = new THREE.SphereGeometry(0.95, 10, 10);
    const fbMat = new THREE.MeshBasicMaterial({ color: 0xffd27d });
    const fbHaloMat = new THREE.SpriteMaterial({
      map: this.textures.fireParticle,
      color: 0xff7b1c,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    for (let i = 0; i < 36; i++) {
      const mesh = new THREE.Mesh(fbGeo, fbMat);
      const halo = new THREE.Sprite(fbHaloMat);
      halo.scale.set(5.2, 5.2, 1);
      mesh.add(halo);
      mesh.visible = false;
      this.scene.add(mesh);
      this.fireballs.push({
        active: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        life: 0,
        maxLife: 3,
        mesh,
        scoredNearMiss: false,
      });
    }

    const lzGeo = new THREE.CircleGeometry(1, 24);
    const lzMat = new THREE.MeshBasicMaterial({
      color: 0xff4500,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lzRingGeo = new THREE.RingGeometry(0.88, 1.0, 24);
    const lzRingMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      transparent: true,
      opacity: 0.8,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    for (let i = 0; i < 12; i++) {
      const mesh = new THREE.Mesh(lzGeo, lzMat.clone());
      mesh.rotation.x = -Math.PI / 2;
      mesh.visible = false;
      const ringMesh = new THREE.Mesh(lzRingGeo, lzRingMat.clone());
      ringMesh.rotation.x = -Math.PI / 2;
      ringMesh.visible = false;
      this.scene.add(mesh, ringMesh);
      this.lavaZones.push({
        active: false,
        pos: new THREE.Vector3(),
        radius: 9.8,
        life: 0,
        maxLife: 9,
        mesh,
        ringMesh,
      });
    }

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.resetWorldState();
    this.setSceneMode('stadium');
    if (this.phase === 'playing') {
      this.showBanner('Ви виходите з роздягальні чемпіонів! Знайдіть золоте яйце на арені та обманіть дракона!', 4.6);
    }
    window.addEventListener('resize', this.handleResize);
    this.emitHud();
    this.clock.start();
    this.tick();
  }

  public unlockAudio(): void {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;
    this.audio.init();
    if (this.phase === 'playing') {
      this.audio.setPlayingState(true, true);
    }
  }

  private setSceneMode(_mode: 'intro' | 'stadium'): void {
    this.arena.group.visible = true;
    this.broom.group.visible = true;
    this.dragon.group.visible = true;
    this.rainLines.visible = true;
    this.stadiumKeyLight.visible = true;
    this.stadiumRimLight.visible = true;
    this.hemiLight.intensity = 0.92;
    this.scene.background = this.stadiumBg;
    this.scene.fog = this.stadiumFog;
    this.camera.fov = 62;
    this.camera.near = 0.3;
    this.camera.updateProjectionMatrix();
  }

  private handleContextLost = (e: Event) => {
    e.preventDefault();
    this.onContextLostChange?.(true);
  };

  private handleContextRestored = () => {
    this.onContextLostChange?.(false);
  };

  public handleResize = (): void => {
    if (this.disposed) return;
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    if (this.composer) {
      this.composer.setSize(w, h);
    }
    if (this.bloomPass) {
      this.bloomPass.resolution.set(w, h);
    }
  };

  public startGame(): void {
    if (this.consecutiveFailures >= MAX_CONSECUTIVE_FAILS) {
      this.phase = 'locked';
      this.emitHud();
      return;
    }
    this.audioUnlocked = true;
    this.audio.init();
    this.resetWorldState();
    this.setSceneMode('stadium');
    this.phase = 'playing';
    this.audio.setPlayingState(true, true); // intense battle music immediately!
    this.showBanner('Ви виходите з роздягальні чемпіонів! Знайдіть золоте яйце на арені та обманіть дракона!', 4.6);
    this.audio.playDragonRoar(true);
    this.audio.playCrowdReaction('cheer');
    this.emitHud();
  }

  public togglePause(): void {
    if (this.phase === 'playing') {
      this.phase = 'paused';
      this.audio.setPlayingState(false, true);
      this.emitHud();
    } else if (this.phase === 'paused') {
      this.phase = 'playing';
      this.clock.getDelta();
      this.audio.setPlayingState(true, true);
      this.emitHud();
    }
  }

  public triggerInteract(): void {
    if (this.phase !== 'playing') return;
    if (this.eggStatus === 'unfound') {
      const dist = this.playerPos.distanceTo(this.arena.eggPos);
      const dragonToEgg = this.dragonPos.distanceTo(this.arena.eggPos);
      if (dist <= 11.5) {
        if (dragonToEgg >= 12.0) {
          this.collectEgg();
        } else {
          this.showBanner('Дракон поруч із вівтарем! Відманіть його трохи убік!', 2.6);
        }
      }
    }
  }

  private resetWorldState(): void {
    this.health = 100;
    this.stamina = 100;
    this.eggStatus = 'unfound';
    this.elapsedTime = 0;
    this.score = 0;
    this.dodges = 0;
    this.damageFlash = 0;
    this.celebrationTimer = 0;
    this.celebrationFade = 0;
    this.invulnTimer = 0;
    this.defeatReason = '';
    this.bannerMessage = null;
    this.bannerTimer = 0;
    this.guardWarnCooldown = 0;
    this.shrineOpenNotified = false;
    this.crowdExcitement = 0.35;

    // Hero emerges independently out of the South Champions' Dressing Tent onto the massive stadium
    // and searches across the rocky arena to locate the hidden Golden Egg Shrine!
    this.playerPos.set(0, 4.4, 102.5);
    this.playerVel.set(0, 0, -4);
    this.playerYaw = 0;
    this.playerPitch = 0;
    this.playerRoll = 0;
    this.currentSpeed = 4;
    this.camPos.set(0, 6.2, 110.0);
    this.camLookAt.set(0, 11.0, 20);

    this.broom.group.position.copy(this.playerPos);
    this.broom.group.rotation.set(0, 0, 0);
    this.broom.carriedEgg.visible = false;

    this.arena.eggMesh.visible = true;
    this.arena.eggHalo.visible = true;
    this.arena.eggBeacon.visible = false;
    this.arena.eggLight.intensity = 54;

    // Dragon patrols high above the far northern rock crags & shrine rather than camping spawn
    this.dragonPos.set(-8, 25.0, -68);
    this.dragonVel.set(10, 0, 4);
    this.dragonYaw = Math.PI + 0.25;
    this.dragonPitch = -0.14;
    this.dragonRoll = 0;
    this.attackCooldown = 2.0;
    this.fireChargeTimer = 0;
    this.fireBurstRemaining = 0;
    this.lavaBombCooldown = 4.2;
    this.dragon.throatMat.emissiveIntensity = 1.6;
    this.dragon.mouthLight.intensity = 10;

    for (const fb of this.fireballs) {
      fb.active = false;
      fb.mesh.visible = false;
    }
    for (const lz of this.lavaZones) {
      lz.active = false;
      lz.mesh.visible = false;
      lz.ringMesh.visible = false;
    }
    for (const p of this.addParticles) p.active = false;
    for (const p of this.smokeParticles) p.active = false;
  }

  private collectEgg(): void {
    if (this.eggStatus === 'stolen' || this.phase !== 'playing') return;

    this.eggStatus = 'stolen';
    this.score += 1200;
    this.crowdExcitement = 1.0;
    this.broom.carriedEgg.visible = true;
    this.arena.eggMesh.visible = false;
    this.arena.eggHalo.visible = false;
    this.arena.eggBeacon.visible = false;
    this.arena.eggLight.intensity = 0;

    // Clear active fire hazards immediately so hero celebrates safely
    this.fireChargeTimer = 0;
    this.fireBurstRemaining = 0;
    this.dragon.mouthLight.intensity = 0;
    this.dragon.throatMat.emissiveIntensity = 0.5;
    for (const fb of this.fireballs) {
      fb.active = false;
      fb.mesh.visible = false;
    }
    for (const lz of this.lavaZones) {
      lz.active = false;
      lz.mesh.visible = false;
      lz.ringMesh.visible = false;
    }

    // Celebration golden burst around rider & shrine
    for (let i = 0; i < 85; i++) {
      this.spawnAdditive(
        this.playerPos.x + (Math.random() - 0.5) * 4,
        this.playerPos.y + Math.random() * 2.5,
        this.playerPos.z + (Math.random() - 0.5) * 4,
        (Math.random() - 0.5) * 26,
        Math.random() * 18 + 3,
        (Math.random() - 0.5) * 26,
        1.3,
        1.0,
        0.88,
        0.28,
      );
    }

    this.audio.playEggGrab();
    this.audio.playStadiumCelebration();
    this.audio.setPlayingState(false, false);

    // Enter 4.2-second live stadium celebration before darkening into Victory screen!
    this.phase = 'celebrating';
    this.celebrationTimer = 0;
    this.celebrationFade = 0;
    this.showBanner('ЗОЛОТЕ ЯЙЦЕ ЗДОБУТО! ТРИБУНИ РЕВУТЬ ВІД ЗАХВАТУ!', 4.2);
    this.emitHud();
  }

  private showBanner(msg: string, duration = 3.2): void {
    this.bannerMessage = msg;
    this.bannerTimer = duration;
  }

  private spawnAdditive(
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    maxLife: number,
    r: number,
    g: number,
    b: number,
  ): void {
    const slot = this.addParticles[this.addCursor];
    this.addCursor = (this.addCursor + 1) % MAX_ADDITIVE_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.r = r;
    slot.g = g;
    slot.b = b;
  }

  private spawnSmoke(x: number, y: number, z: number, vx: number, vy: number, vz: number, maxLife: number): void {
    const slot = this.smokeParticles[this.smokeCursor];
    this.smokeCursor = (this.smokeCursor + 1) % MAX_SMOKE_PARTICLES;
    slot.active = true;
    slot.x = x;
    slot.y = y;
    slot.z = z;
    slot.vx = vx;
    slot.vy = vy;
    slot.vz = vz;
    slot.life = maxLife;
    slot.maxLife = maxLife;
    slot.r = 0.22;
    slot.g = 0.2;
    slot.b = 0.21;
  }

  private tick = (): void => {
    if (this.disposed) return;

    const rawDt = this.clock.getDelta();
    const dt = Math.min(rawDt, 0.05);
    const elapsed = this.clock.elapsedTime;

    if (this.phase === 'playing') {
      this.elapsedTime += dt;
      this.updatePlayer(dt, elapsed);
      this.updateDragon(dt, elapsed);
      this.updateProjectilesAndHazards(dt);
      this.updateCameraPlaying(dt, elapsed);
      this.audio.updateWind(Math.min(1, this.currentSpeed / 46), this.input.boost && this.stamina > 2);
    } else if (this.phase === 'celebrating') {
      this.updateCelebrating(dt, elapsed);
    } else if (this.phase === 'menu' || this.phase === 'locked') {
      this.updateMenuShowcase(dt, elapsed);
    }

    this.updateCloakWave(
      elapsed,
      this.phase === 'playing' ? Math.min(1, this.currentSpeed / 44) : this.phase === 'celebrating' ? 0.5 : 0.65,
    );
    this.updateArenaAnimations(dt, elapsed);
    this.updateRain(dt);
    this.updateParticleBuffers(dt);

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) this.bannerMessage = null;
    }
    if (this.guardWarnCooldown > 0) {
      this.guardWarnCooldown = Math.max(0, this.guardWarnCooldown - dt);
    }
    if (this.damageFlash > 0) {
      this.damageFlash = Math.max(0, this.damageFlash - dt * 2.4);
    }
    if (this.invulnTimer > 0) {
      this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    }
    if (this.phase === 'celebrating') {
      this.crowdExcitement = 1.0;
    } else {
      this.crowdExcitement = Math.max(0.28, this.crowdExcitement - dt * 0.12);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.06) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.frameId = window.setTimeout(poll, 5);
      } else {
        if (sync) gl.deleteSync(sync);
        this.frameId = window.setTimeout(cb, 80);
      }
    };
    this.frameId = window.setTimeout(poll, 5);
  }

  private updateCloakWave(elapsed: number, speedRatio: number): void {
    const geo = this.broom.cloakMesh.geometry;
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const base = this.broom.cloakBasePos;
    const flutterAmp = 0.06 + speedRatio * 0.14;
    const flutterSpeed = 7.5 + speedRatio * 10.0;

    for (let i = 0; i < posAttr.count; i++) {
      const bx = base[i * 3];
      const by = base[i * 3 + 1];
      const bz = base[i * 3 + 2];
      // Normalize v along cloak depth (-0.32 .. 1.26)
      const v = THREE.MathUtils.clamp((bz + 0.32) / 1.58, 0, 1);
      const wave =
        Math.sin(elapsed * flutterSpeed - v * 5.2 + bx * 3.1) * flutterAmp * v +
        Math.cos(elapsed * (flutterSpeed * 0.7) - v * 3.5) * flutterAmp * 0.45 * v;
      const lift = speedRatio * 0.28 * v;
      const bankSkew = -this.playerRoll * 0.32 * v;
      posAttr.setXYZ(i, bx + bankSkew, by + wave + lift, bz);
    }
    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  }

  private updatePlayer(dt: number, elapsed: number): void {
    const turnInput = (this.input.left ? 1 : 0) - (this.input.right ? 1 : 0) - this.input.joyX;
    const fwdInput = (this.input.forward ? 1 : 0) - (this.input.backward ? 1 : 0) - this.input.joyY;
    const vertInput = (this.input.up ? 1 : 0) - (this.input.down ? 1 : 0);

    const turnRate = 2.1;
    this.playerYaw += THREE.MathUtils.clamp(turnInput, -1, 1) * turnRate * dt;

    const canBoost = this.input.boost && this.stamina > 2;
    if (canBoost && (Math.abs(fwdInput) > 0.1 || this.currentSpeed > 6)) {
      this.stamina = Math.max(0, this.stamina - 33 * dt);
    } else {
      this.stamina = Math.min(100, this.stamina + 16 * dt);
    }

    const baseCruise = 15;
    const maxForward = canBoost ? 43 : 28;
    const targetForwardSpeed =
      fwdInput > 0.05
        ? THREE.MathUtils.lerp(baseCruise, maxForward, Math.min(1, fwdInput))
        : fwdInput < -0.05
          ? -12 * Math.min(1, -fwdInput)
          : canBoost
            ? 35
            : baseCruise * 0.55;

    const forwardDirX = -Math.sin(this.playerYaw);
    const forwardDirZ = -Math.cos(this.playerYaw);

    this.playerVel.x = THREE.MathUtils.damp(this.playerVel.x, forwardDirX * targetForwardSpeed, 4.8, dt);
    this.playerVel.z = THREE.MathUtils.damp(this.playerVel.z, forwardDirZ * targetForwardSpeed, 4.8, dt);
    this.playerVel.y = THREE.MathUtils.damp(this.playerVel.y, vertInput * 19, 5.4, dt);

    this.playerPos.addScaledVector(this.playerVel, dt);

    if (this.playerPos.y < 2.2) {
      this.playerPos.y = 2.2;
      if (this.playerVel.y < 0) this.playerVel.y = 0;
    } else if (this.playerPos.y > 46) {
      this.playerPos.y = 46;
      if (this.playerVel.y > 0) this.playerVel.y = 0;
    }

    const radialSq = this.playerPos.x * this.playerPos.x + this.playerPos.z * this.playerPos.z;
    if (radialSq > ARENA_RADIUS * ARENA_RADIUS) {
      const radial = Math.sqrt(radialSq);
      const nx = this.playerPos.x / radial;
      const nz = this.playerPos.z / radial;
      this.playerPos.x = nx * ARENA_RADIUS;
      this.playerPos.z = nz * ARENA_RADIUS;
      const dot = this.playerVel.x * nx + this.playerVel.z * nz;
      if (dot > 0) {
        this.playerVel.x -= 1.3 * dot * nx;
        this.playerVel.z -= 1.3 * dot * nz;
      }
    }

    for (const col of this.arena.colliders) {
      if (this.playerPos.y < col.height + 1.2) {
        const dx = this.playerPos.x - col.x;
        const dz = this.playerPos.z - col.z;
        const minR = col.radius + 1.2;
        const dSq = dx * dx + dz * dz;
        if (dSq < minR * minR && dSq > 0.001) {
          const d = Math.sqrt(dSq);
          const nx = dx / d;
          const nz = dz / d;
          this.playerPos.x = col.x + nx * minR;
          this.playerPos.z = col.z + nz * minR;
          const impact = this.playerVel.x * nx + this.playerVel.z * nz;
          if (impact < -18) {
            this.applyDamage(8, 'Зіткнення зі скелею арени!');
          }
          if (impact < 0) {
            this.playerVel.x -= 1.4 * impact * nx;
            this.playerVel.z -= 1.4 * impact * nz;
          }
        }
      }
    }

    this.currentSpeed = this.playerVel.length();

    const targetRoll = THREE.MathUtils.clamp(turnInput, -1, 1) * 0.54;
    const targetPitch = THREE.MathUtils.clamp(this.playerVel.y / 22, -0.45, 0.45);
    this.playerRoll = THREE.MathUtils.damp(this.playerRoll, targetRoll, 7.5, dt);
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, targetPitch, 6.5, dt);

    this.broom.group.position.copy(this.playerPos);
    this.broom.group.position.y += Math.sin(elapsed * 3.8) * 0.14;
    this.broom.group.rotation.order = 'YXZ';
    this.broom.group.rotation.set(this.playerPitch, this.playerYaw, this.playerRoll);

    const boostRingMat = this.broom.boostRing.material as THREE.MeshBasicMaterial;
    boostRingMat.opacity = THREE.MathUtils.damp(boostRingMat.opacity, canBoost ? 0.72 : 0.0, 10, dt);

    if (canBoost || this.currentSpeed > 26) {
      if (Math.random() < (canBoost ? 0.85 : 0.35)) {
        _v1.set(0, 0.08, 1.9).applyEuler(this.broom.group.rotation).add(this.broom.group.position);
        this.spawnAdditive(
          _v1.x + (Math.random() - 0.5) * 0.4,
          _v1.y + (Math.random() - 0.5) * 0.4,
          _v1.z + (Math.random() - 0.5) * 0.4,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          (Math.random() - 0.5) * 2,
          canBoost ? 0.42 : 0.25,
          1.0,
          canBoost ? 0.78 : 0.9,
          canBoost ? 0.22 : 0.65,
        );
      }
    }

    // Reveal distant sky beam only once the player flies close enough to spot the Shrine
    if (this.eggStatus === 'unfound') {
      const eggDist = this.playerPos.distanceTo(this.arena.eggPos);
      this.arena.eggBeacon.visible = eggDist <= 74;
      const dragonToEgg = this.dragonPos.distanceTo(this.arena.eggPos);
      if (dragonToEgg >= 12.0) {
        if (eggDist < 32 && !this.shrineOpenNotified) {
          this.shrineOpenNotified = true;
          this.showBanner('Шлях до яйця відкрито — пірнайте та хапайте його!', 2.2);
        }
        if (eggDist <= 6.8 || (this.input.interact && eggDist <= 11.5)) {
          this.input.interact = false;
          this.collectEgg();
        }
      } else {
        this.shrineOpenNotified = false;
        if (eggDist <= 10.5) {
          if (this.invulnTimer <= 0) {
            this.applyDamage(12, 'Дракон зачепив вас крилами біля вівтаря!');
            _v2.copy(this.playerPos).sub(this.arena.eggPos);
            _v2.y = 0.25;
            if (_v2.lengthSq() < 0.01) _v2.set(0, 0.25, 1);
            _v2.normalize();
            this.playerVel.copy(_v2).multiplyScalar(20);
            this.audio.playDragonRoar(true);
          }
          if (this.guardWarnCooldown <= 0) {
            this.guardWarnCooldown = 2.6;
            this.showBanner('Дракон поруч із яйцем! Відманіть його трохи вбік!', 2.4);
          }
        }
      }
    }
  }

  private updateDragon(dt: number, elapsed: number): void {
    this.flankSwitchTimer -= dt;
    if (this.flankSwitchTimer <= 0) {
      this.flankSwitchTimer = 3.2 + Math.random() * 2.5;
      this.flankSign = Math.random() < 0.5 ? 1 : -1;
    }

    _v1.copy(this.playerPos).sub(this.dragonPos);
    const distToPlayer = _v1.length();
    const playerDistToEgg = this.playerPos.distanceTo(this.arena.eggPos);

    if (playerDistToEgg > 98) {
      // While the hero is scouting the stadium from the dressing tent exit, prowl & circle near the Shrine end
      _v3.set(
        this.arena.eggPos.x + Math.sin(elapsed * 0.55) * 28,
        24 + Math.sin(elapsed * 1.1) * 4,
        this.arena.eggPos.z + 18 + Math.cos(elapsed * 0.55) * 16,
      );
    } else {
      // Intercept between rider and Egg Shrine once rider enters dragon's territory
      const blockAlpha = playerDistToEgg < 72 ? 0.42 : 0.24;
      _v3.copy(this.playerPos).lerp(this.arena.eggPos, blockAlpha);

      _v2.set(-_v1.z, 0, _v1.x);
      if (_v2.lengthSq() > 0.01) _v2.normalize();
      const swoopOffset = distToPlayer > 22 ? 13 * Math.sin(elapsed * 1.05) : 7 * this.flankSign;
      _v3.addScaledVector(_v2, swoopOffset);
      _v3.y = THREE.MathUtils.clamp(this.playerPos.y + 8.5 + Math.sin(elapsed * 1.7) * 3.5, 11, 38);
    }

    _v4.copy(_v3).sub(this.dragonPos);
    const desiredDist = _v4.length();
    if (desiredDist > 0.01) _v4.divideScalar(desiredDist);

    const dragonSpeed = distToPlayer > 36 ? 34 : 26;
    const steerSharpness = 2.6;

    this.dragonVel.x = THREE.MathUtils.damp(this.dragonVel.x, _v4.x * dragonSpeed, steerSharpness, dt);
    this.dragonVel.y = THREE.MathUtils.damp(this.dragonVel.y, _v4.y * dragonSpeed, steerSharpness, dt);
    this.dragonVel.z = THREE.MathUtils.damp(this.dragonVel.z, _v4.z * dragonSpeed, steerSharpness, dt);

    this.dragonPos.addScaledVector(this.dragonVel, dt);
    this.dragonPos.y = THREE.MathUtils.clamp(this.dragonPos.y, 9.5, 48);

    const dRad = Math.hypot(this.dragonPos.x, this.dragonPos.z);
    if (dRad > ARENA_RADIUS - 4) {
      this.dragonPos.x *= (ARENA_RADIUS - 4) / dRad;
      this.dragonPos.z *= (ARENA_RADIUS - 4) / dRad;
    }

    // Face directly toward player during attacks / blocking passes so jaws aim at rider!
    const aimPlayer = distToPlayer < 65;
    const lookDx = aimPlayer ? this.playerPos.x - this.dragonPos.x : this.dragonVel.x;
    const lookDz = aimPlayer ? this.playerPos.z - this.dragonPos.z : this.dragonVel.z;
    const lookDy = aimPlayer ? this.playerPos.y - this.dragonPos.y : this.dragonVel.y;

    const targetYaw = Math.atan2(-lookDx, -lookDz);
    let yawDiff = targetYaw - this.dragonYaw;
    while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
    while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
    this.dragonYaw += yawDiff * Math.min(1, dt * 4.8);

    const horizDist = Math.hypot(lookDx, lookDz) || 1;
    const targetPitch = THREE.MathUtils.clamp(Math.atan2(lookDy, horizDist), -0.58, 0.58);
    this.dragonPitch = THREE.MathUtils.damp(this.dragonPitch, targetPitch, 4.4, dt);
    this.dragonRoll = THREE.MathUtils.damp(
      this.dragonRoll,
      THREE.MathUtils.clamp(-yawDiff * 0.72, -0.52, 0.52),
      4.5,
      dt,
    );

    this.dragon.group.position.copy(this.dragonPos);
    this.dragon.group.rotation.order = 'YXZ';
    this.dragon.group.rotation.set(this.dragonPitch, this.dragonYaw, this.dragonRoll);

    // Powerful Wing Flap Animation
    this.wingPhase += dt * 6.4;
    const flapVal = Math.sin(this.wingPhase);
    const wingDownNow = flapVal < -0.35;
    if (wingDownNow && !this.lastWingDown && distToPlayer < 105) {
      this.audio.playWingFlap(1 - distToPlayer / 115);
    }
    this.lastWingDown = wingDownNow;

    const innerAngle = flapVal * 0.56 + 0.14;
    const outerAngle = Math.sin(this.wingPhase - 0.75) * 0.48;
    this.dragon.leftWingInner.rotation.z = -innerAngle;
    this.dragon.leftWingOuter.rotation.z = -outerAngle;
    this.dragon.rightWingInner.rotation.z = innerAngle;
    this.dragon.rightWingOuter.rotation.z = outerAngle;

    // Whip Tail
    this.dragon.tailSegments.forEach((seg, idx) => {
      seg.rotation.y = Math.sin(elapsed * 4.8 - idx * 0.58) * (0.14 + idx * 0.03);
      seg.rotation.x = Math.cos(elapsed * 3.1 - idx * 0.48) * 0.07;
    });

    const neckTrack = THREE.MathUtils.clamp(yawDiff * 0.35, -0.45, 0.45);
    this.dragon.neckPivot.rotation.y = neckTrack;
    this.dragon.neckMidPivot.rotation.y = neckTrack * 0.7;
    this.dragon.headPivot.rotation.y = neckTrack * 0.6;

    // RELENTLESS SWEEPING FIRE STREAM ATTACKS
    if (this.fireBurstRemaining > 0) {
      this.fireBurstInterval -= dt;
      this.dragon.jawPivot.rotation.x = THREE.MathUtils.damp(this.dragon.jawPivot.rotation.x, 0.65, 12, dt);
      this.dragon.throatMat.emissiveIntensity = 4.2;
      this.dragon.mouthLight.intensity = 78;

      this.dragon.mouthMarker.getWorldPosition(_v1);
      for (let k = 0; k < 3; k++) {
        this.spawnAdditive(
          _v1.x + (Math.random() - 0.5) * 1.2,
          _v1.y + (Math.random() - 0.5) * 1.2,
          _v1.z + (Math.random() - 0.5) * 1.2,
          lookDx * 0.35 + (Math.random() - 0.5) * 9,
          lookDy * 0.25 + (Math.random() - 0.5) * 6,
          lookDz * 0.35 + (Math.random() - 0.5) * 9,
          0.55,
          1.0,
          0.66,
          0.16,
        );
      }

      if (this.fireBurstInterval <= 0) {
        this.fireBurstRemaining--;
        this.fireBurstInterval = 0.085;
        this.launchDragonFireball();
      }
    } else if (this.fireChargeTimer > 0) {
      this.fireChargeTimer -= dt;
      this.dragon.jawPivot.rotation.x = THREE.MathUtils.damp(this.dragon.jawPivot.rotation.x, 0.5, 9, dt);
      this.dragon.throatMat.emissiveIntensity = 3.2;
      this.dragon.mouthLight.intensity = THREE.MathUtils.damp(this.dragon.mouthLight.intensity, 42, 9, dt);

      this.dragon.mouthMarker.getWorldPosition(_v1);
      this.spawnAdditive(
        _v1.x + (Math.random() - 0.5),
        _v1.y + (Math.random() - 0.5),
        _v1.z + (Math.random() - 0.5),
        0,
        1.8,
        0,
        0.35,
        1.0,
        0.65,
        0.15,
      );

      if (this.fireChargeTimer <= 0) {
        this.fireBurstRemaining = 8;
        this.fireBurstInterval = 0;
        this.audio.playFireBreath();
      }
    } else {
      this.dragon.jawPivot.rotation.x = THREE.MathUtils.damp(
        this.dragon.jawPivot.rotation.x,
        0.1 + Math.sin(elapsed * 2.2) * 0.05,
        6,
        dt,
      );
      this.dragon.throatMat.emissiveIntensity = THREE.MathUtils.damp(this.dragon.throatMat.emissiveIntensity, 1.3, 4, dt);
      this.dragon.mouthLight.intensity = THREE.MathUtils.damp(this.dragon.mouthLight.intensity, 0, 5, dt);

      this.attackCooldown -= dt;
      if (this.attackCooldown <= 0 && distToPlayer < 96) {
        this.fireChargeTimer = 0.65;
        this.attackCooldown = 2.1 + Math.random() * 1.1;
        this.audio.playDragonRoar(true);
      }
    }

    // Occasional molten lava zones around player when within battle range
    this.lavaBombCooldown -= dt;
    if (this.lavaBombCooldown <= 0 && playerDistToEgg < 98) {
      this.lavaBombCooldown = 3.6;
      this.spawnLavaZone(
        this.playerPos.x + (Math.random() - 0.5) * 22,
        this.playerPos.z + (Math.random() - 0.5) * 22,
      );
    }

    // Body/claw block collision
    if (distToPlayer < 7.8 && this.invulnTimer <= 0) {
      this.applyDamage(14, 'Дракон перегородив шлях і збив мітлу кігтями!');
      _v2.copy(this.playerPos).sub(this.dragonPos).normalize();
      this.playerVel.addScaledVector(_v2, 24);
    }
  }

  private launchDragonFireball(): void {
    const slot = this.fireballs.find((f) => !f.active);
    if (!slot) return;

    this.dragon.mouthMarker.getWorldPosition(slot.pos);

    const speed = 60;
    const dist = slot.pos.distanceTo(this.playerPos);
    const travelTime = Math.min(1.15, dist / speed);
    _v1.copy(this.playerPos).addScaledVector(this.playerVel, travelTime * 0.75);
    _v1.x += (Math.random() - 0.5) * 3.4;
    _v1.y += (Math.random() - 0.5) * 2.0;
    _v1.z += (Math.random() - 0.5) * 3.4;

    slot.vel.copy(_v1).sub(slot.pos).normalize().multiplyScalar(speed);
    slot.active = true;
    slot.life = 3.0;
    slot.maxLife = 3.0;
    slot.scoredNearMiss = false;
    slot.mesh.position.copy(slot.pos);
    slot.mesh.visible = true;
  }

  private spawnLavaZone(tx: number, tz: number): void {
    const slot = this.lavaZones.find((z) => !z.active);
    if (!slot) return;

    const r = Math.hypot(tx, tz);
    if (r > ARENA_RADIUS - 12) {
      tx *= (ARENA_RADIUS - 12) / r;
      tz *= (ARENA_RADIUS - 12) / r;
    }

    slot.active = true;
    slot.pos.set(tx, 0.14, tz);
    slot.radius = 9.8;
    slot.maxLife = 8.5;
    slot.life = 8.5;

    slot.mesh.position.copy(slot.pos);
    slot.mesh.scale.setScalar(slot.radius);
    slot.mesh.visible = true;

    slot.ringMesh.position.set(tx, 0.18, tz);
    slot.ringMesh.scale.setScalar(slot.radius);
    slot.ringMesh.visible = true;
  }

  private updateProjectilesAndHazards(dt: number): void {
    for (const fb of this.fireballs) {
      if (!fb.active) continue;
      fb.life -= dt;
      if (fb.life <= 0 || fb.pos.y < 0.4) {
        fb.active = false;
        fb.mesh.visible = false;
        continue;
      }

      fb.pos.addScaledVector(fb.vel, dt);
      fb.mesh.position.copy(fb.pos);
      const pulse = 1 + Math.sin(fb.life * 28) * 0.22;
      fb.mesh.scale.setScalar(pulse);

      // Dense volumetric fire + smoke plume
      for (let k = 0; k < 2; k++) {
        this.spawnAdditive(
          fb.pos.x + (Math.random() - 0.5) * 1.6,
          fb.pos.y + (Math.random() - 0.5) * 1.6,
          fb.pos.z + (Math.random() - 0.5) * 1.6,
          (Math.random() - 0.5) * 4,
          2.6,
          (Math.random() - 0.5) * 4,
          0.48,
          1.0,
          0.56,
          0.1,
        );
      }
      if (Math.random() < 0.58) {
        this.spawnSmoke(
          fb.pos.x + (Math.random() - 0.5),
          fb.pos.y + (Math.random() - 0.5),
          fb.pos.z + (Math.random() - 0.5),
          (Math.random() - 0.5) * 2,
          3.4,
          (Math.random() - 0.5) * 2,
          0.92,
        );
      }

      // Blocked by rock spires (real 3D cover!)
      let blockedByRock = false;
      for (const col of this.arena.colliders) {
        if (fb.pos.y < col.height) {
          const dx = fb.pos.x - col.x;
          const dz = fb.pos.z - col.z;
          if (dx * dx + dz * dz < col.radius * col.radius) {
            blockedByRock = true;
            break;
          }
        }
      }
      if (blockedByRock) {
        fb.active = false;
        fb.mesh.visible = false;
        continue;
      }

      const dist = fb.pos.distanceTo(this.playerPos);
      if (dist < 2.6) {
        fb.active = false;
        fb.mesh.visible = false;
        this.applyDamage(12, 'Пряме влучання вогняного струменя дракона!');
      } else if (!fb.scoredNearMiss && dist < 7.0) {
        fb.scoredNearMiss = true;
        this.dodges++;
        this.score += 150;
        this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.25);
        if (this.dodges % 3 === 0) {
          this.audio.playCrowdReaction('applause');
        }
      }
    }

    for (const lz of this.lavaZones) {
      if (!lz.active) continue;
      lz.life -= dt;
      if (lz.life <= 0) {
        lz.active = false;
        lz.mesh.visible = false;
        lz.ringMesh.visible = false;
        continue;
      }

      const alpha = Math.min(1, lz.life / 1.5);
      (lz.mesh.material as THREE.MeshBasicMaterial).opacity = 0.58 * alpha;
      (lz.ringMesh.material as THREE.MeshBasicMaterial).opacity = 0.82 * alpha;

      if (Math.random() < 0.45) {
        const a = Math.random() * Math.PI * 2;
        const rr = Math.random() * lz.radius * 0.85;
        this.spawnAdditive(
          lz.pos.x + Math.cos(a) * rr,
          0.4,
          lz.pos.z + Math.sin(a) * rr,
          (Math.random() - 0.5) * 1.5,
          5 + Math.random() * 6,
          (Math.random() - 0.5) * 1.5,
          0.7,
          1.0,
          0.42,
          0.08,
        );
      }

      if (this.playerPos.y < 7.2) {
        const dx = this.playerPos.x - lz.pos.x;
        const dz = this.playerPos.z - lz.pos.z;
        if (dx * dx + dz * dz < lz.radius * lz.radius && this.invulnTimer <= 0) {
          this.applyDamage(10, 'Опіки від розпеченої лавової зони!');
        }
      }
    }
  }

  private applyDamage(amount: number, reason: string): void {
    if (this.phase !== 'playing' || this.invulnTimer > 0) return;
    this.health = Math.max(0, this.health - amount);
    this.invulnTimer = 0.72;
    this.damageFlash = 1.0;
    this.crowdExcitement = Math.min(1, this.crowdExcitement + 0.35);

    this.audio.playHit();
    this.audio.playCrowdReaction('gasp');

    for (let i = 0; i < 24; i++) {
      this.spawnAdditive(
        this.playerPos.x,
        this.playerPos.y,
        this.playerPos.z,
        (Math.random() - 0.5) * 16,
        (Math.random() - 0.5) * 12 + 3,
        (Math.random() - 0.5) * 16,
        0.55,
        1.0,
        0.4,
        0.08,
      );
    }

    if (this.health <= 0) {
      this.triggerDefeat(reason);
    }
  }

  private triggerVictory(): void {
    this.phase = 'victory';
    this.consecutiveFailures = 0;
    this.audio.setPlayingState(false, false);
    this.audio.playVictoryFanfare();

    const healthBonus = Math.round(this.health * 15);
    const timeBonus = Math.max(0, Math.round((110 - this.elapsedTime) * 28));
    this.score += healthBonus + timeBonus;
    this.crowdExcitement = 1.0;

    try {
      localStorage.setItem(STORAGE_CONSEC_FAILS, '0');
      if (this.bestTime === null || this.elapsedTime < this.bestTime) {
        this.bestTime = this.elapsedTime;
        localStorage.setItem(STORAGE_BEST_TIME, this.bestTime.toFixed(2));
      }
      if (this.score > this.bestScore) {
        this.bestScore = this.score;
        localStorage.setItem(STORAGE_BEST_SCORE, String(this.bestScore));
      }
    } catch {
      // ignore storage errors
    }

    this.emitHud();
  }

  private triggerDefeat(reason: string): void {
    this.consecutiveFailures = Math.min(MAX_CONSECUTIVE_FAILS, this.consecutiveFailures + 1);
    try {
      localStorage.setItem(STORAGE_CONSEC_FAILS, String(this.consecutiveFailures));
    } catch {
      // ignore storage errors
    }

    this.phase = this.consecutiveFailures >= MAX_CONSECUTIVE_FAILS ? 'locked' : 'defeat';
    this.defeatReason = reason;
    this.audio.setPlayingState(false, false);
    this.audio.playDefeatSting();
    this.audio.playCrowdReaction('gasp');
    this.emitHud();
  }

  private updateCameraPlaying(dt: number, elapsed: number): void {
    const boosting = this.input.boost && this.stamina > 2;
    const targetFov = boosting ? 74 : 62;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6.2, dt);
      this.camera.updateProjectionMatrix();
    }

    const backDist = 7.6;
    const upOffset = 2.2;
    const forwardX = -Math.sin(this.playerYaw);
    const forwardZ = -Math.cos(this.playerYaw);

    _v1.set(
      this.playerPos.x - forwardX * backDist,
      Math.max(2.4, this.playerPos.y + upOffset - this.playerPitch * 2.6),
      this.playerPos.z - forwardZ * backDist,
    );

    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _v1.x, 7.5, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _v1.y, 7.0, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _v1.z, 7.5, dt);

    _v2.set(
      this.playerPos.x + forwardX * 18,
      this.playerPos.y + 2.4 + this.playerPitch * 5.5,
      this.playerPos.z + forwardZ * 18,
    );
    this.camLookAt.x = THREE.MathUtils.damp(this.camLookAt.x, _v2.x, 9.5, dt);
    this.camLookAt.y = THREE.MathUtils.damp(this.camLookAt.y, _v2.y, 9.5, dt);
    this.camLookAt.z = THREE.MathUtils.damp(this.camLookAt.z, _v2.z, 9.5, dt);

    // Subtle aerodynamic wind buffet + dragon wing/fire shake + impact tremor
    const dragonDist = this.playerPos.distanceTo(this.dragonPos);
    const roarTremor = this.fireBurstRemaining > 0 && dragonDist < 48 ? (1 - dragonDist / 48) * 0.16 : 0;
    const windTremor = boosting ? 0.045 : 0.012;
    const impactShake = this.damageFlash > 0.05 ? this.damageFlash * 0.9 : 0;
    const totalJitter = impactShake + roarTremor + windTremor;

    this.camera.position.set(
      this.camPos.x + Math.sin(elapsed * 37) * totalJitter * 0.5 + (Math.random() - 0.5) * impactShake,
      this.camPos.y + Math.cos(elapsed * 43) * totalJitter * 0.5 + (Math.random() - 0.5) * impactShake,
      this.camPos.z + Math.sin(elapsed * 29) * totalJitter * 0.35 + (Math.random() - 0.5) * impactShake,
    );
    this.camera.lookAt(this.camLookAt);

    // Subtle horizon lean into high-speed broom banking turns
    this.camRoll = THREE.MathUtils.damp(this.camRoll, this.playerRoll * 0.22, 6.5, dt);
    this.camera.rotateZ(this.camRoll);
  }

  private updateCelebrating(dt: number, elapsed: number): void {
    this.celebrationTimer += dt;

    // Gentle celebratory hover & victory spin near the shrine
    this.playerPos.y = THREE.MathUtils.damp(this.playerPos.y, 13.5, 2.5, dt);
    this.playerRoll = THREE.MathUtils.damp(this.playerRoll, 0, 5, dt);
    this.playerPitch = THREE.MathUtils.damp(this.playerPitch, 0.08, 5, dt);
    this.broom.group.position.copy(this.playerPos);
    this.broom.group.position.y += Math.sin(elapsed * 3.5) * 0.22;
    this.broom.group.rotation.order = 'YXZ';
    this.broom.group.rotation.set(this.playerPitch, this.playerYaw, this.playerRoll);

    // Dragon climbs away circling in frustration while spectators erupt
    this.dragonPos.y = THREE.MathUtils.damp(this.dragonPos.y, 44, 1.5, dt);
    this.dragonYaw += dt * 0.7;
    this.dragon.group.position.copy(this.dragonPos);
    this.dragon.group.rotation.set(-0.2, this.dragonYaw, 0.25);
    this.wingPhase += dt * 5.2;
    const flap = Math.sin(this.wingPhase);
    this.dragon.leftWingInner.rotation.z = -(flap * 0.45 + 0.15);
    this.dragon.rightWingInner.rotation.z = flap * 0.45 + 0.15;

    // Sweeping celebratory camera showing both the hero with the Golden Egg AND the standing cheering crowd!
    const orbitAngle = this.playerYaw + Math.PI * 0.18 + this.celebrationTimer * 0.42;
    const camDist = 13.5;
    _v1.set(
      this.playerPos.x + Math.sin(orbitAngle) * camDist,
      this.playerPos.y + 1.8,
      this.playerPos.z + Math.cos(orbitAngle) * camDist,
    );
    this.camPos.x = THREE.MathUtils.damp(this.camPos.x, _v1.x, 4.2, dt);
    this.camPos.y = THREE.MathUtils.damp(this.camPos.y, _v1.y, 4.2, dt);
    this.camPos.z = THREE.MathUtils.damp(this.camPos.z, _v1.z, 4.2, dt);
    this.camera.position.copy(this.camPos);

    _v2.set(this.playerPos.x, this.playerPos.y + 1.6, this.playerPos.z);
    this.camLookAt.x = THREE.MathUtils.damp(this.camLookAt.x, _v2.x, 6.0, dt);
    this.camLookAt.y = THREE.MathUtils.damp(this.camLookAt.y, _v2.y, 6.0, dt);
    this.camLookAt.z = THREE.MathUtils.damp(this.camLookAt.z, _v2.z, 6.0, dt);
    this.camera.lookAt(this.camLookAt);

    // Continuous celebratory golden fireworks & cheering sparks erupting from the stands!
    for (let s = 0; s < 3; s++) {
      const ang = Math.random() * Math.PI * 2;
      const standR = 114 + Math.random() * 14;
      this.spawnAdditive(
        Math.cos(ang) * standR,
        14 + Math.random() * 16,
        Math.sin(ang) * standR,
        -Math.cos(ang) * 4 + (Math.random() - 0.5) * 8,
        10 + Math.random() * 14,
        -Math.sin(ang) * 4 + (Math.random() - 0.5) * 8,
        1.1,
        1.0,
        0.85,
        0.25,
      );
    }

    // Fade to black smoothly between 3.0s and 4.2s, then open Victory screen!
    if (this.celebrationTimer >= 3.0) {
      this.celebrationFade = THREE.MathUtils.clamp((this.celebrationTimer - 3.0) / 1.2, 0, 1);
    }
    if (this.celebrationTimer >= 4.25) {
      this.celebrationFade = 1;
      this.triggerVictory();
    }
  }

  private updateMenuShowcase(dt: number, elapsed: number): void {
    // Exact reference-style hero framing on the menu screen:
    // Rider on broom in foreground facing the Golden Egg Shrine + Dragon breathing fire + Hogwarts Castle behind!
    this.arena.eggBeacon.visible = true;
    this.menuTimer += dt;
    const sway = Math.sin(elapsed * 0.25) * 4.5;
    this.camera.position.set(-2.5 + sway * 0.4, 8.8 + Math.sin(elapsed * 0.4) * 0.6, -42);
    this.camera.lookAt(1, 13.5, -80);

    this.broom.group.position.set(-1.5, 6.2 + Math.sin(elapsed * 2.2) * 0.22, -52);
    this.broom.group.rotation.set(0.06, -0.18, Math.sin(elapsed * 1.2) * 0.05);

    // Dragon hovering right above the egg shrine breathing dramatic fire stream!
    this.dragonPos.set(2 + Math.sin(elapsed * 0.5) * 4, 24 + Math.sin(elapsed * 1.1) * 1.5, -69);
    this.dragonYaw = Math.PI + 0.35;
    this.dragon.group.position.copy(this.dragonPos);
    this.dragon.group.rotation.set(-0.22, this.dragonYaw, 0.08);

    this.wingPhase += dt * 4.2;
    const flap = Math.sin(this.wingPhase);
    this.dragon.leftWingInner.rotation.z = -(flap * 0.35 + 0.16);
    this.dragon.leftWingOuter.rotation.z = -Math.sin(this.wingPhase - 0.7) * 0.32;
    this.dragon.rightWingInner.rotation.z = flap * 0.35 + 0.16;
    this.dragon.rightWingOuter.rotation.z = Math.sin(this.wingPhase - 0.7) * 0.32;
    this.dragon.jawPivot.rotation.x = 0.58;
    this.dragon.throatMat.emissiveIntensity = 3.8;
    this.dragon.mouthLight.intensity = 65;

    this.dragon.tailSegments.forEach((seg, idx) => {
      seg.rotation.y = Math.sin(elapsed * 3.0 - idx * 0.58) * 0.14;
    });

    // Showcase fire stream pouring toward the arena floor beside the shrine
    this.dragon.mouthMarker.getWorldPosition(_v1);
    for (let k = 0; k < 5; k++) {
      this.spawnAdditive(
        _v1.x + (Math.random() - 0.5) * 0.9,
        _v1.y + (Math.random() - 0.5) * 0.9,
        _v1.z + (Math.random() - 0.5) * 0.9,
        6.5 + (Math.random() - 0.5) * 3.5,
        -13 + (Math.random() - 0.5) * 2.5,
        -5.5 + (Math.random() - 0.5) * 3.0,
        0.72,
        1.05,
        0.78,
        0.18,
      );
    }
    if (Math.random() < 0.65) {
      this.spawnSmoke(_v1.x + 2.5, _v1.y - 3.2, _v1.z - 2.2, 2.5, -2.5, -2, 1.25);
    }
  }

  private updateArenaAnimations(dt: number, elapsed: number): void {
    this.arena.skyDome.rotation.y = elapsed * 0.004;

    if (this.eggStatus === 'unfound') {
      this.arena.eggMesh.rotation.y += dt * 1.2;
      this.arena.eggMesh.position.y = 7.2 + Math.sin(elapsed * 2.5) * 0.28;
      this.arena.eggHalo.position.y = this.arena.eggMesh.position.y;
      const haloScale = 1 + Math.sin(elapsed * 3.2) * 0.09;
      this.arena.eggHalo.scale.setScalar(haloScale);

      if (Math.random() < 0.4) {
        this.spawnAdditive(
          this.arena.eggPos.x + (Math.random() - 0.5) * 3,
          this.arena.eggPos.y + Math.random() * 2.5,
          this.arena.eggPos.z + (Math.random() - 0.5) * 3,
          0,
          2.4,
          0,
          0.9,
          1.0,
          0.88,
          0.3,
        );
      }
    }

    // Ambient airborne sparks + low-lying stadium smoke & Highland mist drift
    if (Math.random() < 0.52) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 22 + Math.random() * 88;
      this.spawnAdditive(
        Math.cos(ang) * rad,
        2 + Math.random() * 20,
        Math.sin(ang) * rad,
        (Math.random() - 0.5) * 2.2,
        1.4 + Math.random() * 2.2,
        (Math.random() - 0.5) * 2.2,
        1.4,
        1.0,
        0.66,
        0.2,
      );
    }
    if (Math.random() < 0.65) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 10 + Math.random() * 96;
      this.spawnSmoke(
        Math.cos(ang) * rad,
        1.5 + Math.random() * 5,
        Math.sin(ang) * rad,
        1.8 + Math.random() * 1.4,
        0.35 + Math.random() * 0.55,
        (Math.random() - 0.5) * 1.4,
        2.6,
      );
    }

    // Wind-rippled vertex cloth simulation on monumental Hogwarts tapestries
    for (let b = 0; b < this.arena.banners.length; b++) {
      const ba = this.arena.banners[b];
      const geo = ba.mesh.geometry;
      const posAttr = geo.attributes.position as THREE.BufferAttribute;
      const base = ba.basePos;
      for (let i = 0; i < posAttr.count; i++) {
        const bx = base[i * 3];
        const by = base[i * 3 + 1];
        const v = THREE.MathUtils.clamp((9.25 - by) / 18.5, 0, 1);
        const ripple = Math.sin(elapsed * 3.1 + ba.phase - v * 4.5 + bx * 0.4) * 0.55 * v;
        posAttr.setXYZ(i, bx, by, ripple);
      }
      posAttr.needsUpdate = true;
    }

    this.arena.brazierFlames.forEach((flame, idx) => {
      const s = 0.85 + Math.sin(elapsed * 12 + idx * 1.9) * 0.28;
      flame.scale.set(1 + Math.cos(elapsed * 9 + idx) * 0.08, s, 1);
    });

    this.arena.brazierLights.forEach((light, idx) => {
      light.intensity = 24 + Math.sin(elapsed * 11.5 + idx * 2.3) * 5.5;
    });

    // Update 3,400 sculpted spectators — everyone stands up, waves arms & hats jump wildly during victory celebration!
    const isCelebrating = this.phase === 'celebrating' || this.phase === 'victory';
    const standLift = isCelebrating ? 0.85 : 0.0;
    const amp = isCelebrating ? 1.15 : 0.14 + this.crowdExcitement * 0.62;
    const freq = isCelebrating ? 11.5 : 3.2 + this.crowdExcitement * 6.8;
    const transforms = this.arena.spectatorTransforms;
    for (let i = 0; i < transforms.length; i++) {
      const st = transforms[i];
      const hop = standLift + Math.abs(Math.sin(elapsed * freq + st.phase)) * amp;
      const swayZ = Math.sin(elapsed * freq * 0.5 + st.phase) * (isCelebrating ? 0.24 : 0.12 * this.crowdExcitement);
      const leanX = isCelebrating ? Math.sin(elapsed * 8 + st.phase) * 0.14 : 0;

      _dummy.rotation.order = 'YXZ';
      _dummy.position.set(st.x, st.y + hop, st.z);
      _dummy.rotation.set(leanX, st.rotY, swayZ);
      _dummy.scale.setScalar(st.scale);
      _dummy.updateMatrix();
      this.arena.spectatorsBody.setMatrixAt(i, _dummy.matrix);

      // Cheering waving arms (raised higher & pumping faster when excited/celebrating)
      const armPump = isCelebrating
        ? Math.sin(elapsed * 14 + st.phase * 1.4) * 0.26
        : -0.15 + this.crowdExcitement * 0.22 + Math.sin(elapsed * 5.5 + st.phase) * 0.14;
      _dummy.rotation.set(leanX + armPump, st.rotY, swayZ * 1.3);
      _dummy.updateMatrix();
      this.arena.spectatorsArms.setMatrixAt(i, _dummy.matrix);

      _dummy.position.set(st.x, st.y + hop + 0.94 * st.scale, st.z);
      _dummy.rotation.set(leanX, st.rotY, swayZ);
      _dummy.updateMatrix();
      this.arena.spectatorsHead.setMatrixAt(i, _dummy.matrix);

      if (st.hasHat) {
        _dummy.position.set(st.x, st.y + hop + 1.12 * st.scale, st.z);
        _dummy.rotation.set(leanX * 1.2, st.rotY, swayZ * 1.3);
        _dummy.scale.setScalar(st.scale);
      } else {
        _dummy.position.set(0, -500, 0);
        _dummy.scale.setScalar(0.001);
      }
      _dummy.updateMatrix();
      this.arena.spectatorsHats.setMatrixAt(i, _dummy.matrix);
    }
    this.arena.spectatorsBody.instanceMatrix.needsUpdate = true;
    this.arena.spectatorsArms.instanceMatrix.needsUpdate = true;
    this.arena.spectatorsHead.instanceMatrix.needsUpdate = true;
    this.arena.spectatorsHats.instanceMatrix.needsUpdate = true;
  }

  private updateParticleBuffers(dt: number): void {
    const updatePool = (slots: ParticleSlot[], geo: THREE.BufferGeometry) => {
      const posAttr = geo.getAttribute('position') as THREE.BufferAttribute;
      const colAttr = geo.getAttribute('color') as THREE.BufferAttribute;
      for (let i = 0; i < slots.length; i++) {
        const p = slots[i];
        if (!p.active) {
          posAttr.setXYZ(i, 0, -999, 0);
          continue;
        }
        p.life -= dt;
        if (p.life <= 0) {
          p.active = false;
          posAttr.setXYZ(i, 0, -999, 0);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        const fade = p.life / p.maxLife;
        posAttr.setXYZ(i, p.x, p.y, p.z);
        colAttr.setXYZ(i, p.r * fade, p.g * fade, p.b * fade);
      }
      posAttr.needsUpdate = true;
      colAttr.needsUpdate = true;
    };

    updatePool(this.addParticles, this.addGeo);
    updatePool(this.smokeParticles, this.smokeGeo);
  }

  private updateRain(dt: number): void {
    const attr = this.rainGeo.getAttribute('position') as THREE.BufferAttribute;
    const arr = this.rainPositions;
    const cx = this.camera.position.x;
    const cy = this.camera.position.y;
    const cz = this.camera.position.z;
    const fall = -48 * dt;
    const windX = 2.8 * dt;
    const windZ = 1.4 * dt;

    for (let i = 0; i < arr.length; i += 6) {
      let x = arr[i] + windX;
      let y = arr[i + 1] + fall;
      let z = arr[i + 2] + windZ;

      if (y < Math.max(0.2, cy - 22) || Math.abs(x - cx) > 60 || Math.abs(z - cz) > 60) {
        x = cx + (Math.random() - 0.5) * 110;
        y = cy + 16 + Math.random() * 28;
        z = cz + (Math.random() - 0.5) * 110;
      }

      arr[i] = x;
      arr[i + 1] = y;
      arr[i + 2] = z;
      arr[i + 3] = x + 0.14;
      arr[i + 4] = y - 1.55;
      arr[i + 5] = z + 0.08;
    }
    attr.needsUpdate = true;
  }

  private computeRankLabel(): string {
    if (this.score >= 3800) return 'Легендарний Чемпіон (Ранг S)';
    if (this.score >= 2800) return 'Майстер польоту (Ранг A)';
    if (this.score >= 1800) return 'Вправний ловець (Ранг B)';
    return 'Учасник турніру (Ранг C)';
  }

  private emitHud(): void {
    const dragonDistance = this.playerPos.distanceTo(this.dragonPos);
    const eggDistance = this.playerPos.distanceTo(this.arena.eggPos);
    const dragonToEgg = this.dragonPos.distanceTo(this.arena.eggPos);
    const dragonDanger = THREE.MathUtils.clamp(1 - (dragonDistance - 10) / 75, 0, 1);

    this.onHudUpdate({
      phase: this.phase,
      health: Math.round(this.health),
      maxHealth: this.maxHealth,
      stamina: Math.round(this.stamina),
      speed: Math.round(this.currentSpeed * 3.6),
      altitude: Math.round(this.playerPos.y),
      eggStatus: this.eggStatus,
      eggDistance: Math.round(eggDistance),
      finishDistance: 0,
      dragonDistance: Math.round(dragonDistance),
      dragonDanger,
      dragonEnraged: true,
      dragonChargingFire: this.fireChargeTimer > 0 || this.fireBurstRemaining > 0,
      canGrabEgg: this.eggStatus === 'unfound' && eggDistance <= 11.5 && dragonToEgg >= 12.0,
      elapsedTime: this.elapsedTime,
      score: this.score,
      dodges: this.dodges,
      damageFlash: this.damageFlash,
      celebrationFade: this.celebrationFade,
      attemptsLeft: Math.max(0, MAX_CONSECUTIVE_FAILS - this.consecutiveFailures),
      maxAttempts: MAX_CONSECUTIVE_FAILS,
      bannerMessage: this.bannerMessage,
      defeatReason: this.defeatReason,
      rankLabel: this.computeRankLabel(),
      bestTime: this.bestTime,
      bestScore: this.bestScore,
    });
  }

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    window.removeEventListener('resize', this.handleResize);
    this.renderer.domElement.removeEventListener('webglcontextlost', this.handleContextLost);
    this.renderer.domElement.removeEventListener('webglcontextrestored', this.handleContextRestored);

    this.audio.dispose();
    this.textures.dispose();

    this.scene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh || (obj as THREE.Sprite).isSprite) {
        const m = obj as THREE.Mesh | THREE.Sprite;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) {
          m.material.forEach((mat) => mat.dispose());
        } else {
          m.material?.dispose();
        }
      }
    });

    this.scene.environment?.dispose();
    this.addGeo.dispose();
    (this.addPoints.material as THREE.Material).dispose();
    this.smokeGeo.dispose();
    (this.smokePoints.material as THREE.Material).dispose();
    this.rainGeo.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
