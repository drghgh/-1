// ===== Plate POS System - JavaScript =====
// المطور: AS3G
// نظام نقاط البيع المتقدم

// ===== حماية أدوات المطورين فقط =====

// ===== المتغيرات العامة =====
let currentUser = null;
let isActivated = false;
let activationExpiry = null;
let isDevToolsOpen = false;
let currentPage = 'dashboard';
let cart = [];
let products = [];
let customers = [];
let sales = [];
let users = [
    { username: 'admin', password: 'admin123', role: 'admin', name: 'المدير' },
    { username: 'cashier', password: 'cash123', role: 'cashier', name: 'الكاشير' }
];

// إعدادات النظام
let settings = {
    storeName: 'AS3G Store',
    storeAddress: '',
    storePhone: '',
    storeEmail: '',
    taxRate: 14,
    currency: 'EGP',
    systemLanguage: 'ar',
    receiptHeader: '',
    receiptFooter: 'شكراً لتسوقكم معنا',
    showLogo: true,
    showQR: true,
    receiptWidth: '80mm', // عرض الطباعة 80mm
    fontSize: '12px', // حجم خط مناسب للطباعة الحرارية
    scalePrefix: '20', // بادئة ميزان الباركود (عادة 20 أو 21)
    scaleBarcodeLength: 13, // طول باركود الميزان
    printColor: 'black', // لون الطباعة أسود
    thermalPrinter: true // طباعة حرارية
};

// متغيرات الكاميرات
let cameras = [];
let activeCameraStreams = {};

// ===== وظائف التفعيل =====
function checkActivation() {
    const activation = localStorage.getItem('plateActivation');
    if (activation) {
        let activationData;
        try {
            activationData = JSON.parse(activation);
        } catch (e) {
            console.log('خطأ في تحليل بيانات التفعيل، سيتم حذفها');
            localStorage.removeItem('plateActivation');
            isActivated = false;
            updateActivationStatus();
            return false;
        }
        const now = new Date();
        const expiry = new Date(activationData.expiry);
        
        if (now < expiry) {
            isActivated = true;
            activationExpiry = expiry;
            updateActivationStatus();
            return true;
        } else {
            // انتهت صلاحية التفعيل - إغلاق النظام
            isActivated = false;
            activationExpiry = null;
            updateActivationStatus();
            
            if (currentUser) {
                // إجبار المستخدم على الخروج
                logout();
                showNotification('انتهت صلاحية التفعيل! يرجى إدخال كود تفعيل جديد ❌', 'error');
                document.getElementById('activationModal').classList.add('show');
            }
            return false;
        }
    }
    
    isActivated = false;
    updateActivationStatus();
    return false;
}

// فحص صلاحيات الكاشير
function checkCashierPermissions(action) {
    if (currentUser && currentUser.role === 'cashier') {
        const allowedActions = ['view', 'addToCart', 'completeSale', 'printReceipt', 'viewCameras'];
        
        if (!allowedActions.includes(action)) {
            showNotification('ليس لديك صلاحية لتنفيذ هذا الإجراء! ❌', 'error');
            return false;
        }
    }
    return true;
}

function updateActivationStatus() {
    const statusElement = document.getElementById('activationInfo');
    const licenseStatusElement = document.getElementById('licenseStatus');
    
    if (isActivated && activationExpiry) {
        const now = new Date();
        const expiry = new Date(activationExpiry);
        const daysLeft = Math.ceil((expiry - now) / (1000 * 60 * 60 * 24));
        
        let planName = '';
        const activation = localStorage.getItem('plateActivation');
        if (activation) {
            let activationData;
            try {
                activationData = JSON.parse(activation);
            } catch (e) {
                console.log('خطأ في تحليل بيانات التفعيل');
                planName = 'خطة غير معروفة';
                activationData = null;
            }
            if (activationData) {
                const planNames = {
                    'MONTH': 'الخطة الشهرية',
                    '6MONTH': 'خطة 6 شهور',
                    'YEAR': 'الخطة السنوية',
                    'LIFETIME': 'خطة مدى الحياة'
                };
                planName = planNames[activationData.code] || 'خطة مخصصة';
            }
        }
        
        const statusText = daysLeft > 0 ? 
            `✅ ${planName} - متبقي ${daysLeft} يوم` : 
            '⚠️ انتهت صلاحية التفعيل';
            
        statusElement.className = daysLeft > 0 ? 'activation-status active' : 'activation-status inactive';
        statusElement.innerHTML = statusText;
        
        if (licenseStatusElement) {
            licenseStatusElement.className = daysLeft > 0 ? 'activation-status active' : 'activation-status inactive';
            licenseStatusElement.innerHTML = statusText;
        }
    } else {
        statusElement.className = 'activation-status inactive';
        statusElement.innerHTML = '❌ غير مفعل';
        
        if (licenseStatusElement) {
            licenseStatusElement.className = 'activation-status inactive';
            licenseStatusElement.innerHTML = '❌ غير مفعل';
        }
    }
}


// حماية من فحص الكود المصدري
function protectSourceCode() {
    // منع النقر بالزر الأيمن
    document.addEventListener('contextmenu', function(e) {
        e.preventDefault();
        showNotification('غير مسموح بفحص الكود! 🚫', 'error');
        return false;
    });
    
    // منع اختصارات لوحة المفاتيح للمطورين
    document.addEventListener('keydown', function(e) {
        // F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+U
        if (e.key === 'F12' || 
            (e.ctrlKey && e.shiftKey && (e.key === 'I' || e.key === 'J')) ||
            (e.ctrlKey && e.key === 'U')) {
            e.preventDefault();
            showNotification('غير مسموح بفحص الكود! 🚫', 'error');
            return false;
        }
    });
    
    // كشف أدوات المطورين
    let devtools = {open: false, orientation: null};
    setInterval(function() {
        if (window.outerHeight - window.innerHeight > 160 || window.outerWidth - window.innerWidth > 160) {
            if (!devtools.open) {
                devtools.open = true;
                document.body.innerHTML = `
                    <div style="display: flex; justify-content: center; align-items: center; height: 100vh; background: #000; color: #fff; font-family: Arial; text-align: center; direction: rtl;">
                        <div>
                            <h1>🚫 غير مسموح بفحص الكود</h1>
                            <p>هذا النظام محمي ضد السرقة والتلاعب</p>
                            <p>يرجى إغلاق أدوات المطورين وإعادة تحميل الصفحة</p>
                            <button onclick="location.reload()" style="padding: 10px 20px; margin-top: 20px; background: #007bff; color: white; border: none; border-radius: 5px; cursor: pointer;">إعادة تحميل</button>
                        </div>
                    </div>
                `;
            }
        } else {
            devtools.open = false;
        }
    }, 500);
}

// تشويش الكود في وقت التشغيل
function obfuscateRuntime() {
    // إخفاء المتغيرات الحساسة
    Object.defineProperty(window, 'activationCodes', {
        get: function() { return undefined; },
        set: function() { return false; },
        configurable: false
    });
    
    // منع الوصول للكونسول
    if (typeof console !== 'undefined') {
        console.log = console.warn = console.error = console.info = function() {};
    }
    
    // حماية إضافية ضد التلاعب
    Object.freeze(activationCodes);
    
    // منع تعديل النص المصدري
    document.addEventListener('selectstart', function(e) {
        if (e.ctrlKey) {
            e.preventDefault();
            return false;
        }
    });
    
    // منع السحب والإفلات
    document.addEventListener('dragstart', function(e) {
        e.preventDefault();
        return false;
    });
    
    // إضافة علامة مائية
    const watermark = document.createElement('div');
    watermark.innerHTML = 'Plate POS - Protected by AS3G';
    watermark.style.cssText = `
        position: fixed;
        bottom: 10px;
        right: 10px;
        font-size: 10px;
        color: rgba(0,0,0,0.1);
        pointer-events: none;
        z-index: 9999;
        font-family: Arial;
    `;
    document.body.appendChild(watermark);
}

// أكواد التفعيل البسيطة
const activationCodes = {
    month: ['M1A2B3C4', 'M5D6E7F8', 'M9G0H1I2', 'M3J4K5L6', 'M7M8N9O0'],
    sixMonth: ['S1A2B3C4', 'S5D6E7F8', 'S9G0H1I2', 'S3J4K5L6', 'S7M8N9O0'],
    year: ['Y1A2B3C4', 'Y5D6E7F8', 'Y9G0H1I2', 'Y3J4K5L6', 'Y7M8N9O0'],
    lifetime: ['L1A2B3C4', 'L5D6E7F8', 'L9G0H1I2', 'L3J4K5L6', 'L7M8N9O0']
};

function submitActivation() {
    const code = document.getElementById('activationCodeInput').value.trim().toUpperCase();
    
    // التحقق من استخدام الكود مسبقاً
    let usedCodes = [];
    try {
        usedCodes = JSON.parse(localStorage.getItem('usedActivationCodes') || '[]');
    } catch (e) {
        console.log('خطأ في تحليل الأكواد المستخدمة، سيتم إعادة تعيينها');
        usedCodes = [];
        localStorage.removeItem('usedActivationCodes');
    }
    if (usedCodes.includes(code)) {
        showNotification('هذا الكود تم استخدامه مسبقاً! ❌', 'error');
        return;
    }
    
    let days = 0;
    let planType = '';
    
    // التحقق من نوع الكود
    if (activationCodes.month.includes(code)) {
        days = 30;
        planType = 'MONTH';
    } else if (activationCodes.sixMonth.includes(code)) {
        days = 180;
        planType = '6MONTH';
    } else if (activationCodes.year.includes(code)) {
        days = 365;
        planType = 'YEAR';
    } else if (activationCodes.lifetime.includes(code)) {
        days = 36500;
        planType = 'LIFETIME';
    } else {
        showNotification('كود التفعيل غير صحيح! ❌', 'error');
        return;
    }
    
    // تسجيل الكود كمستخدم
    usedCodes.push(code);
    localStorage.setItem('usedActivationCodes', JSON.stringify(usedCodes));
    
    const expiry = new Date();
    expiry.setDate(expiry.getDate() + days);
    
    const activationData = {
        code: planType,
        originalCode: code,
        activatedAt: new Date().toISOString(),
        expiry: expiry.toISOString()
    };
    
    localStorage.setItem('plateActivation', JSON.stringify(activationData));
    isActivated = true;
    activationExpiry = expiry;
    
    showNotification('تم تفعيل البرنامج بنجاح! ✅', 'success');
    closeActivationModal();
    updateActivationStatus();
}

function closeActivationModal() {
    document.getElementById('activationModal').classList.remove('show');
}

// ===== وظائف تسجيل الدخول =====

// دالة لإدارة أذونات المستخدم
function updateUserPermissions(user) {
    if (!user) return;
    
    console.log(`🔐 تحديث أذونات المستخدم: ${user.name} (${user.role})`);
    
    // إدارة صفحات الأدمن
    document.querySelectorAll('.admin-only').forEach(el => {
        if (user.role === 'admin') {
            el.style.display = ''; // إظهار صفحات الأدمن
            el.style.visibility = 'visible';
        } else {
            el.style.display = 'none'; // إخفاء صفحات الأدمن للكاشير
            el.style.visibility = 'hidden';
        }
    });
    
    // تحديث أزرار التنقل
    document.querySelectorAll('.nav-link').forEach(link => {
        const page = link.getAttribute('data-page');
        if (page === 'products' || page === 'sales' || page === 'settings' || page === 'reports') {
            if (user.role === 'admin') {
                link.style.display = '';
                link.parentElement.style.display = '';
            } else {
                link.style.display = 'none';
                link.parentElement.style.display = 'none';
            }
        }
    });
    
    console.log(`✅ تم تحديث أذونات ${user.role === 'admin' ? 'المدير' : 'الكاشير'} بنجاح`);
}

function login() {
    if (!checkActivation()) {
        document.getElementById('activationModal').classList.add('show');
        return;
    }
    
    const username = document.getElementById('login-username').value;
    const password = document.getElementById('login-password').value;
    
    const user = users.find(u => u.username === username && u.password === password);
    
    if (user) {
        currentUser = user;
        localStorage.setItem('currentUser', JSON.stringify(user));
        
        document.getElementById('login-page').style.display = 'none';
        document.getElementById('app').style.display = 'flex';
        
        document.getElementById('user-name').textContent = user.name;
        document.getElementById('user-role').textContent = user.role === 'admin' ? 'مدير النظام' : 'كاشير';
        
        // تحديث أذونات المستخدم
        updateUserPermissions(user);
        
        loadData();
        showNotification('مرحباً ' + user.name + '! تم تسجيل الدخول بنجاح ✅', 'success');
    } else {
        showNotification('اسم المستخدم أو كلمة المرور غير صحيحة! ❌', 'error');
    }
}

function logout() {
    currentUser = null;
    localStorage.removeItem('currentUser');
    
    document.getElementById('login-page').style.display = 'flex';
    document.getElementById('app').style.display = 'none';
    
    // إعادة تعيين النموذج
    document.getElementById('login-username').value = '';
    document.getElementById('login-password').value = '';
    
    // إعادة تعيين جميع صفحات الأدمن لتكون مخفية
    document.querySelectorAll('.admin-only').forEach(el => {
        el.style.display = 'none';
        el.style.visibility = 'hidden';
    });
    
    // إعادة تعيين أزرار التنقل
    document.querySelectorAll('.nav-link').forEach(link => {
        link.style.display = '';
        if (link.parentElement) {
            link.parentElement.style.display = '';
        }
    });
    
    showNotification('تم تسجيل الخروج بنجاح 👋', 'info');
}

// ===== وظائف التنقل =====
function switchPage(pageName) {
    // إخفاء جميع الصفحات
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // إزالة الفئة النشطة من جميع الروابط
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // إظهار الصفحة المحددة
    const targetPage = document.getElementById(pageName + '-page');
    if (targetPage) {
        targetPage.classList.add('active');
    }
    
    // تفعيل الرابط المحدد
    const activeLink = document.querySelector(`[data-page="${pageName}"]`);
    if (activeLink) {
        activeLink.classList.add('active');
    }
    
    // تحديث عنوان الصفحة
    const pageTitles = {
        'dashboard': '📊 لوحة التحكم',
        'cashier': '🛒 الكاشير',
        'inventory': '📦 المخزون',
        'customers': '👥 العملاء',
        'reports': '📈 التقارير',
        'analytics': '📊 التحليلات',
        'settings': '⚙️ الإعدادات'
    };
    
    document.getElementById('page-title').textContent = pageTitles[pageName] || pageName;
    currentPage = pageName;
    
    // تحديث البيانات حسب الصفحة
    if (pageName === 'dashboard') {
        updateDashboard();
    } else if (pageName === 'cashier') {
        loadProducts();
    } else if (pageName === 'inventory') {
        loadInventory();
    } else if (pageName === 'customers') {
        loadCustomers();
    } else if (pageName === 'suppliers') {
        loadSuppliersList();
    } else if (pageName === 'expenses') {
        loadExpensesList();
        updateExpenseStats();
        // تعيين التاريخ الحالي كافتراضي
        const today = new Date().toISOString().split('T')[0];
        const expenseDateInput = document.getElementById('expenseDate');
        if (expenseDateInput && !expenseDateInput.value) {
            expenseDateInput.value = today;
        }
    } else if (pageName === 'reports') {
        loadReports();
    }
}

// ===== وظائف الإشعارات =====
function showNotification(message, type = 'info') {
    // إظهار الإشعارات فقط للعمليات المهمة
    const importantTypes = ['success', 'error'];
    if (!importantTypes.includes(type)) {
        return; // لا تظهر الإشعارات العادية
    }
    
    const notification = document.getElementById('notification');
    notification.textContent = message;
    notification.className = `notification show alert-${type}`;
    
    setTimeout(() => {
        notification.classList.remove('show');
    }, 2000); // تقليل مدة الإظهار
}

// ===== وظائف تغيير المظهر =====
function toggleTheme() {
    const body = document.body;
    const themeToggle = document.querySelector('.theme-toggle');
    
    if (body.getAttribute('data-theme') === 'dark') {
        body.removeAttribute('data-theme');
        themeToggle.textContent = '🌙';
        localStorage.setItem('theme', 'light');
    } else {
        body.setAttribute('data-theme', 'dark');
        themeToggle.textContent = '☀️';
        localStorage.setItem('theme', 'dark');
    }
}

// ===== وظائف حفظ واسترجاع البيانات =====
function saveData() {
    if (currentUser) {
        const userPrefix = `plate_${currentUser.username}_`;
        localStorage.setItem(userPrefix + 'products', JSON.stringify(products));
        localStorage.setItem(userPrefix + 'customers', JSON.stringify(customers));
        localStorage.setItem(userPrefix + 'settings', JSON.stringify(settings));
        localStorage.setItem(userPrefix + 'cameras', JSON.stringify(cameras));
        localStorage.setItem(userPrefix + 'suppliers', JSON.stringify(suppliers));
        localStorage.setItem(userPrefix + 'expenses', JSON.stringify(expenses));
        
        // حفظ المبيعات في قاعدة بيانات مشتركة مع معلومات المستخدم
        let allSales = [];
        try {
            const savedAllSales = localStorage.getItem('plateAllSales');
            if (savedAllSales) {
                allSales = JSON.parse(savedAllSales);
            }
        } catch (e) {
            console.log('خطأ في تحليل المبيعات المشتركة، سيتم إنشاء قائمة جديدة');
            allSales = [];
        }
        
        // دمج المبيعات الحالية مع المبيعات المشتركة
        sales.forEach(sale => {
            // التحقق من عدم وجود المبيعة مسبقاً
            const existingSale = allSales.find(s => s.id === sale.id);
            if (!existingSale) {
                // إضافة معلومات المستخدم إذا لم تكن موجودة
                if (!sale.userId) {
                    sale.userId = currentUser.username;
                    sale.cashierUsername = currentUser.username;
                    sale.cashierRole = currentUser.role;
                    sale.soldBy = `${currentUser.name} (${currentUser.role === 'admin' ? 'مدير' : 'كاشير'})`;
                }
                allSales.push(sale);
            }
        });
        
        localStorage.setItem('plateAllSales', JSON.stringify(allSales));
        
        // حفظ المبيعات الخاصة بالمستخدم الحالي أيضاً (للتوافق مع النظام القديم)
        localStorage.setItem(userPrefix + 'sales', JSON.stringify(sales));
    }
    // حفظ المستخدمين بشكل عام
    localStorage.setItem('plateUsers', JSON.stringify(users));
}

function loadData() {
    if (!currentUser) return;
    
    const userPrefix = `plate_${currentUser.username}_`;
    
    // تحميل البيانات الخاصة بالمستخدم
    const savedProducts = localStorage.getItem(userPrefix + 'products');
    if (savedProducts) {
        try {
            products = JSON.parse(savedProducts);
        } catch (e) {
            console.log('خطأ في تحليل بيانات المنتجات، سيتم استخدام البيانات الافتراضية');
            products = [];
        }
    } else {
        products = []; // بدء بقائمة فارغة للمستخدم الجديد
        products = [
            {
                id: 1,
                name: 'لابتوب Dell',
                price: 15000,
                cost: 12000,
                stock: 5,
                category: 'إلكترونيات',
                barcode: '1234567890',
                minStock: 2,
                expiry: null
            },
            {
                id: 2,
                name: 'قميص قطني',
                price: 200,
                cost: 150,
                stock: 20,
                category: 'ملابس',
                barcode: '2345678901',
                minStock: 5,
                expiry: null
            },
            {
                id: 3,
                name: 'عصير برتقال',
                price: 15,
                cost: 10,
                stock: 50,
                category: 'طعام',
                barcode: '3456789012',
                minStock: 10,
                expiry: '2024-12-31'
            }
        ];
    }
    
    const savedCustomers = localStorage.getItem(userPrefix + 'customers');
    if (savedCustomers) {
        try {
            customers = JSON.parse(savedCustomers);
        } catch (e) {
            console.log('خطأ في تحليل بيانات العملاء، سيتم استخدام قائمة فارغة');
            customers = [];
        }
    } else {
        customers = [];
    }
    
    // تحميل المبيعات من القاعدة المشتركة وفلترتها حسب المستخدم
    let allSales = [];
    try {
        const savedAllSales = localStorage.getItem('plateAllSales');
        if (savedAllSales) {
            allSales = JSON.parse(savedAllSales);
        }
    } catch (e) {
        console.log('خطأ في تحليل المبيعات المشتركة، سيتم استخدام قائمة فارغة');
        allSales = [];
    }
    
    // فلترة المبيعات الخاصة بالمستخدم الحالي
    sales = allSales.filter(sale => sale.userId === currentUser.username || sale.cashierUsername === currentUser.username);
    
    // إذا لم توجد مبيعات في القاعدة المشتركة، تحميل من القاعدة القديمة
    if (sales.length === 0) {
        const savedSales = localStorage.getItem(userPrefix + 'sales');
        if (savedSales) {
            try {
                const oldSales = JSON.parse(savedSales);
                // إضافة معلومات المستخدم للمبيعات القديمة
                sales = oldSales.map(sale => ({
                    ...sale,
                    userId: currentUser.username,
                    cashierUsername: sale.cashierUsername || currentUser.username,
                    cashierRole: sale.cashierRole || currentUser.role,
                    soldBy: sale.soldBy || `${currentUser.name} (${currentUser.role === 'admin' ? 'مدير' : 'كاشير'})`
                }));
                
                // حفظ المبيعات المحدثة في القاعدة المشتركة
                allSales.push(...sales);
                localStorage.setItem('plateAllSales', JSON.stringify(allSales));
            } catch (e) {
                console.log('خطأ في تحليل بيانات المبيعات القديمة، سيتم استخدام قائمة فارغة');
                sales = [];
            }
        } else {
            sales = [];
        }
    }
    
    console.log(`📊 تم تحميل ${sales.length} عملية بيع للمستخدم: ${currentUser.name}`);
    
    const savedSettings = localStorage.getItem(userPrefix + 'settings');
    if (savedSettings) {
        try {
            settings = {...settings, ...JSON.parse(savedSettings)};
        } catch (e) {
            console.log('خطأ في تحليل الإعدادات، سيتم استخدام الإعدادات الافتراضية');
        }
    }
    
    // تحميل المستخدمين (مشترك)
    const savedUsers = localStorage.getItem('plateUsers');
    if (savedUsers) {
        try {
            users = JSON.parse(savedUsers);
        } catch (e) {
            console.log('خطأ في تحليل بيانات المستخدمين، سيتم استخدام البيانات الافتراضية');
        }
    }
    
    // تحميل الكاميرات
    loadCameraData();
    
    // تحميل الموردين والمصاريف
    loadSupplierData();
    loadExpenseData();
    
    // تحميل المظهر المحفوظ
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        document.querySelector('.theme-toggle').textContent = '☀️';
    }
}

