// Insights Page Logic
let transactions = [];
let categories = [];
let comparisonChart = null;

// Standard expense percentages (based on financial advice)
const STANDARD_PERCENTAGES = {
    'מזון ומשקאות': 15,
    'תחבורה': 10,
    'דיור': 30,
    'בילויים': 10,
    'בריאות': 5,
    'חשבונות': 10,
    'חינוך': 5,
    'קניות': 10,
    'אחר': 5
};

document.addEventListener('DOMContentLoaded', async () => {
    await loadData();
    calculateFinancialScore();
    updateInsights();
    generateRecommendations();
    setupAnalysisTabs();
    renderComparisonChart();
    renderBreakdownTable();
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

function calculateFinancialScore() {
    if (transactions.length === 0) {
        document.getElementById('scoreValue').textContent = '--';
        document.getElementById('scoreDescription').textContent = 'אין מספיק נתונים לחישוב ציון';
        return;
    }
    
    let score = 100;
    const reasons = [];
    
    // Get last month transactions
    const lastMonth = getLastMonthTransactions();
    const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount || 0), 0);
    const expense = lastMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount || 0), 0);
    
    // Savings rate
    const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;
    if (savingsRate < 0) {
        score -= 30;
        reasons.push('אתה מוציא יותר ממה שאתה מרוויח');
    } else if (savingsRate < 10) {
        score -= 20;
        reasons.push('שיעור החיסכון נמוך מדי');
    } else if (savingsRate >= 20) {
        reasons.push('שיעור חיסכון מצוין!');
    }
    
    // Check category spending
    const expensesByCategory = getExpensesByCategory(lastMonth);
    for (const [category, amount] of Object.entries(expensesByCategory)) {
        if (income > 0) {
            const percentage = (amount / income) * 100;
            const standard = STANDARD_PERCENTAGES[category] || 10;
            if (percentage > standard * 1.5) {
                score -= 10;
                reasons.push(`הוצאות יתר בקטגוריית ${category}`);
            }
        }
    }
    
    // Transaction regularity
    if (transactions.length < 10) {
        score -= 15;
        reasons.push('רשום עסקאות באופן קבוע יותר');
    }
    
    score = Math.max(0, Math.min(100, score));
    
    const scoreEl = document.getElementById('scoreValue');
    const descEl = document.getElementById('scoreDescription');
    
    scoreEl.textContent = Math.round(score);
    
    let description = '';
    if (score >= 80) {
        description = '🎉 מעולה! אתה מנהל את הכספים שלך בצורה נהדרת!';
    } else if (score >= 60) {
        description = '👍 טוב! יש מקום לשיפור אבל אתה בכיוון הנכון.';
    } else if (score >= 40) {
        description = '⚠️ בינוני. כדאי להתחיל לעבוד על שיפור ההרגלים הפיננסיים.';
    } else {
        description = '🚨 זקוק לתשומת לב! עליך לשפר את ניהול הכספים באופן דחוף.';
    }
    
    if (reasons.length > 0) {
        description += '<br><br><strong>נקודות לשיפור:</strong><br>• ' + reasons.join('<br>• ');
    }
    
    descEl.innerHTML = description;
    
    // Color the score circle
    const circle = document.getElementById('scoreCircle');
    if (score >= 80) {
        circle.style.borderColor = '#10b981';
    } else if (score >= 60) {
        circle.style.borderColor = '#f59e0b';
    } else {
        circle.style.borderColor = '#ef4444';
    }
}

