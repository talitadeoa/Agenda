export function fixtureFactory(defaults) {
  return (overrides = {}) => ({ ...defaults, ...overrides });
}
