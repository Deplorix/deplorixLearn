export function moveLessonToTarget<T extends { id: string }>(
  lessons: T[],
  movingLessonId: string,
  targetLessonId: string
): T[] {
  const movingIndex = lessons.findIndex((lesson) => lesson.id === movingLessonId);
  const targetIndex = lessons.findIndex((lesson) => lesson.id === targetLessonId);

  if (movingIndex < 0 || targetIndex < 0 || movingIndex === targetIndex) {
    return lessons;
  }

  const reordered = [...lessons];
  const [movingLesson] = reordered.splice(movingIndex, 1);
  reordered.splice(targetIndex, 0, movingLesson);
  return reordered;
}
