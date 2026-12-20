import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { DestinationId } from '../types';

interface KingdomSceneProps {
  activeDestination: DestinationId;
  onSelectDestination?: (id: DestinationId) => void;
  interactive?: boolean;
  daysUntilExchange?: number | null;
}

interface CameraTarget {
  pos: [number, number, number];
  look: [number, number, number];
  fov: number;
}

const CAMERA_TARGETS: Record<DestinationId, CameraTarget> = {
  overview: { pos: [0, 7.2, 23.0], look: [0, 2.3, -2.5], fov: 42 },
  citadel: { pos: [0.3, 4.4, 5.4], look: [0, 3.9, -5.5], fov: 36 },
  wishlist: { pos: [-5.6, 2.8, 6.2], look: [-7.8, 1.5, -0.8], fov: 36 },
  vault: { pos: [5.6, 3.0, 6.2], look: [7.8, 2.0, -0.8], fov: 36 },
  tower: { pos: [-9.8, 5.1, 1.6], look: [-11.2, 4.1, -6.2], fov: 37 },
  conservatory: { pos: [9.0, 3.2, 2.2], look: [10.8, 1.8, -5.4], fov: 36 },
  workshop: { pos: [-1.4, 2.5, 8.2], look: [-3.2, 1.1, 3.2], fov: 36 },
};

function terrainHeight(x: number, z: number): number {
  return (
    Math.sin(x * 0.14) * Math.cos(z * 0.14) * 0.72 +
    Math.sin((x + z) * 0.08) * 0.42 -
    Math.max(0, 1 - Math.hypot(x, z + 1) / 14.5) * 0.28
  );
}

/** Smooth oval promenade path for the royal horse & rider */
function royalPathPoint(angle: number): THREE.Vector3 {
  const x = Math.cos(angle) * 6.4;
  const z = Math.sin(angle) * 4.5 + 1.8;
  return new THREE.Vector3(x, terrainHeight(x, z), z);
}

