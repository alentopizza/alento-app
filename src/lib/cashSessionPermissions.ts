export function canReopenCashSession(roles: readonly string[]) {
  return roles.includes("ADMIN");
}
