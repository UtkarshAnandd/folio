import { getStorage } from '@/services/storage';
import { createAnnotationService, type AnnotationService } from './annotations';

export { AnnotationError, MAX_NOTE_LENGTH, type NewHighlight, type Undo } from './annotations';
export { locateQuote, toPageRects, quoteAt } from './anchor';

let service: AnnotationService | undefined;

/** The app-wide annotation service, backed by the app's storage. */
export function annotations(): AnnotationService {
  service ??= createAnnotationService(getStorage());
  return service;
}
