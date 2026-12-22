/**
 * CrediSense — Frontend Application
 * Pure Vanilla JavaScript integration for FastAPI /predict endpoint.
 */

(() => {
  'use strict';

  const API_PREDICT_URL = '/predict';
  const API_HEALTH_URL = '/openapi.json';
  const REQUEST_TIMEOUT_MS = 15000;
  const MAX_HISTORY_ITEMS = 6;
  const HISTORY_STORAGE_KEY = 'credisense_history_v1';

  // Sample realistic borrower profiles matching backend LoanApplication schema
  const SAMPLE_PRESETS = {
    prime: {
      label: 'Prime Applicant',
      values: {
        person_age: 32,
        person_income: 85000,
        person_home_ownership: 'MORTGAGE',
        person_emp_length: 7,
        cb_person_cred_hist_length: 8,
        cb_person_default_on_file: 'N',
        loan_amnt: 10000,
        loan_int_rate: 7.49,
        loan_intent: 'HOMEIMPROVEMENT',
        loan_grade: 'A',
        loan_percent_income: 0.12
      }
    },
    moderate: {
      label: 'Moderate Profile',
      values: {
        person_age: 27,
        person_income: 50000,
        person_home_ownership: 'RENT',
        person_emp_length: 3,
        cb_person_cred_hist_length: 4,
        cb_person_default_on_file: 'N',
        loan_amnt: 11000,
        loan_int_rate: 12.5,
        loan_intent: 'MEDICAL',
        loan_grade: 'D',
        loan_percent_income: 0.22
      }
    },
    highrisk: {
      label: 'High-Risk Profile',
      values: {
        person_age: 24,
        person_income: 40000,
        person_home_ownership: 'RENT',
        person_emp_length: 1,
        cb_person_cred_hist_length: 3,
        cb_person_default_on_file: 'N',
        loan_amnt: 9600,
        loan_int_rate: 15.0,
        loan_intent: 'VENTURE',
        loan_grade: 'D',
        loan_percent_income: 0.24
      }
    }
  };

  const INTENT_LABELS = {
    PERSONAL: 'Personal',
    DEBTCONSOLIDATION: 'Debt Consolidation',
    EDUCATION: 'Education',
    HOMEIMPROVEMENT: 'Home Improvement',
    MEDICAL: 'Medical',
    VENTURE: 'Venture'
  };

  // DOM References
  const form = document.getElementById('predictionForm');
  const submitBtn = document.getElementById('submitBtn');
  const resetBtn = document.getElementById('resetBtn');
  const apiStatusEl = document.getElementById('apiStatus');
  const errorBanner = document.getElementById('errorBanner');
  const errorTitle = document.getElementById('errorTitle');
  const errorMessage = document.getElementById('errorMessage');
  const dismissErrorBtn = document.getElementById('dismissError');

  const incomeInput = document.getElementById('person_income');
  const loanAmountInput = document.getElementById('loan_amnt');
  const ratioInput = document.getElementById('loan_percent_income');
  const syncRatioBtn = document.getElementById('syncRatioBtn');
  const ratioPercentPill = document.getElementById('ratioPercentPill');

  const resultCard = document.getElementById('resultCard');
  const resultEmpty = document.getElementById('resultEmpty');
  const resultLoading = document.getElementById('resultLoading');
  const resultActive = document.getElementById('resultActive');

  const riskCategoryPill = document.getElementById('riskCategoryPill');
  const riskCategoryText = document.getElementById('riskCategoryText');

  const gaugeGlow = document.getElementById('gaugeGlow');
  const gaugeProgress = document.getElementById('gaugeProgress');
  const probDisplay = document.getElementById('probDisplay');

  const metricRiskLevel = document.getElementById('metricRiskLevel');
  const metricLti = document.getElementById('metricLti');
  const metricInterestRate = document.getElementById('metricInterestRate');

  const historyEmpty = document.getElementById('historyEmpty');
  const historyList = document.getElementById('historyList');
  const clearHistoryBtn = document.getElementById('clearHistoryBtn');
  const tooltipPopover = document.getElementById('tooltipPopover');

  // Application State
  let isAutoSyncRatio = true;
  let isSubmitting = false;
  let gaugeArcLength = 333.01;
  let activeCountUpRaf = null;
  let historyItems = loadHistory();

  // =========================================================================
  // Initialization
  // =========================================================================

  function init() {
    if (gaugeProgress && typeof gaugeProgress.getTotalLength === 'function') {
      gaugeArcLength = gaugeProgress.getTotalLength();
      gaugeProgress.style.strokeDasharray = `${gaugeArcLength}`;
      gaugeProgress.style.strokeDashoffset = `${gaugeArcLength}`;
    }

    bindSegmentedControls();
    bindPresetButtons();
    bindRatioSync();
    bindTooltips();
    bindValidationClearing();

    form.addEventListener('submit', handleFormSubmit);
    resetBtn.addEventListener('click', handleResetForm);
    dismissErrorBtn.addEventListener('click', hideBannerError);
    clearHistoryBtn.addEventListener('click', clearHistory);

    updateRatioBadge();
    renderHistory();
    checkApiConnectivity();
  }

  // =========================================================================
  // API Connectivity Check
  // =========================================================================

  async function checkApiConnectivity() {
    const statusText = apiStatusEl.querySelector('.status-text');
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 4500);
      const res = await fetch(API_HEALTH_URL, { method: 'GET', signal: controller.signal });
      clearTimeout(timer);

      if (res.ok) {
        apiStatusEl.classList.remove('is-offline');
        apiStatusEl.classList.add('is-online');
        statusText.textContent = 'Model API Online';
      } else {
        throw new Error(`HTTP ${res.status}`);
      }
    } catch {
      apiStatusEl.classList.remove('is-online');
      apiStatusEl.classList.add('is-offline');
      statusText.textContent = 'API Unavailable';
    }
  }

  // =========================================================================
  // Segmented Radio & Grade Controls Synced to Hidden <select>
  // =========================================================================

  function bindSegmentedControls() {
    const groups = document.querySelectorAll('[data-for]');
    groups.forEach((group) => {
      const targetId = group.getAttribute('data-for');
      const selectEl = document.getElementById(targetId);
      const buttons = Array.from(group.querySelectorAll('button[data-value]'));

      buttons.forEach((btn) => {
        btn.addEventListener('click', () => {
          const val = btn.getAttribute('data-value');
          selectEl.value = val;
          syncGroupUI(group, val);
          clearFieldError(targetId);
        });
      });
    });
  }

  function syncGroupUI(group, value) {
    const buttons = group.querySelectorAll('button[data-value]');
    buttons.forEach((btn) => {
      const active = btn.getAttribute('data-value') === value;
      btn.classList.toggle('is-active', active);
      btn.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  }

  function setSelectAndGroupValue(fieldId, value) {
    const selectEl = document.getElementById(fieldId);
    if (!selectEl) return;
    selectEl.value = value;
    const group = document.querySelector(`[data-for="${fieldId}"]`);
    if (group) {
      syncGroupUI(group, value);
    }
  }

  // =========================================================================
  // Sample Presets
  // =========================================================================

  function bindPresetButtons() {
    const presetButtons = document.querySelectorAll('.btn-preset[data-preset]');
    presetButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-preset');
        const preset = SAMPLE_PRESETS[key];
        if (!preset) return;

        presetButtons.forEach((b) => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');

        applyValuesToForm(preset.values);
        hideBannerError();
      });
    });
  }

  function applyValuesToForm(values) {
    clearAllFieldErrors();

    Object.entries(values).forEach(([key, val]) => {
      const el = document.getElementById(key);
      if (!el) return;

      if (el.tagName === 'SELECT') {
        setSelectAndGroupValue(key, String(val));
      } else {
        el.value = String(val);
      }
    });

    setAutoSync(true);
    computeAndApplyRatio();
  }

  // =========================================================================
  // Auto-Sync Loan-to-Income Ratio
  // =========================================================================

  function bindRatioSync() {
    const onInputChange = () => {
      if (isAutoSyncRatio) {
        computeAndApplyRatio();
      }
    };

    incomeInput.addEventListener('input', onInputChange);
    loanAmountInput.addEventListener('input', onInputChange);

    ratioInput.addEventListener('input', () => {
      if (isAutoSyncRatio) {
        setAutoSync(false);
      }
      updateRatioBadge();
    });

    syncRatioBtn.addEventListener('click', () => {
      setAutoSync(true);
      computeAndApplyRatio();
      clearFieldError('loan_percent_income');
    });
  }

  function setAutoSync(enabled) {
    isAutoSyncRatio = enabled;
    syncRatioBtn.classList.toggle('is-synced', enabled);
    syncRatioBtn.textContent = enabled ? 'Auto-sync' : 'Re-sync';
  }

  function computeAndApplyRatio() {
    const income = parseFloat(incomeInput.value);
    const loan = parseFloat(loanAmountInput.value);

    if (Number.isFinite(income) && income > 0 && Number.isFinite(loan) && loan >= 0) {
      const ratio = Math.round((loan / income) * 100) / 100;
      ratioInput.value = ratio.toFixed(2);
      clearFieldError('loan_percent_income');
    } else {
      ratioInput.value = '';
    }
    updateRatioBadge();
  }

  function updateRatioBadge() {
    const ratio = parseFloat(ratioInput.value);
    if (Number.isFinite(ratio) && ratio >= 0) {
      const pct = (ratio * 100).toFixed(1).replace(/\.0$/, '');
      ratioPercentPill.textContent = `${pct}% of income`;
      ratioPercentPill.classList.toggle('is-high', ratio >= 0.3);
    } else {
      ratioPercentPill.textContent = '0% of income';
      ratioPercentPill.classList.remove('is-high');
    }
  }

  // =========================================================================
  // Accessible Tooltips
  // =========================================================================

  function bindTooltips() {
    let activeTrigger = null;
    let openedViaClick = false;
    let lastPointerTs = 0;

    const showTooltip = (trigger, viaClick = false) => {
      const text = trigger.getAttribute('data-tooltip');
      if (!text) return;

      activeTrigger = trigger;
      openedViaClick = viaClick;
      tooltipPopover.textContent = text;
      tooltipPopover.classList.remove('hidden');

      const rect = trigger.getBoundingClientRect();
      const popRect = tooltipPopover.getBoundingClientRect();
      const pad = 12;

      let left = rect.left + rect.width / 2 - popRect.width / 2;
      left = Math.max(pad, Math.min(left, window.innerWidth - popRect.width - pad));

      let top = rect.top - popRect.height - 8;
      if (top < pad) {
        top = rect.bottom + 8;
      }

      tooltipPopover.style.left = `${left}px`;
      tooltipPopover.style.top = `${top}px`;
    };

    const hideTooltip = () => {
      activeTrigger = null;
      openedViaClick = false;
      tooltipPopover.classList.add('hidden');
    };

    document.querySelectorAll('.tooltip-trigger').forEach((trigger) => {
      trigger.addEventListener('pointerdown', () => {
        lastPointerTs = Date.now();
      });
      trigger.addEventListener('pointerenter', (e) => {
        if (e.pointerType === 'mouse' && !openedViaClick) {
          showTooltip(trigger, false);
        }
      });
      trigger.addEventListener('pointerleave', (e) => {
        if (e.pointerType === 'mouse' && activeTrigger === trigger && !openedViaClick) {
          hideTooltip();
        }
      });
      trigger.addEventListener('focus', () => {
        // Skip synthetic focus from pointer/touch taps so click handles toggle cleanly
        if (Date.now() - lastPointerTs < 400) return;
        showTooltip(trigger, false);
      });
      trigger.addEventListener('blur', () => {
        if (activeTrigger === trigger && !openedViaClick) {
          hideTooltip();
        }
      });
      trigger.addEventListener('click', (e) => {
        e.preventDefault();
        if (activeTrigger === trigger && openedViaClick && !tooltipPopover.classList.contains('hidden')) {
          hideTooltip();
        } else {
          showTooltip(trigger, true);
        }
      });
    });

    document.addEventListener('pointerdown', (e) => {
      if (!activeTrigger) return;
      if (!activeTrigger.contains(e.target) && !tooltipPopover.contains(e.target)) {
        hideTooltip();
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hideTooltip();
    });

    window.addEventListener('scroll', hideTooltip, { passive: true });
    window.addEventListener('resize', hideTooltip, { passive: true });
  }

  // =========================================================================
  // Form Validation (Matches FastAPI LoanApplication Constraints)
  // =========================================================================

  function bindValidationClearing() {
    form.querySelectorAll('input, select').forEach((el) => {
      const clear = () => {
        clearFieldError(el.id);
        document.querySelectorAll('.btn-preset.is-selected').forEach((b) => {
          b.classList.remove('is-selected');
        });
      };
      el.addEventListener('input', clear);
      el.addEventListener('change', clear);
    });
  }

  function validateAndBuildPayload() {
    clearAllFieldErrors();
    hideBannerError();

    const errors = [];

    const readNumeric = (id, label, { integer = false, min = null, max = null }) => {
      const raw = document.getElementById(id).value.trim();
      if (raw === '') {
        errors.push({ id, msg: `${label} is required.` });
        return null;
      }
      const num = Number(raw);
      if (!Number.isFinite(num)) {
        errors.push({ id, msg: `Please enter a valid number for ${label}.` });
        return null;
      }
      if (integer && !Number.isInteger(num)) {
        errors.push({ id, msg: `${label} must be a whole number (no decimals).` });
        return null;
      }
      if (min !== null && num < min) {
        errors.push({ id, msg: `${label} must be at least ${min}.` });
        return null;
      }
      if (max !== null && num > max) {
        errors.push({ id, msg: `${label} cannot exceed ${max}.` });
        return null;
      }
      return num;
    };

    const person_age = readNumeric('person_age', 'Applicant Age', { integer: true, min: 18 });
    const person_income = readNumeric('person_income', 'Annual Income', { min: 1000 });
    const person_emp_length = readNumeric('person_emp_length', 'Employment Length', { min: 0, max: 123 });
    const cb_person_cred_hist_length = readNumeric('cb_person_cred_hist_length', 'Credit History Length', {
      integer: true,
      min: 2,
      max: 30
    });
    const loan_amnt = readNumeric('loan_amnt', 'Requested Loan Amount', { integer: true, min: 500 });
    const loan_int_rate = readNumeric('loan_int_rate', 'Interest Rate', { min: 5.42 });
    const loan_percent_income = readNumeric('loan_percent_income', 'Loan-to-Income Ratio', { min: 0 });

    const person_home_ownership = document.getElementById('person_home_ownership').value;
    const cb_person_default_on_file = document.getElementById('cb_person_default_on_file').value;
    const loan_intent = document.getElementById('loan_intent').value;
    const loan_grade = document.getElementById('loan_grade').value;

    if (errors.length > 0) {
      errors.forEach(({ id, msg }) => setFieldError(id, msg));
      const firstEl = document.getElementById(errors[0].id);
      if (firstEl) {
        firstEl.focus({ preventScroll: false });
        firstEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      showBannerError('Please fix the highlighted fields', errors[0].msg);
      return null;
    }

    return {
      person_age,
      person_income,
      person_home_ownership,
      person_emp_length,
      loan_intent,
      loan_grade,
      loan_amnt,
      loan_int_rate,
      loan_percent_income,
      cb_person_default_on_file,
      cb_person_cred_hist_length
    };
  }

  function setFieldError(fieldId, message) {
    const group = document.querySelector(`.field-group[data-field="${fieldId}"]`);
    const errEl = document.getElementById(`err-${fieldId}`);
    if (group) group.classList.add('has-error');
    if (errEl) errEl.textContent = message;
  }

  function clearFieldError(fieldId) {
    const group = document.querySelector(`.field-group[data-field="${fieldId}"]`);
    const errEl = document.getElementById(`err-${fieldId}`);
    if (group) group.classList.remove('has-error');
    if (errEl) errEl.textContent = '';
  }

  function clearAllFieldErrors() {
    document.querySelectorAll('.field-group.has-error').forEach((g) => g.classList.remove('has-error'));
    document.querySelectorAll('.field-error').forEach((el) => {
      el.textContent = '';
    });
  }

  function showBannerError(title, message) {
    errorTitle.textContent = title;
    errorMessage.textContent = message;
    errorBanner.classList.remove('hidden');
  }

  function hideBannerError() {
    errorBanner.classList.add('hidden');
  }

  // =========================================================================
  // Form Submission & FastAPI /predict Integration
  // =========================================================================

  async function handleFormSubmit(event) {
    event.preventDefault();
    if (isSubmitting) return;

    const payload = validateAndBuildPayload();
    if (!payload) return;

    setLoadingState(true);

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);

    try {
      const response = await fetch(API_PREDICT_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json'
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        const errPayload = await response.json().catch(() => null);
        throw buildHttpError(response.status, errPayload);
      }

      const data = await response.json();
      if (typeof data.default_probability !== 'number' || typeof data.threshold !== 'number') {
        throw new Error('Unexpected response format received from the prediction server.');
      }

      renderPredictionResult(data, payload);
      addToHistory(payload, data);

      // Update header badge to online if it succeeded
      apiStatusEl.classList.remove('is-offline');
      apiStatusEl.classList.add('is-online');
      apiStatusEl.querySelector('.status-text').textContent = 'Model API Online';

      // Smoothly bring results into view on mobile/tablet stacked layouts
      if (window.innerWidth <= 1060) {
        resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    } catch (err) {
      clearTimeout(timeoutId);
      handlePredictionError(err);
    } finally {
      setLoadingState(false);
    }
  }

  function buildHttpError(status, errPayload) {
    if (status === 422 && errPayload && Array.isArray(errPayload.detail)) {
      const firstIssue = errPayload.detail[0];
      const fieldName = Array.isArray(firstIssue?.loc) ? firstIssue.loc[firstIssue.loc.length - 1] : null;
      const msg = firstIssue?.msg || 'Validation error from backend.';
      if (fieldName && document.getElementById(fieldName)) {
        setFieldError(fieldName, msg);
      }
      return new Error(`Input validation error${fieldName ? ` (${fieldName})` : ''}: ${msg}`);
    }

    if (status >= 500) {
      return new Error(`The prediction server encountered an internal error (HTTP ${status}). Please try again.`);
    }

    return new Error(`Request failed with status HTTP ${status}.`);
  }

  function handlePredictionError(err) {
    let message = 'Unable to connect to the prediction service. Make sure the FastAPI server is running.';
    if (err?.name === 'AbortError') {
      message = 'The request timed out while waiting for the prediction server. Please try again.';
    } else if (err?.message && !err.message.includes('Failed to fetch')) {
      message = err.message;
    }

    showBannerError('Prediction Failed', message);

    // Restore idle or previous result card view cleanly
    resultLoading.classList.add('hidden');
    if (resultActive.dataset.hasResult === 'true') {
      resultActive.classList.remove('hidden');
    } else {
      resultEmpty.classList.remove('hidden');
    }
  }

  function setLoadingState(loading) {
    isSubmitting = loading;
    submitBtn.disabled = loading;
    submitBtn.classList.toggle('is-loading', loading);
    submitBtn.querySelector('.btn-label').textContent = loading ? 'Analyzing Risk…' : 'Run Risk Assessment';

    if (loading) {
      resultEmpty.classList.add('hidden');
      resultActive.classList.add('hidden');
      resultLoading.classList.remove('hidden');
    } else {
      resultLoading.classList.add('hidden');
    }
  }

  function handleResetForm() {
    clearAllFieldErrors();
    hideBannerError();

    ['person_age', 'person_income', 'person_emp_length', 'cb_person_cred_hist_length', 'loan_amnt', 'loan_int_rate', 'loan_percent_income'].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.value = '';
    });

    setSelectAndGroupValue('person_home_ownership', 'RENT');
    setSelectAndGroupValue('cb_person_default_on_file', 'N');
    setSelectAndGroupValue('loan_grade', 'B');
    document.getElementById('loan_intent').value = 'PERSONAL';

    document.querySelectorAll('.btn-preset.is-selected').forEach((b) => b.classList.remove('is-selected'));

    setAutoSync(true);
    updateRatioBadge();

    resultCard.classList.remove('state-low', 'state-moderate', 'state-high');
    resultActive.classList.add('hidden');
    resultActive.dataset.hasResult = 'false';
    resultEmpty.classList.remove('hidden');
  }

  // =========================================================================
  // Dynamic Results Visualization
  // =========================================================================

  function renderPredictionResult(apiData, payload) {
    const prob = clamp(Number(apiData.default_probability), 0, 1);
    const threshold = clamp(Number(apiData.threshold), 0, 1);
    const risk = resolveRiskLevel(prob, threshold, apiData);

    const wasHidden = resultActive.classList.contains('hidden');

    // Switch visible state
    resultEmpty.classList.add('hidden');
    resultLoading.classList.add('hidden');
    resultActive.classList.remove('hidden');
    resultActive.dataset.hasResult = 'true';

    // Card, Glow & Status Pill
    resultCard.classList.remove('state-low', 'state-moderate', 'state-high');
    resultCard.classList.add(`state-${risk.key}`);

    riskCategoryPill.className = `risk-pill is-${risk.key}`;
    riskCategoryText.textContent = risk.label;
    gaugeGlow.className = `gauge-glow is-${risk.key}`;

    // Ensure first reveal animates cleanly from 0%
    if (wasHidden) {
      gaugeProgress.style.strokeDashoffset = `${gaugeArcLength}`;
      void gaugeProgress.getBoundingClientRect();
    }

    // Semi-Circular SVG Gauge Update
    const targetOffset = gaugeArcLength * (1 - prob);
    requestAnimationFrame(() => {
      gaugeProgress.style.strokeDashoffset = `${targetOffset}`;
    });

    // Animate Probability Hero Highlight
    animateProbabilityText(prob);

    // 3 Clean Summary Cards
    metricRiskLevel.textContent = risk.label;
    metricRiskLevel.className = `metric-value is-${risk.key}`;
    metricLti.textContent = `${(payload.loan_percent_income * 100).toFixed(1).replace(/\.0$/, '')}%`;
    metricInterestRate.textContent = `${payload.loan_int_rate.toFixed(2)}%`;
  }

  function resolveRiskLevel(prob, threshold, apiData) {
    const apiIsHigh =
      Number(apiData.default_prediction) === 1 ||
      String(apiData.Result || '').toLowerCase().includes('high');

    if (apiIsHigh || prob >= threshold) {
      return { key: 'high', label: 'High Risk' };
    }

    const moderateFloor = Math.min(threshold * 0.45, 0.2);
    if (prob >= moderateFloor) {
      return { key: 'moderate', label: 'Moderate Risk' };
    }

    return { key: 'low', label: 'Low Risk' };
  }

  function animateProbabilityText(targetProb) {
    if (activeCountUpRaf) {
      cancelAnimationFrame(activeCountUpRaf);
    }

    const duration = 620;
    const start = performance.now();
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      probDisplay.textContent = formatSmartProbability(targetProb);
      return;
    }

    const tick = (now) => {
      const elapsed = now - start;
      const t = Math.min(1, elapsed / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      const current = targetProb * eased;
      probDisplay.textContent = formatSmartProbability(current);

      if (t < 1) {
        activeCountUpRaf = requestAnimationFrame(tick);
      } else {
        probDisplay.textContent = formatSmartProbability(targetProb);
        activeCountUpRaf = null;
      }
    };

    activeCountUpRaf = requestAnimationFrame(tick);
  }

  // =========================================================================
  // Session History Management
  // =========================================================================

  function loadHistory() {
    try {
      const raw = sessionStorage.getItem(HISTORY_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      sessionStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(historyItems));
    } catch {
      // Ignore storage quota issues safely
    }
  }

  function addToHistory(payload, apiData) {
    const entry = {
      id: Date.now(),
      payload,
      result: apiData
    };

    historyItems = [entry, ...historyItems].slice(0, MAX_HISTORY_ITEMS);
    saveHistory();
    renderHistory();
  }

  function clearHistory() {
    historyItems = [];
    saveHistory();
    renderHistory();
  }

  function renderHistory() {
    if (historyItems.length === 0) {
      historyEmpty.classList.remove('hidden');
      historyList.classList.add('hidden');
      clearHistoryBtn.classList.add('hidden');
      historyList.innerHTML = '';
      return;
    }

    historyEmpty.classList.add('hidden');
    historyList.classList.remove('hidden');
    clearHistoryBtn.classList.remove('hidden');
    historyList.innerHTML = '';

    historyItems.forEach((item) => {
      const { payload, result } = item;
      const prob = clamp(Number(result.default_probability), 0, 1);
      const threshold = clamp(Number(result.threshold), 0, 1);
      const risk = resolveRiskLevel(prob, threshold, result);

      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'history-item';

      const meta = document.createElement('div');
      meta.className = 'history-meta';

      const title = document.createElement('span');
      title.className = 'history-title';
      title.textContent = `${formatCurrency(payload.loan_amnt)} • ${INTENT_LABELS[payload.loan_intent] || payload.loan_intent}`;

      const sub = document.createElement('span');
      sub.className = 'history-sub';
      sub.textContent = `Income ${formatCurrency(payload.person_income)} • ${payload.loan_int_rate.toFixed(2)}% APR`;

      meta.appendChild(title);
      meta.appendChild(sub);

      const score = document.createElement('div');
      score.className = 'history-score';

      const probSpan = document.createElement('span');
      probSpan.className = 'history-prob';
      probSpan.textContent = formatSmartProbability(prob);

      const tag = document.createElement('span');
      tag.className = `history-tag is-${risk.key}`;
      tag.textContent = risk.label;

      score.appendChild(probSpan);
      score.appendChild(tag);

      btn.appendChild(meta);
      btn.appendChild(score);

      btn.addEventListener('click', () => {
        applyValuesToForm(payload);
        renderPredictionResult(result, payload);
        if (window.innerWidth <= 1060) {
          resultCard.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });

      li.appendChild(btn);
      historyList.appendChild(li);
    });
  }

  // =========================================================================
  // Formatting Utilities
  // =========================================================================

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function formatSmartProbability(prob) {
    const pct = prob * 100;
    if (pct > 0 && pct < 0.1) {
      return `${pct.toFixed(2)}%`;
    }
    return `${pct.toFixed(1)}%`;
  }

  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0
    }).format(amount);
  }

  // Start app
  document.addEventListener('DOMContentLoaded', init);
})();
