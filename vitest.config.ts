import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [{
    name: 'dsh-published-primitives',
    enforce: 'pre',
    transform(code, id) {
      if (!id.endsWith('/@deepseek-ai/dsh-client-ui-primitives/lib/client.js')) return
      // DSH 0.3 distributes a browser registry script. Run its real factories
      // in registration order with the same React instance as the test tree.
      return `
        import * as react from 'react'
        import * as reactDom from 'react-dom'
        import * as jsx from 'react/jsx-runtime'
        import * as store from '@deepseek-ai/dsh-client-store'
        const modules = new Map([
          ['react', react], ['react-dom', reactDom], ['react/jsx-runtime', jsx],
          ['@deepseek-ai/dsh-client-store', store],
        ])
        const load = ({ id, chunk, factory }) => {
          modules.set(chunk ? './' + chunk : id, factory(name => {
            if (!modules.has(name)) throw new Error('Missing DSH module ' + name)
            return modules.get(name)
          }))
        }
        ${code.replaceAll('window.__ModuleLoader__.load(', 'load(')}
        export const { MarkdownText, writeClipboard } = modules.get('@deepseek-ai/dsh-client-ui-primitives')
      `
    },
  }],
  test: {
    server: { deps: { inline: [/@deepseek-ai\/dsh-client-(ui-primitives|store)/] } },
  },
})
