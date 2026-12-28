import type { CheckOptions } from 'taze'
import { defineConfig } from 'taze'

const config: Partial<CheckOptions> = defineConfig({
  recursive: true,
  write: true,
  includeLocked: true,
  maturityPeriod: 7,
  peer: false,
  mode: 'minor',
  exclude: [
    'taze',
    'node',
    // pin legacy solid-js: 1.9.20 => possible takeover: will require provenance
    // check:
    // - https://discord.com/channels/722131463138705510/1576215029496291430
    // - https://github.com/vite-pwa/unplugin-pwa/actions/runs/45186997678/job/137735105526
    'solid-js',
  ],
  githubActions: {
    style: 'sha',
  },
  depFields: {
    packageManager: false,
  },
})

export default config
