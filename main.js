// ===============================================
// 🏪 Plate POS - Main Application Core
// ===============================================
// المطور: AS3G
// الهاتف: 01556773660
// الإصدار: 2.0 المتقدم
// ===============================================

// ===== المتغيرات العامة =====
let currentUser = null;
let currentPage = 'dashboard';
let isActivated = false;
let activationExpiry = null;

// بيانات التطبيق
let products = [];
let customers = [];
let sales = [];
let cart = [];
let users = [
    { id: 1, username: 'admin', password: 'admin123', name: 'المدير العام', role: 'admin' },
    { id: 2, username: 'cashier', password: 'cash123', name: 'الكاشير', role: 'cashier' }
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
    receiptWidth: '80mm',
    fontSize: '12px',
    scalePrefix: '20',
    scaleBarcodeLength: 13,
    printColor: 'black',
    thermalPrinter: true
};

// متغيرات الكاميرات
let cameras = [];
let activeCameraStreams = {};

// متغيرات الباركود
const { app, BrowserWindow, Menu } = require('electron');

// حذف قائمة التطبيق (تمنع بعض طرق الوصول للـ DevTools)
Menu.setApplicationMenu(null);

// قبل إنشاء النوافذ: تعطل أي فتح DevTools عن طريق webPreferences
function createWindow() {
  const mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      devTools: false // مهم — يمنع واجهة DevTools بالأساس
    }
  });

  // منع أي محاولة لفتح DevTools أو الاختصارات على مستوى النظام
  app.on('browser-window-created', (event, win) => {
    // منع اختصارات لوحة المفاتيح على مستوى main
    win.webContents.on('before-input-event', (event, input) => {
      const key = input.key ? input.key.toLowerCase() : '';
      if (
        key === 'f12' ||
        (input.control && input.shift && (key === 'i' || key === 'j')) ||
        (input.control && key === 'u') ||
        key === 'shift'
      ) {
        event.preventDefault();
      }
    });

    // لو اتفتحت DevTools لأي سبب، اقفله فورًا
    win.webContents.on('devtools-opened', () => {
      try {
        win.webContents.closeDevTools();
        // اختياري: تسجل الحدث أو تطلع تحذير أو تطفي التطبيق
        console.warn('Attempt to open devtools blocked.');
      } catch (err) {}
    });

    // منع القوائم السياقية من main (الإجراء الثاني)
    win.webContents.on('context-menu', (e) => {
      e.preventDefault();
    });
  });

  return mainWindow;
}

let barcodeBuffer = '';
let barcodeTimeout = null;

// متغير طريقة الدفع
let selectedPaymentMethod = 'cash';

// ===== وظائف النظام الأساسية =====

/**
 * تهيئة التطبيق
 */
function initializeApp() {
    console.log('🏪 بدء تحميل AS3G POS System...');
    
    // تفعيل الحماية
    protectSourceCode();
    obfuscateRuntime();
    
    // التحقق من التفعيل
    checkActivation();
    
    // التحقق من وجود مستخدم مسجل الدخول
    loadSavedUser();
    
    // إضافة مستمعي الأحداث
    setupEventListeners();
    
    // تحديث الوقت والإحصائيات
    setupPeriodicUpdates();
    
    // تحميل البيانات
    if (currentUser) {
        loadData();
        updateDashboard();
    }
    
    console.log('🏪 AS3G POS System تم تحميله بنجاح!');
    console.log('المطور: AS3G - للتواصل: 01556773660');
}

/**
 * تحميل المستخدم المحفوظ
 */
function loadSavedUser() {
    const savedUser = localStorage.getItem('currentUser');
    if (savedUser) {
        try {
            currentUser = JSON.parse(savedUser);
            
            if (checkActivation()) {
                showMainApp();
                loadData();
                updateDashboard();
            }
        } catch (e) {
            console.log('خطأ في تحليل بيانات المستخدم، سيتم حذفها');
            localStorage.removeItem('currentUser');
            currentUser = null;
        }
    }
}

/**
 * عرض التطبيق الرئيسي
 */
function showMainApp() {
    document.getElementById('login-page').style.display = 'none';
    document.getElementById('app').style.display = 'flex';
    
    document.getElementById('user-name').textContent = currentUser.name;
    document.getElementById('user-role').textContent = currentUser.role === 'admin' ? 'مدير النظام' : 'كاشير';
    
    // إخفاء الصفحات المخصصة للمدير إذا كان المستخدم كاشير
    if (currentUser.role !== 'admin') {
        document.querySelectorAll('.admin-only').forEach(el => {
            el.style.display = 'none';
        });
    }
}

/**
 * إعداد مستمعي الأحداث
 */
