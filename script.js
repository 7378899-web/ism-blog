import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  where,
  arrayUnion,
  arrayRemove,
  onSnapshot,
  orderBy,
  serverTimestamp,
  increment,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  updateProfile,
  signOut,
  onAuthStateChanged,
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";

// --- ПЕРЕКЛЮЧЕНИЕ ТЕМЫ (СВЕТЛАЯ / ТЁМНАЯ) ---
const themeToggleBtn = document.getElementById("theme-toggle-btn");

const moonIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path></svg>`;
const sunIcon = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>`;

function applyTheme(theme) {
  const isLight = theme === "light";
  document.body.classList.toggle("light-theme", isLight);
  document.documentElement.classList.toggle("light-theme", isLight);
  if (themeToggleBtn) {
    themeToggleBtn.innerHTML = isLight ? moonIcon : sunIcon;
  }
}

// Загружаем сохранённую тему (или определяем системную тему при первом визите)
const savedTheme =
  localStorage.getItem("siteTheme") ||
  (window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark");

applyTheme(savedTheme);

if (themeToggleBtn) {
  themeToggleBtn.addEventListener("click", () => {
    const nextTheme = document.body.classList.contains("light-theme")
      ? "dark"
      : "light";
    localStorage.setItem("siteTheme", nextTheme);
    applyTheme(nextTheme);
  });
}

const firebaseConfig = {
  apiKey: "AIzaSyC2j2b0-XvQTA_YAxvjDlMlewOIgJvAmMU",
  authDomain: "ism-blog-27d2f.firebaseapp.com",
  projectId: "ism-blog-27d2f",
  storageBucket: "ism-blog-27d2f.firebasestorage.app",
  messagingSenderId: "718712029051",
  appId: "1:718712029051:web:9fba640eaa38edfd4847de",
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const postsCollection = collection(db, "posts");

const titleInput = document.getElementById("postTitle");
const tagSelect = document.getElementById("postTag");
const textInput = document.getElementById("postText");
const publishBtn = document.getElementById("publishBtn");
const feedContainer = document.getElementById("feedContainer");
const searchInput = document.getElementById("searchInput");
const tagsFilter = document.getElementById("tagsFilter");
const formHeading = document.getElementById("formHeading");

let editingPostId = null;
let activeTag = "Все";
let posts = [];

// Запоминаем лайки текущего пользователя в браузере, чтобы он мог ставить/снимать свой лайк
let likedPostsIds = JSON.parse(localStorage.getItem("likedBlogPosts")) || [];

function saveLikedIds() {
  localStorage.setItem("likedBlogPosts", JSON.stringify(likedPostsIds));
}

// Загрузка постов из облачной базы данных Firebase
async function loadPosts() {
  feedContainer.innerHTML = "<p>Загрузка постов...</p>";
  try {
    const q = query(postsCollection, orderBy("createdAt", "desc"));
    const snapshot = await getDocs(q);
    posts = snapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));
    renderPosts();
  } catch (error) {
    console.error("Ошибка при загрузке постов:", error);
    feedContainer.innerHTML =
      "<p>Не удалось загрузить посты. Проверьте правила доступа в Firebase.</p>";
  }
}

searchInput.addEventListener("input", renderPosts);

tagsFilter.addEventListener("click", (event) => {
  if (!event.target.classList.contains("filter-btn")) return;
  document
    .querySelectorAll(".filter-btn")
    .forEach((btn) => btn.classList.remove("active"));
  event.target.classList.add("active");

  activeTag = event.target.dataset.tag;
  renderPosts();
});

function renderPosts() {
  feedContainer.innerHTML = "";
  const isAdmin = Boolean(
    auth.currentUser && ADMIN_UIDS.includes(auth.currentUser.uid),
  );
  const queryText = searchInput.value.toLowerCase().trim();

  const filteredPosts = posts.filter((post) => {
    const matchesSearch =
      post.title.toLowerCase().includes(queryText) ||
      post.text.toLowerCase().includes(queryText);
    const matchesTag = activeTag === "Все" || post.tag === activeTag;
    return matchesSearch && matchesTag;
  });

  if (filteredPosts.length === 0) {
    feedContainer.innerHTML = "<p>Записей пока нет.</p>";
    return;
  }

  filteredPosts.forEach((post) => {
    const newCard = document.createElement("article");
    newCard.className = "ent-card";
    newCard.dataset.id = post.id;

    const tagBadge = document.createElement("span");
    tagBadge.className = "post-tag-badge";
    tagBadge.textContent = "#" + (post.tag || "Хобби");

    const newTitle = document.createElement("h2");
    newTitle.textContent = post.title;

    const newDate = document.createElement("small");
    newDate.className = "post-date";
    newDate.textContent = post.date || "Без даты";

    const newText = document.createElement("p");
    newText.innerHTML = formatTextWithLinks(post.text);

    const actionsDiv = document.createElement("div");
    actionsDiv.className = "card-actions";

    const isLiked = likedPostsIds.includes(post.id);
    const likeBtn = document.createElement("button");
    likeBtn.type = "button";
    likeBtn.className = isLiked ? "like-btn liked" : "like-btn";
    likeBtn.textContent = "❤️ " + (post.likes || 0);
    actionsDiv.append(likeBtn);

    if (isAdmin) {
      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "edit-btn";
      editBtn.textContent = "Редактировать";

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "delete-btn";
      deleteBtn.textContent = "Удалить";

      actionsDiv.append(editBtn, deleteBtn);
    }

    newCard.append(tagBadge, newTitle, newDate, newText, actionsDiv);
    feedContainer.appendChild(newCard);
  });
}

// Публикация или сохранение отредактированного поста в облако
publishBtn.addEventListener("click", async () => {
  const title = titleInput.value.trim();
  const tag = tagSelect.value;
  const text = textInput.value.trim();

  if (!title || !text) {
    alert("Пожалуйста, заполните заголовок и текст!");
    return;
  }

  publishBtn.disabled = true;
  publishBtn.textContent = "Сохранение...";

  try {
    if (editingPostId !== null) {
      const postRef = doc(db, "posts", editingPostId);
      await updateDoc(postRef, {
        title: title,
        tag: tag,
        text: text,
      });

      editingPostId = null;
      formHeading.textContent = "Новый запись";
    } else {
      await addDoc(postsCollection, {
        title: title,
        tag: tag,
        text: text,
        date: new Date().toLocaleDateString("ru-RU"),
        likes: 0,
        createdAt: Date.now(),
      });
    }

    titleInput.value = "";
    textInput.value = "";
    await loadPosts();
  } catch (error) {
    console.error("Ошибка при сохранении поста:", error);
    alert("Не удалось сохранить пост. Проверьте консоль браузера (F12).");
  } finally {
    publishBtn.disabled = false;
    publishBtn.textContent = "Опубликовать";
  }
});

// Удаление, лайки и редактирование постов
feedContainer.addEventListener("click", async (event) => {
  const card = event.target.closest(".ent-card");
  if (!card) return;
  const postId = card.dataset.id;

  if (event.target.classList.contains("delete-btn")) {
    // Добавляем запрос подтверждения перед удалением:
    if (!confirm("Вы хотите удалить эту запись?")) return;

    try {
      await deleteDoc(doc(db, "posts", postId));
      await loadPosts();
    } catch (error) {
      console.error("Ошибка при удалении:", error);
      alert("Не удалось удалить пост.");
    }
  } else if (event.target.closest(".like-btn")) {
    const post = posts.find((p) => p.id === postId);
    if (!post) return;

    const alreadyLiked = likedPostsIds.includes(postId);
    const newLikesCount = Math.max(
      0,
      (post.likes || 0) + (alreadyLiked ? -1 : 1),
    );

    if (alreadyLiked) {
      likedPostsIds = likedPostsIds.filter((id) => id !== postId);
    } else {
      likedPostsIds.push(postId);
    }
    saveLikedIds();

    post.likes = newLikesCount;
    renderPosts();

    try {
      await updateDoc(doc(db, "posts", postId), {
        likes: increment(alreadyLiked ? -1 : 1),
      });
    } catch (error) {
      console.error("Ошибка при обновлении лайка:", error);
    }
  } else if (event.target.classList.contains("edit-btn")) {
    const post = posts.find((p) => p.id === postId);
    if (post) {
      titleInput.value = post.title;
      tagSelect.value = post.tag || "Хобби";
      textInput.value = post.text;
      editingPostId = post.id;
      formHeading.textContent = "Редактирование поста";
      publishBtn.textContent = "Сохранить изменения";
      window.scrollTo({ top: 0, behavior: "smooth" });
      cancelEditBtn.style.display = "inline-block";
    }
  }
});

const cancelEditBtn = document.getElementById("cancelEditBtn");

function resetEditForm() {
  editingPostId = null;
  titleInput.value = "";
  textInput.value = "";
  tagSelect.selectedIndex = 0;
  formHeading.textContent = "Новая запись";
  publishBtn.textContent = "Опубликовать";
  cancelEditBtn.style.display = "none";
}

cancelEditBtn.addEventListener("click", resetEditForm);

// Загружаем посты из сети при открытии страницы
loadPosts();

// --- АВТОРИЗАЦИЯ И МОДАЛЬНОЕ ОКНО ---
const auth = getAuth(app);
const googleProvider = new GoogleAuthProvider();

const authModal = document.getElementById("auth-modal");
const openModalBtn = document.getElementById("open-modal-btn");
const closeModalBtn = document.getElementById("close-modal-btn");

const userInfo = document.getElementById("user-info");
const userName = document.getElementById("user-name");
const userAvatar = document.getElementById("user-avatar");
const authError = document.getElementById("auth-error");

const emailInput = document.getElementById("auth-email");
const passInput = document.getElementById("auth-password");
const nameInput = document.getElementById("reg-name");
const togglePasswordBtn = document.getElementById("toggle-password-btn");

