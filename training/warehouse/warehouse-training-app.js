(function () {
  const training = window.warehouseTraining || {};
  const stages = Array.isArray(training.stages) ? training.stages : [];
  const config = training.config || {
    passingScore: 80,
    storageKey: "warehouse-onboarding",
    unlockMode: "sequential"
  };

  const initialStorage = loadStorage();

  const state = {
    completed: new Set(initialStorage.completed),
    taskChecks: initialStorage.taskChecks,
    activeIndex: 0
  };

  const el = {
    page: document.getElementById("warehouse-training-app"),
    stageTabs: document.getElementById("stage-tabs"),
    stageBoard: document.getElementById("stage-board"),
    progressBar: document.getElementById("progress-bar"),
    progressCount: document.getElementById("progress-count"),
    progressHint: document.getElementById("progress-hint"),
    stageDayRange: document.getElementById("stage-day-range"),
    stagePhase: document.getElementById("stage-phase"),
    stageTitle: document.getElementById("stage-title"),
    stageGoal: document.getElementById("stage-goal"),
    stageMentor: document.getElementById("stage-mentor"),
    tasksBody: document.getElementById("tasks-body"),
    stageProof: document.getElementById("stage-proof"),
    stageMistakes: document.getElementById("stage-mistakes"),
    quizForm: document.getElementById("quiz-form"),
    quizResult: document.getElementById("quiz-result"),
    passMark: document.getElementById("pass-mark"),
    prevStage: document.getElementById("prev-stage"),
    nextStage: document.getElementById("next-stage"),
    resetProgress: document.getElementById("reset-progress"),
    teamList: document.getElementById("team-list"),
    stopRules: document.getElementById("stop-rules"),
    factsBlock: document.getElementById("facts-block"),
    materialsList: document.getElementById("materials-list"),
    afterList: document.getElementById("after-list"),
    criteriaList: document.getElementById("criteria-list")
  };

  state.activeIndex = getFirstOpenIndex();

  function loadStorage() {
    try {
      const raw = localStorage.getItem(config.storageKey);
      if (!raw) return { completed: [], taskChecks: {} };
      const parsed = JSON.parse(raw);
      return {
        completed: Array.isArray(parsed.completed) ? parsed.completed : [],
        taskChecks: parsed.taskChecks && typeof parsed.taskChecks === "object" ? parsed.taskChecks : {}
      };
    } catch (_error) {
      return { completed: [], taskChecks: {} };
    }
  }

  function saveStorage() {
    try {
      localStorage.setItem(config.storageKey, JSON.stringify({
        completed: [...state.completed],
        taskChecks: state.taskChecks
      }));
    } catch (_error) {
      // intentionally ignored — private mode etc.
    }
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getFirstOpenIndex() {
    if (!stages.length) return 0;
    const first = stages.findIndex((stage) => !state.completed.has(stage.id));
    return first === -1 ? stages.length - 1 : first;
  }

  function isStageLocked(index) {
    if (config.unlockMode !== "sequential") return false;
    if (index <= 0) return false;
    return !state.completed.has(stages[index - 1]?.id);
  }

  function unlockNextStage(stage) {
    state.completed.add(stage.id);
    saveStorage();
    const nextIndex = Math.min(state.activeIndex + 1, stages.length - 1);
    return isStageLocked(nextIndex) ? state.activeIndex : nextIndex;
  }

  function showQuizMessage(message, kind) {
    if (!el.quizResult) return;
    el.quizResult.className = "quiz-result";
    if (kind === "success") el.quizResult.classList.add("is-success");
    else if (kind === "error") el.quizResult.classList.add("is-error");
    else if (kind === "empty") el.quizResult.classList.add("is-empty");
    el.quizResult.textContent = message;
  }

  function renderStageTabs() {
    if (!el.stageTabs) return;
    el.stageTabs.innerHTML = stages.map((stage, index) => {
      const done = state.completed.has(stage.id);
      const active = index === state.activeIndex;
      const locked = isStageLocked(index);
      let stateAttr = "open";
      let stateLabel = "открыт";
      if (locked) { stateAttr = "locked"; stateLabel = "закрыт"; }
      else if (active) { stateAttr = "active"; stateLabel = "сейчас"; }
      else if (done) { stateAttr = "done"; stateLabel = "пройден"; }
      const ariaCurrent = active ? ' aria-current="step"' : "";
      return `
        <button class="tab" data-state="${stateAttr}" data-index="${index}" type="button" ${locked ? 'aria-disabled="true"' : ""}${ariaCurrent}>
          <span class="tab__day">
            <span class="tab__num">${escapeHtml(stage.number)}</span>
            <span>${escapeHtml(stage.dayRange)}</span>
          </span>
          <h3 class="tab__title">${escapeHtml(stage.title)}</h3>
          <span class="tab__state">${escapeHtml(stateLabel)}</span>
        </button>
      `;
    }).join("");

    el.stageTabs.querySelectorAll(".tab").forEach((tab) => {
      tab.addEventListener("click", () => {
        const idx = Number(tab.dataset.index);
        if (isStageLocked(idx)) {
          showQuizMessage("Этот этап откроется после допуска по предыдущему.", "error");
          return;
        }
        state.activeIndex = idx;
        render();
        el.stageBoard?.focus({ preventScroll: true });
      });
    });
  }

  function renderProgress() {
    const total = stages.length;
    const done = state.completed.size;
    const percent = total ? (done / total) * 100 : 0;
    if (el.progressBar) el.progressBar.style.width = `${percent}%`;
    if (el.progressCount) el.progressCount.textContent = `${done} из ${total}`;
    if (el.progressHint) {
      el.progressHint.textContent = done === total
        ? "стажировка пройдена — иди к руководителю за допуском"
        : "этапов пройдено";
    }
  }

  function renderHero() {
    const stage = stages[state.activeIndex];
    if (!stage) return;
    if (el.stageDayRange) el.stageDayRange.textContent = stage.dayRange;
    if (el.stagePhase) el.stagePhase.textContent = stage.phase;
    if (el.stageTitle) el.stageTitle.textContent = stage.title;
    if (el.stageGoal) el.stageGoal.textContent = stage.goal;
    if (el.stageMentor) el.stageMentor.textContent = stage.mentorNote;
  }

  function renderTasks() {
    const stage = stages[state.activeIndex];
    if (!stage || !el.tasksBody) return;
    const checks = state.taskChecks[stage.id] || {};
    el.tasksBody.innerHTML = (stage.tasks || []).map((group, gi) => {
      const groupTitle = group.title
        ? `<h4 class="task-group__title">${escapeHtml(group.title)}</h4>`
        : "";
      const items = (group.items || []).map((text, ii) => {
        const key = `${gi}-${ii}`;
        const id = `task-${stage.id}-${key}`;
        const checked = checks[key] ? "checked" : "";
        return `
          <li class="task-item">
            <input id="${escapeHtml(id)}" type="checkbox" data-key="${escapeHtml(key)}" ${checked}>
            <label for="${escapeHtml(id)}">${escapeHtml(text)}</label>
          </li>
        `;
      }).join("");
      return `
        <div class="task-group">
          ${groupTitle}
          <ul class="task-list">${items}</ul>
        </div>
      `;
    }).join("");

    el.tasksBody.querySelectorAll('input[type="checkbox"]').forEach((input) => {
      input.addEventListener("change", () => {
        const stageChecks = state.taskChecks[stage.id] || {};
        stageChecks[input.dataset.key] = input.checked;
        state.taskChecks[stage.id] = stageChecks;
        saveStorage();
      });
    });
  }

  function renderProof() {
    const stage = stages[state.activeIndex];
    if (!stage || !el.stageProof) return;
    el.stageProof.textContent = stage.proof;
  }

  function renderMistakes() {
    const stage = stages[state.activeIndex];
    if (!stage || !el.stageMistakes) return;
    el.stageMistakes.innerHTML = (stage.mistakes || [])
      .map((text) => `<li>${escapeHtml(text)}</li>`)
      .join("");
  }

  function renderQuiz() {
    const stage = stages[state.activeIndex];
    const questions = stage?.quiz || [];
    if (el.passMark) el.passMark.textContent = `нужно ${config.passingScore}%`;
    if (!el.quizForm) return;
    if (state.completed.has(stage.id)) {
      showQuizMessage("Допуск уже получен. Если хочешь — переотвечай и проверь себя ещё раз.", "success");
    } else {
      showQuizMessage("Ответь на все вопросы и нажми «Получить допуск».", "empty");
    }

    if (!questions.length) {
      el.quizForm.innerHTML = '<p class="empty-state" role="status">Для этого этапа проверка не требуется.</p>';
      return;
    }

    el.quizForm.innerHTML = `
      ${questions.map((question, qi) => {
        const inputType = question.type === "multiple" ? "checkbox" : "radio";
        return `
          <fieldset class="quiz-question">
            <legend>Вопрос ${qi + 1}</legend>
            <p class="quiz-question__text">${escapeHtml(question.text)}</p>
            <div class="quiz-options">
              ${question.options.map((option, oi) => {
                const id = `${question.id}-${oi}`;
                return `
                  <label class="quiz-option" for="${escapeHtml(id)}">
                    <input id="${escapeHtml(id)}" type="${inputType}" name="${escapeHtml(question.id)}" value="${oi}">
                    <span>${escapeHtml(option)}</span>
                  </label>
                `;
              }).join("")}
            </div>
          </fieldset>
        `;
      }).join("")}
      <button class="button button--primary" type="submit">Получить допуск</button>
    `;
  }

  function checkQuiz(event) {
    event.preventDefault();
    const stage = stages[state.activeIndex];
    const questions = stage?.quiz || [];
    if (!questions.length || !el.quizForm) return;

    let correct = 0;
    let unanswered = 0;
    for (const question of questions) {
      const checked = [...el.quizForm.querySelectorAll(`input[name="${CSS.escape(question.id)}"]:checked`)]
        .map((input) => Number(input.value))
        .sort((a, b) => a - b);
      if (!checked.length) unanswered += 1;
      const expected = [...question.correct].sort((a, b) => a - b);
      if (checked.length === expected.length && checked.every((value, idx) => value === expected[idx])) {
        correct += 1;
      }
    }

    if (unanswered > 0) {
      showQuizMessage(`Не отвечено вопросов: ${unanswered}. Ответь на все, чтобы получить допуск.`, "error");
      return;
    }

    const score = Math.round((correct / questions.length) * 100);
    if (score >= config.passingScore) {
      const nextIndex = unlockNextStage(stage);
      const nextStage = stages[nextIndex];
      const isLast = nextIndex === state.activeIndex;
      state.activeIndex = nextIndex;
      render();
      const message = isLast
        ? `Допуск ${score}%. Все этапы пройдены — иди к руководителю на итоговую беседу.`
        : `Допуск ${score}%. Открыт этап: ${nextStage.dayRange} — ${nextStage.title}.`;
      showQuizMessage(message, "success");
    } else {
      showQuizMessage(`Пока ${score}%. Нужно не меньше ${config.passingScore}%. Вернись к практике или спроси наставника.`, "error");
    }
  }

  function renderNav() {
    if (el.prevStage) {
      el.prevStage.disabled = state.activeIndex === 0;
    }
    if (el.nextStage) {
      const nextIndex = state.activeIndex + 1;
      const atEnd = nextIndex >= stages.length;
      el.nextStage.disabled = atEnd || isStageLocked(nextIndex);
      el.nextStage.textContent = atEnd ? "Стажировка пройдена" : "Дальше";
      el.nextStage.dataset.finished = atEnd ? "true" : "false";
    }
  }

  function renderSidebar() {
    if (el.teamList) {
      el.teamList.innerHTML = (training.team || []).map((member) => `
        <li>
          <strong>${escapeHtml(member.role)}</strong>
          <span>${escapeHtml(member.task)}</span>
        </li>
      `).join("");
    }
    if (el.stopRules) {
      el.stopRules.innerHTML = (training.stopRules || [])
        .map((rule) => `<li>${escapeHtml(rule)}</li>`)
        .join("");
    }
    if (el.factsBlock && training.facts) {
      const facts = training.facts;
      el.factsBlock.innerHTML = `
        <dt>Деньги</dt><dd>${escapeHtml(facts.salary)}</dd>
        <dt>Компания</dt><dd>${escapeHtml(facts.company)}</dd>
        <dt>За что бонус</dt><dd>${escapeHtml(facts.bonus)}</dd>
      `;
    }
    if (el.materialsList) {
      el.materialsList.innerHTML = (training.materials || []).map((item) => {
        let body = "";
        if (item.type === "image") {
          body = `<img src="${escapeHtml(item.href)}" alt="${escapeHtml(item.title)}">`;
        } else if (item.type === "audio") {
          body = `<audio controls preload="metadata" src="${escapeHtml(item.href)}"></audio>`;
        } else {
          body = `<a href="${escapeHtml(item.href)}" target="_blank" rel="noreferrer">Открыть PDF</a>`;
        }
        return `
          <article class="material">
            <h4>${escapeHtml(item.title)}</h4>
            <p>${escapeHtml(item.description)}</p>
            ${body}
          </article>
        `;
      }).join("");
    }
    if (el.afterList) {
      el.afterList.innerHTML = (training.afterTraining || []).map((item) => `
        <li>
          <strong>${escapeHtml(item.label)}</strong>
          <span>${escapeHtml(item.goal)}</span>
        </li>
      `).join("");
    }
    if (el.criteriaList) {
      el.criteriaList.innerHTML = (training.graduationCriteria || [])
        .map((line) => `<li>${escapeHtml(line)}</li>`)
        .join("");
    }
  }

  function moveStage(delta) {
    const next = state.activeIndex + delta;
    if (next < 0 || next >= stages.length) return;
    if (isStageLocked(next)) {
      showQuizMessage("Этот этап откроется после допуска по предыдущему.", "error");
      return;
    }
    state.activeIndex = next;
    render();
    el.stageBoard?.focus({ preventScroll: true });
  }

  function resetProgress() {
    if (!confirm("Сбросить прогресс? Все галочки и зачёты пропадут.")) return;
    state.completed.clear();
    state.taskChecks = {};
    state.activeIndex = 0;
    saveStorage();
    render();
    showQuizMessage("Прогресс сброшен. Начни с подготовки до выхода.", "empty");
  }

  function render() {
    renderStageTabs();
    renderProgress();
    renderHero();
    renderTasks();
    renderProof();
    renderMistakes();
    renderQuiz();
    renderNav();
  }

  el.quizForm?.addEventListener("submit", checkQuiz);
  el.resetProgress?.addEventListener("click", resetProgress);
  el.prevStage?.addEventListener("click", () => moveStage(-1));
  el.nextStage?.addEventListener("click", () => moveStage(1));

  renderSidebar();
  render();
})();