// ===== وظائف إدارة المنتجات =====
function addProduct() {
    if (!checkCashierPermissions('addProduct')) return;
    
    const name = document.getElementById('productName').value.trim();
    const price = parseFloat(document.getElementById('productPrice').value);
    const cost = parseFloat(document.getElementById('productCost').value) || 0;
    const stock = parseInt(document.getElementById('productStock').value);
    const category = document.getElementById('productCategory').value;
    const minStock = parseInt(document.getElementById('productMinStock').value) || 5;
    const expiry = document.getElementById('productExpiry').value || null;
    const barcode = document.getElementById('productBarcode').value.trim() || generateBarcode();
    const isByWeight = document.getElementById('productByWeight')?.checked || false;
    const scaleCode = document.getElementById('productScaleCode')?.value.trim() || '';
    
    if (!name || !price || !category) {
        showNotification('يرجى ملء جميع الحقول المطلوبة! ⚠️', 'warning');
        return;
    }
    
    // للمنتجات بالوزن، المخزون اختياري
    if (!isByWeight && !stock) {
        showNotification('يرجى إدخال كمية المخزون! ⚠️', 'warning');
        return;
    }
    
    // التحقق من عدم تكرار الباركود
    const existingProduct = products.find(p => p.barcode === barcode);
    if (existingProduct) {
        showNotification('هذا الباركود موجود مسبقاً! يرجى استخدام باركود آخر ❌', 'error');
        return;
    }
    
    // التحقق من عدم تكرار كود الميزان
    if (scaleCode && products.find(p => p.scaleCode === scaleCode)) {
        showNotification('كود الميزان موجود مسبقاً! يرجى استخدام كود آخر ❌', 'error');
        return;
    }
    
    const newProduct = {
        id: Date.now(),
        name,
        price,
        cost,
        stock: isByWeight ? 999999 : stock, // مخزون كبير للمنتجات بالوزن
        category,
        minStock: isByWeight ? 0 : (minStock || 5),
        barcode: barcode,
        scaleCode: scaleCode || null,
        isByWeight: isByWeight,
        unit: isByWeight ? 'كج' : 'قطعة',
        expiry: expiry || null,
        createdAt: new Date().toISOString()
    };
    
    products.push(newProduct);
    saveData();
    loadInventory();
    clearProductForm();
    showNotification('تم إضافة المنتج بنجاح! ✅', 'success');
}

function generateBarcode() {
    // توليد باركود أكثر احترافية
    const timestamp = Date.now().toString().substr(-8);
    const random = Math.random().toString(36).substr(2, 4).toUpperCase();
    return `PLT${timestamp}${random}`;
}

// وظيفة مسح الباركود المتقدمة للمنتجات
function scanBarcodeForProduct() {
    // إظهار حقل إدخال الباركود
    const barcode = prompt('امسح أو اكتب الباركود:');
    if (barcode && barcode.trim()) {
        const barcodeInput = document.getElementById('productBarcode');
        if (barcodeInput) {
            barcodeInput.value = barcode.trim();
            
            // التحقق من وجود المنتج
            const existingProduct = products.find(p => p.barcode === barcode.trim());
            if (existingProduct) {
                showNotification(`تحذير: المنتج "${existingProduct.name}" موجود مسبقاً! ⚠️`, 'warning');
                barcodeInput.style.borderColor = '#ffc107';
                barcodeInput.style.backgroundColor = '#fff3cd';
            } else {
                showNotification('باركود جديد - يمكن استخدامه! ✅', 'success');
                barcodeInput.style.borderColor = '#10b981';
                barcodeInput.style.backgroundColor = '#d1fae5';
            }
            
            // إعادة تعيين الألوان بعد ثانيتين
            setTimeout(() => {
                barcodeInput.style.borderColor = '';
                barcodeInput.style.backgroundColor = '';
            }, 2000);
        }
    }
}


function clearProductForm() {
    document.getElementById('productName').value = '';
    document.getElementById('productPrice').value = '';
    document.getElementById('productCost').value = '';
    document.getElementById('productStock').value = '';
    document.getElementById('productMinStock').value = '5';
    document.getElementById('productBarcode').value = '';
    document.getElementById('productExpiry').value = '';
}

function loadInventory() {
    const inventoryList = document.getElementById('inventory-list');
    if (!inventoryList) return;
    
    inventoryList.innerHTML = '';
    
    products.forEach(product => {
        const margin = ((product.price - product.cost) / product.cost * 100).toFixed(1);
        const stockStatus = product.stock <= product.minStock ? 'منخفض' : 'متوفر';
        const stockClass = product.stock <= product.minStock ? 'stock-low' : '';
        
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${product.name}</td>
            <td>${product.category}</td>
            <td>${product.price} ج.م</td>
            <td>${product.cost} ج.م</td>
            <td>${margin}%</td>
            <td class="${stockClass}">${product.stock}</td>
            <td class="${stockClass}">${stockStatus}</td>
            <td>${product.barcode}</td>
            <td>${product.expiry || 'غير محدد'}</td>
            <td>
                <button class="btn btn-warning" onclick="editProduct(${product.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">✏️</button>
                <button class="btn btn-danger" onclick="deleteProduct(${product.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        inventoryList.appendChild(row);
    });
}

function editProduct(productId) {
    if (!checkCashierPermissions('editProduct')) return;
    
    const product = products.find(p => p.id === productId);
    if (!product) return;
    
    document.getElementById('productName').value = product.name;
    document.getElementById('productPrice').value = product.price;
    document.getElementById('productCost').value = product.cost;
    document.getElementById('productStock').value = product.stock;
    document.getElementById('productCategory').value = product.category;
    document.getElementById('productMinStock').value = product.minStock;
    document.getElementById('productBarcode').value = product.barcode;
    document.getElementById('productExpiry').value = product.expiry || '';
    
    // حذف المنتج القديم
    deleteProduct(productId, false);
}

function deleteProduct(productId, showConfirm = true) {
    if (showConfirm && !confirm('هل أنت متأكد من حذف هذا المنتج؟')) {
        return;
    }
    
    products = products.filter(p => p.id !== productId);
    saveData();
    loadInventory();
    
    if (showConfirm) {
        showNotification('تم حذف المنتج بنجاح! ✅', 'success');
    }
}

function loadProducts() {
    const productsGrid = document.getElementById('products-grid');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '';
    
    products.forEach(product => {
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        productCard.onclick = () => addToCart(product);
        
        const stockClass = product.stock <= product.minStock ? 'stock-low' : '';
        const priceDisplay = product.isByWeight ? 
            `${product.price} ج.م/كج` : 
            `${product.price} ج.م`;
        
        const stockDisplay = product.isByWeight ? 
            'متوفر ⚖️' : 
            `المخزون: ${product.stock}`;
        
        productCard.innerHTML = `
            <div class="product-category">${product.category}</div>
            <div class="product-name">${product.name} ${product.isByWeight ? '⚖️' : ''}</div>
            <div class="product-price">${priceDisplay}</div>
            <div class="product-stock ${stockClass}">${stockDisplay}</div>
            <div class="product-barcode">${product.barcode}</div>
            ${product.scaleCode ? `<div class="product-scale-code">كود الميزان: ${product.scaleCode}</div>` : ''}
        `;
        
        productsGrid.appendChild(productCard);
    });
}

function filterProducts() {
    const searchTerm = document.getElementById('searchInput').value.toLowerCase();
    const categoryFilter = document.getElementById('categoryFilter').value;
    
    const filteredProducts = products.filter(product => {
        const matchesSearch = product.name.toLowerCase().includes(searchTerm) || 
                            product.barcode.toLowerCase().includes(searchTerm) ||
                            product.category.toLowerCase().includes(searchTerm);
        const matchesCategory = !categoryFilter || product.category === categoryFilter;
        
        return matchesSearch && matchesCategory;
    });
    
    // إذا كان البحث باركود دقيق، أضف المنتج للسلة مباشرة
    if (searchTerm.length >= 8) {
        const exactMatch = products.find(p => p.barcode.toLowerCase() === searchTerm);
        if (exactMatch && currentPage === 'cashier') {
            addToCart(exactMatch);
            document.getElementById('searchInput').value = '';
            showNotification(`تم إضافة ${exactMatch.name} للسلة! 🔍✅`, 'success');
            loadProducts(); // إعادة تحميل جميع المنتجات
            return;
        }
    }
    
    displayFilteredProducts(filteredProducts);
}

function displayFilteredProducts(filteredProducts) {
    const productsGrid = document.getElementById('products-grid');
    if (!productsGrid) return;
    
    productsGrid.innerHTML = '';
    
    filteredProducts.forEach(product => {
        const productCard = document.createElement('div');
        productCard.className = 'product-card';
        productCard.onclick = () => addToCart(product);
        
        const stockClass = product.stock <= product.minStock ? 'stock-low' : '';
        const priceDisplay = product.isByWeight ? 
            `${product.price} ج.م/كج` : 
            `${product.price} ج.م`;
        
        const stockDisplay = product.isByWeight ? 
            'متوفر ⚖️' : 
            `المخزون: ${product.stock}`;
        
        productCard.innerHTML = `
            <div class="product-category">${product.category}</div>
            <div class="product-name">${product.name} ${product.isByWeight ? '⚖️' : ''}</div>
            <div class="product-price">${priceDisplay}</div>
            <div class="product-stock ${stockClass}">${stockDisplay}</div>
            <div class="product-barcode">${product.barcode}</div>
            ${product.scaleCode ? `<div class="product-scale-code">كود الميزان: ${product.scaleCode}</div>` : ''}
        `;
        
        productsGrid.appendChild(productCard);
    });
}

// متغيرات مسح الباركود
let barcodeScanner = null;
let availableCameras = [];
let currentCameraIndex = 0;

function scanBarcode() {
    // التركيز على حقل الباركود
    const barcodeInput = document.getElementById('barcodeInput');
    if (barcodeInput) {
        barcodeInput.focus();
        barcodeInput.select();
    }
}

// معالجة إدخال الباركود عند الضغط على Enter
function handleBarcodeEnter(event) {
    if (event.key === 'Enter') {
        const barcode = event.target.value.trim();
        if (barcode) {
            // إضافة تأثير بصري
            event.target.style.background = '#d4edda';
            event.target.style.borderColor = '#28a745';
            
            processBarcodeInput(barcode);
            
            // مسح الحقل بعد المعالجة
            setTimeout(() => {
                event.target.value = '';
                event.target.style.background = 'white';
                event.target.style.borderColor = '#007bff';
            }, 1000);
        }
    }
}

// معالجة إدخال الباركود التلقائي (للماسحات الضوئية)
let barcodeInputTimeout = null;
function handleBarcodeInput(event) {
    const barcode = event.target.value.trim();
    
    // إذا كان الباركود طويل بما فيه الكفاية (عادة 8+ أحرف)
    if (barcode.length >= 8) {
        // إلغاء المؤقت السابق
        if (barcodeInputTimeout) {
            clearTimeout(barcodeInputTimeout);
        }
        
        // تعيين مؤقت جديد للمعالجة التلقائية
        barcodeInputTimeout = setTimeout(() => {
            processBarcodeInput(barcode);
            // مسح الحقل بعد المعالجة
            event.target.value = '';
        }, 500); // انتظار نصف ثانية للتأكد من اكتمال الإدخال
    }
}


// دعم جهاز الباركود للإدخال التلقائي (للماسحات الضوئية التي تكتب مباشرة)
let barcodeBuffer = '';
let barcodeTimeout = null;

function handleGlobalBarcodeInput(event) {
    // إذا كان المستخدم في حقل إدخال نص، لا تتدخل
    if (event.target.tagName === 'INPUT' || event.target.tagName === 'TEXTAREA') {
        return;
    }
    
    // إضافة الحرف للمخزن المؤقت
    barcodeBuffer += event.key;
    
    // إعادة تعيين المؤقت
    if (barcodeTimeout) {
        clearTimeout(barcodeTimeout);
    }
    
    // تعيين مؤقت جديد لمعالجة الباركود
    barcodeTimeout = setTimeout(() => {
        if (barcodeBuffer.length >= 8) { // الباركود عادة أطول من 8 أحرف
            processBarcodeInput(barcodeBuffer.trim());
        }
        barcodeBuffer = '';
    }, 100); // 100ms للانتظار بين الأحرف
}

// إضافة مستمع الأحداث للماسحات الضوئية التي تكتب مباشرة
document.addEventListener('keypress', handleGlobalBarcodeInput);

function processBarcodeInput(barcode) {
    // التحقق من باركود الميزان
    const scaleData = parseScaleBarcode(barcode);
    
    if (scaleData) {
        // إذا كان باركود ميزان
        if (currentPage === 'cashier') {
            handleScaleBarcodeInCashier(scaleData);
        }
        return;
    }
    
    // البحث عن المنتج بالباركود
    const product = products.find(p => p.barcode === barcode);
    
    if (product) {
        // إذا كنا في صفحة الكاشير، أضف للسلة
        if (currentPage === 'cashier') {
            addToCart(product);
            showNotification(`تم إضافة ${product.name} للسلة! 📱✅`, 'success');
        } else {
            // إذا كنا في صفحة أخرى، انتقل للكاشير وأضف المنتج
            showPage('cashier');
            setTimeout(() => {
                addToCart(product);
                showNotification(`تم الانتقال للكاشير وإضافة ${product.name} للسلة! 📱✅`, 'success');
            }, 100);
        }
    } else {
        showNotification(`لم يتم العثور على منتج بالباركود: ${barcode} ❌`, 'error');
    }
}

// تحليل باركود الميزان
function parseScaleBarcode(barcode) {
    // التحقق من طول الباركود وبادئة الميزان
    if (barcode.length === settings.scaleBarcodeLength && 
        barcode.startsWith(settings.scalePrefix)) {
        
        // استخراج كود المنتج (الأرقام 3-7)
        const productCode = barcode.substring(2, 7);
        
        // استخراج الوزن أو السعر (الأرقام 8-12)
        const weightOrPrice = barcode.substring(7, 12);
        
        // تحويل الوزن (عادة بالجرام، نقسم على 1000 للكيلو)
        const weight = parseInt(weightOrPrice) / 1000;
        
        return {
            productCode: productCode,
            weight: weight,
            originalBarcode: barcode,
            isScale: true
        };
    }
    
    return null;
}

// معالجة باركود الميزان في الكاشير
function handleScaleBarcodeInCashier(scaleData) {
    // البحث عن المنتج بكود الميزان
    const product = products.find(p => 
        p.scaleCode === scaleData.productCode || 
        p.barcode === scaleData.productCode
    );
    
    if (product) {
        // إضافة المنتج بالوزن المحدد
        addWeightedProductToCart(product, scaleData.weight);
        showNotification(`تم إضافة ${scaleData.weight}كج من ${product.name} للسلة! ⚖️✅`, 'success');
    } else {
        showNotification(`لم يتم العثور على منتج بكود الميزان: ${scaleData.productCode} ❌`, 'error');
    }
}

// إضافة منتج بالوزن للسلة
function addWeightedProductToCart(product, weight) {
    if (!product.isByWeight) {
        showNotification('هذا المنتج لا يُباع بالوزن! ⚠️', 'warning');
        return;
    }
    
    const existingItem = cart.find(item => item.id === product.id);
    
    if (existingItem) {
        // إضافة الوزن الجديد للوزن الموجود
        existingItem.weight = (existingItem.weight || 0) + weight;
        existingItem.quantity = existingItem.weight; // للعرض
    } else {
        cart.push({
            ...product,
            weight: weight,
            quantity: weight, // للعرض
            isWeighted: true
        });
    }
    
    updateCartDisplay();
    calculateTotal();
}

function highlightProductInTable(productId) {
    // إضافة تأثير بصري للمنتج الموجود
    const rows = document.querySelectorAll('#inventory-list tr');
    rows.forEach(row => {
        const editButton = row.querySelector(`button[onclick*="${productId}"]`);
        if (editButton) {
            row.style.backgroundColor = '#fff3cd';
            row.style.border = '2px solid #ffc107';
            setTimeout(() => {
                row.style.backgroundColor = '';
                row.style.border = '';
            }, 3000);
        }
    });
}

function importProducts() {
    showNotification('ميزة الاستيراد قيد التطوير 🚧', 'info');
}

function exportProducts() {
    const csvContent = "data:text/csv;charset=utf-8," + 
        "الاسم,الفئة,السعر,التكلفة,المخزون,الباركود\n" +
        products.map(p => `${p.name},${p.category},${p.price},${p.cost},${p.stock},${p.barcode}`).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "products.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showNotification('تم تصدير المنتجات بنجاح! 📤', 'success');
}

// ===== وظائف الكاشير وإدارة السلة =====
let selectedPaymentMethod = 'cash';

function addToCart(product) {
    // للمنتجات بالوزن، اطلب الوزن من المستخدم
    if (product.isByWeight) {
        const weight = prompt(`أدخل وزن ${product.name} بالكيلوجرام:`, '1.000');
        if (weight && !isNaN(weight) && parseFloat(weight) > 0) {
            addWeightedProductToCart(product, parseFloat(weight));
        }
        return;
    }
    
    if (product.stock <= 0) {
        showNotification('المنتج غير متوفر في المخزون! ❌', 'error');
        return;
    }
    
    const existingItem = cart.find(item => item.id === product.id && !item.isWeighted);
    
    if (existingItem) {
        if (existingItem.quantity >= product.stock) {
            showNotification('لا يمكن إضافة المزيد من هذا المنتج! ⚠️', 'warning');
            return;
        }
        existingItem.quantity++;
    } else {
        cart.push({
            ...product,
            quantity: 1
        });
    }
    
    updateCartDisplay();
    calculateTotal();
}

function removeFromCart(productId) {
    cart = cart.filter(item => item.id !== productId);
    updateCartDisplay();
    calculateTotal();
}

function updateQuantity(productId, change) {
    const item = cart.find(item => item.id === productId);
    if (!item) return;
    
    const product = products.find(p => p.id === productId);
    const newQuantity = item.quantity + change;
    
    if (newQuantity <= 0) {
        removeFromCart(productId);
        return;
    }
    
    if (newQuantity > product.stock) {
        showNotification('الكمية المطلوبة غير متوفرة في المخزون! ⚠️', 'warning');
        return;
    }
    
    item.quantity = newQuantity;
    updateCartDisplay();
    calculateTotal();
}

function updateCartDisplay() {
    const cartItems = document.getElementById('cart-items');
    const cartCount = document.getElementById('cartCount');
    
    if (!cartItems || !cartCount) return;
    
    cartCount.textContent = cart.reduce((sum, item) => sum + item.quantity, 0);
    
    cartItems.innerHTML = '';
    
    cart.forEach(item => {
        const cartItem = document.createElement('div');
        cartItem.className = 'cart-item';
        
        const displayQuantity = item.isWeighted ? 
            `${item.weight.toFixed(3)}كج` : 
            `${item.quantity}`;
        
        const totalPrice = item.isWeighted ? 
            (item.price * item.weight).toFixed(2) : 
            (item.price * item.quantity).toFixed(2);
        
        const priceDetails = item.isWeighted ? 
            `${item.price} ج.م/كج × ${item.weight.toFixed(3)}كج = ${totalPrice} ج.م` :
            `${item.price} ج.م × ${item.quantity} = ${totalPrice} ج.م`;
        
        cartItem.innerHTML = `
            <div class="cart-item-info">
                <div class="cart-item-name">${item.name} ${item.isWeighted ? '⚖️' : ''}</div>
                <div class="cart-item-details">${priceDetails}</div>
            </div>
            <div class="cart-item-controls">
                ${!item.isWeighted ? `
                    <button class="qty-btn" onclick="updateQuantity(${item.id}, -1)">-</button>
                    <span class="qty-display">${displayQuantity}</span>
                    <button class="qty-btn" onclick="updateQuantity(${item.id}, 1)">+</button>
                ` : `
                    <span class="qty-display">${displayQuantity}</span>
                    <button class="btn btn-warning" onclick="editWeight(${item.id})" style="padding: 0.25rem; margin-right: 0.5rem;">✏️</button>
                `}
                <button class="btn btn-danger" onclick="removeFromCart(${item.id})" style="padding: 0.25rem; margin-right: 0.5rem;">🗑️</button>
            </div>
        `;
        
        cartItems.appendChild(cartItem);
    });
}

// وظيفة تعديل الوزن للمنتجات الموزونة
function editWeight(productId) {
    const item = cart.find(item => item.id === productId);
    if (!item || !item.isWeighted) return;
    
    const newWeight = prompt(`أدخل الوزن الجديد لـ ${item.name} (بالكيلوجرام):`, item.weight.toFixed(3));
    
    if (newWeight && !isNaN(newWeight) && parseFloat(newWeight) > 0) {
        item.weight = parseFloat(newWeight);
        item.quantity = item.weight; // للعرض
        updateCartDisplay();
        calculateTotal();
        showNotification(`تم تحديث وزن ${item.name} إلى ${item.weight.toFixed(3)}كج ⚖️✅`, 'success');
    }
}

function calculateTotal() {
    const subtotal = cart.reduce((sum, item) => {
        return sum + (item.isWeighted ? 
            (item.price * item.weight) : 
            (item.price * item.quantity));
    }, 0);
    
    const discountInput = document.getElementById('discountInput');
    const discountType = document.getElementById('discountType');
    
    let discount = 0;
    if (discountInput && discountInput.value) {
        const discountValue = parseFloat(discountInput.value);
        if (discountType.value === 'percent') {
            discount = (subtotal * discountValue) / 100;
        } else {
            discount = discountValue;
        }
    }
    
    const taxes = ((subtotal - discount) * settings.taxRate) / 100;
    const total = subtotal - discount + taxes;
    
    // تحديث العرض
    document.getElementById('subtotal').textContent = subtotal.toFixed(2) + ' ج.م';
    document.getElementById('discount').textContent = discount.toFixed(2) + ' ج.م';
    document.getElementById('taxes').textContent = taxes.toFixed(2) + ' ج.م';
    document.getElementById('total').textContent = total.toFixed(2) + ' ج.م';
}

