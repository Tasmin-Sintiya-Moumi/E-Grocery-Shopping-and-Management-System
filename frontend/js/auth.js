@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap');

:root {
  --green: #1a7a4c;
  --green-dark: #125c39;
  --green-light: #e8f5ee;
  --bg: #f5f6f8;
  --card-bg: #ffffff;
  --text: #1a1a2e;
  --muted: #6b7280;
  --border: #e5e7eb;
  --shadow-sm: 0 1px 3px rgba(0,0,0,0.06), 0 1px 2px rgba(0,0,0,0.04);
  --shadow-md: 0 4px 12px rgba(0,0,0,0.08);
  --radius: 10px;
}

[data-theme="dark"] {
  --bg: #14161a;
  --card-bg: #1e2126;
  --text: #e8e8e8;
  --muted: #9ca3af;
  --border: #2d3138;
  --green-light: #1a2e22;
}

[data-theme="dark"] header {
  background: #1e2126;
  box-shadow: 0 1px 3px rgba(0,0,0,0.3);
}

[data-theme="dark"] nav a,
[data-theme="dark"] .link-btn {
  color: #e8e8e8;
}

[data-theme="dark"] .search-bar input,
[data-theme="dark"] .search-bar select,
[data-theme="dark"] form.card input,
[data-theme="dark"] form.card select,
[data-theme="dark"] form.card textarea {
  background: #26292f;
  color: #e8e8e8;
}

[data-theme="dark"] table {
  background: #1e2126;
}

[data-theme="dark"] tr:hover td {
  background: #26292f;
}

* { box-sizing: border-box; }

body {
  margin: 0;
  font-family: 'Inter', 'Segoe UI', Arial, sans-serif;
  background: var(--bg);
  color: var(--text);
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
  transition: background 0.2s, color 0.2s;
}

h1, h2, h3, h4 { font-weight: 700; letter-spacing: -0.01em; }


header {
  background: #ffffff;
  color: var(--text);
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 32px;
  box-shadow: var(--shadow-sm);
  position: sticky;
  top: 0;
  z-index: 100;
  transition: background 0.2s;
}

header .logo {
  font-size: 22px;
  font-weight: 800;
  text-decoration: none;
  color: var(--green-dark);
  letter-spacing: -0.02em;
}

nav a, .link-btn {
  color: var(--text);
  text-decoration: none;
  margin-left: 22px;
  font-size: 14px;
  font-weight: 500;
  background: none;
  border: none;
  cursor: pointer;
  transition: color 0.15s;
}

nav a:hover, .link-btn:hover { color: var(--green); text-decoration: none; }

.nav-user { margin-left: 22px; font-weight: 600; color: var(--green-dark); }

.theme-toggle {
  background: none;
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 6px 10px;
  cursor: pointer;
  font-size: 16px;
  margin-left: 18px;
  color: var(--text);
}



.container { max-width: 1140px; margin: 0 auto; padding: 32px 20px; }

.search-bar {
  display: flex;
  gap: 10px;
  margin-bottom: 28px;
}

.search-bar input, .search-bar select {
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  background: #fff;
  color: var(--text);
  transition: border-color 0.15s, box-shadow 0.15s;
}

.search-bar input:focus, .search-bar select:focus {
  outline: none;
  border-color: var(--green);
  box-shadow: 0 0 0 3px rgba(26,122,76,0.12);
}

.search-bar input { flex: 1; }

.search-bar button {
  background: var(--green);
  color: #fff;
  border: none;
  padding: 12px 22px;
  border-radius: 8px;
  cursor: pointer;
  font-weight: 600;
  font-size: 14px;
  transition: background 0.15s;
}

.search-bar button:hover { background: var(--green-dark); }



.product-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(230px, 1fr));
  gap: 20px;
}

.product-card {
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  display: flex;
  flex-direction: column;
  box-shadow: var(--shadow-sm);
  transition: box-shadow 0.2s, transform 0.2s, background 0.2s;
}

.product-card:hover {
  box-shadow: var(--shadow-md);
  transform: translateY(-2px);
}

.product-card img {
  width: 100%;
  height: 150px;
  object-fit: cover;
  border-radius: 8px;
  background: #f0f0f0;
}

.product-card h3 { font-size: 16px; margin: 12px 0 4px; font-weight: 600; }
.product-card .price { font-weight: 700; color: var(--green-dark); margin-bottom: 8px; font-size: 15px; }
.product-card .muted { color: var(--muted); font-size: 13px; }



