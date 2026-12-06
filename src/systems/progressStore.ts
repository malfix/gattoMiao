import { emptyProgress, parseProgress, recordCompletion, serializeProgress, type Completion, type CompletionResult, type Progress } from '../core/progress';
import { storage } from './storage';

const STORAGE_KEY = 'gattoMiao.progress';

let current: Progress = parseProgress(storage.get(STORAGE_KEY));

/** Saved progress (completed levels and records), persisted in localStorage. */
export const progressStore = {
  get(): Readonly<Progress> {
    return current;
  },
  complete(levelKey: string, c: Completion): CompletionResult {
    const result = recordCompletion(current, levelKey, c);
    current = result.progress;
    storage.set(STORAGE_KEY, serializeProgress(current));
    return result;
  },
  reset(): void {
    current = emptyProgress();
    storage.remove(STORAGE_KEY);
  },
};