function selectPaymentMethod(method) {
    selectedPaymentMethod = method;
    
    document.querySelectorAll('.payment-method').forEach(el => {
        el.classList.remove('active');
    });
    
    event.target.classList.add('active');
}

function clearCart() {
    if (cart.length === 0) {
        showNotification('السلة فارغة بالفعل! 🛒', 'info');
        return;
    }
    
    if (confirm('هل أنت متأكد من إفراغ السلة؟')) {
        cart = [];
        updateCartDisplay();
        calculateTotal();
        showNotification('تم إفراغ السلة! 🗑️', 'info');
    }
}

function completeSale() {
    if (cart.length === 0) {
        showNotification('السلة فارغة! يرجى إضافة منتجات أولاً 🛒', 'warning');
        return;
    }
    
    // التحقق من توفر المخزون
    for (let item of cart) {
        const product = products.find(p => p.id === item.id);
        if (product.stock < item.quantity) {
            showNotification(`المنتج "${item.name}" غير متوفر بالكمية المطلوبة! ❌`, 'error');
            return;
        }
    }
    
    const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    const discountInput = document.getElementById('discountInput');
    const discountType = document.getElementById('discountType');
    
    let discount = 0;
    if (discountInput && discountInput.value) {
        const discountValue = parseFloat(discountInput.value);
        if (discountType.value === 'percent') {
            discount = (subtotal * discountValue) / 100;
        } else {
            discount = discountValue;
        }
    }
    
    const taxes = ((subtotal - discount) * settings.taxRate) / 100;
    const total = subtotal - discount + taxes;
    
    // إنشاء فاتورة جديدة مع معلومات المستخدم المفصلة
    const sale = {
        id: Date.now(),
        invoiceNumber: 'INV-' + Date.now(),
        date: new Date().toISOString().split('T')[0],
        time: new Date().toLocaleTimeString('ar-EG'),
        cashier: currentUser.name,
        cashierUsername: currentUser.username, // إضافة اسم المستخدم
        cashierRole: currentUser.role, // إضافة دور المستخدم
        userId: currentUser.username, // معرف المستخدم للفلترة
        customer: document.getElementById('customerSelect').value || 'عميل عادي',
        items: [...cart],
        subtotal: subtotal,
        discount: discount,
        taxes: taxes,
        total: total,
        paymentMethod: selectedPaymentMethod,
        createdAt: new Date().toISOString(),
        soldBy: `${currentUser.name} (${currentUser.role === 'admin' ? 'مدير' : 'كاشير'})` // معلومات البائع
    };
    
    // تحديث المخزون
    cart.forEach(item => {
        const product = products.find(p => p.id === item.id);
        if (product) {
            product.stock -= item.quantity;
        }
    });
    
    // حفظ البيع
    sales.push(sale);
    saveData();
    
    // إفراغ السلة
    cart = [];
    updateCartDisplay();
    calculateTotal();
    
    // إعادة تحميل المنتجات لتحديث المخزون
    loadProducts();
    
    showNotification(`تم إتمام البيع بنجاح! رقم الفاتورة: ${sale.invoiceNumber} ✅`, 'success');
    
    // طباعة الفاتورة تلقائياً إذا كان مفعل في الإعدادات
    const autoPrint = localStorage.getItem('autoPrintReceipt') !== 'false';
    if (autoPrint) {
        printReceipt(sale).then(() => console.log('تم طباعة الفاتورة بنجاح!')).catch(err => console.error('خطأ في طباعة الفاتورة:', err));
    }
}

// طباعة الفاتورة
async function printReceipt(sale = null) {
    if (!sale && cart.length === 0) {
        alert('لا توجد فاتورة للطباعة! 🖨️');
        return;
    }
    
    let receiptData;
    if (sale) {
        receiptData = sale;
    } else {
        const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
        const discountInput = document.getElementById('discountInput');
        const discountType = document.getElementById('discountType');
        
        let discount = 0;
        if (discountInput && discountInput.value) {
            const discountValue = parseFloat(discountInput.value);
            if (discountType.value === 'percent') {
                discount = (subtotal * discountValue) / 100;
            } else {
                discount = discountValue;
            }
        }
        
        const taxes = ((subtotal - discount) * settings.taxRate) / 100;
        const total = subtotal - discount + taxes;
        
        receiptData = {
            invoiceNumber: 'INV-' + Date.now(),
            date: new Date().toLocaleDateString('ar-EG', { year: 'numeric', month: '2-digit', day: '2-digit' }),
            time: new Date().toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
            cashier: (typeof currentUser !== 'undefined' && currentUser.name) ? currentUser.name : 'الكاشير الافتراضي',
            customer: (document.getElementById('customerSelect') && document.getElementById('customerSelect').value) ? document.getElementById('customerSelect').value : 'عميل عادي',
            items: [...cart],
            subtotal,
            discount,
            taxes,
            total,
            paymentMethod: (typeof selectedPaymentMethod !== 'undefined') ? selectedPaymentMethod : 'نقداً'
        };
    }
    
    // HTML الإيصال المحسن
    const receiptHtml = `
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
            <meta charset="utf-8">
            <title>فاتورة - ${receiptData.invoiceNumber}</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap');
                
                body {
                    font-family: "Cairo", "Tahoma", Arial, sans-serif;
                    font-size: 12px;
                    width: 72mm;
                    margin: 0 auto;
                    color: #000000;
                    background: #ffffff;
                    padding: 4px;
                    box-sizing: border-box;
                    line-height: 1.2;
                }

                .receipt-container {
                    background: #ffffff;
                    border: 1px solid #000000;
                    padding: 6px;
                    max-width: 70mm;
                }

                .header {
                    text-align: center;
                    margin-bottom: 8px;
                    padding: 4px;
                    border: 1px solid #000000;
                    background: #ffffff;
                }

                .store-name {
                    font-size: 14px;
                    font-weight: 700;
                    color: #000000;
                    margin-bottom: 2px;
                }

                .store-info {
                    font-size: 9px;
                    color: #000000;
                    font-weight: 400;
                }

                .invoice-details {
                    margin: 6px 0;
                    padding: 4px;
                    border: 1px solid #000000;
                    background: #f9f9f9;
                }

                .invoice-details div {
                    display: flex;
                    justify-content: space-between;
                    margin: 1px 0;
                    font-size: 9px;
                    color: #000000;
                    font-weight: 500;
                }

                .invoice-label {
                    font-weight: 600;
                    color: #000000;
                    font-size: 9px;
                }

                .invoice-value {
                    font-weight: 500;
                    color: #000000;
                    font-size: 9px;
                }

                .divider {
                    border-top: 1px dashed #000000;
                    margin: 8px 0;
                    height: 1px;
                }

                .items-section {
                    margin: 6px 0;
                }

                .items-header {
                    display: flex;
                    justify-content: space-between;
                    font-weight: 700;
                    font-size: 10px;
                    padding: 2px 0;
                    border-bottom: 1px solid #000000;
                    color: #000000;
                }

                .item {
                    display: flex;
                    justify-content: space-between;
                    align-items: flex-start;
                    margin: 2px 0;
                    padding: 1px 0;
                    font-size: 9px;
                    color: #000000;
                    border-bottom: 1px dashed #000000;
                }

                .item:last-child {
                    border-bottom: none;
                }

                .item-details {
                    display: flex;
                    flex-direction: column;
                    align-items: flex-start;
                    flex: 1;
                    margin-left: 4px;
                }

                .item-name {
                    font-weight: 600;
                    color: #000000;
                    font-size: 9px;
                    word-wrap: break-word;
                    max-width: 40mm;
                }

                .item-qty-price {
                    font-size: 8px;
                    color: #000000;
                    margin-top: 1px;
                }

                .item-total {
                    font-weight: 600;
                    color: #000000;
                    font-size: 9px;
                    text-align: left;
                    min-width: 15mm;
                }

                .totals {
                    margin: 6px 0;
                    padding: 6px;
                    border: 1px solid #000000;
                    background: #f9f9f9;
                }

                .total-row {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin: 2px 0;
                    font-size: 10px;
                    color: #000000;
                    padding: 1px 0;
                }

                .total-label {
                    font-weight: 500;
                    color: #000000;
                    font-size: 9px;
                }

                .total-value {
                    font-weight: 600;
                    color: #000000;
                    font-size: 9px;
                    text-align: left;
                    min-width: 18mm;
                }

                .final-total {
                    border-top: 1px solid #000000;
                    margin-top: 4px;
                    padding-top: 4px;
                    font-size: 11px;
                    background: #000000;
                    color: #ffffff;
                    padding: 4px;
                    margin: 4px -6px -6px -6px;
                }

                .final-total .total-label,
                .final-total .total-value {
                    font-weight: 700;
                    color: #ffffff;
                    font-size: 11px;
                }

                .payment-info {
                    text-align: center;
                    margin: 10px 0;
                    padding: 6px;
                    border: 1px solid #000000;
                    font-weight: 600;
                    font-size: 11px;
                    color: #000000;
                    background: #ffffff;
                }

                .footer {
                    text-align: center;
                    margin-top: 12px;
                    padding: 8px;
                    border: 1px solid #000000;
                    font-size: 11px;
                    font-weight: 600;
                    color: #000000;
                    background: #ffffff;
                }

                .footer-message {
                    margin-bottom: 4px;
                }

                .footer-sub {
                    font-size: 9px;
                    font-weight: 400;
                    color: #000000;
                }

                    /* إعدادات الطباعة للتطبيقات المكتبية */
                    @media print {
                        @page {
                            size: 80mm auto;
                            margin: 0;
                        }
                        
                        body {
                            padding: 0;
                            margin: 0;
                            font-size: 11px;
                            width: 80mm;
                            background: #ffffff !important;
                            color: #000000 !important;
                            -webkit-print-color-adjust: exact;
                            print-color-adjust: exact;
                        }
                        
                        .receipt-container {
                            border: none;
                            padding: 6px;
                        }
                        
                        .invoice-details, .totals {
                            background: #ffffff !important;
                            border-color: #000000 !important;
                        }
                        
                        .final-total {
                            background: #000000 !important;
                            color: #ffffff !important;
                        }
                        
                        .final-total .total-label,
                        .final-total .total-value {
                            color: #ffffff !important;
                        }
                        
                        .header, .payment-info, .footer {
                            border-color: #000000 !important;
                        }
                    }
            </style>
        </head>
        <body>
            <div class="receipt-container">
                <!-- رأس الفاتورة -->
                <div class="header">
                    <div class="store-name">🏪 ${settings.storeName || 'Plate Store'}</div>
                    ${settings.storePhone ? `<div class="store-info">📞 ${settings.storePhone}</div>` : ''}
                    ${settings.storeAddress ? `<div class="store-info">📍 ${settings.storeAddress}</div>` : ''}
                </div>

                <!-- تفاصيل الفاتورة -->
                <div class="invoice-details">
                    <div>
                        <span class="invoice-label">رقم الفاتورة:</span>
                        <span class="invoice-value">${receiptData.invoiceNumber}</span>
                    </div>
                    <div>
                        <span class="invoice-label">التاريخ:</span>
                        <span class="invoice-value">${receiptData.date}</span>
                    </div>
                    <div>
                        <span class="invoice-label">الوقت:</span>
                        <span class="invoice-value">${receiptData.time}</span>
                    </div>
                    <div>
                        <span class="invoice-label">الكاشير:</span>
                        <span class="invoice-value">${receiptData.cashier}</span>
                    </div>
                    <div>
                        <span class="invoice-label">العميل:</span>
                        <span class="invoice-value">${receiptData.customer}</span>
                    </div>
                </div>

                <div class="divider"></div>

                <!-- الأصناف -->
                <div class="items-section">
                    <div class="items-header">
                        <span>الأصناف</span>
                        <span>الإجمالي</span>
                    </div>
                    
                    ${receiptData.items.map(item => `
                        <div class="item">
                            <div class="item-details">
                                <div class="item-name">${item.name}</div>
                                <div class="item-qty-price">${item.quantity} × ${item.price.toFixed(2)} ${settings.currency || 'ج.م'}</div>
                            </div>
                            <div class="item-total">${(item.price * item.quantity).toFixed(2)} ${settings.currency || 'ج.م'}</div>
                        </div>
                    `).join('')}
                </div>

                <div class="divider"></div>

                <!-- المجاميع -->
                <div class="totals">
                    <div class="total-row">
                        <span class="total-label">المجموع الفرعي:</span>
                        <span class="total-value">${receiptData.subtotal.toFixed(2)} ${settings.currency || 'ج.م'}</span>
                    </div>
                    
                    ${receiptData.discount > 0 ? `
                    <div class="total-row">
                        <span class="total-label">الخصم:</span>
                        <span class="total-value">- ${receiptData.discount.toFixed(2)} ${settings.currency || 'ج.م'}</span>
                    </div>` : ''}
                    
                    <div class="total-row">
                        <span class="total-label">الضريبة (${settings.taxRate || 14}%):</span>
                        <span class="total-value">${receiptData.taxes.toFixed(2)} ${settings.currency || 'ج.م'}</span>
                    </div>
                    
                    <div class="total-row final-total">
                        <span class="total-label">المبلغ الإجمالي:</span>
                        <span class="total-value">${receiptData.total.toFixed(2)} ${settings.currency || 'ج.م'}</span>
                    </div>
                </div>

                <!-- طريقة الدفع -->
                <div class="payment-info">
                    💳 طريقة الدفع: ${receiptData.paymentMethod || 'كاش'}
                </div>

                <!-- التذييل -->
                <div class="footer">
                    <div class="footer-message">✨ شكراً لتسوقكم ✨</div>
                    <div class="footer-sub">نتطلع لخدمتكم مرة أخرى</div>
                </div>
            </div>

            <script>
                // متغير لمنع الطباعة المزدوجة
                let printExecuted = false;
                
                // دوال الطباعة للتطبيقات المختلفة
                function initiatePrint() {
                    // منع الطباعة المزدوجة
                    if (printExecuted) {
                        console.log('🖨️ تم منع الطباعة المزدوجة');
                        return;
                    }
                    
                    printExecuted = true;
                    console.log('🖨️ بدء الطباعة...');
                    
                    // تحقق من وجود Electron
                    if (window.require) {
                        try {
                            const { ipcRenderer } = window.require('electron');
                            ipcRenderer.invoke('print-receipt', document.documentElement.outerHTML);
                            return;
                        } catch (e) {
                            console.log('Electron not available, using fallback');
                        }
                    }
                    
                    // للمتصفحات العادية والتطبيقات المدمجة
                    if (window.print) {
                        window.print();
                        return;
                    }
                    
                    // WebView في التطبيقات
                    if (window.external && window.external.print) {
                        window.external.print();
                        return;
                    }
                    
                    // WebKit (macOS/iOS apps)
                    if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.print) {
                        window.webkit.messageHandlers.print.postMessage({
                            html: document.documentElement.outerHTML,
                            type: 'receipt'
                        });
                        return;
                    }
                    
                    // Tauri
                    if (window.__TAURI__) {
                        window.__TAURI__.invoke('print_receipt', {
                            html: document.documentElement.outerHTML
                        });
                        return;
                    }
                    
                    // Android WebView
                    if (window.Android && window.Android.print) {
                        window.Android.print(document.documentElement.outerHTML);
                        return;
                    }
                    
                    console.warn('No printing method available');
                }

                // طباعة واحدة فقط عند تحميل الصفحة
                window.onload = function() {
                    // تأخير للتأكد من تحميل المحتوى والخطوط
                    setTimeout(() => {
                        initiatePrint();
                    }, 1000);
                    
                    // إغلاق النافذة بعد الطباعة
                    if (window.addEventListener) {
                        window.addEventListener('afterprint', () => {
                            setTimeout(() => {
                                if (window.close) window.close();
                            }, 1000);
                        });
                    }
                }

                // دالة يمكن استدعاؤها من التطبيق الرئيسي
                window.printNow = function() {
                    printExecuted = false; // إعادة تعيين للطباعة اليدوية
                    initiatePrint();
                }

                // دالة للحصول على HTML للطباعة الخارجية
                window.getReceiptHTML = function() {
                    return document.documentElement.outerHTML;
                }
            </script>
        </body>
        <script>
            // تحميل البيانات عند بدء التطبيق
            document.addEventListener('DOMContentLoaded', function() {
                loadPrintSettings();
            });
        </script>
        </html>
    `;
    
    // افتح نافذة الطباعة - مع دعم التطبيقات المختلفة
    if (window.electronAPI) {
        // Electron الحديث - استخدام preload API
        try {
            // إذا كانت هناك طابعة افتراضية، اطبع عليها مباشرة
            if (defaultPrinter && printSettings.silentPrint) {
                console.log(`🖨️ طباعة مباشرة على الطابعة الافتراضية: ${defaultPrinter}`);
                const result = await window.electronAPI.printToPrinter(receiptHtml, defaultPrinter);
                if (result && result.success) {
                    showNotification(`✅ تم طباعة الفاتورة على ${defaultPrinter}!`, 'success');
                    return;
                } else {
                    console.log('⚠️ فشل في الطباعة المباشرة، استخدام الطريقة العادية');
                }
            }
            
            window.electronAPI.printReceipt(receiptHtml);
            showNotification('تم إرسال الفاتورة للطباعة! 🖨️', 'success');
            return;
        } catch (e) {
            console.error('خطأ في طباعة Electron:', e);
            showNotification('خطأ في الطباعة، سيتم استخدام الطباعة العادية', 'warning');
        }
    } else if (window.require) {
        // Electron القديم - محاولة استخدام require
        try {
            const { ipcRenderer } = window.require('electron');
            ipcRenderer.invoke('create-print-window', receiptHtml);
            showNotification('تم إرسال الفاتورة للطباعة! 🖨️', 'success');
            return;
        } catch (e) {
            console.error('خطأ في require electron:', e);
            showNotification('خطأ في الطباعة، سيتم استخدام الطباعة العادية', 'warning');
        }
    }
    
    // إذا فشلت طرق Electron، استخدم الطباعة العادية
    if (typeof window !== 'undefined') {
        const printWindow = window.open('', '_blank', 'width=400,height=700,scrollbars=yes');
        if (printWindow) {
            printWindow.document.write(receiptHtml);
            printWindow.document.close();
            showNotification('تم فتح نافذة الطباعة! 🖨️', 'success');
        } else {
            // إذا فشل فتح النافذة، اعرض في التبويب الحالي
            const newTab = window.open();
            if (newTab) {
                newTab.document.write(receiptHtml);
                newTab.document.close();
                showNotification('تم فتح تبويب الطباعة! 🖨️', 'success');
            } else {
                showNotification('فشل في فتح نافذة الطباعة! تحقق من إعدادات المتصفح ❌', 'error');
            }
        }
    } else if (window.webkit && window.webkit.messageHandlers) {
        // WebKit (macOS/iOS apps)
        window.webkit.messageHandlers.newWindow.postMessage({
            html: receiptHtml,
            width: 400,
            height: 700
        });
    } else if (window.__TAURI__) {
        // Tauri
        window.__TAURI__.invoke('open_print_window', {
            html: receiptHtml,
            width: 400,
            height: 700
        });
    } else if (window.external && window.external.openWindow) {
        // Windows WebView2
        window.external.openWindow(receiptHtml, 400, 700);
    } else if (window.Android && window.Android.openPrintWindow) {
        // Android WebView
        window.Android.openPrintWindow(receiptHtml);
    } else {
        // متصفح عادي - النمط التقليدي
        const printWindow = window.open('', '_blank', 'width=400,height=700,scrollbars=yes');
        if (printWindow) {
            printWindow.document.write(receiptHtml);
            printWindow.document.close();
        } else {
            // إذا فشل فتح النافذة، اعرض في التبويب الحالي
            const newTab = window.open();
            newTab.document.write(receiptHtml);
            newTab.document.close();
        }
    }
}

function getPaymentMethodName(method) {
    const methods = {
        'cash': 'نقدي 💰',
        'card': 'بطاقة 💳',
        'transfer': 'تحويل 🏦',
        'wallet': 'محفظة 📱'
    };
    return methods[method] || method;
}

function holdSale() {
    if (cart.length === 0) {
        showNotification('السلة فارغة! 🛒', 'warning');
        return;
    }
    
    const heldSales = JSON.parse(localStorage.getItem('heldSales') || '[]');
    const heldSale = {
        id: Date.now(),
        cart: [...cart],
        customer: document.getElementById('customerSelect').value,
        discount: document.getElementById('discountInput').value,
        discountType: document.getElementById('discountType').value,
        paymentMethod: selectedPaymentMethod,
        heldAt: new Date().toISOString()
    };
    
    heldSales.push(heldSale);
    localStorage.setItem('heldSales', JSON.stringify(heldSales));
    
    cart = [];
    updateCartDisplay();
    calculateTotal();
    
    showNotification('تم تعليق البيع! ⏸️', 'info');
}

function openReceiptSettings() {
    showNotification('إعدادات الطباعة قيد التطوير 🚧', 'info');
}

// اختبار الطباعة المحسن
function testPrint() {
    console.log('🖨️ بدء اختبار الطباعة...');
    
    // تحقق من وجود Electron API
    if (window.electronAPI) {
        console.log('✅ تم العثور على Electron API');
        testElectronPrint();
    } else {
        console.log('⚠️ Electron API غير متاح، استخدام الطباعة العادية');
        testBrowserPrint();
    }
}

// اختبار طباعة Electron
async function testElectronPrint() {
    try {
        const testHtml = createTestReceiptHTML();
        const result = await window.electronAPI.printReceipt(testHtml);
        
        if (result && result.success) {
            showNotification('✅ نجح اختبار الطباعة في Electron!', 'success');
        } else {
            showNotification('❌ فشل اختبار الطباعة: ' + (result?.error || 'خطأ غير معروف'), 'error');
        }
    } catch (error) {
        console.error('خطأ في اختبار طباعة Electron:', error);
        showNotification('❌ خطأ في اختبار الطباعة: ' + error.message, 'error');
        // تجربة الطباعة العادية كبديل
        testBrowserPrint();
    }
}

