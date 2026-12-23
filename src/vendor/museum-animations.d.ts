/** Loose types for the supplied animation module; the implementation is the source of truth. */
import type * as THREE from "three";
export const HALL: any;
export const GIFT_LINES: any;
export function collideHall(...args: any[]): any;
export function createBouquet(...args: any[]): any;
export function hangPhoto(...args: any[]): any;
export function setSignText(...args: any[]): any;
export function setDoor(...args: any[]): any;
export class Actor {
  constructor(...args: any[]);
  [key: string]: any;
}
export class Couple {
  constructor(...args: any[]);
  [key: string]: any;
}
export class GalleryLights {
  constructor(...args: any[]);
  [key: string]: any;
}
export type _Three = typeof THREE;
