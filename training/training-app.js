(function () {
  const modules = window.trainingModules || [];
  const config = window.trainingConfig || { passingScore: 80, storageKey: "training" };
  const assets = window.trainingAssets || {};

  const state = {
    activeIndex: 0,
    completed: new Set(loadProgress())
  };

  const nav = document.getElementById("module-nav");
  const navProgress = document.getElementById("nav-progress");
  const routeList = document.getElementById("route-list");
  const progressPercent = document.getElementById("progress-percent");
  const progressCopy = document.getElementById("progress-copy");
  const resetButton = document.getElementById("reset-progress");
  const lessonStage = document.querySelector(".lesson-stage");

  const lessonMeta = document.getElementById("lesson-meta");
  const lessonTitle = document.getElementById("lesson-title");
  const lessonLead = document.getElementById("lesson-lead");
  const lessonMedia = document.getElementById("lesson-media");
  const lessonCaption = document.getElementById("lesson-caption");
  const mediaZoomButton = document.getElementById("media-zoom");
  const lessonOutcome = document.getElementById("lesson-outcome");
  const lessonPoints = document.getElementById("lesson-points");
  const quizForm = document.getElementById("quiz-form");
  const quizResult = document.getElementById("quiz-result");
  const materialPanel = document.getElementById("material-panel");
  const imageModal = document.getElementById("image-modal");
  const modalImage = document.getElementById("image-modal-img");
  const modalTitle = document.getElementById("image-modal-title");
  const modalCloseButton = document.getElementById("image-modal-close");
  let lastFocusedElement = null;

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

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function renderNavigation() {
    nav.innerHTML = modules
      .map((module, index) => {
        const complete = state.completed.has(module.id);
        const current = index === state.activeIndex;
        return `
          <button class="module-button${complete ? " is-complete" : ""}" type="button" data-index="${index}" aria-current="${current}">
            <span class="module-number">${complete ? "✓" : index + 1}</span>
            <span>
              <span class="module-title">${escapeHtml(module.title)}</span>
              <span class="module-time">${escapeHtml(module.time)}</span>
            </span>
            <span class="module-state">${complete ? "пройден" : "тест"}</span>
          </button>
        `;
      })
      .join("");

    routeList.innerHTML = modules
      .map((module, index) => {
        const classes = [
          index === state.activeIndex ? "is-active" : "",
          state.completed.has(module.id) ? "is-complete" : ""
        ].filter(Boolean).join(" ");
        return `<li class="${classes}">${escapeHtml(module.title)}</li>`;
      })
      .join("");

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
    document.documentElement.style.setProperty("--progress-angle", `${(percent / 100) * 360}deg`);
    progressCopy.textContent = percent === 100
      ? "Все модули закрыты. Можно выдавать ссылку стажеру как самостоятельный тренажер."
      : "Тест засчитывается от 80%. Прогресс хранится в браузере сотрудника.";
  }

  function renderSimpleMarkdown(text) {
    const lines = text.split(/\r?\n/);
    let html = "";
    let inList = false;

    function closeList() {
      if (inList) {
        html += "</ul>";
        inList = false;
      }
    }

    lines.forEach((line) => {
      const trimmed = line.trim();
      if (!trimmed) {
        closeList();
        return;
      }

      if (trimmed.startsWith("### ")) {
        closeList();
        html += `<h5>${escapeHtml(trimmed.slice(4))}</h5>`;
        return;
      }

      if (trimmed.startsWith("## ")) {
        closeList();
        html += `<h4>${escapeHtml(trimmed.slice(3))}</h4>`;
        return;
      }

      if (trimmed.startsWith("# ")) {
        closeList();
        html += `<h3>${escapeHtml(trimmed.slice(2))}</h3>`;
        return;
      }

      if (trimmed.startsWith("- ")) {
        if (!inList) {
          html += "<ul>";
          inList = true;
        }
        html += `<li>${escapeHtml(trimmed.slice(2))}</li>`;
        return;
      }

      closeList();
      html += `<p>${escapeHtml(trimmed)}</p>`;
    });

    closeList();
    return html;
  }

  function renderMaterials() {
    if (!materialPanel) return;

    materialPanel.innerHTML = `
      <span class="section-label">NLM</span>
      <h3>${escapeHtml(assets.title || "Материалы NLM")}</h3>
      <p>${escapeHtml(assets.description || "Материалы встроены в учебный модуль.")}</p>
      <figure class="material-figure">
        <button class="material-inspector" id="material-zoom" type="button" aria-label="Открыть инфографику NLM крупнее">
          <span class="material-inspector__label">Открыть крупнее</span>
          <img src="${escapeHtml(assets.infographic || "")}" alt="${escapeHtml(assets.infographicAlt || "Инфографика обучения")}">
        </button>
        <figcaption>Инфографика показана внутри модуля. Нажмите, чтобы рассмотреть крупно.</figcaption>
      </figure>
      <div class="audio-box">
        <p class="audio-title">Аудио-разбор</p>
        <audio controls preload="metadata" src="${escapeHtml(assets.audio || "")}"></audio>
      </div>
      <details class="method-box">
        <summary>Текст методички NLM</summary>
        <div class="method-content" id="method-content">Загружаю текст методички...</div>
      </details>
    `;

    const materialZoomButton = document.getElementById("material-zoom");
    if (materialZoomButton) {
      materialZoomButton.addEventListener("click", () => {
        openImageModal({
          title: assets.title || "Инфографика NLM",
          src: assets.infographic,
          alt: assets.infographicAlt || "Инфографика обучения"
        });
      });
    }

    if (!assets.methodText) return;

    fetch(assets.methodText)
      .then((response) => {
        if (!response.ok) throw new Error("Method text unavailable");
        return response.text();
      })
      .then((text) => {
        const target = document.getElementById("method-content");
        if (target) target.innerHTML = renderSimpleMarkdown(text);
      })
      .catch(() => {
        const target = document.getElementById("method-content");
        if (target) target.textContent = "Текст методички не загрузился. Остальные материалы доступны выше.";
      });
  }

  function renderLesson() {
    const module = modules[state.activeIndex];
    lessonMeta.textContent = `${module.eyebrow} · ${module.time}`;
    lessonTitle.textContent = module.title;
    lessonLead.textContent = module.lead;
    lessonMedia.src = module.media;
    lessonMedia.alt = module.mediaAlt;
    lessonCaption.textContent = module.caption;
    mediaZoomButton.setAttribute("aria-label", `Открыть скриншот: ${module.title}`);
    lessonOutcome.innerHTML = `
      <div class="outcome-box">
        <h3>Результат</h3>
        <p>${escapeHtml(module.outcome)}</p>
      </div>
    `;
    lessonPoints.innerHTML = `
      <ul class="point-list">
        ${module.points.map((point) => `<li>${escapeHtml(point)}</li>`).join("")}
      </ul>
    `;
  }

  function openImageModal(image = null) {
    const module = modules[state.activeIndex];
    if (!module || !imageModal || !modalImage) return;

    const title = image?.title || module.title;
    const src = image?.src || lessonMedia.currentSrc || lessonMedia.src;
    const alt = image?.alt || lessonMedia.alt;
    if (!src) return;

    lastFocusedElement = document.activeElement;
    modalTitle.textContent = title;
    modalImage.src = src;
    modalImage.alt = alt;
    imageModal.hidden = false;
    document.body.classList.add("is-modal-open");
    modalCloseButton.focus();
  }

  function closeImageModal() {
    if (!imageModal || imageModal.hidden) return;

    imageModal.hidden = true;
    modalImage.removeAttribute("src");
    document.body.classList.remove("is-modal-open");

    if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
      lastFocusedElement.focus({ preventScroll: true });
    }
  }

  function renderQuiz() {
    const module = modules[state.activeIndex];
    quizResult.className = "quiz-result";
    quizResult.textContent = "Выберите ответы и нажмите проверку. Правильный результат сохранит модуль в прогрессе.";
    quizForm.innerHTML = `
      ${module.quiz.map((question, questionIndex) => `
        <fieldset class="question-block">
          <legend class="question-title">${questionIndex + 1}. ${escapeHtml(question.text)}</legend>
          <div class="answer-list">
            ${question.options.map((option, optionIndex) => {
              const type = question.type === "multiple" ? "checkbox" : "radio";
              const name = `${module.id}-${question.id}`;
              return `
                <label class="answer-option">
                  <input type="${type}" name="${name}" value="${optionIndex}">
                  <span>${escapeHtml(option)}</span>
                </label>
              `;
            }).join("")}
          </div>
        </fieldset>
      `).join("")}
      <div class="quiz-actions">
        <button class="primary-button" type="submit">Проверить тест</button>
        <button class="secondary-button" type="button" id="next-module">${state.activeIndex === modules.length - 1 ? "К началу" : "Следующий модуль"}</button>
      </div>
    `;

    quizForm.addEventListener("submit", handleSubmit, { once: true });
    document.getElementById("next-module").addEventListener("click", goNext);
  }

  function getQuestionAnswer(module, question) {
    const name = `${module.id}-${question.id}`;
    return [...quizForm.querySelectorAll(`input[name="${name}"]:checked`)].map((input) => Number(input.value));
  }

  function arraysEqual(left, right) {
    if (left.length !== right.length) return false;
    const sortedLeft = [...left].sort((a, b) => a - b);
    const sortedRight = [...right].sort((a, b) => a - b);
    return sortedLeft.every((value, index) => value === sortedRight[index]);
  }

  function handleSubmit(event) {
    event.preventDefault();
    const module = modules[state.activeIndex];
    const correct = module.quiz.filter((question) => arraysEqual(getQuestionAnswer(module, question), question.correct)).length;
    const score = Math.round((correct / module.quiz.length) * 100);
    const passed = score >= config.passingScore;

    quizResult.className = `quiz-result ${passed ? "is-success" : "is-warning"}`;
    quizResult.textContent = passed
      ? `Результат ${score}%. Модуль засчитан.`
      : `Результат ${score}%. Нужно ${config.passingScore}%, перечитайте модуль и попробуйте еще раз.`;

    if (passed) {
      state.completed.add(module.id);
      saveProgress();
      renderNavigation();
      renderProgress();
    }

    quizForm.addEventListener("submit", handleSubmit, { once: true });
  }

  function goNext() {
    state.activeIndex = state.activeIndex === modules.length - 1 ? 0 : state.activeIndex + 1;
    render();
    lessonStage.focus({ preventScroll: true });
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function render() {
    renderNavigation();
    renderProgress();
    renderLesson();
    renderQuiz();
  }

  resetButton.addEventListener("click", () => {
    state.completed.clear();
    saveProgress();
    render();
  });

  mediaZoomButton.addEventListener("click", openImageModal);
  modalCloseButton.addEventListener("click", closeImageModal);
  imageModal.addEventListener("click", (event) => {
    if (event.target === imageModal) closeImageModal();
  });

  document.addEventListener("keydown", (event) => {
    if (imageModal && !imageModal.hidden) {
      if (event.key === "Escape") closeImageModal();
      return;
    }

    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (event.key === "ArrowRight") goNext();
    if (event.key === "ArrowLeft") {
      state.activeIndex = state.activeIndex === 0 ? modules.length - 1 : state.activeIndex - 1;
      render();
      lessonStage.focus({ preventScroll: true });
    }
  });

  renderMaterials();
  if (modules.length) render();
})();
