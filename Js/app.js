// Global State
let transactions = [];
let categories = [];
let filteredTransactions = [];
let currentEditId = null;

// Chart instances
let categoryChart = null;
let trendChart = null;

// Initialize App
document.addEventListener('DOMContentLoaded', () => {
    initializeApp();
    setupEventListeners();
});

async function initializeApp() {
    try {
        await loadCategories();
        await loadTransactions();
        updateUI();
        initializeCharts();
    } catch (error) {
        console.error('Error initializing app:', error);
    }
}

// API Functions
async function loadCategories() {
    try {
        const data = await apiFetch('tables/categories?limit=100');
        categories = data.data || [];
        populateCategorySelects();
    } catch (error) {
        console.error('Error loading categories:', error);
        showErrorBanner('שגיאה בטעינת הקטגוריות. בדוק את החיבור ונסה לרענן את הדף.');
    }
}

async function loadTransactions() {
    try {
        const data = await apiFetch('tables/transactions?limit=1000&sort=-date');
        transactions = data.data || [];
        filteredTransactions = [...transactions];
    } catch (error) {
        console.error('Error loading transactions:', error);
        showErrorBanner('שגיאה בטעינת העסקאות. בדוק את החיבור ונסה לרענן את הדף.');
    }
}

async function createTransaction(transactionData) {
    return apiFetch('tables/transactions', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(transactionData)
    });
}

async function updateTransaction(id, transactionData) {
    return apiFetch(`tables/transactions/${id}`, {
        method: 'PUT',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify(transactionData)
    });
}

async function deleteTransaction(id) {
    return apiFetch(`tables/transactions/${id}`, {
        method: 'DELETE'
    });
}

// UI Functions
function updateUI() {
    updateSummaryCards();
    renderTransactionsList();
    updateCharts();
}

function updateSummaryCards() {
    const income = filteredTransactions
        .filter(t => t.type === 'income')
        .reduce((sum, t) => sum + parseFloat(t.amount || 0), 0);
    
    const expense = filteredTransactions
        .filter(t => t.type === 'expense')
        .reduce((sum, t) => sum + parseFloat(t.amount || 0), 0);
    
    const balance = income - expense;
    
    document.getElementById('totalIncome').textContent = formatCurrency(income);
    document.getElementById('totalExpense').textContent = formatCurrency(expense);
    
    const balanceEl = document.getElementById('balance');
    balanceEl.textContent = formatCurrency(balance);
    balanceEl.className = 'amount';
    if (balance > 0) {
        balanceEl.classList.add('positive');
    } else if (balance < 0) {
        balanceEl.classList.add('negative');
    }
}

function renderTransactionsList() {
    const listContainer = document.getElementById('transactionsList');
    const emptyState = document.getElementById('emptyState');
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    
    // Filter by search
    let displayTransactions = filteredTransactions.filter(t => {
        if (!searchTerm) return true;
        return (
            t.description?.toLowerCase().includes(searchTerm) ||
            t.category?.toLowerCase().includes(searchTerm)
        );
    });
    
    if (displayTransactions.length === 0) {
        listContainer.innerHTML = '';
        emptyState.classList.add('show');
        return;
    }
    
    emptyState.classList.remove('show');
    
    listContainer.innerHTML = displayTransactions.map(transaction => {
        const category = categories.find(c => c.name === transaction.category);
        const icon = category?.icon || '💰';
        const color = category?.color || '#6366f1';
        const date = new Date(transaction.date);
        const formattedDate = date.toLocaleDateString('he-IL');
        const safeDescription = escapeHtml(transaction.description || transaction.category);
        const safeCategory = escapeHtml(transaction.category);
        const safeId = escapeHtml(transaction.id);
        
        return `
            <div class="transaction-item">
                <div class="transaction-info">
                    <div class="transaction-icon" style="background: ${color}20; color: ${color}">
                        ${icon}
                    </div>
                    <div class="transaction-details">
                        <h3>${safeDescription}</h3>
                        <div class="transaction-meta">
                            <span><i class="fas fa-tag"></i> ${safeCategory}</span>
                            <span><i class="fas fa-calendar"></i> ${formattedDate}</span>
                        </div>
                    </div>
                </div>
                <div class="transaction-amount ${transaction.type}">
                    ${transaction.type === 'income' ? '+' : '-'}${formatCurrency(transaction.amount)}
                </div>
                <div class="transaction-actions">
                    <button class="edit-btn" onclick="editTransaction('${safeId}')">
                        <i class="fas fa-edit"></i>
                    </button>
                    <button class="delete-btn" onclick="confirmDeleteTransaction('${safeId}')">
                        <i class="fas fa-trash"></i>
                    </button>
                </div>
            </div>
        `;
    }).join('');
}

