export const authentication = (provider) => ({
  signIn: () => provider.signIn(),
  signOut: () => provider.signOut(),
  session: () => provider.session(),
});
