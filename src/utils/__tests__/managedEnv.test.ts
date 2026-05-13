import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test'
import * as fs from 'node:fs/promises'
import * as os from 'node:os'
import * as path from 'node:path'

const getGlobalConfigMock = mock(() => ({ env: {} }))
const getSettingsForSourceMock = mock((_source: string) => ({ env: {} }))
const getSettingsDeprecatedMock = mock(() => ({ env: {} }))
const isRemoteManagedSettingsEligibleMock = mock(() => true)
const clearCACertsCacheMock = mock(() => {})
const clearMTLSCacheMock = mock(() => {})
const clearProxyCacheMock = mock(() => {})
const configureGlobalAgentsMock = mock(() => {})
const isSettingSourceEnabledMock = mock(() => true)

mock.module('../config.js', () => ({
  getGlobalConfig: getGlobalConfigMock,
}))

mock.module('../settings/settings.js', () => ({
  getSettingsForSource: getSettingsForSourceMock,
  getSettings_DEPRECATED: getSettingsDeprecatedMock,
}))

mock.module('../../services/remoteManagedSettings/syncCache.js', () => ({
  isRemoteManagedSettingsEligible: isRemoteManagedSettingsEligibleMock,
}))

mock.module('../caCerts.js', () => ({
  clearCACertsCache: clearCACertsCacheMock,
}))

mock.module('../mtls.js', () => ({
  clearMTLSCache: clearMTLSCacheMock,
}))

mock.module('../proxy.js', () => ({
  clearProxyCache: clearProxyCacheMock,
  configureGlobalAgents: configureGlobalAgentsMock,
}))

mock.module('../settings/constants.js', () => ({
  isSettingSourceEnabled: isSettingSourceEnabledMock,
}))

