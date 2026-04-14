/**
 * История QR сканов
 */

let currentScanFilename = null;

document.addEventListener('DOMContentLoaded', function() {
    loadScans();

    // Обновление списка
    document.getElementById('btn-refresh-scans').addEventListener('click', loadScans);

    // Скачивание файла
    document.getElementById('btn-download-file').addEventListener('click', downloadCurrentFile);
});

// Загрузка списка сканов
async function loadScans() {
    const tbody = document.getElementById('scans-table-body');
    tbody.innerHTML = '<tr><td colspan="4" class="text-center"><i class="bi bi-arrow-clockwise loading-spinner"></i> Загрузка...</td></tr>';

    try {
        const response = await fetch('/api/qr/scans');
        const scans = await response.json();
        
        if (scans && scans.length > 0) {
            tbody.innerHTML = '';
            
            scans.forEach(scan => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>
                        <i class="bi bi-file-earmark-text text-primary"></i>
                        <strong>${escapeHtml(scan.filename)}</strong>
                    </td>
                    <td>${scan.modified}</td>
                    <td>${formatFileSize(scan.size)}</td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary btn-action" onclick="viewScan('${escapeHtml(scan.filename)}')">
                            <i class="bi bi-eye"></i> Просмотр
                        </button>
                        <button class="btn btn-sm btn-outline-success btn-action" onclick="downloadScan('${escapeHtml(scan.filename)}')">
                            <i class="bi bi-download"></i> Скачать
                        </button>
                        <button class="btn btn-sm btn-outline-danger btn-action" onclick="deleteScan('${escapeHtml(scan.filename)}')">
                            <i class="bi bi-trash"></i> Удалить
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="4" class="text-center text-muted">Файлов со сканами нет</td></tr>';
        }
    } catch (error) {
        console.error('Ошибка загрузки сканов:', error);
        tbody.innerHTML = '<tr><td colspan="4" class="text-center text-danger">Ошибка загрузки</td></tr>';
    }
}

// Просмотр содержимого файла
window.viewScan = async function(filename) {
    currentScanFilename = filename;
    
    try {
        const response = await fetch(`/api/qr/scans/${filename}`);
        const data = await response.json();
        
        if (data.content) {
            document.getElementById('view-filename').textContent = filename;
            document.getElementById('view-content').textContent = data.content;
            
            const modal = new bootstrap.Modal(document.getElementById('viewScanModal'));
            modal.show();
        } else {
            showToast('Ошибка загрузки содержимого', 'danger');
        }
    } catch (error) {
        showToast('Ошибка: ' + error.message, 'danger');
    }
};

// Скачивание файла
window.downloadScan = function(filename) {
    window.open(`/api/qr/scans/${filename}`, '_blank');
};

// Скачивание текущего просмотренного файла
function downloadCurrentFile() {
    if (currentScanFilename) {
        window.open(`/api/qr/scans/${currentScanFilename}`, '_blank');
    }
}

// Удаление файла
window.deleteScan = async function(filename) {
    if (!confirm(`Удалить файл "${filename}"?`)) {
        return;
    }

    try {
        const response = await fetch(`/api/qr/scans/${filename}`, {
            method: 'DELETE'
        });

        const result = await response.json();

        if (result.success) {
            showToast('Файл удален', 'success');
            loadScans();
        } else {
            showToast('Ошибка удаления: ' + (result.error || 'Неизвестная ошибка'), 'danger');
        }
    } catch (error) {
        showToast('Ошибка: ' + error.message, 'danger');
    }
};

// Форматирование размера файла
function formatFileSize(bytes) {
    if (bytes < 1024) return bytes + ' Б';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(2) + ' КБ';
    return (bytes / (1024 * 1024)).toFixed(2) + ' МБ';
}

// Экранирование HTML
function escapeHtml(text) {
    if (!text) return '';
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