function populateCategorySelects() {
    const categorySelect = document.getElementById('category');
    const filterCategorySelect = document.getElementById('filterCategory');
    
    // Clear existing options except first
    categorySelect.innerHTML = '<option value="">בחר קטגוריה</option>';
    filterCategorySelect.innerHTML = '<option value="all">כל הקטגוריות</option>';
    
    // Group categories by type
    const expenseCategories = categories.filter(c => c.type === 'expense');
    const incomeCategories = categories.filter(c => c.type === 'income');
    
    // Add expense categories
    if (expenseCategories.length > 0) {
        const expenseGroup = document.createElement('optgroup');
        expenseGroup.label = 'הוצאות';
        expenseCategories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.name;
            option.textContent = `${cat.icon} ${cat.name}`;
            option.dataset.type = 'expense';
            expenseGroup.appendChild(option);
        });
        categorySelect.appendChild(expenseGroup);
    }
    
    // Add income categories
    if (incomeCategories.length > 0) {
        const incomeGroup = document.createElement('optgroup');
        incomeGroup.label = 'הכנסות';
        incomeCategories.forEach(cat => {
            const option = document.createElement('option');
            option.value = cat.name;
            option.textContent = `${cat.icon} ${cat.name}`;
            option.dataset.type = 'income';
            incomeGroup.appendChild(option);
        });
        categorySelect.appendChild(incomeGroup);
    }
    
    // Add all categories to filter
    categories.forEach(cat => {
        const option = document.createElement('option');
        option.value = cat.name;
        option.textContent = `${cat.icon} ${cat.name}`;
        filterCategorySelect.appendChild(option);
    });
}
// Charts
function initializeCharts() {
    const categoryCtx = document.getElementById('categoryChart');
    const trendCtx = document.getElementById('trendChart');
    
    categoryChart = new Chart(categoryCtx, {
        type: 'doughnut',
        data: {
            labels: [],
            datasets: [{
                data: [],
                backgroundColor: [],
                borderWidth: 2,
                borderColor: '#fff'
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    rtl: true,
                    labels: {
                        padding: 15,
                        font: {
                            size: 12,
                            family: 'Segoe UI'
                        }
                    }
                },
                tooltip: {
                    rtl: true,
                    callbacks: {
                        label: function(context) {
                            const label = context.label || '';
                            const value = formatCurrency(context.parsed);
                            return `${label}: ${value}`;
                        }
                    }
                }
            }
        }
    });
    
    trendChart = new Chart(trendCtx, {
        type: 'line',
        data: {
            labels: [],
            datasets: [
                {
                    label: 'הכנסות',
                    data: [],
                    borderColor: '#10b981',
                    backgroundColor: 'rgba(16, 185, 129, 0.1)',
                    tension: 0.4,
                    fill: true
                },
                {
                    label: 'הוצאות',
                    data: [],
                    borderColor: '#ef4444',
                    backgroundColor: 'rgba(239, 68, 68, 0.1)',
                    tension: 0.4,
                    fill: true
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: {
                intersect: false,
                mode: 'index'
            },
            plugins: {
                legend: {
                    position: 'bottom',
                    rtl: true,
                    labels: {
                        padding: 15,
                        font: {
                            size: 12,
                            family: 'Segoe UI'
                        }
                    }
                },
                tooltip: {
                    rtl: true,
                    callbacks: {
                        label: function(context) {
                            const label = context.dataset.label || '';
                            const value = formatCurrency(context.parsed.y);
                            return `${label}: ${value}`;
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '₪' + value.toLocaleString('he-IL');
                        }
                    }
                }
            }
        }
    });
    
    updateCharts();
}

function updateCharts() {
    updateCategoryChart();
    updateTrendChart();
}

function updateCategoryChart() {
    if (!categoryChart) return;
    
    // Calculate expenses by category
    const expensesByCategory = {};
    filteredTransactions
        .filter(t => t.type === 'expense')
        .forEach(t => {
            expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + parseFloat(t.amount);
        });
    
    const labels = Object.keys(expensesByCategory);
    const data = Object.values(expensesByCategory);
    const colors = labels.map(label => {
        const category = categories.find(c => c.name === label);
        return category?.color || '#6366f1';
    });
    
    categoryChart.data.labels = labels;
    categoryChart.data.datasets[0].data = data;
    categoryChart.data.datasets[0].backgroundColor = colors;
    categoryChart.update();
}

function updateTrendChart() {
    if (!trendChart) return;
    
    // Get last 6 months
    const months = [];
    const incomeData = [];
    const expenseData = [];
    
    for (let i = 5; i >= 0; i--) {
        const date = new Date();
        date.setMonth(date.getMonth() - i);
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        const monthName = date.toLocaleDateString('he-IL', { month: 'short', year: 'numeric' });
        
        months.push(monthName);
        
        const monthIncome = filteredTransactions
            .filter(t => {
                const tDate = new Date(t.date);
                const tKey = `${tDate.getFullYear()}-${String(tDate.getMonth() + 1).padStart(2, '0')}`;
                return t.type === 'income' && tKey === monthKey;
            })
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        const monthExpense = filteredTransactions
            .filter(t => {
                const tDate = new Date(t.date);
                const tKey = `${tDate.getFullYear()}-${String(tDate.getMonth() + 1).padStart(2, '0')}`;
                return t.type === 'expense' && tKey === monthKey;
            })
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        incomeData.push(monthIncome);
        expenseData.push(monthExpense);
    }
    
    trendChart.data.labels = months;
    trendChart.data.datasets[0].data = incomeData;
    trendChart.data.datasets[1].data = expenseData;
    trendChart.update();
}

// Modal Functions
function openTransactionModal(editId = null) {
    const modal = document.getElementById('transactionModal');
    const form = document.getElementById('transactionForm');
    const modalTitle = document.getElementById('modalTitle');
    
    currentEditId = editId;
    
    if (editId) {
        // Edit mode
        modalTitle.textContent = 'ערוך עסקה';
        const transaction = transactions.find(t => t.id === editId);
        if (transaction) {
            document.getElementById('transactionId').value = transaction.id;
            document.getElementById('transactionType').value = transaction.type;
            document.getElementById('amount').value = transaction.amount;
            document.getElementById('description').value = transaction.description || '';
            document.getElementById('date').value = transaction.date.split('T')[0];
            
            // Update type toggle
            document.querySelectorAll('.toggle-btn').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.type === transaction.type);
            });
            
            // Update category options
            updateCategoryOptions(transaction.type);
            document.getElementById('category').value = transaction.category;
        }
    } else {
        // Add mode
        modalTitle.textContent = 'הוסף עסקה';
        form.reset();
        document.getElementById('transactionType').value = 'expense';
        document.getElementById('date').value = new Date().toISOString().split('T')[0];
        document.querySelectorAll('.toggle-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.type === 'expense');
        });
        updateCategoryOptions('expense');
    }
    
    modal.classList.add('show');
}

