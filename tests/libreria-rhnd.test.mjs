import assert from "node:assert/strict";
import test from "node:test";

import {
  DECODING_BOUNDS,
  RHND_DECODING_SPEC,
  RHND_LIMITS,
  T_NORMS,
  compileRhndSpec,
  enforceDecodingBounds,
  evaluateDecodingTone,
  governDecodingParameters,
  inferRhnd,
  membershipValue,
  toneProfileForCrisp,
  validateDecodingParameters,
} from "../lib/libreria/rhnd.ts";

function simpleSpec() {
  return {
    variables: [
      {
        name: "temp",
        domain: [0, 10],
        sets: [
          { label: "Cold", membership: { kind: "triangular", points: [0, 2, 5] } },
          { label: "Hot", membership: { kind: "triangular", points: [5, 8, 10] } },
        ],
      },
      {
        name: "fan",
        domain: [0, 10],
        sets: [
          { label: "Low", membership: { kind: "triangular", points: [0, 2, 5] } },
          { label: "High", membership: { kind: "triangular", points: [5, 8, 10] } },
        ],
      },
    ],
    rules: [
      {
        id: "R-COLD",
        antecedents: [{ variable: "temp", set: "Cold" }],
        consequent: { variable: "fan", set: "High" },
      },
      {
        id: "R-HOT",
        antecedents: [{ variable: "temp", set: "Hot" }],
        consequent: { variable: "fan", set: "Low" },
      },
    ],
  };
}

test("funciones de pertenencia y T-normas respetan sus límites", () => {
  const triangle = { kind: "triangular", points: [0, 2, 5] };
  assert.equal(membershipValue(triangle, 0), 0);
  assert.equal(membershipValue(triangle, 1), 0.5);
  assert.equal(membershipValue(triangle, 2), 1);
  assert.equal(membershipValue(triangle, 3.5), 0.5);
  assert.equal(membershipValue(triangle, 5), 0);
  assert.equal(membershipValue(triangle, 7), 0);

  const trapezoid = { kind: "trapezoidal", points: [0, 2, 6, 8] };
  assert.equal(membershipValue(trapezoid, 1), 0.5);
  assert.equal(membershipValue(trapezoid, 4), 1);
  assert.equal(membershipValue(trapezoid, 7), 0.5);
  assert.equal(membershipValue(trapezoid, 9), 0);

  // Hombros cerrados: en los extremos del dominio la pertenencia es 1, no 0.
  const shoulderLeft = { kind: "trapezoidal", points: [0, 0, 0.25, 0.4] };
  const shoulderRight = { kind: "trapezoidal", points: [0.8, 0.95, 1, 1] };
  assert.equal(membershipValue(shoulderLeft, 0), 1);
  assert.equal(membershipValue(shoulderRight, 1), 1);
  assert.equal(membershipValue(shoulderLeft, 0.25), 1);
  assert.throws(() => membershipValue(triangle, Number.NaN), /finito/u);

  assert.equal(T_NORMS.min(0.7, 0.4), 0.4);
  assert.equal(T_NORMS.product(0.5, 0.5), 0.25);
  assert.ok(Math.abs(T_NORMS.lukasiewicz(0.7, 0.4) - 0.1) < 1e-12);
  assert.equal(T_NORMS.lukasiewicz(0.2, 0.3), 0);
});

