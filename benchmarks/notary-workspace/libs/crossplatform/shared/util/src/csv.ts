export function parseCsv(content: string, separator = ';'): Array<Record<string, string>> {
  const [header, ...rows] = content
    .split(/\r?\n/)
    .filter((line) => line.trim() !== '')
    .map((line) => parseLine(line, separator));
  if (header === undefined) {
    return [];
  }
  return rows.map((row, index) => {
    if (row.length !== header.length) {
      throw new Error(`Line ${index + 2}: expected ${header.length} columns but got ${row.length}`);
    }
    return Object.fromEntries(header.map((name, column) => [name, row[column]]));
  });
}

function parseLine(line: string, separator: string): string[] {
  const cells: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    if (char === '"' && quoted && line[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (char === '"') {
      quoted = !quoted;
    } else if (char === separator && !quoted) {
      cells.push(cell);
      cell = '';
    } else {
      cell += char;
    }
  }
  return [...cells, cell];
}
