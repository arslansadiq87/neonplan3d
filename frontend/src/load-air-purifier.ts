/** The purifier binding/status page is fetched only when an air purifier is placed or its manager is opened. */
declare const __FP3D_AIR_PURIFIER_HASH__: string;
let loading: Promise<unknown> | undefined;
export function loadAirPurifier(): Promise<unknown> {
  const url = new URL(`./neonplan3d-air-purifier.js?v=${__FP3D_AIR_PURIFIER_HASH__}`, new URL(import.meta.url)).href;
  loading ??= import(/* @vite-ignore */ url);
  return loading;
}

