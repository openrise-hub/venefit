export interface CombineExerciseRef {
  id: string;
  primaryMuscle?: string | null;
}

export interface CombineSelectionResult<TTarget extends { id: string }, TSource extends { id: string }> {
  keptTarget: TTarget[];
  removedTargetIds: string[];
  copiedSource: TSource[];
}

function stripParenthetical(raw: string): string {
  const idx = raw.indexOf('(');
  const head = idx >= 0 ? raw.slice(0, idx).trim() : raw;
  return head || raw;
}

export function resolveCombinedTitle(
  targetName: string | null | undefined,
  sourceName: string | null | undefined,
  fallback = 'Sesión combinada'
): string {
  const cleanTarget = (targetName ?? '').trim();
  const cleanSource = (sourceName ?? '').trim();
  if (!cleanTarget) return cleanSource || fallback;
  if (!cleanSource) return cleanTarget;
  const shortTarget = stripParenthetical(cleanTarget);
  const shortSource = stripParenthetical(cleanSource);
  if (shortTarget.toLowerCase() === shortSource.toLowerCase()) return cleanTarget;
  return `${shortTarget} + ${shortSource}`;
}

export function deriveCombinedMuscleGroups(
  muscles: ReadonlyArray<string | null | undefined>,
  fallbackGroups: readonly string[] = []
): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of muscles) {
    const clean = (raw ?? '').trim();
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
  }
  if (out.length > 0) return out;
  return Array.from(new Set(fallbackGroups.map((g) => g.trim()).filter(Boolean)));
}

export function selectExercisesForCombine<TTarget extends { id: string }, TSource extends { id: string }>(
  targetExercises: readonly TTarget[],
  sourceExercises: readonly TSource[],
  keepTargetIds: readonly string[],
  copySourceIds: readonly string[]
): CombineSelectionResult<TTarget, TSource> {
  const keepSet = new Set(keepTargetIds);
  const copySet = new Set(copySourceIds);

  const keptTarget: TTarget[] = [];
  const removedTargetIds: string[] = [];
  for (const ex of targetExercises) {
    if (keepSet.has(ex.id)) keptTarget.push(ex);
    else removedTargetIds.push(ex.id);
  }

  const copiedSource = sourceExercises.filter((ex) => copySet.has(ex.id));
  return { keptTarget, removedTargetIds, copiedSource };
}
