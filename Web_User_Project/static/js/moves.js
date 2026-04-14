/**
 * Управление перемещениями
 */

let warehouses = [];

document.addEventListener('DOMContentLoaded', function() {
    loadWarehouses();
    loadMoves();

    // Загрузка QR из файла
    const fileInput = document.getElementById('qr-file-input');
    const btnLoadQRFile = document.getElementById('btn-load-qr-file');

    btnLoadQRFile.addEventListener('click', function() {
        fileInput.click();
    });

    fileInput.addEventListener('change', function(e) {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = function(e) {
                const content = e.target.result;
                const qrCodes = parseQrCodes(content);
                document.getElementById('move-qr-codes').value = qrCodes.join('\n');
                document.getElementById('qr-count').textContent = qrCodes.length;
                document.getElementById('qr-preview').style.display = 'block';
            };
            reader.readAsText(file);
        }
    });

    // Создание перемещения
    document.getElementById('btn-create-move').addEventListener('click', createMove);
});

// Загрузка складов
async function loadWarehouses() {
    try {
        const response = await fetch('/api/warehouses');
        const data = await response.json();
        
        if (data && data.rows) {
            warehouses = data.rows;
            
            // Заполнение селектов
            const selectors = [
                'filter-source-warehouse',
                'filter-target-warehouse',
                'move-source',
                'move-target',
                'inventory-warehouse',
                'inv-warehouse',
                'product-warehouse-filter'
            ];

            selectors.forEach(selectorId => {
                const select = document.getElementById(selectorId);
                if (select) {
                    warehouses.forEach(wh => {
                        const option = document.createElement('option');
                        option.value = wh.id;
                        option.textContent = wh.name;
                        select.appendChild(option);
                    });
                }
            });
        }
    } catch (error) {
        console.error('Ошибка загрузки складов:', error);
    }
}

// Загрузка перемещений
async function loadMoves() {
    try {
        const response = await fetch('/api/moves');
        const data = await response.json();
        
        const tbody = document.getElementById('moves-table-body');
        
        if (data && data.rows && data.rows.length > 0) {
            tbody.innerHTML = '';
            
            data.rows.forEach((move, index) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${formatDate(move.moment)}</td>
                    <td>${move.agent ? move.agent.name : '-'}</td>
                    <td>${move.receiver ? move.receiver.name : '-'}</td>
                    <td>${move.positions ? move.positions.meta.size : 0}</td>
                    <td><span class="status-badge status-${getStatusClass(move.state)}">${getStatusName(move.state)}</span></td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary btn-action" onclick="viewMove('${move.id}')">
                            <i class="bi bi-eye"></i>
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="7" class="text-center text-muted">Перемещений нет</td></tr>';
        }
    } catch (error) {
        console.error('Ошибка загрузки перемещений:', error);
        document.getElementById('moves-table-body').innerHTML = 
            '<tr><td colspan="7" class="text-center text-danger">Ошибка загрузки</td></tr>';
    }
}

// Создание перемещения
async function createMove() {
    const sourceId = document.getElementById('move-source').value;
    const targetId = document.getElementById('move-target').value;
    const comment = document.getElementById('move-comment').value;
    const qrCodesText = document.getElementById('move-qr-codes').value;

    if (!sourceId || !targetId) {
        showToast('Выберите склады источник и назначение', 'warning');
        return;
    }

    // Парсинг QR кодов
    const qrCodes = qrCodesText.split('\n').filter(code => code.trim());
    
    if (qrCodes.length === 0) {
        showToast('Добавьте хотя бы один QR код или позицию', 'warning');
        return;
    }

    // Формирование данных для МойСклад
    const moveData = {
        agent: {
            type: 'counterparty',
            // Здесь нужно указать ID контрагента
        },
        sourceWarehouse: {
            id: sourceId
        },
        targetWarehouse: {
            id: targetId
        },
        description: comment || 'Перемещение с маркировкой Честный ЗНАК',
        positions: []
    };

    // TODO: Добавление позиций с QR кодами
    // Для каждого QR кода нужно найти товар и создать позицию

    try {
        const response = await fetch('/api/moves', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(moveData)
        });

        const result = await response.json();

        if (response.ok) {
            showToast('Перемещение создано успешно', 'success');
            
            // Закрытие модального окна
            const modal = bootstrap.Modal.getInstance(document.getElementById('createMoveModal'));
            modal.hide();
            
            // Очистка формы
            document.getElementById('create-move-form').reset();
            document.getElementById('qr-preview').style.display = 'none';
            
            // Обновление списка
            loadMoves();
        } else {
            showToast('Ошибка: ' + (result.error || 'Неизвестная ошибка'), 'danger');
        }
    } catch (error) {
        showToast('Ошибка: ' + error.message, 'danger');
    }
}

// Просмотр перемещения
function viewMove(id) {
    // TODO: Реализовать просмотр деталей перемещения
    showToast('Просмотр перемещения: ' + id, 'info');
}

// Парсинг QR кодов из текста
function parseQrCodes(text) {
    return text.split('\n')
        .map(line => line.trim())
        .filter(line => {
            // Убираем строки с комментариями и разделителями
            return line && !line.startsWith('#') && !line.startsWith('=');
        });
}

// Форматирование даты
function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU');
}

// Получение класса статуса
function getStatusClass(state) {
    if (!state) return 'new';
    // Маппинг статусов МойСклад
    return 'progress';
}

// Получение названия статуса
function getStatusName(state) {
    if (!state) return 'Новый';
    return 'В процессе';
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
