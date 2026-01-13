#!/usr/bin/env node
import { parseArgs } from './utils/args';
import { runDirect } from './execution/direct';
import { createProviderConfig, getProvidersDir, loadConfig } from './core/config';
import { listProviders } from './core/providers';

async function handleList(): Promise<void> {
  const config = await loadConfig();
  const providers = listProviders(config, getProvidersDir());
  for (const p of providers) {
    const status = p.enabled === false ? 'disabled' : 'enabled';
    const env = p.envFile ? `${p.envFile}${p.envExists ? '' : ' (missing)'}` : 'n/a';
    // eslint-disable-next-line no-console
    console.log(`${p.id.padEnd(10)} ${status.padEnd(8)} cmd=${p.command} env=${env}`);
  }
}

async function handleConfig(providerId?: string): Promise<void> {
  if (!providerId) {
    throw new Error('请指定 provider，例如 --config kimi');
  }
  const envPath = await createProviderConfig(providerId);
  // eslint-disable-next-line no-console
  console.log(`已生成/存在配置文件: ${envPath}`);
}

async function handleRun(providerId: string, passthrough: string[]): Promise<number> {
  return runDirect(providerId, passthrough);
}

async function main(): Promise<void> {
  const parsed = parseArgs(process.argv.slice(2));
  const config = await loadConfig();
  const defaultProvider = parsed.provider ?? config.defaults?.provider ?? 'claude';

  switch (parsed.command) {
    case 'list':
      await handleList();
      return;
    case 'config':
    case 'add':
      await handleConfig(parsed.targetProvider ?? defaultProvider);
      return;
    case 'run':
    default: {
      const exitCode = await handleRun(defaultProvider, parsed.passthrough);
      process.exit(exitCode);
    }
  }
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
