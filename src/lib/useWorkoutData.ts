import useSWR from 'swr';
import { getRoutineForDay, getWeekRoutines } from './api';
import type { DayWorkout, RoutineExercise } from '../types';

const EMPTY_EXERCISES: RoutineExercise[] = [];

export function useRoutineForDay(clientId?: string, dateStr?: string) {
  const key = clientId && dateStr ? (['routine', clientId, dateStr] as const) : null;

  const { data, error, isLoading, mutate } = useSWR<DayWorkout | null>(
    key,
    ([, cId, date]: readonly [string, string, string]) => getRoutineForDay(cId, date),
    { revalidateOnFocus: false, dedupingInterval: 5000 }
  );

  return {
    routineData: data?.routine ?? null,
    exercisesList: data?.exercises ?? EMPTY_EXERCISES,
    isLoading,
    isError: error,
    mutate
  };
}

export function useWeekRoutinesList(clientId?: string, dateStrings?: string[]) {
  const sortedDates = dateStrings && dateStrings.length > 0 ? dateStrings.toSorted().join(',') : null;
  const key = clientId && sortedDates ? (['week_routines', clientId, sortedDates] as const) : null;

  const { data, error, isLoading, mutate } = useSWR<Record<string, DayWorkout | null>>(
    key,
    ([, cId, csv]: readonly [string, string, string]) => getWeekRoutines(cId, csv.split(',')),
    { revalidateOnFocus: false, dedupingInterval: 5000 }
  );

  return {
    weekData: data ?? {},
    isLoading,
    isError: error,
    mutateWeek: mutate
  };
}
