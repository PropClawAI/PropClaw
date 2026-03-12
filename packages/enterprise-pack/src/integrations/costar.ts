import { BaseConnector } from './base.js';
import type { CoStarConfig } from '../config/schema.js';
import type { DealSummary } from '../data/dao/deals.js';

export interface CoStarSearchParams {
  location: string;
  assetClass?: string;
  minPrice?: number;
  maxPrice?: number;
  minCapRate?: number;
  maxCapRate?: number;
  limit?: number;
}

export interface CoStarDealDetail {
  id: string;
  address: string;
  city: string;
  state: string;
  zip: string;
  assetClass: string;
  listingPrice: number;
  noi: number;
  capRate: number;
  squareFeet?: number;
  yearBuilt?: number;
  occupancy?: number;
  description?: string;
  listingUrl?: string;
}

export interface CoStarComp {
  saleId: string;
  address: string;
  city: string;
  state: string;
  salePrice: number;
  capRate?: number;
  saleDate: string;
  squareFeet?: number;
  pricePerSf?: number;
}

export class CoStarConnector extends BaseConnector {
  readonly name = 'costar';

  constructor(private readonly config: CoStarConfig) {
    super(config.baseUrl, config.rateLimit ?? 100);
  }

  private get authHeaders(): Record<string, string> {
    return { Authorization: `Bearer ${this.config.apiKey}` };
  }

  async searchDeals(params: CoStarSearchParams): Promise<DealSummary[]> {
    const query = new URLSearchParams();
    query.set('location', params.location);
    if (params.assetClass) query.set('propertyType', params.assetClass);
    if (params.minPrice != null) query.set('minPrice', String(params.minPrice));
    if (params.maxPrice != null) query.set('maxPrice', String(params.maxPrice));
    if (params.minCapRate != null) query.set('minCapRate', String(params.minCapRate));
    if (params.maxCapRate != null) query.set('maxCapRate', String(params.maxCapRate));
    query.set('limit', String(params.limit ?? 50));

    const response = await this.request<{ listings: CoStarDealDetail[] }>(
      `/listings?${query.toString()}`,
      { headers: this.authHeaders },
    );

    return response.listings.map((l) => ({
      deal_id: `costar_${l.id}`,
      source: 'costar',
      address: l.address,
      city: l.city,
      state: l.state,
      asset_class: l.assetClass,
      price: l.listingPrice,
      noi: l.noi,
      cap_rate: l.capRate,
      fetched_at: new Date().toISOString(),
    }));
  }

  async getDealDetails(costarId: string): Promise<CoStarDealDetail> {
    return this.request<CoStarDealDetail>(`/listings/${costarId}`, {
      headers: this.authHeaders,
    });
  }

  async getComps(params: {
    location: string;
    assetClass: string;
    radiusMiles?: number;
    maxResults?: number;
  }): Promise<CoStarComp[]> {
    const query = new URLSearchParams({
      location: params.location,
      propertyType: params.assetClass,
      radiusMiles: String(params.radiusMiles ?? 5),
      limit: String(params.maxResults ?? 20),
    });

    const response = await this.request<{ comps: CoStarComp[] }>(
      `/comps?${query.toString()}`,
      { headers: this.authHeaders },
    );

    return response.comps;
  }

  override async healthCheck(): Promise<boolean> {
    try {
      await this.request('/status', { headers: this.authHeaders });
      return true;
    } catch {
      return false;
    }
  }
}