function updateInsights() {
    const lastMonth = getLastMonthTransactions();
    const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const expense = lastMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    // Savings rate
    const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;
    document.getElementById('savingsRate').textContent = savingsRate.toFixed(1) + '%';
    
    // Top category
    const expensesByCategory = getExpensesByCategory(lastMonth);
    const topCategory = Object.entries(expensesByCategory).sort((a, b) => b[1] - a[1])[0];
    if (topCategory) {
        const cat = categories.find(c => c.name === topCategory[0]);
        document.getElementById('topCategory').textContent = (cat?.icon || '') + ' ' + topCategory[0];
    }
    
    // Average daily
    const daysInMonth = 30;
    const avgDaily = expense / daysInMonth;
    document.getElementById('avgDaily').textContent = formatCurrency(avgDaily);
    
    // Trend
    const previousMonth = getPreviousMonthTransactions();
    const previousExpense = previousMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    if (previousExpense > 0) {
        const change = ((expense - previousExpense) / previousExpense) * 100;
        const trendEl = document.getElementById('trendValue');
        if (change > 0) {
            trendEl.textContent = '+' + change.toFixed(1) + '%';
            trendEl.style.color = '#ef4444';
        } else {
            trendEl.textContent = change.toFixed(1) + '%';
            trendEl.style.color = '#10b981';
        }
    }
}

function generateRecommendations() {
    const recommendations = [];
    const lastMonth = getLastMonthTransactions();
    const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const expense = lastMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    // Check if spending more than earning
    if (expense > income) {
        recommendations.push({
            icon: 'exclamation-triangle',
            priority: 'high',
            title: 'הוצאות עולות על הכנסות!',
            description: `אתה מוציא ₪${(expense - income).toFixed(2)} יותר ממה שאתה מרוויח. זה הזמן לצמצם הוצאות!`
        });
    }
    
    // Check savings rate
    const savingsRate = income > 0 ? ((income - expense) / income) * 100 : 0;
    if (savingsRate < 10 && savingsRate >= 0) {
        recommendations.push({
            icon: 'piggy-bank',
            priority: 'high',
            title: 'שיעור חיסכון נמוך',
            description: `אתה חוסך רק ${savingsRate.toFixed(1)}% מההכנסה. מומלץ לחסוך לפחות 20% מההכנסה החודשית.`
        });
    }
    
    // Check high spending categories
    const expensesByCategory = getExpensesByCategory(lastMonth);
    for (const [category, amount] of Object.entries(expensesByCategory)) {
        if (income > 0) {
            const percentage = (amount / income) * 100;
            const standard = STANDARD_PERCENTAGES[category] || 10;
            if (percentage > standard * 1.5) {
                const cat = categories.find(c => c.name === category);
                recommendations.push({
                    icon: 'chart-pie',
                    priority: 'medium',
                    title: `הוצאות גבוהות ב${category}`,
                    description: `אתה מוציא ${percentage.toFixed(1)}% מההכנסה על ${category}. המומלץ הוא ${standard}%. נסה לצמצם ב-${formatCurrency(amount - (income * standard / 100))}.`
                });
            }
        }
    }
    
    // Good savings
    if (savingsRate >= 20) {
        recommendations.push({
            icon: 'trophy',
            priority: 'low',
            title: 'כל הכבוד!',
            description: `אתה חוסך ${savingsRate.toFixed(1)}% מההכנסה - זה מעולה! המשך כך!`
        });
    }
    
    // No data
    if (transactions.length < 5) {
        recommendations.push({
            icon: 'info-circle',
            priority: 'medium',
            title: 'רשום יותר עסקאות',
            description: 'ככל שתרשום יותר עסקאות, כך ההמלצות יהיו מדויקות יותר ותוכל לנהל את הכספים שלך טוב יותר.'
        });
    }
    
    renderRecommendations(recommendations);
}

function renderRecommendations(recommendations) {
    const container = document.getElementById('recommendationsList');
    
    if (recommendations.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--text-secondary);">אין המלצות כרגע. המשך לרשום עסקאות!</p>';
        return;
    }
    
    container.innerHTML = recommendations.map(rec => `
        <div class="recommendation-item priority-${rec.priority}">
            <div class="recommendation-icon">
                <i class="fas fa-${rec.icon}"></i>
            </div>
            <div class="recommendation-content">
                <h3>${rec.title}</h3>
                <p>${rec.description}</p>
            </div>
        </div>
    `).join('');
}

