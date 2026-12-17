import assert from "node:assert/strict";
import test from "node:test";

import {
  SettlementRecordError,
  calculateCreatorSettlement,
  confirmCreatorSettlement,
  describeSettlementRecord,
  instructCreatorSettlement,
} from "../lib/licensing/settlement-record.ts";

const CREATED = new Date("2026-12-09T10:00:00.000Z");
const INSTRUCTED_AT = "2026-12-09T10:05:00.000Z";
const CONFIRMED_AT = "2026-12-09T10:10:00.000Z";

function baseInput(overrides = {}) {
  return {
    orderId: "order-0001",
    listingId: "listing-0001",
    creatorId: "creator-0001",
    grossCents: 10_000,
    processorFeeCents: 300,
    ...overrides,
  };
}

function instructed() {
  const record = calculateCreatorSettlement(baseInput(), CREATED);
  return instructCreatorSettlement(record, { providerReference: "pi_3Ntest0001", at: INSTRUCTED_AT });
}

test("el reparto usa aritmética entera sobre el neto y suma exactamente", () => {
  const record = calculateCreatorSettlement(baseInput(), CREATED);
  assert.equal(record.state, "CALCULATED");
  assert.equal(record.split.grossCents, 10_000);
  assert.equal(record.split.netCents, 9_700);
  assert.equal(record.split.creatorCents, 7_275);
  assert.equal(record.split.phoenixFundCents, 485);
  assert.equal(record.split.infrastructureCents, 727);
  assert.equal(record.split.daoTreasuryCents, 1_213);
  assert.equal(record.split.platformCents, 2_425);
  assert.equal(record.split.creatorCents + record.split.platformCents, record.split.netCents);
  assert.equal(record.providerReference, null);
  assert.equal(record.transfer, null);
  assert.equal(record.history.length, 1);
  assert.match(record.history[0].note, /no se ha movido dinero/);
});

test("las devoluciones reducen el neto y el reparto se recalcula", () => {
  const record = calculateCreatorSettlement(baseInput({ refundedCents: 200 }), CREATED);
  assert.equal(record.split.netCents, 9_500);
  assert.equal(record.split.creatorCents, 7_125);
  assert.equal(record.split.platformCents, 2_375);
  assert.equal(record.split.creatorCents + record.split.platformCents, 9_500);
});

test("un identificador vacío no crea expediente", () => {
  for (const field of ["orderId", "listingId", "creatorId"]) {
    assert.throws(
      () => calculateCreatorSettlement(baseInput({ [field]: "   " }), CREATED),
      (error) => error instanceof SettlementRecordError && error.code === "INVALID_RECORD",
    );
  }
});

test("un importe que no produce pago positivo no crea expediente", () => {
  assert.throws(
    () => calculateCreatorSettlement(baseInput({ grossCents: 1, processorFeeCents: 0 }), CREATED),
    (error) => error instanceof SettlementRecordError && error.code === "ZERO_CREATOR_AMOUNT",
  );
});

test("un importe negativo o una comisión excesiva los rechaza la política de monetización", () => {
  assert.throws(() => calculateCreatorSettlement(baseInput({ grossCents: -1 }), CREATED), /INVALID_AMOUNT/);
  assert.throws(
    () => calculateCreatorSettlement(baseInput({ processorFeeCents: 20_000 }), CREATED),
    /FEES_EXCEED_GROSS/,
  );
});

test("instruir exige una referencia de proveedor y no confirma la transferencia", () => {
  const record = calculateCreatorSettlement(baseInput(), CREATED);
  assert.throws(
    () => instructCreatorSettlement(record, { providerReference: "corta", at: INSTRUCTED_AT }),
    (error) => error instanceof SettlementRecordError && error.code === "MISSING_PROVIDER_REFERENCE",
  );
  assert.throws(
    () => instructCreatorSettlement(record, { providerReference: "pi_3Ntest0001", at: "2026-12-09T09:00:00.000Z" }),
    (error) => error instanceof SettlementRecordError && error.code === "INVALID_TIMESTAMP",
  );

  const next = instructCreatorSettlement(record, { providerReference: "  pi_3Ntest0001  ", at: INSTRUCTED_AT });
  assert.equal(next.state, "INSTRUCTED");
  assert.equal(next.providerReference, "pi_3Ntest0001");
  assert.equal(next.transfer, null);
  assert.equal(next.history.length, 2);
  assert.match(next.history[1].note, /aún no está confirmada/);
});

