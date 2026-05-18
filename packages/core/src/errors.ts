export class TaskNotFoundError extends Error {
  readonly id: string;
  readonly availableIds: string[];

  constructor(id: string, availableIds: string[]) {
    super(`Task not found: ${id}`);
    this.name = 'TaskNotFoundError';
    this.id = id;
    this.availableIds = availableIds;
  }
}

export class ParseError extends Error {
  readonly line: number | undefined;

  constructor(message: string, line?: number) {
    super(message);
    this.name = 'ParseError';
    this.line = line;
  }
}