if (passInput && togglePasswordBtn) {
  togglePasswordBtn.addEventListener("click", () => {
    const show = passInput.type === "password";
    passInput.type = show ? "text" : "password";
    togglePasswordBtn.setAttribute("aria-pressed", String(show));
    togglePasswordBtn.setAttribute(
      "aria-label",
      show ? "Скрыть пароль" : "Показать пароль",
    );
  });
}
function resetPasswordVisibility() {
  if (passInput) passInput.type = "password";
  if (togglePasswordBtn) {
    togglePasswordBtn.setAttribute("aria-pressed", "false");
    togglePasswordBtn.setAttribute("aria-label", "Показать пароль");
  }
}
function closeAuthModal() {
  if (authModal) authModal.style.display = "none";
  document.body.style.overflow = "";
  resetPasswordVisibility();
  if (passInput) passInput.value = "";
}

// Открытие и закрытие окна
openModalBtn.addEventListener("click", () => {
  resetPasswordVisibility();
  authModal.style.display = "flex";
  document.body.style.overflow = "hidden";
});
closeModalBtn.addEventListener("click", closeAuthModal);
window.addEventListener("click", (e) => {
  if (e.target === authModal) closeAuthModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && authModal?.style.display === "flex") {
    closeAuthModal();
  }
});

// 1. Словарь понятных ошибок Firebase Auth
function getAuthErrorMessage(errorCode) {
  switch (errorCode) {
    case "auth/network-request-failed":
      return "Ошибка сети. Проверьте интернет или настройки VPN.";
    case "auth/email-already-in-use":
      return "Этот email уже занят. Попробуйте войти.";
    case "auth/invalid-email":
      return "Некорректный формат почты.";
    case "auth/weak-password":
      return "Слишком простой пароль (нужно от 6 символов).";
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "Неверная почта или пароль.";
    case "auth/too-many-requests":
      return "Слишком много попыток. Попробуйте позже.";
    case "auth/popup-closed-by-user":
      return "Окно входа через Google было закрыто.";
    case "auth/popup-blocked":
      return "Браузер заблокировал всплывающее окно. Разрешите их для сайта.";
    case "auth/cancelled-popup-request":
      return "Запрос на вход отменён. Нажмите кнопку ещё раз.";
    case "auth/unauthorized-domain":
      return "Этот домен не добавлен в разрешённые в настройках Firebase.";
    default:
      return "Ошибка: " + errorCode;
  }
}

// 2. Вспомогательная функция с блокировкой кнопки
async function runAuthAction(button, loadingText, action) {
  authError.textContent = "";
  const originalText = button.textContent;
  button.disabled = true;
  button.textContent = loadingText;

  try {
    await action();
  } catch (err) {
    authError.textContent = getAuthErrorMessage(err.code);
  } finally {
    button.disabled = false;
    button.textContent = originalText;
  }
}

// 3. Регистрация по Email и паролю
const registerBtn = document.getElementById("email-reg-btn");
registerBtn.addEventListener("click", () => {
  runAuthAction(registerBtn, "Создание...", async () => {
    const email = emailInput.value.trim();
    const pass = passInput.value;
    const name = nameInput.value.trim() || email.split("@")[0];

    const userCredential = await createUserWithEmailAndPassword(
      auth,
      email,
      pass,
    );
    await updateProfile(userCredential.user, { displayName: name });
    userName.textContent = name;
  });
});

// 4. Вход по Email и паролю
const loginBtn = document.getElementById("email-login-btn");
loginBtn.addEventListener("click", () => {
  runAuthAction(loginBtn, "Вход...", async () => {
    await signInWithEmailAndPassword(
      auth,
      emailInput.value.trim(),
      passInput.value,
    );
  });
});

// 5. Вход через Google
const googleBtn = document.getElementById("google-login-btn");
googleBtn.addEventListener("click", () => {
  runAuthAction(googleBtn, "Ожидание Google...", async () => {
    await signInWithPopup(auth, googleProvider);
  });
});

// Выход
document
  .getElementById("logout-btn")
  .addEventListener("click", () => signOut(auth));

// Список UID администраторов (сюда можно добавить второго админа через запятую)
const ADMIN_UIDS = ["DOUzmm6N1gMYFoIETQR7qSf3coz2"];
const postForm = document.querySelector(".post-form");

// --- ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК (БЛОГ / ПОРТФОЛИО / ЧАТ) ---
const navBtns = document.querySelectorAll(".nav-btn");
const tabContents = document.querySelectorAll(".tab-content");

function openTab(tabName) {
  navBtns.forEach((b) => b.classList.remove("active"));
  tabContents.forEach((t) => (t.style.display = "none"));

  const targetBtn = document.querySelector(`.nav-btn[data-tab="${tabName}"]`);
  const targetTab = document.getElementById(`tab-${tabName}`);

  if (targetBtn) targetBtn.classList.add("active");
  if (targetTab) targetTab.style.display = "block";

  // ЗАПУСК ОБЩЕГО ЧАТА ПРИ ОТКРЫТИИ ВКЛАДКИ "ЧАТ"
  if (tabName === "chat") {
    switchChatRoom("general");
  }

  // Записываем вкладку в адресную строку (#blog, #portfolio, #chat)
  if (window.location.hash !== `#${tabName}`) {
    window.location.hash = tabName;
  }
}

navBtns.forEach((btn) => {
  btn.addEventListener("click", () => {
    openTab(btn.dataset.tab);
  });
});

// Проверка вкладки при загрузке/обновлении страницы и кнопке "Назад"
function syncTabWithHash() {
  const hash = window.location.hash.replace("#", "");
  const validTabs = ["blog", "portfolio", "chat"];
  const tabToOpen = validTabs.includes(hash) ? hash : "blog";
  openTab(tabToOpen);
}

window.addEventListener("DOMContentLoaded", syncTabWithHash);
window.addEventListener("hashchange", syncTabWithHash);

// --- ЛОГИКА РАЗДЕЛА «ПОРТФОЛИО» ---
const portfolioGrid = document.getElementById("portfolio-grid");
const addProjBtn = document.getElementById("add-project-btn");

function compressImage(file, maxWidth = 800, quality = 0.75) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = (event) => {
      const img = new Image();
      img.src = event.target.result;
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.onerror = (err) => reject(err);
    };
    reader.onerror = (err) => reject(err);
  });
}

let editingProjectId = null;
let selectedProjectFiles = [];
let existingProjectImages = [];

const cancelProjBtn = document.getElementById("cancel-project-btn");
const projFileInput = document.getElementById("proj-file");
const filesPreviewContainer = document.getElementById("proj-files-preview");

function renderFilesPreview() {
  if (!filesPreviewContainer) return;
  filesPreviewContainer.innerHTML = "";

  // 1. Уже сохранённые картинки (при редактировании карточки)
  existingProjectImages.forEach((src, index) => {
    const item = document.createElement("div");
    item.className = "preview-thumb";
    item.innerHTML = `<img src="${src}" alt="Фото"><button type="button" class="remove-thumb" title="Удалить">×</button>`;
    item.querySelector(".remove-thumb").addEventListener("click", () => {
      existingProjectImages.splice(index, 1);
      renderFilesPreview();
    });
    filesPreviewContainer.appendChild(item);
  });

  // 2. Новые выбранные файлы с компьютера
  selectedProjectFiles.forEach((file, index) => {
    const item = document.createElement("div");
    item.className = "preview-thumb";
    const url = URL.createObjectURL(file);
    item.innerHTML = `<img src="${url}" alt="${file.name}"><button type="button" class="remove-thumb" title="Удалить">×</button>`;
    item.querySelector(".remove-thumb").addEventListener("click", () => {
      URL.revokeObjectURL(url);
      selectedProjectFiles.splice(index, 1);
      renderFilesPreview();
    });
    filesPreviewContainer.appendChild(item);
  });
}

if (projFileInput) {
  projFileInput.addEventListener("change", () => {
    if (projFileInput.files && projFileInput.files.length > 0) {
      const total =
        existingProjectImages.length +
        selectedProjectFiles.length +
        projFileInput.files.length;
      if (total > 5) {
        alert(
          "Максимум 5 изображений на один проект (ограничение базы данных)",
        );
      } else {
        selectedProjectFiles.push(...Array.from(projFileInput.files));
        renderFilesPreview();
      }
      projFileInput.value = "";
    }
  });
}

function normalizeUrl(raw) {
  const trimmed = (raw || "").trim();
  if (!trimmed) return "";
  return trimmed.startsWith("http") ? trimmed : `https://${trimmed}`;
}

function resetPortfolioForm() {
  editingProjectId = null;
  selectedProjectFiles = [];
  existingProjectImages = [];
  document.getElementById("proj-title").value = "";
  document.getElementById("proj-img").value = "";
  if (projFileInput) projFileInput.value = "";
  if (filesPreviewContainer) filesPreviewContainer.innerHTML = "";
  document.getElementById("proj-link").value = "";
  const githubInput = document.getElementById("proj-github");
  if (githubInput) githubInput.value = "";
  document.getElementById("proj-desc").value = "";
  const projCategoryEl = document.getElementById("proj-category");
  if (projCategoryEl) projCategoryEl.value = "Сайты";
  if (addProjBtn) addProjBtn.textContent = "Добавить проект";
  if (cancelProjBtn) cancelProjBtn.style.display = "none";
}

if (cancelProjBtn) {
  cancelProjBtn.addEventListener("click", resetPortfolioForm);
}

