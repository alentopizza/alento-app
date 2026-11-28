import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireStaffSession } from "@/lib/auth";
import { staffAuditActor, writeAuditLog } from "@/lib/auditLog";
import {
  cashReceivedPaymentWhere,
  cashRefundWhere,
} from "@/lib/cashMovementScope";

const DENOMINATIONS = [
  50,
  100,
  200,
  500,
  1000,
  2000,
  5000,
  10000,
  20000,
  50000,
  100000,
] as const;

function validDate(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function todayBogota() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Bogota",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function nonNegativeMoney(value: unknown, label: string) {
  const amount = Number(value ?? 0);
  if (!Number.isFinite(amount) || amount < 0) {
    throw new Error(`INVALID_MONEY:${label}`);
  }
  return Math.round(amount);
}

function serializeSession(session: {
  id: number;
  businessDate: string;
  status: string;
  openingBalance: unknown;
  openingControlledBalance: unknown | null;
  openingLoanReceivable: unknown | null;
  openedAt: Date;
  openedByName: string;
  netMovement: unknown | null;
  expectedClosingBalance: unknown | null;
  closingCash: unknown | null;
  closingNequi: unknown | null;
  closingDaviplata: unknown | null;
  closingCard: unknown | null;
  closingDavivienda: unknown | null;
  closingDenominations: unknown | null;
  closingDraft: unknown | null;
  closingDraftUpdatedAt: Date | null;
  closingLoanReceivable: unknown | null;
  actualClosingBalance: unknown | null;
  difference: unknown | null;
  closeNote: string | null;
  closedAt: Date | null;
  closedByName: string | null;
}) {
  return {
    ...session,
    openingBalance: Number(session.openingBalance),
    openingControlledBalance:
      session.openingControlledBalance == null
        ? null
        : Number(session.openingControlledBalance),
    openingLoanReceivable:
      session.openingLoanReceivable == null
        ? null
        : Number(session.openingLoanReceivable),
    netMovement:
      session.netMovement == null ? null : Number(session.netMovement),
    expectedClosingBalance:
      session.expectedClosingBalance == null
        ? null
        : Number(session.expectedClosingBalance),
    closingCash:
      session.closingCash == null ? null : Number(session.closingCash),
    closingNequi:
      session.closingNequi == null ? null : Number(session.closingNequi),
    closingDaviplata:
      session.closingDaviplata == null
        ? null
        : Number(session.closingDaviplata),
    closingCard:
      session.closingCard == null ? null : Number(session.closingCard),
    closingDavivienda:
      session.closingDavivienda == null
        ? null
        : Number(session.closingDavivienda),
    closingDraft: session.closingDraft ?? null,
    closingDraftUpdatedAt:
      session.closingDraftUpdatedAt?.toISOString() ?? null,
    closingLoanReceivable:
      session.closingLoanReceivable == null
        ? null
        : Number(session.closingLoanReceivable),
    actualClosingBalance:
      session.actualClosingBalance == null
        ? null
        : Number(session.actualClosingBalance),
    difference:
      session.difference == null ? null : Number(session.difference),
    openedAt: session.openedAt.toISOString(),
    closedAt: session.closedAt?.toISOString() ?? null,
  };
}

async function loanReceivableAt(asOf: Date) {
  const loans = await prisma.cashLoan.findMany({
    where: {
      issuedAt: { lt: asOf },
      historicalPaidWithoutRepayment: false,
    },
    select: {
      principal: true,
      repayments: {
        where: { paidAt: { lt: asOf } },
        select: { amount: true },
      },
    },
  });

  return loans.reduce((sum, loan) => {
    const principal = Number(loan.principal);
    const repaid = loan.repayments.reduce(
      (repaymentSum, repayment) =>
        repaymentSum + Number(repayment.amount),
      0,
    );
    return sum + Math.max(0, principal - repaid);
  }, 0);
}

