import { Factory, ModelManager, Serializer } from "@accordproject/concerto-core";
import { loadBundledModels } from "../modelCache";

/**
 * Validates template inputs before running expensive rebuild operations.
 * Uses official library validators to ensure zero false positives/negatives.
 * Only validates what can be checked without external dependencies.
 * 
 * @param template - Template markdown string (not validated - would require external models)
 * @param model - CTO model string
 * @param data - JSON data string
 * @throws Error with specific validation message if any input is invalid
 */
export async function validateBeforeRebuild(
  _template: string,
  model: string,
  data: string
): Promise<void> {
  // 1. Validate JSON (fastest check)
  try {
    JSON.parse(data);
  } catch (error) {
    throw new Error(`Invalid JSON data: ${error instanceof Error ? error.message : String(error)}`);
  }

  // 2. Validate CTO model syntax using ModelManager. The bundled Accord
  // Project models are preloaded so imports targeting them resolve without
  // any network call.
  const modelManager = new ModelManager();
  try {
    loadBundledModels(modelManager);
    // Validate the model against the preloaded bundle. With offline:true and
    // validation enabled, an unbundled external import surfaces here as a
    // missing-namespace error instead of slipping through to the full rebuild.
    modelManager.addCTOModel(model, undefined, false);
  } catch (error) {
    throw new Error(`Invalid CTO model: ${error instanceof Error ? error.message : String(error)}`);
  }

  // 3. Validate the data against the model. The template engine only checks
  // this after parsing the grammar, so a grammar error would otherwise mask
  // a data/model mismatch and "data matches model" would show green unearned.
  try {
    const factory = new Factory(modelManager);
    const serializer = new Serializer(factory, modelManager, {});
    serializer.fromJSON(JSON.parse(data), {});
  } catch (error) {
    throw new Error(`Data does not match model: ${error instanceof Error ? error.message : String(error)}`);
  }
}
