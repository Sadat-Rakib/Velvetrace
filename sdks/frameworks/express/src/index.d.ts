import { Pulse, PulseConfig } from "@pulse/node";
export declare function createPulseClient(config: PulseConfig): Pulse;
export declare function pulseMiddleware(config: PulseConfig & { pulse?: Pulse; skip?: (req: unknown, res: unknown) => boolean }): ((req: unknown, res: unknown, next?: () => void) => void) & { pulse: Pulse };
export declare function pulseErrorHandler(config: PulseConfig & { pulse?: Pulse }): ((error: unknown, req: unknown, res: unknown, next?: (error: unknown) => void) => void) & { pulse: Pulse };
export declare const AGENT_PATTERN: RegExp;
export declare function pulseAgents(config: {
  websiteId: string; baseUrl?: string; agentKey?: string; pattern?: RegExp; flushMs?: number;
  fetch?: (url: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<unknown>;
}): ((req: unknown, res: unknown, next?: () => void) => void) & { flush: () => Promise<void> };
export { Pulse };
export default pulseMiddleware;
