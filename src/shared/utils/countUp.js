// 數字從 0 跳到目標值的中間值：ease-out（前面快、後面慢），只回整數。
// progress 0～1（超出範圍會夾住）；target 不是正數時直接回 0。
export function countUpValue(target, progress) {
  const goal = Number(target);
  if (!Number.isFinite(goal) || goal <= 0) return 0;

  const p = Math.min(1, Math.max(0, Number(progress) || 0));
  const eased = 1 - (1 - p) ** 3;
  return Math.round(goal * eased);
}
