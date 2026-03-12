import { getDb } from '../db.js';
import { randomUUID } from 'node:crypto';

export interface UnderwritingModel {
  model_id: string;
  deal_id: string;
  assumptions_json: string;
  outputs_json: string;
  xlsx_path?: string;
  memo_path?: string;
  created_by?: string;
  created_at: string;
}

export interface UwAssumptions {
  holdYears: number;
  purchasePrice: number;
  exitCapRate: number;
  rentGrowthRate: number;
  expenseGrowthRate: number;
  vacancyRate: number;
  capExReserve: number;
  loanAmount?: number;
  interestRate?: number;
  loanTermYears?: number;
}

export interface UwOutputs {
  irr?: number;
  equityMultiple?: number;
  dscr?: number;
  ltv?: number;
  noi?: number;
  purchaseCapRate?: number;
  exitCapRate?: number;
  sensitivityMatrix?: Record<string, Record<string, number>>;
}

export class UnderwritingModelsDao {
  create(
    dealId: string,
    assumptions: UwAssumptions,
    outputs: UwOutputs,
    createdBy?: string,
  ): string {
    const modelId = `uw_${randomUUID()}`;
    getDb()
      .prepare(`
        INSERT INTO underwriting_models (model_id, deal_id, assumptions_json, outputs_json, created_by)
        VALUES (@model_id, @deal_id, @assumptions_json, @outputs_json, @created_by)
      `)
      .run({
        model_id: modelId,
        deal_id: dealId,
        assumptions_json: JSON.stringify(assumptions),
        outputs_json: JSON.stringify(outputs),
        created_by: createdBy ?? null,
      });
    return modelId;
  }

  updatePaths(modelId: string, xlsxPath: string, memoPath: string): void {
    getDb()
      .prepare('UPDATE underwriting_models SET xlsx_path = ?, memo_path = ? WHERE model_id = ?')
      .run(xlsxPath, memoPath, modelId);
  }

  findByDeal(dealId: string): UnderwritingModel[] {
    return getDb()
      .prepare('SELECT * FROM underwriting_models WHERE deal_id = ? ORDER BY created_at DESC')
      .all(dealId) as UnderwritingModel[];
  }

  findById(modelId: string): UnderwritingModel | undefined {
    return getDb()
      .prepare('SELECT * FROM underwriting_models WHERE model_id = ?')
      .get(modelId) as UnderwritingModel | undefined;
  }
}

export const underwritingModelsDao = new UnderwritingModelsDao();
