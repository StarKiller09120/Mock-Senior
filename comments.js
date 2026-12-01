import { initializeApp } from "https://www.gstatic.com/firebasejs/13.4.0/firebase-app.js";
import {
  getDatabase,
  onValue,
  orderByChild,
  push,
  query,
  ref,
  serverTimestamp
} from "https://www.gstatic.com/firebasejs/13.4.0/firebase-database.js";

const firebaseConfig = {
  apiKey: "AIzaSyAPQ5VxgGaDMH3W3lZtrqoZqCjTfIjllfI",
  authDomain: "jager-stevens-mock-election.firebaseapp.com",
  databaseURL: "https://jager-stevens-mock-election-default-rtdb.firebaseio.com",
  projectId: "jager-stevens-mock-election",
  storageBucket: "jager-stevens-mock-election.firebasestorage.app",
  messagingSenderId: "539420177312",
  appId: "1:539420177312:web:c2196d20d97bf8be69aac5"
};

const app = initializeApp(firebaseConfig);
const database = getDatabase(app);
const form = document.querySelector("#comment-form");
const nameInput = document.querySelector("#comment-name");
const bodyInput = document.querySelector("#comment-body");
const status = document.querySelector("#form-status");
const feed = document.querySelector("#comment-feed");
const count = document.querySelector("#comments-count");
const submit = form.querySelector('[type="submit"]');
const namePattern = /^[A-Za-zÀ-ÖØ-öø-ÿ'’-]{1,30} [A-Za-zÀ-ÖØ-öø-ÿ]\.$/;

const commentPanel = document.querySelector(".comments-panel");
const syncCommentPanelHeight = () => {
  commentPanel.style.setProperty("--comment-panel-height", `${Math.ceil(form.getBoundingClientRect().height)}px`);
};
new ResizeObserver(syncCommentPanelHeight).observe(form);
syncCommentPanelHeight();

const showStatus = (message, isError = false) => {
  status.textContent = message;
  status.classList.toggle("error", isError);
};

const formatDate = (timestamp) => {
  if (!Number.isFinite(timestamp)) return "Just now";
  return new Intl.DateTimeFormat(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric"
  }).format(new Date(timestamp));
};

const renderComments = (snapshot) => {
  const comments = [];
  snapshot.forEach((child) => comments.push({ id: child.key, ...child.val() }));
  comments.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  count.textContent = `${comments.length} ${comments.length === 1 ? "post" : "posts"}`;

  if (!comments.length) {
    feed.replaceChildren();
    const empty = document.createElement("p");
    empty.className = "feed-empty";
    empty.textContent = "The conversation is just getting started. Approved comments will appear here.";
    feed.append(empty);
    return;
  }

  const cards = comments.map((comment) => {
    const card = document.createElement("article");
    card.className = "comment-card";
    const heading = document.createElement("div");
    heading.className = "comment-card-head";
    const name = document.createElement("span");
    name.className = "comment-card-name";
    name.textContent = comment.name || "Community member";
    const date = document.createElement("time");
    date.className = "comment-card-time";
    date.textContent = formatDate(comment.createdAt);
    if (Number.isFinite(comment.createdAt)) date.dateTime = new Date(comment.createdAt).toISOString();
    heading.append(name, date);
    const message = document.createElement("p");
    message.className = "comment-card-body";
    message.textContent = comment.body || "";
    card.append(heading, message);
    return card;
  });
  feed.replaceChildren(...cards);
};

onValue(
  query(ref(database, "approvedComments"), orderByChild("createdAt")),
  renderComments,
  (error) => {
    console.error("Unable to load approved comments:", error);
    const unavailable = document.createElement("p");
    unavailable.className = "feed-empty";
    unavailable.textContent = "The conversation is temporarily unavailable. Please try again later.";
    feed.replaceChildren(unavailable);
  }
);

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  showStatus("");

  const name = nameInput.value.trim().replace(/\s+/g, " ");
  const body = bodyInput.value.trim();

  if (!namePattern.test(name)) {
    showStatus("Use your first name and one last initial, like “Sadie J.”", true);
    nameInput.focus();
    return;
  }
  if (!body || body.length > 500) {
    showStatus("Please enter a comment of 1 to 500 characters.", true);
    bodyInput.focus();
    return;
  }

  submit.disabled = true;
  submit.setAttribute("aria-busy", "true");
  try {
    await push(ref(database, "pendingComments"), {
      name,
      body,
      createdAt: serverTimestamp()
    });
    form.reset();
    showStatus("Thanks! Your comment is in the review queue and will appear if approved.");
  } catch (error) {
    console.error("Unable to submit comment:", error);
    showStatus("We couldn’t send that right now. Please try again in a moment.", true);
  } finally {
    submit.disabled = false;
    submit.removeAttribute("aria-busy");
  }
});
