// Goals Page Logic
let transactions = [];
let categories = [];
let goals = [];
let budgets = [];
let currentPlan = null;

document.addEventListener('DOMContentLoaded', async () => {
    await loadData();
    await loadGoals();
    await loadBudgets();
    loadPlan();
    setupEventListeners();
    renderBudgets();
    renderGoals();
    calculateDailyBudget();
});

async function loadData() {
    try {
        const [transactionsRes, categoriesRes] = await Promise.all([
            fetch('tables/transactions?limit=1000'),
            fetch('tables/categories?limit=100')
        ]);
        
        const transactionsData = await transactionsRes.json();
        const categoriesData = await categoriesRes.json();
        
        transactions = transactionsData.data || [];
        categories = categoriesData.data || [];
    } catch (error) {
        console.error('Error loading data:', error);
    }
}

async function loadGoals() {
    try {
        const response = await fetch('tables/goals?limit=100');
        const data = await response.json();
        goals = data.data || [];
    } catch (error) {
        console.error('Error loading goals:', error);
    }
}

async function loadBudgets() {
    try {
        const response = await fetch('tables/budgets?limit=100');
        const data = await response.json();
        budgets = data.data || [];
    } catch (error) {
        console.error('Error loading budgets:', error);
    }
}

function loadPlan() {
    const savedPlan = localStorage.getItem('financialPlan');
    if (savedPlan) {
        currentPlan = JSON.parse(savedPlan);
        renderPlan();
    }
}

function savePlan(plan) {
    currentPlan = plan;
    localStorage.setItem('financialPlan', JSON.stringify(plan));
    renderPlan();
}

function renderPlan() {
    const container = document.getElementById('planContent');
    
    if (!currentPlan) {
        container.innerHTML = `
            <div class="empty-plan">
                <i class="fas fa-clipboard-list"></i>
                <p>טרם הגדרת תוכנית יציאה מהמינוס</p>
                <p class="small">לחץ על "צור תוכנית" כדי להתחיל</p>
            </div>
        `;
        return;
    }
    
    // Calculate progress
    const monthsSinceStart = Math.floor((Date.now() - new Date(currentPlan.startDate).getTime()) / (30 * 24 * 60 * 60 * 1000));
    const expectedProgress = Math.min(monthsSinceStart * currentPlan.monthlySavings, currentPlan.debt);
    const actualSavings = calculateActualSavings(new Date(currentPlan.startDate));
    const progressPercentage = Math.min((actualSavings / currentPlan.debt) * 100, 100);
    
    const monthsRemaining = Math.max(0, Math.ceil((currentPlan.debt - actualSavings) / currentPlan.monthlySavings));
    const completionDate = new Date();
    completionDate.setMonth(completionDate.getMonth() + monthsRemaining);
    
    container.innerHTML = `
        <div class="active-plan">
            <div class="plan-stats">
                <div class="plan-stat">
                    <div class="plan-stat-value">₪${currentPlan.debt.toFixed(0)}</div>
                    <div class="plan-stat-label">מינוס התחלתי</div>
                </div>
                <div class="plan-stat">
                    <div class="plan-stat-value">₪${currentPlan.monthlySavings.toFixed(0)}</div>
                    <div class="plan-stat-label">חיסכון חודשי</div>
                </div>
                <div class="plan-stat">
                    <div class="plan-stat-value">${monthsRemaining}</div>
                    <div class="plan-stat-label">חודשים נותרו</div>
                </div>
                <div class="plan-stat">
                    <div class="plan-stat-value">${completionDate.toLocaleDateString('he-IL')}</div>
                    <div class="plan-stat-label">תאריך יעד</div>
                </div>
            </div>
            
            <div class="plan-progress-bar">
                <div class="plan-progress-fill" style="width: ${progressPercentage}%">
                    ${progressPercentage.toFixed(1)}%
                </div>
            </div>
            
            <div class="plan-message">
                ${progressPercentage >= 100 ? 
                    '🎉 מזל טוב! השגת את היעד שלך!' :
                    actualSavings >= expectedProgress ?
                        `💪 מצוין! אתה ${actualSavings > expectedProgress ? 'לפני' : 'בדיוק ב'}לוח הזמנים!` :
                        `⚠️ קצת מאחורי לוח הזמנים. נסה לחסוך עוד ₪${(expectedProgress - actualSavings).toFixed(0)} החודש.`
                }
            </div>
        </div>
    `;
}

