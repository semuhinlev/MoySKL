/**
 * Управление инвентаризацией
 */

let inventoryItems = [];
let currentInventoryId = null;

document.addEventListener('DOMContentLoaded', function() {
    loadInventories();

    // Сканирование QR для инвентаризации
    const qrInput = document.getElementById('inventory-qr-input');
    
    qrInput.addEventListener('keypress', function(e) {
        if (e.key === 'Enter') {
            e.preventDefault();
            const code = qrInput.value.trim();
            if (code) {
                addToInventory(code);
                qrInput.value = '';
                setTimeout(() => qrInput.focus(), 100);
            }
        }
    });

    // Добавление в инвентаризацию
    document.getElementById('btn-add-to-inventory').addEventListener('click', function() {
        const code = qrInput.value.trim();
        if (code) {
            addToInventory(code);
            qrInput.value = '';
            qrInput.focus();
        } else {
            showToast('Введите QR код', 'warning');
        }
    });

    // Сохранение инвентаризации
    document.getElementById('btn-save-inventory').addEventListener('click', saveInventory);

    // Очистка списка
    document.getElementById('btn-clear-inventory').addEventListener('click', function() {
        if (inventoryItems.length > 0 && confirm('Очистить текущий список?')) {
            inventoryItems = [];
            updateInventoryList();
        }
    });

    // Создание новой инвентаризации
    document.getElementById('btn-create-inventory').addEventListener('click', createInventory);
});

// Добавление товара в инвентаризацию
function addToInventory(qrCode) {
    // Проверка на дубликат
    if (inventoryItems.some(item => item.qrCode === qrCode)) {
        showToast('Этот код уже отсканирован', 'warning');
        return;
    }

    inventoryItems.push({
        qrCode: qrCode,
        timestamp: new Date().toISOString(),
        productName: 'Загрузка...',
        productId: null
    });

    updateInventoryList();
    showToast(`Товар добавлен (${inventoryItems.length} всего)`, 'success');

    // TODO: Поиск товара в МойСклад по QR коду
    lookupProductByQR(qrCode);
}

// Обновление списка отображения
function updateInventoryList() {
    const countElement = document.getElementById('inventory-count');
    const listElement = document.getElementById('inventory-items-list');

    countElement.textContent = inventoryItems.length;

    if (inventoryItems.length === 0) {
        listElement.innerHTML = '<p class="text-muted text-center">Список пуст...</p>';
        return;
    }

    listElement.innerHTML = '';

    inventoryItems.forEach((item, index) => {
        const div = document.createElement('div');
        div.className = 'border-bottom py-2 fade-in';
        div.innerHTML = `
            <div class="d-flex justify-content-between align-items-start">
                <div class="flex-grow-1">
                    <div class="fw-bold">${item.productName}</div>
                    <small class="text-muted" style="word-break: break-all;">${escapeHtml(item.qrCode)}</small>
                    <br>
                    <small class="text-muted">${formatDate(item.timestamp)}</small>
                </div>
                <button class="btn btn-sm btn-danger" onclick="removeFromInventory(${index})">
                    <i class="bi bi-x"></i>
                </button>
            </div>
        `;
        listElement.appendChild(div);
    });
}

// Удаление из инвентаризации
window.removeFromInventory = function(index) {
    inventoryItems.splice(index, 1);
    updateInventoryList();
};

// Поиск товара по QR коду
async function lookupProductByQR(qrCode) {
    // TODO: Реализовать поиск товара в МойСклад по серийному номеру/QR коду
    // Это требует дополнительного API запроса
    
    // Заглушка для демонстрации
    setTimeout(() => {
        const item = inventoryItems.find(i => i.qrCode === qrCode);
        if (item && item.productName === 'Загрузка...') {
            item.productName = 'Товар (требуется поиск)';
            updateInventoryList();
        }
    }, 500);
}

