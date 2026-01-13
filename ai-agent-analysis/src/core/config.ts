import fs from 'fs';
import fsPromises from 'fs/promises';
import path from 'path';
import toml from 'toml';
import { loadEnvFile } from '../execution/env-loader';
import { getConfigDir as getBaseConfigDir, getProvidersDir as getBaseProvidersDir } from '../utils/platform';
import { Provider } from './providers';

const DEFAULT_CONFIG_TEMPLATE = `# 默认配置模板
[defaults]
provider = "claude"
timeout_ms = 300000
common_args = []

[providers.claude]
enabled = true
command = "claude"
default_args = ["--dangerously-skip-permissions"]

[providers.kimi]
enabled = true
command = "claude"
env_file = "kimi.env"
default_args = []

[providers.codex]
enabled = true
command = "codex"
default_args = ["--full-auto"]

[providers.gemini]
enabled = true
command = "gemini"

[providers.glm]
enabled = true
command = "claude"
env_file = "glm.env"

[providers.minimax]
enabled = true
command = "claude"
env_file = "minimax.env"

[providers.deepseek]
enabled = true
command = "claude"
env_file = "deepseek.env"

[aliases]
fast = { provider = "kimi", args = ["--model", "moonshot-v1-8k"] }
code = { provider = "codex", args = ["exec"] }
`;

export interface DefaultsConfig {
  provider?: string;
  timeout_ms?: number;
  common_args?: string[];
}

export interface ProviderConfig {
  enabled?: boolean;
  command?: string;
  env_file?: string;
  default_args?: string[];
}

export interface AliasConfig {
  provider: string;
  args?: string[];
}

export interface AppConfig {
  defaults?: DefaultsConfig;
  providers?: Record<string, ProviderConfig>;
  aliases?: Record<string, AliasConfig>;
}

const DEFAULT_CONFIG_PATH = path.join(__dirname, '..', '..', 'config', 'default.toml');

export function getConfigDir(): string {
  return getBaseConfigDir();
}

export function getProvidersDir(): string {
  return getBaseProvidersDir();
}

export async function ensureConfigDir(): Promise<void> {
  await fsPromises.mkdir(getConfigDir(), { recursive: true });
  await fsPromises.mkdir(getProvidersDir(), { recursive: true });
}

export async function loadConfig(): Promise<AppConfig> {
  await ensureConfigDir();
  const configPath = path.join(getConfigDir(), 'config.toml');

  if (!fs.existsSync(configPath)) {
    await createConfigTemplate();
  }

  try {
    const raw = await fsPromises.readFile(configPath, 'utf8');
    return toml.parse(raw) as AppConfig;
  } catch (err) {
    // 配置损坏时返回空配置，避免阻塞使用
    return {};
  }
}

export async function createConfigTemplate(): Promise<void> {
  await ensureConfigDir();
  const configPath = path.join(getConfigDir(), 'config.toml');

  if (fs.existsSync(configPath)) return;

  let template = '';
  try {
    template = await fsPromises.readFile(DEFAULT_CONFIG_PATH, 'utf8');
  } catch {
    template = DEFAULT_CONFIG_TEMPLATE;
  }

  await fsPromises.writeFile(configPath, template, 'utf8');
}

export async function createProviderConfig(providerId: string): Promise<string> {
  await ensureConfigDir();
  const envPath = path.join(getProvidersDir(), `${providerId}.env`);

  if (!fs.existsSync(envPath)) {
    const template = [
      '# 环境变量示例',
      '# export ANTHROPIC_API_KEY="sk-xxx"',
      '# export ANTHROPIC_BASE_URL="https://api.moonshot.cn/v1"',
      '# export ANTHROPIC_MODEL="kimi-k2-0711-preview"',
      '',
    ].join('\n');
    await fsPromises.writeFile(envPath, template, 'utf8');
  }

  return envPath;
}

export async function loadProviderEnv(provider: Provider, config?: AppConfig, extraEnv?: Record<string, string>): Promise<Record<string, string>> {
  const env: Record<string, string> = {};
  const commonArgs = config?.defaults?.common_args ?? [];
  if (commonArgs.length) {
    env.AI_AGENT_COMMON_ARGS = JSON.stringify(commonArgs);
  }

  if (provider.envFile) {
    const envPath = path.join(getProvidersDir(), provider.envFile);
    Object.assign(env, loadEnvFile(envPath));
  }

  if (extraEnv) Object.assign(env, extraEnv);
  return env;
}
