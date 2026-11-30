declare module "liquid-gl" {
  export interface LiquidGlassOptions {
    target: string;
    snapshot?: string;
    resolution?: number;
    engine?: "auto" | "webgpu" | "webgl2" | "webgl";
    zIndex?: number;
    content?: string;
    refraction?: number;
    aberration?: number;
    bevelDepth?: number;
    bevelWidth?: number;
    frost?: number;
    shadow?: boolean;
    specular?: boolean;
    reveal?: string;
    tilt?: boolean;
    tiltFactor?: number;
    tiltEase?: number;
    draggable?: boolean;
    interaction?: string;
    magnify?: number;
    tint?: string | null;
    helper?: boolean;
    on?: { init?: (instance: unknown) => void };
  }

  export interface LiquidGlassInstance {
    destroy: () => void;
  }

  const liquidGL: (options: LiquidGlassOptions) => LiquidGlassInstance;
  export default liquidGL;
}