if (addProjBtn) {
  addProjBtn.addEventListener("click", async () => {
    const title = document.getElementById("proj-title").value.trim();
    const imgUrl = document.getElementById("proj-img").value.trim();
    const link = normalizeUrl(document.getElementById("proj-link").value);
    const githubInput = document.getElementById("proj-github");
    const github = normalizeUrl(githubInput ? githubInput.value : "");
    const desc = document.getElementById("proj-desc").value.trim();
    const category =
      document.getElementById("proj-category")?.value || "Другое";

    if (!title || !desc) return alert("Заполните название и описание проекта");

    const finalImages = [...existingProjectImages];
    if (imgUrl && !finalImages.includes(imgUrl)) {
      finalImages.push(imgUrl);
    }

    for (const file of selectedProjectFiles) {
      try {
        const compressed = await compressImage(file);
        finalImages.push(compressed);
      } catch (e) {
        return alert(`Не удалось обработать файл: ${file.name}`);
      }
    }

    const mainImg = finalImages[0] || "";

    if (editingProjectId) {
      await updateDoc(doc(db, "portfolio", editingProjectId), {
        title,
        category,
        img: mainImg,
        images: finalImages,
        link,
        github,
        desc,
      });
    } else {
      await addDoc(collection(db, "portfolio"), {
        title,
        category,
        img: mainImg,
        images: finalImages,
        link,
        github,
        desc,
        createdAt: serverTimestamp(),
      });
    }

    resetPortfolioForm();
    loadPortfolio(true);
  });
}
function attachImageFallback(imgEl, label = "Нет превью") {
  if (!imgEl) return;

  const getFallback = () => {
    const parent = imgEl.parentElement;
    if (!parent) return null;
    let box = parent.querySelector(".no-preview");
    if (!box) {
      box = document.createElement("div");
      box.className = "no-preview";
      box.textContent = label;
      imgEl.insertAdjacentElement("afterend", box);
    }
    return box;
  };

  imgEl.addEventListener("error", () => {
    imgEl.style.display = "none";
    const box = getFallback();
    if (box) box.style.display = "flex";
  });

  imgEl.addEventListener("load", () => {
    imgEl.style.display = "block";
    const box = imgEl.parentElement?.querySelector(".no-preview");
    if (box) box.style.display = "none";
  });

  if (imgEl.complete && imgEl.naturalWidth === 0) {
    imgEl.dispatchEvent(new Event("error"));
  }
}
let activePortfolioCategory = "all";
let lastPortfolioIsAdmin = false;

document.addEventListener("click", (e) => {
  const btn = e.target.closest("#portfolio-filters .filter-btn");
  if (!btn) return;

  activePortfolioCategory = btn.dataset.category || "all";
  document
    .querySelectorAll("#portfolio-filters .filter-btn")
    .forEach((b) => b.classList.remove("active"));
  btn.classList.add("active");
  loadPortfolio(lastPortfolioIsAdmin);
});

async function loadPortfolio(isAdmin = false) {
  lastPortfolioIsAdmin = isAdmin;
  if (!portfolioGrid) return;
  const q = query(collection(db, "portfolio"));
  const snapshot = await getDocs(q);
  portfolioGrid.innerHTML = "";

  snapshot.forEach((docSnap) => {
    const item = docSnap.data();
    const itemCategory = item.category || "Другое";
    if (
      activePortfolioCategory !== "all" &&
      itemCategory !== activePortfolioCategory
    ) {
      return;
    }

    const validImages = (
      Array.isArray(item.images) && item.images.length > 0
        ? item.images
        : item.img
          ? [item.img]
          : []
    ).filter(
      (src) =>
        src &&
        !src.includes("placehold.co") &&
        !src.startsWith("data:image/svg+xml"),
    );

    const card = document.createElement("div");
    card.className = "project-card";

    const mediaHtml =
      validImages.length > 0
        ? `<div class="project-media">
           <img src="${validImages[0]}" alt="${item.title}" class="project-main-img">
           ${
             validImages.length > 1
               ? `
             <div class="project-gallery-dots">
               ${validImages.map((src, i) => `<button type="button" class="gallery-dot ${i === 0 ? "active" : ""}" data-src="${src}">${i + 1}</button>`).join("")}
             </div>`
               : ""
           }
         </div>`
        : `<div class="no-preview">Нет превью</div>`;

    card.innerHTML = `
      ${mediaHtml}
           <div class="project-card-body">
        <span class="post-tag-badge">${itemCategory}</span>
        <h3>${item.title}</h3>
       <p>${formatTextWithLinks(item.desc)}</p>
                ${
                  item.link || item.github
                    ? `<div class="project-actions">
                ${item.link ? `<a href="${item.link}" target="_blank" rel="noopener noreferrer" class="project-link">Открыть проект →</a>` : ""}
                ${item.github ? `<a href="${item.github}" target="_blank" rel="noopener noreferrer" class="project-github-link">&lt;/&gt; GitHub</a>` : ""}
              </div>`
                    : ""
                }
        ${
          isAdmin
            ? `<div class="project-admin-actions">
                <button type="button" class="edit-btn">Редактировать</button>
                <button type="button" class="delete-btn">Удалить</button>
              </div>`
            : ""
        }
      </div>
    `;
    attachImageFallback(card.querySelector(".project-main-img"));

    // Переключение фото в галерее карточки
    if (validImages.length > 1) {
      const mainImgEl = card.querySelector(".project-main-img");
      card.querySelectorAll(".gallery-dot").forEach((dot) => {
        dot.addEventListener("click", () => {
          mainImgEl.src = dot.dataset.src;
          card
            .querySelectorAll(".gallery-dot")
            .forEach((d) => d.classList.remove("active"));
          dot.classList.add("active");
        });
      });
    }

    if (isAdmin) {
      card.querySelector(".edit-btn").addEventListener("click", () => {
        editingProjectId = docSnap.id;
        selectedProjectFiles = [];
        existingProjectImages = [...validImages];
        document.getElementById("proj-title").value = item.title || "";
        document.getElementById("proj-img").value = "";
        document.getElementById("proj-link").value = item.link || "";
        const githubInput = document.getElementById("proj-github");
        if (githubInput) githubInput.value = item.github || "";
        document.getElementById("proj-desc").value = item.desc || "";
        const projCategoryEl = document.getElementById("proj-category");
        if (projCategoryEl) projCategoryEl.value = item.category || "Другое";

        renderFilesPreview();
        if (addProjBtn) addProjBtn.textContent = "Сохранить изменения";
        if (cancelProjBtn) cancelProjBtn.style.display = "inline-block";
        document
          .getElementById("portfolio-form")
          .scrollIntoView({ behavior: "smooth" });
      });

      card.querySelector(".delete-btn").addEventListener("click", async () => {
        if (confirm("Удалить этот проект?")) {
          await deleteDoc(doc(db, "portfolio", docSnap.id));
          if (editingProjectId === docSnap.id) resetPortfolioForm();
          loadPortfolio(true);
        }
      });
    }
    card.style.cursor = "pointer";
    card.addEventListener("click", (e) => {
      if (e.target.closest("a, button")) return;
      openProjectModal(item, validImages);
    });

    portfolioGrid.appendChild(card);
  });
}
function openProjectModal(item, validImages) {
  const modal = document.getElementById("project-modal");
  const mediaBox = document.getElementById("project-modal-media");
  const titleEl = document.getElementById("project-modal-title");
  const descEl = document.getElementById("project-modal-desc");
  const linksEl = document.getElementById("project-modal-links");
  if (!modal) return;

  titleEl.textContent = item.title || "";
  descEl.textContent = item.desc || "";

  if (validImages.length > 0) {
    mediaBox.style.display = "block";
    mediaBox.innerHTML = `
      <img src="${validImages[0]}" alt="${item.title || ""}" id="modal-main-img">
      ${
        validImages.length > 1
          ? `<div class="project-gallery-dots">
              ${validImages
                .map(
                  (src, i) =>
                    `<button type="button" class="gallery-dot ${i === 0 ? "active" : ""}" data-src="${src}">${i + 1}</button>`,
                )
                .join("")}
            </div>`
          : ""
      }
    `;

    attachImageFallback(document.getElementById("modal-main-img"));

    mediaBox.querySelectorAll(".gallery-dot").forEach((dot) => {
      dot.addEventListener("click", () => {
        document.getElementById("modal-main-img").src = dot.dataset.src;
        mediaBox
          .querySelectorAll(".gallery-dot")
          .forEach((d) => d.classList.remove("active"));
        dot.classList.add("active");
      });
    });
  } else {
    mediaBox.style.display = "none";
    mediaBox.innerHTML = "";
  }

  linksEl.style.display = item.link || item.github ? "grid" : "none";
  linksEl.innerHTML = `
    ${item.link ? `<a href="${item.link}" target="_blank" rel="noopener noreferrer" class="project-link">Открыть проект →</a>` : ""}
    ${item.github ? `<a href="${item.github}" target="_blank" rel="noopener noreferrer" class="project-github-link">&lt;/&gt; GitHub</a>` : ""}
  `;

  modal.style.display = "flex";
  document.body.style.overflow = "hidden";
}

const projectModal = document.getElementById("project-modal");
const closeProjectModalBtn = document.getElementById("close-project-modal");

function closeProjectModal() {
  if (!projectModal) return;
  projectModal.style.display = "none";
  document.body.style.overflow = "";
}

if (closeProjectModalBtn && projectModal) {
  closeProjectModalBtn.addEventListener("click", closeProjectModal);
  projectModal.addEventListener("click", (e) => {
    if (e.target === projectModal) closeProjectModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && projectModal.style.display === "flex") {
      closeProjectModal();
    }
  });
}

// --- ЛОГИКА ЖИВОГО ЧАТА ---
const chatMessages = document.getElementById("chat-messages");
const chatForm = document.getElementById("chat-form");
const chatInput = document.getElementById("chat-input");
const sendChatBtn = document.getElementById("send-chat-btn");
const chatLoginHint = document.getElementById("chat-login-hint");

let currentChatUser = null;
let isChatAdmin = false;
let unsubscribeChat = null;
let unsubscribeRooms = null;
let currentRoomId = "general";
let userRoomsMap = {};

