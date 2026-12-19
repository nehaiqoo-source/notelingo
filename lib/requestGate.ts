export interface RequestGate {
  next(): number;
  isLatest(id: number): boolean;
}

export function createRequestGate(): RequestGate {
  let current = 0;
  return {
    next() {
      current += 1;
      return current;
    },
    isLatest(id: number) {
      return id === current;
    },
  };
}
