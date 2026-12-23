import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { VRMLoaderPlugin, VRMUtils, type VRM } from "@pixiv/three-vrm";

export type Character = {
  vrm: VRM;
  root: THREE.Group;
  height: number;
  /** Rest the model on the floor and scale it to exactly this height in metres. */
  setHeight(metres: number): void;
  dispose(): void;
};

const loader = new GLTFLoader();
loader.register((parser) => new VRMLoaderPlugin(parser));

/** Loads a .vrm (VRM 0.x or 1.0), measures it and puts its feet on the floor. */
export async function loadCharacter(url: string): Promise<Character> {
  const gltf = await loader.loadAsync(url);
  const vrm = gltf.userData.vrm as VRM;
  if (!vrm) throw new Error(`No VRM data in ${url}`);

  // VRM 0.x models face -Z; turn them to face +Z like the rest of the scene.
  VRMUtils.rotateVRM0(vrm);

  const root = new THREE.Group();
  root.add(vrm.scene);
  vrm.scene.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.castShadow = true;
      o.receiveShadow = false;
      o.frustumCulled = false;
    }
  });

  const box = new THREE.Box3().setFromObject(vrm.scene);
  const measured = box.max.y - box.min.y;

  return {
    vrm,
    root,
    height: measured,
    setHeight(metres: number) {
      const scale = metres / measured;
      vrm.scene.scale.setScalar(scale);
      const b = new THREE.Box3().setFromObject(vrm.scene);
      vrm.scene.position.y -= b.min.y;
    },
    dispose() {
      VRMUtils.deepDispose(vrm.scene);
    },
  };
}

export function updateCharacter(c: Character, dt: number): void {
  c.vrm.update(dt);
}

/**
 * Relaxes the default T-pose into a neutral standing pose using the VRM
 * normalized humanoid rig. No animation clips exist in either file yet.
 */
export function poseIdle(c: Character): void {
  const h = c.vrm.humanoid;
  const set = (name: Parameters<typeof h.getNormalizedBoneNode>[0], x: number, y: number, z: number) => {
    const n = h.getNormalizedBoneNode(name);
    if (n) n.rotation.set(x, y, z);
  };
  // arms down from the T-pose, slight bend at the elbow and a soft wrist
  set("leftUpperArm", 0, 0, -1.28);
  set("rightUpperArm", 0, 0, 1.28);
  set("leftLowerArm", 0.12, 0, -0.22);
  set("rightLowerArm", 0.12, 0, 0.22);
  set("leftHand", 0, 0, -0.12);
  set("rightHand", 0, 0, 0.12);
  // a little life in the shoulders and head
  set("chest", 0.02, 0, 0);
  set("head", 0.03, 0, 0);
  h.update();
  c.vrm.update(0);
}
