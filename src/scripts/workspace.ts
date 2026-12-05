const workspace = document.querySelector<HTMLElement>("[data-workspace]")!;
const tabs = Array.from(workspace.querySelectorAll<HTMLButtonElement>('[role="tab"]'));

function selectTab(selectedTab: HTMLButtonElement) {
  for (const tab of tabs) {
    const selected = tab === selectedTab;
    const panel = document.getElementById(tab.getAttribute("aria-controls")!);
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    if (panel) panel.hidden = !selected;
  }
}

tabs.forEach((tab, index) => {
  tab.addEventListener("click", () => selectTab(tab));
  tab.addEventListener("keydown", (event) => {
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index + tabs.length - 1) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const target = targets[event.key];
    if (target === undefined) return;
    event.preventDefault();
    selectTab(tabs[target]);
    tabs[target].focus();
  });
});

function getResult(panelId: string) {
  const panel = document.getElementById(panelId)!;
  const result = panel.querySelector<HTMLElement>("[data-result]")!;
  const status = panel.querySelector<HTMLElement>("[data-status]")!;
  const empty = result.firstElementChild!.cloneNode(true);
  const initialStatus = status.textContent;

  return {
    show(templateId: string, label: string, prepare?: (fragment: DocumentFragment) => void) {
      const template = document.getElementById(templateId) as HTMLTemplateElement;
      const fragment = template.content.cloneNode(true) as DocumentFragment;
      prepare?.(fragment);
      status.textContent = label;
      result.replaceChildren(fragment);
    },
    reset() {
      if (status.textContent === initialStatus) return;
      status.textContent = initialStatus;
      result.replaceChildren(empty.cloneNode(true));
    },
    element: result,
  };
}

function setFieldError(input: HTMLInputElement, message: string) {
  const error = input.closest(".field")!.querySelector<HTMLElement>(".field-error")!;
  error.textContent = message;
  error.hidden = !message;

  if (message) {
    input.setAttribute("aria-invalid", "true");
    input.focus();
  } else {
    input.removeAttribute("aria-invalid");
  }
}

async function postJson(url: string, payload: Record<string, string>, signal: AbortSignal): Promise<unknown> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    credentials: "omit",
    redirect: "error",
    signal,
  });
  if (!response.ok) throw new Error("API request failed");
  return response.json();
}

function normalizeId(value: string) {
  return value
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[۰-۹]/g, (digit) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(digit)))
    .replace(/[\s-]/g, "");
}

const validationForm = document.querySelector<HTMLFormElement>("#validate-form")!;
const civilId = document.querySelector<HTMLInputElement>("#civil-id")!;
const counter = document.getElementById("id-count")!;
const validationResult = getResult("validate-panel");
const checkButton = validationForm.querySelector<HTMLButtonElement>('[type="submit"]')!;
const validationUrl = import.meta.env.PUBLIC_VALIDATION_API_URL
  || "https://kwcivilid-woad.vercel.app/api/v1/validate/";

const sample = { stem: "30506041234", weightedSum: 159, expectedDigit: 6, mismatchDigit: 7 };
const birthDateNotes = {
  unsupported_century: "The first digit must be 2 for 1900–1999 or 3 for 2000–2099.",
  invalid_calendar_date: "The year, month, and day in digits 2–7 must form a valid calendar date.",
  future_date: "The encoded birth date is after today in Kuwait.",
};
const storageNotes = {
  recorded: "Saved on the server.",
  skipped: "Double-check the number and try again.",
  disabled: "Server-side storage is currently unavailable.",
  unconfirmed: "The validator could not confirm that the record was saved.",
};
let pendingCheck: AbortController | undefined;
let activeExample: string | undefined;

interface ValidationResult {
  valid: boolean;
  birth_date_error: keyof typeof birthDateNotes | null;
  weighted_sum: number;
  expected_check_digit: number | null;
  entered_check_digit: number;
  statistics: keyof typeof storageNotes;
}

function isValidationResult(value: unknown): value is ValidationResult {
  if (!value || typeof value !== "object") return false;
  const result = value as Record<string, unknown>;
  return typeof result.valid === "boolean"
    && (result.birth_date_error === null || (typeof result.birth_date_error === "string"
      && Object.hasOwn(birthDateNotes, result.birth_date_error)))
    && Number.isInteger(result.weighted_sum)
    && (result.expected_check_digit === null || Number.isInteger(result.expected_check_digit))
    && Number.isInteger(result.entered_check_digit)
    && typeof result.statistics === "string"
    && Object.hasOwn(storageNotes, result.statistics);
}

function cancelPendingCheck() {
  pendingCheck?.abort();
  pendingCheck = undefined;
  checkButton.disabled = false;
}

function updateCount() {
  const count = (normalizeId(civilId.value).match(/[0-9]/g) ?? []).length;
  counter.textContent = `${count} / 12`;
}