// Вспомогательная функция для управления видимостью элементов
const setDisplay = (elOrSelector, show, type = "block") => {
  const el =
    typeof elOrSelector === "string"
      ? document.querySelector(elOrSelector)
      : elOrSelector;
  if (el) el.style.display = show ? type : "none";
};

// Единый обработчик статуса входа (заменяет 3 старых блока)
onAuthStateChanged(auth, (user) => {
  const isLoggedIn = Boolean(user);
  const isAdmin = Boolean(user && ADMIN_UIDS.includes(user.uid));

  // 1. Общие переменные состояния
  currentChatUser = user;
  isChatAdmin = isAdmin;

  // 2. Шапка и модальное окно входа
  const authBox =
    document.getElementById("auth-section") ||
    document.querySelector(".auth-section");
  setDisplay(authBox, !isLoggedIn);
  setDisplay(
    typeof openModalBtn !== "undefined" ? openModalBtn : null,
    !isLoggedIn,
  );
  setDisplay(
    typeof userInfo !== "undefined" ? userInfo : null,
    isLoggedIn,
    "flex",
  );

  if (isLoggedIn && typeof authModal !== "undefined") {
    setDisplay(authModal, false);
  }

  if (isLoggedIn) {
    if (typeof userName !== "undefined" && userName) {
      userName.textContent = user.displayName || user.email;
    }
    if (typeof userAvatar !== "undefined" && userAvatar) {
      userAvatar.src =
        user.photoURL ||
        `https://ui-avatars.com{encodeURIComponent(user.displayName || user.email)}`;
    }
  } else if (typeof userAvatar !== "undefined" && userAvatar) {
    userAvatar.src = "";
  }

  // 3. Админ-панели (Блог и Портфолио)
  setDisplay("#adminPanel", isAdmin);
  setDisplay("#portfolio-form", isAdmin);

  if (typeof loadPortfolio === "function") {
    loadPortfolio(isAdmin);
  }

  // 4. Чат и сообщества
  setDisplay(
    typeof chatForm !== "undefined" ? chatForm : null,
    isLoggedIn,
    "flex",
  );
  setDisplay(
    typeof chatLoginHint !== "undefined" ? chatLoginHint : null,
    !isLoggedIn,
  );
  setDisplay("#chat-rooms-controls", isLoggedIn, "flex");

  if (isLoggedIn) {
    if (typeof startRoomsListener === "function") startRoomsListener();
  } else {
    if (typeof unsubscribeRooms === "function" && unsubscribeRooms) {
      unsubscribeRooms();
      unsubscribeRooms = null;
    }
    userRoomsMap = {};
  }

  if (typeof switchChatRoom === "function") {
    switchChatRoom("general");
  }
});

// Путь к коллекции сообщений текущей комнаты
function getMessagesCollectionRef(roomId) {
  return roomId === "general"
    ? collection(db, "chat")
    : collection(db, "rooms", roomId, "messages");
}

// Переключение между Общим чатом и закрытыми сообществами
function switchChatRoom(roomId) {
  currentRoomId = roomId;
  const titleEl = document.getElementById("chat-header-title");
  const ownerPanel = document.getElementById("room-owner-panel");
  const backToGeneralBtn = document.getElementById("back-to-general-btn");
  const modeGeneralBtn = document.getElementById("mode-general-btn");
  const modeCommunitiesBtn = document.getElementById("mode-communities-btn");
  const chatForm = document.getElementById("chat-form");
  const communitiesSection = document.getElementById("communities-section");
  const messagesContainer = document.getElementById("chat-messages");
  const leaveRoomBtn = document.getElementById("leave-room-btn");
  const deleteRoomBtn = document.getElementById("delete-room-btn");

  // 1. РЕЖИМ: ОБЩИЙ ЧАТ
  if (roomId === "general") {
    if (titleEl) titleEl.textContent = "💬 Общий чат";
    if (ownerPanel) ownerPanel.style.display = "none";
    if (leaveRoomBtn) leaveRoomBtn.style.display = "none";
    if (deleteRoomBtn) deleteRoomBtn.style.display = "none";
    if (backToGeneralBtn) backToGeneralBtn.style.display = "none";
    if (communitiesSection) communitiesSection.style.display = "none";
    if (chatForm && currentChatUser) chatForm.style.display = "flex";

    modeGeneralBtn?.classList.add("active");
    modeCommunitiesBtn?.classList.remove("active");

    // 2. РЕЖИМ: ВКЛАДКА "СООБЩЕСТВА" (комната ещё не выбрана)
  } else if (roomId === "communities") {
    if (titleEl) titleEl.textContent = "🔒 👥 ";
    if (ownerPanel) ownerPanel.style.display = "none";
    if (backToGeneralBtn) backToGeneralBtn.style.display = "inline-block";
    if (communitiesSection) communitiesSection.style.display = "flex";
    if (chatForm) chatForm.style.display = "none";

    modeGeneralBtn?.classList.remove("active");
    modeCommunitiesBtn?.classList.add("active");

    if (messagesContainer) {
      messagesContainer.innerHTML =
        '<div class="empty-chat-hint">Выберите комнату из списка</div>';
    }

    // 3. РЕЖИМ: ОТКРЫТА КОНКРЕТНАЯ ЗАКРЫТАЯ КОМНАТА
  } else {
    const room = userRoomsMap[roomId];
    const roomName = room ? room.name : "Комната";

    if (titleEl) titleEl.textContent = `🔒 👥 ${roomName}`;
    if (backToGeneralBtn) backToGeneralBtn.style.display = "inline-block";
    if (communitiesSection) communitiesSection.style.display = "flex";

    modeGeneralBtn?.classList.remove("active");
    modeCommunitiesBtn?.classList.add("active");

    const isOwner = Boolean(
      room && currentChatUser && room.ownerId === currentChatUser.uid,
    );

    if (deleteRoomBtn) {
      deleteRoomBtn.style.display = isOwner ? "inline-flex" : "none";
    }

    if (leaveRoomBtn) {
      leaveRoomBtn.style.display = !isOwner && room ? "inline-flex" : "none";
    }

    if (ownerPanel) {
      ownerPanel.style.display = isOwner ? "flex" : "none";

      if (isOwner) {
        const codeEl = document.getElementById("current-room-code");
        if (codeEl) codeEl.textContent = room.inviteCode || "—";
        renderJoinRequests(roomId, room.requests || []);
        if (isOwner) {
          const codeEl = document.getElementById("current-room-code");
          if (codeEl) codeEl.textContent = room.inviteCode || "—";
          renderJoinRequests(roomId, room.requests || []);
          const copyLinkBtn = document.getElementById("copy-room-link-btn");
          if (copyLinkBtn) {
            copyLinkBtn.onclick = () => {
              const url = new URL(
                window.location.origin + window.location.pathname,
              );
              url.searchParams.set("room", roomId);
              if (room.password) {
                url.searchParams.set("pass", room.password);
              }
              navigator.clipboard
                .writeText(url.toString())
                .then(() => {
                  const oldText = copyLinkBtn.textContent;
                  copyLinkBtn.textContent = "✅";
                  setTimeout(() => {
                    copyLinkBtn.textContent = oldText;
                  }, 2000);
                })
                .catch(() => {
                  prompt("Скопируйте ссылку вручную:", url.toString());
                });
            };
          }
        }
      }
    }
    document.querySelectorAll(".room-item").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.roomId === roomId);
    });

    // ПРОВЕРКА ДОСТУПА ПО ПАРОЛЮ (владельцу пароль вводить не нужно)
    const isUnlocked =
      isOwner || sessionStorage.getItem(`unlocked_${roomId}`) === "true";

    if (room && room.password && !isUnlocked) {
      if (chatForm) chatForm.style.display = "none";
      if (typeof unsubscribeChat === "function") unsubscribeChat();

      if (messagesContainer) {
        messagesContainer.innerHTML = `
          <div class="empty-chat-hint">
            Эта комната защищена паролем.<br>
            <a href="#" id="enterPasswordLink" class="password-link">🔑 Ввести пароль для входа</a>
          </div>
        `;

        const passLink = document.getElementById("enterPasswordLink");
        if (passLink) {
          passLink.addEventListener("click", (e) => {
            e.preventDefault();
            promptRoomPassword(roomId, room.password);
          });
        }
      }
      return; // Останавливаем функцию, чтобы не загружать сообщения до ввода пароля
    }

    // Если пароль не нужен или уже введён — открываем чат и грузим сообщения
    if (chatForm && currentChatUser) chatForm.style.display = "flex";
    if (messagesContainer) {
      messagesContainer.innerHTML =
        '<div class="empty-chat-hint">Загрузка сообщений...</div>';
    }
  }

  if (roomId === "communities") {
    unsubscribeChat();
  } else {
    startMessagesListener(roomId);
  }
}

async function promptRoomPassword(roomId, correctPassword) {
  const userInput = prompt("Введите пароль для доступа в закрытую комнату:");
  if (userInput === null) return;

  if (userInput === correctPassword) {
    sessionStorage.setItem(`unlocked_${roomId}`, "true");
    if (currentChatUser) {
      try {
        await updateDoc(doc(db, "rooms", roomId), {
          members: arrayUnion(currentChatUser.uid),
        });
      } catch (e) {
        console.error("Не удалось добавить в участники:", e);
      }
    }
    switchChatRoom(roomId);
  } else {
    alert("❌ Неверный пароль. Попробуйте ещё раз.");
  }
}

// --- ОБРАБОТЧИКИ КНОПОК (вынесены наружу, срабатывают 1 раз) ---
document.getElementById("mode-general-btn")?.addEventListener("click", () => {
  switchChatRoom("general");
});
document
  .getElementById("mode-communities-btn")
  ?.addEventListener("click", () => {
    switchChatRoom("communities");
  });

document
  .getElementById("back-to-general-btn")
  ?.addEventListener("click", () => {
    switchChatRoom("general");
  });
