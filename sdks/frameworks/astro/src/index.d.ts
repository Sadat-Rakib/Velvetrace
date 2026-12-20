import { Velvetrace, VelvetraceConfig } from "@velvetrace/node";
export declare function createVelvetraceClient(config: VelvetraceConfig): Velvetrace;
export declare function velvetraceScriptTag(config: VelvetraceConfig & { scriptUrl?: string; tag?: string; autoTrack?: boolean; autoPageview?: boolean }): string;
export declare function velvetraceIntegration(config: VelvetraceConfig & { scriptUrl?: string; tag?: string }): { name: string; hooks: Record<string, (args: { injectScript: (stage: string, content: string) => void }) => void> };
export declare function pageviewFromRequest(velvetrace: Velvetrace, request: unknown, options?: { url?: string; title?: string; status?: number; data?: Record<string, unknown> }): boolean;
export { Velvetrace };
export default velvetraceIntegration;
