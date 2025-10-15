// ===============================================
// 🔒 Plate POS - Electron Main Process (Secure Mode)
// ===============================================

const { app, BrowserWindow, ipcMain, dialog, shell, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

let mainWindow = null;
let printWindow = null;

// تعطيل قائمة التطبيق (يمنع بعض طرق الوصول للـ DevTools)
try {
  Menu.setApplicationMenu(null);
} catch (e) {
  console.warn('تعذر تعطيل قائمة التطبيق:', e);
}

// إنشاء النافذة الرئيسية
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1200,
    minHeight: 700,
    icon: path.join(__dirname, 'assets', 'icon.png'),
    titleBarStyle: 'default',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      enableRemoteModule: false,
      devTools: false // يمنع فتح DevTools من الواجهة إن أمكن
    }
  });

  // تحميل الملف الرئيسي
  mainWindow.loadFile('index.html');

  // إظهار النافذة عند الانتهاء من التحميل
  mainWindow.once('ready-to-show', () => {
    mainWindow.show();
  });

  // إغلاق التطبيق عند إغلاق النافذة الرئيسية
  mainWindow.on('closed', () => {
    mainWindow = null;
  });

  // حماية إضافية: منع الكليك يمين و اغلاق DevTools لو اتفتح
  mainWindow.webContents.on('context-menu', (e) => {
    e.preventDefault();
  });

  mainWindow.webContents.on('devtools-opened', () => {
    try {
      mainWindow.webContents.closeDevTools();
      console.warn('محاولة فتح DevTools تم حظرها.');
    } catch (err) {
      console.warn('خطأ أثناء إغلاق DevTools:', err);
    }
  });
}

// ===============================================
// ========== IPC Handlers (طباعة، ملفات، نظام) ==========
// ===============================================

// طباعة الفاتورة (نافذة مخفية)
ipcMain.handle('print-receipt', async (event, receiptHtml) => {
  try {
    printWindow = new BrowserWindow({
      width: 400,
      height: 700,
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    await printWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(receiptHtml)}`);

    await new Promise(resolve => {
      printWindow.webContents.once('did-finish-load', resolve);
    });

    const options = {
      silent: true,
      printBackground: true,
      color: false,
      margin: { marginType: 'custom', top: 0, bottom: 0, left: 0, right: 0 },
      landscape: false,
      pagesPerSheet: 1,
      collate: false,
      copies: 1,
      header: '',
      footer: ''
    };

    await printWindow.webContents.print(options);

    printWindow.close();
    printWindow = null;

    return { success: true, message: 'تم إرسال الفاتورة للطباعة بنجاح' };
  } catch (error) {
    console.error('خطأ في الطباعة:', error);
    if (printWindow) {
      printWindow.close();
      printWindow = null;
    }
    return { success: false, error: error.message };
  }
});

// فتح نافذة طباعة مرئية
ipcMain.handle('open-print-window', async (event, receiptHtml) => {
  try {
    const pw = new BrowserWindow({
      width: 400,
      height: 700,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      },
      title: 'طباعة الفاتورة - Plate POS'
    });

    await pw.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(receiptHtml)}`);
    return { success: true };
  } catch (error) {
    console.error('خطأ في فتح نافذة الطباعة:', error);
    return { success: false, error: error.message };
  }
});

// الحصول على قائمة الطابعات
ipcMain.handle('get-printers', async () => {
  try {
    if (!mainWindow) throw new Error('Main window not initialized');
    const printers = await mainWindow.webContents.getPrinters();
    return { success: true, printers };
  } catch (error) {
    console.error('خطأ في الحصول على الطابعات:', error);
    return { success: false, error: error.message };
  }
});