function calculateActualSavings(startDate) {
    const relevantTransactions = transactions.filter(t => new Date(t.date) >= startDate);
    const income = relevantTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const expense = relevantTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    return Math.max(0, income - expense);
}

function renderBudgets() {
    const container = document.getElementById('budgetsGrid');
    
    // Populate category select
    const categorySelect = document.getElementById('budgetCategory');
    categorySelect.innerHTML = '<option value="">בחר קטגוריה</option>';
    categories.filter(c => c.type === 'expense').forEach(cat => {
        categorySelect.innerHTML += `<option value="${cat.name}">${cat.icon} ${cat.name}</option>`;
    });
    
    if (budgets.length === 0) {
        container.innerHTML = `
            <p style="grid-column: 1/-1; text-align: center; color: var(--text-secondary); padding: 40px;">
                לא הוגדרו תקציבים. לחץ על "הגדר תקציב" כדי להתחיל.
            </p>
        `;
        return;
    }
    
    // Calculate spending for current month
    const thisMonth = new Date();
    const monthStart = new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 1);
    const monthTransactions = transactions.filter(t => new Date(t.date) >= monthStart && t.type === 'expense');
    
    container.innerHTML = budgets.map(budget => {
        const spent = monthTransactions
            .filter(t => t.category === budget.category)
            .reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        const percentage = budget.monthly_limit > 0 ? (spent / budget.monthly_limit) * 100 : 0;
        const alertThreshold = budget.alert_threshold || 80;
        
        let status = 'ok';
        if (percentage >= 100) status = 'danger';
        else if (percentage >= alertThreshold) status = 'warning';
        
        const cat = categories.find(c => c.name === budget.category);
        
        return `
            <div class="budget-item status-${status}">
                <div class="budget-item-header">
                    <div class="budget-category-name">
                        <span class="budget-category-icon">${cat?.icon || '💰'}</span>
                        ${budget.category}
                    </div>
                    <div class="budget-actions">
                        <button class="budget-edit-btn" onclick="editBudget('${budget.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="budget-delete-btn" onclick="deleteBudget('${budget.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="budget-amounts">
                    <span class="budget-spent">₪${spent.toFixed(0)}</span>
                    <span class="budget-limit">מתוך ₪${budget.monthly_limit.toFixed(0)}</span>
                </div>
                <div class="budget-progress-bar">
                    <div class="budget-progress-fill" style="width: ${Math.min(percentage, 100)}%"></div>
                </div>
                <div class="budget-percentage">${percentage.toFixed(1)}% נוצל</div>
            </div>
        `;
    }).join('');
}