function closeTransactionModal() {
    const modal = document.getElementById('transactionModal');
    modal.classList.remove('show');
    currentEditId = null;
}

function updateCategoryOptions(type) {
    const categorySelect = document.getElementById('category');
    const options = categorySelect.querySelectorAll('option:not(:first-child)');
    
    options.forEach(option => {
        if (option.parentElement.tagName === 'OPTGROUP') {
            const optgroup = option.parentElement;
            optgroup.style.display = 
                (type === 'expense' && optgroup.label === 'הוצאות') ||
                (type === 'income' && optgroup.label === 'הכנסות') ? '' : 'none';
        }
    });
    
    categorySelect.value = '';
}

// Event Listeners
function setupEventListeners() {
    // Add Transaction Button
    document.getElementById('addTransactionBtn').addEventListener('click', () => {
        openTransactionModal();
    });
    
    // Close Modal Buttons
    document.getElementById('closeModal').addEventListener('click', closeTransactionModal);
    document.getElementById('cancelBtn').addEventListener('click', closeTransactionModal);
    
    // Modal backdrop click
    document.getElementById('transactionModal').addEventListener('click', (e) => {
        if (e.target.id === 'transactionModal') {
            closeTransactionModal();
        }
    });
    
    // Type Toggle
    document.querySelectorAll('.toggle-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const type = btn.dataset.type;
            document.getElementById('transactionType').value = type;
            document.querySelectorAll('.toggle-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            updateCategoryOptions(type);
        });
    });
    
    // Form Submit
    document.getElementById('transactionForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const amountValue = document.getElementById('amount').value;
        if (!isValidPositiveAmount(amountValue)) {
            alert('אנא הזן סכום תקין (מספר חיובי גדול מאפס).');
            return;
        }

        const dateValue = document.getElementById('date').value;
        if (!dateValue) {
            alert('אנא בחר תאריך.');
            return;
        }

        const formData = {
            type: document.getElementById('transactionType').value,
            amount: toNumber(amountValue),
            category: document.getElementById('category').value,
            description: document.getElementById('description').value,
            date: new Date(dateValue).toISOString()
        };

        const submitBtn = document.querySelector('#transactionForm button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;

        try {
            if (currentEditId) {
                await updateTransaction(currentEditId, formData);
            } else {
                await createTransaction(formData);
            }
            
            await loadTransactions();
            applyFilters();
            closeTransactionModal();
        } catch (error) {
            console.error('Error saving transaction:', error);
            alert('שגיאה בשמירת העסקה. נסה שוב.');
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });
    
    // Filters
    document.getElementById('filterType').addEventListener('change', applyFilters);
    document.getElementById('filterCategory').addEventListener('change', applyFilters);
    document.getElementById('filterPeriod').addEventListener('change', applyFilters);
    
    // Reset Filters
    document.getElementById('resetFilters').addEventListener('click', () => {
        document.getElementById('filterType').value = 'all';
        document.getElementById('filterCategory').value = 'all';
        document.getElementById('filterPeriod').value = 'all';
        applyFilters();
    });
    
    // Search
    document.getElementById('searchInput').addEventListener('input', renderTransactionsList);
    
    // Delete Modal
    document.getElementById('closeDeleteModal').addEventListener('click', closeDeleteModal);
    document.getElementById('cancelDelete').addEventListener('click', closeDeleteModal);
    document.getElementById('deleteModal').addEventListener('click', (e) => {
        if (e.target.id === 'deleteModal') {
            closeDeleteModal();
        }
    });
}

