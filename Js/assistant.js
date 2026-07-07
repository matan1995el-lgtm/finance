// Assistant Page Logic
let transactions = [];
let categories = [];
let conversationState = 'intro';

document.addEventListener('DOMContentLoaded', async () => {
    await loadData();
    setupEventListeners();
    setupCsvImport();
});

async function loadData() {
    try {
        const [transactionsData, categoriesData] = await Promise.all([
            apiFetch('tables/transactions?limit=1000'),
            apiFetch('tables/categories?limit=100')
        ]);

        transactions = transactionsData.data || [];
        categories = categoriesData.data || [];
    } catch (error) {
        console.error('Error loading data:', error);
        showErrorBanner('שגיאה בטעינת הנתונים. בדוק את החיבור ונסה לרענן את הדף.');
    }
}

function setupEventListeners() {
    // Quick Action Buttons
    document.querySelectorAll('.quick-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const action = btn.dataset.action;
            handleQuickAction(action);
        });
    });
    
    // Chat Input
    const chatInput = document.getElementById('chatInput');
    const sendBtn = document.getElementById('sendBtn');
    
    sendBtn.addEventListener('click', () => {
        sendMessage();
    });
    
    chatInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') {
            sendMessage();
        }
    });
    
    // Accordion
    document.querySelectorAll('.accordion-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            const content = btn.nextElementSibling;
            const isOpen = btn.classList.contains('active');
            
            // Close all
            document.querySelectorAll('.accordion-btn').forEach(b => b.classList.remove('active'));
            document.querySelectorAll('.accordion-content').forEach(c => c.classList.remove('show'));
            
            // Open clicked one if it was closed
            if (!isOpen) {
                btn.classList.add('active');
                content.classList.add('show');
            }
        });
    });
}

function handleQuickAction(action) {
    switch (action) {
        case 'analyze':
            analyzeExpenses();
            break;
        case 'save':
            savingsTips();
            break;
        case 'budget':
            budgetHelp();
            break;
        case 'debt':
            debtHelp();
            break;
    }
}

function analyzeExpenses() {
    addBotMessage('בואו ננתח את ההוצאות שלך 🔍');
    
    setTimeout(() => {
        showTypingIndicator();
    }, 500);
    
    setTimeout(() => {
        hideTypingIndicator();
        
        const lastMonth = getLastMonthTransactions();
        const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        const expense = lastMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        const expensesByCategory = {};
        lastMonth.filter(t => t.type === 'expense').forEach(t => {
            expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + parseFloat(t.amount);
        });
        
        const topCategories = Object.entries(expensesByCategory)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);
        
        let message = `<strong>ניתוח חודש אחרון:</strong><br><br>`;
        message += `💰 הכנסות: ₪${income.toFixed(0)}<br>`;
        message += `💸 הוצאות: ₪${expense.toFixed(0)}<br>`;
        message += `📊 יתרה: ₪${(income - expense).toFixed(0)}<br><br>`;
        
        if (topCategories.length > 0) {
            message += `<strong>3 הקטגוריות הכי יקרות:</strong><br>`;
            topCategories.forEach(([cat, amount], i) => {
                const percentage = income > 0 ? (amount / income) * 100 : 0;
                message += `${i + 1}. ${cat}: ₪${amount.toFixed(0)} (${percentage.toFixed(1)}%)<br>`;
            });
        }
        
        if (expense > income) {
            message += `<br>⚠️ <strong>שים לב!</strong> אתה מוציא יותר ממה שאתה מרוויח. זה הזמן לפעול!`;
        } else {
            const savingsRate = ((income - expense) / income) * 100;
            message += `<br>✅ שיעור חיסכון: ${savingsRate.toFixed(1)}%`;
            if (savingsRate < 10) {
                message += ` - נמוך מדי, נסה להגיע ל-20%`;
            } else if (savingsRate >= 20) {
                message += ` - מעולה!`;
            }
        }
        
        addBotMessage(message);
    }, 2000);
}

