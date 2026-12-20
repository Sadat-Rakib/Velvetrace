import type { VelvetraceClientOptions } from "@velvetrace/api-client";

export interface StdioEnvironment {
  VELVETRACE_API_URL?: string;
  VELVETRACE_URL?: string;
  VELVETRACE_API_TOKEN?: string;
  VELVETRACE_API_KEY?: string;
  [key: string]: string | undefined;
}

function clean(value?: string): string | undefined {
  const trimmed = value?.trim();
  return trimmed ? trimmed : undefined;
}

export function resolveClientOptions(
  env: StdioEnvironment = process.env,
): VelvetraceClientOptions {
  const apiUrl = clean(env.VELVETRACE_API_URL);
  const velvetraceUrl = clean(env.VELVETRACE_URL);
  const token = clean(env.VELVETRACE_API_TOKEN);
  const apiKey = clean(env.VELVETRACE_API_KEY);

  if (!token && !apiKey) {
    throw new Error(
      "Set VELVETRACE_API_TOKEN or VELVETRACE_API_KEY so the Velvetrace MCP server can call the API.",
    );
  }

  let baseUrl: string | undefined;
  if (apiUrl) {
    baseUrl = apiUrl.replace(/\/+$/, "");
  } else if (velvetraceUrl) {
    const host = velvetraceUrl.replace(/\/+$/, "");
    baseUrl = host.endsWith("/api") ? host : `${host}/api`;
  }

  return {
    ...(baseUrl ? { baseUrl } : {}),
    ...(token ? { token } : {}),
    ...(apiKey ? { apiKey } : {}),
  };
}
