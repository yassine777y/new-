import * as THREE from 'three';
import {
  createFabricBumpTexture,
  createHairBuzzBumpTexture,
  createSkinMicroTexture,
} from './textures';

export interface CharacterMaterialSet {
  skin: THREE.MeshPhysicalMaterial;
  hair: THREE.MeshStandardMaterial;
  shirt: THREE.MeshPhysicalMaterial;
  shirtCuff: THREE.MeshStandardMaterial;
  sleeve: THREE.MeshPhysicalMaterial;
  pants: THREE.MeshPhysicalMaterial;
  shoeUpper: THREE.MeshStandardMaterial;
  shoeRubber: THREE.MeshStandardMaterial;
  shoeOutsole: THREE.MeshStandardMaterial;
  shoeLiner: THREE.MeshStandardMaterial;
  earring: THREE.MeshPhysicalMaterial;
  eye: THREE.MeshPhysicalMaterial;
  browMouth: THREE.MeshStandardMaterial;
  textures: THREE.Texture[];
  all: THREE.Material[];
  dispose: () => void;
}

/**
 * Creates the full PBR matte material palette matching the Convenience Kid reference sheet:
 * Skin, Hair, Orange T-Shirt (+ black ribbed cuff), Cream Undershirt Sleeves,
 * Matte Black Baggy Pants, Orange & White Sneakers, White Faceted Stud Earrings, and Face Features.
 */
export function createCharacterMaterials(): CharacterMaterialSet {
  const skinBump = createSkinMicroTexture(303);
  const hairBump = createHairBuzzBumpTexture(202);
  const cottonBump = createFabricBumpTexture(101, 7, 4);
  const sleeveBump = createFabricBumpTexture(105, 8, 3);
  const twillBump = createFabricBumpTexture(109, 9, 5);
  const canvasBump = createFabricBumpTexture(113, 6, 3);

  const skin = new THREE.MeshPhysicalMaterial({
    name: 'Skin',
    color: new THREE.Color('#AC4E22'),
    roughness: 0.72,
    metalness: 0.0,
    sheen: 0.28,
    sheenRoughness: 0.78,
    sheenColor: new THREE.Color('#df8656'),
    bumpMap: skinBump,
    bumpScale: 0.0014,
  });

  const hair = new THREE.MeshStandardMaterial({
    name: 'Hair',
    color: new THREE.Color('#19191B'),
    roughness: 0.9,
    metalness: 0.02,
    bumpMap: hairBump,
    bumpScale: 0.0042,
  });

  const shirt = new THREE.MeshPhysicalMaterial({
    name: 'Shirt',
    color: new THREE.Color('#F56416'),
    roughness: 0.82,
    metalness: 0.0,
    sheen: 0.32,
    sheenRoughness: 0.82,
    sheenColor: new THREE.Color('#ff9d5c'),
    bumpMap: cottonBump,
    bumpScale: 0.0022,
  });

  const shirtCuff = new THREE.MeshStandardMaterial({
    name: 'ShirtCuff',
    color: new THREE.Color('#1A1A1D'),
    roughness: 0.88,
    metalness: 0.02,
    bumpMap: cottonBump,
    bumpScale: 0.003,
  });

  const sleeve = new THREE.MeshPhysicalMaterial({
    name: 'Sleeve',
    color: new THREE.Color('#E8D5BC'),
    roughness: 0.84,
    metalness: 0.0,
    sheen: 0.22,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#fff4e4'),
    bumpMap: sleeveBump,
    bumpScale: 0.002,
  });

  const pants = new THREE.MeshPhysicalMaterial({
    name: 'Pants',
    color: new THREE.Color('#1F2024'),
    roughness: 0.87,
    metalness: 0.02,
    sheen: 0.2,
    sheenRoughness: 0.85,
    sheenColor: new THREE.Color('#444854'),
    bumpMap: twillBump,
    bumpScale: 0.0026,
  });

  const shoeUpper = new THREE.MeshStandardMaterial({
    name: 'ShoeUpper',
    color: new THREE.Color('#DE5E19'),
    roughness: 0.78,
    metalness: 0.0,
    bumpMap: canvasBump,
    bumpScale: 0.002,
  });

  const shoeRubber = new THREE.MeshStandardMaterial({
    name: 'ShoeRubber',
    color: new THREE.Color('#F3F1EC'),
    roughness: 0.54,
    metalness: 0.02,
  });

  const shoeOutsole = new THREE.MeshStandardMaterial({
    name: 'ShoeOutsole',
    color: new THREE.Color('#B54A14'),
    roughness: 0.82,
    metalness: 0.0,
  });

  const shoeLiner = new THREE.MeshStandardMaterial({
    name: 'ShoeLiner',
    color: new THREE.Color('#161618'),
    roughness: 0.92,
    metalness: 0.0,
  });

  const earring = new THREE.MeshPhysicalMaterial({
    name: 'Earring',
    color: new THREE.Color('#F8F8FA'),
    roughness: 0.22,
    metalness: 0.1,
    clearcoat: 0.65,
    clearcoatRoughness: 0.16,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.04,
  });

  const eye = new THREE.MeshPhysicalMaterial({
    name: 'Eye',
    color: new THREE.Color('#131212'),
    roughness: 0.22,
    metalness: 0.0,
    clearcoat: 0.85,
    clearcoatRoughness: 0.12,
  });

  const browMouth = new THREE.MeshStandardMaterial({
    name: 'BrowMouth',
    color: new THREE.Color('#161414'),
    roughness: 0.74,
    metalness: 0.0,
  });

  const textures = [skinBump, hairBump, cottonBump, sleeveBump, twillBump, canvasBump];
  const all: THREE.Material[] = [
    skin,
    hair,
    shirt,
    shirtCuff,
    sleeve,
    pants,
    shoeUpper,
    shoeRubber,
    shoeOutsole,
    shoeLiner,
    earring,
    eye,
    browMouth,
  ];

  return {
    skin,
    hair,
    shirt,
    shirtCuff,
    sleeve,
    pants,
    shoeUpper,
    shoeRubber,
    shoeOutsole,
    shoeLiner,
    earring,
    eye,
    browMouth,
    textures,
    all,
    dispose: () => {
      all.forEach((m) => m.dispose());
      textures.forEach((t) => t.dispose());
    },
  };
}
