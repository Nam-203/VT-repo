/**
 * In-memory Bloom Filter using three independent hash functions.
 * Provides probabilistic set membership checks with zero false negatives.
 */
export class BloomFilter {
  private readonly size: number;
  private readonly bits: Uint8Array;

  constructor(size: number) {
    this.size = size;
    this.bits = new Uint8Array(size);
  }

  private hash1(value: string): number {
    let hash = 0;
    for (let i = 0; i < value.length; i++) {
      hash = (hash + value.charCodeAt(i)) % this.size;
    }
    return hash;
  }

  private hash2(value: string): number {
    let hash = 5381;
    for (let i = 0; i < value.length; i++) {
      hash = (hash * 33) ^ value.charCodeAt(i);
    }
    return Math.abs(hash) % this.size;
  }

  private hash3(value: string): number {
    let hash = 7;
    for (let i = 0; i < value.length; i++) {
      hash = (hash * 31 + value.charCodeAt(i)) % this.size;
    }
    return hash;
  }

  /** Insert a value into the filter. */
  add(value: string): void {
    this.bits[this.hash1(value)] = 1;
    this.bits[this.hash2(value)] = 1;
    this.bits[this.hash3(value)] = 1;
  }

  /**
   * Test whether a value is possibly in the set.
   * Returns `false` → definitely not in set.
   * Returns `true`  → probably in set (verify against DB).
   */
  has(value: string): boolean {
    return (
      this.bits[this.hash1(value)] === 1 &&
      this.bits[this.hash2(value)] === 1 &&
      this.bits[this.hash3(value)] === 1
    );
  }

  /** Remove all entries (reset the filter). */
  reset(): void {
    this.bits.fill(0);
  }
}