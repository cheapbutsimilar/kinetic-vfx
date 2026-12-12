// 256px 소스 분석에서 한 번만 계산한다. 영상도 같은 프로필을 유지해 노출 펌핑을 피한다.
export function adaptiveBalance(low: number, median: number, high: number) {
  const contrast = high - low;
  const exposure = Math.abs(median - 0.5) * 2;
  const retain = 0.06 + 0.12 * exposure + (0.1 * Math.max(0, contrast - 0.6)) / 0.4;
  return {
    retain,
    shadow: 0.012 + 0.035 * Math.max(0, 1 - low / 0.15),
    highlight: 0.012 + 0.035 * Math.max(0, (high - 0.85) / 0.15),
  };
}
export type Balance = ReturnType<typeof adaptiveBalance>;