// Filter Functions
function applyFilters() {
    const type = document.getElementById('filterType').value;
    const category = document.getElementById('filterCategory').value;
    const period = document.getElementById('filterPeriod').value;
    
    filteredTransactions = transactions.filter(transaction => {
        // Type filter
        if (type !== 'all' && transaction.type !== type) return false;
        
        // Category filter
        if (category !== 'all' && transaction.category !== category) return false;
        
        // Period filter
        if (period !== 'all') {
            const transactionDate = new Date(transaction.date);
            const now = new Date();
            
            switch (period) {
                case 'today':
                    if (transactionDate.toDateString() !== now.toDateString()) return false;
                    break;
                case 'week':
                    const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
                    if (transactionDate < weekAgo) return false;
                    break;
                case 'month':
                    const monthAgo = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
                    if (transactionDate < monthAgo) return false;
                    break;
                case 'year':
                    const yearAgo = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
                    if (transactionDate < yearAgo) return false;
                    break;
            }
        }
        
        return true;
    });
    
    updateUI();
}

// Delete Functions
let deleteTransactionId = null;

function confirmDeleteTransaction(id) {
    deleteTransactionId = id;
    document.getElementById('deleteModal').classList.add('show');
}

function closeDeleteModal() {
    document.getElementById('deleteModal').classList.remove('show');
    deleteTransactionId = null;
}

document.getElementById('confirmDelete').addEventListener('click', async () => {
    if (deleteTransactionId) {
        try {
            await deleteTransaction(deleteTransactionId);
            await loadTransactions();
            applyFilters();
            closeDeleteModal();
        } catch (error) {
            alert('שגיאה במחיקת העסקה. נסה שוב.');
        }
    }
});

// Global Functions
window.editTransaction = openTransactionModal;
window.confirmDeleteTransaction = confirmDeleteTransaction;

// Utility Functions
// formatCurrency, toNumber, escapeHtml, apiFetch, showErrorBanner now live in js/shared.js
