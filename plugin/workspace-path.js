/**
 * Main directory of a DSH workspace under the 0.4 environment model.
 *
 * A project no longer stores a path of its own: it names a default environment
 * through `defaultEnvironmentId`, and the registry's environment view resolves
 * that id to the directory. Returns undefined when the workspace carries no
 * usable environment, so callers can fall back to the session's cwd.
 */
export function workspaceDirectory(ctx, workspace) {
  if (workspace === null || workspace === undefined) return undefined
  const environmentId = workspace.defaultEnvironmentId
  if (typeof environmentId !== 'string' || environmentId === '') return undefined
  const environments = ctx?.workspaceRegistry?.environments
  if (environments === undefined || environments === null || typeof environments.mainDirectory !== 'function') return undefined
  try {
    const directory = environments.mainDirectory(environmentId)
    return typeof directory === 'string' && directory !== '' ? directory : undefined
  } catch {
    return undefined
  }
}

/**
 * Resolve the workspace that owns a session, falling back to the directory.
 *
 * DSH 0.4 records workspace membership by session id, and several workspaces
 * may start in one directory, so the owning workspace is authoritative. A
 * session no workspace accounts for falls back to the first workspace whose
 * main directory matches its cwd, which keeps older callers and tests working.
 */
export async function workspaceOfSession(ctx, sessionId, cwd) {
  const registry = ctx?.workspaceRegistry
  if (typeof sessionId === 'string' && sessionId !== '' && typeof registry?.resolveBySession === 'function') {
    try {
      const workspace = registry.resolveBySession(sessionId)
      if (workspace !== undefined && workspace !== null) return workspace
    } catch {
      /* fall through to the directory lookup */
    }
  }
  if (typeof cwd !== 'string' || cwd === '') return undefined
  if (typeof registry?.resolveByPath !== 'function') return undefined
  try {
    return await registry.resolveByPath(cwd)
  } catch {
    return undefined
  }
}