export function KingdomScene({
  activeDestination,
  onSelectDestination,
  interactive = true,
  daysUntilExchange = null,
}: KingdomSceneProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const targetDestRef = useRef<DestinationId>(activeDestination);
  const onSelectRef = useRef(onSelectDestination);
  const interactiveRef = useRef(interactive);
  const daysRef = useRef<number | null>(daysUntilExchange);
  const transitionPulseRef = useRef(0);
  const [webglFallback, setWebglFallback] = useState(false);

  if (targetDestRef.current !== activeDestination) {
    targetDestRef.current = activeDestination;
    transitionPulseRef.current = 1.0; // Triggers gentle riding-in zoom & sway
  }
  onSelectRef.current = onSelectDestination;
  interactiveRef.current = interactive;
  daysRef.current = daysUntilExchange;

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFallback(true);
      return;
    }

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('#090b1c');
    scene.fog = new THREE.FogExp2('#0d1026', 0.021);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.2, 160);
    const startTarget = CAMERA_TARGETS[targetDestRef.current];
    camera.position.set(...startTarget.pos);
    const currentLook = new THREE.Vector3(...startTarget.look);
    camera.lookAt(currentLook);

    // Royal Midnight Opulence lighting: moonlit blue, subtle amethyst sky fill, warm gold hearths.
    scene.add(new THREE.HemisphereLight('#5c528f', '#10142a', 0.78));

    const moonLight = new THREE.DirectionalLight('#c4d2fb', 1.15);
    moonLight.position.set(-14, 24, -18);
    scene.add(moonLight);

    const purpleRim = new THREE.DirectionalLight('#8661b5', 0.42);
    purpleRim.position.set(-18, 9, 10);
    scene.add(purpleRim);

    const goldRim = new THREE.DirectionalLight('#d4af63', 0.36);
    goldRim.position.set(16, 8, 12);
    scene.add(goldRim);

    // Shared materials.
    const snowMat = new THREE.MeshStandardMaterial({
      color: '#d2dcf4',
      roughness: 0.88,
      metalness: 0.04,
    });
    const stoneMat = new THREE.MeshStandardMaterial({
      color: '#1b2038',
      roughness: 0.76,
      metalness: 0.16,
    });
    const darkRoofMat = new THREE.MeshStandardMaterial({
      color: '#141530',
      roughness: 0.48,
      metalness: 0.4,
    });
    const royalPlumMat = new THREE.MeshStandardMaterial({
      color: '#4f2c6e',
      emissive: '#1e0e2d',
      emissiveIntensity: 0.35,
      roughness: 0.62,
      metalness: 0.12,
      side: THREE.DoubleSide,
    });
    const goldMat = new THREE.MeshStandardMaterial({
      color: '#d8b468',
      emissive: '#523b12',
      emissiveIntensity: 0.38,
      roughness: 0.28,
      metalness: 0.86,
    });
    const windowGlowMat = new THREE.MeshStandardMaterial({
      color: '#ffe8b0',
      emissive: '#f5b856',
      emissiveIntensity: 1.6,
      roughness: 0.2,
    });
    const glassMat = new THREE.MeshPhysicalMaterial({
      color: '#b4a8f5',
      emissive: '#352a6b',
      emissiveIntensity: 0.5,
      transparent: true,
      opacity: 0.5,
      roughness: 0.12,
      metalness: 0.25,
    });
    const pineMat = new THREE.MeshStandardMaterial({
      color: '#0e2426',
      roughness: 0.86,
      metalness: 0.05,
    });
    const horseCoatMat = new THREE.MeshStandardMaterial({
      color: '#e9eef8',
      emissive: '#2c2542',
      emissiveIntensity: 0.18,
      roughness: 0.55,
      metalness: 0.08,
    });
    const horseManeMat = new THREE.MeshStandardMaterial({
      color: '#c9b7e2',
      roughness: 0.72,
    });

    // Snow-blanketed terrain.
    const terrainGeo = new THREE.PlaneGeometry(98, 98, 56, 56);
    terrainGeo.rotateX(-Math.PI / 2);
    const tPos = terrainGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < tPos.count; i++) {
      const x = tPos.getX(i);
      const z = tPos.getZ(i);
      tPos.setY(i, terrainHeight(x, z));
    }
    terrainGeo.computeVertexNormals();
    scene.add(new THREE.Mesh(terrainGeo, snowMat));

    // Distant royal mountain range.
    const mountainGeo = new THREE.ConeGeometry(8.8, 17, 6);
    const mountainMat = new THREE.MeshStandardMaterial({
      color: '#11142c',
      roughness: 0.94,
    });
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const dist = 34 + (i % 3) * 5.5;
      const m = new THREE.Mesh(mountainGeo, mountainMat);
      m.position.set(Math.cos(angle) * dist, 5.4 + (i % 4) * 1.5, Math.sin(angle) * dist - 6);
      m.scale.set(1.3 + (i % 2) * 0.6, 0.95 + (i % 3) * 0.35, 1.1);
      m.rotation.y = i * 0.7;
      scene.add(m);
    }

    // Luminous moon with subtle violet-silver halo.
    const moonGroup = new THREE.Group();
    moonGroup.position.set(-14, 15.8, -36);
    moonGroup.add(
      new THREE.Mesh(
        new THREE.SphereGeometry(2.7, 32, 32),
        new THREE.MeshBasicMaterial({ color: '#f6ebd0' }),
      ),
      new THREE.Mesh(
        new THREE.RingGeometry(3.0, 5.8, 48),
        new THREE.MeshBasicMaterial({
          color: '#b4a3e8',
          transparent: true,
          opacity: 0.14,
          side: THREE.DoubleSide,
        }),
      ),
    );
    scene.add(moonGroup);

    // Twinkling stars.
    const starCount = 520;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.random() * Math.PI * 0.45;
      const r = 52 + Math.random() * 24;
      starPositions[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
      starPositions[i * 3 + 1] = Math.cos(phi) * r + 4;
      starPositions[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r - 8;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: '#eeeaff',
      size: 0.25,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    scene.add(new THREE.Points(starGeo, starMat));

    // Dual subtle aurora ribbons (starlight teal + royal amethyst).
    const auroraTealMat = new THREE.MeshBasicMaterial({
      color: '#5fa8c4',
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const auroraVioletMat = new THREE.MeshBasicMaterial({
      color: '#9b6ad6',
      transparent: true,
      opacity: 0.095,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const aurora1 = new THREE.Mesh(new THREE.PlaneGeometry(58, 7.2, 24, 2), auroraTealMat);
    aurora1.position.set(5, 15.2, -31);
    aurora1.rotation.x = 0.22;
    const aurora2 = new THREE.Mesh(new THREE.PlaneGeometry(46, 5.4, 24, 2), auroraVioletMat);
    aurora2.position.set(-6, 13.8, -28);
    aurora2.rotation.set(0.18, 0.14, -0.06);
    scene.add(aurora1, aurora2);

    // Royal glowing oval promenade path & lantern posts.
    const pathPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 64; i++) {
      const p = royalPathPoint((i / 64) * Math.PI * 2);
      p.y += 0.05;
      pathPts.push(p);
    }
    const pathGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pathPts, true), 96, 0.34, 6, true);
    pathGeo.scale(1, 0.14, 1);
    const pathMat = new THREE.MeshStandardMaterial({
      color: '#2c2b48',
      roughness: 0.82,
      metalness: 0.2,
    });
    scene.add(new THREE.Mesh(pathGeo, pathMat));

    // Courtyard golden lanterns spaced around the royal path.
    for (let i = 0; i < 8; i++) {
      const p = royalPathPoint((i / 8) * Math.PI * 2);
      const post = new THREE.Group();
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.065, 1.5, 6), goldMat);
      rod.position.y = 0.75;
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 10), windowGlowMat);
      orb.position.y = 1.56;
      post.add(rod, orb);
      const out = p.clone().normalize().multiplyScalar(0.85);
      post.position.set(p.x + out.x, terrainHeight(p.x + out.x, p.z + out.z), p.z + out.z);
      scene.add(post);
    }

    // Foreground Royal Archway Gate (frames the entrance when riding in).
    {
      const gate = new THREE.Group();
      const gz = 8.4;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.24, 10, 32, Math.PI), goldMat);
      arch.position.y = 2.6;
      for (const side of [-1, 1]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.65, 3.2, 0.65), stoneMat);
        pillar.position.set(side * 2.8, 1.6, 0);
        const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), goldMat);
        cap.position.set(side * 2.8, 3.45, 0);
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 1.45), royalPlumMat);
        banner.position.set(side * 2.8, 1.85, 0.36);
        gate.add(pillar, cap, banner);
      }
      const crown = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), windowGlowMat);
      crown.position.set(0, 5.75, 0);
      gate.add(arch, crown);
      gate.position.set(0, terrainHeight(0, gz), gz);
      scene.add(gate);
    }

    // Interactive destination registry.
    const landmarks: Array<{ id: DestinationId; group: THREE.Group; light: THREE.PointLight }> = [];
    const pickableMeshes: THREE.Object3D[] = [];
    const registerLandmark = (id: DestinationId, group: THREE.Group, light: THREE.PointLight) => {
      group.traverse((child) => {
        if ((child as THREE.Mesh).isMesh) {
          child.userData.destinationId = id;
          pickableMeshes.push(child);
        }
      });
      landmarks.push({ id, group, light });
      scene.add(group);
    };

    const addWindow = (parent: THREE.Group, x: number, y: number, z: number, w = 0.42, h = 0.72) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.08), windowGlowMat);
      mesh.position.set(x, y, z);
      parent.add(mesh);
    };

    // 1. The Royal Citadel (Grand spires + plum/gold banners)
    {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.9, 3.8), stoneMat);
      base.position.y = 1.95;
      const trim = new THREE.Mesh(new THREE.BoxGeometry(4.95, 0.16, 3.95), goldMat);
      trim.position.y = 3.9;
      const keep = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.75, 5.8, 8), stoneMat);
      keep.position.set(0, 3.5, -0.2);
      const spire = new THREE.Mesh(new THREE.ConeGeometry(1.95, 4.4, 8), darkRoofMat);
      spire.position.set(0, 8.4, -0.2);
      const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.38), goldMat);
      finial.position.set(0, 10.85, -0.2);
      g.add(base, trim, keep, spire, finial);

      for (const side of [-1, 1]) {
        const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.88, 4.9, 8), stoneMat);
        turret.position.set(side * 2.55, 2.45, 0.55);
        const cap = new THREE.Mesh(new THREE.ConeGeometry(1.0, 2.35, 8), darkRoofMat);
        cap.position.set(side * 2.55, 6.0, 0.55);
        const tip = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), goldMat);
        tip.position.set(side * 2.55, 7.25, 0.55);
        const banner = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.55), royalPlumMat);
        banner.position.set(side * 1.65, 2.45, 1.94);
        g.add(turret, cap, tip, banner);
        addWindow(g, side * 2.55, 3.2, 1.38, 0.34, 0.62);
      }
      addWindow(g, -0.95, 2.3, 1.92);
      addWindow(g, 0, 2.5, 1.92, 0.66, 1.15);
      addWindow(g, 0.95, 2.3, 1.92);
      addWindow(g, 0, 5.1, 1.44, 0.44, 0.84);

      const light = new THREE.PointLight('#f5bc62', 3.8, 16, 1.7);
      light.position.set(0, 3.9, 2.9);
      g.add(light);
      g.position.set(0, terrainHeight(0, -5.5), -5.5);
      registerLandmark('citadel', g, light);
    }

    // 2. Wishlist Atelier
    {
      const g = new THREE.Group();
      const body = new THREE.Mesh(new THREE.BoxGeometry(2.8, 1.9, 2.4), stoneMat);
      body.position.y = 0.95;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(2.3, 1.9, 4), darkRoofMat);
      roof.position.y = 2.82;
      roof.rotation.y = Math.PI / 4;
      const snowCap = new THREE.Mesh(new THREE.ConeGeometry(2.1, 0.72, 4), snowMat);
      snowCap.position.y = 3.45;
      snowCap.rotation.y = Math.PI / 4;
      g.add(body, roof, snowCap);
      addWindow(g, -0.68, 1.0, 1.22, 0.5, 0.58);
      addWindow(g, 0.68, 1.0, 1.22, 0.5, 0.58);
      const light = new THREE.PointLight('#ffaa4d', 2.5, 11, 1.8);
      light.position.set(0, 1.4, 2.2);
      g.add(light);
      g.position.set(-7.8, terrainHeight(-7.8, -0.8), -0.8);
      g.rotation.y = 0.42;
      registerLandmark('wishlist', g, light);
    }

    // 3. The Sealed Vault
    const vaultRings: THREE.Mesh[] = [];
    {
      const g = new THREE.Group();
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.9, 1.1, 10), stoneMat);
      plinth.position.y = 0.55;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.42, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.55),
        darkRoofMat,
      );
      dome.position.y = 1.65;
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.48), windowGlowMat);
      core.position.y = 2.8;
      const ring1 = new THREE.Mesh(new THREE.TorusGeometry(1.24, 0.055, 12, 48), goldMat);
      ring1.position.y = 2.8;
      const ring2 = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.045, 12, 40), goldMat);
      ring2.position.y = 2.8;
      ring2.rotation.x = Math.PI / 3;
      vaultRings.push(ring1, ring2);
      g.add(plinth, dome, core, ring1, ring2);
      const light = new THREE.PointLight('#f2c872', 2.9, 12, 1.7);
      light.position.set(0, 2.9, 1.8);
      g.add(light);
      g.position.set(7.8, terrainHeight(7.8, -0.8), -0.8);
      g.rotation.y = -0.4;
      registerLandmark('vault', g, light);
    }

    // 4. Messenger's Tower
    {
      const g = new THREE.Group();
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.08, 6.2, 8), stoneMat);
      shaft.position.y = 3.1;
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(1.12, 0.9, 0.5, 8), goldMat);
      crown.position.y = 6.25;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.22, 2.1, 8), darkRoofMat);
      roof.position.y = 7.45;
      const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 16), windowGlowMat);
      lantern.position.y = 6.5;
      g.add(shaft, crown, roof, lantern);
      addWindow(g, 0, 3.6, 0.96, 0.28, 0.65);
      addWindow(g, 0, 2.0, 1.02, 0.28, 0.6);
      const light = new THREE.PointLight('#ffd37c', 2.9, 14, 1.7);
      light.position.set(0, 6.5, 0.8);
      g.add(light);
      g.position.set(-11.2, terrainHeight(-11.2, -6.2), -6.2);
      registerLandmark('tower', g, light);
    }

    // 5. Starlight Conservatory (amethyst-glass royal dome)
    {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(2.05, 2.2, 0.55, 12), stoneMat);
      base.position.y = 0.27;
      const walls = new THREE.Mesh(new THREE.CylinderGeometry(1.85, 1.85, 2.0, 12), glassMat);
      walls.position.y = 1.5;
      const dome = new THREE.Mesh(
        new THREE.SphereGeometry(1.85, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
        glassMat,
      );
      dome.position.y = 2.5;
      const arch = new THREE.Mesh(new THREE.TorusGeometry(1.88, 0.06, 8, 36), goldMat);
      arch.position.y = 2.5;
      arch.rotation.x = Math.PI / 2;
      const heart = new THREE.Mesh(new THREE.OctahedronGeometry(0.42), windowGlowMat);
      heart.position.y = 1.8;
      g.add(base, walls, dome, arch, heart);
      const light = new THREE.PointLight('#c09ef5', 2.9, 13, 1.7);
      light.position.set(0, 2.1, 0.6);
      g.add(light);
      g.position.set(10.8, terrainHeight(10.8, -5.4), -5.4);
      registerLandmark('conservatory', g, light);
    }

    // 6. Sleighwright's Workshop
    {
      const g = new THREE.Group();
      const hall = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.45, 2.0), stoneMat);
      hall.position.y = 0.72;
      const roof = new THREE.Mesh(new THREE.ConeGeometry(1.9, 1.3, 4), darkRoofMat);
      roof.position.y = 2.05;
      roof.rotation.y = Math.PI / 4;
      const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.07, 1.8, 8), goldMat);
      lampPost.position.set(1.65, 0.9, 0.9);
      const lampBulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 12), windowGlowMat);
      lampBulb.position.set(1.65, 1.88, 0.9);
      g.add(hall, roof, lampPost, lampBulb);
      addWindow(g, -0.55, 0.75, 1.02, 0.44, 0.48);
      addWindow(g, 0.55, 0.75, 1.02, 0.44, 0.48);
      const light = new THREE.PointLight('#f5b459', 2.3, 9.5, 1.8);
      light.position.set(1.65, 2.0, 0.9);
      g.add(light);
      g.position.set(-3.2, terrainHeight(-3.2, 3.2), 3.2);
      g.rotation.y = 0.28;
      registerLandmark('workshop', g, light);
    }

    // Animated Royal White Horse & Cloaked Rider trotting along the oval promenade!
    const horseGroup = new THREE.Group();
    const horseBody = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.52, 1.28), horseCoatMat);
    horseBody.position.y = 0.95;
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.22, 0.58), royalPlumMat);
    saddle.position.y = 1.18;
    const saddleTrim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.06, 0.6), goldMat);
    saddleTrim.position.y = 1.09;
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.62, 0.34), horseCoatMat);
    neck.position.set(0, 1.32, 0.56);
    neck.rotation.x = 0.48;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.52), horseCoatMat);
    head.position.set(0, 1.56, 0.82);
    head.rotation.x = 0.22;
    const mane = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.52, 0.16), horseManeMat);
    mane.position.set(0, 1.42, 0.44);
    mane.rotation.x = 0.48;
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.68, 6), horseManeMat);
    tail.position.set(0, 0.86, -0.78);
    tail.rotation.x = -0.65;

    // Rider with royal plum cloak & glowing golden lantern
    const riderTorso = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.68, 7), royalPlumMat);
    riderTorso.position.set(0, 1.52, -0.02);
    const riderHead = new THREE.Mesh(new THREE.SphereGeometry(0.14, 12, 12), horseCoatMat);
    riderHead.position.set(0, 1.94, 0);
    const riderLantern = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), windowGlowMat);
    riderLantern.position.set(0.3, 1.55, 0.36);
    const riderLight = new THREE.PointLight('#ffd480', 2.4, 7.5, 1.8);
    riderLight.position.set(0.3, 1.6, 0.4);

    // Four articulated legs for smooth trotting gait
    const legGeo = new THREE.BoxGeometry(0.14, 0.72, 0.14);
    const legOffsets: Array<[number, number, number]> = [
      [-0.2, 0.68, 0.42],
      [0.2, 0.68, 0.42],
      [-0.2, 0.68, -0.42],
      [0.2, 0.68, -0.42],
    ];
    const horseLegs = legOffsets.map(([lx, ly, lz]) => {
      const pivot = new THREE.Group();
      pivot.position.set(lx, ly, lz);
      const mesh = new THREE.Mesh(legGeo, horseCoatMat);
      mesh.position.y = -0.32;
      pivot.add(mesh);
      horseGroup.add(pivot);
      return pivot;
    });

    horseGroup.add(
      horseBody,
      saddle,
      saddleTrim,
      neck,
      head,
      mane,
      tail,
      riderTorso,
      riderHead,
      riderLantern,
      riderLight,
    );
    horseGroup.scale.setScalar(0.95);
    scene.add(horseGroup);

    // Snow-dusted pine forest.
    const pineCoords: Array<[number, number, number]> = [
      [-14.5, -1.5, 1.25], [-13.2, 2.4, 1.05], [-10.8, 4.8, 0.95], [-6.2, -7.8, 1.3],
      [-3.8, -10.2, 1.5], [3.8, -10.4, 1.4], [6.4, -7.2, 1.2], [13.8, -0.5, 1.3],
      [12.4, 3.8, 1.0], [9.4, 6.2, 0.9], [-15.8, -9.8, 1.5], [15.4, -9.4, 1.45],
      [-5.4, -1.6, 0.85], [4.9, -2.1, 0.88], [3.6, 5.2, 0.78], [-8.8, -11.4, 1.35],
    ];
    for (const [px, pz, s] of pineCoords) {
      const tree = new THREE.Group();
      const trunk = new THREE.Mesh(
        new THREE.CylinderGeometry(0.12 * s, 0.18 * s, 0.9 * s, 6),
        new THREE.MeshStandardMaterial({ color: '#2b1e16', roughness: 0.95 }),
      );
      trunk.position.y = 0.45 * s;
      tree.add(trunk);
      for (let tier = 0; tier < 3; tier++) {
        const cone = new THREE.Mesh(
          new THREE.ConeGeometry((0.95 - tier * 0.24) * s, (1.45 - tier * 0.2) * s, 7),
          pineMat,
        );
        cone.position.y = (1.1 + tier * 0.78) * s;
        const frost = new THREE.Mesh(
          new THREE.ConeGeometry((0.68 - tier * 0.17) * s, 0.38 * s, 7),
          snowMat,
        );
        frost.position.y = (1.58 + tier * 0.78) * s;
        tree.add(cone, frost);
      }
      tree.position.set(px, terrainHeight(px, pz) - 0.1, pz);
      scene.add(tree);
    }

    // Mild, peaceful snowfall.
    const snowCount = 380;
    const snowPositions = new Float32Array(snowCount * 3);
    const snowSpeeds = new Float32Array(snowCount);
    const snowDrift = new Float32Array(snowCount);
    for (let i = 0; i < snowCount; i++) {
      snowPositions[i * 3] = (Math.random() - 0.5) * 44;
      snowPositions[i * 3 + 1] = Math.random() * 20;
      snowPositions[i * 3 + 2] = (Math.random() - 0.5) * 38;
      snowSpeeds[i] = 0.4 + Math.random() * 0.52;
      snowDrift[i] = Math.random() * Math.PI * 2;
    }
    const snowGeo = new THREE.BufferGeometry();
    snowGeo.setAttribute('position', new THREE.BufferAttribute(snowPositions, 3));

    const flakeCanvas = document.createElement('canvas');
    flakeCanvas.width = 32;
    flakeCanvas.height = 32;
    const fCtx = flakeCanvas.getContext('2d');
    if (fCtx) {
      const grad = fCtx.createRadialGradient(16, 16, 0, 16, 16, 15);
      grad.addColorStop(0, 'rgba(255,255,255,0.95)');
      grad.addColorStop(0.45, 'rgba(225,222,255,0.52)');
      grad.addColorStop(1, 'rgba(225,222,255,0)');
      fCtx.fillStyle = grad;
      fCtx.fillRect(0, 0, 32, 32);
    }
    const flakeTexture = new THREE.CanvasTexture(flakeCanvas);
    const snowPointsMat = new THREE.PointsMaterial({
      map: flakeTexture,
      size: 0.27,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(snowGeo, snowPointsMat));

    // Rising golden stardust motes above the Citadel (intensify as exchange day nears)
    const dustCount = 90;
    const dustPositions = new Float32Array(dustCount * 3);
    const dustSpeeds = new Float32Array(dustCount);
    for (let i = 0; i < dustCount; i++) {
      dustPositions[i * 3] = (Math.random() - 0.5) * 14;
      dustPositions[i * 3 + 1] = 1 + Math.random() * 14;
      dustPositions[i * 3 + 2] = -5.5 + (Math.random() - 0.5) * 10;
      dustSpeeds[i] = 0.25 + Math.random() * 0.4;
    }
    const dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));
    const dustMat = new THREE.PointsMaterial({
      color: '#f5d999',
      size: 0.2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    scene.add(new THREE.Points(dustGeo, dustMat));

    const pointer = new THREE.Vector2(0, 0);
    const raycaster = new THREE.Raycaster();
    const mouseNdc = new THREE.Vector2(-10, -10);
    let hoveredId: DestinationId | null = null;

    const handleMove = (e: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      mouseNdc.copy(pointer);
    };

    const handleClick = () => {
      if (!interactiveRef.current || targetDestRef.current !== 'overview') return;
      if (hoveredId && onSelectRef.current) onSelectRef.current(hoveredId);
    };

    renderer.domElement.addEventListener('pointermove', handleMove);
    renderer.domElement.addEventListener('click', handleClick);

    const handleResize = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const clock = new THREE.Clock();
    let frameId = 0;

    const desiredPos = new THREE.Vector3();
    const desiredLook = new THREE.Vector3();

    const animate = () => {
      frameId = window.requestAnimationFrame(animate);
      const dt = Math.min(clock.getDelta(), 0.05);
      const t = clock.elapsedTime;

      if (!prefersReducedMotion) {
        // Gentle mild snowfall
        const sArr = snowGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < snowCount; i++) {
          const idx = i * 3;
          sArr[idx + 1] -= snowSpeeds[i] * dt;
          sArr[idx] += Math.sin(t * 0.45 + snowDrift[i]) * 0.14 * dt;
          if (sArr[idx + 1] < -1) {
            sArr[idx + 1] = 19 + Math.random() * 2;
            sArr[idx] = (Math.random() - 0.5) * 44;
          }
        }
        snowGeo.attributes.position.needsUpdate = true;

        // Royal horse trotting gracefully around the courtyard promenade
        const horseAngle = t * 0.24;
        const hp = royalPathPoint(horseAngle);
        const hNext = royalPathPoint(horseAngle + 0.04);
        const trotBob = Math.abs(Math.sin(t * 5.2)) * 0.09;
        horseGroup.position.set(hp.x, hp.y + trotBob, hp.z);
        horseGroup.lookAt(hNext.x, hNext.y + trotBob, hNext.z);

        const stride = Math.sin(t * 5.2) * 0.42;
        horseLegs[0].rotation.x = stride;
        horseLegs[1].rotation.x = -stride;
        horseLegs[2].rotation.x = -stride;
        horseLegs[3].rotation.x = stride;
        tail.rotation.x = -0.65 + Math.sin(t * 4.0) * 0.14;

        // Vault rings, aurora & stars — gently brighten as exchange day approaches!
        const days = daysRef.current;
        const warmthFactor =
          days === null ? 0 : days <= 0 ? 1.0 : Math.max(0, 1 - days / 14);

        const dArr = dustGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < dustCount; i++) {
          const idx = i * 3;
          dArr[idx + 1] += dustSpeeds[i] * dt * (1 + warmthFactor * 0.6);
          if (dArr[idx + 1] > 15) {
            dArr[idx + 1] = 1 + Math.random() * 2;
            dArr[idx] = (Math.random() - 0.5) * 14;
          }
        }
        dustGeo.attributes.position.needsUpdate = true;
        dustMat.opacity = 0.2 + warmthFactor * 0.55;

        vaultRings[0].rotation.y = t * 0.36;
        vaultRings[1].rotation.z = -t * 0.28;
        aurora1.position.x = 5 + Math.sin(t * 0.12) * 2.2;
        aurora2.position.x = -6 - Math.sin(t * 0.1) * 1.8;
        auroraTealMat.opacity = 0.08 + warmthFactor * 0.08;
        auroraVioletMat.opacity = 0.08 + warmthFactor * 0.09 + Math.sin(t * 0.32) * 0.03;
        starMat.opacity = 0.74 + Math.sin(t * 0.7) * 0.1;
      } else {
        const hp = royalPathPoint(0.6);
        horseGroup.position.copy(hp);
      }

      if (interactiveRef.current && targetDestRef.current === 'overview') {
        raycaster.setFromCamera(mouseNdc, camera);
        const hits = raycaster.intersectObjects(pickableMeshes, false);
        const nextHover = (hits[0]?.object?.userData?.destinationId as DestinationId | undefined) ?? null;
        hoveredId = nextHover;
        renderer.domElement.style.cursor = nextHover ? 'pointer' : 'default';
      } else {
        hoveredId = null;
        renderer.domElement.style.cursor = 'default';
      }

      for (const lm of landmarks) {
        const isFocused = targetDestRef.current === lm.id || hoveredId === lm.id;
        const baseIntensity = lm.id === 'citadel' ? 3.8 : 2.5;
        const targetIntensity =
          baseIntensity + (isFocused ? 1.6 : 0) + (prefersReducedMotion ? 0 : Math.sin(t * 1.4 + lm.group.position.x) * 0.22);
        lm.light.intensity = THREE.MathUtils.lerp(lm.light.intensity, targetIntensity, 0.08);
      }

      // Riding-through zoom & subtle hoof-bob feel during destination transitions
      const camTarget = CAMERA_TARGETS[targetDestRef.current];
      transitionPulseRef.current = Math.max(0, transitionPulseRef.current - dt * 1.1);
      const rideBob =
        !prefersReducedMotion && transitionPulseRef.current > 0
          ? Math.sin(t * 10.5) * 0.18 * transitionPulseRef.current
          : 0;
      const swayX = targetDestRef.current === 'overview' && !prefersReducedMotion ? pointer.x * 1.45 : 0;
      const swayY = targetDestRef.current === 'overview' && !prefersReducedMotion ? pointer.y * 0.55 : 0;

      desiredPos.set(
        camTarget.pos[0] + swayX,
        camTarget.pos[1] + swayY + rideBob,
        camTarget.pos[2],
      );
      desiredLook.set(...camTarget.look);

      const lerpAlpha = prefersReducedMotion ? 1 : 0.048;
      camera.position.lerp(desiredPos, lerpAlpha);
      currentLook.lerp(desiredLook, lerpAlpha);
      camera.fov = THREE.MathUtils.lerp(
        camera.fov,
        camTarget.fov - transitionPulseRef.current * 4.5,
        0.06,
      );
      camera.updateProjectionMatrix();
      camera.lookAt(currentLook);

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(frameId);
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('pointermove', handleMove);
      renderer.domElement.removeEventListener('click', handleClick);
      flakeTexture.dispose();
      renderer.dispose();
    };
  }, []);

  if (webglFallback) {
    return (
      <div className="kingdom-fallback" aria-hidden="true">
        <div className="fallback-moon" />
      </div>
    );
  }

  return <div ref={containerRef} className="kingdom-canvas" aria-label="Animated 3D Royal Winter Kingdom" />;
}
