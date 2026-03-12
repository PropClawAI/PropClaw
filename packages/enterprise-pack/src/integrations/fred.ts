import { BaseConnector } from './base.js';
import { logger } from '../utils/logger.js';

export interface FredObservation {
  date: string;
  value: string;
}

export interface FredSeriesResult {
  seriesId: string;
  title: string;
  observations: FredObservation[];
}

/**
 * FRED (Federal Reserve Economic Data) connector.
 * TODO (Phase 3): Implement full FRED API integration.
 */
export class FredConnector extends BaseConnector {
  readonly name = 'fred';

  constructor(apiKey?: string) {
    super('https://api.stlouisfed.org/fred', 60);
    void apiKey; // Will be used in full implementation
  }

  async getSeries(_seriesId: string, _startDate?: string, _endDate?: string): Promise<FredSeriesResult> {
    // TODO: Implement real FRED API call
    logger.info('FRED getSeries (stub)');
    return { seriesId: _seriesId, title: 'Stub', observations: [] };
  }

  /** Common series shortcuts */
  async get10YearTreasuryRate(): Promise<number | null> {
    const result = await this.getSeries('DGS10');
    const latest = result.observations.at(-1);
    if (!latest || latest.value === '.') return null;
    return parseFloat(latest.value);
  }

  async getSofr(): Promise<number | null> {
    const result = await this.getSeries('SOFR');
    const latest = result.observations.at(-1);
    if (!latest || latest.value === '.') return null;
    return parseFloat(latest.value);
  }
}