function showValidationResult(result: ValidationResult, example = false) {
  const passed = result.valid;
  const label = example ? "Worked example" : "Check complete";
  let title = passed ? "Checks passed" : "Checksum mismatch";
  let note = storageNotes[result.statistics];

  if (result.birth_date_error) {
    title = "Invalid birth date";
    note = birthDateNotes[result.birth_date_error];
  } else if (example) {
    title = passed ? "Checksum matches" : title;
    note = "Worked example using the June 4, 2005 birth-date prefix.";
  } else if (result.expected_check_digit === null) {
    note = "The calculated value cannot fit in one digit.";
  }

  validationResult.show("checksum-result", label, (content) => {
    content.querySelector<HTMLElement>("[data-match-icon]")!.hidden = !passed;
    content.querySelector<HTMLElement>("[data-mismatch-icon]")!.hidden = passed;
    content.querySelector("[data-checksum-title]")!.textContent = title;
    content.querySelector("[data-checksum-note]")!.textContent = note;
    content.querySelector("[data-weighted-sum]")!.textContent = String(result.weighted_sum);
    content.querySelector("[data-expected-digit]")!.textContent = String(result.expected_check_digit ?? "—");
    content.querySelector("[data-entered-digit]")!.textContent = String(result.entered_check_digit);

    if (example) {
      const toggle = content.querySelector<HTMLButtonElement>("[data-toggle-example]")!;
      toggle.hidden = false;
      toggle.textContent = passed ? "Try a mismatch" : "Try a match";
      toggle.addEventListener("click", () => {
        showIdExample(!passed);
        validationResult.element.querySelector<HTMLButtonElement>("[data-toggle-example]")!.focus();
      });
    }
  });
}

function showIdExample(matching: boolean) {
  cancelPendingCheck();
  const enteredDigit = matching ? sample.expectedDigit : sample.mismatchDigit;
  activeExample = `${sample.stem}${enteredDigit}`;
  civilId.value = activeExample;
  updateCount();
  setFieldError(civilId, "");
  showValidationResult({
    valid: matching,
    birth_date_error: null,
    weighted_sum: sample.weightedSum,
    expected_check_digit: sample.expectedDigit,
    entered_check_digit: enteredDigit,
    statistics: "skipped",
  }, true);
}

civilId.addEventListener("input", () => {
  cancelPendingCheck();
  activeExample = undefined;
  updateCount();
  setFieldError(civilId, "");
  validationResult.reset();
});

validationForm.querySelector<HTMLButtonElement>("[data-id-example]")!.addEventListener("click", () => {
  showIdExample(true);
});

validationForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pendingCheck) return;

  const number = normalizeId(civilId.value);

  if (!/^\d{12}$/.test(number)) {
    setFieldError(civilId, "Enter exactly 12 digits.");
    return;
  }

  if (number === activeExample) return;

  if (!import.meta.env.DEV && location.protocol !== "https:") {
    validationResult.show("live-unavailable", "HTTPS required", (content) => {
      content.querySelector("[data-unavailable-note]")!.textContent = "Open the HTTPS version of this site to send a Civil ID.";
    });
    return;
  }

  setFieldError(civilId, "");
  const check = new AbortController();
  pendingCheck = check;
  checkButton.disabled = true;
  validationResult.show("live-checking", "Checking");
  const timeout = window.setTimeout(() => check.abort(), 15_000);

  try {
    const result = await postJson(validationUrl, { civil_id: number }, check.signal);
    if (!isValidationResult(result)) throw new Error("Unexpected validation response");
    if (pendingCheck === check) showValidationResult(result);
  } catch {
    if (pendingCheck === check) validationResult.show("live-unavailable", "Try again");
  } finally {
    window.clearTimeout(timeout);
    if (pendingCheck === check) {
      pendingCheck = undefined;
      checkButton.disabled = false;
    }
  }
});

const reverseForm = document.querySelector<HTMLFormElement>("#reverse-form")!;
const birthDate = document.querySelector<HTMLInputElement>("#birth-date")!;
const reverseResult = getResult("reverse-panel");
const findButton = reverseForm.querySelector<HTMLButtonElement>('[type="submit"]')!;
const reverseUrl = import.meta.env.PUBLIC_REVERSE_API_URL
  || "https://kwcivilid-woad.vercel.app/api/v1/reverse/";
const kuwaitDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kuwait",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const candidatePageSize = 12;
const formatCount = new Intl.NumberFormat("en");
let pendingLookup: AbortController | undefined;

interface CandidateResult {
  prefix: string;
  candidates: string[];
}

function isCandidateResult(value: unknown): value is CandidateResult {
  if (!value || typeof value !== "object") return false;
  const { prefix, candidates } = value as Record<string, unknown>;
  return typeof prefix === "string"
    && /^[23]\d{6}$/.test(prefix)
    && Array.isArray(candidates)
    && candidates.length > 0
    && candidates.length <= 10_000
    && candidates.every((id) => typeof id === "string" && /^\d{12}$/.test(id) && id.startsWith(prefix));
}

