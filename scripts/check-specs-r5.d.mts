export interface SpecValidationResult {
  ok: boolean;
  errors: string[];
  summary?: {
    routes: number;
    entities: number;
    coreModules: number;
    activeFlows: number;
  };
}

export function validateSpecsConsistency(rootDir?: string): SpecValidationResult;
