import * as THREE from "three";

/**
 * DEVELOPMENT ONLY. A shaped stand-in so movement, framing and collisions can be
 * tested before the rigged characters exist. It is never part of a production
 * build: main.ts refuses to start without a real model.
 */
export type Figure = {
  group: THREE.Group;
  setWalk(speed: number): void;
  update(dt: number): void;
  dispose(): void;
};

export function createStandIn(height: number, coat: string, trousers: string): Figure {
  const group = new THREE.Group();
  const skin = new THREE.MeshStandardMaterial({ color: "#E8C4A8", roughness: 0.7 });
  const cloth = new THREE.MeshStandardMaterial({ color: coat, roughness: 0.85 });
  const legs = new THREE.MeshStandardMaterial({ color: trousers, roughness: 0.9 });
  const hairMat = new THREE.MeshStandardMaterial({ color: "#1B1518", roughness: 0.75 });

  const scale = height / 1.75;
  const body = new THREE.Group();
  body.scale.setScalar(scale);
  group.add(body);

  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.19, 0.42, 6, 12), cloth);
  torso.position.y = 1.18;
  torso.castShadow = true;
  body.add(torso);

  const hips = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.16, 6, 12), legs);
  hips.position.y = 0.88;
  body.add(hips);

  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 20, 16), skin);
  head.position.y = 1.58;
  head.castShadow = true;
  body.add(head);

  const hair = new THREE.Mesh(new THREE.SphereGeometry(0.122, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat);
  hair.position.y = 1.6;
  hair.rotation.x = -0.18;
  body.add(hair);

  const armGeo = new THREE.CapsuleGeometry(0.058, 0.4, 4, 8);
  const armL = new THREE.Mesh(armGeo, cloth);
  armL.position.set(-0.24, 1.16, 0);
  const armR = armL.clone();
  armR.position.x = 0.24;
  body.add(armL, armR);

  const legGeo = new THREE.CapsuleGeometry(0.075, 0.5, 4, 8);
  const legL = new THREE.Mesh(legGeo, legs);
  legL.position.set(-0.09, 0.5, 0);
  const legR = legL.clone();
  legR.position.x = 0.09;
  body.add(legL, legR);

  let phase = 0;
  let walkAmount = 0;

  return {
    group,
    setWalk(speed: number) {
      walkAmount = THREE.MathUtils.clamp(speed / 1.35, 0, 1);
    },
    update(dt: number) {
      phase += dt * 7 * Math.max(0.25, walkAmount);
      const swing = Math.sin(phase) * 0.5 * walkAmount;
      legL.rotation.x = swing;
      legR.rotation.x = -swing;
      armL.rotation.x = -swing * 0.7;
      armR.rotation.x = swing * 0.7;
      body.position.y = Math.abs(Math.sin(phase)) * 0.02 * walkAmount;
    },
    dispose() {
      [skin, cloth, legs, hairMat].forEach((m) => m.dispose());
      body.traverse((o) => {
        if (o instanceof THREE.Mesh) o.geometry.dispose();
      });
    },
  };
}
