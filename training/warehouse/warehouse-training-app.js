(function () {
  const training = window.warehouseTraining || {};
  const modules = Array.isArray(training.modules) ? training.modules : [];
  const resources = training.resources || {};
  const config = training.config || { passingScore: 80, storageKey: "warehouse-training" };

  const state = {
    activeIndex: 0,
    completed: new Set(loadProgress()),
    resourceTab: "checklists"
  };

  const nav = document.getElementById("module-nav");
  const navProgress = document.getElementById("nav-progress");
  const progressPercent = document.getElementById("progress-percent");
  const progressCopy = document.getElementById("progress-copy");
  const resetButton = document.getElementById("reset-progress");
  const lessonStage = document.getElementById("lesson-stage");
  const lessonMeta = document.getElementById("lesson-meta");
  const lessonTitle = document.getElementById("lesson-title");
  const lessonLead = document.getElementById("lesson-lead");
  const focusMap = document.getElementById("focus-map");
  const lessonSections = document.getElementById("lesson-sections");
  const practiceList = document.getElementById("practice-list");
  const riskCopy = document.getElementById("risk-copy");
  const passBadge = document.getElementById("pass-badge");
  const quizForm = document.getElementById("quiz-form");
  const quizResult = document.getElementById("quiz-result");
  const resourceTabs = document.getElementById("resource-tabs");
  const resourceContent = document.getElementById("resource-content");
  const finalCriteria = document.getElementById("final-criteria");

  function loadProgress() {
    try {
      const raw = localStorage.getItem(config.storageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_error) {
      return [];
    }
  }

  function saveProgress() {
    localStorage.setItem(config.storageKey, JSON.stringify([...state.completed]));
  }

  function resetProgress() {
    state.completed.clear();
    saveProgress();
    render();
    quizResult.className = "quiz-result";
    quizResult.textContent = "Прогресс сброшен. Можно пройти курс заново.";
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function sameAnswers(actual, expected) {
    if (actual.length !== expected.length) return false;
    return actual.every((value, index) => value === expected[index]);
  }

  function renderNavigation() {
    if (!nav) return;
    nav.innerHTML = modules.map((module, index) => {
      const complete = state.completed.has(module.id);
      const current = index === state.activeIndex;
      return `
        <button class="day-button${complete ? " is-complete" : ""}" type="button" data-index="${index}" aria-current="${current}">
          <span class="day-button__number">${complete ? "✓" : index + 1}</span>
          <span class="day-button__copy">
            <span>${escapeHtml(module.dayRange)}</span>
            <strong>${escapeHtml(module.title)}</strong>
          </span>
          <span class="day-button__state">${complete ? "зачёт" : "тест"}</span>
        </button>
      `;
    }).join("");

    nav.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", () => {
        state.activeIndex = Number(button.dataset.index);
        render();
        lessonStage.focus({ preventScroll: true });
      });
    });
  }

  function renderProgress() {
    const complete = state.completed.size;
    const total = modules.length;
    const percent = total ? Math.round((complete / total) * 100) : 0;
    navProgress.textContent = `${complete} из ${total}`;
    progressPercent.textContent = `${percent}%`;
    progressCopy.textContent = percent === 100
      ? "Курс закрыт. Проверь итоговые критерии с руководителем."
      : "Зачёт по каждому дню ставится после мини-теста.";
    document.documentElement.style.setProperty("--progress-angle", `${(percent / 100) * 360}deg`);
  }

  function renderLesson() {
    const module = modules[state.activeIndex];
    if (!module) {
      lessonSections.innerHTML = '<p role="status">Пока нет данных для урока.</p>';
      return;
    }

    lessonMeta.textContent = `${module.eyebrow} · ${module.dayRange} · ${module.time}`;
    lessonTitle.textContent = module.title;
    lessonLead.textContent = module.lead;

    focusMap.innerHTML = (module.focus || []).map((item) => `
      <article class="focus-tile">
        <span>${escapeHtml(item.label)}</span>
        <h3>${escapeHtml(item.title)}</h3>
        <p>${escapeHtml(item.text)}</p>
      </article>
    `).join("");

    lessonSections.innerHTML = (module.sections || []).map((section) => `
      <article class="content-block">
        <h3>${escapeHtml(section.title)}</h3>
        ${section.text ? `<p>${escapeHtml(section.text)}</p>` : ""}
        ${section.bullets ? `<ul>${section.bullets.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
      </article>
    `).join("");

    practiceList.innerHTML = (module.practice || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
    riskCopy.textContent = module.risk || "Если ситуация непонятна, остановись и уточни.";
  }

  function renderQuiz() {
    const module = modules[state.activeIndex];
    const questions = module?.quiz || [];
    passBadge.textContent = `${config.passingScore}%`;
    quizResult.className = "quiz-result";
    quizResult.textContent = "";

    if (!questions.length) {
      quizForm.innerHTML = '<p role="status">Пока нет данных для теста.</p>';
      return;
    }

    quizForm.innerHTML = `
      ${questions.map((question, qIndex) => {
        const inputType = question.type === "multiple" ? "checkbox" : "radio";
        return `
          <fieldset class="quiz-question">
            <legend>${qIndex + 1}. ${escapeHtml(question.text)}</legend>
            <div class="answer-grid">
              ${question.options.map((option, optionIndex) => {
                const id = `${question.id}-${optionIndex}`;
                return `
                  <label class="answer-option" for="${escapeHtml(id)}">
                    <input id="${escapeHtml(id)}" type="${inputType}" name="${escapeHtml(question.id)}" value="${optionIndex}">
                    <span>${escapeHtml(option)}</span>
                  </label>
                `;
              }).join("")}
            </div>
          </fieldset>
        `;
      }).join("")}
      <button class="primary-button" type="submit">Проверить ответы</button>
    `;
  }

  function checkQuiz(event) {
    event.preventDefault();
    const module = modules[state.activeIndex];
    const questions = module?.quiz || [];
    if (!questions.length) return;

    let correctCount = 0;
    for (const question of questions) {
      const checked = [...quizForm.querySelectorAll(`input[name="${CSS.escape(question.id)}"]:checked`)]
        .map((input) => Number(input.value))
        .sort((a, b) => a - b);
      if (sameAnswers(checked, [...question.correct].sort((a, b) => a - b))) {
        correctCount += 1;
      }
    }

    const score = Math.round((correctCount / questions.length) * 100);
    if (score >= config.passingScore) {
      state.completed.add(module.id);
      saveProgress();
      quizResult.className = "quiz-result is-success";
      quizResult.textContent = `Зачёт: ${score}%. День отмечен как пройден.`;
      renderNavigation();
      renderProgress();
    } else {
      quizResult.className = "quiz-result is-error";
      quizResult.textContent = `Пока ${score}%. Нужно ${config.passingScore}%. Пересмотри блок и попробуй ещё раз.`;
    }
  }

  function getResourceTabs() {
    return [
      { id: "checklists", label: "Чек-листы" },
      { id: "scripts", label: "Скрипты" },
      { id: "criticalErrors", label: "Ошибки" },
      { id: "nlmAssets", label: "NLM" }
    ];
  }

  function renderResources() {
    const tabs = getResourceTabs();
    resourceTabs.innerHTML = tabs.map((tab) => `
      <button class="tab-button" type="button" role="tab" aria-selected="${state.resourceTab === tab.id}" data-tab="${tab.id}">
        ${escapeHtml(tab.label)}
      </button>
    `).join("");

    resourceTabs.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", () => {
        state.resourceTab = button.dataset.tab;
        renderResources();
      });
    });

    const active = resources[state.resourceTab];
    if (!Array.isArray(active) || !active.length) {
      resourceContent.innerHTML = '<p class="empty-state" role="status">Пока нет данных.</p>';
      return;
    }

    if (state.resourceTab === "criticalErrors") {
      resourceContent.innerHTML = `
        <ol class="compact-list danger-list">
          ${active.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}
        </ol>
      `;
      return;
    }

    if (state.resourceTab === "nlmAssets") {
      resourceContent.innerHTML = `
        <div class="asset-list">
          ${active.map((item) => `
            <article class="asset-item">
              <h3>${escapeHtml(item.title)}</h3>
              <p>${escapeHtml(item.description)}</p>
              ${item.type === "image" ? `<img src="${escapeHtml(item.href)}" alt="${escapeHtml(item.title)}">` : ""}
              ${item.type === "audio" ? `<audio controls preload="metadata" src="${escapeHtml(item.href)}"></audio>` : ""}
              ${item.type === "document" ? `<a class="ghost-button asset-link" href="${escapeHtml(item.href)}" target="_blank" rel="noreferrer">Открыть PDF</a>` : ""}
            </article>
          `).join("")}
        </div>
      `;
      return;
    }

    resourceContent.innerHTML = `
      <div class="resource-list">
        ${active.map((item) => `
          <article class="resource-item">
            <h3>${escapeHtml(item.title)}</h3>
            <ul>
              ${(item.steps || item.lines || []).map((line) => `<li>${escapeHtml(line)}</li>`).join("")}
            </ul>
          </article>
        `).join("")}
      </div>
    `;
  }

  function renderFinalCriteria() {
    const items = resources.finalCriteria || [];
    finalCriteria.innerHTML = items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  }

  function render() {
    renderNavigation();
    renderProgress();
    renderLesson();
    renderQuiz();
    renderResources();
    renderFinalCriteria();
  }

  if (quizForm) quizForm.addEventListener("submit", checkQuiz);
  if (resetButton) resetButton.addEventListener("click", resetProgress);

  render();
})();