// Сохранение инвентаризации в МойСклад
async function saveInventory() {
    if (!currentInventoryId) {
        showToast('Сначала создайте новую инвентаризацию', 'warning');
        return;
    }

    if (inventoryItems.length === 0) {
        showToast('Список товаров пуст', 'warning');
        return;
    }

    // Формирование позиций
    const positions = inventoryItems.map(item => ({
        assortment: {
            id: item.productId || 'unknown'
        },
        quantity: 1,
        // TODO: Добавление серийных номеров
        serialNumbers: [item.qrCode]
    }));

    try {
        const response = await fetch(`/api/inventories/${currentInventoryId}/positions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(positions)
        });

        if (response.ok) {
            showToast('Инвентаризация сохранена в МойСклад', 'success');
            
            // Очистка
            inventoryItems = [];
            currentInventoryId = null;
            updateInventoryList();
            loadInventories();
        } else {
            const result = await response.json();
            showToast('Ошибка: ' + (result.error || 'Неизвестная ошибка'), 'danger');
        }
    } catch (error) {
        showToast('Ошибка: ' + error.message, 'danger');
    }
}

// Создание новой инвентаризации
async function createInventory() {
    const warehouseId = document.getElementById('inv-warehouse').value;
    const name = document.getElementById('inv-name').value;
    const comment = document.getElementById('inv-comment').value;

    if (!warehouseId) {
        showToast('Выберите склад', 'warning');
        return;
    }

    const inventoryData = {
        name: name || `Инвентаризация от ${new Date().toLocaleDateString('ru-RU')}`,
        description: comment,
        warehouse: {
            id: warehouseId
        },
        moment: new Date().toISOString()
    };

    try {
        const response = await fetch('/api/inventories', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(inventoryData)
        });

        const result = await response.json();

        if (response.ok && result.id) {
            currentInventoryId = result.id;
            showToast(`Инвентаризация создана: ${result.name || result.id}`, 'success');
            
            // Закрытие модального окна
            const modal = bootstrap.Modal.getInstance(document.getElementById('createInventoryModal'));
            modal.hide();
            
            // Очистка формы
            document.getElementById('create-inventory-form').reset();
            
            // Обновление списка
            loadInventories();
        } else {
            showToast('Ошибка: ' + (result.error || 'Неизвестная ошибка'), 'danger');
        }
    } catch (error) {
        showToast('Ошибка: ' + error.message, 'danger');
    }
}

// Загрузка списка инвентаризаций
async function loadInventories() {
    try {
        const response = await fetch('/api/inventories');
        const data = await response.json();
        
        const tbody = document.getElementById('inventories-table-body');
        
        if (data && data.rows && data.rows.length > 0) {
            tbody.innerHTML = '';
            
            data.rows.forEach((inv, index) => {
                const tr = document.createElement('tr');
                tr.innerHTML = `
                    <td>${index + 1}</td>
                    <td>${formatDate(inv.moment)}</td>
                    <td>${inv.warehouse ? inv.warehouse.name : '-'}</td>
                    <td>${inv.positions ? inv.positions.meta.size : 0}</td>
                    <td><span class="status-badge status-${getStatusClass(inv.state)}">${getStatusName(inv.state)}</span></td>
                    <td>
                        <button class="btn btn-sm btn-outline-primary btn-action" onclick="viewInventory('${inv.id}')">
                            <i class="bi bi-eye"></i>
                        </button>
                    </td>
                `;
                tbody.appendChild(tr);
            });
        } else {
            tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Инвентаризаций нет</td></tr>';
        }
    } catch (error) {
        console.error('Ошибка загрузки инвентаризаций:', error);
        document.getElementById('inventories-table-body').innerHTML = 
            '<tr><td colspan="6" class="text-center text-danger">Ошибка загрузки</td></tr>';
    }
}

// Просмотр инвентаризации
function viewInventory(id) {
    showToast('Просмотр инвентаризации: ' + id, 'info');
}

// Вспомогательные функции
function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function formatDate(dateString) {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleString('ru-RU');
}

function getStatusClass(state) {
    if (!state) return 'new';
    return 'progress';
}

function getStatusName(state) {
    if (!state) return 'Новая';
    return 'В процессе';
}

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