// اختبار الطباعة في المتصفح
function testBrowserPrint() {
    const testHtml = createTestReceiptHTML();
    const printWindow = window.open('', '_blank', 'width=400,height=600');
    
    if (printWindow) {
        printWindow.document.write(testHtml);
        printWindow.document.close();
        showNotification('✅ تم فتح نافذة اختبار الطباعة!', 'success');
    } else {
        showNotification('❌ فشل في فتح نافذة الطباعة! تحقق من إعدادات المتصفح', 'error');
    }
}

// إنشاء HTML لاختبار الطباعة
function createTestReceiptHTML() {
    const now = new Date();
    return `
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
            <meta charset="utf-8">
            <title>اختبار الطباعة - AS3G POS</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap');
                
                body {
                    font-family: "Cairo", "Tahoma", Arial, sans-serif;
                    font-size: 12px;
                    width: 72mm;
                    margin: 0 auto;
                    color: #000000;
                    background: #ffffff;
                    padding: 4px;
                    line-height: 1.3;
                }
                
                .test-header {
                    text-align: center;
                    border-bottom: 2px solid #000;
                    padding-bottom: 8px;
                    margin-bottom: 8px;
                }
                
                .test-item {
                    display: flex;
                    justify-content: space-between;
                    padding: 3px 0;
                    border-bottom: 1px dashed #ccc;
                }
                
                .test-footer {
                    text-align: center;
                    margin-top: 10px;
                    padding-top: 8px;
                    border-top: 2px solid #000;
                    font-weight: bold;
                }
                
                @media print {
                    body {
                        margin: 0 !important;
                        padding: 2mm !important;
                        background: white !important;
                        color: black !important;
                        -webkit-print-color-adjust: exact;
                        print-color-adjust: exact;
                    }
                    
                    @page {
                        size: 80mm auto;
                        margin: 0;
                    }
                }
            </style>
        </head>
        <body>
            <div class="test-header">
                <h2>🏪 AS3G POS</h2>
                <p>اختبار الطباعة الحرارية</p>
                <p>${now.toLocaleDateString('ar-EG')} - ${now.toLocaleTimeString('ar-EG')}</p>
            </div>
            
            <div class="test-item">
                <span>عرض الطباعة:</span>
                <span>80mm ✅</span>
            </div>
            
            <div class="test-item">
                <span>نوع الخط:</span>
                <span>Cairo Arabic ✅</span>
            </div>
            
            <div class="test-item">
                <span>حجم الخط:</span>
                <span>12px ✅</span>
            </div>
            
            <div class="test-item">
                <span>اتجاه النص:</span>
                <span>من اليمين لليسار ✅</span>
            </div>
            
            <div class="test-item">
                <span>لون الطباعة:</span>
                <span>أسود ✅</span>
            </div>
            
            <div class="test-footer">
                <p>🖨️ اختبار الطباعة ناجح! ✅</p>
                <p>AS3G - 01556773660</p>
            </div>
            
            <script>
                window.onload = function() {
                    setTimeout(() => {
                        if (window.print) {
                            window.print();
                        }
                    }, 800);
                }
            </script>
        </body>
        </html>
    `;
}

// ===== وظائف إدارة الطابعات =====

// متغيرات الطابعات
let availablePrinters = [];
let defaultPrinter = null;
let printSettings = {
    quality: 'normal',
    copies: 1,
    silentPrint: true, // تفعيل الطباعة الصامتة افتراضياً
    printBackground: true,
    showPreview: false // إلغاء المعاينة للطباعة المباشرة
};

// الحصول على طابعات النظام من المتصفح
async function getSystemPrinters() {
    const printers = [];
    
    // محاولة استخدام Web Print API إذا كان متاحاً
    if ('print' in window) {
        // إضافة طابعات افتراضية معروفة في Windows
        const commonPrinters = [
            'Microsoft Print to PDF',
            'Microsoft XPS Document Writer',
            'Fax',
            'OneNote for Windows 10'
        ];
        
        for (const printerName of commonPrinters) {
            printers.push({
                name: printerName,
                displayName: getArabicPrinterName(printerName),
                status: 'idle',
                isDefault: printerName === 'Microsoft Print to PDF',
                canDuplex: false,
                color: false,
                description: `طابعة النظام: ${printerName}`,
                type: 'system'
            });
        }
    }
    
    return printers;
}

// الحصول على الطابعات الافتراضية للنظام
async function getDefaultSystemPrinters() {
    return [
        {
            name: 'Microsoft Print to PDF',
            displayName: 'طباعة إلى PDF',
            status: 'idle',
            isDefault: true,
            canDuplex: false,
            color: false,
            description: 'طابعة افتراضية لحفظ الملفات كـ PDF - مثالية للفواتير الرقمية',
            type: 'pdf',
            location: 'محلي',
            driverName: 'Microsoft PDF Driver'
        },
        {
            name: 'Microsoft XPS Document Writer',
            displayName: 'كاتب مستندات XPS',
            status: 'idle',
            isDefault: false,
            canDuplex: false,
            color: false,
            description: 'طابعة افتراضية لحفظ الملفات كـ XPS',
            type: 'xps',
            location: 'محلي',
            driverName: 'Microsoft XPS Driver'
        },
        {
            name: 'Fax',
            displayName: 'فاكس',
            status: 'idle',
            isDefault: false,
            canDuplex: false,
            color: false,
            description: 'إرسال الفواتير عبر الفاكس',
            type: 'fax',
            location: 'محلي',
            driverName: 'Windows Fax Driver'
        }
    ];
}

// تحويل أسماء الطابعات للعربية
function getArabicPrinterName(printerName) {
    const translations = {
        'Microsoft Print to PDF': 'طباعة إلى PDF',
        'Microsoft XPS Document Writer': 'كاتب مستندات XPS',
        'Fax': 'فاكس',
        'OneNote for Windows 10': 'OneNote لويندوز 10'
    };
    
    return translations[printerName] || printerName;
}

// تحميل الطابعات المتاحة
async function loadAvailablePrinters() {
    console.log('🔍 جاري البحث عن الطابعات المتاحة...');
    
    const printersGrid = document.getElementById('printers-grid');
    printersGrid.innerHTML = `
        <div class="alert alert-warning">
            <span>⏳</span>
            <div>جاري البحث عن الطابعات المتاحة...</div>
        </div>
    `;

    try {
        let printers = [];
        
        // محاولة الحصول على الطابعات من Electron
        if (window.electronAPI && window.electronAPI.getPrinters) {
            const result = await window.electronAPI.getPrinters();
            if (result.success) {
                printers = result.printers.map(printer => ({
                    name: printer.name,
                    displayName: printer.displayName || printer.name,
                    status: printer.status || 'idle',
                    isDefault: printer.isDefault || false,
                    canDuplex: printer.canDuplex || false,
                    color: printer.color || false,
                    description: printer.description || `طابعة ${printer.name}`,
                    type: printer.type || 'unknown',
                    location: printer.location || '',
                    driverName: printer.driverName || ''
                }));
                console.log('✅ تم العثور على الطابعات من Electron:', printers);
            }
        }
        
        // محاولة الحصول على الطابعات من المتصفح (Web API)
        if (printers.length === 0 && 'navigator' in window && navigator.mediaDevices) {
            try {
                // للمتصفحات الحديثة - محاولة الحصول على معلومات الطابعات
                const systemPrinters = await getSystemPrinters();
                if (systemPrinters.length > 0) {
                    printers = systemPrinters;
                    console.log('✅ تم العثور على الطابعات من النظام:', printers);
                }
            } catch (error) {
                console.log('⚠️ لا يمكن الوصول لطابعات النظام من المتصفح:', error.message);
            }
        }
        
        // إذا لم نجد طابعات، أضف طابعات النظام الافتراضية
        if (printers.length === 0) {
            printers = await getDefaultSystemPrinters();
            console.log('⚠️ استخدام الطابعات الافتراضية للنظام');
        }
        
        availablePrinters = printers;
        
        // تطبيق الطابعة الافتراضية المحفوظة
        applyDefaultPrinter();
        
        // إذا لم تكن هناك طابعة افتراضية محفوظة، استخدم الأولى
        if (!defaultPrinter && printers.length > 0) {
            const firstPrinter = printers.find(p => p.isDefault) || printers[0];
            await setAsDefaultPrinter(firstPrinter.name);
        }
        
        displayPrinters(availablePrinters);
        updateDefaultPrinterSelect(availablePrinters);
        
    } catch (error) {
        console.error('❌ خطأ في تحميل الطابعات:', error);
        printersGrid.innerHTML = `
            <div class="alert alert-danger">
                <span>❌</span>
                <div>
                    <strong>خطأ في تحميل الطابعات:</strong><br>
                    ${error.message}
                </div>
            </div>
        `;
    }
}

// عرض الطابعات في الواجهة
function displayPrinters(printers) {
    const printersGrid = document.getElementById('printers-grid');
    
    if (printers.length === 0) {
        printersGrid.innerHTML = `
            <div class="alert alert-warning">
                <span>⚠️</span>
                <div>لم يتم العثور على أي طابعات متاحة</div>
            </div>
        `;
        return;
    }
    
    printersGrid.innerHTML = printers.map(printer => `
        <div class="section-card" style="border: 2px solid ${printer.isDefault ? 'var(--success)' : 'var(--border)'};">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                <div>
                    <h4 style="margin: 0; color: var(--dark);">
                        🖨️ ${printer.displayName || printer.name}
                        ${printer.isDefault ? ' <span class="badge badge-success">افتراضية</span>' : ''}
                    </h4>
                    <p style="margin: 0.25rem 0; font-size: 0.85rem; color: var(--secondary);">
                        ${printer.name}
                    </p>
                </div>
                <div class="badge ${getPrinterStatusBadge(printer.status)}">
                    ${getPrinterStatusText(printer.status)}
                </div>
            </div>
            
            <div style="margin-bottom: 1rem; font-size: 0.9rem;">
                <div style="display: flex; gap: 1rem; flex-wrap: wrap;">
                    <span>🎨 ${printer.color ? 'ملونة' : 'أبيض وأسود'}</span>
                    <span>📄 ${printer.canDuplex ? 'طباعة على الوجهين' : 'وجه واحد'}</span>
                </div>
                ${printer.description ? `<p style="margin-top: 0.5rem; color: var(--secondary); font-size: 0.8rem;">${printer.description}</p>` : ''}
            </div>
            
            <div style="display: flex; gap: 0.5rem; flex-wrap: wrap;">
                <button class="btn btn-success" onclick="printDirectlyOnPrinter('${printer.name}')" style="flex: 1;">
                    🖨️ طباعة مباشرة
                </button>
                <button class="btn btn-primary" onclick="printReceiptOnPrinter('${printer.name}')" style="flex: 1;">
                    🧾 فاتورة تجريبية
                </button>
                <button class="btn ${printer.isDefault ? 'btn-warning' : 'btn-outline'}" onclick="setAsDefaultPrinter('${printer.name}')">
                    ${printer.isDefault ? '⭐ افتراضية' : '⭐ تعيين كافتراضية'}
                </button>
            </div>
        </div>
    `).join('');
}

// الحصول على لون حالة الطابعة
function getPrinterStatusBadge(status) {
    switch (status) {
        case 'idle': return 'badge-success';
        case 'printing': return 'badge-info';
        case 'error': return 'badge-danger';
        case 'offline': return 'badge-warning';
        default: return 'badge-secondary';
    }
}

// الحصول على نص حالة الطابعة
function getPrinterStatusText(status) {
    switch (status) {
        case 'idle': return '✅ جاهزة';
        case 'printing': return '🔄 تطبع';
        case 'error': return '❌ خطأ';
        case 'offline': return '⚠️ غير متصلة';
        default: return '❓ غير معروف';
    }
}

// تحديث قائمة الطابعة الافتراضية
function updateDefaultPrinterSelect(printers) {
    const defaultPrinterSelect = document.getElementById('defaultPrinter');
    defaultPrinterSelect.innerHTML = '<option value="">اختر الطابعة الافتراضية</option>';
    
    printers.forEach(printer => {
        const option = document.createElement('option');
        option.value = printer.name;
        option.textContent = printer.displayName || printer.name;
        if (printer.isDefault) {
            option.selected = true;
            defaultPrinter = printer.name;
        }
        defaultPrinterSelect.appendChild(option);
    });
}

// الطباعة المباشرة على طابعة محددة بدون نوافذ
async function printDirectlyOnPrinter(printerName) {
    console.log(`🖨️ طباعة مباشرة على: ${printerName}`);
    
    try {
        const testHtml = createTestReceiptHTML();
        
        if (window.electronAPI && window.electronAPI.printToPrinter) {
            // طباعة صامتة في Electron
            const result = await window.electronAPI.printToPrinter(testHtml, printerName);
            
            if (result.success) {
                showNotification(`✅ تم إرسال الطباعة مباشرة إلى ${printerName}!`, 'success');
                console.log(`✅ طباعة ناجحة على ${printerName}`);
            } else {
                showNotification(`❌ فشل في الطباعة على ${printerName}: ${result.error}`, 'error');
            }
        } else {
            // للمتصفح العادي - طباعة صامتة
            await printSilentlyInBrowser(testHtml, printerName);
        }
    } catch (error) {
        console.error('خطأ في الطباعة المباشرة:', error);
        showNotification(`❌ خطأ في الطباعة المباشرة: ${error.message}`, 'error');
    }
}

// طباعة صامتة في المتصفح
async function printSilentlyInBrowser(htmlContent, printerName) {
    return new Promise((resolve, reject) => {
        try {
            // إنشاء iframe مخفي للطباعة
            const iframe = document.createElement('iframe');
            iframe.style.position = 'absolute';
            iframe.style.left = '-9999px';
            iframe.style.top = '-9999px';
            iframe.style.width = '1px';
            iframe.style.height = '1px';
            iframe.style.visibility = 'hidden';
            
            document.body.appendChild(iframe);
            
            // كتابة المحتوى في الـ iframe
            const iframeDoc = iframe.contentDocument || iframe.contentWindow.document;
            iframeDoc.open();
            iframeDoc.write(htmlContent);
            iframeDoc.close();
            
            // انتظار تحميل المحتوى ثم الطباعة
            iframe.onload = () => {
                setTimeout(() => {
                    try {
                        iframe.contentWindow.print();
                        showNotification(`✅ تم إرسال الطباعة إلى ${printerName}!`, 'success');
                        
                        // إزالة الـ iframe بعد الطباعة
                        setTimeout(() => {
                            document.body.removeChild(iframe);
                        }, 1000);
                        
                        resolve();
                    } catch (printError) {
                        document.body.removeChild(iframe);
                        reject(printError);
                    }
                }, 500);
            };
            
        } catch (error) {
            reject(error);
        }
    });
}

// اختبار الطباعة على طابعة محددة
async function testPrintOnPrinter(printerName) {
    console.log(`🖨️ اختبار الطباعة على: ${printerName}`);
    
    try {
        const testHtml = createTestReceiptHTML();
        
        if (window.electronAPI && window.electronAPI.printToPrinter) {
            const result = await window.electronAPI.printToPrinter(testHtml, printerName);
            
            if (result.success) {
                showNotification(`✅ تم إرسال اختبار الطباعة إلى ${printerName}!`, 'success');
            } else {
                showNotification(`❌ فشل في الطباعة على ${printerName}: ${result.error}`, 'error');
            }
        } else {
            // للمتصفح العادي - فتح نافذة طباعة
            const printWindow = window.open('', '_blank', 'width=400,height=600');
            if (printWindow) {
                printWindow.document.write(testHtml);
                printWindow.document.close();
                showNotification(`✅ تم فتح نافذة الطباعة لـ ${printerName}!`, 'success');
            } else {
                showNotification('❌ فشل في فتح نافذة الطباعة!', 'error');
            }
        }
    } catch (error) {
        console.error('خطأ في اختبار الطباعة:', error);
        showNotification(`❌ خطأ في اختبار الطباعة: ${error.message}`, 'error');
    }
}

// طباعة فاتورة تجريبية على طابعة محددة
async function printReceiptOnPrinter(printerName) {
    console.log(`🧾 طباعة فاتورة تجريبية على: ${printerName}`);
    
    try {
        // إنشاء فاتورة تجريبية
        const sampleReceipt = {
            invoiceNumber: 'TEST-' + Date.now(),
            date: new Date().toLocaleDateString('ar-EG'),
            time: new Date().toLocaleTimeString('ar-EG'),
            cashier: 'المدير',
            customer: 'عميل تجريبي',
            items: [
                { name: 'منتج تجريبي 1', price: 50, quantity: 2 },
                { name: 'منتج تجريبي 2', price: 30, quantity: 1 }
            ],
            subtotal: 130,
            discount: 10,
            taxes: 16.8,
            total: 136.8,
            paymentMethod: 'نقداً'
        };
        
        const receiptHtml = generateReceiptHTML(sampleReceipt);
        
        if (window.electronAPI && window.electronAPI.printToPrinter) {
            const result = await window.electronAPI.printToPrinter(receiptHtml, printerName);
            
            if (result.success) {
                showNotification(`✅ تم إرسال الفاتورة التجريبية إلى ${printerName}!`, 'success');
            } else {
                showNotification(`❌ فشل في طباعة الفاتورة على ${printerName}: ${result.error}`, 'error');
            }
        } else {
            // للمتصفح العادي
            const printWindow = window.open('', '_blank', 'width=400,height=700');
            if (printWindow) {
                printWindow.document.write(receiptHtml);
                printWindow.document.close();
                showNotification(`✅ تم فتح فاتورة تجريبية لـ ${printerName}!`, 'success');
            } else {
                showNotification('❌ فشل في فتح نافذة الطباعة!', 'error');
            }
        }
    } catch (error) {
        console.error('خطأ في طباعة الفاتورة:', error);
        showNotification(`❌ خطأ في طباعة الفاتورة: ${error.message}`, 'error');
    }
}

// تعيين طابعة كافتراضية للنظام
async function setAsDefaultPrinter(printerName) {
    try {
        console.log(`⭐ تعيين ${printerName} كطابعة افتراضية...`);
        
        // حفظ في متغيرات التطبيق
        defaultPrinter = printerName;
        
        // تحديث الإعدادات
        printSettings.defaultPrinter = printerName;
        
        // حفظ في التخزين المحلي
        localStorage.setItem('defaultPrinter', printerName);
        localStorage.setItem('printSettings', JSON.stringify(printSettings));
        
        // تحديث واجهة المستخدم
        if (document.getElementById('defaultPrinter')) {
            document.getElementById('defaultPrinter').value = printerName;
        }
        
        // تحديث العرض
        availablePrinters.forEach(printer => {
            printer.isDefault = printer.name === printerName;
        });
        
        displayPrinters(availablePrinters);
        
        // محاولة تعيين الطابعة في النظام (إذا كان Electron متاحاً)
        if (window.electronAPI && window.electronAPI.setDefaultPrinter) {
            try {
                const result = await window.electronAPI.setDefaultPrinter(printerName);
                if (result.success) {
                    showNotification(`✅ تم تعيين ${printerName} كطابعة افتراضية في النظام!`, 'success');
                } else {
                    showNotification(`✅ تم تعيين ${printerName} كطابعة افتراضية في التطبيق!`, 'success');
                }
            } catch (error) {
                console.log('⚠️ لا يمكن تعيين الطابعة في النظام، تم التعيين في التطبيق فقط');
                showNotification(`✅ تم تعيين ${printerName} كطابعة افتراضية في التطبيق!`, 'success');
            }
        } else {
            showNotification(`✅ تم تعيين ${printerName} كطابعة افتراضية!`, 'success');
        }
        
        console.log(`✅ الطابعة الافتراضية الآن: ${printerName}`);
        
    } catch (error) {
        console.error('خطأ في تعيين الطابعة الافتراضية:', error);
        showNotification(`❌ خطأ في تعيين الطابعة الافتراضية: ${error.message}`, 'error');
    }
}

// اختبار جميع الطابعات
async function testPrintOnAllPrinters() {
    if (availablePrinters.length === 0) {
        showNotification('❌ لا توجد طابعات متاحة للاختبار!', 'error');
        return;
    }
    
    showNotification(`🖨️ جاري اختبار ${availablePrinters.length} طابعة...`, 'info');
    
    for (const printer of availablePrinters) {
        await testPrintOnPrinter(printer.name);
        // تأخير قصير بين الطابعات
        await new Promise(resolve => setTimeout(resolve, 1000));
    }
    
    showNotification('✅ تم الانتهاء من اختبار جميع الطابعات!', 'success');
}

// حفظ إعدادات الطباعة
function savePrintSettings() {
    printSettings = {
        defaultPrinter: document.getElementById('defaultPrinter').value,
        quality: document.getElementById('printQuality').value,
        copies: parseInt(document.getElementById('defaultCopies').value),
        silentPrint: document.getElementById('autoSilentPrint').checked,
        printBackground: document.getElementById('printBackground').checked,
        showPreview: document.getElementById('enablePrintPreview').checked
    };
    
    // حفظ إعداد الطباعة التلقائية منفصلاً
    const autoPrint = document.getElementById('autoPrintReceipt').checked;
    localStorage.setItem('autoPrintReceipt', autoPrint);
    
    // حفظ في التخزين المحلي
    localStorage.setItem('printSettings', JSON.stringify(printSettings));
    
    showNotification('✅ تم حفظ إعدادات الطباعة!', 'success');
    console.log('💾 إعدادات الطباعة المحفوظة:', printSettings);
    console.log('🖨️ الطباعة التلقائية:', autoPrint ? 'مفعلة' : 'معطلة');
}