// Выход из комнаты (для участников)
document
  .getElementById("leave-room-btn")
  ?.addEventListener("click", async () => {
    if (
      !currentRoomId ||
      currentRoomId === "general" ||
      currentRoomId === "communities"
    )
      return;
    if (!currentChatUser) return;

    const room = userRoomsMap[currentRoomId];
    const roomName = room?.name || "эту комнату";
    if (!confirm(`Вы действительно хотите выйти из сообщества «${roomName}»?`))
      return;

    try {
      await updateDoc(doc(db, "rooms", currentRoomId), {
        members: arrayRemove(currentChatUser.uid),
      });
      switchChatRoom("communities");
    } catch (err) {
      console.error("Ошибка при выходе из комнаты:", err);
      alert("Не удалось выйти из комнаты.");
    }
  });

// Удаление комнаты (для создателя)
document
  .getElementById("delete-room-btn")
  ?.addEventListener("click", async () => {
    if (
      !currentRoomId ||
      currentRoomId === "general" ||
      currentRoomId === "communities"
    )
      return;
    if (!currentChatUser) return;

    const room = userRoomsMap[currentRoomId];
    if (!room || room.ownerId !== currentChatUser.uid) return;

    if (
      !confirm(
        `Удалить сообщество «${room.name}» навсегда? Все участники потеряют к нему доступ.`,
      )
    )
      return;

    try {
      await deleteDoc(doc(db, "rooms", currentRoomId));
      switchChatRoom("communities");
    } catch (err) {
      console.error("Ошибка при удалении комнаты:", err);
      alert(
        "Не удалось удалить комнату. Проверьте правила безопасности Firebase.",
      );
    }
  });
// --- ЗАГРУЗКА СПИСКА КОМНАТ ПОЛЬЗОВАТЕЛЯ ---
function startRoomsListener() {
  if (!currentChatUser) return;
  if (typeof unsubscribeRooms === "function" && unsubscribeRooms) {
    unsubscribeRooms();
  }

  const roomsQuery = query(
    collection(db, "rooms"),
    where("members", "array-contains", currentChatUser.uid),
  );

  unsubscribeRooms = onSnapshot(roomsQuery, (snapshot) => {
    userRoomsMap = {};
    const roomListEl = document.getElementById("room-list");
    if (!roomListEl) return;

    roomListEl.innerHTML = "";

    if (snapshot.empty) {
      roomListEl.innerHTML =
        '<div class="empty-rooms-hint">У вас пока нет комнат. Создайте свою или вступите по коду.</div>';
      return;
    }

    snapshot.forEach((docSnap) => {
      const roomData = docSnap.data();
      const roomId = docSnap.id;
      userRoomsMap[roomId] = roomData;

      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "room-item";
      if (currentRoomId === roomId) btn.classList.add("active");
      btn.dataset.roomId = roomId;
      const roomTitle = roomData.name || "Без названия";
      btn.innerHTML = `<span class="room-lock">🔒</span><span class="room-name-text"></span>`;
      btn.querySelector(".room-name-text").textContent = roomTitle;

      btn.addEventListener("click", () => {
        switchChatRoom(roomId);
      });

      roomListEl.appendChild(btn);
    });

    if (
      currentRoomId !== "general" &&
      currentRoomId !== "communities" &&
      userRoomsMap[currentRoomId]
    ) {
      const activeRoom = userRoomsMap[currentRoomId];
      if (activeRoom.ownerId === currentChatUser.uid) {
        renderJoinRequests(currentRoomId, activeRoom.requests || []);
      }
    }
  });
  checkInviteLink();
}

// Слушатель сообщений выбранной комнаты
function formatChatDateLabel(dateObj) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const msgDay = new Date(
    dateObj.getFullYear(),
    dateObj.getMonth(),
    dateObj.getDate(),
  );
  const diffDays = Math.round((today - msgDay) / (1000 * 60 * 60 * 24));

  if (diffDays === 0) return "Сегодня";
  if (diffDays === 1) return "Вчера";

  return dateObj.toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
    ...(dateObj.getFullYear() !== now.getFullYear() ? { year: "numeric" } : {}),
  });
}
function formatChatText(raw = "") {
  const escaped = String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

  const withLinks = escaped.replace(/https?:\/\/[^\s<>"']+/g, (url) => {
    const cleanUrl = url.replace(/[.,!?;:)]+$/, "");
    const tail = url.slice(cleanUrl.length);
    return `<a class="chat-link" href="${cleanUrl}" target="_blank" rel="noopener noreferrer">${cleanUrl}</a>${tail}`;
  });

  return withLinks.replace(/\n/g, "<br>");
}

function startMessagesListener(roomId) {
  const chatMessages = document.getElementById("chat-messages");
  if (unsubscribeChat) unsubscribeChat();

  const chatQuery = query(
    getMessagesCollectionRef(roomId),
    orderBy("createdAt"),
  );

  unsubscribeChat = onSnapshot(chatQuery, (snapshot) => {
    chatMessages.innerHTML = "";

    if (snapshot.empty) {
      chatMessages.innerHTML =
        '<div class="empty-chat-hint">Сообщений пока нет. Напишите первым!</div>';
      return;
    }

    let lastDateLabel = null;

    snapshot.forEach((docSnap) => {
      const msg = docSnap.data();
      const isOwn = currentChatUser && msg.uid === currentChatUser.uid;
      const room = userRoomsMap[roomId];
      const isRoomOwner =
        roomId !== "general" &&
        room &&
        currentChatUser &&
        room.ownerId === currentChatUser.uid;

      const dateObj =
        msg.createdAt && typeof msg.createdAt.toDate === "function"
          ? msg.createdAt.toDate()
          : new Date();

      // Вставляем разделитель даты («Сегодня», «Вчера» или дату), если начался новый день
      const currentDateLabel = formatChatDateLabel(dateObj);
      if (currentDateLabel !== lastDateLabel) {
        const dateBadge = document.createElement("div");
        dateBadge.className = "chat-date-divider";
        dateBadge.innerHTML = `<span>${currentDateLabel}</span>`;
        chatMessages.appendChild(dateBadge);
        lastDateLabel = currentDateLabel;
      }

      const timeStr = dateObj.toLocaleTimeString("ru-RU", {
        hour: "2-digit",
        minute: "2-digit",
      });

      const canDelete = isChatAdmin || isOwn || isRoomOwner;
      const authorName = msg.author || "Участник";
      const firstLetter = authorName.trim().charAt(0).toUpperCase();
      const avatarHtml = msg.photoURL
        ? `<img class="chat-msg-avatar" src="${msg.photoURL}" alt="" />`
        : `<div class="chat-msg-avatar fallback">${firstLetter}</div>`;

      const rowDiv = document.createElement("div");
      rowDiv.className = `chat-msg-row ${isOwn ? "own" : "incoming"} ${canDelete ? "can-select" : ""}`;
      rowDiv.dataset.id = docSnap.id;

      rowDiv.innerHTML = `
        ${canDelete ? `<div class="msg-select-circle" title="Выбрать"></div>` : ""}
        ${!isOwn ? avatarHtml : ""}
        <div class="chat-msg ${isOwn ? "own" : ""}">
          ${!isOwn ? `<div class="chat-msg-author">${authorName}</div>` : ""}
          ${msg.image ? `<img class="chat-msg-image" src="${msg.image}" alt="Фото" />` : ""}
          ${msg.audio ? `<audio class="chat-msg-audio" controls src="${msg.audio}"></audio>` : ""}
          <div class="chat-msg-body">
            <span class="chat-msg-text"></span>
            <span class="chat-msg-time">${timeStr}</span>
          </div>
        </div>
      `;

      const textEl = rowDiv.querySelector(".chat-msg-text");
      if (textEl) {
        if (msg.text) {
          textEl.innerHTML = formatChatText(msg.text);
        } else {
          textEl.remove();
        }
      }

      if (canDelete) {
        // Обязательно создаём кружок выбора, если его ещё нет в строке
        let circle = rowDiv.querySelector(".msg-select-circle");
        if (!circle) {
          circle = document.createElement("span");
          circle.className = "msg-select-circle";
          rowDiv.prepend(circle);
        }

        // Правая кнопка мыши (ПК) -> открывает пустые кружки ○
        rowDiv.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          e.stopPropagation();
          const chatBox = document.getElementById("chat-messages");
          if (!chatBox) return;

          if (!chatBox.classList.contains("multi-selection-mode")) {
            enableMultiSelectionMode();
          } else {
            toggleMessageSelection(rowDiv);
          }
        });

        // Долгое нажатие на телефоне (500 мс) -> открывает пустые кружки ○
        let pressTimer = null;
        rowDiv.addEventListener(
          "touchstart",
          () => {
            pressTimer = setTimeout(() => {
              const chatBox = document.getElementById("chat-messages");
              if (
                chatBox &&
                !chatBox.classList.contains("multi-selection-mode")
              ) {
                enableMultiSelectionMode();
              }
            }, 500);
          },
          { passive: true },
        );

        rowDiv.addEventListener("touchend", () => clearTimeout(pressTimer));
        rowDiv.addEventListener("touchmove", () => clearTimeout(pressTimer));

        // Классический левый клик:
        // - Когда кружки скрыты -> не мешает выделять и копировать текст
        // - Когда кружки открыты -> отмечает/снимает сообщение или диапазон через Shift
        rowDiv.addEventListener("click", (e) => {
          const chatBox = document.getElementById("chat-messages");
          if (!chatBox || !chatBox.classList.contains("multi-selection-mode"))
            return;
          if (e.target.closest("audio") || e.target.closest("a")) return;

          if (e.shiftKey && window.lastSelectedMsgRow) {
            const allRows = Array.from(
              document.querySelectorAll(
                "#chat-messages .chat-msg-row:has(.msg-select-circle)",
              ),
            );
            const start = allRows.indexOf(window.lastSelectedMsgRow);
            const end = allRows.indexOf(rowDiv);
            if (start !== -1 && end !== -1) {
              const [from, to] = start < end ? [start, end] : [end, start];
              for (let i = from; i <= to; i++) {
                allRows[i].classList.add("multi-selected");
              }
              updateSelectionUI();
              return;
            }
          }

          toggleMessageSelection(rowDiv);
          window.lastSelectedMsgRow = rowDiv.classList.contains(
            "multi-selected",
          )
            ? rowDiv
            : null;
        });
      }

      chatMessages.appendChild(rowDiv);
    });
    chatMessages.scrollTop = chatMessages.scrollHeight;
  });
}
// Отрисовка заявок на вступление для создателя комнаты
function renderJoinRequests(roomId, requests) {
  const listEl = document.getElementById("room-requests-list");
  if (!listEl) return;
  if (!requests.length) {
    listEl.innerHTML =
      "<small style='opacity:0.6'>Новых заявок на вступление нет</small>";
    return;
  }

  listEl.innerHTML = "<strong>Заявки на вступление:</strong>";
  requests.forEach((req) => {
    const item = document.createElement("div");
    item.className = "room-request-item";
    item.innerHTML = `
      <span>${req.name || "Участник"}</span>
      <div>
        <button type="button" class="req-approve-btn">Принять</button>
        <button type="button" class="req-reject-btn">Отклонить</button>
      </div>
    `;

    item
      .querySelector(".req-approve-btn")
      .addEventListener("click", async () => {
        await updateDoc(doc(db, "rooms", roomId), {
          members: arrayUnion(req.uid),
          requests: arrayRemove(req),
        });
      });

    item
      .querySelector(".req-reject-btn")
      .addEventListener("click", async () => {
        await updateDoc(doc(db, "rooms", roomId), {
          requests: arrayRemove(req),
        });
      });

    listEl.appendChild(item);
  });
}

