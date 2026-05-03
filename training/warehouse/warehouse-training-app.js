(function () {
  const training = window.warehouseTraining || {};
  const modules = Array.isArray(training.modules) ? training.modules : [];
  const resourcesById = training.resourcesById || {};
  const config = training.config || { passingScore: 80, storageKey: "warehouse-onboarding", unlockMode: "sequential" };

  const state = {
    completed: new Set(loadProgress()),
    activeIndex: 0
  };

  const elements = {
    navProgress: document.getElementById("nav-progress"),
    openStep: document.getElementById("open-step"),
    timelineNav: document.getElementById("timeline-nav"),
    programStage: document.getElementById("program-stage"),
    dayMeta: document.getElementById("day-meta"),
    dayTitle: document.getElementById("day-title"),
    dayGoal: document.getElementById("day-goal"),
    progressPercent: document.getElementById("progress-percent"),
    progressCopy: document.getElementById("progress-copy"),
    summaryBrief: document.getElementById("summary-brief"),
    summaryShadowing: document.getElementById("summary-shadowing"),
    summaryPractice: document.getElementById("summary-practice"),
    summaryProof: document.getElementById("summary-proof"),
    mentorCopy: document.getElementById("mentor-copy"),
    dayGate: document.getElementById("day-gate"),
    dayAgenda: document.getElementById("day-agenda"),
    shadowingList: document.getElementById("shadowing-list"),
    practiceList: document.getElementById("practice-list"),
    dailyArtifacts: document.getElementById("daily-artifacts"),
    managerCheckin: document.getElementById("manager-checkin"),
    quizForm: document.getElementById("quiz-form"),
    quizResult: document.getElementById("quiz-result"),
    passBadge: document.getElementById("pass-badge"),
    previousDay: document.getElementById("previous-day"),
    nextDay: document.getElementById("next-day"),
    resetProgress: document.getElementById("reset-progress"),
    dayResources: document.getElementById("day-resources"),
    emergencyRules: document.getElementById("emergency-rules"),
    roadmapList: document.getElementById("roadmap-list"),
    graduationCriteria: document.getElementById("graduation-criteria"),
    nlmAssets: document.getElementById("nlm-assets")
  };

  state.activeIndex = getFirstOpenIndex();

  function loadProgress() {
    try {
      const parsed = JSON.parse(localStorage.getItem(config.storageKey) || "[]");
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
    state.activeIndex = 0;
    saveProgress();
    render();
    setStatus("Прогресс сброшен. Начни с подготовки до выхода.", "neutral");
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function listItems(items) {
    return (items || []).map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  }

  function sameAnswers(actual, expected) {
    if (actual.length !== expected.length) return false;
    return actual.every((value, index) => value === expected[index]);
  }

  function getFirstOpenIndex() {
    if (!modules.length) return 0;
    const firstNotCompleted = modules.findIndex((module) => !state.completed.has(module.id));
    return firstNotCompleted === -1 ? modules.length - 1 : firstNotCompleted;
  }

  function isDayLocked(index) {
    if (config.unlockMode !== "sequential") return false;
    if (index <= 0) return false;
    return !state.completed.has(modules[index - 1]?.id);
  }

  function unlockNextDay(module) {
    state.completed.add(module.id);
    saveProgress();
    const nextIndex = Math.min(state.activeIndex + 1, modules.length - 1);
    return isDayLocked(nextIndex) ? state.activeIndex : nextIndex;
  }

  function setStatus(message, type) {
    if (!elements.quizResult) return;
    elements.quizResult.className = `quiz-result${type === "success" ? " is-success" : type === "error" ? " is-error" : ""}`;
    elements.quizResult.innerHTML = `<span role="status">${escapeHtml(message)}</span>`;
  }

  function renderTimeline() {
    if (!elements.timelineNav) return;
    elements.timelineNav.innerHTML = modules.map((module, index) => {
      const complete = state.completed.has(module.id);
      const locked = isDayLocked(index);
      const active = index === state.activeIndex;
      const stateLabel = locked ? "закрыт" : complete ? "зачёт" : active ? "сегодня" : "открыт";
      const title = locked ? "Откроется после предыдущего зачёта" : module.title;
      return `
        <button class="timeline-step${complete ? " is-complete" : ""}${locked ? " is-locked" : ""}${active ? " is-active" : ""}" type="button" data-index="${index}" aria-current="${active}" ${locked ? "aria-disabled=\"true\"" : ""}>
          <span class="timeline-step__day">${escapeHtml(module.dayRange)}</span>
          <span class="timeline-step__body">
            <strong>${escapeHtml(title)}</strong>
            <small>${escapeHtml(module.phase)}</small>
          </span>
          <span class="timeline-step__state">${escapeHtml(stateLabel)}</span>
        </button>
      `;
    }).join("");

    elements.timelineNav.querySelectorAll("button").forEach((button) => {
      button.addEventListener("click", () => {
        const nextIndex = Number(button.dataset.index);
        if (isDayLocked(nextIndex)) {
          setStatus("День закрыт до зачёта предыдущего шага.", "error");
          return;
        }
        state.activeIndex = nextIndex;
        render();
        elements.programStage?.focus({ preventScroll: true });
      });
    });
  }

  function renderProgress() {
    const complete = state.completed.size;
    const total = modules.length;
    const percent = total ? Math.round((complete / total) * 100) : 0;
    const current = modules[state.activeIndex];
    if (elements.navProgress) elements.navProgress.textContent = `${complete} из ${total}`;
    if (elements.openStep) elements.openStep.textContent = current ? current.dayRange : "Старт";
    if (elements.progressPercent) elements.progressPercent.textContent = `${percent}%`;
    if (elements.progressCopy) {
      elements.progressCopy.textContent = percent === 100
        ? "Маршрут закрыт. Остался живой допуск с руководителем."
        : "Следующий день откроется после зачёта текущего.";
    }
    document.documentElement.style.setProperty("--progress-angle", `${(percent / 100) * 360}deg`);
  }

  function renderDay() {
    const module = modules[state.activeIndex];
    if (!module) return;
    if (elements.dayMeta) elements.dayMeta.textContent = `${module.phase} · ${module.dayRange}`;
    if (elements.dayTitle) elements.dayTitle.textContent = module.title;
    if (elements.dayGoal) elements.dayGoal.textContent = module.goal;
    if (elements.summaryBrief) elements.summaryBrief.textContent = module.agenda?.[0] || module.goal;
    if (elements.summaryShadowing) elements.summaryShadowing.textContent = module.shadowing?.[0] || "Сначала смотри показ.";
    if (elements.summaryPractice) elements.summaryPractice.textContent = module.practice?.[0] || "Повтори руками.";
    if (elements.summaryProof) elements.summaryProof.textContent = module.proof;
    if (elements.mentorCopy) elements.mentorCopy.textContent = module.mentor;
    if (elements.dayAgenda) elements.dayAgenda.innerHTML = listItems(module.agenda);
    if (elements.shadowingList) elements.shadowingList.innerHTML = listItems(module.shadowing);
    if (elements.practiceList) elements.practiceList.innerHTML = listItems(module.practice);
    if (elements.dailyArtifacts) elements.dailyArtifacts.textContent = module.proof;
  }

  function renderGate() {
    const module = modules[state.activeIndex];
    if (!module || !elements.dayGate) return;
    const complete = state.completed.has(module.id);
    elements.dayGate.innerHTML = `
      <span class="section-label">Критерий допуска</span>
      <p>${escapeHtml(module.gate)}</p>
      <strong>${complete ? "Зачёт получен" : "Зачёт ещё не получен"}</strong>
    `;
  }

  function renderManagerCheckin() {
    const module = modules[state.activeIndex];
    if (!module || !elements.managerCheckin) return;
    elements.managerCheckin.innerHTML = listItems(module.managerCheckin);
  }

  function renderDailyResources() {
    const module = modules[state.activeIndex];
    if (!module || !elements.dayResources) return;
    const activeResources = (module.resources || [])
      .map((id) => resourcesById[id])
      .filter(Boolean);

    if (!activeResources.length) {
      elements.dayResources.innerHTML = '<p class="empty-state" role="status">Пока нет данных для этого дня.</p>';
      return;
    }

    elements.dayResources.innerHTML = activeResources.map((resource) => `
      <article class="resource-item">
        <h3>${escapeHtml(resource.title)}</h3>
        <ul>${listItems(resource.steps)}</ul>
      </article>
    `).join("");
  }

  function renderQuiz() {
    const module = modules[state.activeIndex];
    const questions = module?.quiz || [];
    if (elements.passBadge) elements.passBadge.textContent = `${config.passingScore}%`;
    if (!elements.quizForm) return;
    elements.quizResult.className = "quiz-result";
    elements.quizResult.textContent = "";

    if (!questions.length) {
      elements.quizForm.innerHTML = '<p role="status">Пока нет данных для проверки.</p>';
      return;
    }

    elements.quizForm.innerHTML = `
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
      <button class="primary-button" type="submit">Проверить и открыть следующий шаг</button>
    `;
  }

  function checkQuiz(event) {
    event.preventDefault();
    const module = modules[state.activeIndex];
    const questions = module?.quiz || [];
    if (!questions.length || !elements.quizForm) return;

    let correctCount = 0;
    for (const question of questions) {
      const checked = [...elements.quizForm.querySelectorAll(`input[name="${CSS.escape(question.id)}"]:checked`)]
        .map((input) => Number(input.value))
        .sort((a, b) => a - b);
      if (sameAnswers(checked, [...question.correct].sort((a, b) => a - b))) {
        correctCount += 1;
      }
    }

    const score = Math.round((correctCount / questions.length) * 100);
    if (score >= config.passingScore) {
      const nextIndex = unlockNextDay(module);
      state.activeIndex = nextIndex;
      render();
      setStatus(`Зачёт: ${score}%. Открыт шаг: ${modules[nextIndex]?.dayRange || "следующий"}.`, "success");
    } else {
      setStatus(`Пока ${score}%. Нужно ${config.passingScore}%. Вернись к практике и контрольной точке.`, "error");
    }
  }

  function renderStaticRails() {
    if (elements.emergencyRules) elements.emergencyRules.innerHTML = listItems(training.emergencyRules || []);
    if (elements.roadmapList) {
      elements.roadmapList.innerHTML = (training.roadmap || []).map((item) => `
        <li><strong>${escapeHtml(item.label)}</strong><span>${escapeHtml(item.goal)}</span></li>
      `).join("");
    }
    if (elements.graduationCriteria) elements.graduationCriteria.innerHTML = listItems(training.graduationCriteria || []);
    if (elements.nlmAssets) {
      elements.nlmAssets.innerHTML = (training.nlmAssets || []).map((item) => `
        <article class="asset-item">
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.description)}</p>
          ${item.type === "image" ? `<img src="${escapeHtml(item.href)}" alt="${escapeHtml(item.title)}">` : ""}
          ${item.type === "audio" ? `<audio controls preload="metadata" src="${escapeHtml(item.href)}"></audio>` : ""}
          ${item.type === "document" ? `<a class="ghost-button asset-link" href="${escapeHtml(item.href)}" target="_blank" rel="noreferrer">Открыть PDF</a>` : ""}
        </article>
      `).join("");
    }
  }

  function moveDay(delta) {
    const nextIndex = state.activeIndex + delta;
    if (nextIndex < 0 || nextIndex >= modules.length) return;
    if (isDayLocked(nextIndex)) {
      setStatus("День закрыт до зачёта предыдущего шага.", "error");
      return;
    }
    state.activeIndex = nextIndex;
    render();
    elements.programStage?.focus({ preventScroll: true });
  }

  function updateControls() {
    if (elements.previousDay) {
      elements.previousDay.disabled = state.activeIndex === 0;
      elements.previousDay.textContent = "Предыдущий день";
    }
    if (elements.nextDay) {
      const nextIndex = state.activeIndex + 1;
      const atEnd = nextIndex >= modules.length;
      elements.nextDay.disabled = atEnd || isDayLocked(nextIndex);
      elements.nextDay.textContent = atEnd ? "Маршрут завершён" : "Следующий день";
    }
  }

  function render() {
    renderTimeline();
    renderProgress();
    renderDay();
    renderGate();
    renderManagerCheckin();
    renderDailyResources();
    renderQuiz();
    renderStaticRails();
    updateControls();
  }

  elements.quizForm?.addEventListener("submit", checkQuiz);
  elements.resetProgress?.addEventListener("click", resetProgress);
  elements.previousDay?.addEventListener("click", () => moveDay(-1));
  elements.nextDay?.addEventListener("click", () => moveDay(1));

  render();
})();
