console.log("popup.js loaded");

const statusEl = document.getElementById("status");
const summaryEl = document.getElementById("summaryText");
const questionsList = document.getElementById("questionsList");
const mcqScoreEl = document.getElementById("mcqScore");
const mcqProgressTextEl = document.getElementById("mcqProgressText");
const mcqProgressBarEl = document.getElementById("mcqProgressBar");
const mcqQuestionEl = document.getElementById("mcqQuestion");
const mcqOptionsEl = document.getElementById("mcqOptions");
const mcqExplanationEl = document.getElementById("mcqExplanation");
const flashcardListEl = document.getElementById("flashcardList");
const mcqPrevBtn = document.getElementById("mcqPrev");
const mcqNextBtn = document.getElementById("mcqNext");
const mcqCardEl = document.getElementById("mcqCard");

// Tabs logic
document.querySelectorAll(".tab").forEach(tab => {
  tab.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach(t => t.classList.remove("active"));
    document.querySelectorAll(".section").forEach(s => s.classList.remove("active"));

    tab.classList.add("active");
    const target = document.getElementById(tab.dataset.target);
    target.classList.add("active");
  });
});

// Global state
let mcqs = [];
let mcqState = []; // { chosenIndex: number | null, isCorrect: boolean | null }
let currentMCQIndex = 0;
let totalMCQs = 0;

// Generate button click
document.getElementById("generate").addEventListener("click", async () => {
  statusEl.textContent = "Extracting content...";

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  chrome.tabs.sendMessage(
    tab.id,
    { action: "EXTRACT_CONTENT" },
    async (response) => {
      if (!response || !response.content || response.content.trim().length < 20) {
        statusEl.textContent = "Could not extract content from this page.";
        return;
      }

      statusEl.textContent = "Generating study pack...";

      try {
        const data = await callAI(response.title, response.content);
        populateUI(data);
        statusEl.textContent = "Done ✓";
      } catch (err) {
        console.error(err);
        statusEl.textContent = "Error calling backend.";
      }
    }
  );
});

// Backend call
async function callAI(title, content) {
  const res = await fetch("http://127.0.0.1:5000/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title, content })
  });

  if (!res.ok) {
    throw new Error("Backend error");
  }

  return res.json();
}

// Populate full UI
function populateUI(data) {
  // Summary
  summaryEl.textContent = data.summary || "";

  // Questions
  questionsList.innerHTML = "";
  (data.interview_questions || []).forEach(q => {
    const li = document.createElement("li");
    li.textContent = q;
    questionsList.appendChild(li);
  });

  // MCQs
  mcqs = data.mcqs || [];
  totalMCQs = mcqs.length;
  mcqState = mcqs.map(() => ({ chosenIndex: null, isCorrect: null }));
  currentMCQIndex = 0;
  renderMCQ();

  // Flashcards
  flashcardListEl.innerHTML = "";
  (data.flashcards || []).forEach(card => {
    const div = document.createElement("div");
    div.className = "flashcard";

    const title = document.createElement("div");
    title.className = "flashcard-title";
    title.textContent = card.front;

    const back = document.createElement("div");
    back.textContent = card.back;

    div.appendChild(title);
    div.appendChild(back);
    flashcardListEl.appendChild(div);
  });
}

// Render MCQ view
function renderMCQ() {
  if (!mcqs.length) {
    mcqQuestionEl.textContent = "No MCQs generated.";
    mcqOptionsEl.innerHTML = "";
    mcqExplanationEl.textContent = "";
    mcqScoreEl.textContent = "";
    mcqProgressTextEl.textContent = "";
    mcqProgressBarEl.style.width = "0%";
    mcqPrevBtn.disabled = true;
    mcqNextBtn.disabled = true;
    return;
  }

  const mcq = mcqs[currentMCQIndex];
  const state = mcqState[currentMCQIndex];

  mcqCardEl.classList.remove("mcq-animate");
  void mcqCardEl.offsetWidth;
  mcqCardEl.classList.add("mcq-animate");

  const correctLetter = (mcq.correct_option || "").trim().charAt(0).toUpperCase();

  mcqQuestionEl.textContent = `${currentMCQIndex + 1}. ${mcq.question || ""}`;

  mcqOptionsEl.innerHTML = "";
  (mcq.options || []).forEach((optText, idx) => {
    const div = document.createElement("div");
    div.className = "mcq-option";
    div.textContent = optText;

    const optionLetter = optText.trim().charAt(0).toUpperCase();

    if (state.chosenIndex !== null) {
      if (idx === state.chosenIndex) {
        if (state.isCorrect) {
          div.classList.add("correct");
        } else {
          div.classList.add("wrong");
        }
      }
      if (optionLetter === correctLetter) {
        div.classList.add("correct");
      }
    } else {
      div.addEventListener("click", () => {
        const isCorrect = optionLetter === correctLetter;
        mcqState[currentMCQIndex].chosenIndex = idx;
        mcqState[currentMCQIndex].isCorrect = isCorrect;
        renderMCQ();
      });
    }

    mcqOptionsEl.appendChild(div);
  });

  if (state.chosenIndex !== null) {
    const expl = mcq.explanation || "No explanation provided.";
    mcqExplanationEl.innerHTML = `<b>Explanation:</b> ${expl}`;
  } else {
    mcqExplanationEl.textContent = "";
  }

  const correctCount = mcqState.filter(s => s.isCorrect === true).length;
  const wrongCount = mcqState.filter(s => s.isCorrect === false).length;
  mcqScoreEl.textContent = `Score: ${correctCount} correct, ${wrongCount} wrong`;

  const displayIndex = currentMCQIndex + 1;
  mcqProgressTextEl.textContent = `MCQ ${displayIndex} of ${totalMCQs}`;
  const percent = (displayIndex / totalMCQs) * 100;
  mcqProgressBarEl.style.width = `${percent}%`;

  mcqPrevBtn.disabled = currentMCQIndex === 0;
  mcqNextBtn.disabled = currentMCQIndex === totalMCQs - 1;
}

// MCQ navigation
mcqPrevBtn.addEventListener("click", () => {
  if (currentMCQIndex > 0) {
    currentMCQIndex--;
    renderMCQ();
  }
});

mcqNextBtn.addEventListener("click", () => {
  if (currentMCQIndex < totalMCQs - 1) {
    currentMCQIndex++;
    renderMCQ();
  }
});
