// Split View 좌우 비율 — 클램프 범위와 localStorage 저장. 드래그(React 밖)에서도 쓰도록 순수 함수로 둔다.
import { SPLIT_KEY } from './constants';

/** 좌측 프리뷰가 가질 수 있는 최소·최대 비율 — 어느 쪽도 찌그러지지 않는 선 */
export const SPLIT_MIN = 0.2;
export const SPLIT_MAX = 0.75;
/** 기본값(반반) — 경계선 더블클릭으로 돌아온다 */
export const SPLIT_DEFAULT = 0.5;

export const clampSplit = (v: number): number => Math.max(SPLIT_MIN, Math.min(SPLIT_MAX, v));

/** 저장된 비율 (없거나 깨졌으면 50%) */
export function readSplit(): number {
  try {
    const raw = Number(localStorage.getItem(SPLIT_KEY));
    if (Number.isFinite(raw) && raw > 0) return clampSplit(raw);
  } catch {
    /* 저장본 없음 */
  }
  return SPLIT_DEFAULT;
}

/** 마지막으로 조절한 비율 저장 — 다음 Split View 진입에도 유지된다 */
export function saveSplit(v: number): void {
  try {
    localStorage.setItem(SPLIT_KEY, String(clampSplit(v)));
  } catch {
    /* private mode — 저장만 건너뛴다 */
  }
}