// تحميل إعدادات الطباعة
function loadPrintSettings() {
    const saved = localStorage.getItem('printSettings');
    const savedDefaultPrinter = localStorage.getItem('defaultPrinter');
    
    if (saved) {
        try {
            printSettings = JSON.parse(saved);
            
            // تطبيق الإعدادات على الواجهة
            if (document.getElementById('defaultPrinter')) {
                document.getElementById('defaultPrinter').value = printSettings.defaultPrinter || '';
            }
            if (document.getElementById('printQuality')) {
                document.getElementById('printQuality').value = printSettings.quality || 'normal';
            }
            if (document.getElementById('defaultCopies')) {
                document.getElementById('defaultCopies').value = printSettings.copies || 1;
            }
            if (document.getElementById('autoSilentPrint')) {
                document.getElementById('autoSilentPrint').checked = printSettings.silentPrint !== false;
            }
            if (document.getElementById('printBackground')) {
                document.getElementById('printBackground').checked = printSettings.printBackground !== false;
            }
            if (document.getElementById('enablePrintPreview')) {
                document.getElementById('enablePrintPreview').checked = printSettings.showPreview === true;
            }
            
            console.log('✅ تم تحميل إعدادات الطباعة:', printSettings);
        } catch (error) {
            console.error('خطأ في تحميل إعدادات الطباعة:', error);
        }
    }
    
    // تحميل الطابعة الافتراضية المحفوظة
    if (savedDefaultPrinter) {
        defaultPrinter = savedDefaultPrinter;
        console.log(`✅ تم تحميل الطابعة الافتراضية: ${defaultPrinter}`);
    }
}

// تطبيق الطابعة الافتراضية على قائمة الطابعات
function applyDefaultPrinter() {
    if (defaultPrinter && availablePrinters.length > 0) {
        availablePrinters.forEach(printer => {
            printer.isDefault = printer.name === defaultPrinter;
        });
        
        // تحديث العرض
        displayPrinters(availablePrinters);
        updateDefaultPrinterSelect(availablePrinters);
        
        console.log(`✅ تم تطبيق الطابعة الافتراضية: ${defaultPrinter}`);
    }
}

// إنشاء HTML للفاتورة
function generateReceiptHTML(receiptData) {
    return `
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
            <meta charset="utf-8">
            <title>فاتورة - ${receiptData.invoiceNumber}</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@400;600;700&display=swap');
                
                body {
                    font-family: "Cairo", "Tahoma", Arial, sans-serif;
                    font-size: 12px;
                    width: 72mm;
                    margin: 0 auto;
                    color: #000000;
                    background: #ffffff;
                    padding: 4px;
                    line-height: 1.3;
                }
                
                .receipt-header {
                    text-align: center;
                    border-bottom: 2px solid #000;
                    padding-bottom: 8px;
                    margin-bottom: 8px;
                }
                
                .receipt-item {
                    display: flex;
                    justify-content: space-between;
                    padding: 2px 0;
                    border-bottom: 1px dashed #ccc;
                }
                
                .receipt-total {
                    text-align: center;
                    margin-top: 10px;
                    padding-top: 8px;
                    border-top: 2px solid #000;
                    font-weight: bold;
                }
                
                @media print {
                    body {
                        margin: 0 !important;
                        padding: 2mm !important;
                        background: white !important;
                        color: black !important;
                    }
                    
                    @page {
                        size: 80mm auto;
                        margin: 0;
                    }
                }
            </style>
        </head>
        <body>
            <div class="receipt-header">
                <h2>🏪 AS3G POS</h2>
                <p>فاتورة رقم: ${receiptData.invoiceNumber}</p>
                <p>${receiptData.date} - ${receiptData.time}</p>
                <p>الكاشير: ${receiptData.cashier}</p>
                <p>العميل: ${receiptData.customer}</p>
            </div>
            
            ${receiptData.items.map(item => `
                <div class="receipt-item">
                    <span>${item.name} x${item.quantity}</span>
                    <span>${(item.price * item.quantity).toFixed(2)} ج.م</span>
                </div>
            `).join('')}
            
            <div class="receipt-item">
                <span>المجموع الفرعي:</span>
                <span>${receiptData.subtotal.toFixed(2)} ج.م</span>
            </div>
            
            <div class="receipt-item">
                <span>الخصم:</span>
                <span>-${receiptData.discount.toFixed(2)} ج.م</span>
            </div>
            
            <div class="receipt-item">
                <span>الضريبة:</span>
                <span>${receiptData.taxes.toFixed(2)} ج.م</span>
            </div>
            
            <div class="receipt-total">
                <p>الإجمالي: ${receiptData.total.toFixed(2)} ج.م</p>
                <p>طريقة الدفع: ${receiptData.paymentMethod}</p>
                <p>شكراً لتسوقكم معنا! 🙏</p>
            </div>
            
            <script>
                window.onload = function() {
                    setTimeout(() => {
                        if (window.print) {
                            window.print();
                        }
                    }, 800);
                }
            </script>
        </body>
        </html>
    `;
}

// اختبار الطباعة الحرارية (الدالة القديمة للتوافق)
function testThermalPrint() {
    const testWindow = window.open('', '_blank');
    const today = new Date().toLocaleDateString('ar-EG');
    const time = new Date().toLocaleTimeString('ar-EG');
    
    testWindow.document.write(`
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
            <meta charset="utf-8">
            <title>اختبار الطباعة الحرارية</title>
            <style>
                @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;600;700&display=swap');
                
                body { 
                    font-family: 'Cairo', Arial, sans-serif; 
                    padding: 0; 
                    margin: 0;
                    direction: rtl; 
                    background: white;
                    color: black;
                    font-size: 12px;
                }
                
                .test-receipt { 
                    width: 80mm; 
                    margin: 0 auto; 
                    background: white;
                    color: black;
                    padding: 5mm;
                }
                
                @media print {
                    body { 
                        margin: 0 !important; 
                        padding: 0 !important; 
                        background: white !important;
                        color: black !important;
                    }
                    .test-receipt { 
                        width: 80mm !important; 
                        margin: 0 !important;
                        padding: 2mm !important;
                    }
                    * {
                        color: black !important;
                        background: white !important;
                    }
                }
                
                .header { 
                    text-align: center; 
                    border-bottom: 2px solid black;
                    padding-bottom: 10px;
                    margin-bottom: 10px;
                }
                
                .test-line {
                    margin: 5px 0;
                    padding: 3px 0;
                    border-bottom: 1px dashed black;
                }
            </style>
        </head>
        <body>
            <div class="test-receipt">
                <div class="header">
                    <h2>${settings.storeName}</h2>
                    <p>اختبار الطباعة الحرارية 80mm</p>
                    <p>${today} - ${time}</p>
                </div>
                
                <div class="test-line">✅ عرض الطباعة: 80mm</div>
                <div class="test-line">✅ لون الطباعة: أسود</div>
                <div class="test-line">✅ حجم الخط: ${settings.fontSize}</div>
                <div class="test-line">✅ الخط: Cairo Arabic</div>
                <div class="test-line">✅ الاتجاه: من اليمين لليسار</div>
                
                <div style="text-align: center; margin-top: 20px; border-top: 2px solid black; padding-top: 10px;">
                    <p><strong>اختبار ناجح! 🖨️✅</strong></p>
                    <p>الطباعة جاهزة للاستخدام</p>
                </div>
            </div>
            <script>
                window.onload = function() {
                    window.print();
                }
            </script>
        </body>
        </html>
    `);
    testWindow.document.close();
    showNotification('تم إرسال اختبار الطباعة! 🖨️', 'success');
}

// ===== وظائف إدارة العملاء =====
function addCustomer() {
    if (!checkCashierPermissions('addCustomer')) return;
    
    const name = document.getElementById('customerName').value.trim();
    const phone = document.getElementById('customerPhone').value.trim();
    const email = document.getElementById('customerEmail').value.trim();
    const address = document.getElementById('customerAddress').value.trim();
    const birthday = document.getElementById('customerBirthday').value;
    const type = document.getElementById('customerType').value;
    
    if (!name || !phone) {
        showNotification('يرجى ملء الاسم ورقم الهاتف على الأقل! ⚠️', 'warning');
        return;
    }
    
    // التحقق من عدم تكرار رقم الهاتف
    if (customers.find(c => c.phone === phone)) {
        showNotification('رقم الهاتف مسجل مسبقاً! ❌', 'error');
        return;
    }
    
    const newCustomer = {
        id: Date.now(),
        name,
        phone,
        email: email || '',
        address: address || '',
        birthday: birthday || null,
        type,
        loyaltyPoints: 0,
        totalPurchases: 0,
        lastVisit: new Date().toISOString(),
        createdAt: new Date().toISOString()
    };
    
    customers.push(newCustomer);
    saveData();
    loadCustomers();
    loadCustomerSelect();
    clearCustomerForm();
    showNotification('تم إضافة العميل بنجاح! ✅', 'success');
}

function clearCustomerForm() {
    document.getElementById('customerName').value = '';
    document.getElementById('customerPhone').value = '';
    document.getElementById('customerEmail').value = '';
    document.getElementById('customerAddress').value = '';
    document.getElementById('customerBirthday').value = '';
    document.getElementById('customerType').value = 'عادي';
}

function loadCustomers() {
    const customersList = document.getElementById('customers-list');
    if (!customersList) return;
    
    customersList.innerHTML = '';
    
    customers.forEach(customer => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${customer.name}</td>
            <td>${customer.phone}</td>
            <td>${customer.email || 'غير محدد'}</td>
            <td>${customer.type}</td>
            <td>${customer.loyaltyPoints}</td>
            <td>${customer.totalPurchases.toFixed(2)} ج.م</td>
            <td>${new Date(customer.lastVisit).toLocaleDateString('ar-EG')}</td>
            <td>
                <button class="btn btn-warning" onclick="editCustomer(${customer.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">✏️</button>
                <button class="btn btn-danger" onclick="deleteCustomer(${customer.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        customersList.appendChild(row);
    });
}

function loadCustomerSelect() {
    const customerSelect = document.getElementById('customerSelect');
    if (!customerSelect) return;
    
    customerSelect.innerHTML = '<option value="">عميل عادي</option>';
    
    customers.forEach(customer => {
        const option = document.createElement('option');
        option.value = customer.name;
        option.textContent = `${customer.name} - ${customer.phone}`;
        customerSelect.appendChild(option);
    });
}

function editCustomer(customerId) {
    const customer = customers.find(c => c.id === customerId);
    if (!customer) return;
    
    document.getElementById('customerName').value = customer.name;
    document.getElementById('customerPhone').value = customer.phone;
    document.getElementById('customerEmail').value = customer.email;
    document.getElementById('customerAddress').value = customer.address;
    document.getElementById('customerBirthday').value = customer.birthday || '';
    document.getElementById('customerType').value = customer.type;
    
    // حذف العميل القديم
    deleteCustomer(customerId, false);
}

function deleteCustomer(customerId, showConfirm = true) {
    if (showConfirm && !confirm('هل أنت متأكد من حذف هذا العميل؟')) {
        return;
    }
    
    customers = customers.filter(c => c.id !== customerId);
    saveData();
    loadCustomers();
    loadCustomerSelect();
    
    if (showConfirm) {
        showNotification('تم حذف العميل بنجاح! ✅', 'success');
    }
}

function openCustomerModal() {
    // إنشاء نافذة منبثقة لإضافة عميل جديد سريعاً
    const name = prompt('اسم العميل:');
    if (!name) return;
    
    const phone = prompt('رقم الهاتف:');
    if (!phone) return;
    
    // التحقق من عدم تكرار رقم الهاتف
    if (customers.find(c => c.phone === phone)) {
        showNotification('رقم الهاتف مسجل مسبقاً! ❌', 'error');
        return;
    }
    
    const newCustomer = {
        id: Date.now(),
        name,
        phone,
        email: '',
        address: '',
        birthday: null,
        type: 'عادي',
        loyaltyPoints: 0,
        totalPurchases: 0,
        lastVisit: new Date().toISOString(),
        createdAt: new Date().toISOString()
    };
    
    customers.push(newCustomer);
    saveData();
    loadCustomerSelect();
    
    // تحديد العميل الجديد في القائمة
    document.getElementById('customerSelect').value = name;
    
    showNotification('تم إضافة العميل بنجاح! ✅', 'success');
}

// ===== وظائف التقارير =====
function loadReports() {
    updateDailyReports();
    loadReportsList();
    
    // إنشاء الجداول المنفصلة لكل مستخدم (للمدير فقط)
    if (currentUser && currentUser.role === 'admin') {
        createUserSeparateTables();
    }
}

function updateDailyReports() {
    const today = new Date().toISOString().split('T')[0];
    
    // تحميل جميع المبيعات للمدير، أو مبيعات المستخدم الحالي فقط للكاشير
    let allSalesData = [];
    if (currentUser && currentUser.role === 'admin') {
        // المدير يرى جميع المبيعات
        try {
            const savedAllSales = localStorage.getItem('plateAllSales');
            if (savedAllSales) {
                allSalesData = JSON.parse(savedAllSales);
            }
        } catch (e) {
            console.log('خطأ في تحليل المبيعات المشتركة');
            allSalesData = [];
        }
        
        if (allSalesData.length === 0) {
            allSalesData = [...sales];
        }
    } else {
        // الكاشير يرى مبيعاته فقط
        allSalesData = [...sales];
    }
    
    // فلترة حسب التاريخ المحدد أو اليوم الحالي
    const targetDate = currentDateFilter || today;
    let todaySales = allSalesData.filter(sale => sale.date === targetDate);
    
    // تطبيق فلتر المستخدم إذا كان محدداً (للمدير فقط)
    if (currentUserFilter && currentUser && currentUser.role === 'admin') {
        todaySales = todaySales.filter(sale => {
            if (currentUserFilter === 'admin') {
                return sale.cashierRole === 'admin' || 
                       sale.cashier === 'المدير' || 
                       sale.cashier === 'admin' || 
                       (sale.cashier && sale.cashier.includes('مدير')) ||
                       sale.userId === 'admin';
            } else if (currentUserFilter === 'cashier') {
                return sale.cashierRole === 'cashier' || 
                       sale.cashier === 'الكاشير' || 
                       sale.cashier === 'cashier' || 
                       (sale.cashier && sale.cashier.includes('كاشير')) ||
                       sale.userId === 'cashier';
            }
            return true;
        });
    }
    
    const dailySalesAmount = todaySales.reduce((sum, sale) => sum + sale.total, 0);
    const dailyProfit = todaySales.reduce((sum, sale) => {
        return sum + sale.items.reduce((itemSum, item) => {
            return itemSum + ((item.price - item.cost) * item.quantity);
        }, 0);
    }, 0);
    const dailyInvoices = todaySales.length;
    const averageInvoice = dailyInvoices > 0 ? dailySalesAmount / dailyInvoices : 0;
    
    // تحديث العرض
    const dailySalesAmountEl = document.getElementById('dailySalesAmount');
    const dailyProfitEl = document.getElementById('dailyProfit');
    const dailyInvoicesEl = document.getElementById('dailyInvoices');
    const averageInvoiceEl = document.getElementById('averageInvoice');
    
    if (dailySalesAmountEl) dailySalesAmountEl.textContent = dailySalesAmount.toFixed(2) + ' ج.م';
    if (dailyProfitEl) dailyProfitEl.textContent = dailyProfit.toFixed(2) + ' ج.م';
    if (dailyInvoicesEl) dailyInvoicesEl.textContent = dailyInvoices;
    if (averageInvoiceEl) averageInvoiceEl.textContent = averageInvoice.toFixed(2) + ' ج.م';
    
    // تحديث أكثر المنتجات مبيعاً
    updateTopProducts(todaySales);
    
    // عرض إحصائيات منفصلة لكل مستخدم (للمدير فقط)
    if (currentUser && currentUser.role === 'admin' && !currentUserFilter) {
        updateUserSalesStats(allSalesData, targetDate);
    }
}

function updateTopProducts(salesData) {
    const productSales = {};
    
    salesData.forEach(sale => {
        sale.items.forEach(item => {
            if (productSales[item.name]) {
                productSales[item.name] += item.quantity;
            } else {
                productSales[item.name] = item.quantity;
            }
        });
    });
    
    const sortedProducts = Object.entries(productSales)
        .sort(([,a], [,b]) => b - a)
        .slice(0, 5);
    
    const topProductsEl = document.getElementById('topProducts');
    if (!topProductsEl) return;
    
    if (sortedProducts.length === 0) {
        const filterText = currentUserFilter ? ` لـ${getUserFilterName(currentUserFilter)}` : '';
        const dateText = currentDateFilter ? ` في ${currentDateFilter}` : ' اليوم';
        topProductsEl.innerHTML = `<p style="text-align: center; color: var(--secondary);">لا توجد مبيعات${filterText}${dateText}</p>`;
        return;
    }
    
    topProductsEl.innerHTML = sortedProducts.map(([name, quantity], index) => `
        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.5rem; margin: 0.25rem 0; background: var(--light); border-radius: 8px;">
            <span>${index + 1}. ${name}</span>
            <span style="font-weight: 600; color: var(--primary);">${quantity} قطعة</span>
        </div>
    `).join('');
}

// وظيفة عرض إحصائيات منفصلة لكل مستخدم
function updateUserSalesStats(allSalesData, targetDate) {
    const userStatsContainer = document.getElementById('userSalesStats');
    if (!userStatsContainer) return;
    
    // تجميع المبيعات حسب المستخدم
    const userStats = {};
    
    allSalesData.filter(sale => sale.date === targetDate).forEach(sale => {
        const userId = sale.userId || sale.cashierUsername || 'unknown';
        const userName = sale.soldBy || sale.cashier || 'مستخدم غير معروف';
        const userRole = sale.cashierRole || 'cashier';
        
        if (!userStats[userId]) {
            userStats[userId] = {
                name: userName,
                role: userRole,
                totalSales: 0,
                totalProfit: 0,
                invoiceCount: 0,
                items: []
            };
        }
        
        userStats[userId].totalSales += sale.total;
        userStats[userId].invoiceCount += 1;
        userStats[userId].items.push(...sale.items);
        
        // حساب الربح
        const saleProfit = sale.items.reduce((sum, item) => {
            return sum + ((item.price - (item.cost || 0)) * item.quantity);
        }, 0);
        userStats[userId].totalProfit += saleProfit;
    });
    
    // عرض الإحصائيات
    const statsHTML = Object.keys(userStats).map(userId => {
        const stats = userStats[userId];
        const avgInvoice = stats.invoiceCount > 0 ? stats.totalSales / stats.invoiceCount : 0;
        const badgeClass = stats.role === 'admin' ? 'badge-primary' : 'badge-success';
        
        return `
            <div class="user-stats-card" style="background: var(--light); border-radius: 12px; padding: 1rem; margin: 0.5rem 0; border-left: 4px solid ${stats.role === 'admin' ? 'var(--primary)' : 'var(--success)'};">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.5rem;">
                    <h4 style="margin: 0; color: var(--text);">
                        <span class="badge ${badgeClass}">${stats.name}</span>
                    </h4>
                    <small style="color: var(--secondary);">@${userId}</small>
                </div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 0.5rem; margin-top: 0.5rem;">
                    <div style="text-align: center; padding: 0.5rem; background: var(--background); border-radius: 8px;">
                        <div style="font-size: 1.2em; font-weight: 600; color: var(--primary);">${stats.totalSales.toFixed(2)}</div>
                        <div style="font-size: 0.8em; color: var(--secondary);">إجمالي المبيعات</div>
                    </div>
                    <div style="text-align: center; padding: 0.5rem; background: var(--background); border-radius: 8px;">
                        <div style="font-size: 1.2em; font-weight: 600; color: var(--success);">${stats.totalProfit.toFixed(2)}</div>
                        <div style="font-size: 0.8em; color: var(--secondary);">إجمالي الربح</div>
                    </div>
                    <div style="text-align: center; padding: 0.5rem; background: var(--background); border-radius: 8px;">
                        <div style="font-size: 1.2em; font-weight: 600; color: var(--info);">${stats.invoiceCount}</div>
                        <div style="font-size: 0.8em; color: var(--secondary);">عدد الفواتير</div>
                    </div>
                    <div style="text-align: center; padding: 0.5rem; background: var(--background); border-radius: 8px;">
                        <div style="font-size: 1.2em; font-weight: 600; color: var(--warning);">${avgInvoice.toFixed(2)}</div>
                        <div style="font-size: 0.8em; color: var(--secondary);">متوسط الفاتورة</div>
                    </div>
                </div>
            </div>
        `;
    }).join('');
    
    if (Object.keys(userStats).length === 0) {
        userStatsContainer.innerHTML = `
            <div style="text-align: center; padding: 2rem; color: var(--secondary);">
                <span style="font-size: 2rem;">👥</span><br>
                لا توجد مبيعات لعرض إحصائيات المستخدمين
            </div>
        `;
    } else {
        const dateText = targetDate === new Date().toISOString().split('T')[0] ? 'اليوم' : targetDate;
        userStatsContainer.innerHTML = `
            <div style="margin-bottom: 1rem;">
                <h3 style="color: var(--text); margin: 0;">📊 إحصائيات المستخدمين - ${dateText}</h3>
                <p style="color: var(--secondary); margin: 0.5rem 0; font-size: 0.9em;">عرض أداء كل مستخدم منفصل</p>
            </div>
            ${statsHTML}
        `;
    }
}

// متغيرات الفلترة
let currentUserFilter = '';
let currentDateFilter = '';

