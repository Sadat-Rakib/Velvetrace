import { Velvetrace, VelvetraceConfig } from "@velvetrace/node";
export declare function createVelvetraceClient(config: VelvetraceConfig): Velvetrace;
export declare function velvetraceScriptProps(config: VelvetraceConfig & { scriptUrl?: string; tag?: string; autoTrack?: boolean; autoPageview?: boolean }): Record<string, string | boolean>;
export declare function pageviewFromRequest(velvetrace: Velvetrace, request: unknown, options?: { url?: string; title?: string; status?: number; data?: Record<string, unknown> }): boolean;
export declare function createVelvetraceProxyHandler(config: VelvetraceConfig): (request: Request) => Promise<Response>;
export { Velvetrace };
export default createVelvetraceClient;