.btn {
  background: var(--green);
  color: #fff;
  border: none;
  padding: 10px 16px;
  border-radius: 8px;
  cursor: pointer;
  font-size: 14px;
  font-weight: 600;
  margin-top: auto;
  transition: background 0.15s, transform 0.1s;
}
.btn:hover { background: var(--green-dark); }
.btn:active { transform: scale(0.98); }
.btn:disabled { background: #c4c4c4; cursor: not-allowed; }
.btn.secondary { background: #6b7280; }
.btn.secondary:hover { background: #4b5563; }
.btn.danger { background: #dc2626; }
.btn.danger:hover { background: #b91c1c; }


form.card {
  max-width: 440px;
  margin: 40px auto;
  background: var(--card-bg);
  padding: 32px;
  border-radius: var(--radius);
  border: 1px solid var(--border);
  box-shadow: var(--shadow-md);
  display: flex;
  flex-direction: column;
  gap: 14px;
}

form.card h2, form.card h3 { margin-top: 0; }

form.card input, form.card select, form.card textarea {
  padding: 11px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  font-size: 14px;
  font-family: inherit;
  transition: border-color 0.15s, box-shadow 0.15s;
}

form.card input:focus, form.card select:focus, form.card textarea:focus {
  outline: none;
  border-color: var(--green);
  box-shadow: 0 0 0 3px rgba(26,122,76,0.12);
}

.error { color: #dc2626; font-size: 13px; }
.success { color: var(--green-dark); font-size: 13px; font-weight: 600; }

/* Tables */

table { width: 100%; border-collapse: collapse; background: #fff; border-radius: var(--radius); overflow: hidden; box-shadow: var(--shadow-sm); }
th { background: var(--green-light); color: var(--green-dark); font-weight: 600; font-size: 13px; text-transform: uppercase; letter-spacing: 0.03em; }
th, td { padding: 13px 14px; border-bottom: 1px solid var(--border); text-align: left; font-size: 14px; }
tr:last-child td { border-bottom: none; }
tr:hover td { background: #fafafa; }



.cart-row {
  display: flex;
  align-items: center;
  gap: 16px;
  background: var(--card-bg);
  padding: 14px;
  border-radius: var(--radius);
  margin-bottom: 10px;
  border: 1px solid var(--border);
  box-shadow: var(--shadow-sm);
}
.cart-row img { width: 64px; height: 64px; object-fit: cover; border-radius: 8px; background: #f0f0f0; }
.cart-row .info { flex: 1; }
.cart-row input[type=number] { width: 64px; padding: 8px; border: 1px solid var(--border); border-radius: 6px; font-family: inherit; }

.total-bar {
  display: flex;
  justify-content: space-between;
  font-size: 19px;
  font-weight: 700;
  margin-top: 20px;
  padding-top: 16px;
  border-top: 2px solid var(--border);
}



@media (max-width: 768px) {
  header { padding: 12px 18px; flex-wrap: wrap; gap: 10px; }
  header .logo { font-size: 20px; }
  nav { display: flex; flex-wrap: wrap; gap: 8px; }
  nav a, .link-btn { margin-left: 8px; font-size: 14px; }
  .container { width: 100%; padding: 20px 12px; }
  .product-grid { grid-template-columns: repeat(2, 1fr); gap: 12px; }
  .product-card img { height: 130px; }
  .search-bar { flex-wrap: wrap; }
  .search-bar input { width: 100%; }
  .search-bar select { flex: 1; }
  .search-bar button { flex: 1; }
  table { font-size: 13px; }
  th, td { padding: 10px; }
  .cart-row { flex-wrap: wrap; }
  form.card { width: 90%; max-width: 420px; margin: 25px auto; padding: 24px; }
  form.card input, form.card select, form.card textarea, form.card button {
    width: 100%;
    box-sizing: border-box;
  }
  .about-section { padding: 20px; }
  .social-icons img { width: 38px; height: 38px; }
}

/* Mobile */

<<<<<<< HEAD
  if (user) {
    const isStaff = user.role === 'admin' || user.role === 'seller';
    el.innerHTML = `
      <a href="index.html">Home</a>
      ${isStaff ? '<a href="admin.html">Admin</a>' : ''}
      ${isStaff ? '<a href="order_status.html">Manage Orders</a>' : ''}
      ${!isStaff ? '<a href="orders.html">My Orders</a>' : ''}
      <a href="cart.html">Cart</a>
      <a href="about.html">About Us</a>
      <button class="theme-toggle" onclick="toggleTheme()">🌙</button>
      <button id="logoutBtn" class="link-btn">Logout</button>
      
    `;
    document.getElementById('logoutBtn').addEventListener('click', logout);
  } else {
    el.innerHTML = `
      <a href="index.html">Home</a>
      <a href="login.html">Login</a>
      <a href="register.html">Register</a>
      <a href="cart.html">Cart</a>
    `;
=======
@media (max-width: 480px) {
  header { flex-direction: column; align-items: center; text-align: center; padding: 12px; }
  header .logo { font-size: 19px; }
  nav { justify-content: center; width: 100%; }
  nav a, .link-btn { margin-left: 5px; font-size: 13px; }
  .nav-user { margin-left: 5px; font-size: 13px; }
  .container { padding: 16px 10px; }
  h2 { font-size: 22px; }
  .product-grid { grid-template-columns: 1fr; gap: 14px; }
  .product-card img { height: 180px; }
  .search-bar { flex-direction: column; }
  .search-bar input, .search-bar select, .search-bar button { width: 100%; }
  form.card { width: 100%; margin: 20px auto; padding: 20px; }
  .cart-row { flex-direction: column; align-items: stretch; }
  .cart-row img { width: 100%; height: 180px; }
  .cart-row input[type=number] { width: 100%; }
  .total-bar { flex-direction: column; gap: 10px; }
  table { display: block; overflow-x: auto; white-space: nowrap; }
  th, td { padding: 8px; font-size: 12px; }
  .btn { width: 100%; }
  form.card input, form.card select, form.card textarea {
    width: 100%; max-width: 100%; font-size: 16px; padding: 10px; box-sizing: border-box;
>>>>>>> fb0841c (ok)
  }
  form.card { width: 95%; max-width: 420px; box-sizing: border-box; }
}



.about-header { text-align: center; margin-bottom: 32px; }
.about-header h2 { margin-bottom: 6px; }

.about-section {
  background: var(--card-bg);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 28px;
  margin-bottom: 20px;
  line-height: 1.7;
  box-shadow: var(--shadow-sm);
}

.about-section h3 { margin-top: 0; color: var(--green-dark); }
.about-section ul, .about-section ol { line-height: 1.8; margin: 0; padding-left: 20px; }

.social-section { text-align: center; }
.social-icons a { display: inline-block; margin: 0 10px; }
.social-icons img { width: 40px; height: 40px; border-radius: 50%; object-fit: cover; }