// Кнопки управления комнатами

const createPanel = document.getElementById("create-room-panel");
const joinPanel = document.getElementById("join-room-panel");
const toggleCreateBtn = document.getElementById("toggle-create-room-btn");

toggleCreateBtn?.addEventListener("click", () => {
  const isOpening = createPanel.style.display === "none";
  createPanel.style.display = isOpening ? "flex" : "none";
  joinPanel.style.display = "none";

  // Если панель открывается — делаем кнопку тёмной (добавляем btn-outline), если закрывается — возвращаем зелёный цвет
  toggleCreateBtn.classList.toggle("btn-outline", isOpening);
});

document
  .getElementById("toggle-join-room-btn")
  ?.addEventListener("click", () => {
    joinPanel.style.display =
      joinPanel.style.display === "none" ? "flex" : "none";
    createPanel.style.display = "none";

    // Возвращаем зелёную подсветку кнопке "+ Создать", если переключились на "Вступить"
    toggleCreateBtn?.classList.remove("btn-outline");
  });

document
  .getElementById("cancel-create-room-btn")
  ?.addEventListener("click", () => {
    createPanel.style.display = "none";

    // Возвращаем зелёную подсветку при нажатии "Отмена"
    toggleCreateBtn?.classList.remove("btn-outline");
  });

document
  .getElementById("cancel-join-room-btn")
  ?.addEventListener("click", () => {
    joinPanel.style.display = "none";
  });

// Создание новой закрытой комнаты
document
  .getElementById("confirm-create-room-btn")
  ?.addEventListener("click", async () => {
    if (!currentChatUser) return;
    const nameInput = document.getElementById("new-room-name");
    const roomName = nameInput.value.trim();
    if (!roomName) return;

    const inviteCode = Math.random().toString(36).substring(2, 8).toUpperCase();

    const newRoomRef = await addDoc(collection(db, "rooms"), {
      name: roomName,
      ownerId: currentChatUser.uid,
      inviteCode,
      members: [currentChatUser.uid],
      requests: [],
      createdAt: serverTimestamp(),
    });

    nameInput.value = "";
    createPanel.style.display = "none";
    currentRoomId = newRoomRef.id;
    swetchChatRoom(newRoomRef.id);
  });

// Подача заявки на вступление по коду
document
  .getElementById("confirm-join-room-btn")
  ?.addEventListener("click", async () => {
    if (!currentChatUser) return;
    const codeInput = document.getElementById("join-room-code");
    const code = codeInput.value.trim().toUpperCase();
    if (!code) return;

    const q = query(collection(db, "rooms"), where("inviteCode", "==", code));
    const snap = await getDocs(q);

    if (snap.empty) {
      alert("Сообщество с таким кодом не найдено.");
      return;
    }

    const roomDoc = snap.docs[0];
    const roomData = roomDoc.data();
    // --- ОЖИВЛЕНИЕ КНОПОК: ЭМОДЗИ, СКРЕПКА, МИКРОФОН И ПЕРЕКЛЮЧЕНИЕ ОТПРАВКИ ---
    const voiceRecordBtn = document.getElementById("voice-record-btn");
    const emojiBtn = document.getElementById("chat-emoji-btn");
    const emojiPanel = document.getElementById("emoji-picker-panel");
    const attachBtn = document.getElementById("chat-attach-btn");
    const fileInput = document.getElementById("chat-file-input");
    const imgPreviewBox = document.getElementById("chat-image-preview");
    const previewImgEl = document.getElementById("chat-preview-img");
    const removeImgBtn = document.getElementById("chat-remove-img-btn");
    const voiceBar = document.getElementById("voice-recording-bar");
    const voiceTimerEl = document.getElementById("voice-rec-timer");
    const voiceCancelBtn = document.getElementById("voice-cancel-btn");

    let pendingChatImage = null;
    let mediaRecorder = null;
    let audioChunks = [];
    let recInterval = null;
    let recSeconds = 0;

    function updateChatActionButtons() {
      const hasText = chatInput && chatInput.value.trim().length > 0;
      const hasMedia = Boolean(pendingChatImage);
      const isRecording = mediaRecorder && mediaRecorder.state === "recording";

      if (hasText || hasMedia || isRecording) {
        if (voiceRecordBtn) voiceRecordBtn.style.display = "none";
        if (sendChatBtn) sendChatBtn.style.display = "inline-flex";
      } else {
        if (voiceRecordBtn) voiceRecordBtn.style.display = "inline-flex";
        if (sendChatBtn) sendChatBtn.style.display = "none";
      }
    }

    if (chatInput) {
      chatInput.addEventListener("input", updateChatActionButtons);
    }

    if (emojiBtn && emojiPanel) {
      emojiBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        emojiPanel.style.display =
          emojiPanel.style.display === "none" ? "grid" : "none";
      });

      emojiPanel.querySelectorAll(".emoji-item").forEach((btn) => {
        btn.addEventListener("click", () => {
          if (chatInput) {
            chatInput.value += btn.textContent;
            chatInput.focus();
            updateChatActionButtons();
          }
        });
      });

      document.addEventListener("click", (e) => {
        if (!emojiPanel.contains(e.target) && e.target !== emojiBtn) {
          emojiPanel.style.display = "none";
        }
      });
    }

    if (attachBtn && fileInput) {
      attachBtn.addEventListener("click", () => fileInput.click());

      fileInput.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            const maxSide = 800;
            let w = img.width;
            let h = img.height;
            if (w > maxSide || h > maxSide) {
              if (w > h) {
                h = Math.round((h * maxSide) / w);
                w = maxSide;
              } else {
                w = Math.round((w * maxSide) / h);
                h = maxSide;
              }
            }
            canvas.width = w;
            canvas.height = h;
            canvas.getContext("2d").drawImage(img, 0, 0, w, h);

            pendingChatImage = canvas.toDataURL("image/jpeg", 0.72);
            if (previewImgEl) previewImgEl.src = pendingChatImage;
            if (imgPreviewBox) imgPreviewBox.style.display = "inline-flex";
            updateChatActionButtons();
          };
          img.src = event.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    if (removeImgBtn) {
      removeImgBtn.addEventListener("click", () => {
        pendingChatImage = null;
        if (fileInput) fileInput.value = "";
        if (imgPreviewBox) imgPreviewBox.style.display = "none";
        updateChatActionButtons();
      });
    }

    function resetVoiceUI() {
      clearInterval(recInterval);
      recSeconds = 0;
      if (voiceTimerEl) voiceTimerEl.textContent = "0:00";
      if (voiceBar) voiceBar.style.display = "none";
      if (chatInput) chatInput.style.display = "block";
      if (emojiBtn) emojiBtn.style.display = "inline-flex";
      if (attachBtn) attachBtn.style.display = "inline-flex";
    }

    if (voiceRecordBtn) {
      voiceRecordBtn.addEventListener("click", async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: true,
          });
          mediaRecorder = new MediaRecorder(stream);
          audioChunks = [];

          mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
          mediaRecorder.start();

          if (chatInput) chatInput.style.display = "none";
          if (emojiBtn) emojiBtn.style.display = "none";
          if (attachBtn) attachBtn.style.display = "none";
          if (voiceBar) voiceBar.style.display = "flex";
          updateChatActionButtons();

          recSeconds = 0;
          recInterval = setInterval(() => {
            recSeconds++;
            const mins = Math.floor(recSeconds / 60);
            const secs = String(recSeconds % 60).padStart(2, "0");
            if (voiceTimerEl) voiceTimerEl.textContent = `${mins}:${secs}`;
          }, 1000);
        } catch (err) {
          alert(
            "Нет доступа к микрофону. Разрешите доступ в настройках браузера.",
          );
        }
      });
    }

    if (voiceCancelBtn) {
      voiceCancelBtn.addEventListener("click", () => {
        if (mediaRecorder && mediaRecorder.state === "recording") {
          mediaRecorder.onstop = null;
          mediaRecorder.stream.getTracks().forEach((t) => t.stop());
          mediaRecorder.stop();
        }
        resetVoiceUI();
        updateChatActionButtons();
      });
    }

    if (roomData.members?.includes(currentChatUser.uid)) {
      alert("Вы уже состоите в этом сообществе!");
      switchChatRoom(roomDoc.id);
    } else {
      const applicantName = currentChatUser.displayName || "Участник";
      await updateDoc(doc(db, "rooms", roomDoc.id), {
        requests: arrayUnion({
          uid: currentChatUser.uid,
          name: applicantName,
        }),
      });
      alert(
        `Заявка в «${roomData.name}» отправлена! Ожидайте одобрения создателя.`,
      );
    }

    codeInput.value = "";
    joinPanel.style.display = "none";
  });
