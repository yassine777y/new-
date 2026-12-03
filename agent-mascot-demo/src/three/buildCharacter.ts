import * as THREE from 'three';
import { createCharacterMaterials, type CharacterMaterialSet } from './materials';

export interface FaceRig {
  leftEyePivot: THREE.Group;
  rightEyePivot: THREE.Group;
  leftBrow: THREE.Mesh;
  rightBrow: THREE.Mesh;
  mouthMesh: THREE.Mesh;
  updateMouth: (smile: number, open: number, width: number, shiftX: number) => void;
}

export interface CharacterRig {
  root: THREE.Group;
  hipsPivot: THREE.Group;
  spinePivot: THREE.Group;
  neckPivot: THREE.Group;
  headPivot: THREE.Group;
  leftShoulderPivot: THREE.Group;
  leftElbowPivot: THREE.Group;
  leftWristPivot: THREE.Group;
  rightShoulderPivot: THREE.Group;
  rightElbowPivot: THREE.Group;
  rightWristPivot: THREE.Group;
  leftHipPivot: THREE.Group;
  leftKneePivot: THREE.Group;
  leftAnklePivot: THREE.Group;
  rightHipPivot: THREE.Group;
  rightKneePivot: THREE.Group;
  rightAnklePivot: THREE.Group;
  face: FaceRig;
  materials: CharacterMaterialSet;
  allMeshes: THREE.Mesh[];
  dispose: () => void;
}

interface LoftSlice {
  y: number;
  rx: number;
  rz: number;
  power?: number;
  zOffset?: number;
  xOffset?: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Evaluates a point on the stylized sculpted Convenience Kid head from unit sphere coords.
 * Shared by both the head geometry, hair shell, and face feature projection for seamless fit.
 */
function evalHeadPoint(nx: number, ny: number, nz: number, out = new THREE.Vector3()): THREE.Vector3 {
  // Base stylized wide-rounded head proportions
  let rx = 0.228;
  let ry = 0.198;
  let rz = 0.208;

  // Soft cheek fullness around lower-mid face
  const cheekBand = Math.exp(-Math.pow((ny + 0.16) / 0.36, 2));
  rx += 0.01 * cheekBand * (0.4 + 0.6 * Math.max(0, nz));

  // Gentle chin/jaw taper at bottom of head
  const jawTaper = smoothstep(-0.22, -0.88, ny);
  rx *= 1 - 0.13 * jawTaper;
  rz *= 1 - 0.1 * jawTaper;

  // Subtle cranium crown volume toward back-top
  const crownBack = smoothstep(-0.1, 0.7, ny) * smoothstep(0.2, -0.7, nz);
  rz += 0.012 * crownBack;
  ry += 0.008 * smoothstep(0.2, 0.95, ny);

  // Subtle clean vinyl-toy plane easing on front face so features sit cleanly
  const frontFlat = smoothstep(0.55, 0.98, nz) * Math.exp(-Math.pow(ny / 0.55, 2));
  rz -= 0.008 * frontFlat;

  out.set(nx * rx, ny * ry, nz * rz);
  return out;
}

/**
 * Returns approximate Z surface coordinate on the front face for a given (x, y) in head space.
 */
function evalFrontFaceZ(x: number, y: number): number {
  // Approximate normalized coords on front hemisphere
  const nx = clamp(x / 0.232, -0.92, 0.92);
  const ny = clamp(y / 0.202, -0.92, 0.92);
  const nzSq = Math.max(0.02, 1 - nx * nx - ny * ny);
  const nz = Math.sqrt(nzSq);
  const p = evalHeadPoint(nx, ny, nz);
  return p.z;
}

/**
 * Builds a closed lofted superellipse mesh from vertical profile slices.
 * Produces smooth organic clothing & limb silhouettes instead of raw primitives.
 */
function createLoftedGeometry(
  slices: LoftSlice[],
  radialSegments = 36,
  capBottom = true,
  capTop = true,
): THREE.BufferGeometry {
  const ringCount = slices.length;
  const cols = radialSegments + 1;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let r = 0; r < ringCount; r++) {
    const s = slices[r];
    const p = s.power ?? 2.0;
    const zOff = s.zOffset ?? 0;
    const xOff = s.xOffset ?? 0;
    const v = r / Math.max(1, ringCount - 1);

    for (let c = 0; c <= radialSegments; c++) {
      const u = c / radialSegments;
      const theta = u * Math.PI * 2;
      const cosT = Math.cos(theta);
      const sinT = Math.sin(theta);

      // Superellipse shaping for soft squircle cross-sections
      const exp = 2 / p;
      const sx = Math.sign(cosT) * Math.pow(Math.abs(cosT), exp);
      const sz = Math.sign(sinT) * Math.pow(Math.abs(sinT), exp);

      positions.push(xOff + sx * s.rx, s.y, zOff + sz * s.rz);
      uvs.push(u, v);
    }
  }

  for (let r = 0; r < ringCount - 1; r++) {
    for (let c = 0; c < radialSegments; c++) {
      const a = r * cols + c;
      const b = (r + 1) * cols + c;
      const d = (r + 1) * cols + (c + 1);
      const e = r * cols + (c + 1);
      indices.push(a, e, b);
      indices.push(e, d, b);
    }
  }

