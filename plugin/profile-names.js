/**
 * Canonical names for team profiles that the plugin generates itself.
 *
 * The names stored in the settings file and sent over the HTTP route are not
 * UI copy: they are stable data. The settings page localizes them for display
 * (zh: 默认配置 / 配置 N; en: Default profile / Profile N). Older files stored
 * the generated names in Chinese, so both readers normalize those legacy
 * names to the canonical forms before using or saving them.
 */

export const DEFAULT_PROFILE_NAME = 'Default profile'
export const LEGACY_DEFAULT_PROFILE_NAME = '默认配置'

/** `number` is one-based: the first generated name is `Profile 1`. */
export function generatedProfileName(number) {
  return `Profile ${number}`
}

/**
 * Map the generated names written by releases up to 0.6.0 to their canonical
 * form. A user-chosen name that happens to match one of those generated names
 * is mapped too; other names are returned unchanged.
 */
export function canonicalProfileName(name) {
  if (name === LEGACY_DEFAULT_PROFILE_NAME) return DEFAULT_PROFILE_NAME
  const legacy = /^配置 (\d+)$/.exec(name)
  return legacy === null ? name : generatedProfileName(legacy[1])
}
