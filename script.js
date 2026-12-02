
// ==========================================
// EXPENZA - PERSONAL EXPENSE MANAGER
// ==========================================

const CATEGORIES = {
    Food:       { icon: "🍔", color: "#E9A45B" },
    Transport:  { icon: "🚗", color: "#6599D1" },
    Shopping:   { icon: "🛍️", color: "#9A82D5" },
    Bills:      { icon: "💡", color: "#E0BD59" },
    Education:  { icon: "📚", color: "#54A99B" },
    Health:     { icon: "❤️", color: "#DB7D89" },
    Entertainment: { icon: "🎬", color: "#8B9BD3" },
    Groceries:  { icon: "🛒", color: "#83AD68" },
    Other:      { icon: "📦", color: "#929DA8" }
};

const STORAGE_KEY = "expenza_transactions";
const BUDGET_KEY = "expenza_monthly_budget";
const THEME_KEY = "expenza_theme";

let expenses = loadExpenses();
let budget = Number(localStorage.getItem(BUDGET_KEY)) || 0;
let monthlyChart = null;
let categoryChart = null;
let trendChart = null;

const $ = id => document.getElementById(id);

function loadExpenses() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
        return Array.isArray(saved) ? saved.filter(e =>
            e && e.id && Number.isFinite(Number(e.amount)) &&
            Number(e.amount) > 0 && CATEGORIES[e.category] &&
            /^\d{4}-\d{2}-\d{2}$/.test(e.date || "")
        ) : [];
    } catch {
        return [];
    }
}

function saveExpenses() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(expenses));
}

function formatMoney(amount) {
    return "₹" + Number(amount || 0).toLocaleString("en-IN", {
        maximumFractionDigits: 2,
        minimumFractionDigits: 0
    });
}

function formatDate(date) {
    if (!date) return "—";
    const [year, month, day] = date.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    });
}

function localDateString(date = new Date()) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function currentMonth() {
    return localDateString().slice(0, 7);
}

function monthExpenses() {
    return expenses.filter(e => e.date.startsWith(currentMonth()));
}

function total(list) {
    return list.reduce((sum, e) => sum + Number(e.amount), 0);
}

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[char]);
}

function showToast(message) {
    const toast = $("toast");
    toast.textContent = message;
    toast.classList.add("show");
    clearTimeout(showToast.timer);
    showToast.timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function emptyRow(columns, message = "No expenses recorded yet.") {
    return `<tr><td colspan="${columns}">
        <div class="empty-state">
            <strong>${message}</strong>
            Add an expense to see your records here.
        </div>
    </td></tr>`;
}

// ==========================================
// INITIAL SETUP
// ==========================================

function initialize() {
    $("todayDate").textContent = new Date().toLocaleDateString("en-IN", {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric"
    });

    $("expenseDate").value = localDateString();

    Object.keys(CATEGORIES).forEach(category => {
        $("expenseCategory").add(new Option(category, category));
        $("transactionCategory").add(new Option(category, category));
    });

    budget = Number(localStorage.getItem(BUDGET_KEY)) || 0;
    $("budgetInput").value = budget || "";

    const savedTheme = localStorage.getItem(THEME_KEY);
    if (savedTheme === "dark") {
        document.body.classList.add("dark");
        $("themeIcon").textContent = "☀";
        $("themeToggle").lastChild.textContent = " Light mode";
    }

    attachEvents();
    renderAll();
}

// ==========================================
// NAVIGATION
// ==========================================

function navigate(pageName) {
    const pages = [
        "dashboard", "transactions", "register",
        "categories", "analytics", "reports", "budgets"
    ];

    if (!pages.includes(pageName)) return;

    document.querySelectorAll(".page").forEach(page => {
        page.classList.toggle("active", page.id === pageName);
    });

    document.querySelectorAll(".nav-link[data-page]").forEach(button => {
        button.classList.toggle("active", button.dataset.page === pageName);
    });

    const titles = {
        dashboard: "Dashboard",
        transactions: "Transactions",
        register: "Expense Register",
        categories: "Categories",
        analytics: "Analytics",
        reports: "Reports",
        budgets: "Budgets"
    };

    $("pageTitle").textContent = titles[pageName];
    $("breadcrumb").textContent = titles[pageName];

    $("sidebar").classList.remove("open");

    if (pageName === "analytics") {
        setTimeout(renderTrendChart, 50);
    }

    if (pageName === "dashboard") {
        setTimeout(renderCharts, 50);
    }
}

// ==========================================
// EXPENSE MODAL
// ==========================================

function openModal(id = null) {
    $("expenseForm").reset();
    $("expenseDate").value = localDateString();
    $("expenseId").value = "";

    if (id) {
        const expense = expenses.find(e => e.id === id);
        if (!expense) return;

        $("modalTitle").textContent = "Edit Expense";
        $("expenseId").value = expense.id;
        $("expenseAmount").value = expense.amount;
        $("expenseDate").value = expense.date;
        $("expenseCategory").value = expense.category;
        $("expensePayment").value = expense.payment || "UPI";
        $("expenseMerchant").value = expense.merchant || "";
        $("expenseNote").value = expense.note || "";
    } else {
        $("modalTitle").textContent = "Add New Expense";
    }

    $("expenseModal").classList.add("open");
    $("expenseAmount").focus();
}

function closeModal() {
    $("expenseModal").classList.remove("open");
}

function handleExpenseSubmit(event) {
    event.preventDefault();

    const id = $("expenseId").value;
    const amount = Number($("expenseAmount").value);
    const date = $("expenseDate").value;
    const category = $("expenseCategory").value;
    const note = $("expenseNote").value.trim();

    if (!Number.isFinite(amount) || amount <= 0) {
        showToast("Please enter a valid amount.");
        return;
    }

    if (!date || date > localDateString()) {
        showToast("Please select a valid date.");
        return;
    }

    if (!CATEGORIES[category] || !note) {
        showToast("Please complete all required fields.");
        return;
    }

    const existing = expenses.find(e => e.id === id);

    const expense = {
        id: id || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random())),
        amount,
        date,
        category,
        note,
        payment: $("expensePayment").value,
        merchant: $("expenseMerchant").value.trim(),
        createdAt: existing?.createdAt || new Date().toISOString()
    };

    if (existing) {
        expenses = expenses.map(e => e.id === id ? expense : e);
        showToast("Expense updated successfully!");
    } else {
        expenses.push(expense);
        showToast("Expense added successfully!");
    }

    saveExpenses();
    closeModal();
    renderAll();
}