  if (capBottom) {
    const first = slices[0];
    const centerIdx = positions.length / 3;
    positions.push(first.xOffset ?? 0, first.y, first.zOffset ?? 0);
    uvs.push(0.5, 0);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(centerIdx, c, c + 1);
    }
  }

  if (capTop) {
    const last = slices[ringCount - 1];
    const base = (ringCount - 1) * cols;
    const centerIdx = positions.length / 3;
    positions.push(last.xOffset ?? 0, last.y, last.zOffset ?? 0);
    uvs.push(0.5, 1);
    for (let c = 0; c < radialSegments; c++) {
      indices.push(centerIdx, base + c + 1, base + c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function createSculptedHeadGeometry(): THREE.BufferGeometry {
  const geo = new THREE.SphereGeometry(1, 48, 36);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const out = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    evalHeadPoint(v.x, v.y, v.z, out);
    pos.setXYZ(i, out.x, out.y, out.z);
  }
  geo.computeVertexNormals();
  return geo;
}

/**
 * Analytical signed hairline mask matching Convenience Kid's crisp buzz-cut:
 * - Straight clean forehead line
 * - Crisp squared/rounded temples with neat sideburns in front of the ears
 * - Smooth arch around the ears
 * - Clean rounded nape across the back of the head
 */
function evalHairMask(nx: number, ny: number, nz: number): number {
  const absX = Math.abs(nx);

  // Front forehead horizontal line (~0.295) stepping down cleanly at temples (absX > 0.66)
  const templeDrop = smoothstep(0.62, 0.84, absX) * 0.25;
  const frontLine = 0.295 - templeDrop;

  // Back of head drops cleanly down to the nape (~ -0.42)
  const napeCurve = -0.41 - 0.06 * (1 - absX * absX);

  // Smooth transition from front hairline across sides to back hairline
  // Side temple line sits slightly forward of the ears (nz ~ 0.36)
  const frontToBack = smoothstep(0.42, -0.05, nz);
  let targetY = THREE.MathUtils.lerp(frontLine, napeCurve, frontToBack);

  // Carve a neat rounded arch right around the ear opening on each side
  const earDistX = (absX - 0.96) / 0.26;
  const earDistY = (ny + 0.1) / 0.23;
  const earDistZ = (nz + 0.02) / 0.25;
  const earEllipsoid = Math.sqrt(
    earDistX * earDistX * 0.4 + earDistY * earDistY + earDistZ * earDistZ,
  );
  const earCut = (1 - smoothstep(0.68, 1.06, earEllipsoid)) * smoothstep(0.65, 0.86, absX);

  // Combine height above hairline minus ear cutout
  let mask = ny - targetY;
  mask -= earCut * 0.42;

  return mask;
}

/**
 * Generates a plush, beveled, head-hugging hair cap shell with clean trimmed hairline topology.
 */
function createSculptedHairGeometry(): THREE.BufferGeometry {
  const segW = 84;
  const segH = 60;
  const baseGeo = new THREE.SphereGeometry(1, segW, segH);
  const basePos = baseGeo.attributes.position;
  const baseUv = baseGeo.attributes.uv;
  const baseIdx = baseGeo.index!;

  const vertexCount = basePos.count;
  const masks = new Float32Array(vertexCount);
  const displacedPos = new Float32Array(vertexCount * 3);
  const uvArr = new Float32Array(vertexCount * 2);

  const dir = new THREE.Vector3();
  const pt = new THREE.Vector3();

  for (let i = 0; i < vertexCount; i++) {
    dir.fromBufferAttribute(basePos, i).normalize();
    const mask = evalHairMask(dir.x, dir.y, dir.z);
    masks[i] = mask;

    evalHeadPoint(dir.x, dir.y, dir.z, pt);

    // Plush buzz-cut thickness inside hairline, smoothly beveling tucked slightly under head skin at border
    const bevel = smoothstep(-0.012, 0.048, mask);
    const thickness = THREE.MathUtils.lerp(-0.0035, 0.0155, bevel);

    // Slightly softer extra crown plushness
    const crownBoost = smoothstep(0.2, 0.9, dir.y) * 0.0035 * bevel;
    const totalOffset = thickness + crownBoost;

    displacedPos[i * 3] = pt.x + dir.x * totalOffset;
    displacedPos[i * 3 + 1] = pt.y + dir.y * totalOffset;
    displacedPos[i * 3 + 2] = pt.z + dir.z * totalOffset;

    uvArr[i * 2] = baseUv.getX(i);
    uvArr[i * 2 + 1] = baseUv.getY(i);
  }

  // Prune triangles outside hairline AND compact vertex buffer (zero orphan vertices for clean BBox & GLB)
  const remap = new Int32Array(vertexCount).fill(-1);
  const compactPositions: number[] = [];
  const compactUvs: number[] = [];
  const compactIndices: number[] = [];

  const getCompactIdx = (oldIdx: number): number => {
    let mapped = remap[oldIdx];
    if (mapped === -1) {
      mapped = compactPositions.length / 3;
      remap[oldIdx] = mapped;
      compactPositions.push(
        displacedPos[oldIdx * 3],
        displacedPos[oldIdx * 3 + 1],
        displacedPos[oldIdx * 3 + 2],
      );
      compactUvs.push(uvArr[oldIdx * 2], uvArr[oldIdx * 2 + 1]);
    }
    return mapped;
  };

  for (let i = 0; i < baseIdx.count; i += 3) {
    const a = baseIdx.getX(i);
    const b = baseIdx.getX(i + 1);
    const c = baseIdx.getX(i + 2);
    if (masks[a] > -0.025 || masks[b] > -0.025 || masks[c] > -0.025) {
      compactIndices.push(getCompactIdx(a), getCompactIdx(b), getCompactIdx(c));
    }
  }

  baseGeo.dispose();

  const hairGeo = new THREE.BufferGeometry();
  hairGeo.setAttribute('position', new THREE.Float32BufferAttribute(compactPositions, 3));
  hairGeo.setAttribute('uv', new THREE.Float32BufferAttribute(compactUvs, 2));
  hairGeo.setIndex(compactIndices);
  hairGeo.computeVertexNormals();
  return hairGeo;
}

/**
 * Builds a stylized sculpted ear with inner concha indentation + two faceted white hexagonal stud earrings.
 */
function createEarAssembly(
  side: -1 | 1,
  materials: CharacterMaterialSet,
  allMeshes: THREE.Mesh[],
): THREE.Group {
  const earGroup = new THREE.Group();
  earGroup.name = side === -1 ? 'LeftEar' : 'RightEar';

  // Sculpted rounded stylized ear cup
  const outerGeo = new THREE.SphereGeometry(0.047, 24, 20);
  outerGeo.scale(0.68, 1.06, 0.85);
  const outerPos = outerGeo.attributes.position;
  for (let i = 0; i < outerPos.count; i++) {
    const x = outerPos.getX(i);
    const y = outerPos.getY(i);
    const z = outerPos.getZ(i);
    // Gentle inner concha dimple on the front face of the ear
    const radial = Math.sqrt(Math.pow(x * 0.9, 2) + Math.pow((y - 0.002) * 0.95, 2));
    if (z > 0.01 && radial < 0.028) {
      const dent = (1 - smoothstep(0.005, 0.028, radial)) * 0.012;
      outerPos.setZ(i, z - dent);
    }
  }
  outerGeo.computeVertexNormals();

  const earMesh = new THREE.Mesh(outerGeo, materials.skin);
  earMesh.castShadow = true;
  earMesh.receiveShadow = true;
  earGroup.add(earMesh);
  allMeshes.push(earMesh);

  // Iconic double white faceted hexagonal stud earrings on the lower ear lobe (per Details closeup)
  const studShape = new THREE.Shape();
  const hexRadius = 0.0135;
  for (let i = 0; i < 6; i++) {
    const angle = (i / 6) * Math.PI * 2 + Math.PI / 6;
    const px = Math.cos(angle) * hexRadius;
    const py = Math.sin(angle) * hexRadius;
    if (i === 0) studShape.moveTo(px, py);
    else studShape.lineTo(px, py);
  }
  studShape.closePath();

  const studGeo = new THREE.ExtrudeGeometry(studShape, {
    depth: 0.0085,
    bevelEnabled: true,
    bevelThickness: 0.0032,
    bevelSize: 0.0025,
    bevelSegments: 2,
  });
  studGeo.center();

  const stud1 = new THREE.Mesh(studGeo, materials.earring);
  stud1.name = side === -1 ? 'LeftEarringOuter' : 'RightEarringOuter';
  stud1.position.set(side * 0.022, -0.036, 0.024);
  stud1.rotation.set(0.1, side * 0.28, 0.06);
  stud1.castShadow = true;
  earGroup.add(stud1);
  allMeshes.push(stud1);

  const stud2 = new THREE.Mesh(studGeo, materials.earring);
  stud2.name = side === -1 ? 'LeftEarringInner' : 'RightEarringInner';
  stud2.scale.setScalar(0.9);
  stud2.position.set(side * -0.001, -0.044, 0.029);
  stud2.rotation.set(0.12, side * 0.18, -0.08);
  stud2.castShadow = true;
  earGroup.add(stud2);
  allMeshes.push(stud2);

  earGroup.position.set(side * 0.223, -0.022, -0.006);
  earGroup.rotation.set(0, side * -0.16, side * -0.06);

  return earGroup;
}

/**
 * Creates a zero-allocation parametric 3D morphable mouth conformed to the head contour.
 * Morphs seamlessly between flat neutral bar, smile arc, frown arc, offset thinking purse,
 * and open talking mouth shapes.
 */
function createMorphableMouth(
  materials: CharacterMaterialSet,
  allMeshes: THREE.Mesh[],
): {
  mesh: THREE.Mesh;
  updateMouth: (smile: number, open: number, width: number, shiftX: number) => void;
} {
  const segU = 28;
  const segV = 14;
  const cols = segV + 1;
  const vertexCount = (segU + 1) * cols;
  const positions = new Float32Array(vertexCount * 3);
  const indices: number[] = [];

  for (let u = 0; u < segU; u++) {
    for (let v = 0; v < segV; v++) {
      const a = u * cols + v;
      const b = (u + 1) * cols + v;
      const c = (u + 1) * cols + (v + 1);
      const d = u * cols + (v + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, materials.browMouth);
  mesh.name = 'Mouth';
  allMeshes.push(mesh);

  const baseY = -0.088;

  const updateMouth = (smile: number, open: number, width: number, shiftX: number) => {
    const halfWidth = 0.036 * clamp(width, 0.45, 1.4);
    const clampedOpen = clamp(open, 0, 1);
    const clampedSmile = clamp(smile, -1, 1);
    const posAttr = geo.attributes.position as THREE.BufferAttribute;
    const arr = posAttr.array as Float32Array;

    let ptr = 0;
    for (let iu = 0; iu <= segU; iu++) {
      const u = iu / segU;
      const t = u * 2 - 1; // -1..1
      const x = shiftX + t * halfWidth;

      // Smooth parabolic curve for smile/frown
      const curveLift = clampedSmile * 0.017 * (t * t - 0.38);
      const centerY = baseY + curveLift;

      // Rounded pill/capsule taper at corners
      const edgeFalloff = Math.sqrt(Math.max(0.0, 1 - t * t));
      const tipSoft = Math.pow(edgeFalloff, 0.55);

      const baseHalfH = 0.0066 * tipSoft;
      const openHalfH = clampedOpen * 0.022 * Math.pow(edgeFalloff, 0.65);

      // When smiling & open, flatten upper lip slightly and open lower jaw down for stylized D-smile
      const topHalfH = baseHalfH + openHalfH * (clampedSmile > 0.15 ? 0.35 : 0.72);
      const botHalfH = baseHalfH + openHalfH * (clampedSmile > 0.15 ? 1.15 : 0.95);
      const depthRadius = (0.0062 + clampedOpen * 0.0025) * tipSoft;

      for (let iv = 0; iv <= segV; iv++) {
        const phi = (iv / segV) * Math.PI * 2;
        const sinP = Math.sin(phi);
        const cosP = Math.cos(phi);

        const yOffset = sinP >= 0 ? sinP * topHalfH : sinP * botHalfH;
        const py = centerY + yOffset;
        const surfaceZ = evalFrontFaceZ(x, py);
        const pz = surfaceZ + 0.0038 + cosP * depthRadius;

        arr[ptr++] = x;
        arr[ptr++] = py;
        arr[ptr++] = pz;
      }
    }

    posAttr.needsUpdate = true;
    geo.computeVertexNormals();
  };

  // Initialize to iconic relaxed neutral bar matching reference
  updateMouth(0, 0, 1, 0);

  return { mesh, updateMouth };
}

/**
 * Builds the minimalist stylized face rig: eyes, thick brows, subtle nose, and morphable 3D mouth.
 */
function createFaceRig(
  materials: CharacterMaterialSet,
  allMeshes: THREE.Mesh[],
): { group: THREE.Group; rig: FaceRig } {
  const faceGroup = new THREE.Group();
  faceGroup.name = 'FaceRig';

  // Eyes: sleek rounded dark eyes recessed slightly onto the front face contour
  const eyeGeo = new THREE.SphereGeometry(0.0215, 24, 18);
  eyeGeo.scale(1.02, 0.94, 0.42);
  eyeGeo.computeVertexNormals();

  const createEye = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.name = side === -1 ? 'LeftEyePivot' : 'RightEyePivot';
    const ex = side * 0.072;
    const ey = -0.018;
    const ez = evalFrontFaceZ(ex, ey) + 0.0025;
    pivot.position.set(ex, ey, ez);
    pivot.rotation.y = side * 0.24;

    const eyeMesh = new THREE.Mesh(eyeGeo, materials.eye);
    eyeMesh.name = side === -1 ? 'LeftEye' : 'RightEye';
    pivot.add(eyeMesh);
    allMeshes.push(eyeMesh);

    return pivot;
  };

  const leftEyePivot = createEye(-1);
  const rightEyePivot = createEye(1);
  faceGroup.add(leftEyePivot, rightEyePivot);

  // Eyebrows: clean thick rounded horizontal capsule bars conforming gently to forehead curvature
  const browGeo = new THREE.CapsuleGeometry(0.0082, 0.038, 8, 16);
  browGeo.rotateZ(Math.PI / 2);
  browGeo.scale(1, 0.92, 0.56);
  browGeo.computeVertexNormals();

  const createBrow = (side: -1 | 1): THREE.Mesh => {
    const bx = side * 0.072;
    const by = 0.003; // Sits closely atop the upper eye in neutral for the cool reference expression
    const bz = evalFrontFaceZ(bx, by) + 0.0068;
    const brow = new THREE.Mesh(browGeo, materials.browMouth);
    brow.name = side === -1 ? 'LeftBrow' : 'RightBrow';
    brow.position.set(bx, by, bz);
    brow.rotation.y = side * 0.24;
    brow.castShadow = false;
    allMeshes.push(brow);
    return brow;
  };

  const leftBrow = createBrow(-1);
  const rightBrow = createBrow(1);
  faceGroup.add(leftBrow, rightBrow);

  // Minimalist subtle nose contour smoothly matching skin tone
  const noseGeo = new THREE.SphereGeometry(0.0155, 20, 16);
  noseGeo.scale(1.15, 0.72, 0.65);
  noseGeo.computeVertexNormals();
  const noseMesh = new THREE.Mesh(noseGeo, materials.skin);
  noseMesh.name = 'Nose';
  const noseY = -0.047;
  noseMesh.position.set(0, noseY, evalFrontFaceZ(0, noseY) + 0.0035);
  noseMesh.receiveShadow = true;
  faceGroup.add(noseMesh);
  allMeshes.push(noseMesh);

  // Dynamic morphable 3D mouth
  const mouth = createMorphableMouth(materials, allMeshes);
  faceGroup.add(mouth.mesh);

  return {
    group: faceGroup,
    rig: {
      leftEyePivot,
      rightEyePivot,
      leftBrow,
      rightBrow,
      mouthMesh: mouth.mesh,
      updateMouth: mouth.updateMouth,
    },
  };
}

/**
 * Creates a sculpted stylized hand (rounded palm + thumb + grouped fingers contour).
 */
function createSculptedHand(
  side: -1 | 1,
  materials: CharacterMaterialSet,
  allMeshes: THREE.Mesh[],
): THREE.Group {
  const hand = new THREE.Group();
  hand.name = side === -1 ? 'LeftHand' : 'RightHand';

  // Smooth lofted stylized palm & softly tapered finger silhouette
  const palmGeo = createLoftedGeometry(
    [
      { y: 0.008, rx: 0.032, rz: 0.028, power: 2.2 },
      { y: -0.022, rx: 0.04, rz: 0.028, power: 2.4 },
      { y: -0.056, rx: 0.042, rz: 0.026, power: 2.4 },
      { y: -0.088, rx: 0.034, rz: 0.021, power: 2.2 },
      { y: -0.104, rx: 0.016, rz: 0.011, power: 2.0 },
    ],
    24,
    true,
    true,
  );
  const palmMesh = new THREE.Mesh(palmGeo, materials.skin);
  palmMesh.castShadow = true;
  palmMesh.receiveShadow = true;
  hand.add(palmMesh);
  allMeshes.push(palmMesh);

  // Sculpted thumb positioned on the inner-front edge of the hand
  const thumbGeo = new THREE.CapsuleGeometry(0.0145, 0.028, 10, 14);
  const thumbMesh = new THREE.Mesh(thumbGeo, materials.skin);
  thumbMesh.position.set(-side * 0.034, -0.042, 0.015);
  thumbMesh.rotation.set(0.24, 0, side * -0.52);
  thumbMesh.castShadow = true;
  thumbMesh.receiveShadow = true;
  hand.add(thumbMesh);
  allMeshes.push(thumbMesh);

  return hand;
}

/**
 * Builds a complete sculpted orange-and-white sneaker with white rubber midsole,
 * white toe cap, orange canvas upper, tongue, inner collar, and 4 white shoelaces.
 */
function createSneakerAssembly(
  side: -1 | 1,
  materials: CharacterMaterialSet,
  allMeshes: THREE.Mesh[],
): THREE.Group {
  const shoe = new THREE.Group();
  shoe.name = side === -1 ? 'LeftSneaker' : 'RightSneaker';

  // Helper to build a clean rounded sneaker sole footprint shape
  const makeSoleShape = (halfW: number, backZ: number, frontZ: number) => {
    const s = new THREE.Shape();
    // Shape in XY where X = width, Y = length (+Y maps to +Z forward after rotateX)
    const rBack = halfW * 0.88;
    const rFront = halfW * 0.96;
    s.moveTo(-rBack, backZ + rBack);
    s.absarc(0, backZ + rBack, rBack, Math.PI, Math.PI * 2, false);
    s.quadraticCurveTo(halfW * 1.04, (backZ + frontZ) * 0.45, rFront, frontZ - rFront);
    s.absarc(0, frontZ - rFront, rFront, 0, Math.PI, false);
    s.quadraticCurveTo(-halfW * 1.02, (backZ + frontZ) * 0.45, -rBack, backZ + rBack);
    return s;
  };

  // Clean orientation: rotateX(+Math.PI/2) maps shape (x, y, z_extrude) -> (x, -z_extrude, y),
  // so shape +Y directly maps to world +Z (toes pointing forward) with valid outward normals.
  const buildExtrudedSole = (
    halfW: number,
    backZ: number,
    frontZ: number,
    height: number,
    bevel: number,
  ): THREE.BufferGeometry => {
    const shape = makeSoleShape(halfW, backZ, frontZ);
    const g = new THREE.ExtrudeGeometry(shape, {
      depth: height,
      bevelEnabled: true,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 3,
      curveSegments: 24,
    });
    g.rotateX(Math.PI / 2);
    g.translate(0, height + bevel, 0);
    g.computeVertexNormals();
    return g;
  };

  // 1. Outsole (y = 0 -> 0.009)
  const outsoleCleanGeo = buildExtrudedSole(0.063, -0.092, 0.162, 0.006, 0.0018);
  const outsole = new THREE.Mesh(outsoleCleanGeo, materials.shoeOutsole);
  outsole.castShadow = true;
  outsole.receiveShadow = true;
  shoe.add(outsole);
  allMeshes.push(outsole);

  // 2. Thick crisp white rubber midsole (y = 0.009 -> 0.044)
  const midsoleGeo = buildExtrudedSole(0.065, -0.095, 0.166, 0.031, 0.003);
  const midsole = new THREE.Mesh(midsoleGeo, materials.shoeRubber);
  midsole.position.y = 0.008;
  midsole.castShadow = true;
  midsole.receiveShadow = true;
  shoe.add(midsole);
  allMeshes.push(midsole);

  // 3. Sculpted orange canvas shoe upper (y = 0.040 -> 0.122)
  const upperGeo = createLoftedGeometry(
    [
      { y: 0.038, rx: 0.061, rz: 0.124, power: 2.3, zOffset: 0.033 },
      { y: 0.058, rx: 0.058, rz: 0.118, power: 2.3, zOffset: 0.028 },
      { y: 0.082, rx: 0.053, rz: 0.098, power: 2.2, zOffset: 0.012 },
      { y: 0.106, rx: 0.047, rz: 0.066, power: 2.1, zOffset: -0.018 },
      { y: 0.124, rx: 0.043, rz: 0.052, power: 2.0, zOffset: -0.026 },
    ],
    32,
    false,
    true,
  );
  const upper = new THREE.Mesh(upperGeo, materials.shoeUpper);
  upper.castShadow = true;
  upper.receiveShadow = true;
  shoe.add(upper);
  allMeshes.push(upper);

  // 4. Crisp white rubber toe cap curving smoothly over the sneaker nose
  const toeCapGeo = new THREE.SphereGeometry(0.058, 28, 18, 0, Math.PI * 2, 0, Math.PI * 0.52);
  toeCapGeo.scale(1.02, 0.72, 1.05);
  toeCapGeo.computeVertexNormals();
  const toeCap = new THREE.Mesh(toeCapGeo, materials.shoeRubber);
  toeCap.position.set(0, 0.039, 0.104);
  toeCap.castShadow = true;
  toeCap.receiveShadow = true;
  shoe.add(toeCap);
  allMeshes.push(toeCap);

  // 5. Sculpted orange shoe tongue peeking up behind the laces
  const tongueGeo = new THREE.CapsuleGeometry(0.026, 0.032, 8, 16);
  tongueGeo.scale(1.22, 1.0, 0.42);
  tongueGeo.computeVertexNormals();
  const tongue = new THREE.Mesh(tongueGeo, materials.shoeUpper);
  tongue.position.set(0, 0.105, 0.038);
  tongue.rotation.x = -0.58;
  tongue.castShadow = true;
  shoe.add(tongue);
  allMeshes.push(tongue);

  // 6. Dark inner collar liner filling the ankle top cleanly
  const linerGeo = new THREE.CylinderGeometry(0.039, 0.041, 0.024, 24);
  const liner = new THREE.Mesh(linerGeo, materials.shoeLiner);
  liner.position.set(0, 0.118, -0.024);
  shoe.add(liner);
  allMeshes.push(liner);

  // 7. 4 crisp arched white shoelaces across the orange vamp
  for (let i = 0; i < 4; i++) {
    const t = i / 3;
    const z = 0.092 - t * 0.046;
    const y = 0.078 + t * 0.025;
    const halfSpan = 0.035 - t * 0.003;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-halfSpan, y - 0.005, z),
      new THREE.Vector3(-halfSpan * 0.4, y + 0.004, z + 0.005),
      new THREE.Vector3(halfSpan * 0.4, y + 0.004, z + 0.005),
      new THREE.Vector3(halfSpan, y - 0.005, z),
    ]);
    const laceGeo = new THREE.TubeGeometry(curve, 14, 0.0046, 8, false);
    const lace = new THREE.Mesh(laceGeo, materials.shoeRubber);
    lace.castShadow = true;
    shoe.add(lace);
    allMeshes.push(lace);
  }

  // Slight natural outward toe angle (+rotY turns +Z toward +X)
  shoe.rotation.y = side * 0.07;

  return shoe;
}

