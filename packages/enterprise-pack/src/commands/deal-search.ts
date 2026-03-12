import { z } from 'zod';
import { dealsDao } from '../data/dao/deals.js';
import { CoStarConnector } from '../integrations/costar.js';
import { configLoader } from '../config/loader.js';
import { ValidationError, ConnectorError } from '../utils/errors.js';
import { logger } from '../utils/logger.js';

const DealSearchParamsSchema = z.object({
  location: z.string().min(1),
  asset_class: z.enum(['office', 'retail', 'industrial', 'multifamily', 'mixed-use', 'hospitality', 'land']).optional(),
  min_price: z.number().positive().optional(),
  max_price: z.number().positive().optional(),
  min_cap_rate: z.number().positive().optional(),
  max_cap_rate: z.number().positive().optional(),
  limit: z.number().int().min(1).max(100).default(20),
  use_cache: z.boolean().default(true),
});

type DealSearchParams = z.infer<typeof DealSearchParamsSchema>;

function formatDealsMarkdown(deals: ReturnType<typeof dealsDao.search>, source: 'cache' | 'live'): string {
  if (deals.length === 0) {
    return '**No deals found** matching the given criteria.';
  }

  const rows = deals.map((d, i) => {
    const price = d.price ? `$${(d.price / 1_000_000).toFixed(2)}M` : 'N/A';
    const capRate = d.cap_rate ? `${(d.cap_rate * 100).toFixed(2)}%` : 'N/A';
    const noi = d.noi ? `$${(d.noi / 1_000).toFixed(0)}K` : 'N/A';
    return `${i + 1}. **${d.address ?? 'Unknown Address'}**, ${d.city ?? ''}, ${d.state ?? ''} — ${d.asset_class ?? 'N/A'} | Price: ${price} | Cap: ${capRate} | NOI: ${noi}`;
  });

  const sourceLabel = source === 'cache' ? '📦 Cached' : '🔴 Live';
  return [
    `**${deals.length} deal(s) found** (${sourceLabel} | Source: ${deals[0]?.source ?? 'unknown'})`,
    '',
    rows.join('\n'),
    '',
    `*IDs: ${deals.map((d) => d.deal_id).join(', ')}*`,
  ].join('\n');
}

export async function dealSearchHandler(argsJson: string): Promise<{ text: string }> {
  let params: DealSearchParams;
  try {
    const raw = JSON.parse(argsJson) as unknown;
    params = DealSearchParamsSchema.parse(raw);
  } catch (err) {
    throw new ValidationError(`Invalid deal-search parameters: ${String(err)}`, []);
  }

  logger.info('deal-search', { location: params.location, asset_class: params.asset_class });

  // 1. Check SQLite cache first
  if (params.use_cache) {
    const cached = dealsDao.search({
      city: params.location.split(',')[0]?.trim(),
      state: params.location.split(',')[1]?.trim(),
      asset_class: params.asset_class,
      minPrice: params.min_price,
      maxPrice: params.max_price,
      minCapRate: params.min_cap_rate,
      maxCapRate: params.max_cap_rate,
      limit: params.limit,
    });

    if (cached.length > 0) {
      return { text: formatDealsMarkdown(cached, 'cache') };
    }
  }

  // 2. Fall back to CoStar API
  const config = configLoader.load();
  const costarConfig = config.integrations.costar;
  if (!costarConfig) {
    return {
      text: '**No results** — CoStar integration is not configured. Add `integrations.costar` to your PropClaw config.',
    };
  }

  try {
    const costar = new CoStarConnector(costarConfig);
    const deals = await costar.searchDeals({
      location: params.location,
      assetClass: params.asset_class,
      minPrice: params.min_price,
      maxPrice: params.max_price,
      minCapRate: params.min_cap_rate,
      maxCapRate: params.max_cap_rate,
      limit: params.limit,
    });

    // Upsert to local cache
    const expiresAt = new Date(Date.now() + costarConfig.cacheHours * 3_600_000).toISOString();
    for (const deal of deals) {
      dealsDao.upsert({
        deal_id: deal.deal_id,
        source: 'costar',
        address: deal.address,
        city: deal.city,
        state: deal.state,
        asset_class: deal.asset_class,
        price: deal.price,
        noi: deal.noi,
        cap_rate: deal.cap_rate,
        raw_json: JSON.stringify(deal),
        fetched_at: new Date().toISOString(),
        expires_at: expiresAt,
      });
    }

    return { text: formatDealsMarkdown(deals, 'live') };
  } catch (err) {
    if (err instanceof ConnectorError) {
      return { text: `**CoStar API error**: ${err.message}. Try again later or check your API key.` };
    }
    throw err;
  }
}

export const dealSearchCommand = {
  name: 'propclaw-deal-search',
  description: 'Search for commercial real estate investment opportunities',
  acceptsArgs: true as const,
  handler: async (ctx: { args?: string }) => dealSearchHandler(ctx.args ?? '{}'),
};