function savingsTips() {
    addBotMessage('בואו נראה איך אתה יכול לחסוך יותר 💡');
    
    setTimeout(() => {
        showTypingIndicator();
    }, 500);
    
    setTimeout(() => {
        hideTypingIndicator();
        
        const lastMonth = getLastMonthTransactions();
        const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        const expense = lastMonth.filter(t => t.type === 'expense').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        const expensesByCategory = {};
        lastMonth.filter(t => t.type === 'expense').forEach(t => {
            expensesByCategory[t.category] = (expensesByCategory[t.category] || 0) + parseFloat(t.amount);
        });
        
        let message = `<strong>טיפים לחיסכון מבוססים על ההוצאות שלך:</strong><br><br>`;
        
        const tips = [];
        
        // Check eating out / food
        if (expensesByCategory['מזון ומשקאות'] && income > 0) {
            const foodPercentage = (expensesByCategory['מזון ומשקאות'] / income) * 100;
            if (foodPercentage > 20) {
                tips.push(`🍔 נסה לצמצם הוצאות על מזון ב-20% - זה יחסוך לך ₪${(expensesByCategory['מזון ומשקאות'] * 0.2).toFixed(0)} בחודש`);
            }
        }
        
        // Check entertainment
        if (expensesByCategory['בילויים'] && income > 0) {
            const entPercentage = (expensesByCategory['בילויים'] / income) * 100;
            if (entPercentage > 15) {
                tips.push(`🎉 בילויים תופסים ${entPercentage.toFixed(1)}% מההכנסה - שקול פעילויות חינמיות/זולות יותר`);
            }
        }
        
        // Check shopping
        if (expensesByCategory['קניות'] && income > 0) {
            const shopPercentage = (expensesByCategory['קניות'] / income) * 100;
            if (shopPercentage > 10) {
                tips.push(`🛍️ קניות מיותרות? נסה כלל 24 שעות - חכה יום לפני קניה`);
            }
        }
        
        // General tips
        tips.push(`💰 הכלל הזהב: חסוך 20% מההכנסה באופן אוטומטי בתחילת החודש`);
        tips.push(`📝 רשום כל הוצאה - מודעות זה הצעד הראשון לשליטה`);
        tips.push(`🎯 הגדר יעדי חיסכון ספציפיים - זה מוטיבציה!`);
        
        message += tips.map((tip, i) => `${i + 1}. ${tip}`).join('<br><br>');
        
        addBotMessage(message);
    }, 2000);
}

function budgetHelp() {
    addBotMessage('בואו נבנה לך תקציב חכם 📊');
    
    setTimeout(() => {
        showTypingIndicator();
    }, 500);
    
    setTimeout(() => {
        hideTypingIndicator();
        
        const lastMonth = getLastMonthTransactions();
        const income = lastMonth.filter(t => t.type === 'income').reduce((sum, t) => sum + parseFloat(t.amount), 0);
        
        let message = `<strong>תקציב מומלץ לפי שיטת 50/30/20:</strong><br><br>`;
        
        if (income > 0) {
            const essential = income * 0.5;
            const wants = income * 0.3;
            const savings = income * 0.2;
            
            message += `💡 <strong>הוצאות חיוניות (50%)</strong> - ₪${essential.toFixed(0)}<br>`;
            message += `   דיור, חשבונות, מזון בסיסי, תחבורה<br><br>`;
            
            message += `🎯 <strong>רצונות (30%)</strong> - ₪${wants.toFixed(0)}<br>`;
            message += `   בילויים, אוכל במסעדות, קניות<br><br>`;
            
            message += `💰 <strong>חיסכון (20%)</strong> - ₪${savings.toFixed(0)}<br>`;
            message += `   חיסכון, יעדים, השקעות<br><br>`;
            
            message += `<strong>איך להתחיל?</strong><br>`;
            message += `1. עבור ללשונית "יעדים"<br>`;
            message += `2. לחץ על "הגדר תקציב"<br>`;
            message += `3. הגדר תקציב לכל קטגוריה<br>`;
            message += `4. קבל התראות כשמתקרבים לגבול`;
        } else {
            message += `נראה שאין לך הכנסות רשומות בחודש האחרון.<br><br>`;
            message += `התחל לרשום הכנסות והוצאות והאפליקציה תעזור לך לבנות תקציב מותאם!`;
        }
        
        addBotMessage(message);
    }, 2000);
}

