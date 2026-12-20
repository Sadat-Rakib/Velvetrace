import { Velvetrace, VelvetraceConfig } from "@velvetrace/node";
export declare function createVelvetraceClient(config: VelvetraceConfig): Velvetrace;
export declare function createVelvetracePlugin(config: VelvetraceConfig & { router?: unknown; autoPageview?: boolean }): (nuxtApp: unknown) => { provide: { velvetrace: Velvetrace } };
export declare function createVelvetraceServerHandler(config: VelvetraceConfig): (event: unknown, readBody?: (event: unknown) => Promise<unknown>) => Promise<unknown>;
export { Velvetrace };
export default createVelvetracePlugin;
