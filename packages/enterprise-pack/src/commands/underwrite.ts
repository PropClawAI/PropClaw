import { z } from 'zod';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dealsDao } from '../data/dao/deals.js';
import { underwritingModelsDao } from '../data/dao/underwriting-models.js';
import type { UwAssumptions, UwOutputs } from '../data/dao/underwriting-models.js';
import { configLoader, ConfigLoader } from '../config/loader.js';
import { ValidationError, SkillError, NotFoundError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const execFileAsync = promisify(execFile);
const __dirname = dirname(fileURLToPath(import.meta.url));
const DCF_SCRIPT = join(__dirname, '..', 'python', 'dcf_model.py');

const UnderwriteParamsSchema = z.object({
  deal_id: z.string().min(1),
  purchase_price: z.number().positive(),
  hold_years: z.number().int().min(1).max(30).optional(),
  exit_cap_rate: z.number().positive().max(0.3).optional(),
  rent_growth_rate: z.number().min(-0.2).max(0.5).default(0.03),
  expense_growth_rate: z.number().min(-0.2).max(0.5).default(0.02),
  vacancy_rate: z.number().min(0).max(1).default(0.05),
  capex_reserve: z.number().min(0).default(0.01),
  loan_amount: z.number().positive().optional(),
  interest_rate: z.number().positive().max(0.3).optional(),
  loan_term_years: z.number().int().positive().optional(),
  created_by: z.string().optional(),
});

type UnderwriteParams = z.infer<typeof UnderwriteParamsSchema>;

export async function underwriteHandler(argsJson: string): Promise<{ text: string }> {
  let params: UnderwriteParams;
  try {
    const raw = JSON.parse(argsJson) as unknown;
    params = UnderwriteParamsSchema.parse(raw);
  } catch (err) {
    throw new ValidationError(`Invalid underwrite parameters: ${String(err)}`);
  }

  const config = configLoader.load();
  const uwConfig = config.underwriting;

  // 1. Fetch deal data
  const deal = dealsDao.findById(params.deal_id);
  if (!deal) throw new NotFoundError('Deal', params.deal_id);

  const assumptions: UwAssumptions = {
    holdYears: params.hold_years ?? uwConfig.defaultHoldYears,
    purchasePrice: params.purchase_price,
    exitCapRate: params.exit_cap_rate ?? uwConfig.defaultExitCapRate,
    rentGrowthRate: params.rent_growth_rate,
    expenseGrowthRate: params.expense_growth_rate,
    vacancyRate: params.vacancy_rate,
    capExReserve: params.capex_reserve,
    loanAmount: params.loan_amount,
    interestRate: params.interest_rate,
    loanTermYears: params.loan_term_years,
  };

  const dealData = {
    deal_id: deal.deal_id,
    address: deal.address,
    asset_class: deal.asset_class,
    noi: deal.noi ?? 0,
    cap_rate: deal.cap_rate ?? 0,
  };

  // 2. Run Python DCF model
  const runId = randomUUID();
  const outputDir = ConfigLoader.resolvePath(
    join(uwConfig.outputDir, runId),
  );
  mkdirSync(outputDir, { recursive: true });

  const inputPath = join(tmpdir(), `propclaw-uw-input-${runId}.json`);
  const outputPath = join(outputDir, 'model.json');
  const xlsxPath = join(outputDir, 'model.xlsx');

  writeFileSync(inputPath, JSON.stringify({ deal: dealData, assumptions }));

  logger.info('Running DCF model', { deal_id: params.deal_id, runId });

  let outputs: UwOutputs;
  try {
    await execFileAsync(uwConfig.pythonBin, [DCF_SCRIPT, inputPath, outputDir], {
      timeout: 60_000,
    });
    const raw = JSON.parse(readFileSync(outputPath, 'utf-8')) as UwOutputs;
    outputs = raw;
  } catch (err) {
    throw new SkillError(`DCF model execution failed: ${String(err)}`, err);
  }

  // 3. Check risk thresholds
  const thresholds = uwConfig.riskThresholds;
  const hitlRequired =
    (outputs.dscr != null && outputs.dscr < thresholds.dscr) ||
    (outputs.ltv != null && outputs.ltv > thresholds.ltv);

  // 4. Save model to DB
  const modelId = underwritingModelsDao.create(
    params.deal_id,
    assumptions,
    outputs,
    params.created_by,
  );
  underwritingModelsDao.updatePaths(modelId, xlsxPath, join(outputDir, 'memo.md'));

  // 5. Generate investment memo markdown
  const memo = generateMemo(deal.address ?? 'Unknown Property', assumptions, outputs, hitlRequired);

  // 6. Write memo to disk
  const memoPath = join(outputDir, 'memo.md');
  writeFileSync(memoPath, memo);

  const riskBanner = hitlRequired
    ? '\n\n> ⚠️ **HITL Approval Required**: Risk thresholds exceeded. This model requires human review before proceeding.'
    : '';

  return {
    text: [
      `## Underwriting Model: ${deal.address ?? params.deal_id}`,
      '',
      `**Model ID:** \`${modelId}\``,
      `**Excel:** \`${xlsxPath}\``,
      '',
      '### Key Metrics',
      `| Metric | Value |`,
      `|--------|-------|`,
      `| IRR | ${outputs.irr != null ? `${(outputs.irr * 100).toFixed(2)}%` : 'N/A'} |`,
      `| Equity Multiple | ${outputs.equityMultiple != null ? `${outputs.equityMultiple.toFixed(2)}x` : 'N/A'} |`,
      `| DSCR | ${outputs.dscr != null ? outputs.dscr.toFixed(2) : 'N/A'} |`,
      `| LTV | ${outputs.ltv != null ? `${(outputs.ltv * 100).toFixed(1)}%` : 'N/A'} |`,
      `| Purchase Cap Rate | ${outputs.purchaseCapRate != null ? `${(outputs.purchaseCapRate * 100).toFixed(2)}%` : 'N/A'} |`,
      `| Exit Cap Rate | ${(assumptions.exitCapRate * 100).toFixed(2)}% |`,
      '',
      memo,
      riskBanner,
    ].join('\n'),
  };
}

function generateMemo(
  address: string,
  assumptions: UwAssumptions,
  outputs: UwOutputs,
  hitlRequired: boolean,
): string {
  return [
    `## Investment Memo — ${address}`,
    '',
    `*Generated: ${new Date().toISOString()} | Data sources: SQLite local DB | Status: ${hitlRequired ? 'PENDING REVIEW' : 'APPROVED FOR REVIEW'}*`,
    '',
    '### Executive Summary',
    `This analysis evaluates a ${assumptions.holdYears}-year hold of ${address} at a purchase price of $${(assumptions.purchasePrice / 1_000_000).toFixed(2)}M.`,
    '',
    '### Assumptions',
    `- Hold Period: ${assumptions.holdYears} years`,
    `- Purchase Price: $${(assumptions.purchasePrice / 1_000_000).toFixed(2)}M`,
    `- Exit Cap Rate: ${(assumptions.exitCapRate * 100).toFixed(2)}%`,
    `- Rent Growth: ${(assumptions.rentGrowthRate * 100).toFixed(1)}%/yr`,
    `- Expense Growth: ${(assumptions.expenseGrowthRate * 100).toFixed(1)}%/yr`,
    `- Vacancy Rate: ${(assumptions.vacancyRate * 100).toFixed(1)}%`,
    assumptions.loanAmount
      ? `- Loan: $${(assumptions.loanAmount / 1_000_000).toFixed(2)}M @ ${((assumptions.interestRate ?? 0) * 100).toFixed(2)}%`
      : '- Financing: All-cash',
    '',
    '### Risk Flags',
    outputs.dscr != null && outputs.dscr < 1.25
      ? `- ⚠️ Low DSCR: ${outputs.dscr.toFixed(2)} (threshold: 1.25)`
      : '- ✅ DSCR within acceptable range',
    outputs.ltv != null && outputs.ltv > 0.70
      ? `- ⚠️ High LTV: ${(outputs.ltv * 100).toFixed(1)}% (threshold: 70%)`
      : '- ✅ LTV within acceptable range',
  ].join('\n');
}

export const underwriteCommand = {
  name: 'propclaw-underwrite',
  description: 'Build a DCF underwriting model for a deal',
  acceptsArgs: true as const,
  handler: async (ctx: { args?: string }) => underwriteHandler(ctx.args ?? '{}'),
};
