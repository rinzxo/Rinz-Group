import { useMemo } from 'react'
import { Capacitor } from '@capacitor/core'
import type { SubdomainMode } from '../types/portfolio'

export type SubdomainState = {
  hostname: string
  mode: SubdomainMode
  slug: string | null
  isLocalhost: boolean
  rootDomain: string
}

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1'])

function parseHostname(hostname: string): SubdomainState {
  const safeHostname = hostname.toLowerCase()
  const configuredRoot = (import.meta.env.VITE_ROOT_DOMAIN ?? 'rinzgroup.com').toLowerCase()

  if (Capacitor.isNativePlatform()) {
    return {
      hostname: safeHostname,
      mode: 'member',
      slug: 'member',
      isLocalhost: false,
      rootDomain: configuredRoot,
    }
  }

  const isLocalhost = LOCAL_HOSTS.has(safeHostname) || safeHostname.endsWith('.localhost')

  const extractSlug = (host: string, suffix: string) => {
    return host.replace(suffix, '').split('.').filter(Boolean)[0] ?? null
  }

  let slug: string | null = null

  if (safeHostname.endsWith(`.${configuredRoot}`)) {
    slug = extractSlug(safeHostname, `.${configuredRoot}`)
  } else if (safeHostname.endsWith('.localhost')) {
    slug = extractSlug(safeHostname, '.localhost')
  }

  if (slug && slug !== 'www') {
    if (slug === 'member') {
      return {
        hostname: safeHostname,
        mode: 'member',
        slug,
        isLocalhost,
        rootDomain: configuredRoot,
      }
    }

    return {
      hostname: safeHostname,
      mode: 'business',
      slug,
      isLocalhost,
      rootDomain: configuredRoot,
    }
  }

  return {
    hostname: safeHostname,
    mode: 'hub',
    slug: null,
    isLocalhost,
    rootDomain: configuredRoot,
  }
}

export function useSubdomain(): SubdomainState {
  return useMemo(() => parseHostname(window.location.hostname), [])
}