function loadReportsList() {
    const reportsList = document.getElementById('reports-list');
    if (!reportsList) return;
    
    reportsList.innerHTML = '';
    
    // تحميل جميع المبيعات من القاعدة المشتركة للمدير، أو مبيعات المستخدم الحالي فقط للكاشير
    let allSalesData = [];
    if (currentUser && currentUser.role === 'admin') {
        // المدير يرى جميع المبيعات
        try {
            const savedAllSales = localStorage.getItem('plateAllSales');
            if (savedAllSales) {
                allSalesData = JSON.parse(savedAllSales);
            }
        } catch (e) {
            console.log('خطأ في تحليل المبيعات المشتركة');
            allSalesData = [];
        }
        
        // إذا لم توجد مبيعات في القاعدة المشتركة، استخدم المبيعات الحالية
        if (allSalesData.length === 0) {
            allSalesData = [...sales];
        }
    } else {
        // الكاشير يرى مبيعاته فقط
        allSalesData = [...sales];
    }
    
    // تطبيق الفلاتر
    let filteredSales = [...allSalesData];
    
    // فلترة حسب المستخدم (للمدير فقط)
    if (currentUserFilter && currentUser && currentUser.role === 'admin') {
        filteredSales = filteredSales.filter(sale => {
            if (currentUserFilter === 'admin') {
                // البحث عن المدير بجميع الأشكال المحتملة
                return sale.cashierRole === 'admin' || 
                       sale.cashier === 'المدير' || 
                       sale.cashier === 'admin' || 
                       (sale.cashier && sale.cashier.includes('مدير')) ||
                       sale.userId === 'admin';
            } else if (currentUserFilter === 'cashier') {
                // البحث عن الكاشير بجميع الأشكال المحتملة
                return sale.cashierRole === 'cashier' || 
                       sale.cashier === 'الكاشير' || 
                       sale.cashier === 'cashier' || 
                       (sale.cashier && sale.cashier.includes('كاشير')) ||
                       sale.userId === 'cashier';
            }
            return true;
        });
    }
    
    // فلترة حسب التاريخ
    if (currentDateFilter) {
        filteredSales = filteredSales.filter(sale => sale.date === currentDateFilter);
    }
    
    // ترتيب المبيعات حسب التاريخ (الأحدث أولاً)
    const sortedSales = filteredSales.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    
    // عرض رسالة إذا لم توجد نتائج
    if (sortedSales.length === 0) {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td colspan="8" style="text-align: center; padding: 2rem; color: var(--secondary);">
                <div>
                    <span style="font-size: 2rem;">📋</span><br>
                    لا توجد مبيعات تطابق الفلتر المحدد
                </div>
            </td>
        `;
        reportsList.appendChild(row);
        return;
    }
    
    sortedSales.forEach(sale => {
        const row = document.createElement('tr');
        
        // تحديد نوع المستخدم ولونه
        let userBadgeClass = 'badge-success'; // افتراضي للكاشير
        let userDisplayName = sale.cashier;
        
        if (sale.cashierRole === 'admin' || sale.cashier === 'المدير' || sale.cashier === 'admin' || 
            (sale.cashier && sale.cashier.includes('مدير')) || sale.userId === 'admin') {
            userBadgeClass = 'badge-primary'; // أزرق للمدير
            userDisplayName = sale.soldBy || sale.cashier || 'المدير';
        } else {
            userDisplayName = sale.soldBy || sale.cashier || 'الكاشير';
        }
        
        row.innerHTML = `
            <td>${sale.invoiceNumber}</td>
            <td>${sale.date}</td>
            <td>${sale.time}</td>
            <td>
                <span class="badge ${userBadgeClass}">
                    ${userDisplayName}
                </span>
                ${sale.userId ? `<br><small style="color: var(--secondary); font-size: 0.8em;">@${sale.userId}</small>` : ''}
            </td>
            <td>${sale.customer}</td>
            <td>${sale.total.toFixed(2)} ج.م</td>
            <td>${getPaymentMethodName(sale.paymentMethod)}</td>
            <td>
                <button class="btn btn-primary" onclick="printReceipt(${JSON.stringify(sale).replace(/"/g, '&quot;')})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🖨️</button>
                <button class="btn btn-danger" onclick="deleteSale(${sale.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        reportsList.appendChild(row);
    });
    
    // تحديث إحصائيات الفلتر
    updateFilteredStats(filteredSales);
}

// فلترة حسب المستخدم
function filterReportsByUser() {
    const userFilter = document.getElementById('userFilter');
    currentUserFilter = userFilter.value;
    
    console.log(`🔍 فلترة التقارير حسب المستخدم: ${currentUserFilter || 'الكل'}`);
    
    loadReportsList();
    updateDailyReports();
    
    showNotification(`تم فلترة التقارير حسب: ${getUserFilterName(currentUserFilter)}`, 'info');
}

// فلترة حسب التاريخ
function filterReportsByDate() {
    const dateFilter = document.getElementById('dateFilter');
    currentDateFilter = dateFilter.value;
    
    console.log(`📅 فلترة التقارير حسب التاريخ: ${currentDateFilter || 'الكل'}`);
    
    loadReportsList();
    updateDailyReports();
    
    if (currentDateFilter) {
        showNotification(`تم فلترة التقارير لتاريخ: ${currentDateFilter}`, 'info');
    }
}

// إعادة تعيين الفلاتر
function resetReportsFilter() {
    currentUserFilter = '';
    currentDateFilter = '';
    
    document.getElementById('userFilter').value = '';
    document.getElementById('dateFilter').value = '';
    
    loadReportsList();
    updateDailyReports();
    
    showNotification('تم إعادة تعيين جميع الفلاتر', 'success');
}

// الحصول على اسم الفلتر
function getUserFilterName(filter) {
    switch(filter) {
        case 'admin': return 'المدير';
        case 'cashier': return 'الكاشير';
        default: return 'جميع المستخدمين';
    }
}

// تحديث الإحصائيات المفلترة
function updateFilteredStats(filteredSales) {
    const totalSales = filteredSales.reduce((sum, sale) => sum + sale.total, 0);
    const totalTransactions = filteredSales.length;
    
    // تحديث عنوان الجدول ليظهر عدد النتائج
    const reportsSection = document.querySelector('#reports-page .section-title');
    if (reportsSection) {
        const filterText = currentUserFilter ? ` - ${getUserFilterName(currentUserFilter)}` : '';
        const dateText = currentDateFilter ? ` - ${currentDateFilter}` : '';
        reportsSection.innerHTML = `
            <span>📊</span>
            تقارير المبيعات${filterText}${dateText} (${totalTransactions} معاملة - ${totalSales.toFixed(2)} ج.م)
        `;
    }
}

function deleteProduct(productId) {
    if (!checkCashierPermissions('deleteProduct')) return;
    
    if (!confirm('هل أنت متأكد من حذف هذا المنتج؟')) {
        return;
    }
    
    products = products.filter(p => p.id !== productId);
    saveData();
    loadInventory();
    loadProducts();
    showNotification('تم حذف المنتج بنجاح! ✅', 'success');
}

function switchReportTab(tabName) {
    // إخفاء جميع محتويات التبويبات
    document.querySelectorAll('.tab-content').forEach(content => {
        content.style.display = 'none';
    });
    
    // إزالة الفئة النشطة من جميع التبويبات
    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // إظهار التبويب المحدد
    const targetContent = document.getElementById(tabName + '-reports');
    if (targetContent) {
        targetContent.style.display = 'block';
    }
    
    // تفعيل التبويب المحدد
    event.target.classList.add('active');
    
    // تحديث البيانات حسب التبويب
    if (tabName === 'daily') {
        updateDailyReports();
    }
}

function printReports(paperSize = "80mm") {
    const reportWindow = window.open('', '_blank');
    const today = new Date().toLocaleDateString('ar-EG');

    // تحديد العرض حسب نوع الورق
    let containerWidth = paperSize === "A4" ? "210mm" : "80mm";
    let fontSize = paperSize === "A4" ? "12px" : "10px";

    reportWindow.document.write(`
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
            <meta charset="utf-8">
            <title>تقرير المبيعات - ${today}</title>
            <style>
                /* استيراد الخط (لو النت موجود) */
                @import url('https://fonts.googleapis.com/css2?family=Cairo:wght@300;400;600;700&display=swap');

                body { 
                    font-family: 'Cairo', Arial, sans-serif; 
                    padding: 0; 
                    margin: 0;
                    direction: rtl; 
                    background: white;
                    color: black;
                    font-size: ${fontSize};
                }
                
                .report-container {
                    width: ${containerWidth};
                    margin: 0 auto;
                    padding: 5mm;
                    background: white;
                    color: black;
                }
                
                table { 
                    width: 100%; 
                    border-collapse: collapse; 
                    margin: 10px 0; 
                    font-size: ${paperSize === "A4" ? "11px" : "9px"};
                }
                
                th, td { 
                    border: 1px solid black; 
                    padding: 4px; 
                    text-align: right; 
                    color: black;
                    background: white;
                }
                
                th { 
                    background: #f0f0f0 !important; 
                    color: black !important;
                    font-weight: bold;
                    border: 2px solid black;
                    text-align: center;
                }
                
                .header { 
                    text-align: center; 
                    margin-bottom: 15px; 
                    border-bottom: 2px solid black;
                    padding-bottom: 10px;
                }
                
                .header h1 {
                    font-size: ${paperSize === "A4" ? "20px" : "14px"};
                    margin: 5px 0;
                    color: black;
                }
                
                .header h2 {
                    font-size: ${paperSize === "A4" ? "16px" : "12px"};
                    margin: 3px 0;
                    color: black;
                }
                
                .header p {
                    font-size: ${paperSize === "A4" ? "13px" : "10px"};
                    margin: 2px 0;
                    color: black;
                }
                
                @media print {
                    body { 
                        margin: 0 !important; 
                        padding: 0 !important; 
                        background: white !important;
                        color: black !important;
                    }
                    .report-container {
                        width: ${containerWidth} !important;
                        margin: 0 !important;
                        padding: 3mm !important;
                    }
                    * {
                        color: black !important;
                        background: white !important;
                    }
                    th, td {
                        border: 1px solid black !important;
                        background: white !important;
                        color: black !important;
                    }
                }
            </style>
        </head>
        <body>
            <div class="report-container">
                <div class="header">
                    <h1>${settings.storeName}</h1>
                    <h2>تقرير المبيعات</h2>
                    <p>التاريخ: ${today}</p>
                </div>
                <table>
                <thead>
                    <tr>
                        <th>رقم الفاتورة</th>
                        <th>التاريخ</th>
                        <th>الوقت</th>
                        <th>الكاشير</th>
                        <th>العميل</th>
                        <th>المبلغ</th>
                        <th>طريقة الدفع</th>
                    </tr>
                </thead>
                <tbody>
                    ${sales.map(sale => `
                        <tr>
                            <td>${sale.invoiceNumber}</td>
                            <td>${sale.date}</td>
                            <td>${sale.time}</td>
                            <td>${sale.cashier}</td>
                            <td>${sale.customer || "-"}</td>
                            <td>${sale.total.toFixed(2)} ج.م</td>
                            <td>${getPaymentMethodName(sale.paymentMethod)}</td>
                        </tr>
                    `).join('')}
                </tbody>
                </table>
            </div>
            <script>
                window.onload = function() {
                    window.print();
                }
            </script>
        </body>
        </html>
    `);
    reportWindow.document.close();
}