test("no se puede instruir dos veces ni confirmar sin instrucción", () => {
  const record = calculateCreatorSettlement(baseInput(), CREATED);
  assert.throws(
    () => confirmCreatorSettlement(record, { reference: "tr_00000001", confirmedAt: CONFIRMED_AT, settledCents: record.split.creatorCents }),
    (error) => error instanceof SettlementRecordError && error.code === "INVALID_TRANSITION",
  );

  const once = instructed();
  assert.throws(
    () => instructCreatorSettlement(once, { providerReference: "pi_3Ntest0002", at: CONFIRMED_AT }),
    (error) => error instanceof SettlementRecordError && error.code === "INVALID_TRANSITION",
  );
});

test("confirmar exige referencia, importe exacto y fecha posterior a la instrucción", () => {
  const record = instructed();
  assert.throws(
    () => confirmCreatorSettlement(record, { reference: "corta", confirmedAt: CONFIRMED_AT, settledCents: record.split.creatorCents }),
    (error) => error instanceof SettlementRecordError && error.code === "MISSING_TRANSFER_EVIDENCE",
  );
  assert.throws(
    () => confirmCreatorSettlement(record, {
      reference: "tr_00000001",
      confirmedAt: CONFIRMED_AT,
      settledCents: record.split.creatorCents + 1,
    }),
    (error) => error instanceof SettlementRecordError && error.code === "AMOUNT_MISMATCH",
  );
  assert.throws(
    () => confirmCreatorSettlement(record, {
      reference: "tr_00000001",
      confirmedAt: "2026-12-09T10:01:00.000Z",
      settledCents: record.split.creatorCents,
    }),
    (error) => error instanceof SettlementRecordError && error.code === "INVALID_TIMESTAMP",
  );

  assert.equal(record.state, "INSTRUCTED");
});

test("el ciclo completo termina en SETTLED sólo con evidencia de transferencia", () => {
  const record = instructed();
  const settled = confirmCreatorSettlement(record, {
    reference: "tr_00000001",
    confirmedAt: CONFIRMED_AT,
    settledCents: 7_275,
  });

  assert.equal(settled.state, "SETTLED");
  assert.deepEqual(settled.transfer, { reference: "tr_00000001", confirmedAt: CONFIRMED_AT, settledCents: 7_275 });
  assert.equal(settled.history.length, 3);
  assert.deepEqual(settled.history.map((entry) => entry.state), ["CALCULATED", "INSTRUCTED", "SETTLED"]);
  assert.match(describeSettlementRecord(settled), /Transferencia confirmada/);
});

test("la descripción pública no presenta un cálculo como pago", () => {
  const record = calculateCreatorSettlement(baseInput(), CREATED);
  const text = describeSettlementRecord(record);
  assert.match(text, /No se ha movido dinero/);
  assert.match(text, /72\.75/);
  assert.match(text, /24\.25/);
  assert.doesNotMatch(text, /pagado|transferido|depositado/);
});

test("el expediente es inmutable: cada transición devuelve un objeto nuevo", () => {
  const calculated = calculateCreatorSettlement(baseInput(), CREATED);
  const instructedRecord = instructCreatorSettlement(calculated, { providerReference: "pi_3Ntest0001", at: INSTRUCTED_AT });
  const settled = confirmCreatorSettlement(instructedRecord, {
    reference: "tr_00000001",
    confirmedAt: CONFIRMED_AT,
    settledCents: 7_275,
  });

  assert.equal(calculated.state, "CALCULATED");
  assert.equal(instructedRecord.state, "INSTRUCTED");
  assert.equal(settled.state, "SETTLED");
  assert.equal(calculated.transfer, null);
  assert.equal(instructedRecord.transfer, null);
});
