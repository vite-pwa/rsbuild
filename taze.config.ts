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
  ],
  githubActions: {
    style: 'sha',
  },
  depFields: {
    packageManager: false,
  },
})

export default config
