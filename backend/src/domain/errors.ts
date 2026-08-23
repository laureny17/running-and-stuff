export class DomainError extends Error {
  statusCode: number;

  constructor(statusCode: number, message: string) {
    super(message);
    this.name = 'DomainError';
    this.statusCode = statusCode;
  }
}

export class NotFoundError extends DomainError {
  constructor(message = 'not found') {
    super(404, message);
  }
}

export class BadRequestError extends DomainError {
  constructor(message = 'bad request') {
    super(400, message);
  }
}

export class ForbiddenError extends DomainError {
  constructor(message = 'forbidden') {
    super(403, message);
  }
}
