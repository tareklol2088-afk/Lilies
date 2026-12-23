import * as THREE from "three";
import type { MoveAxis } from "./input";

export type WalkRect = { x0: number; x1: number; z0: number; z1: number };

/** The player's body in the world: where it is, which way it faces, how it moves. */
export class Player {
  readonly position = new THREE.Vector3(0, 0, 2.4);
  yaw = Math.PI;
  radius = 0.3;
  readonly walkSpeed = 1.35;
  /** Metres per second actually travelled this frame, for animation sync. */
  speed = 0;
  target: THREE.Vector3 | null = null;

  private rects: WalkRect[] = [];

  setWalkable(rects: WalkRect[]): void {
    this.rects = rects;
  }

  inside(x: number, z: number): boolean {
    return this.rects.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1);
  }

  teleport(x: number, z: number, yaw = this.yaw): void {
    this.position.set(x, 0, z);
    this.yaw = yaw;
    this.target = null;
  }

  walkTo(point: THREE.Vector3): void {
    if (!this.inside(point.x, point.z)) return;
    this.target = point.clone();
  }

  update(dt: number, move: MoveAxis, cameraYaw: number): void {
    let dirX = 0;
    let dirZ = 0;

    if (move.x !== 0 || move.y !== 0) {
      this.target = null;
      const sin = Math.sin(cameraYaw);
      const cos = Math.cos(cameraYaw);
      // forward is the direction the camera looks; right is its right
      const fx = -sin;
      const fz = -cos;
      const rx = cos;
      const rz = -sin;
      dirX = fx * move.y + rx * move.x;
      dirZ = fz * move.y + rz * move.x;
    } else if (this.target) {
      const dx = this.target.x - this.position.x;
      const dz = this.target.z - this.position.z;
      const dist = Math.hypot(dx, dz);
      if (dist < 0.22) {
        this.target = null;
      } else {
        dirX = dx / dist;
        dirZ = dz / dist;
      }
    }

    const len = Math.hypot(dirX, dirZ);
    if (len < 1e-4) {
      this.speed = 0;
      return;
    }

    const step = this.walkSpeed * dt;
    const nextX = this.position.x + (dirX / len) * step;
    const nextZ = this.position.z + (dirZ / len) * step;

    let moved = false;
    if (this.inside(nextX, nextZ)) {
      this.position.x = nextX;
      this.position.z = nextZ;
      moved = true;
    } else if (this.inside(nextX, this.position.z)) {
      this.position.x = nextX;
      moved = true;
    } else if (this.inside(this.position.x, nextZ)) {
      this.position.z = nextZ;
      moved = true;
    }

    this.speed = moved ? this.walkSpeed : 0;

    const wantYaw = Math.atan2(dirX, dirZ);
    this.yaw = dampAngle(this.yaw, wantYaw, 12, dt);
  }
}

function dampAngle(current: number, target: number, k: number, dt: number): number {
  let delta = target - current;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return current + delta * (1 - Math.exp(-k * dt));
}
