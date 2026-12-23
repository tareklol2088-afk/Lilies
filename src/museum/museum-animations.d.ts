export const Actor: any; export type Actor = any;
export const Couple: any; export const GalleryLights: any;
export const HALL: { width: number; height: number; length: number; doorWidth: number; doorHeight: number };
export const ROOM: { zStart: number; zEnd: number };
export function hangPhoto(hall: any, index: number, texture: any, opts?: any): any;
export function setSignText(hall: any, title: string, small?: string, opts?: any): any;
export function setDoor(hall: any, k: number): void;
