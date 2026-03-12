import { logger } from '../utils/logger.js';

export interface MemorySearchFilter {
  type?: string;
  fundId?: string;
  propertyId?: string;
}

export interface MemorySearchResult {
  documentId: string;
  score: number;
  metadata: Record<string, unknown>;
  excerpt?: string;
}

/**
 * MemorySearchService wraps OpenClaw's native memory_search tool.
 *
 * TODO (Phase 3): Integrate with the actual openclaw memory_search API.
 */
export class MemorySearchService {
  async search(
    query: string,
    filters: MemorySearchFilter = {},
    topK = 10,
  ): Promise<MemorySearchResult[]> {
    // TODO: Call openclaw memory_search tool with query and metadata filters
    logger.info('Memory search (stub)', { query, filters, topK });
    return [];
  }
}

export const memorySearchService = new MemorySearchService();