async function movementBetween(start: Date, endExclusive: Date) {
  const [
    payments,
    refunds,
    incomes,
    expenses,
    loans,
    repayments,
    cashRepayments,
    loanPortfolio,
  ] = await prisma.$transaction([
      prisma.payment.aggregate({
        where: cashReceivedPaymentWhere(start, endExclusive),
        _sum: { amount: true },
      }),
      prisma.paymentRefund.aggregate({
        where: cashRefundWhere(start, endExclusive),
        _sum: { amount: true },
      }),
      prisma.cashIncome.aggregate({
        where: { occurredAt: { gte: start, lt: endExclusive } },
        _sum: { amount: true },
      }),
      prisma.cashExpense.aggregate({
        where: { occurredAt: { gte: start, lt: endExclusive } },
        _sum: { amount: true },
      }),
      prisma.cashLoan.aggregate({
        where: {
          issuedAt: { gte: start, lt: endExclusive },
          historicalPaidWithoutRepayment: false,
        },
        _sum: { principal: true },
      }),
      prisma.cashLoanRepayment.aggregate({
        where: { paidAt: { gte: start, lt: endExclusive } },
        _sum: { amount: true },
      }),
      prisma.cashLoanRepayment.aggregate({
        where: {
          paidAt: { gte: start, lt: endExclusive },
          method: { not: "DESCUENTO_NOMINA" },
        },
        _sum: { amount: true },
      }),
      prisma.cashLoan.findMany({
        where: {
          issuedAt: { lt: endExclusive },
          historicalPaidWithoutRepayment: false,
        },
        select: {
          principal: true,
          repayments: {
            where: { paidAt: { lt: endExclusive } },
            select: { amount: true },
          },
        },
      }),
    ]);

  const received = Number(payments._sum.amount ?? 0);
  const refundsTotal = Number(refunds._sum.amount ?? 0);
  const otherIncome = Number(incomes._sum.amount ?? 0);
  const expensesTotal = Number(expenses._sum.amount ?? 0);
  const loansTotal = Number(loans._sum.principal ?? 0);
  const recovered = Number(repayments._sum.amount ?? 0);
  const recoveredCash = Number(cashRepayments._sum.amount ?? 0);
  const loansReceivable = loanPortfolio.reduce((sum, loan) => {
    const principal = Number(loan.principal);
    const repaid = loan.repayments.reduce(
      (repaymentSum, repayment) =>
        repaymentSum + Number(repayment.amount),
      0,
    );
    return sum + Math.max(0, principal - repaid);
  }, 0);

  return {
    received,
    refundsTotal,
    otherIncome,
    expensesTotal,
    loansTotal,
    recovered,
    loansReceivable,
    netMovement:
      received +
      otherIncome +
      recoveredCash -
      refundsTotal -
      expensesTotal -
      loansTotal,
  };
}

function emptyMovement(loansReceivable = 0) {
  return {
    received: 0,
    refundsTotal: 0,
    otherIncome: 0,
    expensesTotal: 0,
    loansTotal: 0,
    recovered: 0,
    loansReceivable,
    netMovement: 0,
  };
}

async function requireCashSession() {
  try {
    return await requireStaffSession(["ADMIN", "CASHIER"]);
  } catch (error) {
    const forbidden =
      error instanceof Error && error.message === "FORBIDDEN";
    throw new Response(
      JSON.stringify({
        error: forbidden ? "Sin permisos." : "No autorizado.",
      }),
      {
        status: forbidden ? 403 : 401,
        headers: { "Content-Type": "application/json" },
      },
    );
  }
}

