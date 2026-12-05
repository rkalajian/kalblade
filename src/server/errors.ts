/** An error whose status and message are safe to send to the browser. */
export class HttpError extends Error {
  constructor(readonly status: number, message: string) {
    super(message);
  }
}

export const signInAgain = () => new HttpError(401, 'Sign in again.');
