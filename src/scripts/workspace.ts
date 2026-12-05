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

// These fixtures begin with an impossible date and exercise only the result UI.
const sample = { matching: "000000000027", mismatching: "000000000028" };

function updateCount() {
  const count = (normalizeId(civilId.value).match(/[0-9]/g) ?? []).length;
  counter.textContent = `${count} / 12`;
}

function showIdExample(matching: boolean) {
  civilId.value = matching ? sample.matching : sample.mismatching;
  updateCount();
  setFieldError(civilId, "");
  validationResult.show("checksum-example", "Worked example", (content) => {
    content.querySelector<HTMLElement>("[data-match-icon]")!.hidden = !matching;
    content.querySelector<HTMLElement>("[data-mismatch-icon]")!.hidden = matching;
    content.querySelector("[data-example-title]")!.textContent = matching ? "Checksum matches" : "Checksum mismatch";
    content.querySelector("[data-example-digit]")!.textContent = civilId.value.at(-1)!;
    const toggle = content.querySelector<HTMLButtonElement>("[data-toggle-example]")!;
    toggle.textContent = matching ? "Try a mismatch" : "Try a match";
    toggle.addEventListener("click", () => {
      showIdExample(!matching);
      validationResult.element.querySelector<HTMLButtonElement>("[data-toggle-example]")!.focus();
    });
  });
}

civilId.addEventListener("input", () => {
  updateCount();
  setFieldError(civilId, "");
  validationResult.reset();
});

validationForm.querySelector<HTMLButtonElement>("[data-id-example]")!.addEventListener("click", () => {
  showIdExample(true);
});

validationForm.addEventListener("submit", (event) => {
  event.preventDefault();
  const number = normalizeId(civilId.value);

  if (!/^\d{12}$/.test(number)) {
    setFieldError(civilId, "Enter exactly 12 digits.");
    return;
  }

  if (number === sample.matching || number === sample.mismatching) {
    showIdExample(number === sample.matching);
    return;
  }

  validationResult.show("live-unavailable", "Preview only");
});

const reverseForm = document.querySelector<HTMLFormElement>("#reverse-form")!;
const birthDate = document.querySelector<HTMLInputElement>("#birth-date")!;
const reverseResult = getResult("reverse-panel");
const kuwaitDateFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Asia/Kuwait",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function setLatestBirthDate() {
  birthDate.max = kuwaitDateFormat.format();
}
setLatestBirthDate();

birthDate.addEventListener("input", () => {
  setFieldError(birthDate, "");
  reverseResult.reset();
});

reverseForm.querySelector<HTMLButtonElement>("[data-date-example]")!.addEventListener("click", () => {
  birthDate.value = "2000-01-01";
  setFieldError(birthDate, "");
  reverseResult.show("candidates-example", "Preview only");
});

reverseForm.addEventListener("submit", (event) => {
  event.preventDefault();
  setLatestBirthDate();

  if (!birthDate.value || birthDate.validity.badInput) {
    setFieldError(birthDate, "Enter a complete date of birth.");
    return;
  }

  if (birthDate.validity.rangeOverflow) {
    setFieldError(birthDate, "Choose a date on or before today.");
    return;
  }

  reverseResult.show("candidates-example", "Preview only");
});

for (const fieldset of workspace.querySelectorAll("fieldset")) {
  fieldset.disabled = false;
}

updateCount();
