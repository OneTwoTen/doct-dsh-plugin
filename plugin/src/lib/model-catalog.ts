/**
 * Read the Host model catalog across DSH releases.
 *
 * DSH 0.2 exposed `sessionController.modelCatalog()`. Since DSH 0.2.3-alpha.3
 * the settings controller owns the same catalog on `modelController.catalog()`
 * (and the browser reaches it as `remote.models.catalog()`). The plugin keeps
 * both lookup paths so a profile that mounts only one of the two still works.
 */

/** The modern `modelController` slice that publishes the live catalog. */
export interface ModelCatalogController {
  catalog?(): Promise<unknown>
}

/** The legacy `sessionController` member that published the catalog. */
export interface LegacyModelCatalogController {
  modelCatalog?(): Promise<unknown>
}

/**
 * Prefer `modelController.catalog()`, falling back to the legacy member when
 * an older Host has no `modelController`.
 *
 * @param modelController the modern catalog owner, when mounted.
 * @param sessionController the legacy owner, when it still exposes the method.
 * @returns the raw catalog answer, shaped as `{ default, groups, failures }`.
 * @throws when neither service exposes a catalog.
 */
export async function readModelCatalogFrom<T = unknown>(
  modelController: ModelCatalogController | undefined,
  sessionController: LegacyModelCatalogController | undefined,
): Promise<T> {
  if (typeof modelController?.catalog === 'function') {
    return await modelController.catalog() as T
  }
  if (typeof sessionController?.modelCatalog === 'function') {
    return await sessionController.modelCatalog() as T
  }
  throw new Error('this DSH build exposes no model catalog (modelController.catalog is unavailable)')
}

/**
 * Resolve the modern catalog owner from a plugin context and read it.
 *
 * @param ctx a context exposing `get(name)`.
 * @param sessionController the legacy owner for older Hosts.
 * @returns the raw catalog answer.
 */
export async function readHostModelCatalog<T = unknown>(
  ctx: { get<T = unknown>(name: string): T | undefined },
  sessionController: LegacyModelCatalogController | undefined,
): Promise<T> {
  return await readModelCatalogFrom<T>(ctx.get<ModelCatalogController>('modelController'), sessionController)
}