function setupEventListeners() {
    // التنقل بين الصفحات
    document.querySelectorAll('.nav-link[data-page]').forEach(link => {
        link.addEventListener('click', function(e) {
            e.preventDefault();
            const pageName = this.getAttribute('data-page');
            switchPage(pageName);
        });
    });
    
    // تسجيل الخروج
    document.getElementById('logout-btn').addEventListener('click', logout);
    
    // اختصارات لوحة المفاتيح
    document.addEventListener('keydown', handleKeyboardShortcuts);
    
    // دعم جهاز الباركود
    document.addEventListener('keypress', handleBarcodeInput);
}

/**
 * معالجة اختصارات لوحة المفاتيح
 */
function handleKeyboardShortcuts(e) {
    // Enter في صفحة تسجيل الدخول
    if (e.key === 'Enter' && document.getElementById('login-page').style.display !== 'none') {
        login();
    }
    
    // F1 للمساعدة
    if (e.key === 'F1') {
        e.preventDefault();
        showNotification('مرحباً بك في AS3G POS! استخدم القائمة الجانبية للتنقل بين الصفحات 🏪', 'info');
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
}

/**
 * إعداد التحديثات الدورية
 */
function setupPeriodicUpdates() {
    setInterval(function() {
        if (currentPage === 'dashboard') {
            updateDashboard();
        }
        
        // تحديث حالة التفعيل كل دقيقة
        updateActivationStatus();
        
        // فحص انتهاء التفعيل كل دقيقة
        if (currentUser && !checkActivation()) {
            return;
        }
    }, 60000);
}

/**
 * التنقل بين الصفحات
 */
function switchPage(pageName) {
    // إخفاء جميع الصفحات
    document.querySelectorAll('.page').forEach(page => {
        page.classList.remove('active');
    });
    
    // إزالة الفئة النشطة من جميع روابط التنقل
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    
    // عرض الصفحة المطلوبة
    const targetPage = document.getElementById(pageName + '-page');
    if (targetPage) {
        targetPage.classList.add('active');
        currentPage = pageName;
        
        // تحديث عنوان الصفحة
        updatePageTitle(pageName);
        
        // تفعيل رابط التنقل
        const activeLink = document.querySelector(`[data-page="${pageName}"]`);
        if (activeLink) {
            activeLink.classList.add('active');
        }
        
        // تحميل بيانات الصفحة حسب الحاجة
        loadPageData(pageName);
    }
}

/**
 * تحديث عنوان الصفحة
 */
function updatePageTitle(pageName) {
    const titles = {
        'dashboard': '📊 لوحة التحكم',
        'cashier': '🛒 الكاشير',
        'inventory': '📦 المخزون',
        'customers': '👥 العملاء',
        'reports': '📈 التقارير',
        'analytics': '📊 التحليلات',
        'settings': '⚙️ الإعدادات'
    };
    
    const pageTitle = document.getElementById('page-title');
    if (pageTitle && titles[pageName]) {
        pageTitle.textContent = titles[pageName];
    }
}

/**
 * تحميل بيانات الصفحة
 */
function loadPageData(pageName) {
    switch(pageName) {
        case 'dashboard':
            updateDashboard();
            break;
        case 'cashier':
            loadProducts();
            updateCartDisplay();
            loadCustomerSelect();
            break;
        case 'inventory':
            loadInventory();
            break;
        case 'customers':
            loadCustomers();
            break;
        case 'reports':
            loadReports();
            break;
        case 'analytics':
            loadAnalytics();
            break;
        case 'settings':
            loadGeneralSettings();
            loadReceiptSettings();
            break;
    }
}

/**
 * عرض الإشعارات
 */
function showNotification(message, type = 'info', duration = 3000) {
    // إنشاء عنصر الإشعار
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <span class="notification-icon">${getNotificationIcon(type)}</span>
            <span class="notification-message">${message}</span>
        </div>
    `;
    
    // إضافة الإشعار للصفحة
    document.body.appendChild(notification);
    
    // إظهار الإشعار
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    // إخفاء الإشعار
    setTimeout(() => {
        notification.classList.remove('show');
        setTimeout(() => {
            if (notification.parentNode) {
                notification.parentNode.removeChild(notification);
            }
        }, 300);
    }, duration);
}

/**
 * الحصول على أيقونة الإشعار
 */
function getNotificationIcon(type) {
    const icons = {
        'success': '✅',
        'error': '❌',
        'warning': '⚠️',
        'info': 'ℹ️'
    };
    return icons[type] || 'ℹ️';
}

/**
 * تبديل المظهر
 */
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

/**
 * حفظ البيانات
 */
function saveData() {
    if (currentUser) {
        const userPrefix = `plate_${currentUser.username}_`;
        
        try {
            localStorage.setItem(userPrefix + 'products', JSON.stringify(products));
            localStorage.setItem(userPrefix + 'customers', JSON.stringify(customers));
            localStorage.setItem(userPrefix + 'sales', JSON.stringify(sales));
            localStorage.setItem(userPrefix + 'settings', JSON.stringify(settings));
            localStorage.setItem('plateUsers', JSON.stringify(users));
        } catch (e) {
            console.error('خطأ في حفظ البيانات:', e);
            showNotification('خطأ في حفظ البيانات! ❌', 'error');
        }
    }
}

/**
 * تحميل البيانات
 */
function loadData() {
    if (!currentUser) return;
    
    const userPrefix = `plate_${currentUser.username}_`;
    
    // تحميل المنتجات
    const savedProducts = localStorage.getItem(userPrefix + 'products');
    if (savedProducts) {
        try {
            products = JSON.parse(savedProducts);
        } catch (e) {
            console.log('خطأ في تحليل بيانات المنتجات، سيتم استخدام البيانات الافتراضية');
            products = getDefaultProducts();
        }
    } else {
        products = getDefaultProducts();
    }
    
    // تحميل العملاء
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
    
    // تحميل المبيعات
    const savedSales = localStorage.getItem(userPrefix + 'sales');
    if (savedSales) {
        try {
            sales = JSON.parse(savedSales);
        } catch (e) {
            console.log('خطأ في تحليل بيانات المبيعات، سيتم استخدام قائمة فارغة');
            sales = [];
        }
    } else {
        sales = [];
    }
    
    // تحميل الإعدادات
    const savedSettings = localStorage.getItem(userPrefix + 'settings');
    if (savedSettings) {
        try {
            settings = {...settings, ...JSON.parse(savedSettings)};
        } catch (e) {
            console.log('خطأ في تحليل الإعدادات، سيتم استخدام الإعدادات الافتراضية');
        }
    }
    
    // تحميل المستخدمين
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
    
    // تحميل المظهر المحفوظ
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.setAttribute('data-theme', 'dark');
        document.querySelector('.theme-toggle').textContent = '☀️';
    }
}

/**
 * الحصول على المنتجات الافتراضية
 */
function getDefaultProducts() {
    return [
        {
            id: 1,
            name: 'لابتوب Dell',
            price: 15000,
            cost: 12000,
            stock: 5,
            category: 'إلكترونيات',
            barcode: 'PLT001',
            minStock: 2,
            expiry: null,
            isByWeight: false,
            unit: 'قطعة'
        },
        {
            id: 2,
            name: 'هاتف Samsung',
            price: 8000,
            cost: 6500,
            stock: 10,
            category: 'إلكترونيات',
            barcode: 'PLT002',
            minStock: 3,
            expiry: null,
            isByWeight: false,
            unit: 'قطعة'
        },
        {
            id: 3,
            name: 'تفاح أحمر',
            price: 25,
            cost: 18,
            stock: 999999,
            category: 'طعام',
            barcode: 'PLT003',
            scaleCode: '12345',
            minStock: 0,
            expiry: '2024-12-31',
            isByWeight: true,
            unit: 'كج'
        }
    ];
}

/**
 * معالجة الأخطاء العامة
 */
function handleError(error, context = '') {
    console.error(`خطأ في ${context}:`, error);
    showNotification(`حدث خطأ: ${error.message} ❌`, 'error');
}

/**
 * تنظيف الذاكرة
 */
function cleanup() {
    // تنظيف المؤقتات
    if (barcodeTimeout) {
        clearTimeout(barcodeTimeout);
    }
    
    // إغلاق الكاميرات النشطة
    Object.values(activeCameraStreams).forEach(stream => {
        if (stream && stream.getTracks) {
            stream.getTracks().forEach(track => track.stop());
        }
    });
    
    // حفظ البيانات قبل الإغلاق
    saveData();
}

/**
 * تصدير الوظائف للاستخدام العام
 */
window.PlateApp = {
    init: initializeApp,
    switchPage: switchPage,
    showNotification: showNotification,
    toggleTheme: toggleTheme,
    saveData: saveData,
    loadData: loadData,
    cleanup: cleanup,
    handleError: handleError
};

// تشغيل التطبيق عند تحميل الصفحة
document.addEventListener('DOMContentLoaded', initializeApp);

// تنظيف عند إغلاق الصفحة
window.addEventListener('beforeunload', cleanup);

// ===== تصدير المتغيرات للوصول العام =====
window.currentUser = () => currentUser;
window.currentPage = () => currentPage;
window.settings = () => settings;
window.products = () => products;
window.customers = () => customers;
window.sales = () => sales;
window.cart = () => cart;

console.log('📱 Main.js تم تحميله بنجاح - Plate POS Core System');