function setupAnalysisTabs() {
    const tabs = document.querySelectorAll('.tab-btn');
    tabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const targetId = tab.dataset.tab;
            
            // Update tabs
            tabs.forEach(t => t.classList.remove('active'));
            tab.classList.add('active');
            
            // Update content
            document.querySelectorAll('.tab-content').forEach(content => {
                content.classList.remove('active');
            });
            document.getElementById(targetId).classList.add('active');
            
            // Load content based on tab
            if (targetId === 'patterns') {
                renderPatterns();
            } else if (targetId === 'warnings') {
                renderWarnings();
            }
        });
    });
}

function renderComparisonChart() {
    const ctx = document.getElementById('comparisonChart');
    const lastMonth = getLastMonthTransactions();
    const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    const expensesByCategory = getExpensesByCategory(lastMonth);
    const labels = Object.keys(expensesByCategory);
    const actualData = labels.map(cat => {
        const amount = expensesByCategory[cat];
        return income > 0 ? (amount / income) * 100 : 0;
    });
    const recommendedData = labels.map(cat => STANDARD_PERCENTAGES[cat] || 10);
    
    comparisonChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'ההוצאה שלך (%)',
                    data: actualData,
                    backgroundColor: 'rgba(239, 68, 68, 0.7)',
                    borderColor: 'rgba(239, 68, 68, 1)',
                    borderWidth: 2
                },
                {
                    label: 'ההמלצה (%)',
                    data: recommendedData,
                    backgroundColor: 'rgba(16, 185, 129, 0.7)',
                    borderColor: 'rgba(16, 185, 129, 1)',
                    borderWidth: 2
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    rtl: true
                },
                tooltip: {
                    rtl: true,
                    callbacks: {
                        label: function(context) {
                            return context.dataset.label + ': ' + context.parsed.y.toFixed(1) + '%';
                        }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return value + '%';
                        }
                    }
                }
            }
        }
    });
}

function renderPatterns() {
    const patterns = [];
    
    // Analyze patterns
    const lastMonth = getLastMonthTransactions();
    const expensesByCategory = getExpensesByCategory(lastMonth);
    
    // Weekend spending
    const weekendExpenses = lastMonth.filter(t => {
        const date = new Date(t.date);
        const day = date.getDay();
        return t.type === 'expense' && (day === 5 || day === 6);
    });
    
    if (weekendExpenses.length > 0) {
        const weekendTotal = weekendExpenses.reduce((sum, t) => sum + parseFloat(t.amount), 0);
        patterns.push({
            icon: 'calendar-week',
            title: 'הוצאות בסופי שבוע',
            description: `אתה מוציא ₪${weekendTotal.toFixed(2)} בממוצע בסופי שבוע. שקול לתכנן פעילויות חסכוניות יותר.`
        });
    }
    
    // Most expensive day
    const expensesByDay = {};
    lastMonth.filter(t => t.type === 'expense').forEach(t => {
        const date = new Date(t.date).toLocaleDateString('he-IL');
        expensesByDay[date] = (expensesByDay[date] || 0) + parseFloat(t.amount);
    });
    
    const maxDay = Object.entries(expensesByDay).sort((a, b) => b[1] - a[1])[0];
    if (maxDay) {
        patterns.push({
            icon: 'calendar-day',
            title: 'היום היקר ביותר',
            description: `ביום ${maxDay[0]} הוצאת ₪${maxDay[1].toFixed(2)} - הכי הרבה בחודש האחרון.`
        });
    }
    
    const container = document.getElementById('patternsList');
    if (patterns.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">אין מספיק נתונים לזיהוי דפוסים</p>';
        return;
    }
    
    container.innerHTML = patterns.map(pattern => `
        <div class="pattern-item">
            <div class="pattern-icon">
                <i class="fas fa-${pattern.icon}"></i>
            </div>
            <div class="pattern-content">
                <h3>${pattern.title}</h3>
                <p>${pattern.description}</p>
            </div>
        </div>
    `).join('');
}

