import { Velvetrace, VelvetraceConfig } from "@velvetrace/node";
export declare function createVelvetraceClient(config: VelvetraceConfig): Velvetrace;
export declare function velvetraceMiddleware(config: VelvetraceConfig & { velvetrace?: Velvetrace; skip?: (req: unknown, res: unknown) => boolean }): ((req: unknown, res: unknown, next?: () => void) => void) & { velvetrace: Velvetrace };
export declare function velvetraceErrorHandler(config: VelvetraceConfig & { velvetrace?: Velvetrace }): ((error: unknown, req: unknown, res: unknown, next?: (error: unknown) => void) => void) & { velvetrace: Velvetrace };
export declare const AGENT_PATTERN: RegExp;
export declare function velvetraceAgents(config: {
  websiteId: string; baseUrl?: string; agentKey?: string; pattern?: RegExp; flushMs?: number;
  fetch?: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<unknown>;
}): ((req: unknown, res: unknown, next?: () => void) => void) & { flush: () => Promise<void> };
export { Velvetrace };
export default velvetraceMiddleware;
