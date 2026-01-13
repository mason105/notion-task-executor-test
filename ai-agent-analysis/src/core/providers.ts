import fs from 'fs';
import path from 'path';
import { AppConfig } from './config';

export interface Provider {
  id: string;
  name: string;
  command: string;
  defaultArgs?: string[];
  envFile?: string;
  enabled?: boolean;
}

export interface ProviderStatus extends Provider {
  envPath?: string;
  envExists: boolean;
}

export const BUILTIN_PROVIDERS: Provider[] = [
  { id: 'claude', name: 'Claude', command: 'claude' },
  { id: 'codex', name: 'Codex', command: 'codex' },
  { id: 'gemini', name: 'Gemini', command: 'gemini' },
  { id: 'kimi', name: 'Kimi K2', command: 'claude', envFile: 'kimi.env' },
  { id: 'glm', name: 'GLM 4.6', command: 'claude', envFile: 'glm.env' },
  { id: 'minimax', name: 'MiniMax M2', command: 'claude', envFile: 'minimax.env' },
  { id: 'deepseek', name: 'DeepSeek', command: 'claude', envFile: 'deepseek.env' },
];

interface ProviderConfig {
  enabled?: boolean;
  command?: string;
  env_file?: string;
  default_args?: string[];
}

function mergeProviderConfig(provider: Provider, config?: ProviderConfig): Provider {
  if (!config) return provider;

  return {
    ...provider,
    enabled: config.enabled ?? provider.enabled ?? true,
    command: config.command ?? provider.command,
    envFile: config.env_file ?? provider.envFile,
    defaultArgs: config.default_args ?? provider.defaultArgs,
  };
}

export function getProvider(id: string, config?: AppConfig): Provider | undefined {
  const base = BUILTIN_PROVIDERS.find((p) => p.id === id);
  if (!base) return undefined;

  const cfg = config?.providers?.[id];
  return mergeProviderConfig(base, cfg);
}

export function listProviders(config?: AppConfig, providersDir?: string): ProviderStatus[] {
  return BUILTIN_PROVIDERS.map((provider) => {
    const merged = mergeProviderConfig(provider, config?.providers?.[provider.id]);
    const envPath = merged.envFile && providersDir ? path.join(providersDir, merged.envFile) : undefined;
    const envExists = envPath ? fs.existsSync(envPath) : false;

    return {
      ...merged,
      enabled: merged.enabled ?? true,
      envPath,
      envExists,
    };
  });
}