// طباعة إلى طابعة محددة
ipcMain.handle('print-to-printer', async (event, content, printerName) => {
  try {
    const pw = new BrowserWindow({
      show: false,
      webPreferences: {
        nodeIntegration: false,
        contextIsolation: true
      }
    });

    await pw.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(content)}`);

    const options = {
      silent: true,
      deviceName: printerName,
      printBackground: true,
      color: false
    };

    await pw.webContents.print(options);
    pw.close();

    return { success: true, message: `تم إرسال الطباعة إلى ${printerName}` };
  } catch (error) {
    console.error('خطأ في الطباعة إلى طابعة محددة:', error);
    return { success: false, error: error.message };
  }
});

// معلومات النظام
ipcMain.handle('get-system-info', () => {
  return {
    platform: process.platform,
    arch: process.arch,
    nodeVersion: process.version,
    electronVersion: process.versions.electron,
    chromeVersion: process.versions.chrome
  };
});

// إشعار
ipcMain.handle('show-notification', (event, title, body) => {
  const { Notification } = require('electron');
  if (Notification.isSupported()) {
    new Notification({ title, body }).show();
    return { success: true };
  }
  return { success: false, error: 'الإشعارات غير مدعومة' };
});

// حفظ ملف
ipcMain.handle('save-file', async (event, data) => {
  try {
    const result = await dialog.showSaveDialog(mainWindow, {
      title: 'حفظ الملف',
      defaultPath: 'plate-pos-data.json',
      filters: [
        { name: 'JSON Files', extensions: ['json'] },
        { name: 'All Files', extensions: ['*'] }
      ]
    });

    if (!result.canceled && result.filePath) {
      fs.writeFileSync(result.filePath, JSON.stringify(data, null, 2));
      return { success: true, filePath: result.filePath };
    }

    return { success: false, error: 'تم إلغاء العملية' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// اختيار ملف وقراءة
ipcMain.handle('select-file', async () => {
  try {
    const result = await dialog.showOpenDialog(mainWindow, {
      title: 'اختيار ملف',
      filters: [
        { name: 'JSON Files', extensions: ['json'] },
        { name: 'All Files', extensions: ['*'] }
      ],
      properties: ['openFile']
    });

    if (!result.canceled && result.filePaths.length > 0) {
      const data = fs.readFileSync(result.filePaths[0], 'utf8');
      return { success: true, data: JSON.parse(data) };
    }

    return { success: false, error: 'تم إلغاء العملية' };
  } catch (error) {
    return { success: false, error: error.message };
  }
});

// نوافذ التحكم (minimize/maximize/close)
ipcMain.handle('minimize', () => {
  if (mainWindow) mainWindow.minimize();
});
ipcMain.handle('maximize', () => {
  if (mainWindow) {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  }
});
ipcMain.handle('close', () => {
  if (mainWindow) mainWindow.close();
});

// ===============================================
// حماية على مستوى web-contents (عام) — منع اختصارات وفتح DevTools
// ===============================================
app.on('web-contents-created', (event, contents) => {
  // منع فتح روابط جديدة داخل التطبيق وفتحها بالخارج
  contents.on('new-window', (navigationEvent, navigationURL) => {
    navigationEvent.preventDefault();
    shell.openExternal(navigationURL);
  });

  // منع كليك يمين → Inspect
  contents.on('context-menu', (e) => {
    e.preventDefault();
  });

  // منع اختصارات المفاتيح من مستوى webContents
  contents.on('before-input-event', (event, input) => {
    try {
      const key = input.key ? input.key.toLowerCase() : '';

      // منع Shift وحده
      if (key === 'shift') {
        event.preventDefault();
        return;
      }

      // منع F12
      if (key === 'f12') {
        event.preventDefault();
        return;
      }

      // منع Ctrl+Shift+I / Ctrl+Shift+J
      if (input.control && input.shift && (key === 'i' || key === 'j')) {
        event.preventDefault();
        return;
      }

      // منع Ctrl+U
      if (input.control && key === 'u') {
        event.preventDefault();
        return;
      }
    } catch (err) {
      // تجنب تحطيم التطبيق لو في خطأ
    }
  });

  // لو اتفتحت DevTools لأي سبب — اقفلها فوراً
  contents.on('devtools-opened', () => {
    try {
      contents.closeDevTools();
      console.warn('تم إغلاق DevTools (detected and closed).');
    } catch (err) {}
  });
});

// ===============================================
// إعداد التطبيق وتشغيل النافذة
// ===============================================
app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

// إغلاق التطبيق عند غلق جميع النوافذ (باستثناء macOS)
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

// منع فتح روابط خارجية إضافي للسلامة (fallback)
app.on('web-contents-created', (event, contents) => {
  contents.on('new-window', (navigationEvent, navigationURL) => {
    navigationEvent.preventDefault();
    shell.openExternal(navigationURL);
  });
});

console.log('🚀 Plate POS Electron Main Process Started - Secure Mode');