function debtHelp() {
    addBotMessage('בואו נבנה תוכנית יציאה מהמינוס 🚀');
    
    setTimeout(() => {
        showTypingIndicator();
    }, 500);
    
    setTimeout(() => {
        hideTypingIndicator();
        
        let message = `<strong>צעדים ליציאה מהמינוס:</strong><br><br>`;
        
        message += `<strong>שלב 1: הבן את המצב</strong><br>`;
        message += `• כמה המינוס הנוכחי?<br>`;
        message += `• מה ההכנסה החודשית?<br>`;
        message += `• מה ההוצאות החודשיות?<br><br>`;
        
        message += `<strong>שלב 2: צור תוכנית</strong><br>`;
        message += `• עבור ללשונית "יעדים"<br>`;
        message += `• לחץ על "צור תוכנית"<br>`;
        message += `• הזן את הנתונים<br>`;
        message += `• האפליקציה תחשב לך לוח זמנים!<br><br>`;
        
        message += `<strong>שלב 3: פעל!</strong><br>`;
        message += `• צמצם הוצאות מיותרות<br>`;
        message += `• התמקד בשליש הכי יקר של ההוצאות<br>`;
        message += `• נסה להגדיל הכנסות (שעות נוספות, פרילנס)<br>`;
        message += `• עקוב אחר התקדמות יומיומית<br><br>`;
        
        message += `💪 <strong>זכור:</strong> יציאה מהמינוס זה מרתון, לא ספרינט. אבל זה אפשרי!`;
        
        addBotMessage(message);
    }, 2000);
}

