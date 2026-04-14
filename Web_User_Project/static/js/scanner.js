/**
 * Сканер QR кодов Честный ЗНАК
 */

let scannedCodes = [];

document.addEventListener('DOMContentLoaded', function() {
    const qrInput = document.getElementById('qr-input');
    const btnAddQR = document.getElementById('btn-add-qr');
    const btnSaveScan = document.getElementById('btn-save-scan');
    const btnClearList = document.getElementById('btn-clear-list');
    const btnExportTXT = document.getElementById('btn-export-txt');
    const scanCount = document.getElementById('scan-count');
    const scannedCodesList = document.getElementById('scanned-codes-list');
    const autoFocusCheckbox = document.getElementById('auto-focus');

    // Автоматическое добавление при сканировании (Enter после сканирования)
    qrInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const code = qrInput.value.trim();
            if (code) {
                addQRCode(code);
                qrInput.value = '';
                
                // Автофокус
                if (autoFocusCheckbox.checked) {
                    setTimeout(() => qrInput.focus(), 100);
                }
            }
        }
    });

    // Кнопка добавить вручную
    btnAddQR.addEventListener('click', function() {
        const code = qrInput.value.trim();
        if (code) {
            addQRCode(code);
            qrInput.value = '';
            qrInput.focus();
        } else {
            showToast('Введите QR код', 'warning');
        }
    });

    // Кнопка сохранить в файл
    btnSaveScan.addEventListener('click', async function() {
        if (scannedCodes.length === 0) {
            showToast('Список QR кодов пуст', 'warning');
            return;
        }

        const filename = document.getElementById('scan-filename').value || null;
        
        try {
            const response = await fetch('/api/qr/scan', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({
                    qr_codes: scannedCodes,
                    filename: filename
                })
            });

            const result = await response.json();
            
            if (result.success) {
                // Показ модального окна
                document.getElementById('saved-count').textContent = result.count;
                document.getElementById('saved-filename').textContent = result.filepath;
                const saveModal = new bootstrap.Modal(document.getElementById('saveModal'));
                saveModal.show();
                
                // Очистка списка
                scannedCodes = [];
                updateScannedCodesList();
            } else {
                showToast('Ошибка сохранения: ' + result.error, 'danger');
            }
        } catch (error) {
            showToast('Ошибка: ' + error.message, 'danger');
        }
    });

    // Кнопка очистить список
    btnClearList.addEventListener('click', function() {
        if (scannedCodes.length > 0 && confirm('Очистить список отсканированных кодов?')) {
            scannedCodes = [];
            updateScannedCodesList();
        }
    });

    // Кнопка экспорт TXT
    btnExportTXT.addEventListener('click', function() {
        if (scannedCodes.length === 0) {
            showToast('Список пуст', 'warning');
            return;
        }

        const content = generateTXTContent();
        downloadTXT(content, 'qr_codes_export.txt');
    });

    // Функция добавления QR кода
    function addQRCode(code) {
        // Проверка на дубликат
        if (scannedCodes.includes(code)) {
            showToast('Этот код уже отсканирован', 'warning');
            return;
        }

        scannedCodes.push(code);
        updateScannedCodesList();
        showToast(`Код добавлен (${scannedCodes.length} всего)`, 'success');
    }

    // Обновление списка отображения
    function updateScannedCodesList() {
        scanCount.textContent = scannedCodes.length;

        if (scannedCodes.length === 0) {
            scannedCodesList.innerHTML = '<p class="text-muted text-center">Список пуст. Отсканируйте первый QR код...</p>';
            return;
        }

        scannedCodesList.innerHTML = '';
        
        scannedCodes.forEach((code, index) => {
            const item = document.createElement('div');
            item.className = 'list-group-item list-group-item-action qr-code-item fade-in';
            item.innerHTML = `
                <div class="d-flex justify-content-between align-items-center">
                    <div class="flex-grow-1">
                        <small class="text-muted">#${index + 1}</small>
                        <div class="qr-code-text">${escapeHtml(code)}</div>
                    </div>
                    <button class="btn btn-sm btn-danger btn-action" onclick="removeQRCode(${index})">
                        <i class="bi bi-x"></i>
                    </button>
                </div>
            `;
            scannedCodesList.appendChild(item);
        });
    }

    // Удаление QR кода
    window.removeQRCode = function(index) {
        scannedCodes.splice(index, 1);
        updateScannedCodesList();
    };

    // Генерация TXT содержимого
    function generateTXTContent() {
        let content = `# QR коды Честный ЗНАК - ${new Date().toLocaleString('ru-RU')}\n`;
        content += `# Всего кодов: ${scannedCodes.length}\n`;
        content += '='.repeat(80) + '\n\n';
        
        scannedCodes.forEach((code, index) => {
            content += `${index + 1}. ${code}\n`;
        });
        
        content += '\n' + '='.repeat(80) + '\n';
        return content;
    }

    // Скачивание TXT файла
    function downloadTXT(content, filename) {
        const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
    }

    // Экранирование HTML
    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = text;
        return div.innerHTML;
    }

    // Показ уведомления
    function showToast(message, type = 'info') {
        const toast = document.createElement('div');
        toast.className = `alert alert-${type} position-fixed bottom-0 end-0 m-3`;
        toast.style.zIndex = '9999';
        toast.style.minWidth = '300px';
        toast.textContent = message;
        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }
});