// --- ОЖИВЛЕНИЕ КНОПОК: ЭМОДЗИ, СКРЕПКА, МИКРОФОН И ПЕРЕКЛЮЧЕНИЕ ОТПРАВКИ ---
const voiceRecordBtn = document.getElementById("voice-record-btn");
const emojiBtn = document.getElementById("chat-emoji-btn");
const emojiPanel = document.getElementById("emoji-picker-panel");
const attachBtn = document.getElementById("chat-attach-btn");
const fileInput = document.getElementById("chat-file-input");
const imgPreviewBox = document.getElementById("chat-image-preview");
const previewImgEl = document.getElementById("chat-preview-img");
const removeImgBtn = document.getElementById("chat-remove-img-btn");
const voiceBar = document.getElementById("voice-recording-bar");
const voiceTimerEl = document.getElementById("voice-rec-timer");
const voiceCancelBtn = document.getElementById("voice-cancel-btn");

let pendingChatImage = null;
let mediaRecorder = null;
let audioChunks = [];
let recInterval = null;
let recSeconds = 0;

function updateChatActionButtons() {
  const hasText = chatInput && chatInput.value.trim().length > 0;
  const hasMedia = Boolean(pendingChatImage);
  const isRecording = mediaRecorder && mediaRecorder.state === "recording";

  if (hasText || hasMedia || isRecording) {
    if (voiceRecordBtn) voiceRecordBtn.style.display = "none";
    if (sendChatBtn) sendChatBtn.style.display = "inline-flex";
  } else {
    if (voiceRecordBtn) voiceRecordBtn.style.display = "inline-flex";
    if (sendChatBtn) sendChatBtn.style.display = "none";
  }
}

if (chatInput) {
  chatInput.addEventListener("input", updateChatActionButtons);
}

if (emojiBtn && emojiPanel) {
  emojiBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    emojiPanel.style.display =
      emojiPanel.style.display === "none" ? "grid" : "none";
  });

  emojiPanel.querySelectorAll(".emoji-item").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (chatInput) {
        chatInput.value += btn.textContent;
        chatInput.focus();
        updateChatActionButtons();
      }
    });
  });

  document.addEventListener("click", (e) => {
    if (!emojiPanel.contains(e.target) && e.target !== emojiBtn) {
      emojiPanel.style.display = "none";
    }
  });
}
const attachMenuPanel = document.getElementById("attach-menu-panel");
const docInput = document.getElementById("chat-doc-input");
if (attachBtn && fileInput) {
  // Открытие/закрытие всплывающего меню скрепки
  attachBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    if (emojiPanel) emojiPanel.style.display = "none";
    if (attachMenuPanel) {
      attachMenuPanel.style.display =
        attachMenuPanel.style.display === "none" ? "flex" : "none";
    }
  });

  document.addEventListener("click", (e) => {
    if (
      attachMenuPanel &&
      !attachMenuPanel.contains(e.target) &&
      e.target !== attachBtn
    ) {
      attachMenuPanel.style.display = "none";
    }
  });

  // 1. Пункт «Фото»
  document.getElementById("attach-photo-btn")?.addEventListener("click", () => {
    if (attachMenuPanel) attachMenuPanel.style.display = "none";
    fileInput.click();
  });

  // 2. Пункт «Файл»
  document.getElementById("attach-doc-btn")?.addEventListener("click", () => {
    if (attachMenuPanel) attachMenuPanel.style.display = "none";
    if (docInput) docInput.click();
  });
  docInput?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file || !currentChatUser) return;
    if (file.size > 700 * 1024) {
      alert("Файл слишком большой для чата (максимум 700 КБ).");
      docInput.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = async (ev) => {
      await addDoc(getMessagesCollectionRef(currentRoomId), {
        text: `📄 Файл: ${file.name} (${Math.round(file.size / 1024)} КБ)`,
        fileData: ev.target.result,
        fileName: file.name,
        author: currentChatUser.displayName || "Участник",
        uid: currentChatUser.uid,
        photoURL: currentChatUser.photoURL || "",
        createdAt: serverTimestamp(),
      });
      docInput.value = "";
    };
    reader.readAsDataURL(file);
  });

  // 3. Пункт «Геопозиция»
  document
    .getElementById("attach-location-btn")
    ?.addEventListener("click", () => {
      if (attachMenuPanel) attachMenuPanel.style.display = "none";
      if (!navigator.geolocation) {
        alert("Ваш браузер не поддерживает определение геолокации.");
        return;
      }

      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          if (!currentChatUser) return;
          const lat = pos.coords.latitude.toFixed(6);
          const lon = pos.coords.longitude.toFixed(6);
          const mapUrl = `https://yandex.ru{lon},${lat}&z=16&l=map`;

          await addDoc(getMessagesCollectionRef(currentRoomId), {
            text: `📍 Моя геопозиция: ${lat}, ${lon}\nОткрыть на карте: ${mapUrl}`,
            author: currentChatUser.displayName || "Участник",
            uid: currentChatUser.uid,
            photoURL: currentChatUser.photoURL || "",
            createdAt: serverTimestamp(),
          });
        },
        (err) => {
          if (err.code === 1) {
            alert(
              "Доступ к геолокации запрещён в настройках браузера или сайта.",
            );
          } else if (err.code === 2) {
            alert("Не удалось определить координаты.");
          } else if (err.code === 3) {
            alert("Время ожидания геолокации истекло.");
          } else {
            alert("Ошибка геолокации.");
          }
        },
        { enableHighAccuracy: true, timeout: 10000 },
      );

      // 4. Пункт «Кошелёк»
      document
        .getElementById("attach-wallet-btn")
        ?.addEventListener("click", async () => {
          if (attachMenuPanel) attachMenuPanel.style.display = "none";
          if (!currentChatUser) return;

          const amount = prompt(
            "Введите сумму или бонус (например: 500 ₽ или 50 звёзд):",
          );
          if (!amount || !amount.trim()) return;

          const note =
            prompt("Комментарий или ссылка на перевод (необязательно):") || "";

          await addDoc(getMessagesCollectionRef(currentRoomId), {
            text: `💳 Перевод / Кошелёк: ${amount.trim()}${note ? `\n💬 ${note.trim()}` : ""}`,
            author: currentChatUser.displayName || "Участник",
            uid: currentChatUser.uid,
            photoURL: currentChatUser.photoURL || "",
            createdAt: serverTimestamp(),
          });
        });

      // Дальше остаётся ваш старый код сжатия и предпросмотра фото:
      fileInput.addEventListener("change", (e) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            const maxSide = 800;
            let w = img.width;
            let h = img.height;
            if (w > maxSide || h > maxSide) {
              if (w > h) {
                h = Math.round((h * maxSide) / w);
                w = maxSide;
              } else {
                w = Math.round((w * maxSide) / h);
                h = maxSide;
              }
            }
            canvas.width = w;
            canvas.height = h;
            canvas.getContext("2d").drawImage(img, 0, 0, w, h);

            pendingChatImage = canvas.toDataURL("image/jpeg", 0.72);
            if (previewImgEl) previewImgEl.src = pendingChatImage;
            if (imgPreviewBox) imgPreviewBox.style.display = "inline-flex";
            updateChatActionButtons();
          };
          img.src = event.target.result;
        };
        reader.readAsDataURL(file);
      });
    });

  if (removeImgBtn) {
    removeImgBtn.addEventListener("click", () => {
      pendingChatImage = null;
      if (fileInput) fileInput.value = "";
      if (imgPreviewBox) imgPreviewBox.style.display = "none";
      updateChatActionButtons();
    });
  }

  function resetVoiceUI() {
    clearInterval(recInterval);
    recSeconds = 0;
    if (voiceTimerEl) voiceTimerEl.textContent = "0:00";
    if (voiceBar) voiceBar.style.display = "none";
    if (chatInput) chatInput.style.display = "block";
    if (emojiBtn) emojiBtn.style.display = "inline-flex";
    if (attachBtn) attachBtn.style.display = "inline-flex";
  }

  if (voiceRecordBtn) {
    voiceRecordBtn.addEventListener("click", async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: true,
        });
        mediaRecorder = new MediaRecorder(stream);
        audioChunks = [];

        mediaRecorder.ondataavailable = (e) => audioChunks.push(e.data);
        mediaRecorder.start();

        if (chatInput) chatInput.style.display = "none";
        if (emojiBtn) emojiBtn.style.display = "none";
        if (attachBtn) attachBtn.style.display = "none";
        if (voiceBar) voiceBar.style.display = "flex";
        updateChatActionButtons();

        recSeconds = 0;
        recInterval = setInterval(() => {
          recSeconds++;
          const mins = Math.floor(recSeconds / 60);
          const secs = String(recSeconds % 60).padStart(2, "0");
          if (voiceTimerEl) voiceTimerEl.textContent = `${mins}:${secs}`;
        }, 1000);
      } catch (err) {
        alert(
          "Нет доступа к микрофону. Разрешите доступ в настройках браузера.",
        );
      }
    });
  }

  if (voiceCancelBtn) {
    voiceCancelBtn.addEventListener("click", () => {
      if (mediaRecorder && mediaRecorder.state === "recording") {
        mediaRecorder.onstop = null;
        mediaRecorder.stream.getTracks().forEach((t) => t.stop());
        mediaRecorder.stop();
      }
      resetVoiceUI();
      updateChatActionButtons();
    });
  }

  // Запись сообщения в Firestore
  async function pushMessageToFirestore({
    text = "",
    image = null,
    audio = null,
  }) {
    if (!currentChatUser) return;
    if (!currentRoomId || currentRoomId === "communities") {
      alert("Сначала выберите комнату из списка");
      return;
    }

    const authorName =
      currentChatUser.displayName || currentChatUser.email || "Участник";

    await addDoc(getMessagesCollectionRef(currentRoomId), {
      text,
      image,
      audio,
      author: authorName,
      photoURL: currentChatUser.photoURL || null,
      uid: currentChatUser.uid,
      createdAt: serverTimestamp(),
    });
  }

  // Отправка сообщения (текст, фото или завершение записи голоса)
  async function sendChatMessage() {
    if (!currentChatUser) return;
    if (!currentRoomId || currentRoomId === "communities") {
      alert("Сначала выберите комнату из списка");
      return;
    }

    // Если сейчас идёт запись голоса — останавливаем её и отправляем аудио
    if (mediaRecorder && mediaRecorder.state === "recording") {
      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(audioChunks, { type: "audio/webm" });
        const reader = new FileReader();
        reader.onloadend = async () => {
          await pushMessageToFirestore({ audio: reader.result });
        };
        reader.readAsDataURL(audioBlob);
        mediaRecorder.stream.getTracks().forEach((t) => t.stop());
        resetVoiceUI();
        updateChatActionButtons();
      };
      mediaRecorder.stop();
      return;
    }

    const text = chatInput ? chatInput.value.trim() : "";
    const image = pendingChatImage;

    if (!text && !image) return;

    // Сразу очищаем поле ввода и превью
    if (chatInput) chatInput.value = "";
    pendingChatImage = null;
    if (fileInput) fileInput.value = "";
    if (imgPreviewBox) imgPreviewBox.style.display = "none";
    if (emojiPanel) emojiPanel.style.display = "none";
    updateChatActionButtons();

    await pushMessageToFirestore({ text, image });
  }

  if (sendChatBtn) sendChatBtn.addEventListener("click", sendChatMessage);
  if (chatInput) {
    chatInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        sendChatMessage();
      }
    });
  }

  // Переключение между вкладками Вход и Регистрация
  const authTabs = document.querySelectorAll(".auth-tab");
  const regNameInput = document.getElementById("reg-name");
  const emailLoginBtn = document.getElementById("email-login-btn");
  const emailRegBtn = document.getElementById("email-reg-btn");
  authTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      authTabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      if (authError) authError.textContent = "";

      if (tab.dataset.mode === "register") {
        regNameInput.classList.remove("hidden");
        emailLoginBtn.classList.add("hidden");
        emailRegBtn.classList.remove("hidden");
      } else {
        regNameInput.classList.add("hidden");
        emailLoginBtn.classList.remove("hidden");
        emailRegBtn.classList.add("hidden");
      }
    });

    const backBtn = document.getElementById("back-to-general-btn");
    const hiddenGeneralBtn = document.getElementById("mode-general-btn");

    if (backBtn && hiddenGeneralBtn) {
      backBtn.addEventListener("click", () => {
        hiddenGeneralBtn.click();
      });
    }
  });
}
async function checkInviteLink() {
  const params = new URLSearchParams(window.location.search);
  const invitedRoomId = params.get("room");
  const invitedPass = params.get("pass");

  if (!invitedRoomId) return;

  // Убираем параметры из адресной строки сразу, чтобы пароль не светился
  window.history.replaceState({}, document.title, window.location.pathname);

  if (!currentChatUser) {
    alert(
      "🔒 Чтобы войти в закрытую комнату по приглашению, сначала войдите в аккаунт.",
    );
    return;
  }

  try {
    const roomRef = doc(db, "rooms", invitedRoomId);
    const roomSnap = await getDoc(roomRef);

    if (!roomSnap.exists()) {
      alert("❌ Комната по этой ссылке не найдена или была удалена.");
      return;
    }

    const roomData = roomSnap.data();
    const isAlreadyMember =
      Array.isArray(roomData.members) &&
      roomData.members.includes(currentChatUser.uid);

    // Если пользователь ещё не в списке участников — проверяем пароль из ссылки (или спрашиваем вручную)
    if (!isAlreadyMember) {
      if (roomData.password && invitedPass !== roomData.password) {
        const manualPass = prompt(
          `Комната «${roomData.name || "Закрытая комната"}» защищена паролем. Введите пароль:`,
        );
        if (manualPass !== roomData.password) {
          alert("❌ Неверный пароль. Доступ запрещён.");
          return;
        }
      }

      // Записываем пользователя в массив members в Firestore
      await updateDoc(roomRef, {
        members: arrayUnion(currentChatUser.uid),
      });
    }

    // Запоминаем разблокировку на текущую сессию и открываем комнату
    sessionStorage.setItem(`unlocked_${invitedRoomId}`, "true");
    userRoomsMap[invitedRoomId] = {
      ...roomData,
      members: [...(roomData.members || []), currentChatUser.uid],
    };
    switchChatRoom(invitedRoomId);
  } catch (error) {
    console.error("Ошибка при переходе по ссылке-приглашению:", error);
    alert("Не удалось войти в комнату по ссылке.");
  }
}
function formatTextWithLinks(text) {
  if (!text) return "";
  // Регулярное выражение для поиска http/https ссылок
  const urlRegex = /(https?:\/\/[^\s]+)/g;
  return text.replace(urlRegex, (url) => {
    // Если ссылка ведёт в закрытую комнату нашего сайта
    if (url.includes("?room=")) {
      return `<br><a href="${url}" class="room-invite-badge">💬 Обсудить в закрытой комнате</a>`;
    }
    // Для любых других обычных ссылок
    return `<a href="${url}" target="_blank" rel="noopener noreferrer">${url}</a>`;
  });
}
function enableMultiSelectionMode() {
  const chatMessages = document.getElementById("chat-messages");
  const selectionBar = document.getElementById("chat-selection-bar");
  if (!chatMessages || !selectionBar) return;

  chatMessages.classList.add("multi-selection-mode");
  selectionBar.style.display = "flex";
  updateSelectionUI();
}

