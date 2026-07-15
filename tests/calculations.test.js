/* Calculation checks using Node's built-in assertion library. No packages needed. */
"use strict";

const assert = require("node:assert/strict");
const {
  calculateProjection,
  validateInput,
  SCENARIO_DEFAULTS,
  STARTING_VALUES
} = require("../app.js");

const TEST_YEAR = 2026;

function baseInput(overrides = {}) {
  return {
    currentAge: 64,
    retirementAge: 65,
    annualIncome: 100000,
    currentSavings: 100000,
    monthlyContribution: 1000,
    annualExpenses: 50000,
    retirementSpending: 40000,
    majorExpense: 0,
    expenseTimingType: "age",
    expenseTiming: 65,
    ...overrides
  };
}

const flatAssumptions = {
  investmentReturn: 0,
  incomeGrowth: 0,
  inflationRate: 0
};

function test(name, callback) {
  try {
    callback();
    console.log(`✓ ${name}`);
  } catch (error) {
    console.error(`✗ ${name}`);
    throw error;
  }
}

test("adds one working year of contributions before retirement", () => {
  const result = calculateProjection(baseInput(), flatAssumptions, TEST_YEAR);
  assert.equal(result.retirementSavings, 112000);
  assert.equal(result.firstYearRetirementSpending, 40000);
  assert.equal(result.retirementTarget, 1000000);
  assert.equal(result.gapOrSurplus, -888000);
});

test("subtracts a major expense once and reports the balance immediately after", () => {
  const result = calculateProjection(
    baseInput({ majorExpense: 10000, expenseTiming: 65 }),
    flatAssumptions,
    TEST_YEAR
  );
  assert.equal(result.expenseFutureValue, 10000);
  assert.equal(result.afterExpenseSavings, 102000);
  assert.equal(result.retirementSavings, 102000);
  assert.equal(result.rows.filter((row) => row.majorExpense > 0).length, 1);
});

test("limits contributions to modeled income minus expenses", () => {
  const result = calculateProjection(
    baseInput({ annualIncome: 50000, annualExpenses: 48000 }),
    flatAssumptions,
    TEST_YEAR
  );
  assert.equal(result.rows.find((row) => row.age === 65).contribution, 2000);
  assert.equal(result.retirementSavings, 102000);
  assert.equal(result.contributionWasLimited, true);
});

test("inflates retirement spending into future dollars", () => {
  const result = calculateProjection(
    baseInput({ currentAge: 60, retirementAge: 65 }),
    { ...flatAssumptions, inflationRate: 2 },
    TEST_YEAR
  );
  assert.equal(result.firstYearRetirementSpending, 44163.23);
});

test("includes a retirement-date reserve for an expense after retirement", () => {
  const result = calculateProjection(
    baseInput({ currentAge: 60, retirementAge: 65, majorExpense: 50000, expenseTiming: 70 }),
    { investmentReturn: 5, incomeGrowth: 0, inflationRate: 0 },
    TEST_YEAR
  );
  assert.ok(result.postRetirementExpenseReserve > 39000);
  assert.ok(result.postRetirementExpenseReserve < 40000);
  assert.ok(result.retirementTarget > 1039000);
});

test("produces higher retirement savings under the optimistic starting scenario", () => {
  const conservative = calculateProjection(STARTING_VALUES, SCENARIO_DEFAULTS.conservative, TEST_YEAR);
  const moderate = calculateProjection(STARTING_VALUES, SCENARIO_DEFAULTS.moderate, TEST_YEAR);
  const optimistic = calculateProjection(STARTING_VALUES, SCENARIO_DEFAULTS.optimistic, TEST_YEAR);
  assert.ok(conservative.retirementSavings < moderate.retirementSavings);
  assert.ok(moderate.retirementSavings < optimistic.retirementSavings);
});

test("catches invalid ages and a future expense outside the projection", () => {
  const input = baseInput({ currentAge: 65, retirementAge: 64, majorExpense: 5000, expenseTiming: 100 });
  const errors = validateInput(input, flatAssumptions, TEST_YEAR);
  assert.ok(errors.retirementAge);
  assert.ok(errors.expenseTiming);
});

console.log("All calculation checks passed.");