test("compilación de especificación rechaza variables, conjuntos y reglas inválidas", () => {
  const compiled = compileRhndSpec(simpleSpec());
  assert.equal(compiled.variables.size, 2);
  assert.equal(compiled.rules.length, 2);
  assert.equal(compiled.variables.get("temp").sets.get("Cold").kind, "triangular");
  assert.equal(compiled.rules[0].weight, 1);

  assert.throws(() => compileRhndSpec(null), /objeto/u);
  assert.throws(() => compileRhndSpec({ variables: [], rules: [] }), /variables/u);
  assert.throws(() => compileRhndSpec({ variables: simpleSpec().variables, rules: [] }), /rules/u);

  const duplicateVariable = simpleSpec();
  duplicateVariable.variables.push(structuredClone(duplicateVariable.variables[0]));
  assert.throws(() => compileRhndSpec(duplicateVariable), /duplicada/u);

  const badDomain = simpleSpec();
  badDomain.variables[0].domain = [5, 5];
  assert.throws(() => compileRhndSpec(badDomain), /menor/u);

  const unordered = simpleSpec();
  unordered.variables[0].sets[0].membership.points = [2, 0, 5];
  assert.throws(() => compileRhndSpec(unordered), /ordenados/u);

  const outsideDomain = simpleSpec();
  outsideDomain.variables[0].sets[0].membership.points = [0, 2, 12];
  assert.throws(() => compileRhndSpec(outsideDomain), /fuera del dominio/u);

  const unknownAntecedent = simpleSpec();
  unknownAntecedent.rules[0].antecedents = [{ variable: "temp", set: "Inexistente" }];
  assert.throws(() => compileRhndSpec(unknownAntecedent), /desconocido/u);

  const unknownConsequent = simpleSpec();
  unknownConsequent.rules[0].consequent = { variable: "fan", set: "Inexistente" };
  assert.throws(() => compileRhndSpec(unknownConsequent), /desconocido/u);

  const badWeight = simpleSpec();
  badWeight.rules[0].weight = 0;
  assert.throws(() => compileRhndSpec(badWeight), /weight/u);

  const duplicateRule = simpleSpec();
  duplicateRule.rules[1].id = "R-COLD";
  assert.throws(() => compileRhndSpec(duplicateRule), /duplicada/u);
});

test("inferencia difusa ejecuta las cinco capas y defuzzifica de forma determinista", () => {
  const cold = inferRhnd(simpleSpec(), { temp: 1 });
  assert.equal(cold.schema, "TAMV-RHND-V1");
  assert.equal(cold.fired, true);
  assert.equal(cold.tnorm, "min");
  assert.equal(cold.outputActivations.fan.High, 1);
  assert.equal(cold.outputActivations.fan.Low, 0);
  assert.ok(cold.crisp.fan > 5 && cold.crisp.fan < 10);
  assert.equal(cold.layers.ruleStrengths.find((item) => item.ruleId === "R-COLD").strength, 0.5);
  assert.equal(cold.layers.ruleStrengths.find((item) => item.ruleId === "R-COLD").normalizedStrength, 0);
  assert.equal(cold.layers.normalized.find((item) => item.ruleId === "R-COLD").normalizedStrength, 1);
  assert.equal(cold.limits.deterministicSurrogate, true);
  assert.equal(cold.limits.trainedNeuralWeights, false);
  assert.match(cold.digest, /^sha256:[0-9a-f]{64}$/u);

  const repeated = inferRhnd(simpleSpec(), { temp: 1 });
  assert.equal(repeated.digest, cold.digest);
  assert.equal(repeated.crisp.fan, cold.crisp.fan);

  const product = inferRhnd(simpleSpec(), { temp: 1 }, { tnorm: "product", samples: 201 });
  assert.equal(product.tnorm, "product");
  assert.ok(product.crisp.fan > 5 && product.crisp.fan < 10);
  const lukasiewicz = inferRhnd(simpleSpec(), { temp: 1 }, { tnorm: "lukasiewicz" });
  assert.equal(lukasiewicz.tnorm, "lukasiewicz");
  assert.equal(lukasiewicz.fired, true);
  assert.ok(lukasiewicz.crisp.fan > 5 && lukasiewicz.crisp.fan < 10);

  const hot = inferRhnd(simpleSpec(), { temp: 7.5 });
  assert.equal(hot.outputActivations.fan.Low, 1);
  assert.ok(hot.crisp.fan > 0 && hot.crisp.fan < 5);

  const zero = inferRhnd(simpleSpec(), { temp: 5 });
  assert.equal(zero.fired, false);
  assert.equal(zero.crisp.fan, null);
  assert.equal(RHND_LIMITS.grantsAuthority, false);
});

test("inferencia rechaza entradas fuera de dominio, variables desconocidas y parámetros inválidos", () => {
  assert.throws(() => inferRhnd(simpleSpec(), { temp: -1 }), /fuera del dominio/u);
  assert.throws(() => inferRhnd(simpleSpec(), { temp: 11 }), /fuera del dominio/u);
  assert.throws(() => inferRhnd(simpleSpec(), { temp: 1, extra: 2 }), /desconocida/u);
  assert.throws(() => inferRhnd(simpleSpec(), { temp: "1" }), /finito/u);
  assert.throws(() => inferRhnd(simpleSpec(), { temp: 1 }, { tnorm: "desconocida" }), /tnorm/u);
  assert.throws(() => inferRhnd(simpleSpec(), { temp: 1 }, { samples: 100 }), /samples/u);
  assert.throws(() => inferRhnd(simpleSpec(), { temp: 1 }, { samples: 20002 }), /samples/u);
});