function renderWarnings() {
    const warnings = [];
    const lastMonth = getLastMonthTransactions();
    const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    const expense = lastMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
    
    // Deficit warning
    if (expense > income) {
        warnings.push({
            icon: 'exclamation-triangle',
            title: 'גירעון חודשי',
            description: `אתה במינוס של ₪${(expense - income).toFixed(2)} בחודש האחרון. חשוב לטפל בזה מיד!`
        });
    }
    
    // High category spending
    const expensesByCategory = getExpensesByCategory(lastMonth);
    for (const [category, amount] of Object.entries(expensesByCategory)) {
        if (income > 0) {
            const percentage = (amount / income) * 100;
            const standard = STANDARD_PERCENTAGES[category] || 10;
            if (percentage > standard * 2) {
                warnings.push({
                    icon: 'exclamation-circle',
                    title: `הוצאת יתר - ${category}`,
                    description: `אתה מוציא פי ${(percentage / standard).toFixed(1)} מהמומלץ בקטגוריה זו!`
                });
            }
        }
    }
    
    const container = document.getElementById('warningsList');
    if (warnings.length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--success-color); padding: 40px;"><i class="fas fa-check-circle" style="font-size: 48px; margin-bottom: 16px;"></i><br>אין התראות! אתה מנהל את הכספים שלך מצוין!</p>';
        return;
    }
    
    container.innerHTML = warnings.map(warning => `
        <div class="warning-item">
            <div class="warning-icon">
                <i class="fas fa-${warning.icon}"></i>
            </div>
            <div class="warning-content">
                <h3>${warning.title}</h3>
                <p>${warning.description}</p>
            </div>
        </div>
    `).join('');
}

function renderBreakdownTable() {
    const lastMonth = getLastMonthTransactions();
    const expensesByCategory = getExpensesByCategory(lastMonth);
    const totalExpense = Object.values(expensesByCategory).reduce((sum, amount) => sum + amount, 0);
    
    const container = document.getElementById('breakdownTable');
    
    if (Object.keys(expensesByCategory).length === 0) {
        container.innerHTML = '<p style="text-align: center; color: var(--text-secondary); padding: 40px;">אין נתונים להצגה</p>';
        return;
    }
    
    const rows = Object.entries(expensesByCategory)
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount]) => {
            const percentage = totalExpense > 0 ? (amount / totalExpense) * 100 : 0;
            const cat = categories.find(c => c.name === category);
            return `
                <tr>
                    <td>
                        <div class="category-cell">
                            <span class="category-icon">${cat?.icon || '💰'}</span>
                            ${category}
                        </div>
                    </td>
                    <td class="amount-cell">${formatCurrency(amount)}</td>
                    <td class="percentage-cell">${percentage.toFixed(1)}%</td>
                    <td class="progress-cell">
                        <div class="mini-progress">
                            <div class="mini-progress-fill" style="width: ${percentage}%"></div>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    
    container.innerHTML = `
        <table>
            <thead>
                <tr>
                    <th>קטגוריה</th>
                    <th>סכום</th>
                    <th>אחוז</th>
                    <th>התפלגות</th>
                </tr>
            </thead>
            <tbody>
                ${rows}
            </tbody>
        </table>
    `;
}

// Helper Functions
function getLastMonthTransactions() {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return transactions.filter(t => new Date(t.date) >= lastMonth);
}

function getPreviousMonthTransactions() {
    const now = new Date();
    const twoMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 2, 1);
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return transactions.filter(t => {
        const date = new Date(t.date);
        return date >= twoMonthsAgo && date < lastMonth;
    });
}

function getExpensesByCategory(transactionList) {
    const expenses = {};
    transactionList.filter(t => t.type === 'expense').forEach(t => {
        expenses[t.category] = (expenses[t.category] || 0) + parseFloat(t.amount);
    });
    return expenses;
}

function formatCurrency(amount) {
    return '₪' + parseFloat(amount).toLocaleString('he-IL', {
        minimumFractionDigits: 0,
        maximumFractionDigits: 2
    });
}
