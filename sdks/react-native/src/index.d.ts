import { Velvetrace, VelvetraceConfig } from "@velvetrace/node";

export interface VelvetraceStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

export interface VelvetraceReactNativeConfig extends VelvetraceConfig {
  storage?: VelvetraceStorage;
}

export declare class VelvetraceReactNative extends Velvetrace {
  constructor(config: VelvetraceReactNativeConfig);
  loadOptOut(): Promise<boolean>;
  setOptOutPersisted(value: boolean): Promise<boolean>;
  screen(name: string, properties?: Record<string, unknown>): boolean;
  flushOnBackground(appState: unknown): () => void;
}

export declare function createVelvetrace(config: VelvetraceReactNativeConfig): VelvetraceReactNative;
export default VelvetraceReactNative;
