import { Velvetrace, VelvetraceConfig } from "@velvetrace/node";
export declare function createVelvetraceClient(config: VelvetraceConfig): Velvetrace;
export declare function trackLocationChange(velvetrace: Velvetrace, location: string | { pathname?: string; search?: string; hostname?: string }, options?: { title?: string; hostname?: string; referrer?: string; data?: Record<string, unknown> }): boolean;
export declare function pageviewFromRequest(velvetrace: Velvetrace, request: unknown, options?: { url?: string; title?: string; status?: number; data?: Record<string, unknown> }): boolean;
export declare function createVelvetraceResourceRoute(config: VelvetraceConfig): (args: { request: Request }) => Promise<Response>;
export { Velvetrace };
export default createVelvetraceClient;