function downloadCandidates(candidates: string[], date: string) {
  const file = new Blob([`${candidates.join("\n")}\n`], { type: "text/plain" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `civil-id-candidates-${date}.txt`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function showCandidates({ prefix, candidates }: CandidateResult, date: string) {
  reverseResult.show("reverse-results", `${formatCount.format(candidates.length)} candidates`, (content) => {
    content.querySelector("[data-birth-prefix]")!.textContent = prefix;
    const search = content.querySelector<HTMLInputElement>("#candidate-search")!;
    const list = content.querySelector<HTMLElement>("[data-candidate-list]")!;
    const range = content.querySelector("[data-page-range]")!;
    const previous = content.querySelector<HTMLButtonElement>("[data-previous-page]")!;
    const next = content.querySelector<HTMLButtonElement>("[data-next-page]")!;
    let matches = candidates;
    let start = 0;

    function renderPage() {
      const end = Math.min(start + candidatePageSize, matches.length);
      const total = formatCount.format(matches.length);
      list.replaceChildren(...matches.slice(start, end).map((id) => {
        const item = document.createElement("li");
        const code = document.createElement("code");
        code.textContent = id;
        item.append(code);
        return item;
      }));
      list.hidden = matches.length === 0;
      range.textContent = matches.length === 0
        ? "No matching candidates"
        : `${formatCount.format(start + 1)}–${formatCount.format(end)} of ${total}`;
      previous.setAttribute("aria-disabled", String(start === 0));
      next.setAttribute("aria-disabled", String(end === matches.length));
    }

    search.addEventListener("input", () => {
      const query = normalizeId(search.value);
      matches = query ? candidates.filter((id) => id.includes(query)) : candidates;
      start = 0;
      renderPage();
    });
    previous.addEventListener("click", () => {
      if (start === 0) return;
      start -= candidatePageSize;
      renderPage();
    });
    next.addEventListener("click", () => {
      if (start + candidatePageSize >= matches.length) return;
      start += candidatePageSize;
      renderPage();
    });
    content.querySelector("[data-download-candidates]")!.addEventListener("click", () => {
      downloadCandidates(candidates, date);
    });
    renderPage();
  });
}

function setLatestBirthDate() {
  const today = kuwaitDateFormat.format();
  birthDate.max = today < "2099-12-31" ? today : "2099-12-31";
}
setLatestBirthDate();

function resetLookup() {
  pendingLookup?.abort();
  pendingLookup = undefined;
  findButton.disabled = false;
  setFieldError(birthDate, "");
  reverseResult.reset();
}

birthDate.addEventListener("input", resetLookup);

reverseForm.querySelector<HTMLButtonElement>("[data-date-example]")!.addEventListener("click", () => {
  birthDate.value = "2005-06-04";
  resetLookup();
});

reverseForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pendingLookup) return;
  setLatestBirthDate();

  if (!birthDate.value || birthDate.validity.badInput) {
    setFieldError(birthDate, "Enter a complete date of birth.");
    return;
  }

  if (birthDate.validity.rangeUnderflow) {
    setFieldError(birthDate, "Choose a date on or after January 1, 1900.");
    return;
  }

  if (birthDate.validity.rangeOverflow) {
    setFieldError(birthDate, birthDate.max === "2099-12-31"
      ? "Choose a date on or before December 31, 2099."
      : "Choose a date on or before today in Kuwait.");
    return;
  }

  if (!import.meta.env.DEV && location.protocol !== "https:") {
    reverseResult.show("reverse-unavailable", "HTTPS required", (content) => {
      content.querySelector("[data-unavailable-note]")!.textContent = "Open the HTTPS version of this site to send a birth date.";
    });
    return;
  }

  setFieldError(birthDate, "");
  const date = birthDate.value;
  const lookup = new AbortController();
  pendingLookup = lookup;
  findButton.disabled = true;
  reverseResult.show("reverse-loading", "Searching");
  const timeout = window.setTimeout(() => lookup.abort(), 15_000);

  try {
    const result = await postJson(reverseUrl, { birth_date: date }, lookup.signal);
    if (!isCandidateResult(result)) throw new Error("Unexpected reverse lookup response");
    if (pendingLookup === lookup) showCandidates(result, date);
  } catch {
    if (pendingLookup === lookup) reverseResult.show("reverse-unavailable", "Try again");
  } finally {
    window.clearTimeout(timeout);
    if (pendingLookup === lookup) {
      pendingLookup = undefined;
      findButton.disabled = false;
    }
  }
});

for (const fieldset of workspace.querySelectorAll("fieldset")) {
  fieldset.disabled = false;
}

updateCount();