describe('managed environment application', () => {
  let originalClaudeConfigDir: string | undefined
  let originalHjcodeConfigDir: string | undefined
  let originalEntrypoint: string | undefined
  let originalHostManaged: string | undefined
  let tmpDir: string
  let originalEnvSnapshot: Record<string, string | undefined>

  beforeEach(async () => {
    originalEnvSnapshot = {
      GLOBAL_KEY: process.env.GLOBAL_KEY,
      USER_KEY: process.env.USER_KEY,
      POLICY_KEY: process.env.POLICY_KEY,
      HJCODE_ONLY: process.env.HJCODE_ONLY,
      SAFE_KEY: process.env.SAFE_KEY,
      ANTHROPIC_BASE_URL: process.env.ANTHROPIC_BASE_URL,
      CLAUDE_CODE_SUBAGENT_MODEL: process.env.CLAUDE_CODE_SUBAGENT_MODEL,
      OTEL_LOGS_EXPORTER: process.env.OTEL_LOGS_EXPORTER,
    }
    originalClaudeConfigDir = process.env.CLAUDE_CONFIG_DIR
    originalHjcodeConfigDir = process.env.HJCODE_CONFIG_DIR
    originalEntrypoint = process.env.CLAUDE_CODE_ENTRYPOINT
    originalHostManaged = process.env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'hjcode-managed-env-'))
    process.env.CLAUDE_CONFIG_DIR = tmpDir
    process.env.HJCODE_CONFIG_DIR = tmpDir
    process.env.CLAUDE_CODE_ENTRYPOINT = 'claude-desktop'
    delete process.env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST
    getGlobalConfigMock.mockReset()
    getSettingsForSourceMock.mockReset()
    getSettingsDeprecatedMock.mockReset()
    isRemoteManagedSettingsEligibleMock.mockReset()
    clearCACertsCacheMock.mockReset()
    clearMTLSCacheMock.mockReset()
    clearProxyCacheMock.mockReset()
    configureGlobalAgentsMock.mockReset()
    isSettingSourceEnabledMock.mockReset()
    isSettingSourceEnabledMock.mockImplementation(() => true)
  })

  afterEach(async () => {
    if (originalClaudeConfigDir === undefined) delete process.env.CLAUDE_CONFIG_DIR
    else process.env.CLAUDE_CONFIG_DIR = originalClaudeConfigDir
    if (originalHjcodeConfigDir === undefined) delete process.env.HJCODE_CONFIG_DIR
    else process.env.HJCODE_CONFIG_DIR = originalHjcodeConfigDir
    if (originalEntrypoint === undefined) delete process.env.CLAUDE_CODE_ENTRYPOINT
    else process.env.CLAUDE_CODE_ENTRYPOINT = originalEntrypoint
    if (originalHostManaged === undefined) delete process.env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST
    else process.env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST = originalHostManaged
    for (const [key, value] of Object.entries(originalEnvSnapshot)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    await fs.rm(tmpDir, { recursive: true, force: true })
  })

  test('applies HJCode settings env and strips provider-managed vars', async () => {
    const hjcodeSettingsDir = path.join(tmpDir, 'hjcode')
    await fs.mkdir(hjcodeSettingsDir, { recursive: true })
    await fs.writeFile(
      path.join(hjcodeSettingsDir, 'settings.json'),
      JSON.stringify({
        env: {
          HJCODE_ONLY: 'yes',
          ANTHROPIC_BASE_URL: 'https://provider.example.com',
          CLAUDE_CODE_SUBAGENT_MODEL: 'model-x',
        },
      }),
      'utf8',
    )

    getGlobalConfigMock.mockImplementation(() => ({
      env: {
        GLOBAL_KEY: '1',
        OTEL_LOGS_EXPORTER: 'console',
      },
    }))
    getSettingsForSourceMock.mockImplementation((source: string) => {
      if (source === 'userSettings') {
        return {
          env: {
            USER_KEY: '2',
            OTEL_LOGS_EXPORTER: 'user-value',
          },
        }
      }
      if (source === 'policySettings') {
        return {
          env: {
            POLICY_KEY: '3',
            ANTHROPIC_BASE_URL: 'https://policy.example.com',
          },
        }
      }
      return { env: {} }
    })
    getSettingsDeprecatedMock.mockImplementation(() => ({
      env: {
        SAFE_KEY: '4',
        CLAUDE_CODE_SUBAGENT_MODEL: 'model-y',
      },
    }))

    const { applySafeConfigEnvironmentVariables, applyConfigEnvironmentVariables } = await import('../managedEnv.js')

    process.env.CLAUDE_CODE_PROVIDER_MANAGED_BY_HOST = '1'
    process.env.OTEL_LOGS_EXPORTER = 'host-value'
    process.env.CLAUDE_CODE_SUBAGENT_MODEL = 'host-model'

    applySafeConfigEnvironmentVariables()
    expect(process.env.GLOBAL_KEY).toBe('1')
    expect(process.env.USER_KEY).toBe('2')
    expect(process.env.POLICY_KEY).toBe('3')
    expect(process.env.HJCODE_ONLY).toBe('yes')
    expect(process.env.ANTHROPIC_BASE_URL).toBeUndefined()
    expect(process.env.CLAUDE_CODE_SUBAGENT_MODEL).toBe('host-model')
    expect(process.env.OTEL_LOGS_EXPORTER).toBe('host-value')
    expect(isRemoteManagedSettingsEligibleMock).toHaveBeenCalledTimes(1)

    applyConfigEnvironmentVariables()
    expect(process.env.HJCODE_ONLY).toBe('yes')
    expect(process.env.SAFE_KEY).toBe('4')
    expect(clearCACertsCacheMock).toHaveBeenCalledTimes(1)
    expect(clearMTLSCacheMock).toHaveBeenCalledTimes(1)
    expect(clearProxyCacheMock).toHaveBeenCalledTimes(1)
    expect(configureGlobalAgentsMock).toHaveBeenCalledTimes(1)
  })
})