/**
 * Builds the complete stylized 3D Convenience Kid character with clean topology,
 * hierarchical animation pivots, sculpted face & hair, and PBR matte materials.
 */
export function buildConvenienceKidCharacter(): CharacterRig {
  const materials = createCharacterMaterials();
  const allMeshes: THREE.Mesh[] = [];

  const root = new THREE.Group();
  root.name = 'ConvenienceKidRoot';

  // --- HIPS / PELVIS (center of mass at y = 0.67) ---
  const hipsPivot = new THREE.Group();
  hipsPivot.name = 'HipsPivot';
  hipsPivot.position.set(0, 0.67, 0);
  root.add(hipsPivot);

  // Baggy black pants upper pelvis / waistband block
  const pelvisGeo = createLoftedGeometry(
    [
      { y: -0.15, rx: 0.174, rz: 0.106, power: 2.5 },
      { y: -0.08, rx: 0.178, rz: 0.11, power: 2.5 },
      { y: 0.0, rx: 0.172, rz: 0.106, power: 2.5 },
      { y: 0.045, rx: 0.158, rz: 0.098, power: 2.4 },
    ],
    36,
    true,
    true,
  );
  const pelvisMesh = new THREE.Mesh(pelvisGeo, materials.pants);
  pelvisMesh.name = 'PantsPelvis';
  pelvisMesh.castShadow = true;
  pelvisMesh.receiveShadow = true;
  hipsPivot.add(pelvisMesh);
  allMeshes.push(pelvisMesh);

  // --- LEGS & SNEAKERS ---
  const buildLeg = (side: -1 | 1) => {
    const hipPivot = new THREE.Group();
    hipPivot.name = side === -1 ? 'LeftHipPivot' : 'RightHipPivot';
    hipPivot.position.set(side * 0.094, -0.09, 0);
    hipsPivot.add(hipPivot);

    // Upper baggy trouser thigh segment (y = +0.04 down to -0.27)
    const thighGeo = createLoftedGeometry(
      [
        { y: -0.26, rx: 0.082, rz: 0.086, power: 2.3 },
        { y: -0.13, rx: 0.084, rz: 0.088, power: 2.3 },
        { y: 0.01, rx: 0.086, rz: 0.09, power: 2.3 },
        { y: 0.055, rx: 0.072, rz: 0.076, power: 2.2 },
      ],
      32,
      true,
      true,
    );
    const thighMesh = new THREE.Mesh(thighGeo, materials.pants);
    thighMesh.name = side === -1 ? 'LeftPantThigh' : 'RightPantThigh';
    thighMesh.castShadow = true;
    thighMesh.receiveShadow = true;
    hipPivot.add(thighMesh);
    allMeshes.push(thighMesh);

    // Knee pivot (world y = 0.34)
    const kneePivot = new THREE.Group();
    kneePivot.name = side === -1 ? 'LeftKneePivot' : 'RightKneePivot';
    kneePivot.position.set(0, -0.24, 0);
    hipPivot.add(kneePivot);

    // Smooth knee cap join so bending knees stays completely seamless
    const kneeCapGeo = new THREE.SphereGeometry(0.081, 24, 18);
    kneeCapGeo.scale(1.0, 0.92, 1.04);
    kneeCapGeo.computeVertexNormals();
    const kneeCapMesh = new THREE.Mesh(kneeCapGeo, materials.pants);
    kneeCapMesh.castShadow = true;
    kneeCapMesh.receiveShadow = true;
    kneePivot.add(kneeCapMesh);
    allMeshes.push(kneeCapMesh);

    // Lower wide-leg trouser shin draping cleanly over sneaker collar (y = 0 down to -0.245 -> world y = 0.095)
    const shinGeo = createLoftedGeometry(
      [
        { y: -0.248, rx: 0.088, rz: 0.092, power: 2.3 },
        { y: -0.236, rx: 0.09, rz: 0.094, power: 2.3 },
        { y: -0.12, rx: 0.085, rz: 0.088, power: 2.3 },
        { y: 0.01, rx: 0.082, rz: 0.085, power: 2.3 },
      ],
      32,
      true,
      false,
    );
    const shinMesh = new THREE.Mesh(shinGeo, materials.pants);
    shinMesh.name = side === -1 ? 'LeftPantShin' : 'RightPantShin';
    shinMesh.castShadow = true;
    shinMesh.receiveShadow = true;
    kneePivot.add(shinMesh);
    allMeshes.push(shinMesh);

    // Ankle / Sneaker pivot positioned precisely so sneaker outsole rests at world y = 0.000
    const anklePivot = new THREE.Group();
    anklePivot.name = side === -1 ? 'LeftAnklePivot' : 'RightAnklePivot';
    anklePivot.position.set(0, -0.34, 0);
    kneePivot.add(anklePivot);

    const sneaker = createSneakerAssembly(side, materials, allMeshes);
    anklePivot.add(sneaker);

    return { hipPivot, kneePivot, anklePivot };
  };

  const leftLeg = buildLeg(-1);
  const rightLeg = buildLeg(1);

  // --- SPINE / ORANGE T-SHIRT TORSO ---
  const spinePivot = new THREE.Group();
  spinePivot.name = 'SpinePivot';
  spinePivot.position.set(0, 0.01, 0);
  hipsPivot.add(spinePivot);

  // Sculpted streetwear orange T-shirt torso (world y = 0.655 to 1.125)
  const torsoGeo = createLoftedGeometry(
    [
      { y: -0.025, rx: 0.184, rz: 0.114, power: 2.6 },
      { y: 0.005, rx: 0.188, rz: 0.116, power: 2.6 },
      { y: 0.11, rx: 0.18, rz: 0.114, power: 2.5 },
      { y: 0.24, rx: 0.186, rz: 0.118, power: 2.5 },
      { y: 0.36, rx: 0.194, rz: 0.114, power: 2.4 },
      { y: 0.422, rx: 0.162, rz: 0.098, power: 2.3 },
      { y: 0.448, rx: 0.088, rz: 0.072, power: 2.1 },
    ],
    44,
    true,
    true,
  );
  const torsoMesh = new THREE.Mesh(torsoGeo, materials.shirt);
  torsoMesh.name = 'OrangeTShirtTorso';
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  spinePivot.add(torsoMesh);
  allMeshes.push(torsoMesh);

  // Subtle ribbed crew-neck collar ring on orange T-shirt
  const collarGeo = new THREE.TorusGeometry(0.074, 0.015, 14, 32);
  collarGeo.rotateX(Math.PI / 2);
  collarGeo.scale(1.06, 1.0, 0.92);
  collarGeo.computeVertexNormals();
  const collarMesh = new THREE.Mesh(collarGeo, materials.shirt);
  collarMesh.name = 'ShirtCollar';
  collarMesh.position.set(0, 0.438, 0.004);
  collarMesh.castShadow = true;
  collarMesh.receiveShadow = true;
  spinePivot.add(collarMesh);
  allMeshes.push(collarMesh);

  // --- NECK & OVERSIZED STYLIZED HEAD ---
  const neckPivot = new THREE.Group();
  neckPivot.name = 'NeckPivot';
  neckPivot.position.set(0, 0.44, 0);
  spinePivot.add(neckPivot);

  const neckGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.13, 28);
  const neckMesh = new THREE.Mesh(neckGeo, materials.skin);
  neckMesh.name = 'Neck';
  neckMesh.position.y = 0.045;
  neckMesh.castShadow = true;
  neckMesh.receiveShadow = true;
  neckPivot.add(neckMesh);
  allMeshes.push(neckMesh);

  // Head pivot centered cleanly at world y = 1.37
  const headPivot = new THREE.Group();
  headPivot.name = 'HeadPivot';
  headPivot.position.set(0, 0.25, 0);
  neckPivot.add(headPivot);

  const headGeo = createSculptedHeadGeometry();
  const headMesh = new THREE.Mesh(headGeo, materials.skin);
  headMesh.name = 'Head';
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headPivot.add(headMesh);
  allMeshes.push(headMesh);

  const hairGeo = createSculptedHairGeometry();
  const hairMesh = new THREE.Mesh(hairGeo, materials.hair);
  hairMesh.name = 'HairCap';
  hairMesh.castShadow = true;
  hairMesh.receiveShadow = true;
  headPivot.add(hairMesh);
  allMeshes.push(hairMesh);

  // Ears + Iconic double white hexagonal earrings
  const leftEar = createEarAssembly(-1, materials, allMeshes);
  const rightEar = createEarAssembly(1, materials, allMeshes);
  headPivot.add(leftEar, rightEar);

  // Minimalist expressive face rig
  const { group: faceGroup, rig: faceRig } = createFaceRig(materials, allMeshes);
  headPivot.add(faceGroup);

  // --- ARMS (Orange Short Sleeve + Black Ribbed Cuff + Cream Long Undershirt Sleeve + Hand) ---
  const buildArm = (side: -1 | 1) => {
    const shoulderPivot = new THREE.Group();
    shoulderPivot.name = side === -1 ? 'LeftShoulderPivot' : 'RightShoulderPivot';
    shoulderPivot.position.set(side * 0.198, 0.376, 0);
    spinePivot.add(shoulderPivot);

    // Rounded orange shoulder dome seamlessly connecting arm into T-shirt torso
    const shoulderCapGeo = new THREE.SphereGeometry(0.064, 24, 20);
    shoulderCapGeo.scale(1.02, 1.0, 1.04);
    shoulderCapGeo.computeVertexNormals();
    const shoulderCap = new THREE.Mesh(shoulderCapGeo, materials.shirt);
    shoulderCap.name = side === -1 ? 'LeftShoulderCap' : 'RightShoulderCap';
    shoulderCap.castShadow = true;
    shoulderCap.receiveShadow = true;
    shoulderPivot.add(shoulderCap);
    allMeshes.push(shoulderCap);

    // Sculpted orange short sleeve extending down upper arm
    const shortSleeveGeo = createLoftedGeometry(
      [
        { y: -0.145, rx: 0.056, rz: 0.056, power: 2.1 },
        { y: -0.075, rx: 0.06, rz: 0.06, power: 2.1 },
        { y: 0.0, rx: 0.063, rz: 0.064, power: 2.1 },
      ],
      28,
      true,
      false,
    );
    const shortSleeve = new THREE.Mesh(shortSleeveGeo, materials.shirt);
    shortSleeve.name = side === -1 ? 'LeftShortSleeve' : 'RightShortSleeve';
    shortSleeve.castShadow = true;
    shortSleeve.receiveShadow = true;
    shoulderPivot.add(shortSleeve);
    allMeshes.push(shortSleeve);

    // Signature matte black ribbed cuff band trimming the orange short sleeve!
    const cuffGeo = createLoftedGeometry(
      [
        { y: -0.168, rx: 0.057, rz: 0.057, power: 2.1 },
        { y: -0.154, rx: 0.0595, rz: 0.0595, power: 2.1 },
        { y: -0.138, rx: 0.0585, rz: 0.0585, power: 2.1 },
      ],
      28,
      true,
      true,
    );
    const cuffMesh = new THREE.Mesh(cuffGeo, materials.shirtCuff);
    cuffMesh.name = side === -1 ? 'LeftSleeveCuff' : 'RightSleeveCuff';
    cuffMesh.castShadow = true;
    cuffMesh.receiveShadow = true;
    shoulderPivot.add(cuffMesh);
    allMeshes.push(cuffMesh);

    // Upper segment of cream/beige long-sleeve undershirt emerging from beneath the black cuff
    const upperCreamGeo = createLoftedGeometry(
      [
        { y: -0.23, rx: 0.044, rz: 0.044, power: 2.0 },
        { y: -0.19, rx: 0.047, rz: 0.047, power: 2.0 },
        { y: -0.145, rx: 0.048, rz: 0.048, power: 2.0 },
      ],
      24,
      false,
      false,
    );
    const upperCream = new THREE.Mesh(upperCreamGeo, materials.sleeve);
    upperCream.name = side === -1 ? 'LeftUpperUndersleeve' : 'RightUpperUndersleeve';
    upperCream.castShadow = true;
    upperCream.receiveShadow = true;
    shoulderPivot.add(upperCream);
    allMeshes.push(upperCream);

    // Elbow pivot
    const elbowPivot = new THREE.Group();
    elbowPivot.name = side === -1 ? 'LeftElbowPivot' : 'RightElbowPivot';
    elbowPivot.position.set(0, -0.228, 0);
    shoulderPivot.add(elbowPivot);

    // Smooth cream elbow joint sphere
    const elbowJointGeo = new THREE.SphereGeometry(0.0445, 20, 16);
    const elbowJoint = new THREE.Mesh(elbowJointGeo, materials.sleeve);
    elbowJoint.castShadow = true;
    elbowJoint.receiveShadow = true;
    elbowPivot.add(elbowJoint);
    allMeshes.push(elbowJoint);

    // Cream forearm long sleeve tapering cleanly to wrist cuff
    const forearmGeo = createLoftedGeometry(
      [
        { y: -0.205, rx: 0.039, rz: 0.037, power: 2.1 },
        { y: -0.192, rx: 0.041, rz: 0.039, power: 2.1 },
        { y: -0.10, rx: 0.043, rz: 0.042, power: 2.0 },
        { y: 0.0, rx: 0.044, rz: 0.044, power: 2.0 },
      ],
      24,
      true,
      false,
    );
    const forearmMesh = new THREE.Mesh(forearmGeo, materials.sleeve);
    forearmMesh.name = side === -1 ? 'LeftForearmSleeve' : 'RightForearmSleeve';
    forearmMesh.castShadow = true;
    forearmMesh.receiveShadow = true;
    elbowPivot.add(forearmMesh);
    allMeshes.push(forearmMesh);

    // Wrist pivot + Sculpted hand
    const wristPivot = new THREE.Group();
    wristPivot.name = side === -1 ? 'LeftWristPivot' : 'RightWristPivot';
    wristPivot.position.set(0, -0.205, 0);
    elbowPivot.add(wristPivot);

    const hand = createSculptedHand(side, materials, allMeshes);
    wristPivot.add(hand);

    return { shoulderPivot, elbowPivot, wristPivot };
  };

  const leftArm = buildArm(-1);
  const rightArm = buildArm(1);

  const dispose = () => {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    for (const m of allMeshes) {
      if (!disposedGeos.has(m.geometry)) {
        m.geometry.dispose();
        disposedGeos.add(m.geometry);
      }
    }
    materials.dispose();
  };

  return {
    root,
    hipsPivot,
    spinePivot,
    neckPivot,
    headPivot,
    leftShoulderPivot: leftArm.shoulderPivot,
    leftElbowPivot: leftArm.elbowPivot,
    leftWristPivot: leftArm.wristPivot,
    rightShoulderPivot: rightArm.shoulderPivot,
    rightElbowPivot: rightArm.elbowPivot,
    rightWristPivot: rightArm.wristPivot,
    leftHipPivot: leftLeg.hipPivot,
    leftKneePivot: leftLeg.kneePivot,
    leftAnklePivot: leftLeg.anklePivot,
    rightHipPivot: rightLeg.hipPivot,
    rightKneePivot: rightLeg.kneePivot,
    rightAnklePivot: rightLeg.anklePivot,
    face: faceRig,
    materials,
    allMeshes,
    dispose,
  };
}
