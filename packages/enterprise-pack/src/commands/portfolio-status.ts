import { z } from 'zod';
import { propertiesDao } from '../data/dao/properties.js';
import { fundsDao } from '../data/dao/funds.js';
import { ValidationError } from '../utils/errors.js';

const PortfolioStatusParamsSchema = z.object({
  fund_id: z.string().optional(),
  output_format: z.enum(['summary', 'detailed', 'csv']).default('summary'),
});

type PortfolioStatusParams = z.infer<typeof PortfolioStatusParamsSchema>;

export async function portfolioStatusHandler(argsJson: string): Promise<{ text: string }> {
  let params: PortfolioStatusParams;
  try {
    const raw = JSON.parse(argsJson) as unknown;
    params = PortfolioStatusParamsSchema.parse(raw);
  } catch (err) {
    throw new ValidationError(`Invalid portfolio-status parameters: ${String(err)}`);
  }

  const summary = propertiesDao.getPortfolioSummary(params.fund_id);

  if (summary.count === 0) {
    return {
      text: params.fund_id
        ? `No properties found for fund \`${params.fund_id}\`. Run \`propclaw init\` or sync data from Yardi.`
        : 'No properties in portfolio. Add funds and properties first.',
    };
  }

  if (params.output_format === 'csv') {
    const props = params.fund_id
      ? propertiesDao.findByFund(params.fund_id)
      : fundsDao.list().flatMap((f) => propertiesDao.findByFund(f.fund_id));

    const header = 'property_id,fund_id,address,city,state,asset_class,occupancy,noi_ttm,valuation,dscr_current,ltv_current,rag_status';
    const rows = props.map((p) =>
      [
        p.property_id,
        p.fund_id ?? '',
        `"${p.address ?? ''}"`,
        p.city ?? '',
        p.state ?? '',
        p.asset_class ?? '',
        p.occupancy ?? '',
        p.noi_ttm ?? '',
        p.valuation ?? '',
        p.dscr_current ?? '',
        p.ltv_current ?? '',
        p.rag_status,
      ].join(','),
    );
    return { text: [header, ...rows].join('\n') };
  }

  const fundLabel = params.fund_id
    ? (fundsDao.findById(params.fund_id)?.name ?? params.fund_id)
    : 'All Funds';

  const ragEmoji = (s: number, a: number, r: number) =>
    `🟢 ${s}  🟡 ${a}  🔴 ${r}`;

  const lines = [
    `## Portfolio Status — ${fundLabel}`,
    '',
    `| Metric | Value |`,
    `|--------|-------|`,
    `| Properties | ${summary.count} |`,
    `| Total NOI (TTM) | $${(summary.totalNoi / 1_000_000).toFixed(2)}M |`,
    `| Avg Occupancy | ${(summary.avgOccupancy * 100).toFixed(1)}% |`,
    `| Avg DSCR | ${summary.avgDscr.toFixed(2)} |`,
    `| RAG Status | ${ragEmoji(summary.ragCounts.green, summary.ragCounts.amber, summary.ragCounts.red)} |`,
    '',
    `*Data source: local SQLite DB | Updated: ${new Date().toISOString()}*`,
  ];

  if (params.output_format === 'detailed') {
    const props = params.fund_id
      ? propertiesDao.findByFund(params.fund_id)
      : fundsDao.list().flatMap((f) => propertiesDao.findByFund(f.fund_id));

    lines.push('', '### Properties');
    lines.push('| Address | Class | Occupancy | NOI (TTM) | DSCR | LTV | Status |');
    lines.push('|---------|-------|-----------|-----------|------|-----|--------|');

    for (const p of props) {
      const ragIcon = p.rag_status === 'green' ? '🟢' : p.rag_status === 'amber' ? '🟡' : '🔴';
      lines.push(
        `| ${p.address ?? 'N/A'}, ${p.city ?? ''} | ${p.asset_class ?? 'N/A'} | ${p.occupancy != null ? `${(p.occupancy * 100).toFixed(0)}%` : 'N/A'} | ${p.noi_ttm != null ? `$${(p.noi_ttm / 1_000).toFixed(0)}K` : 'N/A'} | ${p.dscr_current?.toFixed(2) ?? 'N/A'} | ${p.ltv_current != null ? `${(p.ltv_current * 100).toFixed(0)}%` : 'N/A'} | ${ragIcon} |`,
      );
    }
  }

  return { text: lines.join('\n') };
}

export const portfolioStatusCommand = {
  name: 'propclaw-portfolio-status',
  description: 'Get portfolio snapshot with NOI, occupancy, DSCR, and RAG status',
  acceptsArgs: true as const,
  handler: async (ctx: { args?: string }) => portfolioStatusHandler(ctx.args ?? '{}'),
};