export async function GET(request: NextRequest) {
  try {
    const staff = await requireCashSession();
    const staffCanReopen = staff.roles.some((role) =>
      role === "ADMIN" || role === "CASHIER",
    );

    const date = request.nextUrl.searchParams.get("date");
    const includeMovement =
      request.nextUrl.searchParams.get("includeMovement") !== "0";

    if (!validDate(date)) {
      return NextResponse.json(
        { error: "La fecha de caja no es válida." },
        { status: 400 },
      );
    }

    const [exactSession, openSession, previousClosed, history] =
      await Promise.all([
        prisma.cashRegisterSession.findUnique({
          where: { businessDate: date },
        }),
        prisma.cashRegisterSession.findFirst({
          where: { status: "OPEN" },
          orderBy: { openedAt: "desc" },
        }),
        prisma.cashRegisterSession.findFirst({
          where: {
            businessDate: { lt: date },
            status: "CLOSED",
            actualClosingBalance: { not: null },
          },
          orderBy: { businessDate: "desc" },
          select: {
            businessDate: true,
            actualClosingBalance: true,
            closingLoanReceivable: true,
            closedAt: true,
          },
        }),
        prisma.cashRegisterSession.findMany({
          orderBy: { openedAt: "desc" },
          take: 20,
        }),
      ]);

    const inheritedOpenSession =
      !exactSession &&
      date === todayBogota() &&
      openSession != null;

    const session =
      exactSession ?? (inheritedOpenSession ? openSession : null);

    const now = new Date();
    const openingLoansReceivable = session
      ? Number(
          session.openingLoanReceivable ??
            (await loanReceivableAt(session.openedAt)),
        )
      : Math.round(await loanReceivableAt(now));

    const movement =
      session && includeMovement
        ? await movementBetween(
            session.openedAt,
            session.closedAt ?? now,
          )
        : emptyMovement(openingLoansReceivable);

    const previousAvailableClose =
      previousClosed?.actualClosingBalance != null
        ? Number(previousClosed.actualClosingBalance)
        : null;

    return NextResponse.json({
      canReopen: staffCanReopen,
      requestedBusinessDate: date,
      inheritedOpenSession,
      session: session ? serializeSession(session) : null,
      movement,
      openingLoansReceivable,
      suggestedOpeningBalance: previousAvailableClose,
      suggestedOpeningAvailableBalance: previousAvailableClose,
      previousCloseDate: previousClosed?.businessDate ?? null,
      history: history.map(serializeSession),
    });
  } catch (error) {
    if (error instanceof Response) return error;
    console.error("Cash register session read error", error);
    return NextResponse.json(
      { error: "No fue posible cargar la apertura de caja." },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const staff = await requireCashSession();
    const body = await request.json().catch(() => ({}));
    const action = String(body?.action ?? "").trim().toUpperCase();
    const businessDate = body?.businessDate;

    if (
      action !== "CLOSE" &&
      action !== "REOPEN" &&
      !validDate(businessDate)
    ) {
      return NextResponse.json(
        { error: "La fecha de caja no es válida." },
        { status: 400 },
      );
    }

    if (action === "REOPEN") {
      if (!staff.roles.some((role) => role === "ADMIN" || role === "CASHIER")) {
        return NextResponse.json(
          { error: "Solo un administrador puede reabrir una caja cerrada." },
          { status: 403 },
        );
      }

      const sessionId = Number(body?.sessionId);
      const reason =
        typeof body?.reason === "string" ? body.reason.trim().slice(0, 500) : "";

      if (!Number.isInteger(sessionId) || sessionId <= 0) {
        return NextResponse.json(
          { error: "La sesión de caja que intentas reabrir no es válida." },
          { status: 400 },
        );
      }

      if (reason.length < 5) {
        return NextResponse.json(
          { error: "Escribe un motivo de al menos 5 caracteres para reabrir la caja." },
          { status: 400 },
        );
      }

      const session = await prisma.cashRegisterSession.findUnique({
        where: { id: sessionId },
      });

      if (!session) {
        return NextResponse.json(
          { error: "No encontramos la sesión de caja que deseas reabrir." },
          { status: 404 },
        );
      }

      if (session.status !== "CLOSED") {
        return NextResponse.json(
          { error: "Esta sesión ya no está cerrada." },
          { status: 409 },
        );
      }

      const reopened = await prisma.$transaction(async (tx) => {
        const activeSession = await tx.cashRegisterSession.findFirst({
          where: { status: "OPEN" },
          select: { id: true, businessDate: true },
        });

        if (activeSession) {
          throw new Error(
            `OPEN_CASH_SESSION_EXISTS:${activeSession.businessDate}`,
          );
        }

        const changed = await tx.cashRegisterSession.updateMany({
          where: { id: session.id, status: "CLOSED" },
          data: {
            status: "OPEN",
            netMovement: null,
            expectedClosingBalance: null,
            closingCash: null,
            closingNequi: null,
            closingDaviplata: null,
            closingCard: null,
            closingDavivienda: null,
            closingDenominations: Prisma.DbNull,
            closingDraft: Prisma.DbNull,
            closingDraftUpdatedAt: null,
            closingLoanReceivable: null,
            actualClosingBalance: null,
            difference: null,
            closeNote: null,
            closedAt: null,
            closedByName: null,
          },
        });

        if (changed.count !== 1) {
          throw new Error("CASH_SESSION_REOPEN_CONFLICT");
        }

        const updated = await tx.cashRegisterSession.findUniqueOrThrow({
          where: { id: session.id },
        });

        await writeAuditLog(tx, {
          actor: staffAuditActor(staff),
          action: "CASH_SESSION_REOPENED",
          entityType: "CASH_REGISTER_SESSION",
          entityId: updated.id,
          summary: `Caja ${updated.businessDate} reabierta. Motivo: ${reason}`,
          before: {
            status: session.status,
            closedAt: session.closedAt,
            closedByName: session.closedByName,
            expectedClosingBalance:
              session.expectedClosingBalance == null
                ? null
                : Number(session.expectedClosingBalance),
            actualClosingBalance:
              session.actualClosingBalance == null
                ? null
                : Number(session.actualClosingBalance),
            difference:
              session.difference == null ? null : Number(session.difference),
            closingCash:
              session.closingCash == null ? null : Number(session.closingCash),
            closingNequi:
              session.closingNequi == null ? null : Number(session.closingNequi),
            closingDaviplata:
              session.closingDaviplata == null
                ? null
                : Number(session.closingDaviplata),
            closingCard:
              session.closingCard == null ? null : Number(session.closingCard),
            closingDavivienda:
              session.closingDavivienda == null
                ? null
                : Number(session.closingDavivienda),
            closingDenominations: session.closingDenominations,
            closeNote: session.closeNote,
          },
          after: {
            status: updated.status,
            openedAt: updated.openedAt,
            openedByName: updated.openedByName,
          },
          metadata: {
            reason,
            previousClosedAt: session.closedAt,
            previousClosedByName: session.closedByName,
          },
          source: "api/caja/register-session",
        });

        return updated;
      });

      const movement = await movementBetween(reopened.openedAt, new Date());

      return NextResponse.json({
        session: serializeSession(reopened),
        movement,
        reopened: true,
      });
    }

    if (action === "OPEN") {
      const requestedOpeningAvailable =
        body?.openingAvailableBalance ??
        body?.openingBalance ??
        null;

      const [existing, openSession] = await Promise.all([
        prisma.cashRegisterSession.findUnique({
          where: { businessDate },
          select: { id: true, status: true },
        }),
        prisma.cashRegisterSession.findFirst({
          where: { status: "OPEN" },
          orderBy: { openedAt: "desc" },
          select: {
            id: true,
            businessDate: true,
            openedAt: true,
          },
        }),
      ]);

      if (openSession) {
        return NextResponse.json(
          {
            error:
              openSession.businessDate === businessDate
                ? "Esta caja ya está abierta."
                : `Ya existe una caja abierta desde ${openSession.businessDate}. Ciérrala antes de abrir una nueva.`,
            openSessionId: openSession.id,
            openBusinessDate: openSession.businessDate,
          },
          { status: 409 },
        );
      }

      if (existing) {
        return NextResponse.json(
          {
            error:
              existing.status === "CLOSED"
                ? "La caja de esta fecha ya fue cerrada."
                : "La caja de esta fecha ya está abierta.",
          },
          { status: 409 },
        );
      }

      const openedAt = new Date();
      const openingLoanReceivable = Math.round(
        await loanReceivableAt(openedAt),
      );

      const openingAvailableBalance =
        requestedOpeningAvailable != null
          ? nonNegativeMoney(
              requestedOpeningAvailable,
              "dinero disponible",
            )
          : Math.max(
              0,
              nonNegativeMoney(
                body?.openingControlledBalance,
                "saldo inicial total",
              ) - openingLoanReceivable,
            );

      const openingControlledBalance =
        openingAvailableBalance + openingLoanReceivable;

      const session = await prisma.$transaction(async (tx) => {
        const created = await tx.cashRegisterSession.create({
          data: {
            businessDate,
            openingBalance: openingAvailableBalance,
            openingControlledBalance,
            openingLoanReceivable,
            openedAt,
            openedByName: staff.name,
            status: "OPEN",
          },
        });

        await writeAuditLog(tx, {
          actor: staffAuditActor(staff),
          action: "CASH_SESSION_OPENED",
          entityType: "CASH_REGISTER_SESSION",
          entityId: created.id,
          summary: `Caja ${businessDate} abierta con ${Math.round(openingAvailableBalance).toLocaleString("es-CO")} disponibles.`,
          after: {
            id: created.id,
            businessDate: created.businessDate,
            openingBalance: Number(created.openingBalance),
            openingControlledBalance:
              created.openingControlledBalance == null
                ? null
                : Number(created.openingControlledBalance),
            openingLoanReceivable:
              created.openingLoanReceivable == null
                ? null
                : Number(created.openingLoanReceivable),
            openedAt: created.openedAt,
            status: created.status,
          },
          source: "api/caja/register-session",
        });

        return created;
      });

      return NextResponse.json({
        session: serializeSession(session),
        movement: emptyMovement(openingLoanReceivable),
        openingLoansReceivable: openingLoanReceivable,
      });
    }

    if (action === "EDIT_OPENING") {
      if (!validDate(businessDate)) {
        return NextResponse.json(
          { error: "La fecha de caja no es válida." },
          { status: 400 },
        );
      }

      const requestedOpeningAvailable =
        body?.openingAvailableBalance ??
        body?.openingBalance ??
        null;

      const existing = await prisma.cashRegisterSession.findUnique({
        where: { businessDate },
      });

      if (!existing) {
        return NextResponse.json(
          { error: "Primero debes abrir esta caja." },
          { status: 409 },
        );
      }

      if (existing.status !== "OPEN") {
        return NextResponse.json(
          {
            error:
              "La apertura ya no se puede editar porque la sesión está cerrada.",
          },
          { status: 409 },
        );
      }

      const openingLoanReceivable = Number(
        existing.openingLoanReceivable ??
          (await loanReceivableAt(existing.openedAt)),
      );

      const openingAvailableBalance =
        requestedOpeningAvailable != null
          ? nonNegativeMoney(
              requestedOpeningAvailable,
              "dinero disponible",
            )
          : Math.max(
              0,
              nonNegativeMoney(
                body?.openingControlledBalance,
                "saldo inicial total",
              ) - openingLoanReceivable,
            );

      const openingControlledBalance =
        openingAvailableBalance + openingLoanReceivable;

      const session = await prisma.$transaction(async (tx) => {
        const updated = await tx.cashRegisterSession.update({
          where: { id: existing.id },
          data: {
            openingBalance: openingAvailableBalance,
            openingControlledBalance,
            openingLoanReceivable,
          },
        });

        await writeAuditLog(tx, {
          actor: staffAuditActor(staff),
          action: "CASH_OPENING_UPDATED",
          entityType: "CASH_REGISTER_SESSION",
          entityId: updated.id,
          summary: `Apertura de Caja ${updated.businessDate} actualizada.`,
          before: {
            openingBalance: Number(existing.openingBalance),
            openingControlledBalance:
              existing.openingControlledBalance == null
                ? null
                : Number(existing.openingControlledBalance),
            openingLoanReceivable:
              existing.openingLoanReceivable == null
                ? null
                : Number(existing.openingLoanReceivable),
          },
          after: {
            openingBalance: Number(updated.openingBalance),
            openingControlledBalance:
              updated.openingControlledBalance == null
                ? null
                : Number(updated.openingControlledBalance),
            openingLoanReceivable:
              updated.openingLoanReceivable == null
                ? null
                : Number(updated.openingLoanReceivable),
          },
          source: "api/caja/register-session",
        });

        return updated;
      });

      const movement = await movementBetween(
        session.openedAt,
        new Date(),
      );

      return NextResponse.json({
        session: serializeSession(session),
        movement,
        openingLoansReceivable: openingLoanReceivable,
      });
    }

    if (action === "SAVE_CLOSE_DRAFT") {
      const sessionId = Number(body?.sessionId);
      const session =
        Number.isInteger(sessionId) && sessionId > 0
          ? await prisma.cashRegisterSession.findUnique({
              where: { id: sessionId },
            })
          : validDate(businessDate)
            ? await prisma.cashRegisterSession.findUnique({
                where: { businessDate },
              })
            : null;

      if (!session) {
        return NextResponse.json(
          { error: "No encontramos una caja abierta para guardar el borrador." },
          { status: 409 },
        );
      }

      if (session.status !== "OPEN") {
        return NextResponse.json(
          { error: "La caja ya está cerrada." },
          { status: 409 },
        );
      }

      const rawDraft =
        body?.draft &&
        typeof body.draft === "object" &&
        !Array.isArray(body.draft)
          ? (body.draft as Record<string, unknown>)
          : {};

      const rawCounts =
        rawDraft.denominations &&
        typeof rawDraft.denominations === "object" &&
        !Array.isArray(rawDraft.denominations)
          ? (rawDraft.denominations as Record<string, unknown>)
          : {};

      const denominations = Object.fromEntries(
        DENOMINATIONS.map((denomination) => {
          const raw = String(rawCounts[String(denomination)] ?? "")
            .replace(/\D/g, "")
            .slice(0, 8);
          return [String(denomination), raw];
        }),
      );

      const cleanMoneyInput = (value: unknown) =>
        String(value ?? "").replace(/\D/g, "").slice(0, 12);

      const draft = {
        denominations,
        nequi: cleanMoneyInput(rawDraft.nequi),
        daviplata: cleanMoneyInput(rawDraft.daviplata),
        card: cleanMoneyInput(rawDraft.card),
        davivienda: cleanMoneyInput(rawDraft.davivienda),
        note:
          typeof rawDraft.note === "string"
            ? rawDraft.note.slice(0, 1000)
            : "",
      };

      const closingDraftUpdatedAt = new Date();
      await prisma.cashRegisterSession.update({
        where: { id: session.id },
        data: {
          closingDraft: draft,
          closingDraftUpdatedAt,
        },
      });

      return NextResponse.json({
        ok: true,
        closingDraft: draft,
        closingDraftUpdatedAt:
          closingDraftUpdatedAt.toISOString(),
      });
    }

    if (action === "CLOSE") {
      const sessionId = Number(body?.sessionId);
      const session =
        Number.isInteger(sessionId) && sessionId > 0
          ? await prisma.cashRegisterSession.findUnique({
              where: { id: sessionId },
            })
          : validDate(businessDate)
            ? await prisma.cashRegisterSession.findUnique({
                where: { businessDate },
              })
            : null;

      if (!session) {
        return NextResponse.json(
          { error: "No encontramos una caja abierta para cerrar." },
          { status: 409 },
        );
      }

      if (session.status === "CLOSED") {
        return NextResponse.json(
          { error: "Esta sesión de caja ya está cerrada." },
          { status: 409 },
        );
      }

      const rawCounts =
        body?.denominations &&
        typeof body.denominations === "object" &&
        !Array.isArray(body.denominations)
          ? (body.denominations as Record<string, unknown>)
          : {};

      const denominationCounts: Record<string, number> = {};
      let cashTotal = 0;

      for (const denomination of DENOMINATIONS) {
        const raw = Number(rawCounts[String(denomination)] ?? 0);
        if (
          !Number.isFinite(raw) ||
          raw < 0 ||
          !Number.isInteger(raw)
        ) {
          return NextResponse.json(
            {
              error: `La cantidad para $${denomination.toLocaleString(
                "es-CO",
              )} debe ser un número entero válido.`,
            },
            { status: 400 },
          );
        }

        denominationCounts[String(denomination)] = raw;
        cashTotal += denomination * raw;
      }

      const nequi = nonNegativeMoney(body?.nequi, "Nequi");
      const daviplata = nonNegativeMoney(
        body?.daviplata,
        "DaviPlata",
      );
      const card = nonNegativeMoney(body?.card, "Tarjeta");
      const davivienda = nonNegativeMoney(
        body?.davivienda,
        "Davivienda",
      );
      const note =
        typeof body?.note === "string"
          ? body.note.trim().slice(0, 1000)
          : "";

      const closedAt = new Date();
      const movement = await movementBetween(
        session.openedAt,
        closedAt,
      );

      const openingLoanReceivable = Number(
        session.openingLoanReceivable ??
          (await loanReceivableAt(session.openedAt)),
      );
      const openingControlledBalance =
        session.openingControlledBalance != null
          ? Number(session.openingControlledBalance)
          : Number(session.openingBalance) +
            openingLoanReceivable;
      const openingBalance =
        session.openingControlledBalance != null
          ? Number(session.openingBalance)
          : Math.max(
              0,
              openingControlledBalance -
                openingLoanReceivable,
            );

      const expectedClosingBalance =
        openingBalance + movement.netMovement;
      const actualClosingBalance =
        cashTotal +
        nequi +
        daviplata +
        card +
        davivienda;
      const difference =
        actualClosingBalance - expectedClosingBalance;

      const closed = await prisma.$transaction(async (tx) => {
        const updated = await tx.cashRegisterSession.update({
          where: { id: session.id },
          data: {
            status: "CLOSED",
            openingBalance: Math.round(openingBalance),
            openingControlledBalance: Math.round(
              openingControlledBalance,
            ),
            openingLoanReceivable: Math.round(
              openingLoanReceivable,
            ),
            netMovement: Math.round(movement.netMovement),
            expectedClosingBalance: Math.round(
              expectedClosingBalance,
            ),
            closingCash: cashTotal,
            closingNequi: nequi,
            closingDaviplata: daviplata,
            closingCard: card,
            closingDavivienda: davivienda,
            closingDenominations: denominationCounts,
            closingDraft: Prisma.DbNull,
            closingDraftUpdatedAt: null,
            closingLoanReceivable: Math.round(
              movement.loansReceivable,
            ),
            actualClosingBalance,
            difference: Math.round(difference),
            closeNote: note || null,
            closedAt,
            closedByName: staff.name,
          },
        });

        await writeAuditLog(tx, {
          actor: staffAuditActor(staff),
          action: "CASH_SESSION_CLOSED",
          entityType: "CASH_REGISTER_SESSION",
          entityId: updated.id,
          summary: `Caja ${updated.businessDate} cerrada con diferencia de ${Math.round(difference).toLocaleString("es-CO")}.`,
          before: {
            status: session.status,
            openingBalance: Number(session.openingBalance),
            openedAt: session.openedAt,
          },
          after: {
            status: updated.status,
            expectedClosingBalance:
              updated.expectedClosingBalance == null
                ? null
                : Number(updated.expectedClosingBalance),
            actualClosingBalance:
              updated.actualClosingBalance == null
                ? null
                : Number(updated.actualClosingBalance),
            difference:
              updated.difference == null
                ? null
                : Number(updated.difference),
            closingCash:
              updated.closingCash == null ? null : Number(updated.closingCash),
            closingNequi:
              updated.closingNequi == null ? null : Number(updated.closingNequi),
            closingDaviplata:
              updated.closingDaviplata == null
                ? null
                : Number(updated.closingDaviplata),
            closingCard:
              updated.closingCard == null ? null : Number(updated.closingCard),
            closingDavivienda:
              updated.closingDavivienda == null
                ? null
                : Number(updated.closingDavivienda),
            closedAt: updated.closedAt,
          },
          metadata: {
            netMovement: movement.netMovement,
            loansReceivable: movement.loansReceivable,
          },
          source: "api/caja/register-session",
        });

        return updated;
      });

      return NextResponse.json({
        session: serializeSession(closed),
        movement,
      });
    }

    return NextResponse.json(
      { error: "Acción de caja no válida." },
      { status: 400 },
    );
  } catch (error) {
    if (error instanceof Response) return error;

    if (
      error instanceof Error &&
      error.message.startsWith("OPEN_CASH_SESSION_EXISTS:")
    ) {
      const openDate = error.message.split(":")[1] || "";
      return NextResponse.json(
        {
          error: `No se puede reabrir esta caja porque ya hay otra sesión abierta desde ${openDate}. Cierra primero la sesión activa.`,
        },
        { status: 409 },
      );
    }

    if (
      error instanceof Error &&
      error.message === "CASH_SESSION_REOPEN_CONFLICT"
    ) {
      return NextResponse.json(
        { error: "La sesión cambió mientras intentábamos reabrirla. Actualiza la página e inténtalo de nuevo." },
        { status: 409 },
      );
    }

    if (
      error instanceof Error &&
      error.message.startsWith("INVALID_MONEY:")
    ) {
      return NextResponse.json(
        {
          error: `El valor de ${error.message.split(":")[1]} no es válido.`,
        },
        { status: 400 },
      );
    }

    console.error("Cash register session action error", error);
    return NextResponse.json(
      {
        error:
          "No fue posible actualizar la apertura o cierre de caja.",
      },
      { status: 500 },
    );
  }
}
