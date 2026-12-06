import { describe, expect, it } from 'vitest';
import { TILE_H, TILE_W } from '../../src/config';

describe('config', () => {
  it('uses a 2:1 isometric tile ratio', () => {
    expect(TILE_W / TILE_H).toBe(2);
  });
});
