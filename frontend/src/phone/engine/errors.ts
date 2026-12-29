/** In plain words: "no, because …" from the phone's rules, with the same status and words the Mac's server uses. */
export class RuleError extends Error {
  constructor(message: string, readonly status = 400) {
    super(message);
  }
}
