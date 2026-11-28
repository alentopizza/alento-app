type ReopenSession = {
  businessDate: string;
  status: string;
  closedAt: Date | null;
};

export function cashReopenBlockReason({
  session,
  today,
  isAdmin,
  hasOpenSession,
  hasLaterSession,
}: {
  session: ReopenSession | null;
  today: string;
  isAdmin: boolean;
  hasOpenSession: boolean;
  hasLaterSession: boolean;
}): string | null {
  if (!isAdmin) return "Solo un administrador puede reabrir la caja.";
  if (!session || session.status !== "CLOSED" || !session.closedAt) {
    return "La caja no está cerrada.";
  }
  if (session.businessDate !== today) {
    return "Solo se puede reabrir la caja del día actual.";
  }
  if (hasOpenSession) return "Ya existe una caja abierta.";
  if (hasLaterSession) return "Existe una sesión de caja posterior.";
  return null;
}