function toggleMessageSelection(rowDiv) {
  rowDiv.classList.toggle("multi-selected");
  updateSelectionUI();
}

function updateSelectionUI() {
  const allRows = document.querySelectorAll(
    "#chat-messages .chat-msg-row:has(.msg-select-circle)",
  );

  const selectedRows = document.querySelectorAll(
    ".chat-msg-row.multi-selected",
  );
  const selectAllBtn = document.getElementById("select-all-msgs-btn");

  if (selectAllBtn) {
    const isAllSelected =
      allRows.length > 0 && selectedRows.length === allRows.length;
    selectAllBtn.textContent = isAllSelected ? "●" : "○";
    selectAllBtn.style.color = isAllSelected
      ? "rgba(207, 224, 245, 0.9)"
      : "rgba(207, 224, 245, 0.55)";
    selectAllBtn.style.borderColor = isAllSelected
      ? "rgba(207, 224, 245, 0.55)"
      : "rgba(255, 255, 255, 0.14)";
    selectAllBtn.title = isAllSelected
      ? "Снять выделение со всех"
      : "Выделить все";
  }
}

function exitSelectionMode() {
  const chatMessages = document.getElementById("chat-messages");
  const selectionBar = document.getElementById("chat-selection-bar");
  if (chatMessages) chatMessages.classList.remove("multi-selection-mode");

  document.querySelectorAll(".chat-msg-row.multi-selected").forEach((el) => {
    el.classList.remove("multi-selected");
  });
  if (selectionBar) selectionBar.style.display = "none";
}

document
  .getElementById("select-all-msgs-btn")
  ?.addEventListener("click", () => {
    const allRows = document.querySelectorAll(
      "#chat-messages .chat-msg-row:has(.msg-select-circle)",
    );
    const selectedRows = document.querySelectorAll(
      "#chat-messages .chat-msg-row.multi-selected",
    );

    if (allRows.length > 0 && selectedRows.length === allRows.length) {
      exitSelectionMode();
    } else {
      allRows.forEach((row) => row.classList.add("multi-selected"));
      updateSelectionUI();
    }
  });

document.addEventListener("keydown", (e) => {
  const chatMessages = document.getElementById("chat-messages");
  if (
    e.key === "Escape" &&
    chatMessages?.classList.contains("multi-selection-mode")
  ) {
    exitSelectionMode();
  }
});

document
  .getElementById("chat-messages")
  ?.addEventListener("contextmenu", (e) => {
    if (e.target.closest(".chat-msg-row")) return;
    const chatMessages = document.getElementById("chat-messages");
    if (chatMessages?.classList.contains("multi-selection-mode")) {
      e.preventDefault();
      exitSelectionMode();
    }
  });

document
  .getElementById("delete-selected-msgs-btn")
  ?.addEventListener("click", async () => {
    const selectedRows = Array.from(
      document.querySelectorAll(".chat-msg-row.multi-selected"),
    );
    if (selectedRows.length === 0) return;

    const confirmText =
      selectedRows.length === 1
        ? "Удалить это сообщение?"
        : `Удалить выбранные сообщения (${selectedRows.length} шт.)?`;

    if (!confirm(confirmText)) return;

    const btn = document.getElementById("delete-selected-msgs-btn");
    if (btn) btn.disabled = true;

    try {
      const colRef = getMessagesCollectionRef(currentRoomId);
      await Promise.all(
        selectedRows.map((row) => deleteDoc(doc(colRef, row.dataset.id))),
      );
      exitSelectionMode();
    } catch (err) {
      console.error("Ошибка при удалении сообщений:", err);
      alert("Не удалось удалить сообщения.");
    } finally {
      if (btn) btn.disabled = false;
    }
  });
