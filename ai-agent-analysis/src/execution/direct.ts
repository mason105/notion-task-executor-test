import { spawn } from 'child_process';
import path from 'path';
import { getProvider } from '../core/providers';
import { loadConfig, loadProviderEnv } from '../core/config';
import { resolveShellCommand } from '../utils/platform';

interface RunDirectOptions {
  cwd?: string;
  env?: Record<string, string>;
}

function maskApiKey(key: string): string {
  if (key.length <= 8) return key.slice(0, 3) + '...';
  return key.slice(0, 6) + '...' + key.slice(-4);
}

function printStartupInfo(providerId: string, providerEnv: Record<string, string>, isInteractive: boolean): void {
  // 只在交互模式下打印（不带 -p 参数）
  if (!isInteractive) return;

  console.log(`\n🔄 切换到 ${providerId} 模型...`);

  const keyEnvVars = ['ANTHROPIC_BASE_URL', 'ANTHROPIC_MODEL', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN'];
  const displayVars: string[] = [];

  for (const key of keyEnvVars) {
    const value = providerEnv[key];
    if (value) {
      if (key === 'ANTHROPIC_API_KEY' || key === 'ANTHROPIC_AUTH_TOKEN') {
        displayVars.push(`   ${key}=${maskApiKey(value)}`);
      } else {
        displayVars.push(`   ${key}=${value}`);
      }
    }
  }

  if (displayVars.length > 0) {
    console.log(displayVars.join('\n'));
  }
  console.log('');
}

export async function runDirect(providerId: string, args: string[], options?: RunDirectOptions): Promise<number> {
  const config = await loadConfig();
  const provider = getProvider(providerId, config);

  if (!provider) {
    throw new Error(`未知的 provider: ${providerId}`);
  }
  if (provider.enabled === false) {
    throw new Error(`provider ${providerId} 已被禁用`);
  }

  const providerEnv = await loadProviderEnv(provider, config);

  // 创建干净的环境变量副本，确保 provider 的认证变量完全覆盖
  // 先复制 process.env，然后删除所有 ANTHROPIC_ 认证相关变量
  const cleanEnv = { ...process.env };

  // 如果 provider 提供了新的认证变量，先清理旧的以避免冲突
  if (providerEnv.ANTHROPIC_API_KEY || providerEnv.ANTHROPIC_AUTH_TOKEN) {
    delete cleanEnv.ANTHROPIC_API_KEY;
    delete cleanEnv.ANTHROPIC_AUTH_TOKEN;
  }

  // 如果 provider 提供了新的 BASE_URL，清理旧的
  if (providerEnv.ANTHROPIC_BASE_URL) {
    delete cleanEnv.ANTHROPIC_BASE_URL;
  }

  // 现在合并，provider 的值会完全覆盖
  const mergedEnv = { ...cleanEnv, ...providerEnv, ...(options?.env ?? {}) };

  // 判断是否为交互模式：不包含 -p 或 --prompt 参数
  const isInteractive = !args.some(arg => arg === '-p' || arg === '--prompt');

  // Debug: 打印环境变量传递情况
  if (isInteractive && process.env.DEBUG) {
    console.log('\n[DEBUG] Environment merge:');
    console.log('  providerEnv:', Object.keys(providerEnv));
    console.log('  ANTHROPIC_API_KEY in providerEnv:', !!providerEnv.ANTHROPIC_API_KEY);
    console.log('  ANTHROPIC_AUTH_TOKEN in providerEnv:', !!providerEnv.ANTHROPIC_AUTH_TOKEN);
    console.log('  ANTHROPIC_API_KEY in process.env:', !!process.env.ANTHROPIC_API_KEY);
    console.log('  ANTHROPIC_AUTH_TOKEN in process.env:', !!process.env.ANTHROPIC_AUTH_TOKEN);
    console.log('  ANTHROPIC_API_KEY in mergedEnv:', !!mergedEnv.ANTHROPIC_API_KEY);
    console.log('  ANTHROPIC_AUTH_TOKEN in mergedEnv:', !!mergedEnv.ANTHROPIC_AUTH_TOKEN);
  }

  printStartupInfo(providerId, providerEnv, isInteractive);

  // Debug: 打印最终合并后的认证环境变量
  if (isInteractive) {
    const authKeys = Object.keys(mergedEnv).filter(k => k.startsWith('ANTHROPIC'));
    if (authKeys.length > 0 && process.env.DEBUG) {
      console.log('\n[DEBUG] Final environment for subprocess:');
      authKeys.forEach(key => {
        const value = mergedEnv[key];
        if (!value) return;
        if (key.includes('KEY') || key.includes('TOKEN')) {
          console.log(`  ${key}=${maskApiKey(value)}`);
        } else {
          console.log(`  ${key}=${value}`);
        }
      });
      console.log('');
    }
  }

  const shellCmd = resolveShellCommand(provider.command);
  const finalArgs = [
    ...(config.defaults?.common_args ?? []),
    ...(provider.defaultArgs ?? []),
    ...args,
  ];

  const proc = spawn(shellCmd.command, [...shellCmd.args, ...finalArgs], {
    cwd: options?.cwd ?? process.cwd(),
    stdio: 'inherit',
    env: mergedEnv,
  });

  return new Promise((resolve, reject) => {
    proc.on('error', (err) => reject(err));
    proc.on('close', (code) => resolve(code ?? 0));
  });
}

export function resolvePathInCwd(target: string): string {
  if (path.isAbsolute(target)) return target;
  return path.join(process.cwd(), target);
}
