// What the server kit's middlewares add to every Express request
declare namespace Express {
  interface Request {
    // Signed-in user, set by identify() from the gateway's headers. Read it with requireUserId().
    userId?: string;
  }
}