function exportReports() {
    // إنشاء ملف Excel
    const workbook = {
        SheetNames: ['تقارير المبيعات'],
        Sheets: {
            'تقارير المبيعات': {
                '!ref': `A1:G${sales.length + 1}`,
                A1: { v: 'رقم الفاتورة', t: 's' },
                B1: { v: 'التاريخ', t: 's' },
                C1: { v: 'الوقت', t: 's' },
                D1: { v: 'الكاشير', t: 's' },
                E1: { v: 'العميل', t: 's' },
                F1: { v: 'المبلغ', t: 's' },
                G1: { v: 'طريقة الدفع', t: 's' }
            }
        }
    };
    
    // إضافة بيانات المبيعات
    sales.forEach((sale, index) => {
        const row = index + 2;
        workbook.Sheets['تقارير المبيعات'][`A${row}`] = { v: sale.invoiceNumber, t: 's' };
        workbook.Sheets['تقارير المبيعات'][`B${row}`] = { v: sale.date, t: 's' };
        workbook.Sheets['تقارير المبيعات'][`C${row}`] = { v: sale.time, t: 's' };
        workbook.Sheets['تقارير المبيعات'][`D${row}`] = { v: sale.cashier, t: 's' };
        workbook.Sheets['تقارير المبيعات'][`E${row}`] = { v: sale.customer, t: 's' };
        workbook.Sheets['تقارير المبيعات'][`F${row}`] = { v: sale.total.toFixed(2), t: 'n' };
        workbook.Sheets['تقارير المبيعات'][`G${row}`] = { v: getPaymentMethodName(sale.paymentMethod), t: 's' };
    });
    
    // تحويل إلى CSV للتوافق
    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + 
        "رقم الفاتورة,التاريخ,الوقت,الكاشير,العميل,المبلغ,طريقة الدفع\n" +
        sales.map(s => `${s.invoiceNumber},${s.date},${s.time},${s.cashier},${s.customer},${s.total.toFixed(2)},${getPaymentMethodName(s.paymentMethod)}`).join("\n");
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `sales_report_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    showNotification('تم تصدير التقارير بنجاح! 📤', 'success');
}

function importReports() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.csv,.xlsx,.xls';
    
    input.onchange = function(e) {
        const file = e.target.files[0];
        if (!file) return;
        
        const reader = new FileReader();
        reader.onload = function(e) {
            try {
                const text = e.target.result;
                const lines = text.split('\n');
                const headers = lines[0].split(',');
                
                let importedSales = [];
                
                for (let i = 1; i < lines.length; i++) {
                    if (lines[i].trim() === '') continue;
                    
                    const values = lines[i].split(',');
                    if (values.length >= 6) {
                        const sale = {
                            id: Date.now() + Math.random(),
                            invoiceNumber: values[0] || `IMP-${Date.now()}`,
                            date: values[1] || new Date().toISOString().split('T')[0],
                            time: values[2] || new Date().toLocaleTimeString('ar-EG'),
                            cashier: values[3] || 'مستورد',
                            customer: values[4] || 'عميل مستورد',
                            total: parseFloat(values[5]) || 0,
                            paymentMethod: values[6] || 'نقدي',
                            items: [],
                            subtotal: parseFloat(values[5]) || 0,
                            discount: 0,
                            taxes: 0,
                            createdAt: new Date().toISOString()
                        };
                        importedSales.push(sale);
                    }
                }
                
                if (importedSales.length > 0) {
                    if (confirm(`تم العثور على ${importedSales.length} فاتورة. هل تريد استيرادها؟`)) {
                        sales.push(...importedSales);
                        saveData();
                        loadReportsList();
                        updateDailyReports();
                        updateDashboard();
                        showNotification(`تم استيراد ${importedSales.length} فاتورة بنجاح! 📥`, 'success');
                    }
                } else {
                    showNotification('لم يتم العثور على بيانات صالحة للاستيراد! ⚠️', 'warning');
                }
            } catch (error) {
                showNotification('خطأ في قراءة الملف! تأكد من صيغة الملف ❌', 'error');
            }
        };
        reader.readAsText(file);
    };
    
    input.click();
}

function clearReports() {
    if (!confirm('هل أنت متأكد من حذف جميع التقارير؟ هذا الإجراء لا يمكن التراجع عنه!')) {
        return;
    }
    
    // مسح مبيعات المستخدم الحالي
    sales = [];
    saveData();
    
    // إذا كان المستخدم مدير، مسح جميع المبيعات من القاعدة المشتركة
    if (currentUser && currentUser.role === 'admin') {
        localStorage.removeItem('plateAllSales');
        console.log('🗑️ تم مسح جميع المبيعات من القاعدة المشتركة');
    }
    
    // تحديث العرض
    loadReportsList();
    updateDailyReports();
    updateDashboard();
    createUserSeparateTables();
    
    showNotification('تم حذف جميع التقارير! 🗑️', 'warning');
}

// مسح تقارير مستخدم محدد
function clearUserReports(userId, userName) {
    if (!currentUser || currentUser.role !== 'admin') {
        showNotification('هذه الوظيفة متاحة للمدير فقط! ❌', 'error');
        return;
    }
    
    if (!confirm(`هل أنت متأكد من حذف جميع تقارير ${userName}؟\nهذا الإجراء لا يمكن التراجع عنه!`)) {
        return;
    }
    
    try {
        // تحميل جميع المبيعات من القاعدة المشتركة
        let allSales = [];
        const savedAllSales = localStorage.getItem('plateAllSales');
        if (savedAllSales) {
            allSales = JSON.parse(savedAllSales);
        }
        
        // فلترة المبيعات لإزالة مبيعات المستخدم المحدد
        const filteredSales = allSales.filter(sale => {
            const saleUserId = sale.userId || sale.cashierUsername || 'unknown';
            return saleUserId !== userId;
        });
        
        // حفظ المبيعات المفلترة
        localStorage.setItem('plateAllSales', JSON.stringify(filteredSales));
        
        // إذا كان المستخدم المحدد هو المستخدم الحالي، مسح مبيعاته المحلية أيضاً
        if (userId === currentUser.username) {
            sales = [];
            saveData();
        }
        
        // تحديث العرض
        loadReportsList();
        updateDailyReports();
        updateDashboard();
        createUserSeparateTables();
        
        const deletedCount = allSales.length - filteredSales.length;
        showNotification(`تم حذف ${deletedCount} تقرير للمستخدم ${userName}! 🗑️`, 'warning');
        console.log(`🗑️ تم حذف ${deletedCount} تقرير للمستخدم: ${userName} (${userId})`);
        
    } catch (e) {
        console.error('خطأ في حذف تقارير المستخدم:', e);
        showNotification('حدث خطأ في حذف التقارير! ❌', 'error');
    }
}

// ===== وظائف الإعدادات =====
function saveGeneralSettings() {
    if (!checkCashierPermissions('saveSettings')) return;
    
    settings.storeName = document.getElementById('storeName').value;
    settings.storeAddress = document.getElementById('storeAddress').value;
    settings.storePhone = document.getElementById('storePhone').value;
    settings.storeEmail = document.getElementById('storeEmail').value;
    settings.taxRate = parseFloat(document.getElementById('taxRate').value);
    settings.currency = document.getElementById('currency').value;
    settings.systemLanguage = document.getElementById('systemLanguage').value;
    
    saveData();
    showNotification('تم حفظ الإعدادات بنجاح! ✅', 'success');
}

function saveReceiptSettings() {
    settings.receiptHeader = document.getElementById('receiptHeader').value;
    settings.receiptFooter = document.getElementById('receiptFooter').value;
    settings.showLogo = document.getElementById('showLogo').checked;
    settings.showQR = document.getElementById('showQR').checked;
    settings.receiptWidth = document.getElementById('receiptWidth').value;
    settings.fontSize = document.getElementById('fontSize').value;
    settings.thermalPrinter = document.getElementById('thermalPrinter')?.checked || true;
    settings.printColor = 'black'; // دائماً أسود للطباعة الحرارية
    
    saveData();
    showNotification('تم حفظ إعدادات الطباعة بنجاح! 🖨️✅', 'success');
}

function loadGeneralSettings() {
    document.getElementById('storeName').value = settings.storeName || '';
    document.getElementById('storeAddress').value = settings.storeAddress || '';
    document.getElementById('storePhone').value = settings.storePhone || '';
    document.getElementById('storeEmail').value = settings.storeEmail || '';
    document.getElementById('taxRate').value = settings.taxRate || 14;
    document.getElementById('currency').value = settings.currency || 'EGP';
    document.getElementById('systemLanguage').value = settings.systemLanguage || 'ar';
}

function loadReceiptSettings() {
    document.getElementById('receiptWidth').value = settings.receiptWidth || '80mm';
    document.getElementById('fontSize').value = settings.fontSize || '12px';
    document.getElementById('receiptHeader').value = settings.receiptHeader || '';
    document.getElementById('receiptFooter').value = settings.receiptFooter || 'شكراً لتسوقكم معنا';
    document.getElementById('showLogo').checked = settings.showLogo !== false;
    document.getElementById('showQR').checked = settings.showQR !== false;
    if (document.getElementById('thermalPrinter')) {
        document.getElementById('thermalPrinter').checked = settings.thermalPrinter !== false;
    }
}

// تبديل التبويبات في الإعدادات
function switchSettingsTab(tabName) {
    // إخفاء جميع محتويات التبويبات
    document.querySelectorAll('.tab-content').forEach(content => {
        content.style.display = 'none';
    });
    
    // إزالة الفئة النشطة من جميع التبويبات
    document.querySelectorAll('.tab').forEach(tab => {
        tab.classList.remove('active');
    });
    
    // إظهار التبويب المحدد
    const targetContent = document.getElementById(tabName + '-settings');
    if (targetContent) {
        targetContent.style.display = 'block';
    }
    
    // تفعيل التبويب المحدد
    event.target.classList.add('active');
    
    // تحديث البيانات حسب التبويب
    if (tabName === 'general') {
        loadGeneralSettings();
    } else if (tabName === 'receipt') {
        loadReceiptSettings();
    } else if (tabName === 'printers') {
        loadAvailablePrinters();
        loadPrintSettings();
    } else if (tabName === 'cameras') {
        loadCamerasList();
    } else if (tabName === 'users') {
        loadUsersList();
    }
}

// ===== وظائف إدارة المستخدمين =====
function addUser() {
    const username = document.getElementById('newUsername').value.trim();
    const password = document.getElementById('newPassword').value.trim();
    const role = document.getElementById('newUserRole').value;
    
    if (!username || !password) {
        showNotification('يرجى ملء اسم المستخدم وكلمة المرور! ⚠️', 'warning');
        return;
    }
    
    // التحقق من عدم تكرار اسم المستخدم
    if (users.find(u => u.username === username)) {
        showNotification('اسم المستخدم موجود مسبقاً! ❌', 'error');
        return;
    }
    
    const newUser = {
        username,
        password,
        role,
        name: username,
        createdAt: new Date().toISOString()
    };
    
    users.push(newUser);
    saveData();
    loadUsersList();
    clearUserForm();
    showNotification('تم إضافة المستخدم بنجاح! ✅', 'success');
}

function clearUserForm() {
    document.getElementById('newUsername').value = '';
    document.getElementById('newPassword').value = '';
    document.getElementById('newUserRole').value = 'cashier';
}

function loadUsersList() {
    const usersList = document.getElementById('users-list');
    if (!usersList) return;
    
    usersList.innerHTML = '';
    
    users.forEach(user => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${user.username}</td>
            <td>${user.role === 'admin' ? 'مدير' : 'كاشير'}</td>
            <td>
                <button class="btn btn-danger" onclick="deleteUser('${user.username}')" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        usersList.appendChild(row);
    });
}

function deleteUser(username) {
    if (username === 'admin') {
        showNotification('لا يمكن حذف المدير الرئيسي! ❌', 'error');
        return;
    }
    
    if (!confirm('هل أنت متأكد من حذف هذا المستخدم؟')) {
        return;
    }
    
    users = users.filter(u => u.username !== username);
    saveData();
    loadUsersList();
    showNotification('تم حذف المستخدم بنجاح! ✅', 'success');
}

// ===== وظائف لوحة التحكم =====
function updateDashboard() {
    const today = new Date().toISOString().split('T')[0];
    const todaySales = sales.filter(sale => sale.date === today);
    
    // إحصائيات عامة
    const totalSales = todaySales.reduce((sum, sale) => sum + sale.total, 0);
    const totalTransactions = todaySales.length;
    const totalCustomers = new Set(todaySales.map(sale => sale.customer)).size;
    const lowStockItems = products.filter(product => product.stock <= 5).length;
    
    // إحصائيات منفصلة للمدير والكاشير
    const adminSales = todaySales.filter(sale => 
        sale.cashier === 'المدير' || sale.cashier === 'admin' || 
        (sale.cashier && sale.cashier.includes('مدير'))
    );
    const cashierSales = todaySales.filter(sale => 
        sale.cashier === 'الكاشير' || sale.cashier === 'cashier' || 
        (sale.cashier && sale.cashier.includes('كاشير')) ||
        (sale.cashier && sale.cashier !== 'المدير' && sale.cashier !== 'admin' && !sale.cashier.includes('مدير'))
    );
    
    const adminTotal = adminSales.reduce((sum, sale) => sum + sale.total, 0);
    const cashierTotal = cashierSales.reduce((sum, sale) => sum + sale.total, 0);
    
    document.getElementById('todaySales').textContent = totalSales.toFixed(2) + ' ج.م';
    document.getElementById('todayTransactions').textContent = totalTransactions;
    document.getElementById('totalCustomers').textContent = totalCustomers;
    document.getElementById('lowStockItems').textContent = lowStockItems;
    
    // إضافة تفاصيل المبيعات حسب المستخدم في console للمراجعة
    console.log('📊 إحصائيات اليوم:');
    console.log(`💰 إجمالي المبيعات: ${totalSales.toFixed(2)} ج.م`);
    console.log(`👑 مبيعات المدير: ${adminTotal.toFixed(2)} ج.م (${adminSales.length} معاملة)`);
    console.log(`🛒 مبيعات الكاشير: ${cashierTotal.toFixed(2)} ج.م (${cashierSales.length} معاملة)`);
    
    // تحديث التنبيهات
    updateAlerts();
    
    // تحديث إحصائيات الباركود
    updateBarcodeStats();
}

function updateBarcodeStats() {
    const totalProducts = products.length;
    const productsWithBarcode = products.filter(p => p.barcode && p.barcode.length > 0).length;
    const barcodeUsagePercentage = totalProducts > 0 ? ((productsWithBarcode / totalProducts) * 100).toFixed(1) : 0;
    
    // إضافة إحصائيات الباركود للتنبيهات
    const alertsContainer = document.getElementById('alertsContainer');
    if (alertsContainer) {
        // إزالة التنبيه السابق إن وجد
        const existingBarcodeAlert = alertsContainer.querySelector('.barcode-stats-alert');
        if (existingBarcodeAlert) {
            existingBarcodeAlert.remove();
        }
        
        // إضافة تنبيه جديد
        const barcodeAlert = document.createElement('div');
        barcodeAlert.className = 'alert alert-info barcode-stats-alert';
        barcodeAlert.innerHTML = `
            <span>📱</span>
            <div>
                <strong>إحصائيات الباركود:</strong> ${productsWithBarcode} من ${totalProducts} منتج لديه باركود (${barcodeUsagePercentage}%)
            </div>
        `;
        alertsContainer.appendChild(barcodeAlert);
    }
}

function updateAlerts() {
    const alertsContainer = document.getElementById('alertsContainer');
    if (!alertsContainer) return;
    
    alertsContainer.innerHTML = '';
    
    // تنبيه المخزون المنخفض
    const lowStockProducts = products.filter(p => p.stock <= p.minStock);
    if (lowStockProducts.length > 0) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-warning';
        alert.innerHTML = `
            <span>⚠️</span>
            <div>
                <strong>تنبيه مخزون:</strong> هناك ${lowStockProducts.length} منتج يحتاج إعادة تموين
                <br><small>${lowStockProducts.map(p => p.name).join(', ')}</small>
            </div>
        `;
        alertsContainer.appendChild(alert);
    }
    
    // تنبيه المنتجات منتهية الصلاحية
    const today = new Date();
    const expiringSoon = products.filter(p => {
        if (!p.expiry) return false;
        const expiryDate = new Date(p.expiry);
        const daysUntilExpiry = (expiryDate - today) / (1000 * 60 * 60 * 24);
        return daysUntilExpiry <= 7 && daysUntilExpiry >= 0;
    });
    
    if (expiringSoon.length > 0) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-danger';
        alert.innerHTML = `
            <span>🚨</span>
            <div>
                <strong>تنبيه انتهاء صلاحية:</strong> هناك ${expiringSoon.length} منتج ينتهي خلال أسبوع
                <br><small>${expiringSoon.map(p => p.name).join(', ')}</small>
            </div>
        `;
        alertsContainer.appendChild(alert);
    }
    
    // اقتراحات
    const totalSales = sales.length;
    if (totalSales > 10) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-info';
        alert.innerHTML = `
            <span>💡</span>
            <div>
                <strong>اقتراح:</strong> يمكنك الآن استخدام التحليلات المتقدمة لفهم سلوك العملاء
            </div>
        `;
        alertsContainer.appendChild(alert);
    }
    
    // إذا لم توجد تنبيهات
    if (alertsContainer.children.length === 0) {
        const alert = document.createElement('div');
        alert.className = 'alert alert-success';
        alert.innerHTML = `
            <span>✅</span>
            <div>
                <strong>ممتاز!</strong> لا توجد تنبيهات في الوقت الحالي
            </div>
        `;
        alertsContainer.appendChild(alert);
    }
}

// ===== التهيئة الأولية والأحداث =====
document.addEventListener('DOMContentLoaded', function() {
    // تفعيل الحماية
    protectSourceCode();
    obfuscateRuntime();
    
    // تحميل إعدادات الطباعة
    loadPrintSettings();
    
    // التحقق من التفعيل
    checkActivation();
    
    // التحقق من وجود مستخدم مسجل الدخول
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
        } catch (e) {
            console.log('خطأ في تحليل بيانات المستخدم، سيتم حذفها');
            localStorage.removeItem('currentUser');
            currentUser = null;
        }
        
        if (checkActivation()) {
            document.getElementById('login-page').style.display = 'none';
            document.getElementById('app').style.display = 'flex';
            
            document.getElementById('user-name').textContent = currentUser.name;
            document.getElementById('user-role').textContent = currentUser.role === 'admin' ? 'مدير النظام' : 'كاشير';
            
            // تحديث أذونات المستخدم المحفوظ
            updateUserPermissions(currentUser);
            
            loadData();
            updateDashboard();
        }
    }
    
    // إضافة مستمعي الأحداث للتنقل
    document.querySelectorAll('.nav-link[data-page]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const pageName = this.getAttribute('data-page');
            switchPage(pageName);
        });
    });
    
    // مستمع حدث تسجيل الخروج
    document.getElementById('logout-btn').addEventListener('click', logout);
    
    // مستمعي أحداث لوحة المفاتيح
    document.addEventListener('keydown', function(e) {
        // Enter في صفحة تسجيل الدخول
        if (e.key === 'Enter' && document.getElementById('login-page').style.display !== 'none') {
            login();
        }
        
        // F1 للمساعدة
        if (e.key === 'F1') {
            e.preventDefault();
            showNotification('مرحباً بك في Plate POS! استخدم القائمة الجانبية للتنقل بين الصفحات 🏪', 'info');
        }
        
        // F9 لفتح الكاشير
        if (e.key === 'F9') {
            e.preventDefault();
            switchPage('cashier');
        }
        
        // F10 للمخزون
        if (e.key === 'F10') {
            e.preventDefault();
            switchPage('inventory');
        }
    });
    
    // دعم جهاز الباركود
    document.addEventListener('keypress', handleBarcodeInput);
    
    // تحديث الوقت كل دقيقة
    setInterval(function() {
        if (currentPage === 'dashboard') {
            updateDashboard();
        }
        // تحديث حالة التفعيل كل دقيقة
        updateActivationStatus();
        
        // فحص انتهاء التفعيل كل دقيقة
        if (currentUser && !checkActivation()) {
            // سيتم إجبار المستخدم على الخروج تلقائياً من checkActivation
            return;
        }
    }, 60000);
    
    // تحديث قائمة العملاء في الكاشير
    if (document.getElementById('customerSelect')) {
        loadCustomerSelect();
    }
    
    console.log('🏪 Plate POS System تم تحميله بنجاح!');
    console.log('المطور: AS3G - للتواصل: 01556773660');
});

// ===== وظائف إضافية =====
function generateDemoData() {
    // إضافة بيانات تجريبية للاختبار
    if (confirm('هل تريد إضافة بيانات تجريبية للاختبار؟')) {
        // إضافة منتجات تجريبية
        const demoProducts = [
            { name: 'iPhone 14', price: 25000, cost: 20000, stock: 3, category: 'إلكترونيات', minStock: 2 },
            { name: 'سامسونج جالاكسي', price: 18000, cost: 15000, stock: 5, category: 'إلكترونيات', minStock: 2 },
            { name: 'بيبسي 330مل', price: 8, cost: 5, stock: 100, category: 'طعام', minStock: 20 },
            { name: 'شيبسي', price: 12, cost: 8, stock: 50, category: 'طعام', minStock: 10 },
            { name: 'قميص بولو', price: 350, cost: 200, stock: 15, category: 'ملابس', minStock: 5 }
        ];
        
        demoProducts.forEach(product => {
            products.push({
                id: Date.now() + Math.random(),
                ...product,
                barcode: generateBarcode(),
                expiry: null,
                createdAt: new Date().toISOString()
            });
        });
        
        // إضافة عملاء تجريبيين
        const demoCustomers = [
            { name: 'محمد أحمد', phone: '01012345678', email: 'mohamed@email.com', type: 'ذهبي' },
            { name: 'فاطمة علي', phone: '01123456789', email: 'fatma@email.com', type: 'فضي' },
            { name: 'أحمد محمود', phone: '01234567890', email: 'ahmed@email.com', type: 'عادي' }
        ];
        
        demoCustomers.forEach(customer => {
            customers.push({
                id: Date.now() + Math.random(),
                ...customer,
                address: 'القاهرة',
                birthday: null,
                loyaltyPoints: Math.floor(Math.random() * 500),
                totalPurchases: Math.floor(Math.random() * 10000),
                lastVisit: new Date().toISOString(),
                createdAt: new Date().toISOString()
            });
        });
        
        saveData();
        loadProducts();
        loadInventory();
        loadCustomers();
        loadCustomerSelect();
        updateDashboard();
        
        showNotification('تم إضافة البيانات التجريبية بنجاح! 🎉', 'success');
    }
}

// إضافة البيانات التجريبية للقائمة (يمكن استدعاؤها من console)
window.generateDemoData = generateDemoData;

// ===== وظائف إدارة الكاميرات =====
function addCamera() {
    if (!checkCashierPermissions('addCamera')) return;
    
    const name = document.getElementById('cameraName').value.trim();
    const location = document.getElementById('cameraLocation').value.trim();
    const ip = document.getElementById('cameraIP').value.trim();
    const port = document.getElementById('cameraPort').value.trim();
    const username = document.getElementById('cameraUsername').value.trim();
    const password = document.getElementById('cameraPassword').value.trim();
    const type = document.getElementById('cameraType').value;
    
    if (!name || !location || !ip) {
        showNotification('يرجى ملء الحقول المطلوبة! ⚠️', 'error');
        return;
    }
    
    // التحقق من عدم تكرار IP
    if (cameras.find(c => c.ip === ip && c.port === port)) {
        showNotification('عنوان IP والمنفذ مستخدم مسبقاً! ❌', 'error');
        return;
    }
    
    const newCamera = {
        id: Date.now(),
        name,
        location,
        ip,
        port: port || '80',
        username: username || '',
        password: password || '',
        type,
        status: 'offline',
        recording: false,
        createdAt: new Date().toISOString()
    };
    
    cameras.push(newCamera);
    saveCameraData();
    loadCamerasList();
    clearCameraForm();
    showNotification('تم إضافة الكاميرا بنجاح! ✅', 'success');
}

function clearCameraForm() {
    document.getElementById('cameraName').value = '';
    document.getElementById('cameraLocation').value = '';
    document.getElementById('cameraIP').value = '';
    document.getElementById('cameraPort').value = '';
    document.getElementById('cameraUsername').value = '';
    document.getElementById('cameraPassword').value = '';
    document.getElementById('cameraType').value = 'ip';
}

function loadCamerasList() {
    const camerasList = document.getElementById('cameras-list');
    if (!camerasList) return;
    
    camerasList.innerHTML = '';
    
    cameras.forEach(camera => {
        const row = document.createElement('tr');
        const statusClass = camera.status === 'online' ? 'success' : 'danger';
        const recordingIcon = camera.recording ? '🔴' : '⚫';
        
        row.innerHTML = `
            <td>${camera.name}</td>
            <td>${camera.location}</td>
            <td>${camera.ip}:${camera.port}</td>
            <td>${camera.type.toUpperCase()}</td>
            <td><span class="badge badge-${statusClass}">${camera.status === 'online' ? 'متصل' : 'غير متصل'}</span></td>
            <td>${recordingIcon} ${camera.recording ? 'يسجل' : 'متوقف'}</td>
            <td>
                <button class="btn btn-primary" onclick="connectCamera(${camera.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🔗</button>
                <button class="btn btn-${camera.recording ? 'danger' : 'success'}" onclick="toggleRecording(${camera.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">${camera.recording ? '⏹️' : '▶️'}</button>
                <button class="btn btn-info" onclick="viewCamera(${camera.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">👁️</button>
                <button class="btn btn-warning" onclick="editCamera(${camera.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">✏️</button>
                <button class="btn btn-danger" onclick="deleteCamera(${camera.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        camerasList.appendChild(row);
    });
}

function connectCamera(cameraId) {
    const camera = cameras.find(c => c.id === cameraId);
    if (!camera) return;
    
    // محاكاة الاتصال بالكاميرا
    camera.status = camera.status === 'online' ? 'offline' : 'online';
    saveCameraData();
    loadCamerasList();
    
    const statusMsg = camera.status === 'online' ? 'تم الاتصال بالكاميرا' : 'تم قطع الاتصال';
    showNotification(`${statusMsg}: ${camera.name} ✅`, 'success');
}

function toggleRecording(cameraId) {
    const camera = cameras.find(c => c.id === cameraId);
    if (!camera) return;
    
    if (camera.status !== 'online') {
        showNotification('يجب الاتصال بالكاميرا أولاً! ⚠️', 'error');
        return;
    }
    
    camera.recording = !camera.recording;
    saveCameraData();
    loadCamerasList();
    
    const recordingMsg = camera.recording ? 'بدء التسجيل' : 'إيقاف التسجيل';
    showNotification(`${recordingMsg}: ${camera.name} 🎥`, 'success');
}

function viewCamera(cameraId) {
    const camera = cameras.find(c => c.id === cameraId);
    if (!camera) return;
    
    if (camera.status !== 'online') {
        showNotification('الكاميرا غير متصلة! ❌', 'error');
        return;
    }
    
    // فتح نافذة عرض الكاميرا
    const viewWindow = window.open('', '_blank', 'width=800,height=600');
    viewWindow.document.write(`
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
            <meta charset="utf-8">
            <title>عرض الكاميرا - ${camera.name}</title>
            <style>
                body { 
                    font-family: Arial, sans-serif; 
                    margin: 0; 
                    padding: 20px; 
                    background: #f0f0f0;
                    direction: rtl;
                }
                .camera-container {
                    background: white;
                    border-radius: 10px;
                    padding: 20px;
                    box-shadow: 0 4px 20px rgba(0,0,0,0.1);
                }
                .camera-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 20px;
                    padding-bottom: 15px;
                    border-bottom: 2px solid #eee;
                }
                .camera-feed {
                    width: 100%;
                    height: 400px;
                    background: #000;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-size: 18px;
                }
                .camera-controls {
                    margin-top: 20px;
                    display: flex;
                    gap: 10px;
                    justify-content: center;
                }
                .btn {
                    padding: 10px 20px;
                    border: none;
                    border-radius: 5px;
                    cursor: pointer;
                    font-size: 14px;
                }
                .btn-primary { background: #007bff; color: white; }
                .btn-danger { background: #dc3545; color: white; }
                .btn-success { background: #28a745; color: white; }
            </style>
        </head>
        <body>
            <div class="camera-container">
                <div class="camera-header">
                    <h2>📹 ${camera.name}</h2>
                    <div>
                        <strong>الموقع:</strong> ${camera.location} | 
                        <strong>IP:</strong> ${camera.ip}:${camera.port}
                    </div>
                </div>
                
                <div class="camera-feed">
                    🎥 البث المباشر من الكاميرا<br>
                    <small>محاكاة - في التطبيق الحقيقي سيظهر البث المباشر هنا</small>
                </div>
                
                <div class="camera-controls">
                    <button class="btn btn-success" onclick="alert('تم أخذ لقطة شاشة')">📸 لقطة شاشة</button>
                    <button class="btn btn-primary" onclick="alert('تم بدء التسجيل')">🔴 تسجيل</button>
                    <button class="btn btn-danger" onclick="window.close()">❌ إغلاق</button>
                </div>
            </div>
        </body>
        </html>
    `);
}

function editCamera(cameraId) {
    const camera = cameras.find(c => c.id === cameraId);
    if (!camera) return;
    
    document.getElementById('cameraName').value = camera.name;
    document.getElementById('cameraLocation').value = camera.location;
    document.getElementById('cameraIP').value = camera.ip;
    document.getElementById('cameraPort').value = camera.port;
    document.getElementById('cameraUsername').value = camera.username;
    document.getElementById('cameraPassword').value = camera.password;
    document.getElementById('cameraType').value = camera.type;
    
    // حذف الكاميرا القديمة
    deleteCamera(cameraId, false);
}

function deleteCamera(cameraId, showConfirm = true) {
    if (showConfirm && !confirm('هل أنت متأكد من حذف هذه الكاميرا؟')) {
        return;
    }
    
    // إيقاف البث إذا كان نشط
    if (activeCameraStreams[cameraId]) {
        activeCameraStreams[cameraId].getTracks().forEach(track => track.stop());
        delete activeCameraStreams[cameraId];
    }
    
    cameras = cameras.filter(c => c.id !== cameraId);
    saveCameraData();
    loadCamerasList();
    
    if (showConfirm) {
        showNotification('تم حذف الكاميرا بنجاح! ✅', 'success');
    }
}

function saveCameraData() {
    if (currentUser) {
        const userPrefix = `plate_${currentUser.username}_`;
        localStorage.setItem(userPrefix + 'cameras', JSON.stringify(cameras));
    }
}

function loadCameraData() {
    if (!currentUser) return;
    
    const userPrefix = `plate_${currentUser.username}_`;
    const savedCameras = localStorage.getItem(userPrefix + 'cameras');
    if (savedCameras) {
        cameras = JSON.parse(savedCameras);
    } else {
        cameras = [];
    }
}

// وظائف الكاميرا للكاشير (صلاحيات محدودة)
function viewCamerasCashier() {
    const onlineCameras = cameras.filter(c => c.status === 'online');
    if (onlineCameras.length === 0) {
        showNotification('لا توجد كاميرات متصلة! 📹', 'error');
        return;
    }
    
    // فتح نافذة عرض الكاميرات للكاشير
    const cameraWindow = window.open('', '_blank', 'width=1200,height=800');
    cameraWindow.document.write(`
        <!DOCTYPE html>
        <html dir="rtl">
        <head>
            <meta charset="utf-8">
            <title>مراقبة الكاميرات - الكاشير</title>
            <style>
                body { 
                    font-family: Arial, sans-serif; 
                    margin: 0; 
                    padding: 20px; 
                    background: #f0f0f0;
                    direction: rtl;
                }
                .cameras-grid {
                    display: grid;
                    grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
                    gap: 20px;
                }
                .camera-card {
                    background: white;
                    border-radius: 10px;
                    padding: 15px;
                    box-shadow: 0 4px 20px rgba(0,0,0,0.1);
                }
                .camera-header {
                    display: flex;
                    justify-content: space-between;
                    align-items: center;
                    margin-bottom: 15px;
                    padding-bottom: 10px;
                    border-bottom: 2px solid #eee;
                }
                .camera-feed {
                    width: 100%;
                    height: 200px;
                    background: #000;
                    border-radius: 8px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    color: white;
                    font-size: 14px;
                    text-align: center;
                }
                .camera-info {
                    margin-top: 10px;
                    font-size: 12px;
                    color: #666;
                }
                .status-online {
                    color: #28a745;
                    font-weight: bold;
                }
                .recording {
                    color: #dc3545;
                    animation: blink 1s infinite;
                }
                @keyframes blink {
                    0%, 50% { opacity: 1; }
                    51%, 100% { opacity: 0.3; }
                }
                .header {
                    text-align: center;
                    margin-bottom: 30px;
                    padding: 20px;
                    background: white;
                    border-radius: 10px;
                    box-shadow: 0 2px 10px rgba(0,0,0,0.1);
                }
            </style>
        </head>
        <body>
            <div class="header">
                <h1>📹 مراقبة الكاميرات</h1>
                <p>عرض الكاميرات المتاحة للكاشير - ${currentUser.name}</p>
            </div>
            
            <div class="cameras-grid">
                ${onlineCameras.map(camera => `
                    <div class="camera-card">
                        <div class="camera-header">
                            <h3>${camera.name}</h3>
                            <span class="status-online">● متصل</span>
                        </div>
                        
                        <div class="camera-feed">
                            🎥 البث المباشر<br>
                            <small>${camera.name}</small>
                        </div>
                        
                        <div class="camera-info">
                            📍 الموقع: ${camera.location}<br>
                            🌐 IP: ${camera.ip}:${camera.port}<br>
                            ${camera.recording ? '<span class="recording">🔴 يسجل الآن</span>' : '⚫ غير مسجل'}
                        </div>
                    </div>
                `).join('')}
            </div>
            
            <script>
                // تحديث الوقت كل ثانية
                setInterval(() => {
                    document.title = 'مراقبة الكاميرات - ' + new Date().toLocaleTimeString('ar-EG');
                }, 1000);
            </script>
        </body>
        </html>
    `);
}

// ===== وظائف عرض جداول منفصلة لكل مستخدم =====