function renderGoals() {
    const container = document.getElementById('goalsList');
    
    if (goals.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-bullseye"></i>
                <p>טרם הגדרת יעדי חיסכון</p>
                <button class="btn btn-primary" onclick="document.getElementById('addGoalBtn').click()">
                    הוסף יעד ראשון
                </button>
            </div>
        `;
        return;
    }
    
    container.innerHTML = goals.map(goal => {
        const percentage = goal.target_amount > 0 ? (goal.current_amount / goal.target_amount) * 100 : 0;
        const deadline = new Date(goal.deadline);
        const daysRemaining = Math.ceil((deadline - Date.now()) / (24 * 60 * 60 * 1000));
        
        return `
            <div class="goal-item">
                <div class="goal-header">
                    <div class="goal-info">
                        <h3>${goal.title}</h3>
                        <div class="goal-deadline">
                            <i class="fas fa-calendar"></i>
                            ${deadline.toLocaleDateString('he-IL')} (${daysRemaining} ימים)
                        </div>
                    </div>
                    <div class="goal-actions">
                        <button class="btn btn-primary" style="width: auto; padding: 8px 16px;" onclick="updateGoalAmount('${goal.id}')">
                            <i class="fas fa-plus"></i> הוסף
                        </button>
                        <button class="edit-btn" onclick="editGoal('${goal.id}')">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="delete-btn" onclick="deleteGoal('${goal.id}')">
                            <i class="fas fa-trash"></i>
                        </button>
                    </div>
                </div>
                <div class="goal-progress">
                    <div class="goal-amounts">
                        <span class="goal-current">₪${goal.current_amount.toFixed(0)}</span>
                        <span class="goal-target">/ ₪${goal.target_amount.toFixed(0)}</span>
                    </div>
                    <div class="goal-progress-bar">
                        <div class="goal-progress-fill" style="width: ${Math.min(percentage, 100)}%"></div>
                    </div>
                    <div class="goal-percentage">${percentage.toFixed(1)}% הושג</div>
                </div>
            </div>
        `;
    }).join('');
}

function calculateDailyBudget() {
    const thisMonth = new Date();
    const monthStart = new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 1);
    const monthEnd = new Date(thisMonth.getFullYear(), thisMonth.getMonth() + 1, 0);
    
    const daysInMonth = monthEnd.getDate();
    const daysRemaining = monthEnd.getDate() - thisMonth.getDate() + 1;
    
    const monthTransactions = transactions.filter(t => new Date(t.date) >= monthStart);
    const income = monthTransactions.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const expense = monthTransactions.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    const remaining = income - expense;
    const dailyBudget = remaining / daysRemaining;
    
    document.getElementById('dailyBudget').innerHTML = `
        <span class="amount" style="color: ${dailyBudget >= 0 ? 'var(--success-color)' : 'var(--danger-color)'}">
            ₪${Math.abs(dailyBudget).toFixed(0)}
        </span>
        <span class="label">${dailyBudget >= 0 ? 'זמין להוצאה היום' : 'חריגה יומית'}</span>
    `;
    
    const progressPercentage = income > 0 ? (expense / income) * 100 : 0;
    document.getElementById('dailyProgress').style.width = Math.min(progressPercentage, 100) + '%';
    document.getElementById('dailyProgress').style.background = progressPercentage > 100 ? 'var(--danger-color)' : 'white';
    
    document.getElementById('dailyProgressText').textContent = 
        `הוצאת ₪${expense.toFixed(0)} מתוך ₪${income.toFixed(0)} (${progressPercentage.toFixed(1)}%)`;
}
// Event Listeners
function setupEventListeners() {
    // Create Plan
    document.getElementById('createPlanBtn').addEventListener('click', () => {
        document.getElementById('planModal').classList.add('show');
    });
    
    document.getElementById('closePlanModal').addEventListener('click', () => {
        document.getElementById('planModal').classList.remove('show');
    });
    
    document.getElementById('cancelPlanBtn').addEventListener('click', () => {
        document.getElementById('planModal').classList.remove('show');
    });
    
    document.getElementById('planForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const plan = {
            debt: parseFloat(document.getElementById('currentDebt').value),
            monthlyIncome: parseFloat(document.getElementById('monthlyIncome').value),
            monthlySavings: parseFloat(document.getElementById('monthlySavingsGoal').value),
            startDate: new Date().toISOString()
        };
        
        savePlan(plan);
        document.getElementById('planModal').classList.remove('show');
        document.getElementById('planForm').reset();
    });
    
    // Add Budget
    document.getElementById('addBudgetBtn').addEventListener('click', () => {
        document.getElementById('budgetModal').classList.add('show');
    });
    
    document.getElementById('closeBudgetModal').addEventListener('click', () => {
        document.getElementById('budgetModal').classList.remove('show');
    });
    
    document.getElementById('cancelBudgetBtn').addEventListener('click', () => {
        document.getElementById('budgetModal').classList.remove('show');
    });
    
    document.getElementById('budgetForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const budgetData = {
            category: document.getElementById('budgetCategory').value,
            monthly_limit: parseFloat(document.getElementById('monthlyLimit').value),
            alert_threshold: parseInt(document.getElementById('alertThreshold').value)
        };
        
        try {
            await fetch('tables/budgets', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(budgetData)
            });
            
            await loadBudgets();
            renderBudgets();
            document.getElementById('budgetModal').classList.remove('show');
            document.getElementById('budgetForm').reset();
        } catch (error) {
            alert('שגיאה בשמירת התקציב');
        }
    });
    
    // Add Goal
    document.getElementById('addGoalBtn').addEventListener('click', () => {
        document.getElementById('goalModal').classList.add('show');
        document.getElementById('goalModalTitle').textContent = 'הוסף יעד חיסכון';
        document.getElementById('goalForm').reset();
    });
    
    document.getElementById('closeGoalModal').addEventListener('click', () => {
        document.getElementById('goalModal').classList.remove('show');
    });
    
    document.getElementById('cancelGoalBtn').addEventListener('click', () => {
        document.getElementById('goalModal').classList.remove('show');
    });
    
    document.getElementById('goalForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        
        const goalId = document.getElementById('goalId').value;
        const goalData = {
            title: document.getElementById('goalTitle').value,
            target_amount: parseFloat(document.getElementById('targetAmount').value),
            current_amount: parseFloat(document.getElementById('currentAmount').value),
            deadline: new Date(document.getElementById('deadline').value).toISOString(),
            status: 'active'
        };
        
        try {
            if (goalId) {
                await fetch(`tables/goals/${goalId}`, {
                    method: 'PUT',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify(goalData)
                });
            } else {
                await fetch('tables/goals', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify(goalData)
                });
            }
            
            await loadGoals();
            renderGoals();
            document.getElementById('goalModal').classList.remove('show');
        } catch (error) {
            alert('שגיאה בשמירת היעד');
        }
    });
}

// Global Functions
window.editBudget = async function(id) {
    const budget = budgets.find(b => b.id === id);
    if (!budget) return;
    
    document.getElementById('budgetCategory').value = budget.category;
    document.getElementById('monthlyLimit').value = budget.monthly_limit;
    document.getElementById('alertThreshold').value = budget.alert_threshold;
    document.getElementById('budgetModal').classList.add('show');
};

window.deleteBudget = async function(id) {
    if (!confirm('האם אתה בטוח שברצונך למחוק תקציב זה?')) return;
    
    try {
        await fetch(`tables/budgets/${id}`, { method: 'DELETE' });
        await loadBudgets();
        renderBudgets();
    } catch (error) {
        alert('שגיאה במחיקת התקציב');
    }
};

window.editGoal = async function(id) {
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    
    document.getElementById('goalId').value = goal.id;
    document.getElementById('goalTitle').value = goal.title;
    document.getElementById('targetAmount').value = goal.target_amount;
    document.getElementById('currentAmount').value = goal.current_amount;
    document.getElementById('deadline').value = goal.deadline.split('T')[0];
    document.getElementById('goalModalTitle').textContent = 'ערוך יעד';
    document.getElementById('goalModal').classList.add('show');
};

window.deleteGoal = async function(id) {
    if (!confirm('האם אתה בטוח שברצונך למחוק יעד זה?')) return;
    
    try {
        await fetch(`tables/goals/${id}`, { method: 'DELETE' });
        await loadGoals();
        renderGoals();
    } catch (error) {
        alert('שגיאה במחיקת היעד');
    }
};

window.updateGoalAmount = async function(id) {
    const amount = prompt('כמה תרצה להוסיף ליעד זה?');
    if (!amount || isNaN(amount)) return;
    
    const goal = goals.find(g => g.id === id);
    if (!goal) return;
    
    goal.current_amount = parseFloat(goal.current_amount) + parseFloat(amount);
    
    try {
        await fetch(`tables/goals/${id}`, {
            method: 'PUT',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify(goal)
        });
        
        await loadGoals();
        renderGoals();
    } catch (error) {
        alert('שגיאה בעדכון היעד');
    }
};
