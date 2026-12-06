import { defineConfig, bindings } from 'cf/config';

export default defineConfig({
  accountId: '9ba9f92777a1c9b49cfea7910b6ec2fb',
  worker: {
    name: 'venefit',
    compatibilityDate: '2026-12-06',
    compatibilityFlags: ['nodejs_compat'],
    entrypoint: './worker/index.ts',
    assets: {
      notFoundHandling: 'single-page-application',
      runWorkerFirst: ['/api/*']
    },
    observability: {
      enabled: true,
      logs: {
        enabled: true,
        headSamplingRate: 1
      },
      traces: {
        enabled: true,
        headSamplingRate: 0.05
      }
    },
    env: {
      DB: bindings.d1({
        name: 'venefit-db'
      })
    }
  }
});