function sendMessage() {
    const input = document.getElementById('chatInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    addUserMessage(message);
    input.value = '';
    
    // Simple keyword-based responses
    setTimeout(() => {
        showTypingIndicator();
    }, 500);
    
    setTimeout(() => {
        hideTypingIndicator();
        
        const lowerMessage = message.toLowerCase();
        
        if (lowerMessage.includes('תודה') || lowerMessage.includes('יפה')) {
            addBotMessage('שמח לעזור! 😊 יש עוד משהו שאוכל לסייע בו?');
        } else if (lowerMessage.includes('חיסכון') || lowerMessage.includes('לחסוך')) {
            savingsTips();
        } else if (lowerMessage.includes('תקציב')) {
            budgetHelp();
        } else if (lowerMessage.includes('מינוס') || lowerMessage.includes('חוב')) {
            debtHelp();
        } else if (lowerMessage.includes('ניתוח') || lowerMessage.includes('הוצאות')) {
            analyzeExpenses();
        } else {
            addBotMessage('אני יכול לעזור לך עם:<br><br>• ניתוח הוצאות<br>• טיפים לחיסכון<br>• בניית תקציב<br>• יציאה מהמינוס<br><br>על מה תרצה לשמוע?');
        }
    }, 1500);
}

function addUserMessage(message) {
    const chatMessages = document.getElementById('chatMessages');
    const messageEl = document.createElement('div');
    messageEl.className = 'message user-message';
    messageEl.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-user"></i>
        </div>
        <div class="message-content">
            <p>${escapeHtml(message)}</p>
        </div>
    `;
    chatMessages.appendChild(messageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// NOTE: bot messages are allowed to contain trusted inline HTML (e.g. <br>) because
// they originate from this app's own hardcoded strings, never from user/CSV input.
// User-supplied content must NEVER be passed into addBotMessage() unescaped.
function addBotMessage(message) {
    const chatMessages = document.getElementById('chatMessages');
    const messageEl = document.createElement('div');
    messageEl.className = 'message bot-message';
    messageEl.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-robot"></i>
        </div>
        <div class="message-content">
            <p>${message}</p>
        </div>
    `;
    chatMessages.appendChild(messageEl);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function showTypingIndicator() {
    const chatMessages = document.getElementById('chatMessages');
    const indicator = document.createElement('div');
    indicator.className = 'message bot-message typing-indicator-message';
    indicator.innerHTML = `
        <div class="message-avatar">
            <i class="fas fa-robot"></i>
        </div>
        <div class="message-content">
            <div class="typing-indicator">
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
                <div class="typing-dot"></div>
            </div>
        </div>
    `;
    chatMessages.appendChild(indicator);
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

function hideTypingIndicator() {
    const indicator = document.querySelector('.typing-indicator-message');
    if (indicator) {
        indicator.remove();
    }
}
// CSV Import
function setupCsvImport() {
    const uploadArea = document.getElementById('uploadArea');
    const fileInput = document.getElementById('csvFileInput');
    
    uploadArea.addEventListener('click', () => {
        fileInput.click();
    });
    
    uploadArea.addEventListener('dragover', (e) => {
        e.preventDefault();
        uploadArea.classList.add('drag-over');
    });
    
    uploadArea.addEventListener('dragleave', () => {
        uploadArea.classList.remove('drag-over');
    });
    
    uploadArea.addEventListener('drop', (e) => {
        e.preventDefault();
        uploadArea.classList.remove('drag-over');
        
        const files = e.dataTransfer.files;
        if (files.length > 0) {
            handleFile(files[0]);
        }
    });
    
    fileInput.addEventListener('change', (e) => {
        if (e.target.files.length > 0) {
            handleFile(e.target.files[0]);
        }
    });
}

function handleFile(file) {
    if (!file.name.endsWith('.csv')) {
        alert('אנא העלה קובץ CSV בלבד');
        return;
    }
    
    const reader = new FileReader();
    reader.onload = async (e) => {
        const content = e.target.result;
        await parseAndImportCsv(content);
    };
    reader.readAsText(file, 'UTF-8');
}

async function parseAndImportCsv(content) {
    const progressEl = document.getElementById('importProgress');
    const statusEl = document.getElementById('importStatus');
    const progressBar = document.getElementById('importProgressBar');
    
    progressEl.style.display = 'block';
    statusEl.textContent = 'מנתח קובץ...';
    progressBar.style.width = '10%';
    
    try {
        // Parse CSV using PapaParse (handles quoted fields, escaped commas, etc.
        // correctly - a hand-rolled split(',') breaks on any quoted field).
        const parsed = Papa.parse(content, { skipEmptyLines: true });
        const lines = parsed.data;
        if (!lines.length) {
            throw new Error('הקובץ ריק');
        }
        const headers = lines[0].map(h => String(h).trim());

        // Try to identify columns
        const dateIndex = headers.findIndex(h => h.includes('תאריך') || h.toLowerCase().includes('date'));
        const descIndex = headers.findIndex(h => h.includes('תיאור') || h.includes('פירוט') || h.toLowerCase().includes('description'));
        const amountIndex = headers.findIndex(h => h.includes('סכום') || h.toLowerCase().includes('amount'));
        const typeIndex = headers.findIndex(h => h.includes('חובה') || h.includes('זכות') || h.toLowerCase().includes('type'));
        
        if (dateIndex === -1 || amountIndex === -1) {
            throw new Error('לא הצלחתי לזהות את עמודות התאריך והסכום');
        }
        
        statusEl.textContent = 'מייבא עסקאות...';
        progressBar.style.width = '30%';
        
        let imported = 0;
        let skipped = 0;
        const transactionsToImport = [];
        
        for (let i = 1; i < lines.length; i++) {
            const cols = lines[i].map(c => String(c).trim());
            
            if (cols.length < 2) { skipped++; continue; }
            
            const dateStr = cols[dateIndex] || '';
            const rawAmountStr = cols[amountIndex] || '';
            const amountStr = rawAmountStr.replace(/[^\d.-]/g, '');
            const amount = Math.abs(toNumber(amountStr, NaN));
            
            if (!Number.isFinite(amount) || amount === 0) { skipped++; continue; }
            
            // Determine type
            let type = 'expense';
            if (typeIndex !== -1 && cols[typeIndex]) {
                const typeStr = cols[typeIndex].toLowerCase();
                if (typeStr.includes('זכות') || typeStr.includes('credit') || typeStr.includes('+')) {
                    type = 'income';
                }
            } else if (rawAmountStr.includes('+') || toNumber(rawAmountStr, 0) > 0) {
                type = 'income';
            }
            
            // Parse date (assumes DD/MM/YYYY - the common Israeli bank export format).
            // If parsing fails or yields an invalid date, skip the row with a warning
            // instead of silently importing a wrong/garbage date.
            let date = null;
            const dateParts = dateStr.split(/[\/\-\.]/);
            if (dateParts.length === 3) {
                const candidate = new Date(dateParts[2], dateParts[1] - 1, dateParts[0]);
                if (!isNaN(candidate.getTime())) date = candidate;
            }
            if (!date) {
                console.warn(`Row ${i + 1}: could not parse date "${dateStr}", skipping row`);
                skipped++;
                continue;
            }
            
            // Get description - sanitized before storing/rendering anywhere downstream
            // (transaction descriptions are later shown via innerHTML in app.js).
            let description = descIndex !== -1 && cols[descIndex] ? cols[descIndex] : 'עסקה מיובאת';
            description = escapeHtml(description).slice(0, 200);
            
            // Try to categorize
            let category = categorizeTransaction(description, type);
            
            transactionsToImport.push({
                type,
                amount,
                category,
                description,
                date: date.toISOString()
            });
        }
        
        statusEl.textContent = `שומר ${transactionsToImport.length} עסקאות...`;
        progressBar.style.width = '60%';
        
        // Import in small concurrent batches instead of one sequential await per row
        // (previous implementation awaited every POST one at a time, which is slow
        // for large files).
        const BATCH_SIZE = 10;
        for (let i = 0; i < transactionsToImport.length; i += BATCH_SIZE) {
            const batch = transactionsToImport.slice(i, i + BATCH_SIZE);
            const results = await Promise.allSettled(batch.map(tx => apiFetch('tables/transactions', {
                method: 'POST',
                headers: {'Content-Type': 'application/json'},
                body: JSON.stringify(tx)
            })));

            results.forEach(r => {
                if (r.status === 'fulfilled') {
                    imported++;
                } else {
                    skipped++;
                    console.error('Failed to import row:', r.reason);
                }
            });

            const progress = 60 + (40 * Math.min(i + BATCH_SIZE, transactionsToImport.length) / transactionsToImport.length);
            progressBar.style.width = progress + '%';
        }
        
        const skippedNote = skipped > 0 ? ` (${skipped} שורות דולגו עקב נתונים לא תקינים)` : '';
        statusEl.textContent = `✅ יובאו בהצלחה ${imported} עסקאות!${skippedNote}`;
        progressBar.style.width = '100%';
        
        setTimeout(() => {
            progressEl.style.display = 'none';
            alert(`יובאו בהצלחה ${imported} עסקאות!${skippedNote} מעבר לדשבורד...`);
            window.location.href = 'index.html';
        }, 2000);
        
    } catch (error) {
        statusEl.textContent = '❌ שגיאה בייבוא: ' + error.message;
        console.error('Import error:', error);
    }
}

function categorizeTransaction(description, type) {
    const desc = description.toLowerCase();
    
    if (type === 'income') {
        if (desc.includes('משכורת') || desc.includes('salary')) return 'משכורת';
        if (desc.includes('מתנה') || desc.includes('gift')) return 'מתנות';
        return 'אחר';
    }
    
    // Expense categorization
    if (desc.includes('סופר') || desc.includes('מזון') || desc.includes('market')) return 'מזון ומשקאות';
    if (desc.includes('דלק') || desc.includes('תחבורה') || desc.includes('רכב')) return 'תחבורה';
    if (desc.includes('ביגוד') || desc.includes('קניון') || desc.includes('קנ')) return 'קניות';
    if (desc.includes('בילוי') || desc.includes('קולנוע') || desc.includes('מסעדה')) return 'בילויים';
    if (desc.includes('רופא') || desc.includes('רוקח') || desc.includes('בריאות')) return 'בריאות';
    if (desc.includes('חשמל') || desc.includes('מים') || desc.includes('ארנונה') || desc.includes('גז')) return 'חשבונות';
    if (desc.includes('שכירות') || desc.includes('דיור') || desc.includes('משכנתא')) return 'דיור';
    if (desc.includes('לימוד') || desc.includes('ספר') || desc.includes('קורס')) return 'חינוך';
    
    return 'אחר';
}

// Helper Functions
function getLastMonthTransactions() {
    const now = new Date();
    const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    return transactions.filter(t => new Date(t.date) >= lastMonth);
}
