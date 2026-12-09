import { openUrl } from '@tauri-apps/plugin-opener'
import { version } from '../package.json'
import { newer } from './lib'
import { useStore } from './store'

export const VERSION = version
const PAGE = 'https://github.com/sinfoo/aminofy/releases/latest'

/**
 * Ask GitHub for the newest release. Sends nothing about the user or their data.
 * Resolves to the new version, `null` when up to date, `undefined` when the check failed (offline).
 */
export async function checkUpdate(): Promise<string | null | undefined> {
  try {
    const r = await fetch('https://api.github.com/repos/sinfoo/aminofy/releases/latest', { headers: { Accept: 'application/vnd.github+json' } })
    const tag: unknown = r.ok ? (await r.json()).tag_name : null
    const found = typeof tag === 'string' ? /^v?(\d+\.\d+\.\d+)$/.exec(tag)?.[1] : undefined
    if (!found) return undefined
    const latest = newer(found, VERSION) ? found : null
    useStore.setState({ latest })
    return latest
  } catch {
    return undefined
  }
}

// ponytail: opens the download page; no silent install. Switch to tauri-plugin-updater
// (signed releases + latest.json) if one-click updates are wanted.
export const openDownload = () => openUrl(PAGE).catch(() => window.open(PAGE, '_blank', 'noopener'))
