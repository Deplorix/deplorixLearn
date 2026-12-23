/**
 * Generates the next sequential student DeploriX ID in the format:
 * DLX-STU-YYYY-0101, DLX-STU-YYYY-0102, ...
 * Ignores legacy 5+ digit random IDs so numbering cleanly starts at 0101.
 */
export function getNextSequentialStudentId(existingIds: Array<string | undefined | null>): string {
  const year = new Date().getFullYear();
  const prefix = `DLX-STU-${year}-`;
  const fourDigitRegex = new RegExp(`^DLX-STU-${year}-(\\d{4})$`);

  let maxSuffix = 100; // First issued ID becomes 0101
  const existingSet = new Set<string>();

  for (const raw of existingIds) {
    if (!raw) continue;
    const trimmed = String(raw).trim().toUpperCase();
    existingSet.add(trimmed);
    const match = trimmed.match(fourDigitRegex);
    if (match) {
      const num = parseInt(match[1], 10);
      if (!isNaN(num) && num > maxSuffix) {
        maxSuffix = num;
      }
    }
  }

  let nextNum = maxSuffix + 1;
  while (existingSet.has(`${prefix}${String(nextNum).padStart(4, '0')}`)) {
    nextNum++;
  }
  return `${prefix}${String(nextNum).padStart(4, '0')}`;
}
