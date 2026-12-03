export const errorKey = (status) =>
  ({ 401: "signIn", 403: "accessDenied", 404: "missing", 429: "tryLater" })[
    status
  ] ?? "operationFailed";
