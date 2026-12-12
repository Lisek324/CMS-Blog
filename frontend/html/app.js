const postsContainer = document.getElementById("posts");
const form = document.getElementById("postForm");

const searchForm = document.getElementById("searchForm");
const searchInput = document.getElementById("searchInput");
const clearSearch = document.getElementById("clearSearch");

async function loadPosts(searchTerm = "") {
  try {
    const endpoint = searchTerm
      ? `/api/posts/search?q=${encodeURIComponent(searchTerm)}`
      : "/api/posts";

    const response = await fetch(endpoint);

    if (!response.ok) throw new Error("API unavailable");

    const posts = await response.json();

    postsContainer.replaceChildren();

    posts.forEach(post => {
      const article = document.createElement("article");
      const heading = document.createElement("h3");
      const content = document.createElement("p");
      const date = document.createElement("small");
      const button = document.createElement("button");

      heading.textContent = post.title;
      content.textContent = post.content;

      date.textContent = new Date(post.created_at)
        .toLocaleString("pl-PL");

      button.textContent = "Usuń";
      button.className = "delete";

      button.addEventListener("click", async () => {
        if (!confirm("Usunąć artykuł?")) return;

        const result = await fetch(`/api/posts/${post.id}`, {
          method: "DELETE"
        });

        if (result.ok) {
          loadPosts(searchInput.value.trim());
        } else {
          alert("Nie udało się usunąć artykułu.");
        }
      });

      article.append(heading, content, date, button);
      postsContainer.append(article);
    });

    if (posts.length === 0) {
      postsContainer.textContent = searchTerm
        ? "Nie znaleziono artykułów."
        : "Brak artykułów.";
    }

  } catch (error) {
    postsContainer.textContent = "Błąd połączenia z API.";
    console.error(error);
  }
}

searchForm.addEventListener("submit", event => {
  event.preventDefault();
  loadPosts(searchInput.value.trim());
});

clearSearch.addEventListener("click", () => {
  searchInput.value = "";
  loadPosts();
});

form.addEventListener("submit", async event => {
  event.preventDefault();

  const title = document.getElementById("title").value;
  const content = document.getElementById("content").value;

  try {
    const response = await fetch("/api/posts", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ title, content })
    });

    if (!response.ok) throw new Error("Cannot create post");

    form.reset();
    await loadPosts(searchInput.value.trim());

  } catch (error) {
    alert("Nie udało się opublikować artykułu.");
    console.error(error);
  }
});

loadPosts();