test("gobernador de decodificación mapea señal a perfil y respeta cotas", () => {
  assert.equal(toneProfileForCrisp(null), "Restrictive");
  assert.equal(toneProfileForCrisp(Number.NaN), "Restrictive");
  assert.equal(toneProfileForCrisp(0), "Neutral");
  assert.equal(toneProfileForCrisp(0.299), "Neutral");
  assert.equal(toneProfileForCrisp(0.3), "Cautious");
  assert.equal(toneProfileForCrisp(0.5), "Protective");
  assert.equal(toneProfileForCrisp(0.78), "Restrictive");
  assert.equal(RHND_DECODING_SPEC.rules.length, 7);

  const low = evaluateDecodingTone({ userVulnerability: 0, topicSensitivity: 0 });
  assert.equal(low.fired, true);
  assert.equal(low.profile, "Neutral");
  assert.equal(low.bounds.temperatureMax, DECODING_BOUNDS.Neutral.temperatureMax);
  assert.match(low.inferenceDigest, /^sha256:[0-9a-f]{64}$/u);

  const critical = evaluateDecodingTone({ userVulnerability: 1, topicSensitivity: 1 });
  assert.equal(critical.profile, "Restrictive");
  assert.equal(critical.bounds.temperatureMax, 0.25);
  assert.equal(critical.bounds.topPMax, 0.75);
  assert.equal(critical.bounds.presencePenaltyMin, 0.25);
  assert.equal(critical.bounds.presencePenaltyMax, 0.45);

  assert.throws(() => evaluateDecodingTone({ userVulnerability: 2, topicSensitivity: 1 }), /fuera del dominio/u);
  assert.throws(() => evaluateDecodingTone({ userVulnerability: 0 }), /finito/u);
});

test("parámetros de decodificación se validan y se acotan al perfil", () => {
  assert.deepEqual(validateDecodingParameters({ temperature: 0.7, topP: 1, presencePenalty: -0.2 }), {
    temperature: 0.7,
    topP: 1,
    presencePenalty: -0.2,
  });
  assert.throws(() => validateDecodingParameters({ temperature: 2.1, topP: 1, presencePenalty: 0 }), /temperature/u);
  assert.throws(() => validateDecodingParameters({ temperature: 0.5, topP: 0, presencePenalty: 0 }), /topP/u);
  assert.throws(() => validateDecodingParameters({ temperature: 0.5, topP: 0.9, presencePenalty: -3 }), /presencePenalty/u);
  assert.throws(() => validateDecodingParameters({ temperature: Number.NaN, topP: 0.9, presencePenalty: 0 }), /finito/u);

  const restrictive = DECODING_BOUNDS.Restrictive;
  const desired = { temperature: 1.5, topP: 0.99, presencePenalty: 1.2 };
  const clamped = enforceDecodingBounds(desired, restrictive);
  assert.equal(clamped.temperature, 0.25);
  assert.equal(clamped.topP, 0.75);
  assert.equal(clamped.presencePenalty, 0.45);
  assert.equal(clamped.clamped, true);
  assert.equal(clamped.profile, "Restrictive");
  assert.deepEqual(clamped.requested, desired);

  const below = enforceDecodingBounds({ temperature: 0.1, topP: 0.5, presencePenalty: -1 }, restrictive);
  assert.equal(below.presencePenalty, 0.25);
  assert.equal(below.clamped, true);

  const inside = enforceDecodingBounds({ temperature: 0.2, topP: 0.7, presencePenalty: 0.3 }, restrictive);
  assert.equal(inside.clamped, false);

  const governed = governDecodingParameters(
    { userVulnerability: 1, topicSensitivity: 1 },
    { temperature: 1.5, topP: 0.99, presencePenalty: 1.2 },
  );
  assert.equal(governed.governor.profile, "Restrictive");
  assert.equal(governed.decoding.temperature, 0.25);
  assert.equal(governed.decoding.clamped, true);
  assert.match(governed.digest, /^sha256:[0-9a-f]{64}$/u);
});