// ==========================================
// DELETE AND EDIT
// ==========================================

function editExpense(id) {
    openModal(id);
}

function deleteExpense(id) {
    const expense = expenses.find(e => e.id === id);
    if (!expense) return;

    if (!confirm(`Delete "${expense.note}" (${formatMoney(expense.amount)})?`)) return;

    expenses = expenses.filter(e => e.id !== id);
    saveExpenses();
    renderAll();
    showToast("Expense deleted.");
}

// ==========================================
// DASHBOARD CALCULATIONS
// ==========================================

function getDashboardExpenses() {
    const period = $("dashboardPeriod").value;
    const now = new Date();

    if (period === "all") return expenses;

    if (period === "month") {
        return monthExpenses();
    }

    if (period === "year") {
        return expenses.filter(e => e.date.startsWith(String(now.getFullYear())));
    }

    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 6);
    const start = localDateString(cutoff);

    return expenses.filter(e => e.date >= start && e.date <= localDateString());
}

function categoryTotals(list) {
    const result = {};

    list.forEach(expense => {
        result[expense.category] =
            (result[expense.category] || 0) + Number(expense.amount);
    });

    return result;
}

function renderDashboard() {
    const selected = getDashboardExpenses();
    const monthList = monthExpenses();
    const allTotal = total(expenses);

    $("totalSpending").textContent = formatMoney(total(selected));
    $("monthlySpending").textContent = formatMoney(total(monthList));
    $("allTimeSpending").textContent = formatMoney(allTotal);
    $("totalRecords").textContent = expenses.length.toLocaleString("en-IN");

    $("categoryTotal").textContent = formatMoney(total(selected));

    const sorted = [...expenses].sort((a, b) =>
        b.date.localeCompare(a.date) ||
        (b.createdAt || "").localeCompare(a.createdAt || "")
    );

    $("recentTransactions").innerHTML = sorted.length
        ? sorted.slice(0, 5).map(transactionRow).join("")
        : emptyRow(4);

    const categoryData = categoryTotals(selected);
    const top = Object.entries(categoryData).sort((a, b) => b[1] - a[1])[0];

    $("topCategoryContent").innerHTML = top
        ? `<div class="category-symbol" style="background:${CATEGORIES[top[0]].color}22">
                ${CATEGORIES[top[0]].icon}
           </div>
           <strong>${escapeHTML(top[0])}</strong>
           <p>Highest spending category in selected period</p>
           <h2>${formatMoney(top[1])}</h2>`
        : `<div class="empty-state">No category data yet.</div>`;

    renderBudgetMini();
    renderCharts();
}

