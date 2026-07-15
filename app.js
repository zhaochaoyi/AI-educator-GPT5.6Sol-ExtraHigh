/*
 * Personal Financial Planning Scenario Planner
 *
 * This file intentionally uses plain JavaScript and no external services.
 * All calculations happen in the visitor's browser. Nothing is stored or sent.
 */
(function (root) {
  "use strict";

  const CURRENT_YEAR = new Date().getFullYear();
  const HORIZON_AGE = 95;
  const WITHDRAWAL_RATE = 0.04;

  const SCENARIO_DEFAULTS = Object.freeze({
    conservative: Object.freeze({ investmentReturn: 4, incomeGrowth: 2, inflationRate: 3 }),
    moderate: Object.freeze({ investmentReturn: 6, incomeGrowth: 3, inflationRate: 2.5 }),
    optimistic: Object.freeze({ investmentReturn: 8, incomeGrowth: 4, inflationRate: 2 })
  });

  const STARTING_VALUES = Object.freeze({
    currentAge: 35,
    retirementAge: 67,
    annualIncome: 78000,
    currentSavings: 55000,
    monthlyContribution: 750,
    annualExpenses: 48000,
    retirementSpending: 52000,
    majorExpense: 60000,
    expenseTimingType: "age",
    expenseTiming: 50,
    scenario: "moderate"
  });

  const EXAMPLE_VALUES = Object.freeze({
    currentAge: 42,
    retirementAge: 65,
    annualIncome: 95000,
    currentSavings: 140000,
    monthlyContribution: 1200,
    annualExpenses: 62000,
    retirementSpending: 60000,
    majorExpense: 100000,
    expenseTimingType: "age",
    expenseTiming: 55,
    scenario: "moderate"
  });

  const SCENARIO_LABELS = Object.freeze({
    conservative: "Conservative",
    moderate: "Moderate",
    optimistic: "Optimistic"
  });

  function cloneScenarioDefaults() {
    return Object.fromEntries(
      Object.entries(SCENARIO_DEFAULTS).map(([name, values]) => [name, { ...values }])
    );
  }

  function toRate(percent) {
    return Number(percent) / 100;
  }

  function finiteNumber(value, fallback = 0) {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
  }

  function roundMoney(value) {
    return Math.round((finiteNumber(value) + Number.EPSILON) * 100) / 100;
  }

  /**
   * Convert an expense timing entry into an age so the model has one timeline.
   */
  function expenseAgeFromInput(input, currentYear = CURRENT_YEAR) {
    if (finiteNumber(input.majorExpense) <= 0) return null;
    const timing = finiteNumber(input.expenseTiming, NaN);
    if (!Number.isFinite(timing)) return null;
    return input.expenseTimingType === "year"
      ? finiteNumber(input.currentAge) + (timing - currentYear)
      : timing;
  }

  /**
   * Run one scenario through age 95.
   *
   * Timing convention:
   * - The first row is today.
   * - Each later row is the end of a year.
   * - The retirement-age row contains the final working-year contribution and
   *   represents savings available as retirement starts.
   * - Retirement withdrawals begin in the following row.
   */
  function calculateProjection(input, assumptions, currentYear = CURRENT_YEAR) {
    const currentAge = finiteNumber(input.currentAge);
    const retirementAge = finiteNumber(input.retirementAge);
    const yearsToRetirement = retirementAge - currentAge;
    const investmentReturn = toRate(assumptions.investmentReturn);
    const incomeGrowth = toRate(assumptions.incomeGrowth);
    const inflationRate = toRate(assumptions.inflationRate);
    const eventAge = expenseAgeFromInput(input, currentYear);
    const hasMajorExpense = finiteNumber(input.majorExpense) > 0 && eventAge !== null;

    const firstYearRetirementSpending = roundMoney(
      finiteNumber(input.retirementSpending) * Math.pow(1 + inflationRate, yearsToRetirement)
    );

    const rows = [{
      year: currentYear,
      age: currentAge,
      income: roundMoney(input.annualIncome),
      expenses: roundMoney(input.annualExpenses),
      plannedContribution: 0,
      contribution: 0,
      retirementSpending: 0,
      majorExpense: 0,
      endSavings: roundMoney(Math.max(0, finiteNumber(input.currentSavings)))
    }];

    let savings = Math.max(0, finiteNumber(input.currentSavings));
    let retirementSavings = null;
    let afterExpenseSavings = null;
    let expenseFutureValue = 0;
    let contributionWasLimited = false;
    let firstLimitedAge = null;

    for (let age = currentAge + 1; age <= HORIZON_AGE; age += 1) {
      const elapsedYears = age - currentAge;
      const isWorkingYear = age <= retirementAge;
      const workingYearIndex = Math.max(0, elapsedYears - 1);

      let income = 0;
      let expenses = 0;
      let plannedContribution = 0;
      let contribution = 0;
      let retirementSpending = 0;

      savings = Math.max(0, savings * (1 + investmentReturn));

      if (isWorkingYear) {
        income = finiteNumber(input.annualIncome) * Math.pow(1 + incomeGrowth, workingYearIndex);
        expenses = finiteNumber(input.annualExpenses) * Math.pow(1 + inflationRate, workingYearIndex);
        plannedContribution = finiteNumber(input.monthlyContribution) * 12 * Math.pow(1 + incomeGrowth, workingYearIndex);
        const modeledBudgetRoom = Math.max(0, income - expenses);
        contribution = Math.min(plannedContribution, modeledBudgetRoom);

        if (contribution + 0.01 < plannedContribution) {
          contributionWasLimited = true;
          if (firstLimitedAge === null) firstLimitedAge = age - 1;
        }

        savings += contribution;
      } else {
        const retirementYearIndex = age - retirementAge - 1;
        retirementSpending = firstYearRetirementSpending * Math.pow(1 + inflationRate, retirementYearIndex);
        savings = Math.max(0, savings - retirementSpending);
      }

      let majorExpense = 0;
      if (hasMajorExpense && age === eventAge) {
        majorExpense = finiteNumber(input.majorExpense) * Math.pow(1 + inflationRate, elapsedYears);
        expenseFutureValue = majorExpense;
        savings = Math.max(0, savings - majorExpense);
        afterExpenseSavings = savings;
      }

      if (age === retirementAge) retirementSavings = savings;

      rows.push({
        year: currentYear + elapsedYears,
        age,
        income: roundMoney(income),
        expenses: roundMoney(expenses),
        plannedContribution: roundMoney(plannedContribution),
        contribution: roundMoney(contribution),
        retirementSpending: roundMoney(retirementSpending),
        majorExpense: roundMoney(majorExpense),
        endSavings: roundMoney(savings)
      });
    }

    retirementSavings = roundMoney(retirementSavings === null ? savings : retirementSavings);
    const baseRetirementTarget = firstYearRetirementSpending / WITHDRAWAL_RATE;

    // If the major expense occurs during retirement, reserve its value at the
    // retirement date so that the plan check does not ignore it.
    let postRetirementExpenseReserve = 0;
    if (hasMajorExpense && eventAge > retirementAge) {
      const yearsAfterRetirement = eventAge - retirementAge;
      const futureExpense = finiteNumber(input.majorExpense) * Math.pow(1 + inflationRate, eventAge - currentAge);
      postRetirementExpenseReserve = investmentReturn > -1
        ? futureExpense / Math.pow(1 + investmentReturn, yearsAfterRetirement)
        : futureExpense;
    }

    const retirementTarget = roundMoney(baseRetirementTarget + postRetirementExpenseReserve);
    const gapOrSurplus = roundMoney(retirementSavings - retirementTarget);
    const fundedRatio = retirementTarget > 0 ? retirementSavings / retirementTarget : 1;
    const planStatus = fundedRatio >= 1 ? "on-track" : fundedRatio >= 0.8 ? "close" : "attention";

    return {
      rows,
      retirementSavings,
      firstYearRetirementSpending,
      retirementTarget,
      postRetirementExpenseReserve: roundMoney(postRetirementExpenseReserve),
      gapOrSurplus,
      fundedRatio,
      planStatus,
      eventAge,
      eventYear: eventAge === null ? null : currentYear + (eventAge - currentAge),
      hasMajorExpense,
      expenseFutureValue: roundMoney(expenseFutureValue),
      afterExpenseSavings: afterExpenseSavings === null ? null : roundMoney(afterExpenseSavings),
      contributionWasLimited,
      firstLimitedAge,
      endingSavings: rows[rows.length - 1].endSavings
    };
  }

  function validateInput(input, assumptions, currentYear = CURRENT_YEAR) {
    const errors = {};
    const requireNumber = (key, label, minimum, maximum, strictlyPositive = false) => {
      const value = Number(input[key]);
      if (input[key] === "" || input[key] === null || input[key] === undefined || !Number.isFinite(value)) {
        errors[key] = `${label} is required.`;
      } else if (strictlyPositive && value <= 0) {
        errors[key] = `${label} must be greater than $0.`;
      } else if (value < minimum || value > maximum) {
        errors[key] = `${label} must be between ${minimum.toLocaleString()} and ${maximum.toLocaleString()}.`;
      }
    };

    requireNumber("currentAge", "Current age", 18, 89);
    requireNumber("retirementAge", "Retirement age", 19, 90);
    requireNumber("annualIncome", "Annual income", 0, 100000000, true);
    requireNumber("currentSavings", "Current savings", 0, 1000000000);
    requireNumber("monthlyContribution", "Monthly contribution", 0, 1000000);
    requireNumber("annualExpenses", "Annual expenses", 0, 100000000);
    requireNumber("retirementSpending", "Retirement spending", 0, 100000000, true);

    if (!errors.currentAge && !errors.retirementAge && Number(input.retirementAge) <= Number(input.currentAge)) {
      errors.retirementAge = "Retirement age must be later than current age.";
    }

    const assumptionRules = [
      ["investmentReturn", "Investment return", -20, 20],
      ["incomeGrowth", "Income growth", -10, 20],
      ["inflationRate", "Inflation", -5, 20]
    ];
    assumptionRules.forEach(([key, label, min, max]) => {
      const value = Number(assumptions[key]);
      if (!Number.isFinite(value)) errors[key] = `${label} is required.`;
      else if (value < min || value > max) errors[key] = `${label} must be between ${min}% and ${max}%.`;
    });

    const majorExpense = input.majorExpense === "" ? 0 : Number(input.majorExpense);
    if (!Number.isFinite(majorExpense) || majorExpense < 0 || majorExpense > 100000000) {
      errors.majorExpense = "Expense amount must be between $0 and $100,000,000.";
    }

    if (majorExpense > 0 && !errors.currentAge) {
      const timing = Number(input.expenseTiming);
      if (!Number.isInteger(timing)) {
        errors.expenseTiming = "Enter a whole-number age or year.";
      } else {
        const eventAge = expenseAgeFromInput(input, currentYear);
        if (eventAge <= Number(input.currentAge) || eventAge > HORIZON_AGE) {
          errors.expenseTiming = input.expenseTimingType === "year"
            ? `Choose a year after ${currentYear} and no later than the year you turn ${HORIZON_AGE}.`
            : `Choose an age after ${input.currentAge} and no later than ${HORIZON_AGE}.`;
        }
      }
    }

    return errors;
  }

  const Calculator = Object.freeze({
    CURRENT_YEAR,
    HORIZON_AGE,
    WITHDRAWAL_RATE,
    SCENARIO_DEFAULTS,
    STARTING_VALUES,
    EXAMPLE_VALUES,
    calculateProjection,
    validateInput,
    expenseAgeFromInput
  });

  // Export the pure calculator for the included Node-based calculation tests.
  if (typeof module !== "undefined" && module.exports) module.exports = Calculator;
  root.FinancialPlannerCalculator = Calculator;

  if (typeof document === "undefined") return;

  const form = document.getElementById("planner-form");
  const elements = {
    currentAge: document.getElementById("current-age"),
    retirementAge: document.getElementById("retirement-age"),
    annualIncome: document.getElementById("annual-income"),
    currentSavings: document.getElementById("current-savings"),
    monthlyContribution: document.getElementById("monthly-contribution"),
    annualExpenses: document.getElementById("annual-expenses"),
    retirementSpending: document.getElementById("retirement-spending"),
    majorExpense: document.getElementById("major-expense"),
    expenseTimingType: document.getElementById("expense-timing-type"),
    expenseTiming: document.getElementById("expense-timing"),
    investmentReturn: document.getElementById("investment-return"),
    incomeGrowth: document.getElementById("income-growth"),
    inflationRate: document.getElementById("inflation-rate")
  };

  let selectedScenario = "moderate";
  let scenarioAssumptions = cloneScenarioDefaults();
  let updateTimer = null;
  let lastProjection = null;

  const currency0 = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0
  });

  const compactCurrency = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    notation: "compact",
    maximumFractionDigits: 1
  });

  function formatMoney(value) {
    return currency0.format(Math.round(finiteNumber(value)));
  }

  function formatCompactMoney(value) {
    const safeValue = finiteNumber(value);
    if (Math.abs(safeValue) < 1000) return formatMoney(safeValue);
    return compactCurrency.format(safeValue);
  }

  function formatPercent(value) {
    return `${finiteNumber(value).toLocaleString("en-US", { maximumFractionDigits: 1 })}%`;
  }

  function readInput() {
    return {
      currentAge: elements.currentAge.value,
      retirementAge: elements.retirementAge.value,
      annualIncome: elements.annualIncome.value,
      currentSavings: elements.currentSavings.value,
      monthlyContribution: elements.monthlyContribution.value,
      annualExpenses: elements.annualExpenses.value,
      retirementSpending: elements.retirementSpending.value,
      majorExpense: elements.majorExpense.value,
      expenseTimingType: elements.expenseTimingType.value,
      expenseTiming: elements.expenseTiming.value
    };
  }

  function readAssumptions() {
    return {
      investmentReturn: elements.investmentReturn.value,
      incomeGrowth: elements.incomeGrowth.value,
      inflationRate: elements.inflationRate.value
    };
  }

  function writeValues(values) {
    Object.entries(values).forEach(([key, value]) => {
      if (key === "scenario") return;
      if (elements[key]) elements[key].value = value;
    });
    selectScenario(values.scenario || "moderate", false);
    updateTimingConstraints();
  }

  function loadAssumptionInputs() {
    const active = scenarioAssumptions[selectedScenario];
    elements.investmentReturn.value = active.investmentReturn;
    elements.incomeGrowth.value = active.incomeGrowth;
    elements.inflationRate.value = active.inflationRate;
    document.getElementById("active-scenario-name").textContent = SCENARIO_LABELS[selectedScenario];
  }

  function updateScenarioSummaries() {
    Object.entries(scenarioAssumptions).forEach(([name, values]) => {
      document.getElementById(`${name}-summary`).textContent =
        `${formatPercent(values.investmentReturn)} return · ${formatPercent(values.incomeGrowth)} growth · ${formatPercent(values.inflationRate)} inflation`;
    });
  }

  function selectScenario(name, shouldUpdate = true) {
    selectedScenario = name;
    document.querySelectorAll("input[name='scenario']").forEach((radio) => {
      radio.checked = radio.value === name;
    });
    document.querySelectorAll("[data-scenario-card]").forEach((card) => {
      card.classList.toggle("selected", card.dataset.scenarioCard === name);
    });
    loadAssumptionInputs();
    updateScenarioSummaries();
    if (shouldUpdate) updateResults();
  }

  function storeActiveAssumptions() {
    const active = readAssumptions();
    scenarioAssumptions[selectedScenario] = {
      investmentReturn: finiteNumber(active.investmentReturn, NaN),
      incomeGrowth: finiteNumber(active.incomeGrowth, NaN),
      inflationRate: finiteNumber(active.inflationRate, NaN)
    };
    updateScenarioSummaries();
  }

  function updateTimingConstraints() {
    const currentAge = Number(elements.currentAge.value) || 18;
    const maxYear = CURRENT_YEAR + (HORIZON_AGE - currentAge);
    if (elements.expenseTimingType.value === "year") {
      elements.expenseTiming.min = String(CURRENT_YEAR + 1);
      elements.expenseTiming.max = String(maxYear);
      elements.expenseTiming.setAttribute("aria-label", "Calendar year when the expense occurs");
      document.getElementById("expense-timing-help").textContent = `Choose ${CURRENT_YEAR + 1}–${maxYear}.`;
    } else {
      elements.expenseTiming.min = String(Math.min(currentAge + 1, HORIZON_AGE));
      elements.expenseTiming.max = String(HORIZON_AGE);
      elements.expenseTiming.setAttribute("aria-label", "Age when the expense occurs");
      document.getElementById("expense-timing-help").textContent = `Choose age ${Math.min(currentAge + 1, HORIZON_AGE)}–${HORIZON_AGE}.`;
    }
  }

  function switchTimingType(previousType) {
    const currentAge = Number(elements.currentAge.value) || STARTING_VALUES.currentAge;
    const oldValue = Number(elements.expenseTiming.value);
    if (Number.isFinite(oldValue)) {
      elements.expenseTiming.value = previousType === "age"
        ? Math.round(CURRENT_YEAR + (oldValue - currentAge))
        : Math.round(currentAge + (oldValue - CURRENT_YEAR));
    }
    updateTimingConstraints();
  }

  const fieldIdByKey = {
    currentAge: "current-age",
    retirementAge: "retirement-age",
    annualIncome: "annual-income",
    currentSavings: "current-savings",
    monthlyContribution: "monthly-contribution",
    annualExpenses: "annual-expenses",
    retirementSpending: "retirement-spending",
    majorExpense: "major-expense",
    expenseTiming: "expense-timing",
    investmentReturn: "investment-return",
    incomeGrowth: "income-growth",
    inflationRate: "inflation-rate"
  };

  function showErrors(errors, focusFirst = false) {
    Object.entries(fieldIdByKey).forEach(([key, id]) => {
      const input = document.getElementById(id);
      const error = document.getElementById(`${id}-error`);
      if (!input || !error) return;
      const message = errors[key] || "";
      error.textContent = message;
      if (message) input.setAttribute("aria-invalid", "true");
      else input.removeAttribute("aria-invalid");
    });

    const alert = document.getElementById("form-alert");
    const errorCount = Object.keys(errors).length;
    if (errorCount) {
      alert.textContent = `Please correct ${errorCount} ${errorCount === 1 ? "field" : "fields"} before updating the projection.`;
      alert.hidden = false;
      if (focusFirst) {
        alert.focus();
        const firstKey = Object.keys(errors)[0];
        const firstField = document.getElementById(fieldIdByKey[firstKey]);
        if (firstField) firstField.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } else {
      alert.hidden = true;
    }
  }

  function statusContent(projection) {
    if (projection.planStatus === "on-track") {
      return {
        label: "Appears on track",
        detail: `This estimate reaches ${Math.round(projection.fundedRatio * 100)}% of the simplified retirement target.`,
        cardClass: "status-on-track",
        symbol: "✓"
      };
    }
    if (projection.planStatus === "close") {
      return {
        label: "Getting close",
        detail: `This estimate reaches ${Math.round(projection.fundedRatio * 100)}% of the simplified retirement target.`,
        cardClass: "status-close",
        symbol: "≈"
      };
    }
    return {
      label: "May need attention",
      detail: `This estimate reaches ${Math.max(0, Math.round(projection.fundedRatio * 100))}% of the simplified retirement target.`,
      cardClass: "status-attention",
      symbol: "!"
    };
  }

  function renderMetrics(projection, input) {
    document.getElementById("results-title").textContent = `${SCENARIO_LABELS[selectedScenario]} scenario`;
    const status = statusContent(projection);
    const statusCard = document.getElementById("plan-status-card");
    statusCard.classList.remove("status-on-track", "status-close", "status-attention");
    statusCard.classList.add(status.cardClass);
    document.getElementById("status-icon").dataset.symbol = status.symbol;
    document.getElementById("plan-status").textContent = status.label;
    document.getElementById("plan-status-detail").textContent = status.detail;

    document.getElementById("retirement-savings").textContent = formatMoney(projection.retirementSavings);
    document.getElementById("retirement-savings-age").textContent = `At age ${input.retirementAge} (${CURRENT_YEAR + Number(input.retirementAge) - Number(input.currentAge)})`;
    document.getElementById("first-year-spending").textContent = formatMoney(projection.firstYearRetirementSpending);

    const gapElement = document.getElementById("gap-surplus");
    gapElement.textContent = projection.gapOrSurplus >= 0
      ? `${formatMoney(projection.gapOrSurplus)} surplus`
      : `${formatMoney(Math.abs(projection.gapOrSurplus))} gap`;
    gapElement.classList.toggle("positive-value", projection.gapOrSurplus >= 0);
    gapElement.classList.toggle("negative-value", projection.gapOrSurplus < 0);

    const targetText = projection.postRetirementExpenseReserve > 0
      ? `Against a ${formatMoney(projection.retirementTarget)} target, including a reserve for the later expense`
      : `Against a ${formatMoney(projection.retirementTarget)} target using the 4% guideline`;
    document.getElementById("target-description").textContent = targetText;

    if (projection.hasMajorExpense) {
      document.getElementById("after-expense-savings").textContent = formatMoney(projection.afterExpenseSavings);
      document.getElementById("after-expense-timing").textContent =
        `After ${formatMoney(projection.expenseFutureValue)} at age ${projection.eventAge} (${projection.eventYear})`;
    } else {
      document.getElementById("after-expense-savings").textContent = "Not included";
      document.getElementById("after-expense-timing").textContent = "Add an optional expense";
    }

    const budgetText = projection.contributionWasLimited
      ? `From about age ${projection.firstLimitedAge}, the requested contribution exceeds modeled income minus expenses, so the projection contributes only the available difference. Taxes are not modeled.`
      : "The requested contribution fits within modeled income minus expenses in every working year. Taxes are not modeled.";
    document.getElementById("budget-note-text").textContent = budgetText;
  }

  function niceCeiling(value) {
    if (value <= 0) return 100000;
    const magnitude = Math.pow(10, Math.floor(Math.log10(value)));
    const normalized = value / magnitude;
    const ceiling = normalized <= 1 ? 1 : normalized <= 2 ? 2 : normalized <= 5 ? 5 : 10;
    return ceiling * magnitude;
  }

  function svgElement(name, attributes = {}) {
    const element = document.createElementNS("http://www.w3.org/2000/svg", name);
    Object.entries(attributes).forEach(([key, value]) => element.setAttribute(key, String(value)));
    return element;
  }

  function renderChart(projection) {
    const container = document.getElementById("projection-chart");
    container.replaceChildren();

    const width = 760;
    const height = 330;
    const margin = { top: 25, right: 18, bottom: 38, left: 66 };
    const plotWidth = width - margin.left - margin.right;
    const plotHeight = height - margin.top - margin.bottom;
    const rows = projection.rows;
    const visibleValues = rows.flatMap((row) => [row.endSavings, row.income, row.retirementSpending]);
    const yMax = niceCeiling(Math.max(...visibleValues, 1));
    const x = (index) => margin.left + (index / Math.max(1, rows.length - 1)) * plotWidth;
    const y = (value) => margin.top + plotHeight - (Math.max(0, value) / yMax) * plotHeight;

    const svg = svgElement("svg", {
      viewBox: `0 0 ${width} ${height}`,
      role: "group",
      "aria-label": "Projection chart. Keyboard-accessible milestone points follow; the complete values are also available in the data table.",
      preserveAspectRatio: "xMidYMid meet"
    });

    const yTicks = 4;
    for (let tick = 0; tick <= yTicks; tick += 1) {
      const value = (yMax / yTicks) * tick;
      const yPosition = y(value);
      svg.appendChild(svgElement("line", {
        x1: margin.left,
        x2: width - margin.right,
        y1: yPosition,
        y2: yPosition,
        class: "chart-grid-line"
      }));
      const label = svgElement("text", {
        x: margin.left - 9,
        y: yPosition + 4,
        "text-anchor": "end",
        class: "chart-axis-text"
      });
      label.textContent = formatCompactMoney(value);
      svg.appendChild(label);
    }

    const tickIndexes = new Set([0, rows.length - 1]);
    const desiredXTicks = 5;
    for (let tick = 1; tick < desiredXTicks; tick += 1) {
      tickIndexes.add(Math.round((tick / desiredXTicks) * (rows.length - 1)));
    }
    tickIndexes.add(Math.max(0, Math.round(rows.findIndex((row) => row.age === Number(elements.retirementAge.value)))));
    [...tickIndexes].sort((a, b) => a - b).forEach((index) => {
      const row = rows[index];
      if (!row) return;
      const label = svgElement("text", {
        x: x(index),
        y: height - 13,
        "text-anchor": index === 0 ? "start" : index === rows.length - 1 ? "end" : "middle",
        class: "chart-axis-text"
      });
      label.textContent = String(row.year);
      svg.appendChild(label);
    });

    const retirementIndex = rows.findIndex((row) => row.age === Number(elements.retirementAge.value));
    if (retirementIndex >= 0) {
      const retirementX = x(retirementIndex);
      svg.appendChild(svgElement("line", {
        x1: retirementX,
        x2: retirementX,
        y1: margin.top,
        y2: margin.top + plotHeight,
        class: "chart-retirement-line"
      }));
      const retirementLabel = svgElement("text", {
        x: Math.min(retirementX + 5, width - 70),
        y: margin.top + 12,
        class: "chart-retirement-text"
      });
      retirementLabel.textContent = "Retirement";
      svg.appendChild(retirementLabel);
    }

    function addSeries(key, className) {
      const points = rows.map((row, index) => `${x(index)},${y(row[key])}`).join(" ");
      svg.appendChild(svgElement("polyline", { points, class: `chart-series ${className}` }));
    }

    addSeries("endSavings", "chart-savings-line");
    addSeries("income", "chart-income-line");
    addSeries("retirementSpending", "chart-spending-line");

    const milestoneIndexes = new Set([0, rows.length - 1, retirementIndex]);
    rows.forEach((row, index) => {
      if (row.age % 5 === 0 || row.majorExpense > 0) milestoneIndexes.add(index);
    });

    rows.forEach((row, index) => {
      const group = svgElement("g", {
        class: "chart-interaction"
      });
      if (milestoneIndexes.has(index)) {
        group.setAttribute("tabindex", "0");
        group.setAttribute("role", "img");
        group.setAttribute("aria-label", `${row.year}, age ${row.age}: savings ${formatMoney(row.endSavings)}, income ${formatMoney(row.income)}, retirement spending ${formatMoney(row.retirementSpending)}`);
      }

      const regionWidth = Math.max(8, plotWidth / Math.max(1, rows.length));
      group.appendChild(svgElement("rect", {
        x: x(index) - regionWidth / 2,
        y: margin.top,
        width: regionWidth,
        height: plotHeight,
        fill: "transparent",
        class: "chart-focus-area"
      }));
      group.appendChild(svgElement("circle", {
        cx: x(index),
        cy: y(row.endSavings),
        r: 4,
        class: "chart-focus-point"
      }));

      const tooltipGroup = svgElement("g", { visibility: "hidden", "pointer-events": "none" });
      const tooltipWidth = 174;
      const tooltipHeight = 72;
      const tooltipX = Math.min(Math.max(x(index) - tooltipWidth / 2, margin.left), width - margin.right - tooltipWidth);
      const preferredY = y(row.endSavings) - tooltipHeight - 9;
      const tooltipY = preferredY < margin.top ? y(row.endSavings) + 10 : preferredY;
      tooltipGroup.appendChild(svgElement("rect", {
        x: tooltipX,
        y: tooltipY,
        width: tooltipWidth,
        height: tooltipHeight,
        rx: 7,
        class: "chart-tooltip-box"
      }));
      const lines = [
        `${row.year} · Age ${row.age}`,
        `Savings: ${formatCompactMoney(row.endSavings)}`,
        row.retirementSpending > 0
          ? `Spending: ${formatCompactMoney(row.retirementSpending)}`
          : `Income: ${formatCompactMoney(row.income)}`
      ];
      lines.forEach((text, lineIndex) => {
        const line = svgElement("text", {
          x: tooltipX + 10,
          y: tooltipY + 19 + lineIndex * 19,
          class: "chart-tooltip-text"
        });
        if (lineIndex === 0) line.setAttribute("font-weight", "700");
        line.textContent = text;
        tooltipGroup.appendChild(line);
      });
      group.appendChild(tooltipGroup);
      const show = () => tooltipGroup.setAttribute("visibility", "visible");
      const hide = () => tooltipGroup.setAttribute("visibility", "hidden");
      group.addEventListener("mouseenter", show);
      group.addEventListener("mouseleave", hide);
      group.addEventListener("focus", show);
      group.addEventListener("blur", hide);
      svg.appendChild(group);
    });

    container.appendChild(svg);
  }

  function renderProjectionTable(projection) {
    const body = document.getElementById("projection-table-body");
    body.replaceChildren();
    projection.rows.forEach((row) => {
      const tr = document.createElement("tr");
      const values = [
        row.year,
        row.age,
        formatMoney(row.income),
        formatMoney(row.contribution),
        formatMoney(row.retirementSpending),
        formatMoney(row.majorExpense),
        formatMoney(row.endSavings)
      ];
      values.forEach((value) => {
        const td = document.createElement("td");
        td.textContent = value;
        tr.appendChild(td);
      });
      body.appendChild(tr);
    });
  }

  function renderComparison(input) {
    const body = document.getElementById("comparison-table-body");
    body.replaceChildren();
    Object.keys(SCENARIO_DEFAULTS).forEach((name) => {
      const assumptions = scenarioAssumptions[name];
      const projection = calculateProjection(input, assumptions);
      const status = statusContent(projection);
      const tr = document.createElement("tr");
      if (name === selectedScenario) tr.className = "active-scenario-row";

      const nameCell = document.createElement("td");
      const nameSpan = document.createElement("span");
      nameSpan.className = "scenario-table-name";
      nameSpan.textContent = SCENARIO_LABELS[name];
      nameCell.appendChild(nameSpan);
      if (name === selectedScenario) {
        const badge = document.createElement("span");
        badge.className = "current-badge";
        badge.textContent = "Selected";
        nameCell.appendChild(badge);
      }

      const assumptionCell = document.createElement("td");
      assumptionCell.className = "comparison-assumptions";
      assumptionCell.textContent = `${formatPercent(assumptions.investmentReturn)} return · ${formatPercent(assumptions.incomeGrowth)} growth · ${formatPercent(assumptions.inflationRate)} inflation`;

      const savingsCell = document.createElement("td");
      savingsCell.textContent = formatMoney(projection.retirementSavings);
      const gapCell = document.createElement("td");
      gapCell.textContent = projection.gapOrSurplus >= 0
        ? `+${formatMoney(projection.gapOrSurplus)}`
        : `−${formatMoney(Math.abs(projection.gapOrSurplus))}`;
      gapCell.className = projection.gapOrSurplus >= 0 ? "positive-value" : "negative-value";

      const statusCell = document.createElement("td");
      const statusBadge = document.createElement("span");
      statusBadge.className = `comparison-status ${projection.planStatus}`;
      statusBadge.textContent = status.label;
      statusCell.appendChild(statusBadge);

      [nameCell, assumptionCell, savingsCell, gapCell, statusCell].forEach((cell) => tr.appendChild(cell));
      body.appendChild(tr);
    });
  }

  function updateResults(options = {}) {
    storeActiveAssumptions();
    const input = readInput();
    const assumptions = scenarioAssumptions[selectedScenario];
    const errors = validateInput(input, assumptions);
    showErrors(errors, Boolean(options.focusErrors));
    if (Object.keys(errors).length) {
      document.getElementById("update-status").textContent = "Fix the highlighted fields to update the results.";
      return false;
    }

    const projection = calculateProjection(input, assumptions);
    lastProjection = projection;
    renderMetrics(projection, input);
    renderChart(projection);
    renderProjectionTable(projection);
    renderComparison(input);
    document.getElementById("update-status").textContent = `Results updated for the ${SCENARIO_LABELS[selectedScenario].toLowerCase()} scenario.`;
    return true;
  }

  function scheduleUpdate() {
    window.clearTimeout(updateTimer);
    updateTimer = window.setTimeout(() => updateResults(), 180);
  }

  function restoreScenarioDefaults() {
    scenarioAssumptions[selectedScenario] = { ...SCENARIO_DEFAULTS[selectedScenario] };
    loadAssumptionInputs();
    updateScenarioSummaries();
    updateResults();
    document.getElementById("update-status").textContent = `${SCENARIO_LABELS[selectedScenario]} assumptions restored.`;
  }

  function loadExample() {
    scenarioAssumptions = cloneScenarioDefaults();
    writeValues(EXAMPLE_VALUES);
    updateResults();
    document.getElementById("update-status").textContent = "Workshop example loaded.";
  }

  function resetPlanner() {
    scenarioAssumptions = cloneScenarioDefaults();
    writeValues(STARTING_VALUES);
    updateResults();
    document.getElementById("update-status").textContent = "Planner reset to the original starting values.";
    document.getElementById("planner").scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function setupTooltips() {
    const tooltip = document.getElementById("tooltip");
    let activeTrigger = null;

    function show(trigger) {
      activeTrigger = trigger;
      tooltip.textContent = trigger.dataset.tooltip;
      tooltip.hidden = false;
      trigger.setAttribute("aria-describedby", "tooltip");
      const rect = trigger.getBoundingClientRect();
      const tooltipRect = tooltip.getBoundingClientRect();
      const left = Math.min(
        Math.max(12, rect.left + rect.width / 2 - tooltipRect.width / 2),
        window.innerWidth - tooltipRect.width - 12
      );
      const above = rect.top - tooltipRect.height - 9;
      const top = above > 8 ? above : rect.bottom + 9;
      tooltip.style.left = `${left}px`;
      tooltip.style.top = `${top}px`;
    }

    function hide(trigger) {
      if (activeTrigger !== trigger) return;
      tooltip.hidden = true;
      trigger.removeAttribute("aria-describedby");
      activeTrigger = null;
    }

    document.querySelectorAll("[data-tooltip]").forEach((trigger) => {
      trigger.addEventListener("mouseenter", () => show(trigger));
      trigger.addEventListener("mouseleave", () => hide(trigger));
      trigger.addEventListener("focus", () => show(trigger));
      trigger.addEventListener("blur", () => hide(trigger));
      trigger.addEventListener("click", () => {
        if (activeTrigger === trigger && !tooltip.hidden) hide(trigger);
        else show(trigger);
      });
      trigger.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          hide(trigger);
          trigger.focus();
        }
      });
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    if (updateResults({ focusErrors: true })) {
      document.getElementById("results").scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });

  form.addEventListener("input", (event) => {
    if (["investment-return", "income-growth", "inflation-rate"].includes(event.target.id)) {
      storeActiveAssumptions();
    }
    if (event.target.id === "current-age") updateTimingConstraints();
    scheduleUpdate();
  });

  form.addEventListener("change", (event) => {
    if (event.target.name === "scenario") selectScenario(event.target.value);
  });

  let previousTimingType = elements.expenseTimingType.value;
  elements.expenseTimingType.addEventListener("focus", () => {
    previousTimingType = elements.expenseTimingType.value;
  });
  elements.expenseTimingType.addEventListener("change", () => {
    switchTimingType(previousTimingType);
    previousTimingType = elements.expenseTimingType.value;
    scheduleUpdate();
  });

  document.getElementById("restore-assumptions").addEventListener("click", restoreScenarioDefaults);
  document.getElementById("load-example").addEventListener("click", loadExample);
  document.getElementById("load-example-top").addEventListener("click", () => {
    loadExample();
    document.getElementById("planner").scrollIntoView({ behavior: "smooth", block: "start" });
  });
  document.getElementById("reset-planner").addEventListener("click", resetPlanner);
  document.getElementById("print-results").addEventListener("click", () => {
    if (lastProjection) window.print();
  });

  setupTooltips();
  writeValues(STARTING_VALUES);
  updateResults();
})(typeof globalThis !== "undefined" ? globalThis : this);