// إنشاء جداول منفصلة لكل مستخدم
function createUserSeparateTables() {
    const userTablesContainer = document.getElementById('userSeparateTables');
    if (!userTablesContainer) return;
    
    // تحميل جميع المبيعات للمدير
    let allSalesData = [];
    if (currentUser && currentUser.role === 'admin') {
        try {
            const savedAllSales = localStorage.getItem('plateAllSales');
            if (savedAllSales) {
                allSalesData = JSON.parse(savedAllSales);
            }
        } catch (e) {
            console.log('خطأ في تحليل المبيعات المشتركة');
            allSalesData = [];
        }
        
        if (allSalesData.length === 0) {
            allSalesData = [...sales];
        }
    } else {
        // الكاشير يرى مبيعاته فقط
        allSalesData = [...sales];
    }
    
    // تجميع المبيعات حسب المستخدم
    const userSalesGroups = {};
    
    allSalesData.forEach(sale => {
        const userId = sale.userId || sale.cashierUsername || 'unknown';
        const userName = sale.soldBy || sale.cashier || 'مستخدم غير معروف';
        const userRole = sale.cashierRole || 'cashier';
        
        if (!userSalesGroups[userId]) {
            userSalesGroups[userId] = {
                name: userName,
                role: userRole,
                sales: []
            };
        }
        
        userSalesGroups[userId].sales.push(sale);
    });
    
    // إنشاء جدول لكل مستخدم
    const tablesHTML = Object.keys(userSalesGroups).map(userId => {
        const userGroup = userSalesGroups[userId];
        const badgeClass = userGroup.role === 'admin' ? 'badge-primary' : 'badge-success';
        const borderColor = userGroup.role === 'admin' ? 'var(--primary)' : 'var(--success)';
        
        // ترتيب المبيعات حسب التاريخ (الأحدث أولاً)
        const sortedSales = userGroup.sales.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        
        // حساب الإحصائيات
        const totalSales = sortedSales.reduce((sum, sale) => sum + sale.total, 0);
        const totalInvoices = sortedSales.length;
        const avgInvoice = totalInvoices > 0 ? totalSales / totalInvoices : 0;
        
        const salesRows = sortedSales.map(sale => `
            <tr>
                <td>${sale.invoiceNumber}</td>
                <td>${sale.date}</td>
                <td>${sale.time}</td>
                <td>${sale.customer}</td>
                <td>${sale.total.toFixed(2)} ج.م</td>
                <td>${getPaymentMethodName(sale.paymentMethod)}</td>
                <td>
                    <button class="btn btn-primary" onclick="printReceipt(${JSON.stringify(sale).replace(/"/g, '&quot;')})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🖨️</button>
                    <button class="btn btn-danger" onclick="deleteSale(${sale.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
                </td>
            </tr>
        `).join('');
        
        return `
            <div class="user-table-container" style="background: var(--light); border-radius: 12px; padding: 1.5rem; margin: 1rem 0; border-left: 4px solid ${borderColor};">
                <!-- رأس الجدول -->
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 1rem;">
                    <div>
                        <h3 style="margin: 0; color: var(--text);">
                            <span class="badge ${badgeClass}">${userGroup.name}</span>
                            <small style="color: var(--secondary); margin-right: 0.5rem;">@${userId}</small>
                        </h3>
                    </div>
                    <div style="display: flex; align-items: center; gap: 1rem;">
                        <div style="display: flex; gap: 1rem; font-size: 0.9em;">
                            <div style="text-align: center;">
                                <div style="font-weight: 600; color: var(--primary);">${totalSales.toFixed(2)} ج.م</div>
                                <div style="color: var(--secondary); font-size: 0.8em;">إجمالي المبيعات</div>
                            </div>
                            <div style="text-align: center;">
                                <div style="font-weight: 600; color: var(--info);">${totalInvoices}</div>
                                <div style="color: var(--secondary); font-size: 0.8em;">عدد الفواتير</div>
                            </div>
                            <div style="text-align: center;">
                                <div style="font-weight: 600; color: var(--warning);">${avgInvoice.toFixed(2)} ج.م</div>
                                <div style="color: var(--secondary); font-size: 0.8em;">متوسط الفاتورة</div>
                            </div>
                        </div>
                        ${currentUser && currentUser.role === 'admin' ? `
                        <button class="btn btn-danger" onclick="clearUserReports('${userId}', '${userGroup.name}')" style="padding: 0.5rem 0.75rem; font-size: 0.8em;">
                            🗑️ مسح تقارير ${userGroup.name}
                        </button>
                        ` : ''}
                    </div>
                </div>
                
                <!-- الجدول -->
                <div class="table-container" style="max-height: 400px; overflow-y: auto;">
                    <table style="width: 100%; border-collapse: collapse;">
                        <thead style="background: var(--background); position: sticky; top: 0;">
                            <tr>
                                <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid var(--border);">رقم الفاتورة</th>
                                <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid var(--border);">التاريخ</th>
                                <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid var(--border);">الوقت</th>
                                <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid var(--border);">العميل</th>
                                <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid var(--border);">المبلغ</th>
                                <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid var(--border);">طريقة الدفع</th>
                                <th style="padding: 0.75rem; text-align: right; border-bottom: 2px solid var(--border);">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${salesRows || '<tr><td colspan="7" style="text-align: center; padding: 2rem; color: var(--secondary);">لا توجد مبيعات</td></tr>'}
                        </tbody>
                    </table>
                </div>
            </div>
        `;
    }).join('');
    
    if (Object.keys(userSalesGroups).length === 0) {
        userTablesContainer.innerHTML = `
            <div style="text-align: center; padding: 3rem; color: var(--secondary);">
                <span style="font-size: 3rem;">📋</span><br>
                <h3>لا توجد مبيعات لعرضها</h3>
                <p>لم يتم العثور على أي مبيعات لأي مستخدم</p>
            </div>
        `;
    } else {
        userTablesContainer.innerHTML = `
            <div style="margin-bottom: 1.5rem;">
                <h2 style="color: var(--text); margin: 0;">📊 جداول المبيعات المنفصلة لكل مستخدم</h2>
                <p style="color: var(--secondary); margin: 0.5rem 0;">عرض مبيعات كل مستخدم في جدول منفصل</p>
            </div>
            ${tablesHTML}
        `;
    }
}

// إنشاء بيانات تجريبية لاختبار النظام
function createTestSalesData() {
    if (!currentUser || currentUser.role !== 'admin') {
        showNotification('هذه الوظيفة متاحة للمدير فقط! ❌', 'error');
        return;
    }
    
    if (!confirm('هل تريد إنشاء بيانات تجريبية لاختبار النظام؟\nسيتم إضافة مبيعات وهمية للمدير والكاشير.')) {
        return;
    }
    
    const today = new Date().toISOString().split('T')[0];
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
    
    // بيانات تجريبية للمدير
    const adminTestSales = [
        {
            id: Date.now() + 1,
            invoiceNumber: 'INV-ADMIN-001',
            date: today,
            time: '10:30:00',
            cashier: 'المدير',
            cashierUsername: 'admin',
            cashierRole: 'admin',
            userId: 'admin',
            customer: 'عميل VIP',
            items: [
                { id: 1, name: 'لابتوب Dell', price: 15000, cost: 12000, quantity: 1 },
                { id: 2, name: 'قميص قطني', price: 200, cost: 150, quantity: 2 }
            ],
            subtotal: 15400,
            discount: 400,
            taxes: 2100,
            total: 17100,
            paymentMethod: 'cash',
            createdAt: new Date().toISOString(),
            soldBy: 'المدير (مدير)'
        },
        {
            id: Date.now() + 2,
            invoiceNumber: 'INV-ADMIN-002',
            date: yesterday,
            time: '14:15:00',
            cashier: 'المدير',
            cashierUsername: 'admin',
            cashierRole: 'admin',
            userId: 'admin',
            customer: 'شركة ABC',
            items: [
                { id: 3, name: 'عصير برتقال', price: 15, cost: 10, quantity: 10 }
            ],
            subtotal: 150,
            discount: 0,
            taxes: 21,
            total: 171,
            paymentMethod: 'card',
            createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
            soldBy: 'المدير (مدير)'
        }
    ];
    
    // بيانات تجريبية للكاشير
    const cashierTestSales = [
        {
            id: Date.now() + 3,
            invoiceNumber: 'INV-CASHIER-001',
            date: today,
            time: '11:45:00',
            cashier: 'الكاشير',
            cashierUsername: 'cashier',
            cashierRole: 'cashier',
            userId: 'cashier',
            customer: 'عميل عادي',
            items: [
                { id: 2, name: 'قميص قطني', price: 200, cost: 150, quantity: 1 },
                { id: 3, name: 'عصير برتقال', price: 15, cost: 10, quantity: 3 }
            ],
            subtotal: 245,
            discount: 0,
            taxes: 34.3,
            total: 279.3,
            paymentMethod: 'cash',
            createdAt: new Date().toISOString(),
            soldBy: 'الكاشير (كاشير)'
        },
        {
            id: Date.now() + 4,
            invoiceNumber: 'INV-CASHIER-002',
            date: yesterday,
            time: '16:20:00',
            cashier: 'الكاشير',
            cashierUsername: 'cashier',
            cashierRole: 'cashier',
            userId: 'cashier',
            customer: 'عميل مميز',
            items: [
                { id: 1, name: 'لابتوب Dell', price: 15000, cost: 12000, quantity: 1 }
            ],
            subtotal: 15000,
            discount: 500,
            taxes: 2030,
            total: 16530,
            paymentMethod: 'card',
            createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
            soldBy: 'الكاشير (كاشير)'
        }
    ];
    
    // دمج البيانات التجريبية
    const allTestSales = [...adminTestSales, ...cashierTestSales];
    
    // إضافة البيانات للقاعدة المشتركة
    let allSales = [];
    try {
        const savedAllSales = localStorage.getItem('plateAllSales');
        if (savedAllSales) {
            allSales = JSON.parse(savedAllSales);
        }
    } catch (e) {
        console.log('خطأ في تحليل المبيعات المشتركة');
        allSales = [];
    }
    
    // إضافة البيانات التجريبية
    allSales.push(...allTestSales);
    localStorage.setItem('plateAllSales', JSON.stringify(allSales));
    
    // إضافة بيانات المدير للمبيعات الحالية إذا كان المستخدم الحالي هو المدير
    if (currentUser.role === 'admin') {
        sales.push(...adminTestSales);
        saveData();
    }
    
    // تحديث العرض
    loadReports();
    createUserSeparateTables();
    
    showNotification(`تم إنشاء ${allTestSales.length} عملية بيع تجريبية بنجاح! ✅`, 'success');
    console.log('📊 تم إنشاء البيانات التجريبية');
}

// ===== وظائف إدارة الموردين =====
let suppliers = [];

function addSupplier() {
    if (!checkCashierPermissions('addSupplier')) return;
    
    const name = document.getElementById('supplierName').value.trim();
    const company = document.getElementById('supplierCompany').value.trim();
    const phone = document.getElementById('supplierPhone').value.trim();
    const email = document.getElementById('supplierEmail').value.trim();
    const address = document.getElementById('supplierAddress').value.trim();
    const products = document.getElementById('supplierProducts').value.trim();
    const paymentTerms = document.getElementById('supplierPaymentTerms').value;
    const rating = document.getElementById('supplierRating').value;
    
    if (!name || !company || !phone) {
        showNotification('يرجى ملء الحقول المطلوبة! ⚠️', 'warning');
        return;
    }
    
    // التحقق من عدم تكرار رقم الهاتف
    if (suppliers.find(s => s.phone === phone)) {
        showNotification('رقم الهاتف مستخدم مسبقاً! ❌', 'error');
        return;
    }
    
    const newSupplier = {
        id: Date.now(),
        name,
        company,
        phone,
        email,
        address,
        products,
        paymentTerms,
        rating,
        createdAt: new Date().toISOString(),
        createdBy: currentUser.username
    };
    
    suppliers.push(newSupplier);
    saveSupplierData();
    loadSuppliersList();
    clearSupplierForm();
    showNotification('تم إضافة المورد بنجاح! ✅', 'success');
}

function clearSupplierForm() {
    document.getElementById('supplierName').value = '';
    document.getElementById('supplierCompany').value = '';
    document.getElementById('supplierPhone').value = '';
    document.getElementById('supplierEmail').value = '';
    document.getElementById('supplierAddress').value = '';
    document.getElementById('supplierProducts').value = '';
    document.getElementById('supplierPaymentTerms').value = 'نقدي';
    document.getElementById('supplierRating').value = 'ممتاز';
}

function loadSuppliersList() {
    const suppliersList = document.getElementById('suppliers-list');
    if (!suppliersList) return;
    
    suppliersList.innerHTML = '';
    
    suppliers.forEach(supplier => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${supplier.name}</td>
            <td>${supplier.company}</td>
            <td>${supplier.phone}</td>
            <td>${supplier.products}</td>
            <td>${supplier.paymentTerms}</td>
            <td>${supplier.rating}</td>
            <td>
                <button class="btn btn-warning" onclick="editSupplier(${supplier.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">✏️</button>
                <button class="btn btn-danger" onclick="deleteSupplier(${supplier.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        suppliersList.appendChild(row);
    });
}

function deleteSupplier(supplierId) {
    if (!checkCashierPermissions('deleteSupplier')) return;
    
    if (confirm('هل أنت متأكد من حذف هذا المورد؟')) {
        suppliers = suppliers.filter(s => s.id !== supplierId);
        saveSupplierData();
        loadSuppliersList();
        showNotification('تم حذف المورد بنجاح! ✅', 'success');
    }
}

function saveSupplierData() {
    const userPrefix = currentUser ? currentUser.username + '_' : '';
    localStorage.setItem(userPrefix + 'suppliers', JSON.stringify(suppliers));
}

function loadSupplierData() {
    const userPrefix = currentUser ? currentUser.username + '_' : '';
    const savedSuppliers = localStorage.getItem(userPrefix + 'suppliers');
    if (savedSuppliers) {
        suppliers = JSON.parse(savedSuppliers);
    } else {
        // بيانات تجريبية للموردين
        suppliers = [
            {
                id: 1,
                name: 'أحمد محمد',
                company: 'شركة الإلكترونيات المتقدمة',
                phone: '01234567890',
                email: 'ahmed@electronics.com',
                address: 'القاهرة، مصر الجديدة',
                products: 'أجهزة كمبيوتر ولابتوب',
                paymentTerms: 'آجل 30 يوم',
                rating: 'ممتاز',
                createdAt: new Date().toISOString(),
                createdBy: currentUser?.username || 'admin'
            },
            {
                id: 2,
                name: 'فاطمة علي',
                company: 'مؤسسة الأثاث الحديث',
                phone: '01098765432',
                email: 'fatma@furniture.com',
                address: 'الجيزة، المهندسين',
                products: 'أثاث مكتبي ومنزلي',
                paymentTerms: 'نقدي',
                rating: 'جيد جداً',
                createdAt: new Date().toISOString(),
                createdBy: currentUser?.username || 'admin'
            }
        ];
    }
}

// ===== وظائف إدارة المصاريف اليومية =====
let expenses = [];

function addExpense() {
    if (!checkCashierPermissions('addExpense')) return;
    
    const type = document.getElementById('expenseType').value;
    const description = document.getElementById('expenseDescription').value.trim();
    const amount = parseFloat(document.getElementById('expenseAmount').value);
    const date = document.getElementById('expenseDate').value;
    const paymentMethod = document.getElementById('expensePaymentMethod').value;
    const receiptNumber = document.getElementById('expenseReceiptNumber').value.trim();
    
    if (!type || !description || !amount || amount <= 0 || !date) {
        showNotification('يرجى ملء جميع الحقول المطلوبة! ⚠️', 'warning');
        return;
    }
    
    const newExpense = {
        id: Date.now(),
        type,
        description,
        amount,
        date,
        paymentMethod,
        receiptNumber,
        createdAt: new Date().toISOString(),
        createdBy: currentUser.username
    };
    
    expenses.push(newExpense);
    saveExpenseData();
    loadExpensesList();
    updateExpenseStats();
    clearExpenseForm();
    showNotification('تم إضافة المصروف بنجاح! ✅', 'success');
}

function clearExpenseForm() {
    document.getElementById('expenseType').value = 'إيجار';
    document.getElementById('expenseDescription').value = '';
    document.getElementById('expenseAmount').value = '';
    document.getElementById('expenseDate').value = new Date().toISOString().split('T')[0];
    document.getElementById('expensePaymentMethod').value = 'نقدي';
    document.getElementById('expenseReceiptNumber').value = '';
}

function loadExpensesList() {
    const expensesList = document.getElementById('expenses-list');
    if (!expensesList) return;
    
    expensesList.innerHTML = '';
    
    // ترتيب المصاريف حسب التاريخ (الأحدث أولاً)
    const sortedExpenses = [...expenses].sort((a, b) => new Date(b.date) - new Date(a.date));
    
    sortedExpenses.forEach(expense => {
        const row = document.createElement('tr');
        const formattedDate = new Date(expense.date).toLocaleDateString('ar-EG');
        
        row.innerHTML = `
            <td>${formattedDate}</td>
            <td>${expense.type}</td>
            <td>${expense.description}</td>
            <td style="color: #dc3545; font-weight: bold;">${expense.amount.toFixed(2)} جنيه</td>
            <td>${expense.paymentMethod}</td>
            <td>${expense.receiptNumber || '-'}</td>
            <td>
                <button class="btn btn-warning" onclick="editExpense(${expense.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">✏️</button>
                <button class="btn btn-danger" onclick="deleteExpense(${expense.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        expensesList.appendChild(row);
    });
}

function updateExpenseStats() {
    const today = new Date().toISOString().split('T')[0];
    const currentMonth = new Date().getMonth();
    const currentYear = new Date().getFullYear();
    
    // حساب مصاريف اليوم
    const todayExpenses = expenses
        .filter(e => e.date === today)
        .reduce((sum, e) => sum + e.amount, 0);
    
    // حساب مصاريف الشهر
    const monthExpenses = expenses
        .filter(e => {
            const expenseDate = new Date(e.date);
            return expenseDate.getMonth() === currentMonth && expenseDate.getFullYear() === currentYear;
        })
        .reduce((sum, e) => sum + e.amount, 0);
    
    // حساب مصاريف السنة
    const yearExpenses = expenses
        .filter(e => new Date(e.date).getFullYear() === currentYear)
        .reduce((sum, e) => sum + e.amount, 0);
    
    // تحديث العرض
    const todayElement = document.getElementById('todayExpenses');
    const monthElement = document.getElementById('monthExpenses');
    const yearElement = document.getElementById('yearExpenses');
    
    if (todayElement) todayElement.textContent = `${todayExpenses.toFixed(2)} جنيه`;
    if (monthElement) monthElement.textContent = `${monthExpenses.toFixed(2)} جنيه`;
    if (yearElement) yearElement.textContent = `${yearExpenses.toFixed(2)} جنيه`;
}

function filterExpenses() {
    const filterDate = document.getElementById('expenseFilterDate').value;
    const filterType = document.getElementById('expenseFilterType').value;
    
    let filteredExpenses = [...expenses];
    
    if (filterDate) {
        filteredExpenses = filteredExpenses.filter(e => e.date === filterDate);
    }
    
    if (filterType) {
        filteredExpenses = filteredExpenses.filter(e => e.type === filterType);
    }
    
    // عرض النتائج المفلترة
    const expensesList = document.getElementById('expenses-list');
    if (!expensesList) return;
    
    expensesList.innerHTML = '';
    
    filteredExpenses.sort((a, b) => new Date(b.date) - new Date(a.date)).forEach(expense => {
        const row = document.createElement('tr');
        const formattedDate = new Date(expense.date).toLocaleDateString('ar-EG');
        
        row.innerHTML = `
            <td>${formattedDate}</td>
            <td>${expense.type}</td>
            <td>${expense.description}</td>
            <td style="color: #dc3545; font-weight: bold;">${expense.amount.toFixed(2)} جنيه</td>
            <td>${expense.paymentMethod}</td>
            <td>${expense.receiptNumber || '-'}</td>
            <td>
                <button class="btn btn-warning" onclick="editExpense(${expense.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">✏️</button>
                <button class="btn btn-danger" onclick="deleteExpense(${expense.id})" style="padding: 0.25rem 0.5rem; margin: 0.1rem;">🗑️</button>
            </td>
        `;
        expensesList.appendChild(row);
    });
}

function deleteExpense(expenseId) {
    if (!checkCashierPermissions('deleteExpense')) return;
    
    if (confirm('هل أنت متأكد من حذف هذا المصروف؟')) {
        expenses = expenses.filter(e => e.id !== expenseId);
        saveExpenseData();
        loadExpensesList();
        updateExpenseStats();
        showNotification('تم حذف المصروف بنجاح! ✅', 'success');
    }
}

function saveExpenseData() {
    const userPrefix = currentUser ? currentUser.username + '_' : '';
    localStorage.setItem(userPrefix + 'expenses', JSON.stringify(expenses));
}

function loadExpenseData() {
    const userPrefix = currentUser ? currentUser.username + '_' : '';
    const savedExpenses = localStorage.getItem(userPrefix + 'expenses');
    if (savedExpenses) {
        expenses = JSON.parse(savedExpenses);
    }
}

// إضافة الوظائف للنافذة
if (typeof window !== 'undefined') {
    window.createTestSalesData = createTestSalesData;
    window.createUserSeparateTables = createUserSeparateTables;
    window.clearUserReports = clearUserReports;
    window.addSupplier = addSupplier;
    window.deleteSupplier = deleteSupplier;
    window.addExpense = addExpense;
    window.deleteExpense = deleteExpense;
    window.filterExpenses = filterExpenses;
}
document.addEventListener('keydown', function(e) {
    // منع استخدام زرار Shift
    if (e.key === "Shift") {
        e.preventDefault();
        e.stopPropagation();
        return false;
    }

    // منع F12 + Ctrl+Shift+I + Ctrl+Shift+J + Ctrl+U
    if (
        e.key === "F12" ||
        (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === "I") ||
        (e.ctrlKey && e.shiftKey && e.key.toUpperCase() === "J") ||
        (e.ctrlKey && e.key.toUpperCase() === "U")
    ) {
        e.preventDefault();
        e.stopPropagation();
        return false;
    }
});