// ==========================================
// TRANSACTION ROWS
// ==========================================

function transactionRow(e) {
    const category = CATEGORIES[e.category] || CATEGORIES.Other;

    return `<tr>
        <td>
            <div class="transaction-name">
                <div class="transaction-icon">${category.icon}</div>
                <div>
                    <strong>${escapeHTML(e.note)}</strong>
                    <small>${escapeHTML(e.merchant || "Personal expense")}</small>
                </div>
            </div>
        </td>
        <td><span class="category-pill">${escapeHTML(e.category)}</span></td>
        <td>${formatDate(e.date)}</td>
        <td class="amount-cell">${formatMoney(e.amount)}</td>
    </tr>`;
}

function fullTransactionRow(e) {
    const category = CATEGORIES[e.category] || CATEGORIES.Other;

    return `<tr>
        <td>
            <div class="transaction-name">
                <div class="transaction-icon">${category.icon}</div>
                <div>
                    <strong>${escapeHTML(e.note)}</strong>
                    <small>${escapeHTML(e.merchant || "Personal expense")}</small>
                </div>
            </div>
        </td>
        <td><span class="category-pill">${escapeHTML(e.category)}</span></td>
        <td>${formatDate(e.date)}</td>
        <td>${escapeHTML(e.payment || "Other")}</td>
        <td class="amount-cell">${formatMoney(e.amount)}</td>
        <td>
            <div class="action-buttons">
                <button class="action-button" data-edit="${escapeHTML(e.id)}">Edit</button>
                <button class="action-button delete-button" data-delete="${escapeHTML(e.id)}">Delete</button>
            </div>
        </td>
    </tr>`;
}

// ==========================================
// TRANSACTIONS PAGE
// ==========================================

function renderTransactions() {
    const search = $("transactionSearch").value.toLowerCase().trim();
    const category = $("transactionCategory").value;
    const sort = $("transactionSort").value;

    let list = expenses.filter(e => {
        const matchesSearch =
            e.note.toLowerCase().includes(search) ||
            (e.merchant || "").toLowerCase().includes(search) ||
            e.category.toLowerCase().includes(search);

        const matchesCategory = category === "all" || e.category === category;

        return matchesSearch && matchesCategory;
    });

    if (sort === "newest") {
        list.sort((a, b) => b.date.localeCompare(a.date));
    } else if (sort === "oldest") {
        list.sort((a, b) => a.date.localeCompare(b.date));
    } else if (sort === "highest") {
        list.sort((a, b) => b.amount - a.amount);
    } else {
        list.sort((a, b) => a.amount - b.amount);
    }

    $("transactionsTable").innerHTML = list.length
        ? list.map(fullTransactionRow).join("")
        : emptyRow(6, "No matching transactions found.");

    $("transactionCount").textContent =
        `Showing ${list.length} of ${expenses.length} transactions`;
}

// ==========================================
// EXPENSE REGISTER
// ==========================================

