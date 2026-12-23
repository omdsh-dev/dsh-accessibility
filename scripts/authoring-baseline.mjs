import { PATCHED_DSH_REVISION } from './verify-assembled-baseline.mjs'

/** Current authoring candidate; historical evidence keeps its original versions. */
export const AUTHORING_DSH_VERSION = '0.3.0-rc.4'
export const AUTHORING_COMPOSITION_VERSION = '0.1.0-alpha.4'
export const AUTHORING_LAB_VERSION = '0.1.4-alpha.5'

export function assertAuthoringBaseline(dsh, composition, lab, coreRevision) {
  if (dsh.version !== AUTHORING_DSH_VERSION) {
    throw new Error('authoring lab requires DSH ' + AUTHORING_DSH_VERSION)
  }
  if (coreRevision !== PATCHED_DSH_REVISION) {
    throw new Error('authoring lab requires the patched DSH revision ' + PATCHED_DSH_REVISION)
  }
  if (composition.name !== '@oh-my-dsh/dsh-a11y-local-preview'
    || composition.version !== AUTHORING_COMPOSITION_VERSION) {
    throw new Error('authoring lab requires the exact local-preview candidate')
  }
  if (lab.name !== '@oh-my-dsh/dsh-accessibility' || lab.version !== AUTHORING_LAB_VERSION) {
    throw new Error('authoring lab requires the exact accessibility-lab candidate')
  }
}
