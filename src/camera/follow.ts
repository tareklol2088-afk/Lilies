import * as THREE from "three";

export type CameraBounds = { x0: number; x1: number; z0: number; z1: number };

/** Follow camera: 4.2 behind, 2.1 high, damped, and it never enters a wall. */
export class FollowCamera {
  yaw = Math.PI;
  pitch = 0;
  private readonly distance = 5.0;
  private readonly height = 2.15;
  private readonly lookHeight = 1.4;
  private smoothed = new THREE.Vector3();
  private target = new THREE.Vector3();
  private bounds: CameraBounds = { x0: -5, x1: 5, z0: 0.4, z1: 30 };
  private initialised = false;

  constructor(private readonly camera: THREE.PerspectiveCamera) {}

  setBounds(bounds: CameraBounds): void {
    this.bounds = bounds;
  }

  snapTo(position: THREE.Vector3, yaw = Math.PI): void {
    this.yaw = yaw;
    this.pitch = 0;
    this.smoothed.copy(this.desired(position));
    this.target.copy(position).setY(this.lookHeight);
    this.camera.position.copy(this.smoothed);
    this.camera.lookAt(this.target);
    this.initialised = true;
  }

  look(dx: number, dy: number): void {
    this.yaw -= dx;
    this.pitch = THREE.MathUtils.clamp(this.pitch - dy, -0.35, 0.6);
  }

  update(dt: number, position: THREE.Vector3): void {
    if (!this.initialised) this.snapTo(position);
    const desiredPos = this.desired(position);
    const k = 1 - Math.exp(-6.5 * dt);
    this.smoothed.lerp(desiredPos, k);

    const desiredLook = new THREE.Vector3(position.x, this.lookHeight, position.z);
    this.target.lerp(desiredLook, 1 - Math.exp(-9 * dt));

    this.camera.position.copy(this.smoothed);
    this.camera.lookAt(this.target);
  }

  private desired(position: THREE.Vector3): THREE.Vector3 {
    const back = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw)).multiplyScalar(this.distance);
    const p = position.clone().add(back);
    p.y = this.height + this.pitch * 2.2;
    p.x = THREE.MathUtils.clamp(p.x, this.bounds.x0, this.bounds.x1);
    p.z = THREE.MathUtils.clamp(p.z, this.bounds.z0, this.bounds.z1);
    p.y = THREE.MathUtils.clamp(p.y, 1.05, 4.5);
    return p;
  }
}
