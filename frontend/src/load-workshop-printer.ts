declare const __FP3D_WORKSHOP_HASH__: string;
let loading: Promise<unknown> | undefined;
export function loadWorkshopPrinter(): Promise<unknown> {
  const url = new URL(`./neonplan3d-workshop.js?v=${__FP3D_WORKSHOP_HASH__}`, new URL(import.meta.url)).href;
  loading ??= import(/* @vite-ignore */ url);
  return loading;
}