function renderRegister() {
    const list = [...expenses].sort((a, b) =>
        b.date.localeCompare(a.date)
    );

    $("registerCount").textContent = expenses.length;
    $("registerTotal").textContent = formatMoney(total(expenses));

    $("registerTable").innerHTML = list.length
        ? list.map((e, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${formatDate(e.date)}</td>
                <td><strong>${escapeHTML(e.note)}</strong>
                    ${e.merchant ? `<small> · ${escapeHTML(e.merchant)}</small>` : ""}
                </td>
                <td><span class="category-pill">${escapeHTML(e.category)}</span></td>
                <td>${escapeHTML(e.payment || "Other")}</td>
                <td class="amount-cell">${formatMoney(e.amount)}</td>
            </tr>
        `).join("")
        : emptyRow(6);
}

// ==========================================
// CATEGORY PAGE
// ==========================================

function renderCategories() {
    const totals = categoryTotals(expenses);
    const grandTotal = total(expenses);

    $("categoryCards").innerHTML = Object.entries(CATEGORIES).map(([name, info]) => {
        const amount = totals[name] || 0;
        const percentage = grandTotal ? amount / grandTotal * 100 : 0;
        const count = expenses.filter(e => e.category === name).length;

        return `<div class="category-card">
            <div class="category-card-top">
                <div class="category-symbol" style="background:${info.color}22">${info.icon}</div>
                <span class="category-pill">${percentage.toFixed(1)}%</span>
            </div>
            <h3>${name}</h3>
            <h2>${formatMoney(amount)}</h2>
            <div class="progress-track">
                <div class="progress-fill" style="width:${percentage}%;background:${info.color}"></div>
            </div>
            <p>${count} transaction${count === 1 ? "" : "s"}</p>
        </div>`;
    }).join("");
}

// ==========================================
// CHARTS
// ==========================================

function chartOptions() {
    const dark = document.body.classList.contains("dark");

    return {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
            legend: { display: false },
            tooltip: {
                callbacks: {
                    label: context => " " + formatMoney(context.raw)
                }
            }
        },
        scales: {
            x: {
                grid: { display: false },
                ticks: { color: dark ? "#a0b0b7" : "#84909e" },
                border: { display: false }
            },
            y: {
                beginAtZero: true,
                grid: { color: dark ? "#2b3b44" : "#edf0f4" },
                ticks: {
                    color: dark ? "#a0b0b7" : "#84909e",
                    callback: value => "₹" + Number(value).toLocaleString("en-IN")
                },
                border: { display: false }
            }
        }
    };
}

function renderCharts() {
    if (!$("monthlyChart")) return;

    const months = [];
    const values = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;

        months.push(date.toLocaleDateString("en-IN", { month: "short" }));
        values.push(total(expenses.filter(e => e.date.startsWith(key))));
    }

    const options = chartOptions();

    if (monthlyChart) monthlyChart.destroy();

    monthlyChart = new Chart($("monthlyChart"), {
        type: "bar",
        data: {
            labels: months,
            datasets: [{
                label: "Expenses",
                data: values,
                backgroundColor: "#238b6d",
                hoverBackgroundColor: "#14674f",
                borderRadius: 5,
                maxBarThickness: 35
            }]
        },
        options
    });

    const selected = getDashboardExpenses();
    const totals = categoryTotals(selected);
    const labels = Object.keys(totals);
    const data = Object.values(totals);

    const colors = labels.map(name => CATEGORIES[name].color);

    if (categoryChart) categoryChart.destroy();

    categoryChart = new Chart($("categoryChart"), {
        type: "doughnut",
        data: {
            labels,
            datasets: [{
                data,
                backgroundColor: colors,
                borderWidth: 3,
                borderColor: document.body.classList.contains("dark") ? "#18252d" : "#ffffff",
                hoverOffset: 5
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: "76%",
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: context => `${context.label}: ${formatMoney(context.raw)}`
                    }
                }
            }
        }
    });

    $("categoryLegend").innerHTML = labels.length
        ? labels.map((name, i) => `
            <div class="legend-item">
                <span class="legend-dot" style="background:${colors[i]}"></span>
                <span>${escapeHTML(name)}</span>
                <strong>${formatMoney(data[i])}</strong>
            </div>
        `).join("")
        : `<div class="empty-state">Add expenses to view categories.</div>`;
}

function renderTrendChart() {
    const canvas = $("trendChart");
    if (!canvas) return;

    const labels = [];
    const values = [];

    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setDate(1);
        date.setMonth(date.getMonth() - i);

        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        labels.push(date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }));
        values.push(total(expenses.filter(e => e.date.startsWith(key))));
    }

    if (trendChart) trendChart.destroy();

    trendChart = new Chart(canvas, {
        type: "line",
        data: {
            labels,
            datasets: [{
                label: "Spending",
                data: values,
                borderColor: "#21866a",
                backgroundColor: "rgba(33,134,106,.10)",
                fill: true,
                tension: .35,
                pointRadius: 4,
                pointBackgroundColor: "#21866a"
            }]
        },
        options: chartOptions()
    });
}

// ==========================================
// ANALYTICS
// ==========================================

function renderAnalytics() {
    const grandTotal = total(expenses);
    const average = expenses.length ? grandTotal / expenses.length : 0;
    const largest = expenses.length
        ? Math.max(...expenses.map(e => Number(e.amount)))
        : 0;

    const today = new Date();
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    const daysElapsed = Math.max(1, Math.floor((today - monthStart) / 86400000) + 1);
    const daily = total(monthExpenses()) / daysElapsed;

    const totals = categoryTotals(expenses);

    $("averageExpense").textContent = formatMoney(average);
    $("largestExpense").textContent = formatMoney(largest);
    $("dailyAverage").textContent = formatMoney(daily);
    $("activeCategories").textContent = Object.keys(totals).length;

    const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);

    $("analyticsBreakdown").innerHTML = sorted.length
        ? sorted.map(([name, amount]) => {
            const percentage = grandTotal ? amount / grandTotal * 100 : 0;
            return `<div>
                <div class="breakdown-heading">
                    <span>${CATEGORIES[name].icon} ${escapeHTML(name)}</span>
                    <span>${formatMoney(amount)} · ${percentage.toFixed(1)}%</span>
                </div>
                <div class="breakdown-line">
                    <div style="width:${percentage}%;background:${CATEGORIES[name].color}"></div>
                </div>
            </div>`;
        }).join("")
        : `<div class="empty-state">No analytics available yet.</div>`;

    renderTrendChart();
}

// ==========================================
// BUDGET MANAGEMENT
// ==========================================

function renderBudgetMini() {
    const spent = total(monthExpenses());
    const percentage = budget ? spent / budget * 100 : 0;

    $("budgetMiniAmount").textContent = budget ? formatMoney(budget) : "Not set";
    $("budgetMiniProgress").style.width = Math.min(percentage, 100) + "%";
    $("budgetMiniProgress").style.background = percentage > 100 ? "#dc6262" : "";

    $("budgetMiniText").textContent = budget
        ? `${percentage.toFixed(1)}% used · ${formatMoney(Math.max(0, budget - spent))} remaining`
        : "Set a budget to get started.";
}

function renderBudgetPage() {
    const spent = total(monthExpenses());
    const percentage = budget ? spent / budget * 100 : 0;
    const remaining = budget - spent;

    $("budgetInput").value = budget || "";

    $("budgetOverview").innerHTML = budget
        ? `<span>Spent this month</span>
           <h2>${formatMoney(spent)}</h2>
           <div class="progress-track">
               <div class="progress-fill" style="width:${Math.min(percentage, 100)}%;background:${percentage > 100 ? "#dc6262" : ""}"></div>
           </div>
           <p>${percentage.toFixed(1)}% of your monthly budget used.</p>
           <p>${remaining >= 0 ? formatMoney(remaining) + " remaining." : formatMoney(Math.abs(remaining)) + " over budget."}</p>`
        : `<div class="empty-state">
            <strong>No budget set yet</strong>
            Enter a monthly budget to start tracking your spending.
           </div>`;
}

function handleBudgetSubmit(event) {
    event.preventDefault();

    const amount = Number($("budgetInput").value);

    if (!Number.isFinite(amount) || amount <= 0) {
        showToast("Please enter a valid budget.");
        return;
    }

    budget = amount;
    localStorage.setItem(BUDGET_KEY, String(budget));

    renderAll();
    showToast("Monthly budget saved!");
}

// ==========================================
// REPORTS
// ==========================================

function getReportExpenses(period) {
    const now = new Date();
    const year = now.getFullYear();

    if (period === "all") return expenses;

    if (period === "year") {
        return expenses.filter(e => e.date.startsWith(String(year)));
    }

    if (period === "lastMonth") {
        const date = new Date(year, now.getMonth() - 1, 1);
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        return expenses.filter(e => e.date.startsWith(key));
    }

    return monthExpenses();
}

function generateReport() {
    const period = $("reportPeriod").value;
    const list = getReportExpenses(period);
    const amount = total(list);
    const categoryData = categoryTotals(list);
    const top = Object.entries(categoryData).sort((a, b) => b[1] - a[1])[0];

    $("reportOutput").innerHTML = `
        <div class="report-summary">
            <span>REPORT TOTAL</span>
            <h2>${formatMoney(amount)}</h2>
            <p>${list.length} transactions recorded in this period.</p>
            <hr style="border:0;border-top:1px solid var(--border);margin:17px 0">
            <p><strong>Top category:</strong> ${top ? escapeHTML(top[0]) : "No data"}</p>
            <p><strong>Average expense:</strong> ${formatMoney(list.length ? amount / list.length : 0)}</p>
        </div>
        <div style="margin-top:20px">
            <h3>Category Summary</h3>
            <div class="analytics-breakdown" style="margin-top:16px">
                ${Object.entries(categoryData).sort((a,b) => b[1]-a[1]).map(([name,value]) => `
                    <div>
                        <div class="breakdown-heading">
                            <span>${CATEGORIES[name].icon} ${escapeHTML(name)}</span>
                            <strong>${formatMoney(value)}</strong>
                        </div>
                        <div class="breakdown-line">
                            <div style="width:${amount ? value / amount * 100 : 0}%;background:${CATEGORIES[name].color}"></div>
                        </div>
                    </div>
                `).join("") || '<p class="empty-state">No expenses in this period.</p>'}
            </div>
        </div>`;

    $("exportReport").dataset.period = period;
}

// ==========================================
// CSV EXPORT
// ==========================================

function exportCSV(list = expenses, filename = "expenza-expenses.csv") {
    if (!list.length) {
        showToast("There are no expenses to export.");
        return;
    }

    const headers = ["Date", "Note", "Amount (INR)", "Category", "Payment Method", "Merchant"];

    const rows = list.map(e => [
        e.date,
        e.note,
        e.amount,
        e.category,
        e.payment || "",
        e.merchant || ""
    ]);

    const escapeCSV = value =>
        `"${String(value ?? "").replace(/"/g, '""')}"`;

    const csv = "\uFEFF" + [headers, ...rows]
        .map(row => row.map(escapeCSV).join(","))
        .join("\r\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = filename;
    link.click();

    URL.revokeObjectURL(url);
    showToast("CSV report downloaded!");
}

// ==========================================
// THEME
// ==========================================

function toggleTheme() {
    const dark = document.body.classList.toggle("dark");

    localStorage.setItem(THEME_KEY, dark ? "dark" : "light");

    $("themeIcon").textContent = dark ? "☀" : "☾";
    $("themeToggle").lastChild.textContent = dark ? " Light mode" : " Dark mode";

    renderCharts();

    if ($("analytics").classList.contains("active")) {
        renderTrendChart();
    }
}

// ==========================================
// RENDER EVERYTHING
// ==========================================

function renderAll() {
    renderDashboard();
    renderTransactions();
    renderRegister();
    renderCategories();
    renderAnalytics();
    renderBudgetPage();

    if ($("reports").classList.contains("active")) {
        generateReport();
    }
}

// ==========================================
// EVENT LISTENERS
// ==========================================

function attachEvents() {

    document.querySelectorAll(".nav-link[data-page]").forEach(button => {
        button.addEventListener("click", () => navigate(button.dataset.page));
    });

    document.querySelectorAll("[data-goto]").forEach(button => {
        button.addEventListener("click", () => navigate(button.dataset.goto));
    });

    $("addExpenseTop").addEventListener("click", () => openModal());
    $("addExpenseTransactions").addEventListener("click", () => openModal());

    $("closeModal").addEventListener("click", closeModal);
    $("cancelExpense").addEventListener("click", closeModal);

    $("expenseModal").addEventListener("click", event => {
        if (event.target === $("expenseModal")) closeModal();
    });

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") closeModal();
    });

    $("expenseForm").addEventListener("submit", handleExpenseSubmit);

    $("transactionsTable").addEventListener("click", event => {
        const editButton = event.target.closest("[data-edit]");
        const deleteButton = event.target.closest("[data-delete]");

        if (editButton) editExpense(editButton.dataset.edit);
        if (deleteButton) deleteExpense(deleteButton.dataset.delete);
    });

    $("transactionSearch").addEventListener("input", renderTransactions);
    $("transactionCategory").addEventListener("change", renderTransactions);
    $("transactionSort").addEventListener("change", renderTransactions);

    $("dashboardPeriod").addEventListener("change", renderDashboard);

    $("budgetForm").addEventListener("submit", handleBudgetSubmit);

    $("generateReport").addEventListener("click", generateReport);

    $("exportReport").addEventListener("click", () => {
        const period = $("exportReport").dataset.period || $("reportPeriod").value;
        exportCSV(getReportExpenses(period), `expenza-${period}-report.csv`);
    });

    $("exportRegister").addEventListener("click", () => {
        exportCSV(expenses, "expenza-expense-register.csv");
    });

    $("themeToggle").addEventListener("click", toggleTheme);

    $("menuToggle").addEventListener("click", () => {
        $("sidebar").classList.toggle("open");
    });

    $("reportPeriod").addEventListener("change", generateReport);
}

// ==========================================
// START APPLICATION
// ==========================================

initialize();
