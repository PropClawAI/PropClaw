import { logger } from '../utils/logger.js';

export interface IndexableDocument {
  documentId: string;
  text: string;
  metadata: {
    type: string;
    fundId?: string;
    propertyId?: string;
    title?: string;
    createdAt?: string;
  };
}

/**
 * MemoryIndexService wraps OpenClaw's native memory tool for document indexing.
 *
 * TODO (Phase 3): Integrate with the actual openclaw memory tool API.
 * The memory tool uses text-embedding-3-small embeddings and returns
 * document IDs for vector similarity search.
 */
export class MemoryIndexService {
  async indexDocument(doc: IndexableDocument): Promise<void> {
    // TODO: Call openclaw memory tool to create/update embedding
    logger.info('Memory indexing (stub)', { documentId: doc.documentId, type: doc.metadata.type });
  }

  async removeDocument(documentId: string): Promise<void> {
    // TODO: Call openclaw memory tool to remove embedding
    logger.info('Memory remove (stub)', { documentId });
  }
}

export const memoryIndexService = new MemoryIndexService();
