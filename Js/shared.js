// Shared utilities used across all pages (app.js, goals.js, insights.js, assistant.js)
// Loaded via <script src="js/shared.js"> BEFORE each page's own script.

/**
 * Escape HTML special characters to prevent XSS when interpolating
 * user-controlled strings into innerHTML template strings.
 */
function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

/**
 * Safely coerce a value to a finite number, returning `fallback` (default 0)
 * if the value is not a valid number. Prevents NaN from silently propagating
 * through sums/reduces/charts.
 */
function toNumber(value, fallback = 0) {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
}

/**
 * Validate that a value is a positive finite number (used for amounts).
 */
function isValidPositiveAmount(value) {
    const n = parseFloat(value);
    return Number.isFinite(n) && n > 0;
}

/**
 * Format a numeric amount as Israeli Shekel currency, locale-aware,
 * consistent across the whole app.
 */
function formatCurrency(amount) {
    return '₪' + toNumber(amount, 0).toLocaleString('he-IL', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}

/**
 * fetch() wrapper that checks response.ok and throws a descriptive error
 * instead of silently parsing an error body as if it were valid JSON.
 */
async function apiFetch(url, options) {
    const response = await fetch(url, options);
    if (!response.ok) {
        throw new Error(`Request failed: ${response.status} ${response.statusText} (${url})`);
    }
    if (response.status === 204) return null; // no content (e.g. DELETE)
    return response.json();
}

/**
 * Show a dismissible error banner at the top of the page body.
 * Distinct from "no data" empty states — used for actual failures
 * (network errors, failed API calls) so users aren't left staring
 * at a silently-blank screen.
 */
function showErrorBanner(message) {
    let banner = document.getElementById('sharedErrorBanner');
    if (!banner) {
        banner = document.createElement('div');
        banner.id = 'sharedErrorBanner';
        banner.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;' +
            'background:#ef4444;color:#fff;padding:12px 20px;text-align:center;' +
            'font-family:inherit;display:flex;align-items:center;justify-content:center;gap:12px;';
        document.body.prepend(banner);
    }
    banner.innerHTML = '';

    const text = document.createElement('span');
    text.textContent = message; // textContent, not innerHTML -> safe even if message contains user data
    banner.appendChild(text);

    const closeBtn = document.createElement('button');
    closeBtn.textContent = '✕';
    closeBtn.style.cssText = 'background:none;border:none;color:#fff;cursor:pointer;font-size:16px;';
    closeBtn.addEventListener('click', () => banner.remove());
    banner.appendChild(closeBtn);
}

/**
 * Get all transactions from the last calendar month onward.
 */
function getLastMonthTransactions(transactions) {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return transactions.filter(t => new Date(t.date) >= lastMonth);
}

/**
 * Get transactions from the month before last month (for trend comparisons).
 */
function getPreviousMonthTransactions(transactions) {
    const now = new Date();
    const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return transactions.filter(t => {
        const date = new Date(t.date);
        return date >= twoMonthsAgo && date < lastMonth;
    });
}

/**
 * Sum expense transactions grouped by category.
 */
function getExpensesByCategory(transactionList) {
    const expenses = {};
    transactionList.filter(t => t.type === 'expense').forEach(t => {
        expenses[t.category] = (expenses[t.category] || 0) + toNumber(t.amount, 0);
    });
    return expenses;
}
